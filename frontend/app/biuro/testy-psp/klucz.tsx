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
import { useTheme } from '../../../src/contexts/ThemeContext';
import { IGO_QUESTIONS, IGO_TOTAL_QUESTIONS } from '../../../src/data/igoQuestions';
import {
  loadIgoAnswerKeyProgress,
  saveIgoAnswerKeyProgress,
} from '../../../src/services/igoStudyStorage';
import { getKppPalette } from '../../../src/utils/kppTheme';

export default function TestyPspAnswerKeyScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();
  const params = useLocalSearchParams<{ resume?: string }>();
  const resumeParam = Array.isArray(params.resume) ? params.resume[0] : params.resume;

  const [ready, setReady] = useState(resumeParam !== '1');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (resumeParam !== '1') {
      setCurrentIndex(0);
      setReady(true);
      return;
    }

    let active = true;
    loadIgoAnswerKeyProgress().then((saved) => {
      if (!active) return;
      if (saved && saved.currentIndex > 0) {
        const clamped = Math.max(0, Math.min(saved.currentIndex, IGO_TOTAL_QUESTIONS - 1));
        setCurrentIndex(clamped);
      } else {
        setCurrentIndex(0);
      }
      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [resumeParam]);

  useEffect(() => {
    if (!ready) return;
    void saveIgoAnswerKeyProgress(currentIndex);
  }, [ready, currentIndex]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [router]),
  );

  const currentQuestion = IGO_QUESTIONS[currentIndex] || IGO_QUESTIONS[0];

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => Math.min(IGO_TOTAL_QUESTIONS - 1, prev + 1));
  };

  if (!ready) {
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
      {/* Top bar */}
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityLabel="Wróć do menu Testy"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: palette.headerText }]} numberOfLines={1}>
          Klucz odpowiedzi
        </Text>
        <View style={[styles.progressPill, { backgroundColor: palette.headerSubtleBg }]}>
          <Text style={[styles.progressText, { color: palette.headerText }]}>
            {currentIndex + 1} / {IGO_TOTAL_QUESTIONS}
          </Text>
        </View>
      </View>

      <IgoQuestionView
        question={currentQuestion}
        palette={palette}
        mode="answer_key"
        disabled
        subtitleBadge="Poprawna odpowiedź"
      />

      <KppBottomNavBar
        palette={palette}
        canGoPrev={currentIndex > 0}
        canGoNext={currentIndex < IGO_TOTAL_QUESTIONS - 1}
        onPrev={handlePrev}
        onNext={handleNext}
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
});
