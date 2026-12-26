import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { getKppPalette } from '../../../src/utils/kppTheme';
import { KPP_QUESTIONS, KPP_TOTAL_QUESTIONS } from '../../../src/data/kppQuestions';
import {
  clearAnswerKeyProgress,
  loadAllSavedKppProgress,
} from '../../../src/services/kppStudyStorage';
import { KppAllSavedProgress } from '../../../src/types/kppTests';
import { KppStartFromModal } from '../../../src/components/kpp/KppStartFromModal';
import { KppSearchModal } from '../../../src/components/kpp/KppSearchModal';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';

type ResumePromptMode = 'sequential' | 'answer_key' | 'start_from' | 'random' | null;

const EMPTY_PROGRESS: KppAllSavedProgress = {
  sequential: null,
  start_from: null,
  random: null,
  answer_key: null,
};

export default function TestyKppNaukaMenuScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();

  const [savedProgress, setSavedProgress] = useState<KppAllSavedProgress>(EMPTY_PROGRESS);
  const [resumePromptMode, setResumePromptMode] = useState<ResumePromptMode>(null);
  const [startFromVisible, setStartFromVisible] = useState(false);
  const [searchVisible, setSearchVisible] = useState(false);

  const refreshSavedProgress = useCallback(async () => {
    const loaded = await loadAllSavedKppProgress();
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
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode: 'sequential' },
    } as any);
  };

  const handleOpenAnswerKey = async () => {
    const latest = await refreshSavedProgress();
    if (latest.answer_key && latest.answer_key.currentIndex > 0) {
      setResumePromptMode('answer_key');
      return;
    }
    router.push('/biuro/testy-kpp/klucz' as any);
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
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode: 'random' },
    } as any);
  };

  const handleContinuePrompt = () => {
    const mode = resumePromptMode;
    setResumePromptMode(null);
    if (!mode) return;

    if (mode === 'answer_key') {
      router.push({
        pathname: '/biuro/testy-kpp/klucz',
        params: { resume: '1' },
      } as any);
      return;
    }

    router.push({
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode, resume: '1' },
    } as any);
  };

  const handleRestartPrompt = async () => {
    const mode = resumePromptMode;
    setResumePromptMode(null);
    if (!mode) return;

    if (mode === 'answer_key') {
      await clearAnswerKeyProgress();
      setSavedProgress((prev) => ({ ...prev, answer_key: null }));
      router.push('/biuro/testy-kpp/klucz' as any);
      return;
    }

    if (mode === 'start_from') {
      setStartFromVisible(true);
      return;
    }

    router.push({
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode },
    } as any);
  };

  const handleStartFromQuestion = (questionId: number) => {
    setStartFromVisible(false);
    router.push({
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode: 'start_from', startId: String(questionId) },
    } as any);
  };

  const handleSelectSearchResult = (questionId: number) => {
    setSearchVisible(false);
    router.push({
      pathname: '/biuro/testy-kpp/nauka-sesja',
      params: { mode: 'search', startId: String(questionId) },
    } as any);
  };

  const resumeDialogContent = useMemo(() => {
    if (resumePromptMode === 'sequential' && savedProgress.sequential) {
      const s = savedProgress.sequential;
      return {
        title: 'Pytania i odpowiedzi',
        message: `Masz zapisany postęp (pytanie ${s.currentIndex + 1} / ${s.questionIds.length}, poprawne: ${s.correctCount}, błędne: ${s.wrongCount}). Czy chcesz kontynuować?`,
        restartLabel: 'Zacznij od początku',
      };
    }

    if (resumePromptMode === 'answer_key' && savedProgress.answer_key) {
      const qNum = Math.min(savedProgress.answer_key.currentIndex + 1, KPP_TOTAL_QUESTIONS);
      return {
        title: 'Klucz odpowiedzi',
        message: `Ostatnio przeglądane pytanie: ${qNum} / ${KPP_TOTAL_QUESTIONS}. Czy chcesz kontynuować od tego miejsca?`,
        restartLabel: 'Zacznij od początku',
      };
    }

    if (resumePromptMode === 'start_from' && savedProgress.start_from) {
      const s = savedProgress.start_from;
      const qId = s.questionIds[s.currentIndex] ?? s.currentIndex + 1;
      return {
        title: 'Zacznij od pytania',
        message: `Masz zapisany postęp (pytanie nr ${qId}, poprawne: ${s.correctCount}, błędne: ${s.wrongCount}). Czy chcesz kontynuować?`,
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
      subtitle: `Przegląd wszystkich ${KPP_TOTAL_QUESTIONS} pytań z zaznaczoną poprawną odpowiedzią`,
      icon: 'key',
      color: '#2E7D32',
      badge:
        savedProgress.answer_key && savedProgress.answer_key.currentIndex > 0
          ? `Zapisany postęp: ${Math.min(savedProgress.answer_key.currentIndex + 1, KPP_TOTAL_QUESTIONS)}/${KPP_TOTAL_QUESTIONS}`
          : undefined,
      onPress: handleOpenAnswerKey,
    },
    {
      key: 'start-from',
      title: 'Zacznij od pytania',
      subtitle: `Wybierz numer pytania (1–${KPP_TOTAL_QUESTIONS}) i ucz się dalej po kolei`,
      icon: 'play-skip-forward',
      color: '#EF6C00',
      badge: savedProgress.start_from
        ? `Zapisany postęp: pyt. ${savedProgress.start_from.questionIds[savedProgress.start_from.currentIndex] ?? savedProgress.start_from.currentIndex + 1}/${savedProgress.start_from.questionIds.length}`
        : undefined,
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
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>Nauka</Text>
          <Text style={styles.headerSubtitle}>Baza {KPP_TOTAL_QUESTIONS} pytań KPP</Text>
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
            testID={`kpp-nauka-${item.key}-btn`}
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

      {/* Modal: Zacznij od pytania */}
      <KppStartFromModal
        visible={startFromVisible}
        maxQuestionId={KPP_TOTAL_QUESTIONS}
        palette={palette}
        onClose={() => setStartFromVisible(false)}
        onStart={handleStartFromQuestion}
      />

      {/* Modal: Szukaj */}
      <KppSearchModal
        visible={searchVisible}
        questions={KPP_QUESTIONS}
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
