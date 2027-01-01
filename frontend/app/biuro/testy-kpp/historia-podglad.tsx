import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { getKppPalette } from '../../../src/utils/kppTheme';
import { KPP_QUESTIONS, KPP_QUESTIONS_BY_ID } from '../../../src/data/kppQuestions';
import {
  KPP_EXAM_PASS_THRESHOLD,
  formatExamDuration,
} from '../../../src/utils/kppHelpers';
import { KppExamHistoryItem } from '../../../src/types/kppTests';
import { loadExamHistoryItemById } from '../../../src/services/kppStudyStorage';
import { KppQuestionView } from '../../../src/components/kpp/KppQuestionView';
import { KppBottomNavBar } from '../../../src/components/kpp/KppBottomNavBar';

type HistoryViewPhase = 'summary' | 'review';

function formatExamDateTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function TestyKppExamHistoryDetailScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ examId?: string }>();
  const examId = typeof params.examId === 'string' ? params.examId : '';

  const [exam, setExam] = useState<KppExamHistoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<HistoryViewPhase>('summary');
  const [reviewIndex, setReviewIndex] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPhase('summary');
    setReviewIndex(0);

    void loadExamHistoryItemById(examId).then((loaded) => {
      if (!active) return;
      setExam(loaded);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [examId]);

  const handleBack = useCallback(() => {
    if (phase === 'review') {
      setPhase('summary');
      return;
    }
    router.back();
  }, [phase, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => sub.remove();
    }, [handleBack]),
  );

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: palette.background }]}
        edges={['top', 'left', 'right']}
      >
        <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, styles.headerTitleInline, { color: palette.headerText }]}>
            Wynik egzaminu
          </Text>
        </View>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={palette.biuroAccent} />
        </View>
      </SafeAreaView>
    );
  }

  if (!exam) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: palette.background }]}
        edges={['top', 'left', 'right']}
      >
        <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, styles.headerTitleInline, { color: palette.headerText }]}>
            Wynik egzaminu
          </Text>
        </View>
        <View style={styles.centerBox}>
          <Text style={[styles.notFoundText, { color: palette.textSecondary }]}>
            Nie znaleziono zapisanego egzaminu.
          </Text>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.back()}
            style={[styles.primarySummaryBtn, { backgroundColor: palette.biuroAccent }]}
          >
            <Text style={styles.primarySummaryBtnText}>Wróć do historii</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'review') {
    const qId = exam.questionIds[reviewIndex];
    const question = KPP_QUESTIONS_BY_ID.get(qId) || KPP_QUESTIONS[0];
    const userAnswer = exam.answers[question.id];
    const isLastReview = reviewIndex === exam.questionIds.length - 1;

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
          <Text style={[styles.headerTitle, styles.headerTitleInline, { color: palette.headerText }]} numberOfLines={1}>
            Przegląd odpowiedzi
          </Text>
          <View style={[styles.progressPill, { backgroundColor: palette.headerSubtleBg }]}>
            <Text style={[styles.progressText, { color: palette.headerText }]}>
              {reviewIndex + 1} / {exam.questionIds.length}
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
              setReviewIndex((prev) => Math.min(exam.questionIds.length - 1, prev + 1));
            }
          }}
          rightLabel={isLastReview ? 'Podsumowanie' : 'Następne'}
          rightIcon={isLastReview ? 'stats-chart' : 'arrow-forward'}
        />
      </SafeAreaView>
    );
  }

  // phase === 'summary'
  const passed = exam.passed;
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
          accessibilityLabel="Wróć do historii egzaminów"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>
            Wynik egzaminu
          </Text>
          <Text style={styles.headerSubtitle}>{formatExamDateTime(exam.completedAt)}</Text>
        </View>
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
          testID="kpp-history-result-banner"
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
            {exam.correctCount} / {exam.total} poprawnych odpowiedzi
          </Text>
          <Text style={[styles.resultThresholdText, { color: palette.textSecondary }]}>
            Wymagane minimum: {KPP_EXAM_PASS_THRESHOLD} / {exam.total}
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
              {formatExamDuration(exam.durationSeconds)}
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
              {exam.correctCount}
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
              {exam.wrongCount}
            </Text>
            <Text style={[styles.statLabel, { color: palette.wrongText }]}>Błędne</Text>
          </View>
        </View>

        {/* Action buttons */}
        <View style={styles.summaryButtons}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
              setReviewIndex(0);
              setPhase('review');
            }}
            style={[styles.primarySummaryBtn, { backgroundColor: palette.biuroAccent }]}
            testID="kpp-history-show-answers-btn"
          >
            <Ionicons name="eye-outline" size={21} color="#FFFFFF" />
            <Text style={styles.primarySummaryBtnText}>Pokaż odpowiedzi</Text>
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
            testID="kpp-history-back-btn"
          >
            <Ionicons name="arrow-back" size={21} color={palette.text} />
            <Text style={[styles.secondarySummaryBtnText, { color: palette.text }]}>
              Wróć do historii
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerTitleInline: {
    flex: 1,
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 1,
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
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  notFoundText: {
    fontSize: 15,
    textAlign: 'center',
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
