import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useKeyboardScroll } from '../../src/hooks/useKeyboardScroll';
import {
  AGE_GROUPS,
  BEEP_TEST_MAX_LEVEL,
  BEEP_TEST_MIN_LEVEL,
  FitnessGender,
  FitnessServiceType,
  GRADE_THRESHOLDS,
  PSP_FITNESS_MAX_TRIAL_POINTS,
} from '../../src/constants/pspFitnessTables';
import {
  calculatePspFitness,
  formatEnvelopeTimeInput,
  getBeepTestMaxShuttle,
  parseDecimalInput,
} from '../../src/utils/pspFitnessCalculator';
import {
  PspFitnessHistoryItem,
  clearPspFitnessHistory,
  deletePspFitnessHistoryItem,
  loadPspFitnessHistory,
  loadPspFitnessProfile,
  savePspFitnessHistoryItem,
  savePspFitnessProfile,
} from '../../src/services/pspFitnessStorage';

const ACCENT_ORANGE = '#E65100';
const PASS_GREEN = '#2E7D32';
const WARN_AMBER = '#D97706';
const FAIL_RED = '#C62828';

type ActiveTab = 'calculator' | 'history';

const formatNumPl = (value: number, decimals: number = 2): string =>
  value.toFixed(decimals).replace('.', ',');

const formatDateTimePl = (timestamp: number): string => {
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
};

export default function TestSprawnosciScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');

  // Dane strażaka
  const [gender, setGender] = useState<FitnessGender>('male');
  const [serviceType, setServiceType] = useState<FitnessServiceType>('combat');
  const [ageInput, setAgeInput] = useState('30');
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Wyniki prób
  const [pullups, setPullups] = useState(11);
  const [pullupsText, setPullupsText] = useState('11');
  const [pullupsFailed, setPullupsFailed] = useState(false);

  const [medicineBallText, setMedicineBallText] = useState('7,50');
  const [medicineBallFailed, setMedicineBallFailed] = useState(false);

  const [envelopeText, setEnvelopeText] = useState('23,00');
  const [envelopeFailed, setEnvelopeFailed] = useState(false);

  const [beepLevel, setBeepLevel] = useState(9);
  const [beepShuttle, setBeepShuttle] = useState(4);
  const [beepFailed, setBeepFailed] = useState(false);

  // Sekcja zasad + historia + info o wieku
  const [rulesExpanded, setRulesExpanded] = useState(false);
  const [ageInfoModalVisible, setAgeInfoModalVisible] = useState(false);
  const [history, setHistory] = useState<PspFitnessHistoryItem[]>([]);
  const [savedBannerVisible, setSavedBannerVisible] = useState(false);

  const {
    scrollViewRef: calcScrollRef,
    keyboardPaddingBottom,
    scrollViewProps: keyboardScrollProps,
  } = useKeyboardScroll({
    enabled: activeTab === 'calculator' && !ageInfoModalVisible,
  });

  const refreshHistory = useCallback(async () => {
    const loaded = await loadPspFitnessHistory();
    setHistory(loaded);
  }, []);

  useEffect(() => {
    let active = true;
    void loadPspFitnessProfile().then((prof) => {
      if (!active) return;
      if (prof) {
        setGender(prof.gender);
        setServiceType(prof.serviceType);
        setAgeInput(String(prof.age));
      }
      setProfileLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshHistory();
    }, [refreshHistory]),
  );

  const parsedAge = useMemo(() => {
    const digits = ageInput.replace(/\D/g, '');
    if (!digits) return 0;
    const val = Number.parseInt(digits, 10);
    return Number.isFinite(val) ? val : 0;
  }, [ageInput]);

  useEffect(() => {
    if (!profileLoaded || parsedAge < 18 || parsedAge > 80) return;
    void savePspFitnessProfile({ gender, serviceType, age: parsedAge });
  }, [gender, serviceType, parsedAge, profileLoaded]);

  const parsedMedicineBall = useMemo(() => parseDecimalInput(medicineBallText) ?? 0, [medicineBallText]);
  const parsedEnvelope = useMemo(() => parseDecimalInput(envelopeText), [envelopeText]);
  const maxShuttleForLevel = useMemo(() => getBeepTestMaxShuttle(beepLevel), [beepLevel]);

  const result = useMemo(
    () =>
      calculatePspFitness({
        gender,
        serviceType,
        age: parsedAge,
        pullups,
        pullupsFailed,
        medicineBallMeters: parsedMedicineBall,
        medicineBallFailed,
        envelopeRunSeconds: parsedEnvelope,
        envelopeRunFailed: envelopeFailed,
        beepTest: { level: beepLevel, shuttle: beepShuttle },
        beepTestFailed: beepFailed,
      }),
    [
      gender,
      serviceType,
      parsedAge,
      pullups,
      pullupsFailed,
      parsedMedicineBall,
      medicineBallFailed,
      parsedEnvelope,
      envelopeFailed,
      beepLevel,
      beepShuttle,
      beepFailed,
    ],
  );

  const handlePullupsStep = (delta: number) => {
    const next = Math.max(0, Math.min(60, pullups + delta));
    setPullups(next);
    setPullupsText(String(next));
    if (pullupsFailed && delta > 0) setPullupsFailed(false);
  };

  const handlePullupsTextChange = (raw: string) => {
    const clean = raw.replace(/\D/g, '').slice(0, 2);
    setPullupsText(clean);
    setPullups(clean ? Number.parseInt(clean, 10) : 0);
  };

  const handleMedicineBallStep = (deltaMeters: number) => {
    const current = parseDecimalInput(medicineBallText) ?? 5.0;
    const next = Math.max(0, Math.min(20, Math.round((current + deltaMeters) * 100) / 100));
    setMedicineBallText(formatNumPl(next, 2));
    if (medicineBallFailed && deltaMeters > 0) setMedicineBallFailed(false);
  };

  const handleBeepLevelChange = (delta: number) => {
    const nextLevel = Math.max(BEEP_TEST_MIN_LEVEL, Math.min(BEEP_TEST_MAX_LEVEL, beepLevel + delta));
    const nextMaxShuttle = getBeepTestMaxShuttle(nextLevel);
    setBeepLevel(nextLevel);
    setBeepShuttle((prev) => Math.min(prev, nextMaxShuttle));
  };

  const handleBeepShuttleChange = (delta: number) => {
    if (delta > 0) {
      if (beepShuttle < maxShuttleForLevel) {
        setBeepShuttle(beepShuttle + 1);
      } else if (beepLevel < BEEP_TEST_MAX_LEVEL) {
        setBeepLevel(beepLevel + 1);
        setBeepShuttle(1);
      }
    } else if (delta < 0) {
      if (beepShuttle > 1) {
        setBeepShuttle(beepShuttle - 1);
      } else if (beepLevel > BEEP_TEST_MIN_LEVEL) {
        const prevLevel = beepLevel - 1;
        setBeepLevel(prevLevel);
        setBeepShuttle(getBeepTestMaxShuttle(prevLevel));
      }
    }
  };

  const handleResetForm = () => {
    setPullups(0);
    setPullupsText('0');
    setPullupsFailed(false);
    setMedicineBallText('');
    setMedicineBallFailed(false);
    setEnvelopeText('');
    setEnvelopeFailed(false);
    setBeepLevel(1);
    setBeepShuttle(1);
    setBeepFailed(false);
  };

  const handleSaveToHistory = async () => {
    const trial1ValueLabel =
      result.firstTrialType === 'pullups'
        ? pullupsFailed
          ? 'Drążek: dyskw.'
          : `Drążek: ${pullups} powt.`
        : medicineBallFailed
          ? 'Piłka 2 kg: dyskw.'
          : `Piłka 2 kg: ${formatNumPl(parsedMedicineBall, 2)} m`;

    const trial2ValueLabel = envelopeFailed
      ? 'Koperta: dyskw.'
      : parsedEnvelope !== null
        ? `Koperta: ${formatNumPl(parsedEnvelope, 2)} s`
        : 'Koperta: —';

    const trial3ValueLabel = beepFailed
      ? 'Beep: dyskw.'
      : `Beep: ${beepLevel}-${beepShuttle} (${result.beepTestDistanceMeters} m)`;

    await savePspFitnessHistoryItem({
      savedAt: Date.now(),
      gender,
      serviceType,
      age: parsedAge,
      ageGroupRoman: result.ageGroup.roman,
      preferencePoints: result.preferencePoints,
      firstTrialType: result.firstTrialType,
      trial1ValueLabel,
      trial1Points: result.trial1Points,
      trial2ValueLabel,
      trial2Points: result.trial2Points,
      trial3ValueLabel,
      trial3Points: result.trial3Points,
      rawAverage: result.rawAverage,
      totalExact: result.totalExact,
      totalRounded: result.totalRounded,
      grade: result.grade,
      gradeLabel: result.gradeLabel,
      passed: result.passed,
    });

    await refreshHistory();
    setSavedBannerVisible(true);
    setTimeout(() => setSavedBannerVisible(false), 2200);
  };

  const handleDeleteHistoryItem = (item: PspFitnessHistoryItem) => {
    Alert.alert(
      'Usunąć wynik?',
      `Czy na pewno chcesz usunąć wpis z ${formatDateTimePl(item.savedAt)} (ocena ${item.grade} – ${item.gradeLabel})?`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: async () => {
            const updated = await deletePspFitnessHistoryItem(item.id);
            setHistory(updated);
          },
        },
      ],
    );
  };

  const handleClearAllHistory = () => {
    Alert.alert(
      'Wyczyścić historię wyników?',
      'Wszystkie zapisane wyniki testu sprawności fizycznej zostaną trwale usunięte.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Wyczyść wszystko',
          style: 'destructive',
          onPress: async () => {
            await clearPspFitnessHistory();
            setHistory([]);
          },
        },
      ],
    );
  };

  const statusColor = !result.passed
    ? FAIL_RED
    : result.grade === 2
      ? WARN_AMBER
      : PASS_GREEN;

  const statusBg = !result.passed
    ? isDark
      ? 'rgba(198, 40, 40, 0.22)'
      : '#FFEBEE'
    : result.grade === 2
      ? isDark
        ? 'rgba(217, 119, 6, 0.22)'
        : '#FFF8E1'
      : isDark
        ? 'rgba(46, 125, 50, 0.22)'
        : '#E8F5E9';

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      {/* Górny przełącznik: Kalkulator / Historia */}
      <View
        style={[
          styles.topTabsBar,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => setActiveTab('calculator')}
          activeOpacity={0.8}
          style={[
            styles.topTabBtn,
            activeTab === 'calculator' && { backgroundColor: '#1565C0' },
          ]}
          testID="psp-fitness-tab-calculator"
        >
          <Ionicons
            name="calculator-outline"
            size={18}
            color={activeTab === 'calculator' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.topTabText,
              { color: activeTab === 'calculator' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Kalkulator
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('history')}
          activeOpacity={0.8}
          style={[
            styles.topTabBtn,
            activeTab === 'history' && { backgroundColor: '#1565C0' },
          ]}
          testID="psp-fitness-tab-history"
        >
          <Ionicons
            name="time-outline"
            size={18}
            color={activeTab === 'history' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.topTabText,
              { color: activeTab === 'history' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Historia ({history.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'history' ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {history.length > 0 ? (
            <>
              <View style={styles.historyHeaderRow}>
                <Text style={[styles.historyCountText, { color: colors.textSecondary }]}>
                  Zapisane wyniki: {history.length}
                </Text>
                <TouchableOpacity
                  onPress={handleClearAllHistory}
                  style={[styles.clearHistoryBtn, { borderColor: FAIL_RED }]}
                  testID="psp-fitness-clear-history-btn"
                >
                  <Ionicons name="trash-outline" size={16} color={FAIL_RED} />
                  <Text style={[styles.clearHistoryText, { color: FAIL_RED }]}>
                    Wyczyść historię
                  </Text>
                </TouchableOpacity>
              </View>

              {history.map((item) => {
                const itemColor = !item.passed
                  ? FAIL_RED
                  : item.grade === 2
                    ? WARN_AMBER
                    : PASS_GREEN;
                const itemBg = !item.passed
                  ? isDark
                    ? 'rgba(198, 40, 40, 0.2)'
                    : '#FFEBEE'
                  : item.grade === 2
                    ? isDark
                      ? 'rgba(217, 119, 6, 0.2)'
                      : '#FFF8E1'
                    : isDark
                      ? 'rgba(46, 125, 50, 0.2)'
                      : '#E8F5E9';

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.card,
                      styles.historyCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                    testID={`psp-fitness-history-item-${item.id}`}
                  >
                    <View style={styles.historyCardTop}>
                      <View
                        style={[
                          styles.historyStatusBadge,
                          { backgroundColor: itemBg, borderColor: itemColor },
                        ]}
                      >
                        <Text style={[styles.historyStatusText, { color: itemColor }]}>
                          {item.passed ? 'ZALICZONY' : 'NIEZALICZONY'}
                        </Text>
                      </View>
                      <Text style={[styles.historyGradeText, { color: colors.text }]}>
                        Ocena {item.grade} ({item.gradeLabel})
                      </Text>
                      <TouchableOpacity
                        onPress={() => handleDeleteHistoryItem(item)}
                        hitSlop={8}
                        style={styles.historyDeleteBtn}
                        accessibilityLabel="Usuń wynik z historii"
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.textSecondary} />
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.historyMetaLine, { color: colors.textSecondary }]}>
                      {formatDateTimePl(item.savedAt)} • {item.gender === 'male' ? 'M' : 'K'},{' '}
                      {item.age} lat (Gr. {item.ageGroupRoman}, +{item.preferencePoints} pkt)
                    </Text>

                    <View
                      style={[
                        styles.historyTrialsBox,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.historyTrialLine, { color: colors.text }]}>
                        1. {item.trial1ValueLabel} — <Text style={styles.bold}>{item.trial1Points} pkt</Text>
                      </Text>
                      <Text style={[styles.historyTrialLine, { color: colors.text }]}>
                        2. {item.trial2ValueLabel} — <Text style={styles.bold}>{item.trial2Points} pkt</Text>
                      </Text>
                      <Text style={[styles.historyTrialLine, { color: colors.text }]}>
                        3. {item.trial3ValueLabel} — <Text style={styles.bold}>{item.trial3Points} pkt</Text>
                      </Text>
                    </View>

                    <View style={styles.historyScoreRow}>
                      <Text style={[styles.historyScoreDetail, { color: colors.textSecondary }]}>
                        Śr. {formatNumPl(item.rawAverage, 2)} + {item.preferencePoints} pref. ={' '}
                        {formatNumPl(item.totalExact, 2)} pkt
                      </Text>
                      <Text style={[styles.historyScoreTotal, { color: itemColor }]}>
                        {item.totalRounded} pkt
                      </Text>
                    </View>
                  </View>
                );
              })}
            </>
          ) : (
            <View style={styles.emptyHistoryBox}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Ionicons name="fitness-outline" size={44} color={ACCENT_ORANGE} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Brak zapisanych wyników
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Wpisz wyniki swoich prób w kalkulatorze i kliknij „Zapisz wynik w historii”, aby
                śledzić swoje postępy.
              </Text>
            </View>
          )}
        </ScrollView>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            ref={calcScrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              keyboardPaddingBottom > 0 && { paddingBottom: keyboardPaddingBottom },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            {...keyboardScrollProps}
          >
            {/* ============================================================
                SEKCJA 1 – DANE STRAŻAKA
               ============================================================ */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="person-outline" size={19} color="#1565C0" />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>1. Dane strażaka</Text>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Płeć</Text>
              <View
                style={[
                  styles.segmented,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setGender('male')}
                  style={[styles.segmentBtn, gender === 'male' && { backgroundColor: '#1565C0' }]}
                  testID="psp-fitness-gender-male"
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: gender === 'male' ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    Mężczyzna
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setGender('female')}
                  style={[styles.segmentBtn, gender === 'female' && { backgroundColor: '#1565C0' }]}
                  testID="psp-fitness-gender-female"
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: gender === 'female' ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    Kobieta
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Charakter służby
              </Text>
              <View
                style={[
                  styles.segmented,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => setServiceType('combat')}
                  style={[
                    styles.segmentBtn,
                    serviceType === 'combat' && { backgroundColor: '#C8102E' },
                  ]}
                  testID="psp-fitness-service-combat"
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: serviceType === 'combat' ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    Działania rat.-gaś.
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setServiceType('other')}
                  style={[
                    styles.segmentBtn,
                    serviceType === 'other' && { backgroundColor: '#1565C0' },
                  ]}
                  testID="psp-fitness-service-other"
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: serviceType === 'other' ? '#FFFFFF' : colors.text },
                    ]}
                  >
                    Pozostały
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.ageRow}>
                <View style={styles.ageInputCol}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                    Wiek (lata)
                  </Text>
                  <TextInput
                    value={ageInput}
                    onChangeText={(txt) => setAgeInput(txt.replace(/\D/g, '').slice(0, 2))}
                    keyboardType="number-pad"
                    placeholder="np. 35"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                    testID="psp-fitness-age-input"
                  />
                </View>

                <View
                  style={[
                    styles.ageGroupBadge,
                    {
                      backgroundColor: isDark ? 'rgba(21, 101, 192, 0.2)' : '#E3F2FD',
                      borderColor: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
                    },
                  ]}
                >
                  <Text style={[styles.ageGroupBadgeTitle, { color: isDark ? '#90CAF9' : '#0D47A1' }]}>
                    {result.ageGroup.label} • +{result.preferencePoints} pkt
                  </Text>
                  <Text style={[styles.ageGroupBadgeSub, { color: colors.textSecondary }]}>
                    {result.ageGroup.rangeLabel}
                  </Text>
                </View>
              </View>

              {/* Szybki wybór grupy wiekowej I–VI */}
              <View style={styles.groupChipsRow}>
                {AGE_GROUPS.map((grp) => {
                  const isActive = grp.roman === result.ageGroup.roman;
                  return (
                    <TouchableOpacity
                      key={grp.roman}
                      onPress={() => setAgeInput(String(grp.representativeAge))}
                      style={[
                        styles.groupChip,
                        {
                          backgroundColor: isActive ? '#1565C0' : colors.surface,
                          borderColor: isActive ? '#1565C0' : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.groupChipText,
                          { color: isActive ? '#FFFFFF' : colors.text },
                        ]}
                      >
                        {grp.roman}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={() => setAgeInfoModalVisible(true)}
                activeOpacity={0.75}
                style={[
                  styles.ageInfoBtn,
                  {
                    backgroundColor: isDark ? 'rgba(21, 101, 192, 0.16)' : '#F1F6FE',
                    borderColor: isDark ? 'rgba(100, 181, 246, 0.35)' : '#BBDEFB',
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Informacja jak liczony jest wiek"
                testID="psp-fitness-age-info-btn"
              >
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={isDark ? '#90CAF9' : '#1565C0'}
                />
                <Text
                  style={[
                    styles.ageInfoBtnText,
                    { color: isDark ? '#90CAF9' : '#1565C0' },
                  ]}
                >
                  Jak liczony jest wiek? (ukończone lata vs rocznik)
                </Text>
              </TouchableOpacity>

              {result.isVoluntary ? (
                <View
                  style={[
                    styles.infoBanner,
                    {
                      backgroundColor: isDark ? 'rgba(217, 119, 6, 0.18)' : '#FFF8E1',
                      borderColor: WARN_AMBER,
                    },
                  ]}
                  testID="psp-fitness-voluntary-notice"
                >
                  <Ionicons name="information-circle-outline" size={18} color={WARN_AMBER} />
                  <Text style={[styles.infoBannerText, { color: colors.text }]}>
                    Powyżej 55 r.ż. bez bezpośredniego udziału w działaniach test jest dobrowolny
                    (na własną prośbę).
                  </Text>
                </View>
              ) : null}
            </View>

            {/* ============================================================
                SEKCJA 2 – WYNIKI PRÓB
               ============================================================ */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <Ionicons name="barbell-outline" size={19} color={ACCENT_ORANGE} />
                <Text style={[styles.sectionTitle, { color: colors.text }]}>2. Wyniki prób</Text>
              </View>

              {/* PRÓBA 1: Drążek albo Rzut piłką lekarską 2 kg */}
              <View style={[styles.trialBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.trialTopRow}>
                  <Text style={[styles.trialName, { color: colors.text }]}>
                    1. {result.firstTrialLabel}
                  </Text>
                  <View style={[styles.pointsPill, { backgroundColor: '#1565C0' }]}>
                    <Text style={styles.pointsPillText}>
                      {result.trial1Points} / {PSP_FITNESS_MAX_TRIAL_POINTS} pkt
                    </Text>
                  </View>
                </View>

                {result.firstTrialType === 'pullups' ? (
                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      onPress={() => handlePullupsStep(-1)}
                      style={[styles.stepperBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="psp-fitness-pullups-minus"
                    >
                      <Ionicons name="remove" size={22} color={colors.text} />
                    </TouchableOpacity>

                    <TextInput
                      value={pullupsText}
                      onChangeText={handlePullupsTextChange}
                      keyboardType="number-pad"
                      style={[
                        styles.stepperInput,
                        { backgroundColor: colors.card, borderColor: colors.border, color: colors.text },
                      ]}
                      testID="psp-fitness-pullups-input"
                    />

                    <TouchableOpacity
                      onPress={() => handlePullupsStep(1)}
                      style={[styles.stepperBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="psp-fitness-pullups-plus"
                    >
                      <Ionicons name="add" size={22} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>powt.</Text>
                  </View>
                ) : (
                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      onPress={() => handleMedicineBallStep(-0.1)}
                      style={[styles.stepperBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <Ionicons name="remove" size={22} color={colors.text} />
                    </TouchableOpacity>

                    <TextInput
                      value={medicineBallText}
                      onChangeText={(txt) => setMedicineBallText(txt.replace(/[^0-9.,]/g, ''))}
                      keyboardType="decimal-pad"
                      placeholder="np. 7,50"
                      placeholderTextColor={colors.textSecondary}
                      style={[
                        styles.stepperInput,
                        { backgroundColor: colors.card, borderColor: colors.border, color: colors.text },
                      ]}
                      testID="psp-fitness-ball-input"
                    />

                    <TouchableOpacity
                      onPress={() => handleMedicineBallStep(0.1)}
                      style={[styles.stepperBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      <Ionicons name="add" size={22} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>m</Text>
                  </View>
                )}

                <View style={styles.failToggleRow}>
                  <Text style={[styles.failToggleLabel, { color: colors.textSecondary }]}>
                    Próba niezaliczona / dyskwalifikacja (0 pkt)
                  </Text>
                  <Switch
                    value={result.firstTrialType === 'pullups' ? pullupsFailed : medicineBallFailed}
                    onValueChange={(val) =>
                      result.firstTrialType === 'pullups'
                        ? setPullupsFailed(val)
                        : setMedicineBallFailed(val)
                    }
                    trackColor={{ false: colors.border, true: FAIL_RED }}
                  />
                </View>
              </View>

              {/* PRÓBA 2: Bieg po kopercie */}
              <View style={[styles.trialBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.trialTopRow}>
                  <Text style={[styles.trialName, { color: colors.text }]}>
                    2. Bieg po kopercie
                  </Text>
                  <View style={[styles.pointsPill, { backgroundColor: '#1565C0' }]}>
                    <Text style={styles.pointsPillText}>
                      {result.trial2Points} / {PSP_FITNESS_MAX_TRIAL_POINTS} pkt
                    </Text>
                  </View>
                </View>

                <View style={styles.decimalRow}>
                  <TextInput
                    value={envelopeText}
                    onChangeText={(txt) =>
                      setEnvelopeText((prev) => formatEnvelopeTimeInput(txt, prev))
                    }
                    keyboardType="decimal-pad"
                    maxLength={5}
                    placeholder="np. 22,75"
                    placeholderTextColor={colors.textSecondary}
                    style={[
                      styles.input,
                      styles.flex,
                      { backgroundColor: colors.card, borderColor: colors.border, color: colors.text },
                    ]}
                    testID="psp-fitness-envelope-input"
                  />
                  <Text style={[styles.unitLabel, { color: colors.textSecondary }]}>sek.</Text>
                </View>

                <View style={styles.failToggleRow}>
                  <Text style={[styles.failToggleLabel, { color: colors.textSecondary }]}>
                    Próba niezaliczona / dyskwalifikacja (0 pkt)
                  </Text>
                  <Switch
                    value={envelopeFailed}
                    onValueChange={setEnvelopeFailed}
                    trackColor={{ false: colors.border, true: FAIL_RED }}
                  />
                </View>
              </View>

              {/* PRÓBA 3: Beep test */}
              <View style={[styles.trialBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.trialTopRow}>
                  <Text style={[styles.trialName, { color: colors.text }]}>3. Beep test</Text>
                  <View style={[styles.pointsPill, { backgroundColor: '#1565C0' }]}>
                    <Text style={styles.pointsPillText}>
                      {result.trial3Points} / {PSP_FITNESS_MAX_TRIAL_POINTS} pkt
                    </Text>
                  </View>
                </View>

                <View style={styles.beepGrid}>
                  <View style={styles.beepCol}>
                    <Text style={[styles.beepColLabel, { color: colors.textSecondary }]}>
                      Poziom (1–{BEEP_TEST_MAX_LEVEL})
                    </Text>
                    <View style={styles.beepStepper}>
                      <TouchableOpacity
                        onPress={() => handleBeepLevelChange(-1)}
                        disabled={beepLevel <= BEEP_TEST_MIN_LEVEL}
                        style={[
                          styles.beepBtn,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            opacity: beepLevel <= BEEP_TEST_MIN_LEVEL ? 0.45 : 1,
                          },
                        ]}
                        testID="psp-fitness-beep-level-minus"
                      >
                        <Ionicons name="remove" size={20} color={colors.text} />
                      </TouchableOpacity>
                      <Text style={[styles.beepVal, { color: colors.text }]}>{beepLevel}</Text>
                      <TouchableOpacity
                        onPress={() => handleBeepLevelChange(1)}
                        disabled={beepLevel >= BEEP_TEST_MAX_LEVEL}
                        style={[
                          styles.beepBtn,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            opacity: beepLevel >= BEEP_TEST_MAX_LEVEL ? 0.45 : 1,
                          },
                        ]}
                        testID="psp-fitness-beep-level-plus"
                      >
                        <Ionicons name="add" size={20} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.beepCol}>
                    <Text style={[styles.beepColLabel, { color: colors.textSecondary }]}>
                      Odcinek (1–{maxShuttleForLevel})
                    </Text>
                    <View style={styles.beepStepper}>
                      <TouchableOpacity
                        onPress={() => handleBeepShuttleChange(-1)}
                        disabled={beepLevel <= BEEP_TEST_MIN_LEVEL && beepShuttle <= 1}
                        style={[
                          styles.beepBtn,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            opacity: beepLevel <= BEEP_TEST_MIN_LEVEL && beepShuttle <= 1 ? 0.45 : 1,
                          },
                        ]}
                        testID="psp-fitness-beep-shuttle-minus"
                      >
                        <Ionicons name="remove" size={20} color={colors.text} />
                      </TouchableOpacity>
                      <Text style={[styles.beepVal, { color: colors.text }]}>{beepShuttle}</Text>
                      <TouchableOpacity
                        onPress={() => handleBeepShuttleChange(1)}
                        disabled={
                          beepLevel >= BEEP_TEST_MAX_LEVEL && beepShuttle >= maxShuttleForLevel
                        }
                        style={[
                          styles.beepBtn,
                          {
                            backgroundColor: colors.card,
                            borderColor: colors.border,
                            opacity:
                              beepLevel >= BEEP_TEST_MAX_LEVEL && beepShuttle >= maxShuttleForLevel
                                ? 0.45
                                : 1,
                          },
                        ]}
                        testID="psp-fitness-beep-shuttle-plus"
                      >
                        <Ionicons name="add" size={20} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <Text style={[styles.beepDistanceText, { color: colors.textSecondary }]}>
                  Poziom {beepLevel}-{beepShuttle} • Przebiegnięty dystans:{' '}
                  <Text style={{ color: colors.text, fontWeight: '700' }}>
                    {result.beepTestDistanceMeters} m
                  </Text>{' '}
                  ({result.beepTestTotalShuttles} odc.)
                </Text>

                <View style={styles.failToggleRow}>
                  <Text style={[styles.failToggleLabel, { color: colors.textSecondary }]}>
                    Próba niezaliczona / dyskwalifikacja (0 pkt)
                  </Text>
                  <Switch
                    value={beepFailed}
                    onValueChange={setBeepFailed}
                    trackColor={{ false: colors.border, true: FAIL_RED }}
                  />
                </View>
              </View>
            </View>

            {/* ============================================================
                SEKCJA 3 – KARTA WYNIKU (NA ŻYWO)
               ============================================================ */}
            <View
              style={[
                styles.card,
                styles.resultCard,
                { backgroundColor: colors.card, borderColor: statusColor },
              ]}
              testID="psp-fitness-result-card"
            >
              <View
                style={[
                  styles.statusBanner,
                  { backgroundColor: statusBg, borderColor: statusColor },
                ]}
              >
                <Ionicons
                  name={
                    !result.passed
                      ? 'close-circle'
                      : result.grade === 2
                        ? 'alert-circle'
                        : 'checkmark-circle'
                  }
                  size={34}
                  color={statusColor}
                />
                <View style={styles.statusBannerTextWrap}>
                  <Text style={[styles.statusHeadline, { color: statusColor }]}>
                    {result.passed ? 'ZALICZONY' : 'NIEZALICZONY'}
                  </Text>
                  <Text style={[styles.gradeHeadline, { color: colors.text }]}>
                    Ocena {result.grade} – {result.gradeLabel}
                  </Text>
                  {result.grade === 2 ? (
                    <Text style={[styles.minimalPassHint, { color: WARN_AMBER }]}>
                      Minimalny próg zaliczenia (41–45 pkt)
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.breakdownList}>
                <View style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>
                    1. {result.firstTrialLabel}
                  </Text>
                  <Text style={[styles.breakdownVal, { color: colors.text }]}>
                    {result.trial1Points} pkt
                  </Text>
                </View>
                <View style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>
                    2. Bieg po kopercie
                  </Text>
                  <Text style={[styles.breakdownVal, { color: colors.text }]}>
                    {result.trial2Points} pkt
                  </Text>
                </View>
                <View style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>
                    3. Beep test
                  </Text>
                  <Text style={[styles.breakdownVal, { color: colors.text }]}>
                    {result.trial3Points} pkt
                  </Text>
                </View>
                <View style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>
                    Suma z 3 prób
                  </Text>
                  <Text style={[styles.breakdownVal, { color: colors.text }]}>
                    {result.trialsSum} / 225 pkt
                  </Text>
                </View>
                <View style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.breakdownLabel, { color: colors.textSecondary }]}>
                    Punkty preferencyjne ({result.ageGroup.label})
                  </Text>
                  <Text style={[styles.breakdownVal, { color: '#1565C0' }]}>
                    +{result.preferencePoints} pkt
                  </Text>
                </View>
                <View style={styles.breakdownTotalRow}>
                  <View>
                    <Text style={[styles.breakdownTotalLabel, { color: colors.text }]}>
                      Wynik końcowy
                    </Text>
                    <Text style={[styles.breakdownExactSub, { color: colors.textSecondary }]}>
                      Dokładnie: {formatNumPl(result.totalExact, 2)} pkt
                    </Text>
                  </View>
                  <Text style={[styles.breakdownTotalVal, { color: statusColor }]}>
                    {result.totalRounded} pkt
                  </Text>
                </View>
              </View>

              {/* Wskaźnik brakujących punktów */}
              <View
                style={[
                  styles.nextGradeBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons
                  name={result.nextGradeHint ? 'trending-up-outline' : 'trophy-outline'}
                  size={18}
                  color={result.nextGradeHint ? '#1565C0' : PASS_GREEN}
                />
                <Text style={[styles.nextGradeText, { color: colors.text }]}>
                  {result.nextGradeHint
                    ? result.nextGradeHint.isPassTarget
                      ? `Do zaliczenia (ocena 2 – słaba, min. ${result.nextGradeHint.minPointsNeeded} pkt) brakuje ${result.nextGradeHint.missingRoundedPoints} pkt (dokł. ${formatNumPl(result.nextGradeHint.missingExactAveragePoints, 2)} pkt średniej).`
                      : `Do wyższej oceny (${result.nextGradeHint.nextGrade} – ${result.nextGradeHint.nextGradeLabel}, min. ${result.nextGradeHint.minPointsNeeded} pkt) brakuje ${result.nextGradeHint.missingRoundedPoints} pkt (dokł. ${formatNumPl(result.nextGradeHint.missingExactAveragePoints, 2)} pkt średniej).`
                    : 'Osiągnięto najwyższą ocenę: 6 – wybitna!'}
                </Text>
              </View>

              {savedBannerVisible ? (
                <View
                  style={[
                    styles.savedToast,
                    { backgroundColor: isDark ? 'rgba(46, 125, 50, 0.25)' : '#E8F5E9', borderColor: PASS_GREEN },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={17} color={PASS_GREEN} />
                  <Text style={[styles.savedToastText, { color: PASS_GREEN }]}>
                    Zapisano wynik w historii!
                  </Text>
                </View>
              ) : null}

              <View style={styles.resultActionsRow}>
                <TouchableOpacity
                  onPress={handleSaveToHistory}
                  activeOpacity={0.85}
                  style={[styles.saveBtn, { backgroundColor: '#1565C0' }]}
                  testID="psp-fitness-save-history-btn"
                >
                  <Ionicons name="bookmark-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.saveBtnText}>Zapisz w historii</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleResetForm}
                  activeOpacity={0.8}
                  style={[
                    styles.resetBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  testID="psp-fitness-reset-btn"
                >
                  <Ionicons name="refresh-outline" size={18} color={colors.text} />
                  <Text style={[styles.resetBtnText, { color: colors.text }]}>Wyczyść</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* ============================================================
                SEKCJA 4 – ZWIJANE ZASADY I PODSTAWA PRAWNA
               ============================================================ */}
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <TouchableOpacity
                onPress={() => setRulesExpanded((prev) => !prev)}
                activeOpacity={0.8}
                style={styles.rulesHeader}
                testID="psp-fitness-rules-toggle"
              >
                <View style={styles.rulesHeaderLeft}>
                  <Ionicons name="document-text-outline" size={19} color="#1565C0" />
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Zasady i podstawa prawna
                  </Text>
                </View>
                <Ionicons
                  name={rulesExpanded ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>

              {rulesExpanded ? (
                <View style={styles.rulesBody}>
                  <Text style={[styles.rulesParagraph, { color: colors.textSecondary }]}>
                    Podstawa prawna:{' '}
                    <Text style={{ color: colors.text, fontWeight: '700' }}>
                      Rozporządzenie MSWiA z dnia 27 października 2005 r. (zm. Dz. U. 2018 poz. 673,
                      t.j. Dz. U. 2023 poz. 1177)
                    </Text>{' '}
                    w sprawie zakresu, trybu i częstotliwości przeprowadzania okresowych
                    profilaktycznych badań lekarskich oraz okresowej oceny sprawności fizycznej
                    strażaka PSP.
                  </Text>

                  <Text style={[styles.rulesSubheading, { color: colors.text }]}>
                    Zestaw prób (§ 5–6):
                  </Text>
                  <Text style={[styles.rulesParagraph, { color: colors.textSecondary }]}>
                    • Mężczyźni oraz kobiety biorące bezpośredni udział w działaniach rat.-gaś.:
                    podciąganie na drążku, bieg po kopercie, Beep test.{'\n'}
                    • Kobiety poza bezpośrednim udziałem w działaniach: rzut piłką lekarską 2 kg,
                    bieg po kopercie, Beep test.{'\n'}
                    • Powyżej 55 r.ż. bez bezpośredniego udziału w działaniach test jest dobrowolny.
                  </Text>

                  <Text style={[styles.rulesSubheading, { color: colors.text }]}>
                    Wzór końcowy:
                  </Text>
                  <Text style={[styles.rulesParagraph, { color: colors.textSecondary }]}>
                    Wynik = zaokrąglona (średnia arytmetyczna z 3 prób + punkty preferencyjne za
                    wiek). Maksymalnie 75 pkt z każdej próby.
                  </Text>

                  <Text style={[styles.rulesSubheading, { color: colors.text }]}>Skala ocen:</Text>
                  <View style={styles.rulesTable}>
                    {GRADE_THRESHOLDS.map((g) => (
                      <View key={g.grade} style={styles.rulesTableRow}>
                        <Text style={[styles.rulesTableLeft, { color: colors.text }]}>
                          Ocena {g.grade} ({g.label})
                        </Text>
                        <Text style={[styles.rulesTableRight, { color: colors.textSecondary }]}>
                          {g.maxPoints === null
                            ? `>= ${g.minPoints} pkt`
                            : g.minPoints === 0
                              ? `<= ${g.maxPoints} pkt`
                              : `${g.minPoints}–${g.maxPoints} pkt`}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Modal z informacją o sposobie liczenia wieku */}
      <Modal
        visible={ageInfoModalVisible}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setAgeInfoModalVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setAgeInfoModalVisible(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => undefined}
          >
            <View style={styles.modalHeader}>
              <Ionicons
                name="information-circle"
                size={24}
                color={isDark ? '#90CAF9' : '#1565C0'}
              />
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Jak liczony jest wiek?
              </Text>
              <TouchableOpacity
                onPress={() => setAgeInfoModalVisible(false)}
                hitSlop={8}
                accessibilityLabel="Zamknij informację"
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.modalHighlightBox,
                {
                  backgroundColor: isDark ? 'rgba(21, 101, 192, 0.2)' : '#E3F2FD',
                  borderColor: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
                },
              ]}
            >
              <Text
                style={[
                  styles.modalHighlightText,
                  { color: isDark ? '#90CAF9' : '#0D47A1' },
                ]}
              >
                Wiek liczy się według ukończonych pełnych lat życia na dzień przeprowadzenia
                sprawdzianu — NIE rocznikowo.
              </Text>
            </View>

            <Text style={[styles.modalBodyText, { color: colors.textSecondary }]}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Podstawa prawna: </Text>
              Rozporządzenie MSWiA z 27.10.2005 r. (zm. Dz. U. 2018 poz. 673, t.j. Dz. U. 2023 poz.
              1177) nie wprowadza liczenia rocznikowego. Wzór Indywidualnej karty oceny sprawności
              fizycznej (Załącznik nr 6) wymaga wpisania pełnej{' '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>Daty urodzenia</Text> oraz{' '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>Daty sprawdzianu</Text>, a
              zgodnie z ogólną zasadą prawa (art. 112 k.c.) o zakwalifikowaniu do grupy wiekowej
              (I–VI) oraz progu 55 lat decydują faktycznie ukończone lata w dniu testu.
            </Text>

            <View
              style={[
                styles.modalExampleBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.modalExampleTitle, { color: colors.text }]}>
                Przykład praktyczny:
              </Text>
              <Text style={[styles.modalExampleText, { color: colors.textSecondary }]}>
                Jeśli kończysz 30 lat w listopadzie, to przystępując do sprawdzianu w terminie
                wiosennym (marzec–kwiecień) masz ukończone 29 lat (Grupa I, 0 pkt). Dopiero od dnia
                30. urodzin (np. w terminie jesiennym po urodzinach) przysługuje Grupa II (+10 pkt).
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => setAgeInfoModalVisible(false)}
              activeOpacity={0.85}
              style={[styles.modalCloseBtn, { backgroundColor: '#1565C0' }]}
              testID="psp-fitness-age-info-close-btn"
            >
              <Text style={styles.modalCloseBtnText}>Rozumiem</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  topTabsBar: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  topTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 11,
  },
  topTabText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scroll: { flex: 1 },
  scrollContent: {
    padding: 14,
    paddingBottom: 36,
    gap: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginBottom: -4,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  ageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 2,
  },
  ageInputCol: {
    width: 108,
    gap: 8,
  },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 16,
    fontWeight: '700',
  },
  ageGroupBadge: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: 'center',
  },
  ageGroupBadgeTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  ageGroupBadgeSub: {
    fontSize: 11.5,
    marginTop: 1,
  },
  groupChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  groupChip: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  ageInfoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 2,
  },
  ageInfoBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '800',
  },
  modalHighlightBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 11,
  },
  modalHighlightText: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  modalBodyText: {
    fontSize: 13,
    lineHeight: 19.5,
  },
  modalExampleBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 11,
    gap: 4,
  },
  modalExampleTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  modalExampleText: {
    fontSize: 12.5,
    lineHeight: 18.5,
  },
  modalCloseBtn: {
    height: 44,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  modalCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  trialBox: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  trialTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trialName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  pointsPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pointsPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '800',
  },
  decimalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  unitLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    minWidth: 36,
  },
  failToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  failToggleLabel: {
    flex: 1,
    fontSize: 12,
  },
  beepGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  beepCol: {
    flex: 1,
    gap: 6,
  },
  beepColLabel: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  beepStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  beepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beepVal: {
    fontSize: 18,
    fontWeight: '800',
    minWidth: 28,
    textAlign: 'center',
  },
  beepDistanceText: {
    fontSize: 12.5,
    textAlign: 'center',
  },
  resultCard: {
    borderWidth: 2,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
  },
  statusBannerTextWrap: {
    flex: 1,
  },
  statusHeadline: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  gradeHeadline: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  minimalPassHint: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  breakdownList: {
    gap: 2,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  breakdownLabel: {
    fontSize: 13.5,
  },
  breakdownVal: {
    fontSize: 14,
    fontWeight: '700',
  },
  breakdownTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
  },
  breakdownTotalLabel: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  breakdownExactSub: {
    fontSize: 12,
    marginTop: 1,
  },
  breakdownTotalVal: {
    fontSize: 24,
    fontWeight: '900',
  },
  nextGradeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  nextGradeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  savedToast: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  savedToastText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resultActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  saveBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  resetBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resetBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rulesHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rulesBody: {
    gap: 8,
    marginTop: 4,
  },
  rulesSubheading: {
    fontSize: 13.5,
    fontWeight: '700',
    marginTop: 2,
  },
  rulesParagraph: {
    fontSize: 13,
    lineHeight: 19,
  },
  rulesTable: {
    gap: 4,
  },
  rulesTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rulesTableLeft: {
    fontSize: 13,
    fontWeight: '600',
  },
  rulesTableRight: {
    fontSize: 13,
  },
  // Historia
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyCountText: {
    fontSize: 13,
    fontWeight: '600',
  },
  clearHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  clearHistoryText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  historyCard: {
    gap: 8,
  },
  historyCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  historyStatusText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  historyGradeText: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
  },
  historyDeleteBtn: {
    padding: 4,
  },
  historyMetaLine: {
    fontSize: 12,
  },
  historyTrialsBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
    gap: 3,
  },
  historyTrialLine: {
    fontSize: 12.5,
  },
  bold: {
    fontWeight: '700',
  },
  historyScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyScoreDetail: {
    fontSize: 12,
  },
  historyScoreTotal: {
    fontSize: 17,
    fontWeight: '900',
  },
  emptyHistoryBox: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 20,
    gap: 10,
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
    fontSize: 17,
    fontWeight: '700',
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 310,
  },
});
