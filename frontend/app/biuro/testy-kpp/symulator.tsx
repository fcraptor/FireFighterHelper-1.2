import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  BackHandler,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { getKppPalette } from '../../../src/utils/kppTheme';
import { KPP_QUESTIONS, KPP_QUESTIONS_BY_ID } from '../../../src/data/kppQuestions';
import {
  KPP_EXAM_PASS_THRESHOLD,
  KPP_EXAM_QUESTION_COUNT,
  drawExamQuestionIds,
  evaluateExamAnswers,
  formatExamDuration,
} from '../../../src/utils/kppHelpers';
import { KppOptionKey } from '../../../src/types/kppTests';
import { saveExamToHistory } from '../../../src/services/kppStudyStorage';
import { KppQuestionView } from '../../../src/components/kpp/KppQuestionView';
import { KppBottomNavBar } from '../../../src/components/kpp/KppBottomNavBar';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';

type ExamPhase = 'in_progress' | 'summary' | 'review';

export default function TestyKppExamSimulatorScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [questionIds, setQuestionIds] = useState<number[]>(() =>
    drawExamQuestionIds(KPP_QUESTIONS, KPP_EXAM_QUESTION_COUNT),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, KppOptionKey>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [phase, setPhase] = useState<ExamPhase>('in_progress');
  const [reviewIndex, setReviewIndex] = useState(0);
  const [abortModalVisible, setAbortModalVisible] = useState(false);

  // Live exam stopwatch (runs only during 'in_progress')
  useEffect(() => {
    if (phase !== 'in_progress') return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const handleHeaderBack = useCallback(() => {
    if (phase === 'in_progress') {
      setAbortModalVisible(true);
      return;
    }
    if (phase === 'review') {
      setPhase('summary');
      return;
    }
    router.back();
  }, [phase, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (abortModalVisible) {
          setAbortModalVisible(false);
          return true;
        }
        handleHeaderBack();
        return true;
      });
      return () => sub.remove();
    }, [abortModalVisible, handleHeaderBack]),
  );

  const summary = useMemo(
    () => evaluateExamAnswers(questionIds, answers, KPP_QUESTIONS_BY_ID),
    [questionIds, answers],
  );

  const startNewExam = () => {
    setQuestionIds(drawExamQuestionIds(KPP_QUESTIONS, KPP_EXAM_QUESTION_COUNT));
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSeconds(0);
    setReviewIndex(0);
    setPhase('in_progress');
  };

  if (phase === 'summary') {
    const passed = summary.passed;
    const statusBg = passed ? palette.correctBg : palette.wrongBg;
    const statusBorder = passed ? palette.correctBorder : palette.wrongBorder;
    const statusText = passed ? palette.correctText : palette.wrongText;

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
            accessibilityLabel="Wróć do menu Testy"
          >
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>
            Wynik egzaminu
          </Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.summaryContent,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* ZDANY / NIEZDANY banner */}
          <View
            style={[
              styles.resultBanner,
              {
                backgroundColor: statusBg,
                borderColor: statusBorder,
              },
            ]}
            testID="kpp-exam-result-banner"
          >
            <Ionicons
              name={passed ? 'checkmark-circle' : 'close-circle'}
              size={64}
              color={statusBorder}
            />
            <Text style={[styles.resultStatusText, { color: statusText }]}>
              {passed ? 'ZDANY' : 'NIEZDANY'}
            </Text>
            <Text style={[styles.resultScoreText, { color: statusText }]}>
              {summary.correctCount} / {summary.total} poprawnych odpowiedzi
            </Text>
            <Text style={[styles.resultThresholdText, { color: palette.textSecondary }]}>
              Wymagane minimum: {KPP_EXAM_PASS_THRESHOLD} / {summary.total}
            </Text>
          </View>

          {/* Stats cards */}
          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <Ionicons name="time-outline" size={26} color={palette.biuroAccent} />
              <Text style={[styles.statValue, { color: palette.text }]}>
                {formatExamDuration(elapsedSeconds)}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
                Czas egzaminu
              </Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.correctBg, borderColor: palette.correctBorder },
              ]}
            >
              <Ionicons name="checkmark-circle-outline" size={26} color={palette.correctBorder} />
              <Text style={[styles.statValue, { color: palette.correctText }]}>
                {summary.correctCount}
              </Text>
              <Text style={[styles.statLabel, { color: palette.correctText }]}>Poprawne</Text>
            </View>

            <View
              style={[
                styles.statCard,
                { backgroundColor: palette.wrongBg, borderColor: palette.wrongBorder },
              ]}
            >
              <Ionicons name="close-circle-outline" size={26} color={palette.wrongBorder} />
              <Text style={[styles.statValue, { color: palette.wrongText }]}>
                {summary.wrongCount}
              </Text>
              <Text style={[styles.statLabel, { color: palette.wrongText }]}>Błędne</Text>
            </View>
          </View>

          {/* 3 action buttons */}
          <View style={styles.summaryButtons}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                setReviewIndex(0);
                setPhase('review');
              }}
              style={[styles.primarySummaryBtn, { backgroundColor: palette.biuroAccent }]}
              testID="kpp-exam-show-answers-btn"
            >
              <Ionicons name="eye-outline" size={21} color="#FFFFFF" />
              <Text style={styles.primarySummaryBtnText}>Pokaż odpowiedzi</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={startNewExam}
              style={[styles.primarySummaryBtn, { backgroundColor: '#2E7D32' }]}
              testID="kpp-exam-new-btn"
            >
              <Ionicons name="refresh" size={21} color="#FFFFFF" />
              <Text style={styles.primarySummaryBtnText}>Nowy egzamin</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.back()}
              style={[
                styles.secondarySummaryBtn,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                },
              ]}
              testID="kpp-exam-finish-btn"
            >
              <Ionicons name="exit-outline" size={21} color={palette.text} />
              <Text style={[styles.secondarySummaryBtnText, { color: palette.text }]}>
                Koniec
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'review') {
    const qId = questionIds[reviewIndex];
    const question = KPP_QUESTIONS_BY_ID.get(qId) || KPP_QUESTIONS[0];
    const userAnswer = answers[question.id];
    const isLastReview = reviewIndex === questionIds.length - 1;

    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: palette.background }]}
        edges={['top', 'left', 'right']}
      >
        <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
          <TouchableOpacity
            onPress={() => setPhase('summary')}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityLabel="Wróć do podsumowania"
          >
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.headerText }]} numberOfLines={1}>
            Przegląd odpowiedzi
          </Text>
          <View style={[styles.progressPill, { backgroundColor: palette.headerSubtleBg }]}>
            <Text style={[styles.progressText, { color: palette.headerText }]}>
              {reviewIndex + 1} / {questionIds.length}
            </Text>
          </View>
        </View>

        <KppQuestionView
          question={question}
          palette={palette}
          mode="exam_review"
          selectedOption={userAnswer}
          disabled
          subtitleBadge={
            userAnswer === question.correct ? 'Poprawna odpowiedź' : 'Błędna odpowiedź'
          }
        />

        <KppBottomNavBar
          palette={palette}
          canGoPrev={reviewIndex > 0}
          canGoNext
          onPrev={() => setReviewIndex((prev) => Math.max(0, prev - 1))}
          onNext={() => {
            if (isLastReview) {
              setPhase('summary');
            } else {
              setReviewIndex((prev) => Math.min(questionIds.length - 1, prev + 1));
            }
          }}
          rightLabel={isLastReview ? 'Podsumowanie' : 'Następne'}
          rightIcon={isLastReview ? 'stats-chart' : 'arrow-forward'}
        />
      </SafeAreaView>
    );
  }

  // phase === 'in_progress'
  const currentId = questionIds[currentIndex];
  const currentQuestion = KPP_QUESTIONS_BY_ID.get(currentId) || KPP_QUESTIONS[0];
  const currentSelected = answers[currentQuestion.id];
  const isLastQuestion = currentIndex === questionIds.length - 1;

  const handleSelectExamOption = (option: KppOptionKey) => {
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: option }));
  };

  const handleNextOrFinish = () => {
    if (!currentSelected) return;
    if (isLastQuestion) {
      const evaluated = evaluateExamAnswers(questionIds, answers, KPP_QUESTIONS_BY_ID);
      void saveExamToHistory({
        completedAt: Date.now(),
        questionIds,
        answers: { ...answers },
        total: evaluated.total,
        correctCount: evaluated.correctCount,
        wrongCount: evaluated.wrongCount,
        passed: evaluated.passed,
        durationSeconds: elapsedSeconds,
      });
      setPhase('summary');
    } else {
      setCurrentIndex((prev) => Math.min(questionIds.length - 1, prev + 1));
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      {/* Top bar: Back + title + X / 30 on top right */}
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <TouchableOpacity
          onPress={handleHeaderBack}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityLabel="Przerwij egzamin"
          testID="kpp-exam-back-btn"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.headerText }]} numberOfLines={1}>
          Symulator Egzaminu
        </Text>
        <View style={[styles.progressPill, { backgroundColor: palette.headerSubtleBg }]}>
          <Text style={[styles.progressText, { color: palette.headerText }]}>
            {currentIndex + 1} / {questionIds.length}
          </Text>
        </View>
      </View>

      <KppQuestionView
        question={currentQuestion}
        palette={palette}
        mode="exam"
        selectedOption={currentSelected}
        onSelectOption={handleSelectExamOption}
      />

      {/* Right arrow / finish button appears ONLY after selecting an answer */}
      <KppBottomNavBar
        palette={palette}
        canGoPrev={currentIndex > 0}
        canGoNext={Boolean(currentSelected)}
        hideRightButton={!currentSelected}
        onPrev={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
        onNext={handleNextOrFinish}
        rightLabel={isLastQuestion ? 'Zakończ' : 'Następne'}
        rightIcon={isLastQuestion ? 'checkmark-done' : 'arrow-forward'}
        rightAccentColor={isLastQuestion ? '#2E7D32' : undefined}
      />

      <KppConfirmModal
        visible={abortModalVisible}
        title="Przerwać egzamin?"
        message="Jeśli teraz wyjdziesz, obecne podejście do egzaminu zostanie utracone."
        palette={palette}
        onRequestClose={() => setAbortModalVisible(false)}
        actions={[
          {
            label: 'Zostań',
            variant: 'secondary',
            onPress: () => setAbortModalVisible(false),
          },
          {
            label: 'Przerwij',
            variant: 'danger',
            onPress: () => {
              setAbortModalVisible(false);
              router.back();
            },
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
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
  scrollView: {
    flex: 1,
  },
  summaryContent: {
    padding: 16,
    gap: 18,
  },
  resultBanner: {
    borderRadius: 20,
    borderWidth: 2,
    paddingVertical: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
  },
  resultStatusText: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  resultScoreText: {
    fontSize: 17,
    fontWeight: '700',
  },
  resultThresholdText: {
    fontSize: 13,
    fontWeight: '500',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 6,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  summaryButtons: {
    gap: 12,
    marginTop: 4,
  },
  primarySummaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 18,
    gap: 10,
    minHeight: 54,
  },
  primarySummaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondarySummaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 15,
    paddingHorizontal: 18,
    gap: 10,
    minHeight: 54,
  },
  secondarySummaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
