import React, { useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  LNG_CARDS,
  LNG_DISTRIBUTORS,
  LNG_RECON_STEPS,
  LNG_SCENARIOS_BY_FIRE,
  LngCardSpec,
  LngFirePresence,
  LngScenarioType,
  resolveLngCard,
} from '../../data/lngProcedure';

const DANGER_RED = '#D32F2F';
const COOLING_BLUE = '#1565C0';
const WARN_ORANGE = '#E65100';
const MEDIUM_AMBER = '#EF6C00';
const CRYO_CYAN = '#0277BD';

interface QuickStat {
  label: string;
  value: string;
  sub: string;
  accent: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const QUICK_STATS: QuickStat[] = [
  {
    label: 'Gęstość (gaz)',
    value: '0,55 (lżejszy)',
    sub: 'pod strop! (LNG < -112°C cięższy)',
    accent: COOLING_BLUE,
    icon: 'arrow-up-circle',
  },
  {
    label: 'Wybuchowość',
    value: '4,3 – 16,5 %',
    sub: 'DGW ~5% · alarm ≤50% DGW',
    accent: DANGER_RED,
    icon: 'flame',
  },
  {
    label: 'Ekspansja LNG',
    value: '1 : 600',
    sub: '1 m³ cieczy = 600 m³ gazu',
    accent: WARN_ORANGE,
    icon: 'expand',
  },
  {
    label: 'Temp. LNG',
    value: '-161,5 °C',
    sub: 'ciecz kriogeniczna (2 bar)',
    accent: CRYO_CYAN,
    icon: 'snow',
  },
];

function getSeverityStyles(severity: LngCardSpec['severity'], isDark: boolean) {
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
  }
}

export function MethaneGuideScreen() {
  const { colors, theme } = useTheme();
  const router = useRouter();
  const isDark = theme === 'dark';

  const [firePresence, setFirePresence] = useState<LngFirePresence>('fire');
  const [scenario, setScenario] = useState<LngScenarioType>('external_fire');
  const [reconExpanded, setReconExpanded] = useState(false);
  const [contactsExpanded, setContactsExpanded] = useState(false);

  const handleSelectFirePresence = (next: LngFirePresence) => {
    setFirePresence(next);
    const available = LNG_SCENARIOS_BY_FIRE[next];
    if (!available.some((item) => item.scenario === scenario)) {
      setScenario(available[0].scenario);
    }
  };

  const activeCardId = useMemo(() => resolveLngCard(scenario), [scenario]);
  const activeCard = LNG_CARDS[activeCardId];
  const cardTheme = useMemo(
    () => getSeverityStyles(activeCard.severity, isDark),
    [activeCard.severity, isDark],
  );

  const zoneRadius = activeCard.responderZoneMeters;
  const zoneButtonSubtitle =
    activeCard.id === 'Z1'
      ? `Otwórz mapę: strefa służb ${zoneRadius} m (ewakuacja 1,5 km — Karta Z1)`
      : `Otwórz mapę z promieniem ${zoneRadius} m (Karta ${activeCard.id})`;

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
      // Ignoruj brak obsługiwanej aplikacji telefonu
    });
  };

  const palette = {
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerHeading: isDark ? '#FF8A80' : '#B71C1C',
    cryoBg: isDark ? 'rgba(2, 119, 189, 0.2)' : '#E1F5FE',
    cryoBorder: isDark ? 'rgba(79, 195, 247, 0.45)' : '#81D4FA',
    cryoHeading: isDark ? '#4FC3F7' : '#01579B',
    greenBg: isDark ? 'rgba(46, 125, 50, 0.22)' : '#E8F5E9',
    greenBorder: isDark ? 'rgba(129, 199, 132, 0.5)' : '#A5D6A7',
    greenHeading: isDark ? '#A5D6A7' : '#1B5E20',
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

      {/* PRIORYTET 1: Natychmiastowe decyzje KDR (Metan / Gaz ziemny / CNG) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.dangerBorder }]}>
          <Ionicons name="warning" size={20} color={palette.dangerHeading} />
          <Text style={[styles.sectionTitle, { color: palette.dangerHeading }]}>
            PRIORYTET — DECYZJE KDR (METAN / GAZ ZIEMNY / CNG)
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Pomiary detektorem pod stropem i w górnych partiach"
            rest=" — metan w temp. otoczenia jest lżejszy od powietrza (0,55) i zbiera się pod sufitem, na klatkach schodowych oraz strychach. WYJĄTEK LNG: zimne pary (< -112 °C) są cięższe od powietrza (1,5) i ścielą się przy ziemi!"
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Wyeliminuj źródła zapłonu — nie przełączaj światła!"
            rest=" Iskra na włączniku może wywołać wybuch. Zasilanie elektryczne odcinaj wyłącznie spoza strefy (złącze zewnętrzne). W strefie używaj sprzętu w wykonaniu Ex."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Odetnij dopływ gazu i wezwij Pogotowie Gazowe (992)"
            rest=" — zamknij kurek główny (zewnętrzna skrzynka / przyłącze). Ewakuuj zagrożone pomieszczenia i wyznacz strefę (sieć/budynek: min. 50 m; wyciek z cysterny LNG: 150 m; pożar cysterny LNG: 300 m / ewakuacja 1,5 km)."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie gaś płonącego wypływu z gazociągu / instalacji,"
            rest=" jeśli nie ma możliwości natychmiastowego odcięcia gazu — zgaszenie grozi nagromadzeniem gazu i wybuchem wtórnym. Osłaniaj zagrożone obiekty prądami rozproszonymi."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Ryzyko uduszenia (wypiera tlen) i próg 50% DGW:"
            rest=" metan jest nietoksyczny, ale w dużych stężeniach obniża O₂ → stosuj ODO i tlenomierz. Bezpieczny poziom podczas działań to max 50% DGW (~2,5% obj.); w przestrzeniach zamkniętych istnieje wysokie ryzyko wybuchu."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Wentylacja po odcięciu gazu:"
            rest=" przewietrz pomieszczenia (okna/drzwi, wentylatory w wykonaniu Ex) i kontroluj detektorem stężenie aż do 0% DGW — także w sąsiednich lokalach i na wyższych piętrach."
          />
        </View>
      </View>

      {/* INFO DODATKOWE: Właściwości metanu / CNG vs LNG + zagrożenia kriogeniczne */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.infoBg, borderColor: palette.infoBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.infoBorder }]}>
          <Ionicons name="information-circle" size={20} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            CHARAKTERYSTYKA: METAN / CNG / LNG (INFO DODATKOWE)
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <View
            style={[
              styles.specTable,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <SpecRow
              label="Kody ADR / Procedura"
              value="UN 1971 (CNG/Metan, Nr 23) · UN 1972 (LNG, Nr 223) · Proc. 115"
              colors={colors}
            />
            <SpecRow
              label="Gęstość względna par"
              value="0,55 w 21 °C (lżejszy) · 1,0 w -112 °C · 1,5 w -162 °C (cięższy!)"
              colors={colors}
            />
            <SpecRow
              label="Granice wybuchowości"
              value="4,3 – 16,2% obj. (LNG wg SZP 7) · detektor: DGW 5%, GGW 15%"
              colors={colors}
            />
            <SpecRow
              label="Temp. wrzenia / samozapłonu"
              value="-161,5 °C (p = 1 bar) · zapłon -58 °C · samozapłon 540–580 °C"
              colors={colors}
            />
            <SpecRow
              label="Zapach i wykrywanie"
              value="Metan i LNG są BEZWONNE (gaz sieciowy i CNG nawaniane, np. THT)"
              colors={colors}
              isLast
            />
          </View>

          <View
            style={[
              styles.cryoBox,
              { backgroundColor: palette.cryoBg, borderColor: palette.cryoBorder },
            ]}
          >
            <View style={styles.cryoHeader}>
              <Ionicons name="snow" size={18} color={palette.cryoHeading} />
              <Text style={[styles.cryoTitle, { color: palette.cryoHeading }]}>
                ZAGROŻENIA SZCZEGÓLNE LNG (CIECZ KRIOGENICZNA -162 °C)
              </Text>
            </View>
            <BulletItem
              color={palette.cryoHeading}
              textColor={colors.text}
              bold="RPT (Rapid Phase Transition): "
              rest="gwałtowne przejście fazowe (eksplozja fizyczna) przy kontakcie ciekłego LNG z wodą — ZAKAZ podawania wody i piany ciężkiej na rozlewisko LNG!"
            />
            <BulletItem
              color={palette.cryoHeading}
              textColor={colors.text}
              bold="Widoczna biała chmura ≠ granica strefy: "
              rest="mgła to głównie skroplona para wodna; palna mieszanina rozciąga się znacznie dalej niż widoczna chmura."
            />
            <BulletItem
              color={palette.cryoHeading}
              textColor={colors.text}
              bold="Odmrożenia i ŚOI: "
              rest="kontakt z cieczą lub wychłodzoną armaturą powoduje nieodwracalne wymrożenie tkanek → ubranie specjalne + ODO + kaptur + rękawice kriogeniczne."
            />
            <BulletItem
              color={palette.cryoHeading}
              textColor={colors.text}
              bold="Rollover: "
              rest="zjawisko starzenia się i nagłego przemieszania warstw LNG w zbiorniku, powodujące gwałtowny wzrost ciśnienia."
            />
          </View>
        </View>
      </View>

      {/* =================================================================== */}
      {/* PROCEDURA KG PSP (SZP nr 7, grudzień 2025) — CYSTERNA LNG (Z1–Z5)   */}
      {/* =================================================================== */}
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
              PROCEDURA KG PSP — LNG (KARTY Z1–Z5)
            </Text>
            <Text style={[styles.procedureSubTitle, { color: colors.textSecondary }]}>
              Cysterna przewożąca skroplony gaz ziemny (SZP nr 7, grudzień 2025)
            </Text>
          </View>
        </View>

        <View style={styles.sectionBody}>
          {/* 1. Rozwijane rozpoznanie (pkt 1.1–1.11) */}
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
                1. Przeprowadź rozpoznanie (pkt 1.1–1.11)
              </Text>
              <Ionicons
                name={reconExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {reconExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                {LNG_RECON_STEPS.map((step) => (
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

          {/* Interaktywny wybór sytuacji → Karta Z1–Z5 */}
          <Text style={[styles.selectorIntro, { color: colors.textSecondary }]}>
            Wybierz sytuację rozpoznaną przy cysternie / zbiorniku LNG, aby wyświetlić właściwą
            kartę działań (Z1–Z5):
          </Text>

          {/* Krok 1: Czy występuje pożar? */}
          <View style={styles.toggleGroup}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>
              1. Czy występuje pożar?
            </Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleSelectFirePresence('fire')}
                style={[
                  styles.toggleButton,
                  {
                    backgroundColor:
                      firePresence === 'fire'
                        ? DANGER_RED
                        : isDark
                          ? 'rgba(255,255,255,0.05)'
                          : colors.card,
                    borderColor: firePresence === 'fire' ? DANGER_RED : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="flame-outline"
                  size={16}
                  color={firePresence === 'fire' ? '#FFFFFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.toggleButtonText,
                    { color: firePresence === 'fire' ? '#FFFFFF' : colors.text },
                  ]}
                >
                  Pożar (Z1–Z3)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleSelectFirePresence('no_fire')}
                style={[
                  styles.toggleButton,
                  {
                    backgroundColor:
                      firePresence === 'no_fire'
                        ? WARN_ORANGE
                        : isDark
                          ? 'rgba(255,255,255,0.05)'
                          : colors.card,
                    borderColor: firePresence === 'no_fire' ? WARN_ORANGE : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="cloud-outline"
                  size={16}
                  color={firePresence === 'no_fire' ? '#FFFFFF' : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.toggleButtonText,
                    { color: firePresence === 'no_fire' ? '#FFFFFF' : colors.text },
                  ]}
                >
                  Bez pożaru (Z4–Z5)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Krok 2: Rodzaj sytuacji */}
          <View style={styles.toggleGroup}>
            <Text style={[styles.toggleLabel, { color: colors.text }]}>
              2. Rodzaj zdarzenia
            </Text>
            <View style={styles.scenarioList}>
              {LNG_SCENARIOS_BY_FIRE[firePresence].map((item) => {
                const selected = scenario === item.scenario;
                const activeBg = firePresence === 'fire' ? DANGER_RED : WARN_ORANGE;
                return (
                  <TouchableOpacity
                    key={item.scenario}
                    activeOpacity={0.8}
                    onPress={() => setScenario(item.scenario)}
                    style={[
                      styles.scenarioOptionBtn,
                      {
                        backgroundColor: selected
                          ? activeBg
                          : isDark
                            ? 'rgba(255,255,255,0.05)'
                            : colors.card,
                        borderColor: selected ? activeBg : colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.scenarioChipBadge,
                        {
                          backgroundColor: selected
                            ? 'rgba(255,255,255,0.22)'
                            : isDark
                              ? 'rgba(255,255,255,0.1)'
                              : 'rgba(0,0,0,0.06)',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.scenarioChipBadgeText,
                          { color: selected ? '#FFFFFF' : colors.text },
                        ]}
                      >
                        {item.cardId}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.scenarioOptionLabel,
                        { color: selected ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {item.label}
                    </Text>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={18}
                      color={selected ? '#FFFFFF' : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* WYNIKOWA KARTA Z1 / Z2 / Z3 / Z4 / Z5 */}
          <View
            style={[
              styles.resultCard,
              {
                backgroundColor: colors.card,
                borderColor: cardTheme.border,
              },
            ]}
            testID={`lng-card-${activeCard.id}`}
          >
            {/* Nagłówek aktywnej karty */}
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
                      backgroundColor: isDark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.88)',
                      borderColor: cardTheme.border,
                    },
                  ]}
                >
                  <Ionicons name="radio-button-on" size={13} color={cardTheme.headingText} />
                  <Text style={[styles.radiusBadgeText, { color: cardTheme.headingText }]}>
                    {activeCard.evacuationZoneLabel || `Strefa ${activeCard.responderZoneMeters} m`}
                  </Text>
                </View>
              </View>
              <Text style={[styles.resultTitle, { color: cardTheme.headingText }]}>
                {activeCard.title}
              </Text>
              <Text style={[styles.resultSubtitle, { color: colors.text }]}>
                {activeCard.scenarioLabel}
              </Text>
            </View>

            {/* Treść aktywnej karty */}
            <View style={styles.resultBody}>
              {activeCard.introNote && (
                <View
                  style={[
                    styles.introNoteBox,
                    {
                      backgroundColor: cardTheme.noteBg,
                      borderLeftColor: cardTheme.accent,
                    },
                  ]}
                >
                  <Text style={[styles.introNoteText, { color: colors.text }]}>
                    {activeCard.introNote}
                  </Text>
                </View>
              )}

              {activeCard.blocks.map((block, bIdx) => (
                <View key={`${activeCard.id}-block-${bIdx}`} style={styles.procedureSectionBlock}>
                  {block.heading && (
                    <Text style={[styles.procedureSectionHeading, { color: cardTheme.headingText }]}>
                      {block.heading}
                    </Text>
                  )}

                  {block.warningBanner && (
                    <View
                      style={[
                        styles.bannerBox,
                        {
                          backgroundColor: palette.dangerBg,
                          borderColor: palette.dangerBorder,
                        },
                      ]}
                    >
                      <Ionicons name="ban" size={17} color={palette.dangerHeading} />
                      <Text style={[styles.bannerText, { color: palette.dangerHeading }]}>
                        {block.warningBanner}
                      </Text>
                    </View>
                  )}

                  {block.recommendedBanner && (
                    <View
                      style={[
                        styles.bannerBox,
                        {
                          backgroundColor: palette.greenBg,
                          borderColor: palette.greenBorder,
                        },
                      ]}
                    >
                      <Ionicons name="checkmark-circle" size={17} color={palette.greenHeading} />
                      <Text style={[styles.bannerText, { color: palette.greenHeading }]}>
                        {block.recommendedBanner}
                      </Text>
                    </View>
                  )}

                  <View style={styles.procedureStepsList}>
                    {block.steps.map((step) => (
                      <View key={`${activeCard.id}-${step.code}`} style={styles.procedureStepWrap}>
                        <View style={styles.procedureStepRow}>
                          <Text style={[styles.procedureStepCode, { color: cardTheme.accent }]}>
                            {step.code}
                          </Text>
                          <Text style={[styles.procedureStepText, { color: colors.text }]}>
                            {step.text}
                          </Text>
                        </View>
                        {step.subItems && step.subItems.length > 0 && (
                          <View style={styles.subItemsWrap}>
                            {step.subItems.map((sub, sIdx) => (
                              <Text
                                key={`${step.code}-sub-${sIdx}`}
                                style={[styles.subItemText, { color: colors.textSecondary }]}
                              >
                                {sub}
                              </Text>
                            ))}
                          </View>
                        )}
                        {step.criticalWarning && (
                          <View style={styles.stepNotesWrap}>
                            <View
                              style={[
                                styles.stepNoteBox,
                                {
                                  backgroundColor: palette.dangerBg,
                                  borderLeftColor: DANGER_RED,
                                },
                              ]}
                            >
                              <Text style={[styles.stepNoteText, { color: palette.dangerHeading }]}>
                                {step.criticalWarning}
                              </Text>
                            </View>
                          </View>
                        )}
                      </View>
                    ))}
                  </View>
                </View>
              ))}

              {/* Przekazanie miejsca zdarzenia */}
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
                    {activeCard.handoverTitle}
                  </Text>
                </View>
                <Text style={[styles.handoverLead, { color: colors.textSecondary }]}>
                  Sporządź „Potwierdzenie przekazania terenu, obiektu lub mienia objętego działaniem
                  ratowniczym” i poinformuj przejmującego o:
                </Text>
                {activeCard.handoverPoints.map((pt, idx) => (
                  <Text
                    key={`${activeCard.id}-ho-${idx}`}
                    style={[styles.handoverPointText, { color: colors.text }]}
                  >
                    {pt}
                  </Text>
                ))}
              </View>
            </View>
          </View>

          {/* Rozwijany akordeon: Pogotowie Gazowe 992 i dystrybutorzy LNG */}
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setContactsExpanded((prev) => !prev)}
              style={styles.accordionHeader}
            >
              <Ionicons name="call-outline" size={18} color={DANGER_RED} />
              <Text style={[styles.accordionTitle, { color: colors.text }]}>
                Pogotowie Gazowe (992) i dystrybutorzy LNG
              </Text>
              <Ionicons
                name={contactsExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {contactsExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleCallPhone('992')}
                  style={[
                    styles.emergencyCallBtn,
                    { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
                  ]}
                >
                  <Ionicons name="call" size={18} color={palette.dangerHeading} />
                  <Text style={[styles.emergencyCallText, { color: palette.dangerHeading }]}>
                    Zadzwoń: Pogotowie Gazowe — 992 (całodobowo)
                  </Text>
                </TouchableOpacity>

                <Text style={[styles.distributorsHeading, { color: colors.textSecondary }]}>
                  Przykładowe firmy zajmujące się dystrybucją LNG (wg SZP nr 7):
                </Text>
                {LNG_DISTRIBUTORS.map((dist, idx) => (
                  <View
                    key={dist.name}
                    style={[
                      styles.distributorRow,
                      idx < LNG_DISTRIBUTORS.length - 1 && {
                        borderBottomWidth: StyleSheet.hairlineWidth,
                        borderBottomColor: colors.border,
                        paddingBottom: 8,
                      },
                    ]}
                  >
                    <Text style={[styles.distributorName, { color: colors.text }]}>
                      {dist.name}
                    </Text>
                    <Text style={[styles.distributorAddress, { color: colors.textSecondary }]}>
                      {dist.address}
                    </Text>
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
        testID="methane-hazard-zone-btn"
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
    fontSize: 17,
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
  bodyText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  boldText: {
    fontWeight: '800',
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
  cryoBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  cryoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  cryoTitle: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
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
  scenarioList: {
    gap: 7,
  },
  scenarioOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 11,
  },
  scenarioChipBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 34,
    alignItems: 'center',
  },
  scenarioChipBadgeText: {
    fontSize: 12,
    fontWeight: '900',
  },
  scenarioOptionLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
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
    gap: 6,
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
    flexShrink: 1,
  },
  radiusBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    flexShrink: 1,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 20,
  },
  resultSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  resultBody: {
    padding: 13,
    gap: 12,
  },
  introNoteBox: {
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  introNoteText: {
    fontSize: 12.8,
    lineHeight: 18.5,
    fontStyle: 'italic',
  },
  procedureSectionBlock: {
    gap: 8,
  },
  procedureSectionHeading: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '800',
  },
  procedureStepsList: {
    gap: 8,
  },
  procedureStepWrap: {
    gap: 5,
  },
  procedureStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  procedureStepCode: {
    fontSize: 13.5,
    fontWeight: '900',
    minWidth: 34,
    lineHeight: 20,
  },
  procedureStepText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 20,
  },
  subItemsWrap: {
    paddingLeft: 41,
    gap: 4,
  },
  subItemText: {
    fontSize: 13,
    lineHeight: 18.5,
  },
  stepNotesWrap: {
    paddingLeft: 41,
    marginTop: 2,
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
    fontWeight: '800',
  },
  handoverBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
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
  handoverLead: {
    fontSize: 12.2,
    lineHeight: 17.5,
    fontStyle: 'italic',
  },
  handoverPointText: {
    fontSize: 12.8,
    lineHeight: 18.5,
  },
  emergencyCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  emergencyCallText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  distributorsHeading: {
    fontSize: 12,
    fontWeight: '700',
  },
  distributorRow: {
    gap: 2,
  },
  distributorName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  distributorAddress: {
    fontSize: 12,
    lineHeight: 17,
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
