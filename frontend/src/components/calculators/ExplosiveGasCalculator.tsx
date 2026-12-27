import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  calculateExplosiveGasLel,
  CALIBRATION_GASES,
  CalibrationGasKey,
  clampGasLel,
  EXPLOSIVE_GAS_DEFAULTS,
  EXPLOSIVE_GASES,
  ExplosiveGasSpec,
  formatDecimalPl,
  GasAlertLevel,
  LEL_PRESETS,
  MeasuredGasKey,
  parseSafeGasLel,
  QUICK_MEASURED_GASES,
  sanitizeGasLelInput,
} from '../../utils/explosiveGasCalculator';

const CHEM_ACCENT = '#E65100';

interface AlertTheme {
  bg: string;
  border: string;
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
}

function getAlertTheme(level: GasAlertLevel, isDark: boolean): AlertTheme {
  switch (level) {
    case 'explosive':
      return {
        bg: isDark ? 'rgba(183, 28, 28, 0.32)' : '#FFCDD2',
        border: isDark ? '#FF5252' : '#B71C1C',
        text: isDark ? '#FFCDD2' : '#8E0000',
        icon: 'flame',
      };
    case 'danger':
      return {
        bg: isDark ? 'rgba(211, 47, 47, 0.22)' : '#FFEBEE',
        border: isDark ? '#EF5350' : '#D32F2F',
        text: isDark ? '#FFCDD2' : '#B71C1C',
        icon: 'alert-circle',
      };
    case 'warning':
      return {
        bg: isDark ? 'rgba(255, 160, 0, 0.2)' : '#FFF8E1',
        border: isDark ? '#FFB300' : '#F57C00',
        text: isDark ? '#FFE082' : '#8D4900',
        icon: 'warning',
      };
    default:
      return {
        bg: isDark ? 'rgba(46, 125, 50, 0.2)' : '#E8F5E9',
        border: isDark ? '#66BB6A' : '#2E7D32',
        text: isDark ? '#A5D6A7' : '#1B5E20',
        icon: 'checkmark-circle',
      };
  }
}

function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/ź/g, 'z')
    .replace(/ż/g, 'z');
}

export function ExplosiveGasCalculator() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [inputLel, setInputLel] = useState<string>(EXPLOSIVE_GAS_DEFAULTS.inputLel);
  const [calibrationGas, setCalibrationGas] = useState<CalibrationGasKey>(
    EXPLOSIVE_GAS_DEFAULTS.calibrationGas,
  );
  const [measuredGas, setMeasuredGas] = useState<MeasuredGasKey>(
    EXPLOSIVE_GAS_DEFAULTS.measuredGas,
  );

  const [gasPickerVisible, setGasPickerVisible] = useState(false);
  const [gasSearch, setGasSearch] = useState('');

  const result = useMemo(
    () =>
      calculateExplosiveGasLel({
        inputLel: parseSafeGasLel(inputLel),
        calibrationGas,
        measuredGas,
      }),
    [inputLel, calibrationGas, measuredGas],
  );

  const filteredGases = useMemo(() => {
    const q = normalizeForSearch(gasSearch.trim());
    if (!q) return EXPLOSIVE_GASES;
    return EXPLOSIVE_GASES.filter(
      (g) =>
        normalizeForSearch(g.label).includes(q) ||
        normalizeForSearch(g.key).includes(q) ||
        normalizeForSearch(g.formula).includes(q),
    );
  }, [gasSearch]);

  const adjustLel = (delta: number) => {
    const current = parseSafeGasLel(inputLel) ?? 0;
    const next = clampGasLel(current + delta);
    setInputLel(String(next));
  };

  const handleReset = () => {
    setInputLel(EXPLOSIVE_GAS_DEFAULTS.inputLel);
    setCalibrationGas(EXPLOSIVE_GAS_DEFAULTS.calibrationGas);
    setMeasuredGas(EXPLOSIVE_GAS_DEFAULTS.measuredGas);
  };

  const alertTheme = getAlertTheme(result.alertLevel, isDark);
  const bodyBg = isDark ? colors.background : '#F3F6FA';
  const iconBadgeBg = isDark ? 'rgba(230, 81, 0, 0.18)' : '#FFF3E0';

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
          <View style={[styles.paramIconBadge, { backgroundColor: iconBadgeBg }]}>
            <Ionicons name={icon} size={15} color={CHEM_ACCENT} />
          </View>
          <Text style={[styles.fieldLabel, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {meta ? (
          <Text style={[styles.fieldMeta, { color: colors.textSecondary }]}>{meta}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );

  const renderGasOption = ({ item }: { item: ExplosiveGasSpec }) => {
    const selected = item.key === measuredGas;
    const factor = item.factors[calibrationGas];

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => {
          setMeasuredGas(item.key);
          setGasPickerVisible(false);
          setGasSearch('');
        }}
        style={[
          styles.gasListRow,
          {
            backgroundColor: selected
              ? isDark
                ? 'rgba(230, 81, 0, 0.24)'
                : '#FFF3E0'
              : colors.surface,
            borderColor: selected ? CHEM_ACCENT : colors.border,
          },
        ]}
      >
        <View style={styles.gasListLeft}>
          <Text style={[styles.gasListName, { color: colors.text }]}>{item.label}</Text>
          <Text style={[styles.gasListFormula, { color: colors.textSecondary }]}>
            {item.formula}
          </Text>
        </View>
        <View style={styles.gasListRight}>
          <View
            style={[
              styles.factorPill,
              {
                backgroundColor: selected ? CHEM_ACCENT : isDark ? '#333333' : '#E5E7EB',
              },
            ]}
          >
            <Text
              style={[
                styles.factorPillText,
                { color: selected ? '#FFFFFF' : colors.text },
              ]}
            >
              ×{formatDecimalPl(factor, 1)}
            </Text>
          </View>
          {selected ? <Ionicons name="checkmark-circle" size={20} color={CHEM_ACCENT} /> : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Karta parametrów wejściowych */}
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={[styles.cardTopRow, { borderBottomColor: colors.border }]}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name="options-outline" size={18} color={CHEM_ACCENT} />
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>PARAMETRY POMIARU</Text>
          </View>
          <TouchableOpacity
            onPress={handleReset}
            activeOpacity={0.75}
            style={[
              styles.resetBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            testID="gas-calc-reset-btn"
          >
            <Ionicons name="refresh" size={14} color={colors.textSecondary} />
            <Text style={[styles.resetBtnText, { color: colors.textSecondary }]}>
              Resetuj domyślne
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.paramsBody, { backgroundColor: bodyBg }]}>
          {/* 1. Stężenie gazu [%LEL] z przyciskami - i + */}
          {renderParamCard(
            'speedometer-outline',
            'Stężenie gazu [%LEL]',
            'zakres 0–100',
            <>
              <View style={styles.stepperInputRow}>
                <Pressable
                  onPress={() => adjustLel(-1)}
                  style={({ pressed }) => [
                    styles.stepperBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Zmniejsz stężenie gazu o 1 procent LEL"
                  testID="gas-lel-minus-btn"
                >
                  <Ionicons name="remove" size={22} color={colors.text} />
                </Pressable>

                <View
                  style={[
                    styles.inputBox,
                    styles.stepperCenterInput,
                    {
                      backgroundColor: colors.background,
                      borderColor: !result.valid ? '#D32F2F' : colors.border,
                    },
                  ]}
                >
                  <TextInput
                    value={inputLel}
                    onChangeText={(txt) => setInputLel(sanitizeGasLelInput(txt))}
                    keyboardType="decimal-pad"
                    placeholder="Np. 10"
                    placeholderTextColor={colors.textSecondary}
                    style={[styles.textInput, { color: colors.text }]}
                    testID="gas-lel-input"
                  />
                  <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>%LEL</Text>
                </View>

                <Pressable
                  onPress={() => adjustLel(1)}
                  style={({ pressed }) => [
                    styles.stepperBtn,
                    {
                      backgroundColor: CHEM_ACCENT,
                      borderColor: CHEM_ACCENT,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Zwiększ stężenie gazu o 1 procent LEL"
                  testID="gas-lel-plus-btn"
                >
                  <Ionicons name="add" size={22} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.presetRow}>
                {LEL_PRESETS.map((preset) => {
                  const active = parseSafeGasLel(inputLel) === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setInputLel(String(preset))}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? CHEM_ACCENT : colors.background,
                          borderColor: active ? CHEM_ACCENT : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {preset}%
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>,
          )}

          {/* 2. Gaz kalibracyjny (Metan / Pentan) */}
          {renderParamCard(
            'hardware-chip-outline',
            'Gaz kalibracyjny miernika',
            undefined,
            <View style={styles.segmentRow}>
              {CALIBRATION_GASES.map((option) => {
                const active = option.key === calibrationGas;
                return (
                  <Pressable
                    key={option.key}
                    onPress={() => setCalibrationGas(option.key)}
                    style={[
                      styles.segmentBtn,
                      {
                        backgroundColor: active ? CHEM_ACCENT : colors.background,
                        borderColor: active ? CHEM_ACCENT : colors.border,
                      },
                    ]}
                    testID={`gas-cal-${option.key}`}
                  >
                    <Text
                      style={[
                        styles.segmentTitle,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {option.label}
                    </Text>
                    <Text
                      style={[
                        styles.segmentSub,
                        { color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary },
                      ]}
                    >
                      {option.formula}
                    </Text>
                  </Pressable>
                );
              })}
            </View>,
          )}

          {/* 3. Gaz mierzony (dropdown + szybkie chipy najczęstszych gazów) */}
          {renderParamCard(
            'flame-outline',
            'Gaz mierzony',
            `${EXPLOSIVE_GASES.length} gazów`,
            <>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setGasPickerVisible(true)}
                style={[
                  styles.selectorBox,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
                testID="gas-measured-picker-btn"
              >
                <View style={styles.selectorLeft}>
                  <Text style={[styles.selectorValue, { color: colors.text }]}>
                    {result.measuredGasSpec.label}
                  </Text>
                  <Text style={[styles.selectorFormula, { color: colors.textSecondary }]}>
                    ({result.measuredGasSpec.formula})
                  </Text>
                </View>
                <View style={styles.selectorRight}>
                  <View
                    style={[
                      styles.factorBadge,
                      {
                        backgroundColor: isDark ? 'rgba(230, 81, 0, 0.25)' : '#FFF3E0',
                        borderColor: CHEM_ACCENT,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.factorBadgeText,
                        { color: isDark ? '#FFCC80' : CHEM_ACCENT },
                      ]}
                    >
                      ×{formatDecimalPl(result.factor, 1)}
                    </Text>
                  </View>
                  <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
                </View>
              </TouchableOpacity>

              <View style={styles.quickGasesRow}>
                {QUICK_MEASURED_GASES.map((gasKey) => {
                  const spec = EXPLOSIVE_GASES.find((g) => g.key === gasKey);
                  if (!spec) return null;
                  const active = measuredGas === gasKey;
                  return (
                    <Pressable
                      key={gasKey}
                      onPress={() => setMeasuredGas(gasKey)}
                      style={[
                        styles.presetChip,
                        {
                          backgroundColor: active ? CHEM_ACCENT : colors.background,
                          borderColor: active ? CHEM_ACCENT : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.presetChipText,
                          { color: active ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {spec.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>,
          )}
        </View>
      </View>

      {/* Karta wyniku obliczeń na żywo */}
      {!result.valid ? (
        <View
          style={[
            styles.validationBox,
            {
              backgroundColor: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
              borderColor: isDark ? '#EF5350' : '#D32F2F',
            },
          ]}
          testID="gas-calc-validation-error"
        >
          <Ionicons name="alert-circle" size={22} color={isDark ? '#FF8A80' : '#C62828'} />
          <Text
            style={[
              styles.validationText,
              { color: isDark ? '#FFCDD2' : '#B71C1C' },
            ]}
          >
            {result.validationError}
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.resultCard,
            {
              backgroundColor: colors.card,
              borderColor: alertTheme.border,
            },
          ]}
          testID="gas-calc-result-card"
        >
          <Text style={[styles.resultEyebrow, { color: colors.textSecondary }]}>
            Przeliczone stężenie gazu ({result.measuredGasSpec.label})
          </Text>
          <Text
            style={[
              styles.resultHeroValue,
              { color: alertTheme.border },
            ]}
            testID="gas-calc-result-value"
          >
            {formatDecimalPl(result.convertedLel, 1)} %LEL
          </Text>

          <View
            style={[
              styles.resultDetailsRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.resultDetailItem}>
              <Text style={[styles.resultDetailLabel, { color: colors.textSecondary }]}>
                Współczynnik
              </Text>
              <Text style={[styles.resultDetailValue, { color: colors.text }]}>
                × {formatDecimalPl(result.factor, 2)}
              </Text>
            </View>
            <View style={[styles.detailDivider, { backgroundColor: colors.border }]} />
            <View style={styles.resultDetailItem}>
              <Text style={[styles.resultDetailLabel, { color: colors.textSecondary }]}>
                Obliczenie
              </Text>
              <Text style={[styles.resultDetailValue, { color: colors.text }]}>
                {formatDecimalPl(result.inputLel, 1)} × {formatDecimalPl(result.factor, 1)}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.alertBox,
              {
                backgroundColor: alertTheme.bg,
                borderColor: alertTheme.border,
              },
            ]}
          >
            <Ionicons
              name={alertTheme.icon}
              size={20}
              color={alertTheme.border}
              style={styles.alertIcon}
            />
            <View style={styles.alertTextWrap}>
              <Text style={[styles.alertTitle, { color: alertTheme.text }]}>
                {result.alertTitle}
              </Text>
              <Text style={[styles.alertMessage, { color: alertTheme.text }]}>
                {result.alertMessage}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Stopka informacyjna */}
      <Text style={[styles.footerNote, { color: colors.textSecondary }]}>
        Współczynniki przeliczeniowe mają charakter orientacyjny (typowe dla czujników
        katalitycznych). Podczas działań zawsze weryfikuj wskazania z tabelą producenta swojego
        miernika wielogazowego.
      </Text>

      {/* Modal wyboru gazu mierzonego */}
      <Modal
        visible={gasPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setGasPickerVisible(false);
          setGasSearch('');
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              setGasPickerVisible(false);
              setGasSearch('');
            }}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Wybierz gaz mierzony</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                  Kalibracja miernika: {result.calibrationGasOption.label} (
                  {result.calibrationGasOption.formula})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setGasPickerVisible(false);
                  setGasSearch('');
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.modalSearchBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                value={gasSearch}
                onChangeText={setGasSearch}
                placeholder="Szukaj gazu (np. propan, wodór, C3H8)..."
                placeholderTextColor={colors.textSecondary}
                style={[styles.modalSearchInput, { color: colors.text }]}
              />
              {gasSearch.length > 0 ? (
                <TouchableOpacity onPress={() => setGasSearch('')}>
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>

            <FlatList
              data={filteredGases}
              keyExtractor={(item) => item.key}
              renderItem={renderGasOption}
              keyboardShouldPersistTaps="handled"
              style={styles.gasList}
              contentContainerStyle={styles.gasListContent}
              ListEmptyComponent={
                <Text style={[styles.emptyListText, { color: colors.textSecondary }]}>
                  Brak pasujących gazów
                </Text>
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  card: {
    borderRadius: 15,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardSectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  paramsBody: {
    padding: 12,
    gap: 10,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '600',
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
  fieldMeta: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 0,
  },
  stepperInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepperBtn: {
    width: 48,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
  },
  stepperCenterInput: {
    flex: 1,
  },
  textInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    paddingVertical: 6,
  },
  inputUnit: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 4,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickGasesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
  },
  segmentTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  segmentSub: {
    fontSize: 12,
    fontWeight: '600',
  },
  selectorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  selectorLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flex: 1,
  },
  selectorValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  selectorFormula: {
    fontSize: 13,
    fontWeight: '600',
  },
  selectorRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  factorBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  factorBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  validationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  validationText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 2,
    padding: 16,
    gap: 12,
    alignItems: 'center',
  },
  resultEyebrow: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  resultHeroValue: {
    fontSize: 34,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  resultDetailsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  resultDetailItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  resultDetailLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  resultDetailValue: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  detailDivider: {
    width: 1,
    height: 28,
    marginHorizontal: 8,
  },
  alertBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  alertIcon: {
    marginTop: 1,
  },
  alertTextWrap: {
    flex: 1,
    gap: 2,
  },
  alertTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  alertMessage: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  footerNote: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 12.5,
    marginTop: 2,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 42,
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  gasList: {
    maxHeight: 360,
  },
  gasListContent: {
    gap: 8,
    paddingBottom: 4,
  },
  gasListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  gasListLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    flex: 1,
  },
  gasListName: {
    fontSize: 15,
    fontWeight: '700',
  },
  gasListFormula: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  gasListRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  factorPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  factorPillText: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyListText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
});
