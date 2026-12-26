import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  ACETYLENE_CARDS,
  ACETYLENE_RECON_STEPS,
  ACETYLENE_SUPPLIERS,
  AcetyleneCardSpec,
  AcetyleneLocation,
  AcetyleneThermalState,
  AcetyleneTightness,
  resolveAcetyleneCard,
} from '../../data/acetyleneProcedure';

const DANGER_RED = '#D32F2F';
const COOLING_BLUE = '#1565C0';
const WARN_ORANGE = '#E65100';
const MEDIUM_AMBER = '#EF6C00';
const SAFE_GREEN = '#2E7D32';
const BOTTLE_MAROON = '#6D2E2E';

interface QuickStat {
  label: string;
  value: string;
  sub: string;
  accent: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const QUICK_STATS: QuickStat[] = [
  {
    label: 'Strefa niebezpieczna',
    value: 'min. 200 m',
    sub: 'Karta Z1 (ogień/ciepło)',
    accent: DANGER_RED,
    icon: 'radio-button-on',
  },
  {
    label: 'Chłodzenie wodą',
    value: 'min. 1 h',
    sub: 'docelowo 24 h',
    accent: COOLING_BLUE,
    icon: 'water',
  },
  {
    label: 'Próg termiczny',
    value: '> 65 °C',
    sub: 'rozkład > 300 °C',
    accent: WARN_ORANGE,
    icon: 'thermometer',
  },
  {
    label: 'Wybuchowość',
    value: '2,3 – 82 %',
    sub: 'lżejszy od powietrza',
    accent: '#C62828',
    icon: 'flame',
  },
];

function getSeverityStyles(severity: AcetyleneCardSpec['severity'], isDark: boolean) {
  switch (severity) {
    case 'critical':
      return {
        accent: DANGER_RED,
        badgeBg: DANGER_RED,
        headerBg: isDark ? 'rgba(211, 47, 47, 0.24)' : '#FFEBEE',
        border: isDark ? 'rgba(239, 83, 80, 0.55)' : '#EF9A9A',
        headingText: isDark ? '#FF8A80' : '#B71C1C',
        noteBg: isDark ? 'rgba(211, 47, 47, 0.14)' : '#FFF5F5',
      };
    case 'high':
      return {
        accent: WARN_ORANGE,
        badgeBg: WARN_ORANGE,
        headerBg: isDark ? 'rgba(230, 81, 0, 0.24)' : '#FFF3E0',
        border: isDark ? 'rgba(255, 167, 38, 0.55)' : '#FFCC80',
        headingText: isDark ? '#FFCC80' : '#BF360C',
        noteBg: isDark ? 'rgba(230, 81, 0, 0.14)' : '#FFF8F0',
      };
    case 'medium':
      return {
        accent: MEDIUM_AMBER,
        badgeBg: MEDIUM_AMBER,
        headerBg: isDark ? 'rgba(239, 108, 0, 0.22)' : '#FFF8E1',
        border: isDark ? 'rgba(255, 193, 7, 0.5)' : '#FFE082',
        headingText: isDark ? '#FFE082' : '#E65100',
        noteBg: isDark ? 'rgba(255, 193, 7, 0.12)' : '#FFFDF2',
      };
    case 'low':
      return {
        accent: SAFE_GREEN,
        badgeBg: SAFE_GREEN,
        headerBg: isDark ? 'rgba(46, 125, 50, 0.24)' : '#E8F5E9',
        border: isDark ? 'rgba(129, 199, 132, 0.5)' : '#A5D6A7',
        headingText: isDark ? '#A5D6A7' : '#1B5E20',
        noteBg: isDark ? 'rgba(46, 125, 50, 0.14)' : '#F1F8E9',
      };
  }
}

export function AcetyleneGuideScreen() {
  const { colors, theme } = useTheme();
  const router = useRouter();
  const isDark = theme === 'dark';

  // Domyślnie najbezpieczniejszy przypadek (Karta Z1 — pkt 1.6 procedury KG PSP)
  const [location, setLocation] = useState<AcetyleneLocation>('inside');
  const [thermalState, setThermalState] = useState<AcetyleneThermalState>('exposed');
  const [tightness, setTightness] = useState<AcetyleneTightness>('tight');
  const [reconExpanded, setReconExpanded] = useState(false);
  const [suppliersExpanded, setSuppliersExpanded] = useState(false);

  const activeCardId = useMemo(
    () => resolveAcetyleneCard(location, thermalState, tightness),
    [location, thermalState, tightness],
  );
  const activeCard = ACETYLENE_CARDS[activeCardId];
  const cardTheme = useMemo(
    () => getSeverityStyles(activeCard.severity, isDark),
    [activeCard.severity, isDark],
  );

  const zoneRadius = activeCard.recommendedRadiusMeters ?? 200;
  const zoneButtonSubtitle = activeCard.recommendedRadiusMeters
    ? `Otwórz mapę z promieniem ${zoneRadius} m (Karta ${activeCard.id})`
    : `Otwórz mapę (domyślny promień ${zoneRadius} m)`;

  const handleOpenHazardZone = () => {
    router.push({
      pathname: '/strefa-zagrozenia',
      params: {
        mode: 'hazardZone',
        radius: String(zoneRadius),
        t: String(Date.now()),
      },
    } as any);
  };

  const handleCallPhone = (phone: string) => {
    const cleaned = phone.replace(/[^+\d]/g, '');
    if (!cleaned) return;
    Linking.openURL(`tel:${cleaned}`).catch(() => {
      // Ignoruj brak obsługiwanej aplikacji telefonu (np. symulator)
    });
  };

  const palette = {
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerHeading: isDark ? '#FF8A80' : '#B71C1C',
    coolingBg: isDark ? 'rgba(21, 101, 192, 0.2)' : '#E3F2FD',
    coolingBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    coolingHeading: isDark ? '#64B5F6' : '#0D47A1',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnText: isDark ? '#FFE082' : '#7A4F01',
    infoBg: colors.surface,
    infoBorder: colors.border,
  };

  return (
    <View style={styles.container}>
      {/* Szybki przegląd dla KDR — 4 kluczowe liczby */}
      <View style={styles.statsGrid}>
        {QUICK_STATS.map((stat) => (
          <View
            key={stat.label}
            style={[
              styles.statTile,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderTopColor: stat.accent,
              },
            ]}
          >
            <View style={styles.statTopRow}>
              <Ionicons name={stat.icon} size={16} color={stat.accent} />
              <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {stat.label}
              </Text>
            </View>
            <Text style={[styles.statValue, { color: stat.accent }]}>{stat.value}</Text>
            <Text style={[styles.statSub, { color: colors.textSecondary }]}>{stat.sub}</Text>
          </View>
        ))}
      </View>

      {/* PRIORYTET 1: Natychmiastowe decyzje dowódcy (KDR) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.dangerBorder }]}>
          <Ionicons name="warning" size={20} color={palette.dangerHeading} />
          <Text style={[styles.sectionTitle, { color: palette.dangerHeading }]}>
            PRIORYTET — DECYZJE KDR NA MIEJSCU
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Strefa niebezpieczna min. 200 m"
            rest=" przy ogrzanej butli (Karta Z1) — ewakuuj ludzi. Strefę można zmniejszyć przy osłonach naturalnych/sztucznych lub solidnych ścianach obiektu; przy wiązce butli lub transporcie rozważ jej zwiększenie."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Stanowiska bezobsługowe z wykorzystaniem osłon"
            rest=" (działka lub doraźnie ustabilizowane prądownice; nigdy nie stawaj na osi zaworu ani dna butli). Gdy brak osłon i możliwości chłodzenia bezobsługowego oraz brak zagrożenia życia — rozważ pozostawienie butli bez chłodzenia."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Zakaz zbliżania się i przemieszczania ogrzanej butli"
            rest=" przed potwierdzeniem testem zwilżania, że jest całkowicie zimna — wstrząs może wywołać natychmiastowy rozkład."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie gaś płonącego wypływu z zaworu"
            rest=" (Karta Z1 — nie podchodź i nie zakręcaj zaworu; chłódź do opróżnienia). Wyjątek: płomień grzeje własny płaszcz, inne butle lub materiały niebezpieczne. Próbę zakręcenia zaworu podejmuj wyłącznie przy nieogrzanej butli (Karty Z2/Z3) po pomiarach LEL."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Kontroluj stężenie miernikiem LEL pod stropem"
            rest=" — acetylen jest lżejszy od powietrza (0,908) i gromadzi się w górnych partiach pomieszczeń."
          />
        </View>
      </View>

      {/* PRIORYTET 2: Algorytm chłodzenia i kontroli temperatury */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.coolingBg, borderColor: palette.coolingBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.coolingBorder }]}>
          <Ionicons name="water" size={20} color={palette.coolingHeading} />
          <Text style={[styles.sectionTitle, { color: palette.coolingHeading }]}>
            CHŁODZENIE I KONTROLA TEMPERATURY
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <StepItem
            step="1"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Chłódź butlę przez minimum 1 godzinę"
            rest=" rozproszonym prądem wody (min. 3 h, jeśli woda dociera do mniej niż 50% powierzchni) ze stanowiska bezobsługowego z wykorzystaniem osłon."
          />
          <StepItem
            step="2"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Wykonaj test zwilżania i pomiar termowizyjny"
            rest=" po zakończeniu chłodzenia (przerwij podawanie wody i obserwuj z bezpiecznej odległości):"
          />
          <View style={styles.subStepsWrap}>
            <Text style={[styles.subStepText, { color: colors.text }]}>
              <Text style={[styles.boldText, { color: palette.dangerHeading }]}>
                • Paruje / szybko wysycha (&lt;10 min) / miejsca ciepłe:
              </Text>{' '}
              wznów chłodzenie na kolejną 1 godzinę i powtórz test.
            </Text>
            <Text style={[styles.subStepText, { color: colors.text }]}>
              <Text style={[styles.boldText, { color: isDark ? '#81C784' : '#2E7D32' }]}>
                • Butla zimna i mokra (nie paruje):
              </Text>{' '}
              sprawdź szczelność i zabezpiecz na 24 h.
            </Text>
          </View>
          <StepItem
            step="3"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Butla zimna i szczelna (po zagrożeniu termicznym):"
            rest=" dopuszcza się przeniesienie (najkrótszą drogą) do zbiornika z wodą w celu kontynuacji 24-godzinnego chłodzenia."
          />
          <StepItem
            step="4"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Butla nieszczelna:"
            rest=" kontynuuj 24-godzinne chłodzenie prądami wody i monitoruj stężenie gazu w otoczeniu."
          />
        </View>
      </View>

      {/* INFORMACJE UZUPEŁNIAJĄCE (mniej pilne — poniżej) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.infoBg, borderColor: palette.infoBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.infoBorder }]}>
          <Ionicons name="information-circle" size={20} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            ROZPOZNANIE I CHARAKTERYSTYKA (INFO DODATKOWE)
          </Text>
        </View>
        <View style={styles.sectionBody}>
          {/* Oznakowanie butli */}
          <View
            style={[
              styles.bottleRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={[styles.bottleColorSwatch, { backgroundColor: BOTTLE_MAROON }]}>
              <Text style={styles.bottleColorLabel}>RAL 3009</Text>
            </View>
            <View style={styles.bottleInfo}>
              <Text style={[styles.bottleTitle, { color: colors.text }]}>
                Kolor butli: KASZTANOWY
              </Text>
              <Text style={[styles.bottleSub, { color: colors.textSecondary }]}>
                Norma PN-EN 1089-3 (ramię/czasza kasztanowa). Starsze polskie butle mogą być żółte z
                napisem „ACETYLEN”.
              </Text>
            </View>
          </View>

          {/* Oznaczenia ADR i parametry wg KG PSP SZP nr 1 (wyd. 2) */}
          <View
            style={[
              styles.specTable,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <SpecRow
              label="Kod ADR / Procedura"
              value="UN 1001 lub 3374 · Nr zagr. 239 · Proc. 116"
              colors={colors}
            />
            <SpecRow label="Gęstość względem pow." value="0,908 (lżejszy od powietrza)" colors={colors} />
            <SpecRow
              label="Granice wybuchowości"
              value="2,3% – 82,0% obj. (w tlenie do 93%)"
              colors={colors}
            />
            <SpecRow
              label="Temp. samozapłonu / rozkładu"
              value="305 °C / > 300 °C (> 65 °C brak przestrzeni parowej)"
              colors={colors}
            />
            <SpecRow
              label="Wypełnienie butli (40 / 50 dm³)"
              value="Masa porowata + aceton / DMF (8 / 10 kg gazu)"
              colors={colors}
              isLast
            />
          </View>

          <BulletItem
            color={colors.textSecondary}
            textColor={colors.text}
            bold="Dlaczego butla może ulec rozerwaniu po ugaszeniu pożaru?"
            rest=" Powyżej 65 °C w butli zanika przestrzeń parowa (ryzyko rozerwania hydraulicznego), a powyżej 300 °C w masie porowatej może zajść egzotermiczny rozkład acetylenu bez dostępu tlenu."
          />
          <BulletItem
            color={colors.textSecondary}
            textColor={colors.text}
            bold="Ochrona ratowników (ŚOI):"
            rest=" pełne ubranie specjalne, aparaty ODO oraz ochrona oczu przed błyskiem (przyłbice lub okulary metalizowane) w strefie do 30 m."
          />

          <View
            style={[
              styles.warnNoteBox,
              { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
            ]}
          >
            <Ionicons name="alert-circle-outline" size={18} color={palette.warnText} />
            <Text style={[styles.warnNoteText, { color: palette.warnText }]}>
              <Text style={styles.boldText}>UWAGA SPRZĘTOWA: </Text>
              Nie stosować narzędzi ani armatury z miedzi (stopy &gt;70% Cu) ani srebra — w
              kontakcie z acetylenem tworzą wrażliwe acetylenki. Używaj narzędzi nieiskrzących i
              urządzeń przeciwwybuchowych (min. EEx IIC T2).
            </Text>
          </View>
        </View>
      </View>

      {/* ================================================================== */}
      {/* PROCEDURA KG PSP (SZP nr 1, wyd. 2) — INTERAKTYWNY WYBÓR SCENARIUSZA */}
      {/* ================================================================== */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="git-branch" size={20} color={DANGER_RED} />
          <View style={styles.procedureHeaderTextWrap}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              PROCEDURA KG PSP — DOBÓR KARTY Z1–Z4
            </Text>
            <Text style={[styles.procedureSubTitle, { color: colors.textSecondary }]}>
              Standardowe zasady postępowania (SZP nr 1, wyd. 2)
            </Text>
          </View>
        </View>

        <View style={styles.sectionBody}>
          {/* 1. Rozwijane rozpoznanie (pkt 1.1–1.7) */}
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setReconExpanded((prev) => !prev)}
              style={styles.accordionHeader}
            >
              <Ionicons name="search" size={18} color={COOLING_BLUE} />
              <Text style={[styles.accordionTitle, { color: colors.text }]}>
                1. Przeprowadź rozpoznanie (pkt 1.1–1.7)
              </Text>
              <Ionicons
                name={reconExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {reconExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                {ACETYLENE_RECON_STEPS.map((step) => (
                  <View key={step.code} style={styles.procedureStepRow}>
                    <Text style={[styles.procedureStepCode, { color: COOLING_BLUE }]}>
                      {step.code}
                    </Text>
                    <Text style={[styles.procedureStepText, { color: colors.text }]}>
                      {step.text}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Interaktywny wybór 3 parametrów (8 scenariuszy) */}
          <Text style={[styles.selectorIntro, { color: colors.textSecondary }]}>
            Wybierz warunki rozpoznane na miejscu zdarzenia, aby otworzyć właściwą kartę działań:
          </Text>

          {/* Pytanie 1: Lokalizacja */}
          <ScenarioToggleGroup<AcetyleneLocation>
            stepLabel="1. Lokalizacja butli"
            value={location}
            onChange={setLocation}
            accent={DANGER_RED}
            colors={colors}
            isDark={isDark}
            options={[
              { value: 'inside', label: 'Wewnątrz obiektu', icon: 'business-outline' },
              { value: 'outside', label: 'Na zewnątrz', icon: 'sunny-outline' },
            ]}
          />

          {/* Pytanie 2: Oddziaływanie ognia / ciepła / uderzeń */}
          <ScenarioToggleGroup<AcetyleneThermalState>
            stepLabel="2. Działanie ognia/ciepła lub wielokrotne uderzenia"
            hint="Brak pewności co do stanu butli → wybierz Tak (Karta Z1)"
            value={thermalState}
            onChange={setThermalState}
            accent={DANGER_RED}
            colors={colors}
            isDark={isDark}
            options={[
              { value: 'exposed', label: 'Tak (poddane)', icon: 'flame-outline' },
              { value: 'not_exposed', label: 'Nie (niepoddane)', icon: 'shield-checkmark-outline' },
            ]}
          />

          {/* Pytanie 3: Szczelność */}
          <ScenarioToggleGroup<AcetyleneTightness>
            stepLabel="3. Szczelność butli"
            value={tightness}
            onChange={setTightness}
            accent={DANGER_RED}
            colors={colors}
            isDark={isDark}
            options={[
              { value: 'tight', label: 'Szczelna', icon: 'lock-closed-outline' },
              { value: 'leaking', label: 'Nieszczelna', icon: 'alert-circle-outline' },
            ]}
          />

          {/* WYNIKOWA KARTA Z1 / Z2 / Z3 / Z4 */}
          <View
            style={[
              styles.resultCard,
              {
                backgroundColor: colors.card,
                borderColor: cardTheme.border,
              },
            ]}
            testID={`acetylene-card-${activeCard.id}`}
          >
            {/* Nagłówek wynikowej karty */}
            <View
              style={[
                styles.resultCardHeader,
                {
                  backgroundColor: cardTheme.headerBg,
                  borderBottomColor: cardTheme.border,
                },
              ]}
            >
              <View style={styles.resultTopRow}>
                <View style={[styles.cardIdBadge, { backgroundColor: cardTheme.badgeBg }]}>
                  <Text style={styles.cardIdBadgeText}>KARTA {activeCard.id}</Text>
                </View>
                <View
                  style={[
                    styles.radiusBadge,
                    {
                      backgroundColor: isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.85)',
                      borderColor: cardTheme.border,
                    },
                  ]}
                >
                  <Ionicons name="radio-button-on" size={13} color={cardTheme.headingText} />
                  <Text style={[styles.radiusBadgeText, { color: cardTheme.headingText }]}>
                    {activeCard.recommendedRadiusMeters
                      ? `Strefa min. ${activeCard.recommendedRadiusMeters} m`
                      : 'Bez strefy (butla zimna i szczelna)'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.resultSubtitle, { color: cardTheme.headingText }]}>
                {activeCard.subtitle}
              </Text>
            </View>

            {/* Sekcje i kroki aktywnej karty */}
            <View style={styles.resultBody}>
              {activeCard.sections.map((section) => (
                <View key={section.title} style={styles.procedureSectionBlock}>
                  <Text style={[styles.procedureSectionHeading, { color: cardTheme.headingText }]}>
                    {section.title}
                  </Text>
                  <View style={styles.procedureStepsList}>
                    {section.steps.map((step) => (
                      <View key={step.code} style={styles.procedureStepWrap}>
                        <View style={styles.procedureStepRow}>
                          <Text style={[styles.procedureStepCode, { color: cardTheme.accent }]}>
                            {step.code}
                          </Text>
                          <Text style={[styles.procedureStepText, { color: colors.text }]}>
                            {step.text}
                          </Text>
                        </View>
                        {step.notes && step.notes.length > 0 && (
                          <View style={styles.stepNotesWrap}>
                            {step.notes.map((note, idx) => (
                              <View
                                key={`${step.code}-note-${idx}`}
                                style={[
                                  styles.stepNoteBox,
                                  {
                                    backgroundColor: cardTheme.noteBg,
                                    borderLeftColor: cardTheme.accent,
                                  },
                                ]}
                              >
                                <Text style={[styles.stepNoteText, { color: colors.text }]}>
                                  {note}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                </View>
              ))}

              {/* Przekazanie miejsca zdarzenia dla aktywnej karty */}
              <View
                style={[
                  styles.handoverBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.handoverHeader}>
                  <Ionicons name="document-text-outline" size={18} color={cardTheme.headingText} />
                  <Text style={[styles.handoverHeading, { color: colors.text }]}>
                    Przekazanie miejsca zdarzenia (Karta {activeCard.id})
                  </Text>
                </View>
                {activeCard.handover.map((item) => (
                  <View key={item.title} style={styles.handoverItem}>
                    <Text style={[styles.handoverItemTitle, { color: colors.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.handoverItemDetails, { color: colors.textSecondary }]}>
                      {item.details}
                    </Text>
                    {item.warning && (
                      <Text style={[styles.handoverWarning, { color: palette.warnText }]}>
                        Uwaga: {item.warning}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Rozwijane telefony alarmowe producentów butli */}
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setSuppliersExpanded((prev) => !prev)}
              style={styles.accordionHeader}
            >
              <Ionicons name="call-outline" size={18} color={DANGER_RED} />
              <Text style={[styles.accordionTitle, { color: colors.text }]}>
                Telefony alarmowe producentów butli (KG PSP)
              </Text>
              <Ionicons
                name={suppliersExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {suppliersExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                {ACETYLENE_SUPPLIERS.map((supplier, idx) => (
                  <View
                    key={supplier.name}
                    style={[
                      styles.supplierRow,
                      idx < ACETYLENE_SUPPLIERS.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                        paddingBottom: 10,
                      },
                    ]}
                  >
                    <Text style={[styles.supplierName, { color: colors.text }]}>
                      {supplier.name}
                    </Text>
                    <Text style={[styles.supplierAddress, { color: colors.textSecondary }]}>
                      {supplier.address}
                    </Text>
                    <View style={styles.phoneChipsRow}>
                      {supplier.emergencyPhone && (
                        <TouchableOpacity
                          activeOpacity={0.75}
                          onPress={() => handleCallPhone(supplier.emergencyPhone!)}
                          style={[
                            styles.phoneChip,
                            {
                              backgroundColor: palette.dangerBg,
                              borderColor: palette.dangerBorder,
                            },
                          ]}
                        >
                          <Ionicons name="call" size={13} color={palette.dangerHeading} />
                          <Text style={[styles.phoneChipText, { color: palette.dangerHeading }]}>
                            Alarm: {supplier.emergencyPhone}
                            {supplier.emergencyNote ? ` (${supplier.emergencyNote})` : ''}
                          </Text>
                        </TouchableOpacity>
                      )}
                      {supplier.phones.map((phone) => (
                        <TouchableOpacity
                          key={`${supplier.name}-${phone}`}
                          activeOpacity={0.75}
                          onPress={() => handleCallPhone(phone)}
                          style={[
                            styles.phoneChip,
                            {
                              backgroundColor: colors.surface,
                              borderColor: colors.border,
                            },
                          ]}
                        >
                          <Ionicons name="call-outline" size={13} color={colors.textSecondary} />
                          <Text style={[styles.phoneChipText, { color: colors.text }]}>{phone}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>

      {/* Przycisk na samym dole: Wyznacz strefę zagrożenia */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleOpenHazardZone}
        style={[styles.zoneButton, { backgroundColor: DANGER_RED }]}
        testID="acetylene-hazard-zone-btn"
      >
        <View style={styles.zoneButtonIconWrap}>
          <Ionicons name="map" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.zoneButtonTextWrap}>
          <Text style={styles.zoneButtonTitle}>Wyznacz strefę zagrożenia</Text>
          <Text style={styles.zoneButtonSub}>{zoneButtonSubtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

interface ScenarioOption<T extends string> {
  value: T;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

function ScenarioToggleGroup<T extends string>({
  stepLabel,
  hint,
  value,
  onChange,
  options,
  accent,
  colors,
  isDark,
}: {
  stepLabel: string;
  hint?: string;
  value: T;
  onChange: (next: T) => void;
  options: [ScenarioOption<T>, ScenarioOption<T>];
  accent: string;
  colors: { card: string; border: string; text: string; textSecondary: string };
  isDark: boolean;
}) {
  return (
    <View style={styles.toggleGroup}>
      <Text style={[styles.toggleLabel, { color: colors.text }]}>{stepLabel}</Text>
      {hint && <Text style={[styles.toggleHint, { color: colors.textSecondary }]}>{hint}</Text>}
      <View style={styles.toggleRow}>
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              activeOpacity={0.8}
              onPress={() => onChange(opt.value)}
              style={[
                styles.toggleButton,
                {
                  backgroundColor: selected
                    ? accent
                    : isDark
                      ? 'rgba(255,255,255,0.05)'
                      : colors.card,
                  borderColor: selected ? accent : colors.border,
                },
              ]}
            >
              <Ionicons
                name={opt.icon}
                size={16}
                color={selected ? '#FFFFFF' : colors.textSecondary}
              />
              <Text
                style={[
                  styles.toggleButtonText,
                  { color: selected ? '#FFFFFF' : colors.text },
                ]}
                numberOfLines={2}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function BulletItem({
  color,
  textColor,
  bold,
  rest,
}: {
  color: string;
  textColor: string;
  bold: string;
  rest: string;
}) {
  return (
    <View style={styles.bulletRow}>
      <Text style={[styles.bulletDot, { color }]}>•</Text>
      <Text style={[styles.bodyText, { color: textColor }]}>
        <Text style={styles.boldText}>{bold}</Text>
        {rest}
      </Text>
    </View>
  );
}

function StepItem({
  step,
  accent,
  textColor,
  bold,
  rest,
}: {
  step: string;
  accent: string;
  textColor: string;
  bold: string;
  rest: string;
}) {
  return (
    <View style={styles.stepRow}>
      <View style={[styles.stepBadge, { backgroundColor: accent }]}>
        <Text style={styles.stepBadgeText}>{step}</Text>
      </View>
      <Text style={[styles.bodyText, { color: textColor }]}>
        <Text style={styles.boldText}>{bold}</Text>
        {rest}
      </Text>
    </View>
  );
}

function SpecRow({
  label,
  value,
  colors,
  isLast = false,
}: {
  label: string;
  value: string;
  colors: { text: string; textSecondary: string; border: string };
  isLast?: boolean;
}) {
  return (
    <View
      style={[
        styles.specRow,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.specLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.specValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statTile: {
    width: '48.5%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderTopWidth: 3,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 3,
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  statSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  sectionCard: {
    borderRadius: 14,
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
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  procedureHeaderTextWrap: {
    flex: 1,
    gap: 2,
  },
  procedureSubTitle: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  sectionBody: {
    padding: 14,
    gap: 10,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '900',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  stepBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  subStepsWrap: {
    paddingLeft: 31,
    gap: 6,
    marginTop: -2,
  },
  subStepText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  bodyText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  boldText: {
    fontWeight: '800',
  },
  bottleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  bottleColorSwatch: {
    width: 68,
    height: 52,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.2)',
  },
  bottleColorLabel: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  bottleInfo: {
    flex: 1,
    gap: 2,
  },
  bottleTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  bottleSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  specTable: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  specRow: {
    paddingVertical: 9,
    gap: 2,
  },
  specLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  specValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  warnNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  warnNoteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  accordionCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  accordionTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  accordionBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 9,
  },
  selectorIntro: {
    fontSize: 13,
    lineHeight: 18,
  },
  toggleGroup: {
    gap: 6,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  toggleHint: {
    fontSize: 11.5,
    fontStyle: 'italic',
    marginTop: -3,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  toggleButtonText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginTop: 4,
  },
  resultCardHeader: {
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  resultTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardIdBadge: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  cardIdBadgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  radiusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  radiusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  resultSubtitle: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  resultBody: {
    padding: 13,
    gap: 14,
  },
  procedureSectionBlock: {
    gap: 8,
  },
  procedureSectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
  },
  procedureStepsList: {
    gap: 8,
  },
  procedureStepWrap: {
    gap: 6,
  },
  procedureStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  procedureStepCode: {
    fontSize: 13.5,
    fontWeight: '900',
    minWidth: 28,
    lineHeight: 20,
  },
  procedureStepText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  stepNotesWrap: {
    paddingLeft: 35,
    gap: 6,
  },
  stepNoteBox: {
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  stepNoteText: {
    fontSize: 13,
    lineHeight: 18.5,
    fontWeight: '600',
  },
  handoverBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  handoverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  handoverHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  handoverItem: {
    gap: 3,
  },
  handoverItemTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  handoverItemDetails: {
    fontSize: 12.8,
    lineHeight: 18.5,
  },
  handoverWarning: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  supplierRow: {
    gap: 4,
  },
  supplierName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  supplierAddress: {
    fontSize: 12,
    lineHeight: 17,
  },
  phoneChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  phoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  phoneChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  zoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  zoneButtonIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneButtonTextWrap: {
    flex: 1,
    gap: 2,
  },
  zoneButtonTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  zoneButtonSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
