import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  calculateFoamUsage,
  clampConcentration,
  FOAM_CONCENTRATION_PRESETS,
  FOAM_DEFAULT_CONCENTRATION,
  FOAM_DEFAULT_FLOW_LPM,
  FOAM_DEFAULT_VOLUME_L,
  FOAM_FLOW_PRESETS,
  FOAM_MAX_CONCENTRATION,
  FOAM_MIN_CONCENTRATION,
  FOAM_VOLUME_PRESETS,
  formatDurationHuman,
  formatPlNumber,
  formatTimerClock,
  parseSafePositiveNumber,
  sanitizeDecimalInput,
} from '../../utils/foamUsageCalculator';

const FOAM_TEAL = '#00695C';
const SAFE_GREEN = '#2E7D32';
const WARN_ORANGE = '#E65100';
const DANGER_RED = '#D32F2F';

export function FoamUsageCalculator() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [concentrationText, setConcentrationText] = useState(String(FOAM_DEFAULT_CONCENTRATION));
  const [flowText, setFlowText] = useState(String(FOAM_DEFAULT_FLOW_LPM));
  const [volumeText, setVolumeText] = useState(String(FOAM_DEFAULT_VOLUME_L));

  // Stoper oparty na Date.now() — dokładny także po pauzie lub uśpieniu ekranu
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const accumulatedMsRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    const tick = () => {
      if (startedAtRef.current !== null) {
        setElapsedMs(accumulatedMsRef.current + (Date.now() - startedAtRef.current));
      }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [isRunning]);

  const handleToggleStopwatch = () => {
    if (isRunning) {
      if (startedAtRef.current !== null) {
        accumulatedMsRef.current += Date.now() - startedAtRef.current;
        startedAtRef.current = null;
      }
      setElapsedMs(accumulatedMsRef.current);
      setIsRunning(false);
    } else {
      startedAtRef.current = Date.now();
      setIsRunning(true);
    }
  };

  const handleResetStopwatch = () => {
    setIsRunning(false);
    accumulatedMsRef.current = 0;
    startedAtRef.current = null;
    setElapsedMs(0);
  };

  const handleResetDefaults = () => {
    setConcentrationText(String(FOAM_DEFAULT_CONCENTRATION));
    setFlowText(String(FOAM_DEFAULT_FLOW_LPM));
    setVolumeText(String(FOAM_DEFAULT_VOLUME_L));
  };

  const concentrationVal = parseSafePositiveNumber(concentrationText);
  const flowVal = parseSafePositiveNumber(flowText);
  const volumeVal = parseSafePositiveNumber(volumeText);

  const result = useMemo(
    () =>
      calculateFoamUsage({
        concentrateVolumeL: volumeVal ?? 0,
        concentrationPercent: concentrationVal ?? 0,
        flowRateLpm: flowVal ?? 0,
      }),
    [volumeVal, concentrationVal, flowVal],
  );

  const stepConcentration = (delta: number) => {
    const base = concentrationVal ?? FOAM_DEFAULT_CONCENTRATION;
    const next = clampConcentration(base + delta);
    setConcentrationText(String(next));
  };

  const stepFlow = (delta: number) => {
    const base = flowVal ?? FOAM_DEFAULT_FLOW_LPM;
    const next = Math.max(50, Math.round((base + delta) / 10) * 10);
    setFlowText(String(next));
  };

  const stepVolume = (delta: number) => {
    const base = volumeVal ?? FOAM_DEFAULT_VOLUME_L;
    const next = Math.max(10, Math.round(base + delta));
    setVolumeText(String(next));
  };

  // Parametry stopera i pozostałego zapasu środka
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  const remainingSeconds = result.valid ? Math.max(0, result.durationSeconds - elapsedSeconds) : 0;
  const overtimeSeconds =
    result.valid && elapsedSeconds > result.durationSeconds
      ? elapsedSeconds - result.durationSeconds
      : 0;
  const usedLiters = result.valid ? (result.concentrateRateLpm * elapsedMs) / 60000 : 0;
  const remainingLiters =
    result.valid && volumeVal !== null ? Math.max(0, volumeVal - usedLiters) : 0;
  const remainingPercent =
    result.valid && volumeVal && volumeVal > 0
      ? Math.max(0, Math.min(100, (remainingLiters / volumeVal) * 100))
      : 0;

  const isDepleted = result.valid && elapsedSeconds >= result.durationSeconds && result.durationSeconds > 0;
  const isLowReserve = result.valid && !isDepleted && remainingPercent <= 20 && elapsedMs > 0;

  const timerStatusColor = isDepleted
    ? DANGER_RED
    : isLowReserve
      ? WARN_ORANGE
      : isRunning
        ? SAFE_GREEN
        : FOAM_TEAL;

  const palette = {
    resultBg: isDark ? 'rgba(0, 105, 92, 0.22)' : '#E0F2F1',
    resultBorder: isDark ? 'rgba(77, 182, 172, 0.5)' : '#80CBC4',
    resultAccent: isDark ? '#80CBC4' : '#004D40',
    displayBg: isDark ? '#0D1117' : '#111827',
    displayBorder: isDark ? '#30363D' : '#1F2937',
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.22)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerText: isDark ? '#FF8A80' : '#B71C1C',
    warnBg: isDark ? 'rgba(230, 81, 0, 0.22)' : '#FFF3E0',
    warnBorder: isDark ? 'rgba(255, 167, 38, 0.5)' : '#FFCC80',
    warnText: isDark ? '#FFCC80' : '#BF360C',
    bodyBg: isDark ? colors.background : '#F3F6FA',
    iconBadgeBg: isDark ? 'rgba(0, 137, 123, 0.2)' : '#E0F2F1',
  };

  const renderParamCard = (
    icon: keyof typeof Ionicons.glyphMap,
    title: string,
    meta: string | undefined,
    children: React.ReactNode,
  ) => (
    <View
      style={[
        styles.paramCard,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <View style={styles.paramHeaderRow}>
        <View style={styles.paramTitleWrap}>
          <View style={[styles.paramIconBadge, { backgroundColor: palette.iconBadgeBg }]}>
            <Ionicons name={icon} size={15} color={FOAM_TEAL} />
          </View>
          <Text style={[styles.fieldLabel, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {meta ? (
          <Text style={[styles.fieldRangeHint, { color: colors.textSecondary }]}>{meta}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* KARTA 1: Parametry wejściowe */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="options-outline" size={19} color={FOAM_TEAL} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>PARAMETRY PODAWANIA</Text>
          <TouchableOpacity
            onPress={handleResetDefaults}
            activeOpacity={0.75}
            style={[
              styles.resetDefaultsBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="refresh" size={14} color={colors.textSecondary} />
            <Text style={[styles.resetDefaultsText, { color: colors.textSecondary }]}>
              Resetuj domyślne
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.paramsBody, { backgroundColor: palette.bodyBg }]}>
          {/* 1. Stężenie środka [%] */}
          {renderParamCard(
            'flask-outline',
            'Stężenie środka [%]',
            '0,5 – 6%',
            <>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepConcentration(-0.5)}
                  style={[styles.stepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <Text style={[styles.stepBtnText, { color: colors.text }]}>−0,5</Text>
                </TouchableOpacity>
                <View
                  style={[
                    styles.inputBox,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <TextInput
                    value={concentrationText}
                    onChangeText={(txt) => setConcentrationText(sanitizeDecimalInput(txt))}
                    keyboardType="decimal-pad"
                    placeholder="3"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.inputField, { color: colors.text }]}
                    maxLength={4}
                  />
                  <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>%</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepConcentration(0.5)}
                  style={[styles.stepBtn, { backgroundColor: FOAM_TEAL, borderColor: FOAM_TEAL }]}
                >
                  <Text style={[styles.stepBtnText, { color: '#FFFFFF' }]}>+0,5</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.presetsRow}>
                {FOAM_CONCENTRATION_PRESETS.map((preset) => {
                  const active = concentrationVal !== null && Math.abs(concentrationVal - preset) < 0.01;
                  return (
                    <TouchableOpacity
                      key={`conc-${preset}`}
                      activeOpacity={0.8}
                      onPress={() => setConcentrationText(String(preset))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? FOAM_TEAL : colors.background,
                          borderColor: active ? FOAM_TEAL : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {formatPlNumber(preset, 1)}%
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>,
          )}

          {/* 2. Wydajność [l/min] */}
          {renderParamCard(
            'water-outline',
            'Wydajność roztworu [l/min]',
            'krok 50 l/min',
            <>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepFlow(-50)}
                  style={[styles.stepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <Text style={[styles.stepBtnText, { color: colors.text }]}>−50</Text>
                </TouchableOpacity>
                <View
                  style={[
                    styles.inputBox,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <TextInput
                    value={flowText}
                    onChangeText={(txt) => setFlowText(sanitizeDecimalInput(txt))}
                    keyboardType="numeric"
                    placeholder="200"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.inputField, { color: colors.text }]}
                    maxLength={5}
                  />
                  <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>l/min</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepFlow(50)}
                  style={[styles.stepBtn, { backgroundColor: FOAM_TEAL, borderColor: FOAM_TEAL }]}
                >
                  <Text style={[styles.stepBtnText, { color: '#FFFFFF' }]}>+50</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.presetsRow}>
                {FOAM_FLOW_PRESETS.map((preset) => {
                  const active = flowVal === preset;
                  return (
                    <TouchableOpacity
                      key={`flow-${preset}`}
                      activeOpacity={0.8}
                      onPress={() => setFlowText(String(preset))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? FOAM_TEAL : colors.background,
                          borderColor: active ? FOAM_TEAL : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {preset}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>,
          )}

          {/* 3. Ilość dostępnego środka pianotwórczego [l] */}
          {renderParamCard(
            'cube-outline',
            'Dostępny środek pianotwórczy [l]',
            'krok 20 l',
            <>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepVolume(-20)}
                  style={[styles.stepBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <Text style={[styles.stepBtnText, { color: colors.text }]}>−20</Text>
                </TouchableOpacity>
                <View
                  style={[
                    styles.inputBox,
                    { backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                >
                  <TextInput
                    value={volumeText}
                    onChangeText={(txt) => setVolumeText(sanitizeDecimalInput(txt))}
                    keyboardType="numeric"
                    placeholder="250"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.inputField, { color: colors.text }]}
                    maxLength={6}
                  />
                  <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>l</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => stepVolume(20)}
                  style={[styles.stepBtn, { backgroundColor: FOAM_TEAL, borderColor: FOAM_TEAL }]}
                >
                  <Text style={[styles.stepBtnText, { color: '#FFFFFF' }]}>+20</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.presetsRow}>
                {FOAM_VOLUME_PRESETS.map((preset) => {
                  const active = volumeVal === preset;
                  return (
                    <TouchableOpacity
                      key={`vol-${preset}`}
                      activeOpacity={0.8}
                      onPress={() => setVolumeText(String(preset))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? FOAM_TEAL : colors.background,
                          borderColor: active ? FOAM_TEAL : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {preset} l
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>,
          )}
        </View>
      </View>

      {/* KARTA 2: Wynik obliczeń (czas podawania + zużycie) */}
      {!result.valid ? (
        <View
          style={[
            styles.errorBox,
            { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
          ]}
        >
          <Ionicons name="alert-circle" size={20} color={palette.dangerText} />
          <Text style={[styles.errorText, { color: palette.dangerText }]}>{result.error}</Text>
        </View>
      ) : (
        <View
          style={[
            styles.resultCard,
            { backgroundColor: palette.resultBg, borderColor: palette.resultBorder },
          ]}
        >
          <View style={styles.resultTop}>
            <Text style={[styles.resultMainLabel, { color: palette.resultAccent }]}>
              SZACOWANY CZAS PODAWANIA PIANY
            </Text>
            <Text style={[styles.resultMainValue, { color: palette.resultAccent }]}>
              {formatDurationHuman(result.durationSeconds)}
            </Text>
            <Text style={[styles.resultSubLine, { color: colors.textSecondary }]}>
              ({formatTimerClock(result.durationSeconds)}) · ekwiwalent:{' '}
              <Text style={[styles.boldText, { color: colors.text }]}>
                {formatPlNumber(result.canisters20L, 1)} kan. × 20 l
              </Text>
            </Text>
          </View>

          <View style={styles.metricsRow}>
            <View
              style={[
                styles.metricBox,
                { backgroundColor: colors.card, borderColor: palette.resultBorder },
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                Zużycie środka
              </Text>
              <Text style={[styles.metricValue, { color: palette.resultAccent }]}>
                {formatPlNumber(result.concentrateRateLpm, 2)} l/min
              </Text>
            </View>

            <View
              style={[
                styles.metricBox,
                { backgroundColor: colors.card, borderColor: palette.resultBorder },
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                Zużycie wody
              </Text>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {formatPlNumber(result.waterRateLpm, 1)} l/min
              </Text>
              <Text style={[styles.metricSub, { color: colors.textSecondary }]}>
                łącznie {Math.round(result.totalWaterL)} l
              </Text>
            </View>

            <View
              style={[
                styles.metricBox,
                { backgroundColor: colors.card, borderColor: palette.resultBorder },
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>
                Roztwór łącznie
              </Text>
              <Text style={[styles.metricValue, { color: colors.text }]}>
                {Math.round(result.totalSolutionL)} l
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* KARTA 3: Stoper z wyświetlaczem */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="stopwatch-outline" size={20} color={timerStatusColor} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            STOPER PODAWANIA PIANY
          </Text>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isRunning
                  ? isDepleted
                    ? DANGER_RED
                    : SAFE_GREEN
                  : isDark
                    ? 'rgba(255,255,255,0.1)'
                    : 'rgba(0,0,0,0.08)',
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                { color: isRunning ? '#FFFFFF' : colors.textSecondary },
              ]}
            >
              {isRunning ? 'PRACUJE' : elapsedMs > 0 ? 'PAUZA' : 'GOTOWY'}
            </Text>
          </View>
        </View>

        <View style={styles.sectionBody}>
          {/* Cyfrowy wyświetlacz stopera */}
          <View
            style={[
              styles.digitalDisplay,
              {
                backgroundColor: palette.displayBg,
                borderColor: isDepleted ? DANGER_RED : palette.displayBorder,
              },
            ]}
          >
            <View style={styles.displayMainCol}>
              <Text style={styles.displayCaption}>CZAS PODAWANIA (STOPER)</Text>
              <Text
                style={[
                  styles.digitalClockText,
                  { color: isDepleted ? '#FF8A80' : isLowReserve ? '#FFD54F' : '#69F0AE' },
                ]}
              >
                {formatTimerClock(elapsedSeconds)}
              </Text>
            </View>

            {result.valid && (
              <View style={styles.displaySubRow}>
                <View style={styles.displaySubItem}>
                  <Text style={styles.displaySubLabel}>
                    {overtimeSeconds > 0 ? 'PRZEKROCZONO O' : 'POZOSTAŁO CZASU'}
                  </Text>
                  <Text
                    style={[
                      styles.displaySubValue,
                      { color: overtimeSeconds > 0 ? '#FF8A80' : '#FFFFFF' },
                    ]}
                  >
                    {overtimeSeconds > 0
                      ? `+${formatTimerClock(overtimeSeconds)}`
                      : formatTimerClock(remainingSeconds)}
                  </Text>
                </View>
                <View style={styles.displaySubDivider} />
                <View style={styles.displaySubItem}>
                  <Text style={styles.displaySubLabel}>POZOSTAŁY ŚRODEK</Text>
                  <Text
                    style={[
                      styles.displaySubValue,
                      { color: isDepleted ? '#FF8A80' : isLowReserve ? '#FFD54F' : '#80CBC4' },
                    ]}
                  >
                    {formatPlNumber(remainingLiters, 1)} l ({Math.round(remainingPercent)}%)
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Pasek pozostałego zapasu środka */}
          {result.valid && (
            <View style={styles.progressWrap}>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#E0E0E0' },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${remainingPercent}%`,
                      backgroundColor: isDepleted
                        ? DANGER_RED
                        : isLowReserve
                          ? WARN_ORANGE
                          : FOAM_TEAL,
                    },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Alerty zapasu podczas pracy stopera */}
          {isDepleted && (
            <View
              style={[
                styles.alertBanner,
                { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
              ]}
            >
              <Ionicons name="warning" size={18} color={palette.dangerText} />
              <Text style={[styles.alertBannerText, { color: palette.dangerText }]}>
                Zapas środka pianotwórczego został teoretycznie wyczerpany! Sprawdź zbiornik /
                podłącz kolejny kanister.
              </Text>
            </View>
          )}

          {isLowReserve && (
            <View
              style={[
                styles.alertBanner,
                { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={palette.warnText} />
              <Text style={[styles.alertBannerText, { color: palette.warnText }]}>
                Uwaga: pozostało poniżej 20% środka pianotwórczego (ok.{' '}
                {formatPlNumber(remainingLiters, 1)} l) — przygotuj uzupełnienie!
              </Text>
            </View>
          )}

          {/* Przyciski sterujące stoperem */}
          <View style={styles.timerControlsRow}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleToggleStopwatch}
              style={[
                styles.timerPrimaryBtn,
                { backgroundColor: isRunning ? WARN_ORANGE : SAFE_GREEN },
              ]}
              testID="foam-stopwatch-toggle"
            >
              <Ionicons name={isRunning ? 'pause' : 'play'} size={22} color="#FFFFFF" />
              <Text style={styles.timerPrimaryBtnText}>
                {isRunning ? 'Pauza' : elapsedMs > 0 ? 'Wznów' : 'Start stopera'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleResetStopwatch}
              disabled={elapsedMs === 0 && !isRunning}
              style={[
                styles.timerResetBtn,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: elapsedMs === 0 && !isRunning ? 0.5 : 1,
                },
              ]}
              testID="foam-stopwatch-reset"
            >
              <Ionicons name="refresh" size={20} color={colors.text} />
              <Text style={[styles.timerResetBtnText, { color: colors.text }]}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Text style={[styles.footnote, { color: colors.textSecondary }]}>
        Zakres stężeń: {formatPlNumber(FOAM_MIN_CONCENTRATION, 1)}% – {FOAM_MAX_CONCENTRATION}%.
        Obliczenia zakładają stałą wydajność i stężenie na zasysaczu/dozowniku. Podczas działań
        kontroluj rzeczywisty poziom środka w zbiorniku lub kanistrach.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  sectionCard: {
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  resetDefaultsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resetDefaultsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sectionBody: {
    padding: 12,
    gap: 14,
  },
  paramsBody: {
    padding: 12,
    gap: 10,
  },
  paramCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  paramHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  paramTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  paramIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  fieldRangeHint: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 0,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    minWidth: 58,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  stepBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  inputBox: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  inputField: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 0,
  },
  inputUnit: {
    fontSize: 13,
    fontWeight: '700',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 12,
  },
  resultTop: {
    alignItems: 'center',
    gap: 3,
  },
  resultMainLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resultMainValue: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  resultSubLine: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  boldText: {
    fontWeight: '800',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricBox: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
  },
  metricSub: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  statusPill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  digitalDisplay: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
  },
  displayMainCol: {
    alignItems: 'center',
    gap: 2,
  },
  displayCaption: {
    color: '#9CA3AF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  digitalClockText: {
    fontSize: 44,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1.5,
  },
  displaySubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
    paddingTop: 10,
  },
  displaySubItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  displaySubDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  displaySubLabel: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  displaySubValue: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progressWrap: {
    marginTop: -4,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  alertBannerText: {
    flex: 1,
    fontSize: 12.8,
    lineHeight: 18,
    fontWeight: '700',
  },
  timerControlsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timerPrimaryBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timerPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  timerResetBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  timerResetBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  footnote: {
    fontSize: 11.5,
    lineHeight: 16.5,
    fontStyle: 'italic',
  },
});
