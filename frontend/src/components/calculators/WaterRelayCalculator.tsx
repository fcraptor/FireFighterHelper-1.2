import React, { useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  calculateMode1MaxFlow,
  calculateMode2RelayPlan,
  formatDecimalPl,
  formatPumpsSummary,
  HOSE_LAYOUT_ORDER,
  HOSE_SPECS,
  HoseLayoutKey,
  MODE1_DEFAULTS,
  MODE2_DEFAULTS,
  OperationalWarning,
  parseSafeNumber,
  SUPPLY_MODES,
  SupplyModeKey,
} from '../../utils/waterRelayCalculator';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

type AccordionMode = 'mode1' | 'mode2' | null;

const FLOW_PRESETS = [500, 800, 1000, 1500, 2000];
const PUMP_FLOW_PRESETS = [800, 1600, 3200, 5000];
const MODE1_DISTANCE_PRESETS = [100, 200, 300, 500, 800];
const MODE2_DISTANCE_PRESETS = [500, 1000, 1500, 2000];
const WATER_ACCENT = '#1565C0';

interface BaseFormState {
  hoseLayout: HoseLayoutKey;
  pumpPressureBar: string;
  elevationDiffM: string;
  supplyMode: SupplyModeKey;
  terrainCorrection: boolean;
}

interface Mode1FormState extends BaseFormState {
  distanceM: string;
  pumpMaxFlowLpm: string;
}

interface Mode2FormState extends BaseFormState {
  flowLpm: string;
  totalDistanceM: string;
}

export function WaterRelayCalculator() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [expandedMode, setExpandedMode] = useState<AccordionMode>('mode1');

  const [mode1Form, setMode1Form] = useState<Mode1FormState>({ ...MODE1_DEFAULTS });
  const [mode2Form, setMode2Form] = useState<Mode2FormState>({ ...MODE2_DEFAULTS });

  const toggleMode = (target: 'mode1' | 'mode2') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedMode((prev) => (prev === target ? null : target));
  };

  // Reactive live results
  const mode1Result = useMemo(
    () =>
      calculateMode1MaxFlow({
        hoseLayout: mode1Form.hoseLayout,
        distanceM: parseSafeNumber(mode1Form.distanceM),
        pumpMaxFlowLpm: parseSafeNumber(mode1Form.pumpMaxFlowLpm),
        pumpPressureBar: parseSafeNumber(mode1Form.pumpPressureBar),
        elevationDiffM: parseSafeNumber(mode1Form.elevationDiffM),
        supplyMode: mode1Form.supplyMode,
        terrainCorrection: mode1Form.terrainCorrection,
      }),
    [mode1Form],
  );

  const mode2Result = useMemo(
    () =>
      calculateMode2RelayPlan({
        hoseLayout: mode2Form.hoseLayout,
        flowLpm: parseSafeNumber(mode2Form.flowLpm),
        pumpPressureBar: parseSafeNumber(mode2Form.pumpPressureBar),
        elevationDiffM: parseSafeNumber(mode2Form.elevationDiffM),
        supplyMode: mode2Form.supplyMode,
        terrainCorrection: mode2Form.terrainCorrection,
        totalDistanceM: parseSafeNumber(mode2Form.totalDistanceM),
      }),
    [mode2Form],
  );

  const alertPalette = useMemo(
    () => ({
      warningBg: isDark ? '#3D2B0D' : '#FFF8E1',
      warningBorder: isDark ? '#FFB300' : '#F57C00',
      warningText: isDark ? '#FFE082' : '#8A4500',
      dangerBg: isDark ? '#3F1418' : '#FFEBEE',
      dangerBorder: isDark ? '#EF5350' : '#C62828',
      dangerText: isDark ? '#FFCDD2' : '#9B1414',
      resultBg: isDark ? '#12263A' : '#EEF6FF',
      resultBorder: isDark ? '#2B5E8F' : '#90CAF9',
      accentText: isDark ? '#64B5F6' : WATER_ACCENT,
      bodyBg: isDark ? colors.background : '#F3F6FA',
      iconBadgeBg: isDark ? 'rgba(100, 181, 246, 0.14)' : '#E8F1FC',
      mode2IconBadgeBg: isDark ? 'rgba(229, 57, 53, 0.16)' : '#FDECEF',
    }),
    [isDark, colors.background],
  );

  const sanitizeUnsignedDecimal = (text: string) => text.replace(/[^0-9.,]/g, '');
  const sanitizeSignedDecimal = (text: string) => {
    const cleaned = text.replace(/[^0-9.,+-]/g, '');
    const signMatch = cleaned.match(/^[+-]/);
    const sign = signMatch ? signMatch[0] : '';
    const rest = cleaned.slice(sign.length).replace(/[+-]/g, '');
    return sign + rest;
  };

  const adjustPumpPressure = (
    currentStr: string,
    delta: number,
    onChange: (next: string) => void,
  ) => {
    const current = parseSafeNumber(currentStr) ?? 7;
    const next = Math.max(5, Math.min(12, Math.round((current + delta) * 2) / 2));
    onChange(String(next).replace('.', ','));
  };

  const adjustElevation = (
    currentStr: string,
    delta: number,
    onChange: (next: string) => void,
  ) => {
    const current = parseSafeNumber(currentStr) ?? 0;
    const next = Math.round(current + delta);
    onChange(String(next));
  };

  const adjustDistance = (
    currentStr: string,
    delta: number,
    fallback: number,
    onChange: (next: string) => void,
  ) => {
    const current = parseSafeNumber(currentStr) ?? fallback;
    const next = Math.max(20, Math.round((current + delta) / 20) * 20);
    onChange(String(next));
  };

  const adjustPumpFlow = (
    currentStr: string,
    delta: number,
    onChange: (next: string) => void,
  ) => {
    const current = parseSafeNumber(currentStr) ?? 2400;
    const next = Math.max(100, Math.round((current + delta) / 100) * 100);
    onChange(String(next));
  };

  const renderHoseDemandValue = (
    roundedDistanceM: number,
    sectionsPerLine: number,
    totalSections: number,
    linesCount: number,
  ) => (
    <Text style={[styles.resultValue, { color: colors.text }]}>
      {roundedDistanceM} m ={' '}
      <Text style={styles.resultSectionsHighlight}>{totalSections} odc.</Text>
      {' × 20 m'}
      {linesCount > 1 ? ` (${linesCount} × ${sectionsPerLine})` : ''}
    </Text>
  );

  const renderWarnings = (warnings: OperationalWarning[]) => {
    if (warnings.length === 0) return null;
    return (
      <View style={styles.warningsList}>
        {warnings.map((w) => {
          const isDanger = w.severity === 'danger';
          return (
            <View
              key={w.id}
              style={[
                styles.alertBox,
                {
                  backgroundColor: isDanger ? alertPalette.dangerBg : alertPalette.warningBg,
                  borderColor: isDanger ? alertPalette.dangerBorder : alertPalette.warningBorder,
                },
              ]}
            >
              <Ionicons
                name={isDanger ? 'alert-circle' : 'warning'}
                size={20}
                color={isDanger ? alertPalette.dangerBorder : alertPalette.warningBorder}
                style={styles.alertIcon}
              />
              <Text
                style={[
                  styles.alertText,
                  { color: isDanger ? alertPalette.dangerText : alertPalette.warningText },
                ]}
              >
                {w.message}
              </Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderParamCard = (
    icon: keyof typeof Ionicons.glyphMap,
    title: string,
    meta: string | undefined,
    accentColor: string,
    iconBg: string,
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
          <View style={[styles.paramIconBadge, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={15} color={accentColor} />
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

  const renderDistanceField = (
    label: string,
    value: string,
    presets: number[],
    fallback: number,
    accentColor: string,
    iconBg: string,
    onChange: (next: string) => void,
    testID: string,
  ) =>
    renderParamCard(
      'resize-outline',
      label,
      'krok 20 m',
      accentColor,
      iconBg,
      <>
        <View style={styles.stepperInputRow}>
          <Pressable
            onPress={() => adjustDistance(value, -20, fallback, onChange)}
            style={[
              styles.stepperBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>−20</Text>
          </Pressable>

          <View
            style={[
              styles.inputBox,
              styles.stepperCenterInput,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <TextInput
              value={value}
              onChangeText={(txt) => onChange(sanitizeUnsignedDecimal(txt))}
              keyboardType="numeric"
              placeholder={String(fallback)}
              placeholderTextColor={colors.textSecondary}
              style={[styles.textInput, styles.centerAlignInput, { color: colors.text }]}
              testID={testID}
            />
            <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>m</Text>
          </View>

          <Pressable
            onPress={() => adjustDistance(value, 20, fallback, onChange)}
            style={[
              styles.stepperBtn,
              { backgroundColor: accentColor, borderColor: accentColor },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: '#FFFFFF' }]}>+20</Text>
          </Pressable>
        </View>

        <View style={styles.presetRow}>
          {presets.map((preset) => {
            const active = parseSafeNumber(value) === preset;
            return (
              <Pressable
                key={preset}
                onPress={() => onChange(String(preset))}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: active ? accentColor : colors.background,
                    borderColor: active ? accentColor : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    { color: active ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {preset} m
                </Text>
              </Pressable>
            );
          })}
        </View>
      </>,
    );

  const renderHoseLayoutField = (
    hoseLayout: HoseLayoutKey,
    onChange: (key: HoseLayoutKey) => void,
    modeKey: 'mode1' | 'mode2',
    accentColor: string,
    iconBg: string,
  ) => {
    const currentSpec = HOSE_SPECS[hoseLayout];
    return renderParamCard(
      'layers-outline',
      'Układ linii wężowej',
      `max ${currentSpec.maxPressure} bar`,
      accentColor,
      iconBg,
      <View style={styles.chipRow}>
        {HOSE_LAYOUT_ORDER.map((key) => {
          const spec = HOSE_SPECS[key];
          const active = hoseLayout === key;
          return (
            <Pressable
              key={key}
              onPress={() => onChange(key)}
              style={[
                styles.hoseChip,
                {
                  backgroundColor: active ? accentColor : colors.background,
                  borderColor: active ? accentColor : colors.border,
                },
              ]}
              testID={`water-${modeKey}-hose-${key}`}
            >
              <Text
                style={[
                  styles.hoseChipText,
                  { color: active ? '#FFFFFF' : colors.text },
                ]}
              >
                {spec.label}
              </Text>
            </Pressable>
          );
        })}
      </View>,
    );
  };

  const renderCommonTailFields = (
    form: BaseFormState,
    setForm: (updater: (prev: any) => any) => void,
    modeKey: 'mode1' | 'mode2',
    accentColor: string,
    iconBg: string,
  ) => (
    <>
      {/* Ciśnienie tłoczenia pompy P_wyj [bar] */}
      {renderParamCard(
        'speedometer-outline',
        'Ciśnienie tłoczenia pompy',
        '5–12 bar (co 0,5)',
        accentColor,
        iconBg,
        <View style={styles.stepperInputRow}>
          <Pressable
            onPress={() =>
              adjustPumpPressure(form.pumpPressureBar, -0.5, (next) =>
                setForm((prev: any) => ({ ...prev, pumpPressureBar: next })),
              )
            }
            style={[
              styles.stepperBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Zmniejsz ciśnienie o 0,5 bar"
          >
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>−0,5</Text>
          </Pressable>

          <View
            style={[
              styles.inputBox,
              styles.stepperCenterInput,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <TextInput
              value={form.pumpPressureBar}
              onChangeText={(txt) =>
                setForm((prev: any) => ({
                  ...prev,
                  pumpPressureBar: sanitizeUnsignedDecimal(txt),
                }))
              }
              keyboardType="decimal-pad"
              placeholder="7"
              placeholderTextColor={colors.textSecondary}
              style={[styles.textInput, styles.centerAlignInput, { color: colors.text }]}
              testID={`water-${modeKey}-pressure-input`}
            />
            <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>bar</Text>
          </View>

          <Pressable
            onPress={() =>
              adjustPumpPressure(form.pumpPressureBar, 0.5, (next) =>
                setForm((prev: any) => ({ ...prev, pumpPressureBar: next })),
              )
            }
            style={[
              styles.stepperBtn,
              { backgroundColor: accentColor, borderColor: accentColor },
            ]}
            accessibilityLabel="Zwiększ ciśnienie o 0,5 bar"
          >
            <Text style={[styles.stepperBtnText, { color: '#FFFFFF' }]}>+0,5</Text>
          </Pressable>
        </View>,
      )}

      {/* Różnica wysokości terenu ΔH [m] */}
      {renderParamCard(
        'trending-up-outline',
        'Różnica wysokości ΔH [m]',
        '+ pod górę / − w dół',
        accentColor,
        iconBg,
        <View style={styles.stepperInputRow}>
          <Pressable
            onPress={() =>
              adjustElevation(form.elevationDiffM, -5, (next) =>
                setForm((prev: any) => ({ ...prev, elevationDiffM: next })),
              )
            }
            style={[
              styles.smallStepBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>−5</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              adjustElevation(form.elevationDiffM, -1, (next) =>
                setForm((prev: any) => ({ ...prev, elevationDiffM: next })),
              )
            }
            style={[
              styles.smallStepBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: colors.text }]}>−1</Text>
          </Pressable>

          <View
            style={[
              styles.inputBox,
              styles.stepperCenterInput,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <TextInput
              value={form.elevationDiffM}
              onChangeText={(txt) =>
                setForm((prev: any) => ({
                  ...prev,
                  elevationDiffM: sanitizeSignedDecimal(txt),
                }))
              }
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
              placeholder="0"
              placeholderTextColor={colors.textSecondary}
              style={[styles.textInput, styles.centerAlignInput, { color: colors.text }]}
              testID={`water-${modeKey}-elevation-input`}
            />
            <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>m</Text>
          </View>

          <Pressable
            onPress={() =>
              adjustElevation(form.elevationDiffM, 1, (next) =>
                setForm((prev: any) => ({ ...prev, elevationDiffM: next })),
              )
            }
            style={[
              styles.smallStepBtn,
              { backgroundColor: accentColor, borderColor: accentColor },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: '#FFFFFF' }]}>+1</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              adjustElevation(form.elevationDiffM, 5, (next) =>
                setForm((prev: any) => ({ ...prev, elevationDiffM: next })),
              )
            }
            style={[
              styles.smallStepBtn,
              { backgroundColor: accentColor, borderColor: accentColor },
            ]}
          >
            <Text style={[styles.stepperBtnText, { color: '#FFFFFF' }]}>+5</Text>
          </Pressable>
        </View>,
      )}

      {/* Tryb zasilania / ciśnienie końcowe P_wej */}
      {renderParamCard(
        'git-compare-outline',
        'Tryb zasilania / ciśnienie końcowe',
        undefined,
        accentColor,
        iconBg,
        <View style={styles.supplyRow}>
          {(['relay', 'buffer'] as SupplyModeKey[]).map((key) => {
            const modeDef = SUPPLY_MODES[key];
            const active = form.supplyMode === key;
            return (
              <Pressable
                key={key}
                onPress={() => setForm((prev: any) => ({ ...prev, supplyMode: key }))}
                style={[
                  styles.supplyBtn,
                  {
                    backgroundColor: active ? accentColor : colors.background,
                    borderColor: active ? accentColor : colors.border,
                  },
                ]}
                testID={`water-${modeKey}-supply-${key}`}
              >
                <Text
                  style={[
                    styles.supplyBtnTitle,
                    { color: active ? '#FFFFFF' : colors.text },
                  ]}
                >
                  {modeDef.label}
                </Text>
                <Text
                  style={[
                    styles.supplyBtnDesc,
                    { color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary },
                  ]}
                  numberOfLines={2}
                >
                  {modeDef.description}
                </Text>
              </Pressable>
            );
          })}
        </View>,
      )}

      {/* Korekta na ułożenie w terenie i armaturę (+15%) */}
      <View
        style={[
          styles.toggleRow,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={[styles.paramIconBadge, { backgroundColor: iconBg }]}>
          <Ionicons name="options-outline" size={15} color={accentColor} />
        </View>
        <View style={styles.toggleTextWrap}>
          <Text style={[styles.toggleTitle, { color: colors.text }]}>
            Korekta terenu i armatury (+15%)
          </Text>
          <Text style={[styles.toggleSubtitle, { color: colors.textSecondary }]}>
            Zakręty, nierówności i opory łączników (×1,15)
          </Text>
        </View>
        <Switch
          value={form.terrainCorrection}
          onValueChange={(val) =>
            setForm((prev: any) => ({ ...prev, terrainCorrection: val }))
          }
          trackColor={{ false: colors.border, true: accentColor }}
          thumbColor="#FFFFFF"
          testID={`water-${modeKey}-terrain-switch`}
        />
      </View>
    </>
  );

  return (
    <View style={styles.container} testID="water-relay-calculator">
      {/* ============================================================
          TRYB 1: WYDAJNOŚĆ (1 POMPA)
         ============================================================ */}
      <View
        style={[
          styles.accordionCard,
          {
            backgroundColor: colors.card,
            borderColor: expandedMode === 'mode1' ? WATER_ACCENT : colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => toggleMode('mode1')}
          style={styles.accordionHeader}
          testID="water-relay-mode1-header"
        >
          <View style={[styles.modeIconCircle, { backgroundColor: WATER_ACCENT }]}>
            <Ionicons name="speedometer-outline" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.accordionHeaderText}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>
              Tryb 1: Wydajność (1 pompa)
            </Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              Oblicz możliwą wydajność [l/min] dla zadanej odległości od PCW
            </Text>
          </View>
          <Ionicons
            name={expandedMode === 'mode1' ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={colors.textSecondary}
          />
        </Pressable>

        {expandedMode === 'mode1' ? (
          <View
            style={[
              styles.accordionBody,
              { borderTopColor: colors.border, backgroundColor: alertPalette.bodyBg },
            ]}
          >
            <View style={styles.resetBar}>
              <Pressable
                onPress={() => setMode1Form({ ...MODE1_DEFAULTS })}
                style={[
                  styles.resetBtn,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID="water-mode1-reset-btn"
              >
                <Ionicons name="refresh" size={14} color={colors.textSecondary} />
                <Text style={[styles.resetBtnText, { color: colors.textSecondary }]}>
                  Resetuj domyślne
                </Text>
              </Pressable>
            </View>

            <View style={styles.fieldsWrap}>
              {renderDistanceField(
                'Odległość PCW od pożaru',
                mode1Form.distanceM,
                MODE1_DISTANCE_PRESETS,
                300,
                WATER_ACCENT,
                alertPalette.iconBadgeBg,
                (next) => setMode1Form((prev) => ({ ...prev, distanceM: next })),
                'water-mode1-distance-input',
              )}

              {renderHoseLayoutField(
                mode1Form.hoseLayout,
                (key) => setMode1Form((prev) => ({ ...prev, hoseLayout: key })),
                'mode1',
                WATER_ACCENT,
                alertPalette.iconBadgeBg,
              )}

              {/* Wydajność pompy [l/min] */}
              {renderParamCard(
                'water-outline',
                'Wydajność pompy [l/min]',
                'krok 100 l/min',
                WATER_ACCENT,
                alertPalette.iconBadgeBg,
                <>
                  <View style={styles.stepperInputRow}>
                    <Pressable
                      onPress={() =>
                        adjustPumpFlow(mode1Form.pumpMaxFlowLpm, -100, (next) =>
                          setMode1Form((prev) => ({ ...prev, pumpMaxFlowLpm: next })),
                        )
                      }
                      style={[
                        styles.stepperBtn,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                      ]}
                      accessibilityLabel="Zmniejsz wydajność pompy o 100 l/min"
                    >
                      <Text style={[styles.stepperBtnText, { color: colors.text }]}>−100</Text>
                    </Pressable>

                    <View
                      style={[
                        styles.inputBox,
                        styles.stepperCenterInput,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}
                    >
                      <TextInput
                        value={mode1Form.pumpMaxFlowLpm}
                        onChangeText={(txt) =>
                          setMode1Form((prev) => ({
                            ...prev,
                            pumpMaxFlowLpm: sanitizeUnsignedDecimal(txt),
                          }))
                        }
                        keyboardType="numeric"
                        placeholder="2400"
                        placeholderTextColor={colors.textSecondary}
                        style={[styles.textInput, styles.centerAlignInput, { color: colors.text }]}
                        testID="water-mode1-pump-flow-input"
                      />
                      <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>l/min</Text>
                    </View>

                    <Pressable
                      onPress={() =>
                        adjustPumpFlow(mode1Form.pumpMaxFlowLpm, 100, (next) =>
                          setMode1Form((prev) => ({ ...prev, pumpMaxFlowLpm: next })),
                        )
                      }
                      style={[
                        styles.stepperBtn,
                        { backgroundColor: WATER_ACCENT, borderColor: WATER_ACCENT },
                      ]}
                      accessibilityLabel="Zwiększ wydajność pompy o 100 l/min"
                    >
                      <Text style={[styles.stepperBtnText, { color: '#FFFFFF' }]}>+100</Text>
                    </Pressable>
                  </View>

                  <View style={styles.presetRow}>
                    {PUMP_FLOW_PRESETS.map((preset) => {
                      const active = parseSafeNumber(mode1Form.pumpMaxFlowLpm) === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() =>
                            setMode1Form((prev) => ({ ...prev, pumpMaxFlowLpm: String(preset) }))
                          }
                          style={[
                            styles.presetChip,
                            {
                              backgroundColor: active ? WATER_ACCENT : colors.background,
                              borderColor: active ? WATER_ACCENT : colors.border,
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
                        </Pressable>
                      );
                    })}
                  </View>
                </>,
              )}

              {renderCommonTailFields(
                mode1Form,
                setMode1Form,
                'mode1',
                WATER_ACCENT,
                alertPalette.iconBadgeBg,
              )}
            </View>

            {/* Ostrzeżenia operacyjne */}
            {renderWarnings(mode1Result.warnings)}

            {/* Karta wyników — Tryb 1 */}
            {mode1Result.valid ? (
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: alertPalette.resultBg,
                    borderColor: alertPalette.resultBorder,
                  },
                ]}
                testID="water-mode1-result"
              >
                <Text style={[styles.resultCaption, { color: alertPalette.accentText }]}>
                  OSIĄGALNA WYDAJNOŚĆ (1 POMPA)
                </Text>
                <Text style={[styles.resultHeroValue, { color: colors.text }]}>
                  {mode1Result.maxFlowLpm} l/min
                </Text>
                <Text style={[styles.slopeNote, { color: colors.textSecondary }]}>
                  {mode1Result.limitedByPump
                    ? `Ogranicza wydajność pompy (linia przepuściłaby do ${mode1Result.lineCapacityLpm} l/min).`
                    : `Ograniczają opory linii wężowej (wydajność pompy: ${mode1Result.pumpMaxFlowLpm} l/min).`}
                </Text>

                <View style={[styles.resultDivider, { backgroundColor: alertPalette.resultBorder }]} />

                {mode1Result.linesCount > 1 ? (
                  <View style={styles.resultRow}>
                    <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                      Przepływ na jedną linię
                    </Text>
                    <Text style={[styles.resultValue, { color: colors.text }]}>
                      {mode1Result.flowPerLineLpm} l/min
                    </Text>
                  </View>
                ) : null}

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Długość i odcinki 20 m
                  </Text>
                  {renderHoseDemandValue(
                    mode1Result.roundedDistanceM ?? 0,
                    mode1Result.sectionsPerLine ?? 0,
                    mode1Result.totalSections ?? 0,
                    mode1Result.linesCount,
                  )}
                </View>

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Zapas ciśnienia na opory
                  </Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>
                    {formatDecimalPl(mode1Result.availablePressureBar ?? 0, 2)} bar
                  </Text>
                </View>

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Straty na 100 m
                  </Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>
                    {formatDecimalPl(mode1Result.lossPer100m ?? 0, 2)} bar/100 m
                  </Text>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.alertBox,
                  {
                    backgroundColor: alertPalette.dangerBg,
                    borderColor: alertPalette.dangerBorder,
                  },
                ]}
                testID="water-mode1-error"
              >
                <Ionicons
                  name="alert-circle"
                  size={20}
                  color={alertPalette.dangerBorder}
                  style={styles.alertIcon}
                />
                <Text style={[styles.alertText, { color: alertPalette.dangerText }]}>
                  {mode1Result.error}
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {/* ============================================================
          TRYB 2: PLANOWANIE PRZETŁACZANIA (DOBÓR POMP)
         ============================================================ */}
      <View
        style={[
          styles.accordionCard,
          {
            backgroundColor: colors.card,
            borderColor: expandedMode === 'mode2' ? colors.primary : colors.border,
          },
        ]}
      >
        <Pressable
          onPress={() => toggleMode('mode2')}
          style={styles.accordionHeader}
          testID="water-relay-mode2-header"
        >
          <View style={[styles.modeIconCircle, { backgroundColor: colors.primary }]}>
            <Ionicons name="git-network-outline" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.accordionHeaderText}>
            <Text style={[styles.accordionTitle, { color: colors.text }]}>
              Tryb 2: Planowanie przetłaczania (dobór pomp)
            </Text>
            <Text style={[styles.accordionSubtitle, { color: colors.textSecondary }]}>
              Oblicz liczbę pomp, ich rozstaw i zapotrzebowanie na węże
            </Text>
          </View>
          <Ionicons
            name={expandedMode === 'mode2' ? 'chevron-up' : 'chevron-down'}
            size={22}
            color={colors.textSecondary}
          />
        </Pressable>

        {expandedMode === 'mode2' ? (
          <View
            style={[
              styles.accordionBody,
              { borderTopColor: colors.border, backgroundColor: alertPalette.bodyBg },
            ]}
          >
            <View style={styles.resetBar}>
              <Pressable
                onPress={() => setMode2Form({ ...MODE2_DEFAULTS })}
                style={[
                  styles.resetBtn,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID="water-mode2-reset-btn"
              >
                <Ionicons name="refresh" size={14} color={colors.textSecondary} />
                <Text style={[styles.resetBtnText, { color: colors.textSecondary }]}>
                  Resetuj domyślne
                </Text>
              </Pressable>
            </View>

            <View style={styles.fieldsWrap}>
              {renderDistanceField(
                'Całkowity dystans od PCW do pożaru',
                mode2Form.totalDistanceM,
                MODE2_DISTANCE_PRESETS,
                1000,
                colors.primary,
                alertPalette.mode2IconBadgeBg,
                (next) => setMode2Form((prev) => ({ ...prev, totalDistanceM: next })),
                'water-mode2-distance-input',
              )}

              {renderHoseLayoutField(
                mode2Form.hoseLayout,
                (key) => setMode2Form((prev) => ({ ...prev, hoseLayout: key })),
                'mode2',
                colors.primary,
                alertPalette.mode2IconBadgeBg,
              )}

              {/* Wydajność OCZEKIWANA Q [l/min] */}
              {renderParamCard(
                'water-outline',
                'Wydajność OCZEKIWANA Q [l/min]',
                undefined,
                colors.primary,
                alertPalette.mode2IconBadgeBg,
                <>
                  <View
                    style={[
                      styles.inputBox,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    <TextInput
                      value={mode2Form.flowLpm}
                      onChangeText={(txt) =>
                        setMode2Form((prev) => ({
                          ...prev,
                          flowLpm: sanitizeUnsignedDecimal(txt),
                        }))
                      }
                      keyboardType="numeric"
                      placeholder="np. 1000"
                      placeholderTextColor={colors.textSecondary}
                      style={[styles.textInput, { color: colors.text }]}
                      testID="water-mode2-flow-input"
                    />
                    <Text style={[styles.inputUnit, { color: colors.textSecondary }]}>l/min</Text>
                  </View>
                  <View style={styles.presetRow}>
                    {FLOW_PRESETS.map((preset) => {
                      const active = parseSafeNumber(mode2Form.flowLpm) === preset;
                      return (
                        <Pressable
                          key={preset}
                          onPress={() =>
                            setMode2Form((prev) => ({ ...prev, flowLpm: String(preset) }))
                          }
                          style={[
                            styles.presetChip,
                            {
                              backgroundColor: active ? colors.primary : colors.background,
                              borderColor: active ? colors.primary : colors.border,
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
                        </Pressable>
                      );
                    })}
                  </View>
                </>,
              )}

              {renderCommonTailFields(
                mode2Form,
                setMode2Form,
                'mode2',
                colors.primary,
                alertPalette.mode2IconBadgeBg,
              )}
            </View>

            {/* Ostrzeżenia operacyjne */}
            {renderWarnings(mode2Result.warnings)}

            {/* Karta wyników — Tryb 2 */}
            {mode2Result.valid ? (
              <View
                style={[
                  styles.resultCard,
                  {
                    backgroundColor: alertPalette.resultBg,
                    borderColor: alertPalette.resultBorder,
                  },
                ]}
                testID="water-mode2-result"
              >
                <Text style={[styles.resultCaption, { color: alertPalette.accentText }]}>
                  WYMAGANA LICZBA POMP
                </Text>
                <Text style={[styles.resultHeroSmall, { color: colors.text }]}>
                  {formatPumpsSummary(mode2Result.pumpsCount ?? 1)}
                </Text>

                <View style={[styles.resultDivider, { backgroundColor: alertPalette.resultBorder }]} />

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Orientacyjny rozstaw pomp
                  </Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>
                    {mode2Result.avgSpacingM} m ({mode2Result.avgSpacingSections} odc.)
                  </Text>
                </View>

                {mode2Result.hasElevationSlope ? (
                  <Text style={[styles.slopeNote, { color: colors.textSecondary }]}>
                    Rozstaw zakłada równomierne nachylenie terenu — w terenie stromym skróć odcinki pod górę.
                  </Text>
                ) : null}

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Zapotrzebowanie na węże
                  </Text>
                  {renderHoseDemandValue(
                    mode2Result.roundedDistanceM ?? 0,
                    mode2Result.sectionsPerLine ?? 0,
                    mode2Result.totalSections ?? 0,
                    mode2Result.linesCount,
                  )}
                </View>

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Łączne opory i przewyższenie
                  </Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>
                    {formatDecimalPl(mode2Result.totalRequiredPressureBar ?? 0, 2)} bar (opory{' '}
                    {formatDecimalPl(mode2Result.totalFrictionLossBar ?? 0, 2)} + teren{' '}
                    {formatDecimalPl(mode2Result.elevationLossBar ?? 0, 2)})
                  </Text>
                </View>

                <View style={styles.resultRow}>
                  <Text style={[styles.resultLabel, { color: colors.textSecondary }]}>
                    Straty na 100 m
                  </Text>
                  <Text style={[styles.resultValue, { color: colors.text }]}>
                    {formatDecimalPl(mode2Result.lossPer100m ?? 0, 2)} bar/100 m
                  </Text>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.alertBox,
                  {
                    backgroundColor: alertPalette.dangerBg,
                    borderColor: alertPalette.dangerBorder,
                  },
                ]}
                testID="water-mode2-error"
              >
                <Ionicons
                  name="alert-circle"
                  size={20}
                  color={alertPalette.dangerBorder}
                  style={styles.alertIcon}
                />
                <Text style={[styles.alertText, { color: alertPalette.dangerText }]}>
                  {mode2Result.error}
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>

      {/* Stopka informacyjna */}
      <View
        style={[
          styles.footerNote,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="information-circle-outline" size={18} color={colors.textSecondary} />
        <Text style={[styles.footerNoteText, { color: colors.textSecondary }]}>
          Obliczenia dla węży Standard PSP służą do wstępnego planowania. Podczas działań decydują wskazania manometrów (utrzymuj min. 1,5 bar na nasadzie ssawnej kolejnej pompy).
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  accordionCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  modeIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  accordionHeaderText: {
    flex: 1,
  },
  accordionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 20,
  },
  accordionSubtitle: {
    fontSize: 12.5,
    marginTop: 2,
    lineHeight: 17,
  },
  accordionBody: {
    borderTopWidth: 1,
    padding: 12,
    gap: 12,
  },
  resetBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  fieldsWrap: {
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
  fieldMeta: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 0,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  hoseChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  hoseChipText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 44,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 8,
  },
  centerAlignInput: {
    textAlign: 'center',
  },
  inputUnit: {
    fontSize: 13,
    fontWeight: '600',
  },
  presetRow: {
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
  stepperInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepperCenterInput: {
    flex: 1,
  },
  stepperBtn: {
    minWidth: 56,
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  smallStepBtn: {
    minWidth: 42,
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  stepperBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  supplyRow: {
    flexDirection: 'row',
    gap: 8,
  },
  supplyBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 10,
    gap: 3,
  },
  supplyBtnTitle: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  supplyBtnDesc: {
    fontSize: 11,
    lineHeight: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 13,
    borderWidth: 1,
    gap: 10,
  },
  toggleTextWrap: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  toggleSubtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  warningsList: {
    gap: 8,
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
    gap: 10,
  },
  alertIcon: {
    marginTop: 1,
    flexShrink: 0,
  },
  alertText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 14,
    gap: 8,
  },
  resultCaption: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  resultHeroValue: {
    fontSize: 34,
    fontWeight: '900',
    lineHeight: 40,
  },
  resultHeroSmall: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  resultDivider: {
    height: 1,
    opacity: 0.55,
    marginVertical: 2,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  resultLabel: {
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 0,
  },
  resultValue: {
    fontSize: 13.5,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },
  resultSectionsHighlight: {
    fontSize: 16,
    fontWeight: '900',
  },
  slopeNote: {
    fontSize: 11.5,
    fontStyle: 'italic',
    lineHeight: 16,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  footerNoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
