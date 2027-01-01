import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { getKppPalette } from '../../../src/utils/kppTheme';
import { formatExamDuration } from '../../../src/utils/kppHelpers';
import { KppExamHistoryItem } from '../../../src/types/kppTests';
import {
  clearExamHistory,
  deleteExamHistoryItem,
  loadExamHistory,
} from '../../../src/services/kppStudyStorage';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';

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

export default function TestyKppExamHistoryScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();

  const [exams, setExams] = useState<KppExamHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<KppExamHistoryItem | null>(null);
  const [clearAllModalVisible, setClearAllModalVisible] = useState(false);

  const refreshHistory = useCallback(async () => {
    const loaded = await loadExamHistory();
    setExams(loaded);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (deleteTarget) {
          setDeleteTarget(null);
          return true;
        }
        if (clearAllModalVisible) {
          setClearAllModalVisible(false);
          return true;
        }
        router.back();
        return true;
      });
      return () => sub.remove();
    }, [refreshHistory, deleteTarget, clearAllModalVisible, router]),
  );

  const stats = useMemo(() => {
    const passed = exams.filter((item) => item.passed).length;
    const failed = exams.length - passed;
    return { total: exams.length, passed, failed };
  }, [exams]);

  const handleDeleteSingle = async () => {
    if (!deleteTarget) return;
    const updated = await deleteExamHistoryItem(deleteTarget.id);
    setDeleteTarget(null);
    setExams(updated);
  };

  const handleClearAll = async () => {
    await clearExamHistory();
    setClearAllModalVisible(false);
    setExams([]);
  };

  const renderExamCard = ({ item }: { item: KppExamHistoryItem }) => {
    const statusBg = item.passed ? palette.correctBg : palette.wrongBg;
    const statusBorder = item.passed ? palette.correctBorder : palette.wrongBorder;
    const statusText = item.passed ? palette.correctText : palette.wrongText;

    return (
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={() =>
          router.push({
            pathname: '/biuro/testy-kpp/historia-podglad',
            params: { examId: item.id },
          } as any)
        }
        style={[
          styles.examCard,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
        ]}
        testID={`kpp-history-item-${item.id}`}
      >
        <View
          style={[
            styles.statusIconBox,
            {
              backgroundColor: statusBg,
              borderColor: statusBorder,
            },
          ]}
        >
          <Ionicons
            name={item.passed ? 'checkmark-circle' : 'close-circle'}
            size={28}
            color={statusBorder}
          />
        </View>

        <View style={styles.examCardBody}>
          <View style={styles.examTopRow}>
            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: statusBg,
                  borderColor: statusBorder,
                },
              ]}
            >
              <Text style={[styles.statusBadgeText, { color: statusText }]}>
                {item.passed ? 'ZDANY' : 'NIEZDANY'}
              </Text>
            </View>
            <Text style={[styles.scoreText, { color: palette.text }]}>
              {item.correctCount} / {item.total} poprawnych
            </Text>
          </View>

          <View style={styles.examMetaRow}>
            <View style={styles.metaChip}>
              <Ionicons name="calendar-outline" size={13} color={palette.textSecondary} />
              <Text style={[styles.metaText, { color: palette.textSecondary }]}>
                {formatExamDateTime(item.completedAt)}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="time-outline" size={13} color={palette.textSecondary} />
              <Text style={[styles.metaText, { color: palette.textSecondary }]}>
                {formatExamDuration(item.durationSeconds)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.examRightActions}>
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              setDeleteTarget(item);
            }}
            hitSlop={8}
            style={styles.deleteIconBtn}
            accessibilityLabel="Usuń egzamin z historii"
          >
            <Ionicons name="trash-outline" size={18} color={palette.textSecondary} />
          </TouchableOpacity>
          <Ionicons name="chevron-forward" size={20} color={palette.textSecondary} />
        </View>
      </TouchableOpacity>
    );
  };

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
            Historia egzaminów
          </Text>
          <Text style={styles.headerSubtitle}>Wykonane egzaminy KPP</Text>
        </View>
        {exams.length > 0 ? (
          <TouchableOpacity
            onPress={() => setClearAllModalVisible(true)}
            style={styles.clearAllBtn}
            hitSlop={8}
            accessibilityLabel="Wyczyść historię egzaminów"
            testID="kpp-history-clear-all-btn"
          >
            <Ionicons name="trash-outline" size={21} color={palette.headerText} />
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={palette.biuroAccent} />
        </View>
      ) : (
        <FlatList
          data={exams}
          keyExtractor={(item) => item.id}
          renderItem={renderExamCard}
          contentContainerStyle={
            exams.length === 0 ? styles.emptyListContent : styles.listContent
          }
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            exams.length > 0 ? (
              <View style={styles.summaryStrip}>
                <View
                  style={[
                    styles.summaryChip,
                    { backgroundColor: palette.card, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.summaryChipValue, { color: palette.text }]}>
                    {stats.total}
                  </Text>
                  <Text style={[styles.summaryChipLabel, { color: palette.textSecondary }]}>
                    Wszystkie
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryChip,
                    { backgroundColor: palette.correctBg, borderColor: palette.correctBorder },
                  ]}
                >
                  <Text style={[styles.summaryChipValue, { color: palette.correctText }]}>
                    {stats.passed}
                  </Text>
                  <Text style={[styles.summaryChipLabel, { color: palette.correctText }]}>
                    Zdane
                  </Text>
                </View>

                <View
                  style={[
                    styles.summaryChip,
                    { backgroundColor: palette.wrongBg, borderColor: palette.wrongBorder },
                  ]}
                >
                  <Text style={[styles.summaryChipValue, { color: palette.wrongText }]}>
                    {stats.failed}
                  </Text>
                  <Text style={[styles.summaryChipLabel, { color: palette.wrongText }]}>
                    Niezdane
                  </Text>
                </View>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: palette.card, borderColor: palette.border },
                ]}
              >
                <Ionicons name="time-outline" size={44} color={palette.biuroAccent} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                Brak zapisanych egzaminów
              </Text>
              <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
                Ukończ egzamin w Symulatorze Egzaminu, aby zapisał się tutaj razem z wynikiem i
                podglądem wszystkich odpowiedzi.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/biuro/testy-kpp/symulator' as any)}
                style={[styles.startExamBtn, { backgroundColor: palette.biuroAccent }]}
                testID="kpp-history-start-exam-btn"
              >
                <Ionicons name="timer-outline" size={20} color="#FFFFFF" />
                <Text style={styles.startExamBtnText}>Rozpocznij egzamin</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}

      <KppConfirmModal
        visible={Boolean(deleteTarget)}
        title="Usunąć egzamin z historii?"
        message={
          deleteTarget
            ? `Czy na pewno chcesz usunąć egzamin z dnia ${formatExamDateTime(deleteTarget.completedAt)} (${deleteTarget.correctCount}/${deleteTarget.total})?`
            : ''
        }
        palette={palette}
        onRequestClose={() => setDeleteTarget(null)}
        actions={[
          {
            label: 'Anuluj',
            variant: 'secondary',
            onPress: () => setDeleteTarget(null),
          },
          {
            label: 'Usuń',
            variant: 'danger',
            onPress: () => {
              void handleDeleteSingle();
            },
          },
        ]}
      />

      <KppConfirmModal
        visible={clearAllModalVisible}
        title="Wyczyścić historię egzaminów?"
        message="Wszystkie zapisane podejścia do egzaminu KPP zostaną trwale usunięte."
        palette={palette}
        onRequestClose={() => setClearAllModalVisible(false)}
        actions={[
          {
            label: 'Anuluj',
            variant: 'secondary',
            onPress: () => setClearAllModalVisible(false),
          },
          {
            label: 'Wyczyść wszystko',
            variant: 'danger',
            onPress: () => {
              void handleClearAll();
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
  clearAllBtn: {
    padding: 6,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 10,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  summaryStrip: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 4,
  },
  summaryChip: {
    flex: 1,
    borderRadius: 13,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 2,
  },
  summaryChipValue: {
    fontSize: 19,
    fontWeight: '800',
  },
  summaryChipLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  examCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 12,
  },
  statusIconBox: {
    width: 48,
    height: 48,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  examCardBody: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  examTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  scoreText: {
    fontSize: 15,
    fontWeight: '700',
  },
  examMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  examRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  deleteIconBtn: {
    padding: 6,
  },
  emptyBox: {
    alignItems: 'center',
    gap: 12,
  },
  emptyIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  startExamBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 20,
    gap: 8,
    marginTop: 6,
  },
  startExamBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
