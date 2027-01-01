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
import { KPP_EXAM_PASS_THRESHOLD, KPP_EXAM_QUESTION_COUNT } from '../../../src/utils/kppHelpers';
import { KPP_TOTAL_QUESTIONS } from '../../../src/data/kppQuestions';
import { loadExamHistory } from '../../../src/services/kppStudyStorage';

export default function TestyKppMenuScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();
  const [historyStats, setHistoryStats] = useState<{ total: number; passed: number }>({
    total: 0,
    passed: 0,
  });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadExamHistory().then((items) => {
        if (!active) return;
        const passed = items.filter((item) => item.passed).length;
        setHistoryStats({ total: items.length, passed });
      });

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        router.back();
        return true;
      });
      return () => {
        active = false;
        sub.remove();
      };
    }, [router]),
  );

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
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>Testy</Text>
          <Text style={styles.headerSubtitle}>Wybierz tryb pracy z bazą KPP</Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Przycisk 1: Nauka */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.push('/biuro/testy-kpp/nauka' as any)}
          style={[
            styles.menuCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
          testID="kpp-menu-nauka-btn"
        >
          <View style={[styles.iconCircle, { backgroundColor: '#2E7D32' }]}>
            <Ionicons name="book" size={34} color="#FFFFFF" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Nauka</Text>
            <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
              Wszystkie {KPP_TOTAL_QUESTIONS} pytań po kolei, klucz odpowiedzi, tryb losowy, wyszukiwanie i powtórka błędów
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={palette.textSecondary} />
        </TouchableOpacity>

        {/* Przycisk 2: Symulator Egzaminu */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.push('/biuro/testy-kpp/symulator' as any)}
          style={[
            styles.menuCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
          testID="kpp-menu-symulator-btn"
        >
          <View style={[styles.iconCircle, { backgroundColor: '#1565C0' }]}>
            <Ionicons name="timer" size={34} color="#FFFFFF" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Symulator Egzaminu</Text>
            <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
              {KPP_EXAM_QUESTION_COUNT} losowych pytań ze stoperem • próg zaliczenia {KPP_EXAM_PASS_THRESHOLD}/{KPP_EXAM_QUESTION_COUNT}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={palette.textSecondary} />
        </TouchableOpacity>

        {/* Przycisk 3: Historia egzaminów */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.push('/biuro/testy-kpp/historia' as any)}
          style={[
            styles.menuCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
          testID="kpp-menu-historia-btn"
        >
          <View style={[styles.iconCircle, { backgroundColor: '#6A1B9A' }]}>
            <Ionicons name="time" size={34} color="#FFFFFF" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Historia egzaminów</Text>
            <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
              {historyStats.total > 0
                ? `Zapisane egzaminy: ${historyStats.total} • Zdane: ${historyStats.passed} • Podgląd odpowiedzi`
                : 'Przeglądaj wykonane wcześniej egzaminy, wyniki oraz swoje odpowiedzi'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={palette.textSecondary} />
        </TouchableOpacity>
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
    gap: 16,
    paddingBottom: 32,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
});
