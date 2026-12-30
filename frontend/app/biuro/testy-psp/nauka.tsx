import React, { useCallback, useMemo, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { IgoSearchModal } from '../../../src/components/igo/IgoSearchModal';
import { IgoStartFromModal } from '../../../src/components/igo/IgoStartFromModal';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';
import { useTheme } from '../../../src/contexts/ThemeContext';
import {
  IGO_QUESTIONS,
  IGO_QUESTIONS_BY_ID,
  IGO_QUESTIONS_BY_PDF_NUMBER,
  IGO_SECTIONS,
  IGO_TOTAL_QUESTIONS,
} from '../../../src/data/igoQuestions';
import {
  clearIgoAnswerKeyProgress,
  loadAllSavedIgoProgress,
} from '../../../src/services/igoStudyStorage';
import { IgoAllSavedProgress } from '../../../src/types/igoTests';
import { getKppPalette } from '../../../src/utils/kppTheme';

type ResumePromptMode = 'sequential' | 'answer_key' | 'start_from' | 'random' | null;

const EMPTY_PROGRESS: IgoAllSavedProgress = {
  sequential: null,
  start_from: null,
  random: null,
  answer_key: null,
  sections: {},
};

const SECTION_IDS = IGO_SECTIONS.map((s) => s.id);

export default function TestyPspNaukaMenuScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();

  const [savedProgress, setSavedProgress] = useState<IgoAllSavedProgress>(EMPTY_PROGRESS);
  const [resumePromptMode, setResumePromptMode] = useState<ResumePromptMode>(null);
  const [startFromVisible, setStartFromVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);

  const lastPdfNumber = IGO_QUESTIONS[IGO_QUESTIONS.length - 1]?.pdfNumber || String(IGO_TOTAL_QUESTIONS);
  const has738a = IGO_QUESTIONS_BY_PDF_NUMBER.has('738a');
  const maxPdfNumberLabel = has738a ? `1–${lastPdfNumber}, w tym 738a` : `1–${lastPdfNumber}`;

  const refreshSavedProgress = useCallback(async () => {
    const loaded = await loadAllSavedIgoProgress(SECTION_IDS);
    setSavedProgress(loaded);
    return loaded;
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshSavedProgress();

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (resumePromptMode !== null) {
          setResumePromptMode(null);
          return true;
        }
        if (startFromVisible) {
          setStartFromVisible(false);
          return true;
        }
        if (searchVisible) {
          setSearchVisible(false);
          return true;
        }
        router.back();
        return true;
      });

      return () => sub.remove();
    }, [refreshSavedProgress, resumePromptMode, startFromVisible, searchVisible, router]),
  );

  const handleOpenQuestionsAndAnswers = async () => {
    const latest = await refreshSavedProgress();
    if (latest.sequential) {
      setResumePromptMode('sequential');
      return;
    }
    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'sequential' },
    } as any);
  };

  const handleOpenAnswerKey = async () => {
    const latest = await refreshSavedProgress();
    if (latest.answer_key && latest.answer_key.currentIndex > 0) {
      setResumePromptMode('answer_key');
      return;
    }
    router.push('/biuro/testy-psp/klucz' as any);
  };

  const handleOpenStartFrom = async () => {
    const latest = await refreshSavedProgress();
    if (latest.start_from) {
      setResumePromptMode('start_from');
      return;
    }
    setStartFromVisible(true);
  };

  const handleOpenRandom = async () => {
    const latest = await refreshSavedProgress();
    if (latest.random) {
      setResumePromptMode('random');
      return;
    }
    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'random' },
    } as any);
  };

  const handleContinuePrompt = () => {
    const mode = resumePromptMode;
    setResumePromptMode(null);
    if (!mode) return;

    if (mode === 'answer_key') {
      router.push({
        pathname: '/biuro/testy-psp/klucz',
        params: { resume: '1' },
      } as any);
      return;
    }

    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode, resume: '1' },
    } as any);
  };

  const handleRestartPrompt = async () => {
    const mode = resumePromptMode;
    setResumePromptMode(null);
    if (!mode) return;

    if (mode === 'answer_key') {
      await clearIgoAnswerKeyProgress();
      setSavedProgress((prev) => ({ ...prev, answer_key: null }));
      router.push('/biuro/testy-psp/klucz' as any);
      return;
    }

    if (mode === 'start_from') {
      setStartFromVisible(true);
      return;
    }

    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode },
    } as any);
  };

  const handleStartFromQuestion = (questionId: number) => {
    setStartFromVisible(false);
    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'start_from', startId: String(questionId) },
    } as any);
  };

  const handleSelectSearchResult = (questionId: number) => {
    setSearchVisible(false);
    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'search', startId: String(questionId) },
    } as any);
  };

  const resumeDialogContent = useMemo(() => {
    if (resumePromptMode === 'sequential' && savedProgress.sequential) {
      const s = savedProgress.sequential;
      return {
        title: 'Pytania i odpowiedzi',
        message: `Masz zapisany postęp (pozycja ${s.currentIndex + 1} / ${s.questionIds.length}, poprawne: ${s.correctCount}, błędne: ${s.wrongCount}). Czy chcesz kontynuować?`,
        restartLabel: 'Zacznij od początku',
      };
    }

    if (resumePromptMode === 'answer_key' && savedProgress.answer_key) {
      const clampedIdx = Math.min(savedProgress.answer_key.currentIndex, IGO_TOTAL_QUESTIONS - 1);
      const q = IGO_QUESTIONS[clampedIdx];
      const pdfLabel = q?.pdfNumber ? ` (Nr ${q.pdfNumber})` : '';
      return {
        title: 'Klucz odpowiedzi',
        message: `Ostatnio przeglądane pytanie: ${clampedIdx + 1} / ${IGO_TOTAL_QUESTIONS}${pdfLabel}. Czy chcesz kontynuować od tego miejsca?`,
        restartLabel: 'Zacznij od początku',
      };
    }

    if (resumePromptMode === 'start_from' && savedProgress.start_from) {
      const s = savedProgress.start_from;
      const qId = s.questionIds[s.currentIndex];
      const q = qId ? IGO_QUESTIONS_BY_ID.get(qId) : undefined;
      const pdfNum = q?.pdfNumber || String(s.currentIndex + 1);
      return {
        title: 'Zacznij od pytania',
        message: `Masz zapisany postęp (pytanie Nr ${pdfNum}, poprawne: ${s.correctCount}, błędne: ${s.wrongCount}). Czy chcesz kontynuować?`,
        restartLabel: 'Wybierz nowe pytanie',
      };
    }

    if (resumePromptMode === 'random' && savedProgress.random) {
      const s = savedProgress.random;
      return {
        title: 'Pytania losowo',
        message: `Masz zapisaną sesję losową (pytanie ${s.currentIndex + 1} / ${s.questionIds.length}, poprawne: ${s.correctCount}, błędne: ${s.wrongCount}). Czy chcesz kontynuować?`,
        restartLabel: 'Zacznij od początku',
      };
    }

    return null;
  }, [resumePromptMode, savedProgress]);

  const savedSectionsCount = Object.keys(savedProgress.sections).length;

  const startFromSavedPdfLabel = useMemo(() => {
    const s = savedProgress.start_from;
    if (!s) return undefined;
    const qId = s.questionIds[s.currentIndex];
    const q = qId ? IGO_QUESTIONS_BY_ID.get(qId) : undefined;
    return `Zapisany postęp: Nr ${q?.pdfNumber ?? s.currentIndex + 1} (${s.currentIndex + 1}/${s.questionIds.length})`;
  }, [savedProgress.start_from]);

  const menuItems: {
    key: string;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    badge?: string;
    onPress: () => void;
  }[] = [
    {
      key: 'qa',
      title: 'Pytania i odpowiedzi',
      subtitle: 'Interaktywna nauka po kolei od pytania nr 1',
      icon: 'help-circle',
      color: '#1565C0',
      badge: savedProgress.sequential
        ? `Zapisany postęp: ${savedProgress.sequential.currentIndex + 1}/${savedProgress.sequential.questionIds.length}`
        : undefined,
      onPress: handleOpenQuestionsAndAnswers,
    },
    {
      key: 'key',
      title: 'Klucz odpowiedzi',
      subtitle: `Przegląd wszystkich ${IGO_TOTAL_QUESTIONS} pytań z zaznaczoną poprawną odpowiedzią`,
      icon: 'key',
      color: '#2E7D32',
      badge:
        savedProgress.answer_key && savedProgress.answer_key.currentIndex > 0
          ? `Zapisany postęp: ${Math.min(savedProgress.answer_key.currentIndex + 1, IGO_TOTAL_QUESTIONS)}/${IGO_TOTAL_QUESTIONS}`
          : undefined,
      onPress: handleOpenAnswerKey,
    },
    {
      key: 'start-from',
      title: 'Zacznij od pytania',
      subtitle: `Wybierz numer pytania (${maxPdfNumberLabel}) i ucz się dalej po kolei`,
      icon: 'play-skip-forward',
      color: '#EF6C00',
      badge: startFromSavedPdfLabel,
      onPress: handleOpenStartFrom,
    },
    {
      key: 'random',
      title: 'Pytania losowo',
      subtitle: 'Wszystkie pytania w losowej kolejności bez powtórzeń',
      icon: 'shuffle',
      color: '#7B1FA2',
      badge: savedProgress.random
        ? `Zapisany postęp: ${savedProgress.random.currentIndex + 1}/${savedProgress.random.questionIds.length}`
        : undefined,
      onPress: handleOpenRandom,
    },
    {
      key: 'search',
      title: 'Szukaj',
      subtitle: 'Wyszukaj pytanie po numerze lub frazie w treści',
      icon: 'search',
      color: '#00838F',
      onPress: () => setSearchVisible(true),
    },
    {
      key: 'sections',
      title: 'Wybór działu',
      subtitle: `Ucz się wybranego z ${IGO_SECTIONS.length} działów z osobną historią postępu`,
      icon: 'layers',
      color: '#AD1457',
      badge:
        savedSectionsCount > 0
          ? `Zapisany postęp w działach: ${savedSectionsCount}/${IGO_SECTIONS.length}`
          : undefined,
      onPress: () => router.push('/biuro/testy-psp/dzialy' as any),
    },
  ];

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityLabel="Wróć"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>
            Testy (baza marzec 2026)
          </Text>
          <Text style={styles.headerSubtitle}>
            Baza {IGO_TOTAL_QUESTIONS} pytań PSP/OSP • {IGO_SECTIONS.length} działów
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.key}
            activeOpacity={0.82}
            onPress={item.onPress}
            style={[
              styles.menuCard,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
              },
            ]}
            testID={`igo-nauka-${item.key}-btn`}
          >
            <View style={[styles.iconBox, { backgroundColor: item.color }]}>
              <Ionicons name={item.icon} size={26} color="#FFFFFF" />
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.cardTitle, { color: palette.text }]}>{item.title}</Text>
              <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
                {item.subtitle}
              </Text>
              {item.badge ? (
                <View
                  style={[
                    styles.savedBadge,
                    {
                      backgroundColor: palette.selectedBg,
                      borderColor: palette.selectedBorder,
                    },
                  ]}
                >
                  <Ionicons name="bookmark" size={12} color={palette.selectedText} />
                  <Text style={[styles.savedBadgeText, { color: palette.selectedText }]}>
                    {item.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={22} color={palette.textSecondary} />
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Monit: Kontynuuj vs Zacznij od początku / Wybierz nowe pytanie */}
      <KppConfirmModal
        visible={Boolean(resumePromptMode && resumeDialogContent)}
        title={resumeDialogContent?.title || 'Zapisany postęp nauki'}
        message={resumeDialogContent?.message}
        palette={palette}
        stacked
        onRequestClose={() => setResumePromptMode(null)}
        actions={[
          {
            label: 'Kontynuuj',
            variant: 'primary',
            onPress: handleContinuePrompt,
          },
          {
            label: resumeDialogContent?.restartLabel || 'Zacznij od początku',
            variant: 'secondary',
            onPress: () => {
              void handleRestartPrompt();
            },
          },
        ]}
      />

      {/* Modal: Zacznij od pytania (obsługuje numery PDF, w tym 738a) */}
      <IgoStartFromModal
        visible={startFromVisible}
        questionsByPdfNumber={IGO_QUESTIONS_BY_PDF_NUMBER}
        maxPdfNumberLabel={maxPdfNumberLabel}
        palette={palette}
        onClose={() => setStartFromVisible(false)}
        onStart={handleStartFromQuestion}
      />

      {/* Modal: Szukaj (FlatList + debounce + obsługa 738a) */}
      <IgoSearchModal
        visible={searchVisible}
        questions={IGO_QUESTIONS}
        questionsByPdfNumber={IGO_QUESTIONS_BY_PDF_NUMBER}
        maxPdfNumberLabel={maxPdfNumberLabel}
        palette={palette}
        onClose={() => setSearchVisible(false)}
        onSelectQuestion={handleSelectSearchResult}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 1,
    padding: 15,
    gap: 14,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  savedBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  savedBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
