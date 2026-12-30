import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { IgoQuestionView } from '../../../src/components/igo/IgoQuestionView';
import { KppBottomNavBar } from '../../../src/components/kpp/KppBottomNavBar';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';
import { useTheme } from '../../../src/contexts/ThemeContext';
import {
  IGO_QUESTIONS,
  IGO_QUESTIONS_BY_ID,
  IGO_QUESTIONS_BY_SECTION,
  IGO_SECTIONS_BY_ID,
} from '../../../src/data/igoQuestions';
import {
  clearSavedIgoStudySession,
  loadSavedIgoStudySession,
  saveIgoStudySession,
} from '../../../src/services/igoStudyStorage';
import { IgoOptionKey, IgoStudyMode } from '../../../src/types/igoTests';
import { shuffleArray } from '../../../src/utils/kppHelpers';
import { getKppPalette } from '../../../src/utils/kppTheme';

type ExitModalStep = 'none' | 'confirm_exit' | 'save_choice';

export default function TestyPspStudySessionScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    startId?: string;
    sectionId?: string;
    resume?: string;
  }>();

  const modeParam = (Array.isArray(params.mode) ? params.mode[0] : params.mode) as
    | IgoStudyMode
    | undefined;
  const startIdParam = Array.isArray(params.startId) ? params.startId[0] : params.startId;
  const sectionIdParam = Array.isArray(params.sectionId) ? params.sectionId[0] : params.sectionId;
  const resumeParam = Array.isArray(params.resume) ? params.resume[0] : params.resume;

  const parsedSectionId = useMemo(() => {
    if (!sectionIdParam) return undefined;
    const n = Number(sectionIdParam);
    return Number.isInteger(n) && n > 0 ? n : undefined;
  }, [sectionIdParam]);

  const [ready, setReady] = useState(false);
  const [studyMode, setStudyMode] = useState<IgoStudyMode>(modeParam || 'sequential');
  const [activeSectionId, setActiveSectionId] = useState<number | undefined>(parsedSectionId);
  const [questionIds, setQuestionIds] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, IgoOptionKey>>({});
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<number[]>([]);

  // Filter mode: reviewing only wrongly answered questions
  const [wrongOnlyMode, setWrongOnlyMode] = useState(false);
  const [wrongOnlyIndex, setWrongOnlyIndex] = useState(0);
  const [wrongRetryAnswers, setWrongRetryAnswers] = useState<Record<number, IgoOptionKey>>({});

  // Two-step exit modal state
  const [exitStep, setExitStep] = useState<ExitModalStep>('none');

  useEffect(() => {
    let active = true;

    const initSession = async () => {
      const resolvedMode: IgoStudyMode = modeParam || 'sequential';

      if (resumeParam === '1') {
        const saved = await loadSavedIgoStudySession(resolvedMode, parsedSectionId);
        if (!active) return;
        const validQuestionIds = Array.isArray(saved?.questionIds)
          ? saved.questionIds.filter((id) => IGO_QUESTIONS_BY_ID.has(id))
          : [];
        if (saved && validQuestionIds.length > 0) {
          const safeIndex = Math.max(
            0,
            Math.min(validQuestionIds.length - 1, Math.floor(saved.currentIndex || 0)),
          );
          const validWrongIds = Array.isArray(saved.wrongIds)
            ? saved.wrongIds.filter((id) => IGO_QUESTIONS_BY_ID.has(id))
            : [];
          setStudyMode(saved.mode);
          setActiveSectionId(saved.sectionId ?? parsedSectionId);
          setQuestionIds(validQuestionIds);
          setCurrentIndex(safeIndex);
          setAnswers(saved.answers && typeof saved.answers === 'object' ? saved.answers : {});
          setCorrectCount(Number.isFinite(saved.correctCount) ? saved.correctCount : 0);
          setWrongCount(Number.isFinite(saved.wrongCount) ? saved.wrongCount : 0);
          setWrongIds(validWrongIds);
          setWrongOnlyMode(false);
          setWrongOnlyIndex(0);
          setWrongRetryAnswers({});
          setReady(true);
          return;
        }
      }

      if (!active) return;

      setStudyMode(resolvedMode);
      setActiveSectionId(parsedSectionId);

      if (resolvedMode === 'section' && parsedSectionId !== undefined) {
        const sectionList = IGO_QUESTIONS_BY_SECTION.get(parsedSectionId) || [];
        const sectionIds =
          sectionList.length > 0
            ? sectionList.map((q) => q.id)
            : IGO_QUESTIONS.map((q) => q.id);
        setQuestionIds(sectionIds);
        setCurrentIndex(0);
      } else if (resolvedMode === 'random') {
        const allIds = IGO_QUESTIONS.map((q) => q.id);
        setQuestionIds(shuffleArray(allIds));
        setCurrentIndex(0);
      } else if ((resolvedMode === 'start_from' || resolvedMode === 'search') && startIdParam) {
        const allIds = IGO_QUESTIONS.map((q) => q.id);
        const parsedId = Number(startIdParam);
        const startIdx = allIds.indexOf(parsedId);
        setQuestionIds(allIds);
        setCurrentIndex(startIdx >= 0 ? startIdx : 0);
      } else {
        const allIds = IGO_QUESTIONS.map((q) => q.id);
        setQuestionIds(allIds);
        setCurrentIndex(0);
      }

      setAnswers({});
      setCorrectCount(0);
      setWrongCount(0);
      setWrongIds([]);
      setWrongOnlyMode(false);
      setWrongOnlyIndex(0);
      setWrongRetryAnswers({});
      setReady(true);
    };

    void initSession();
    return () => {
      active = false;
    };
  }, [modeParam, startIdParam, parsedSectionId, resumeParam]);

  const requestExit = useCallback(() => {
    setExitStep('confirm_exit');
  }, []);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (exitStep !== 'none') {
          setExitStep('none');
          return true;
        }
        requestExit();
        return true;
      });
      return () => sub.remove();
    }, [exitStep, requestExit]),
  );

  const activeIds = wrongOnlyMode ? wrongIds : questionIds;
  const activeIndex = wrongOnlyMode ? wrongOnlyIndex : currentIndex;
  const activeQuestionId = activeIds[activeIndex];
  const currentQuestion = activeQuestionId ? IGO_QUESTIONS_BY_ID.get(activeQuestionId) : undefined;

  const selectedOption = currentQuestion
    ? wrongOnlyMode
      ? wrongRetryAnswers[currentQuestion.id]
      : answers[currentQuestion.id]
    : undefined;

  const handleSelectOption = (option: IgoOptionKey) => {
    if (!currentQuestion) return;

    if (wrongOnlyMode) {
      if (wrongRetryAnswers[currentQuestion.id]) return;
      setWrongRetryAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }));
      return;
    }

    if (answers[currentQuestion.id]) return;

    const isCorrect = option === currentQuestion.correct;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }));

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setWrongCount((w) => w + 1);
      setWrongIds((prev) =>
        prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id],
      );
    }
  };

  const handleToggleWrongOnly = () => {
    if (wrongOnlyMode) {
      setWrongOnlyMode(false);
      return;
    }
    if (wrongIds.length === 0) return;
    setWrongRetryAnswers({});
    setWrongOnlyIndex(0);
    setWrongOnlyMode(true);
  };

  const handlePrev = () => {
    if (wrongOnlyMode) {
      setWrongOnlyIndex((prev) => Math.max(0, prev - 1));
    } else {
      setCurrentIndex((prev) => Math.max(0, prev - 1));
    }
  };

  const handleNext = () => {
    if (wrongOnlyMode) {
      setWrongOnlyIndex((prev) => Math.min(wrongIds.length - 1, prev + 1));
    } else {
      setCurrentIndex((prev) => Math.min(questionIds.length - 1, prev + 1));
    }
  };

  const handleClearAndExit = async () => {
    setExitStep('none');
    await clearSavedIgoStudySession(studyMode, activeSectionId);
    router.back();
  };

  const handleSaveAndExit = async () => {
    setExitStep('none');
    await saveIgoStudySession({
      mode: studyMode,
      sectionId: activeSectionId,
      questionIds,
      currentIndex,
      answers,
      correctCount,
      wrongCount,
      wrongIds,
      updatedAt: Date.now(),
    });
    router.back();
  };

  const activeSectionRoman =
    activeSectionId !== undefined ? IGO_SECTIONS_BY_ID.get(activeSectionId)?.roman : undefined;

  const subtitleBadge = wrongOnlyMode
    ? 'Powtórka błędnych'
    : studyMode === 'random'
      ? 'Tryb losowy'
      : studyMode === 'section' && activeSectionRoman
        ? `Tryb działu ${activeSectionRoman}`
        : undefined;

  if (!ready || !currentQuestion) {
    return (
      <SafeAreaView
        style={[styles.container, styles.centered, { backgroundColor: palette.background }]}
        edges={['top', 'left', 'right']}
      >
        <ActivityIndicator size="large" color={palette.biuroAccent} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      {/* Top bar: Back + Green counter + Clickable Red counter (left), Progress X / total (right) */}
      <View style={[styles.topBar, { backgroundColor: palette.headerBg }]}>
        <View style={styles.topLeft}>
          <TouchableOpacity
            onPress={requestExit}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityLabel="Zakończ naukę"
            testID="igo-study-back-btn"
          >
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>

          {/* Green correct counter */}
          <View
            style={[
              styles.counterPill,
              {
                backgroundColor: palette.counterGreenBg,
                borderColor: palette.counterGreenBorder,
              },
            ]}
            testID="igo-study-correct-counter"
          >
            <Ionicons name="checkmark-circle" size={16} color={palette.counterGreenText} />
            <Text style={[styles.counterText, { color: palette.counterGreenText }]}>
              {correctCount}
            </Text>
          </View>

          {/* Clickable red wrong counter */}
          <TouchableOpacity
            activeOpacity={wrongIds.length > 0 ? 0.78 : 1}
            disabled={wrongIds.length === 0}
            onPress={handleToggleWrongOnly}
            style={[
              styles.counterPill,
              {
                backgroundColor: palette.counterRedBg,
                borderColor: wrongOnlyMode ? '#FFFFFF' : palette.counterRedBorder,
                borderWidth: wrongOnlyMode ? 2 : 1,
                opacity: wrongIds.length === 0 ? 0.65 : 1,
              },
            ]}
            testID="igo-study-wrong-counter"
            accessibilityLabel={`Błędne odpowiedzi: ${wrongCount}. Kliknij, aby przeglądać tylko błędne.`}
          >
            <Ionicons name="close-circle" size={16} color={palette.counterRedText} />
            <Text style={[styles.counterText, { color: palette.counterRedText }]}>
              {wrongCount}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Right: progress X / pool_size */}
        <View style={[styles.progressPill, { backgroundColor: palette.headerSubtleBg }]}>
          <Text style={[styles.progressText, { color: palette.headerText }]}>
            {activeIndex + 1} / {activeIds.length}
          </Text>
        </View>
      </View>

      {/* Wrong-only filter banner */}
      {wrongOnlyMode ? (
        <View
          style={[
            styles.wrongOnlyBanner,
            {
              backgroundColor: palette.wrongBannerBg,
              borderBottomColor: palette.wrongBannerBorder,
            },
          ]}
        >
          <View style={styles.wrongOnlyLeft}>
            <Ionicons name="alert-circle" size={18} color={palette.wrongBannerText} />
            <Text style={[styles.wrongOnlyText, { color: palette.wrongBannerText }]}>
              Tylko błędne ({wrongIds.length})
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setWrongOnlyMode(false)}
            style={[
              styles.backToAllBtn,
              {
                backgroundColor: palette.card,
                borderColor: palette.wrongBannerBorder,
              },
            ]}
            activeOpacity={0.8}
            testID="igo-study-back-to-all-btn"
          >
            <Text style={[styles.backToAllText, { color: palette.wrongBannerText }]}>
              Pełna lista
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <IgoQuestionView
        question={currentQuestion}
        palette={palette}
        mode="study"
        selectedOption={selectedOption}
        onSelectOption={handleSelectOption}
        disabled={Boolean(selectedOption)}
        subtitleBadge={subtitleBadge}
      />

      <KppBottomNavBar
        palette={palette}
        canGoPrev={activeIndex > 0}
        canGoNext={activeIndex < activeIds.length - 1}
        onPrev={handlePrev}
        onNext={handleNext}
      />

      {/* Monit nr 1: Anuluj / Zakończ */}
      <KppConfirmModal
        visible={exitStep === 'confirm_exit'}
        title="Zakończyć naukę?"
        message="Czy na pewno chcesz opuścić bieżącą sesję nauki?"
        palette={palette}
        onRequestClose={() => setExitStep('none')}
        actions={[
          {
            label: 'Anuluj',
            variant: 'secondary',
            onPress: () => setExitStep('none'),
          },
          {
            label: 'Zakończ',
            variant: 'primary',
            onPress: () => setExitStep('save_choice'),
          },
        ]}
      />

      {/* Monit nr 2: Czy zapisać aktualny postęp? Wyczyść / Zapisz */}
      <KppConfirmModal
        visible={exitStep === 'save_choice'}
        title="Czy zapisać aktualny postęp?"
        message="Możesz zapisać swój stan nauki, aby później do niego wrócić, albo wyczyścić zapisany postęp."
        palette={palette}
        onRequestClose={() => setExitStep('none')}
        actions={[
          {
            label: 'Wyczyść',
            variant: 'danger',
            onPress: handleClearAndExit,
          },
          {
            label: 'Zapisz',
            variant: 'primary',
            onPress: handleSaveAndExit,
          },
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 8,
  },
  topLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    padding: 4,
    marginRight: 2,
  },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    gap: 5,
    minWidth: 52,
    justifyContent: 'center',
  },
  counterText: {
    fontSize: 14,
    fontWeight: '800',
  },
  progressPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '700',
  },
  wrongOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 10,
  },
  wrongOnlyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  wrongOnlyText: {
    fontSize: 14,
    fontWeight: '700',
  },
  backToAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  backToAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
