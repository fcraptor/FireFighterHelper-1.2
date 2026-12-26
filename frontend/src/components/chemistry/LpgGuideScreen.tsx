import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const DANGER_RED = '#D32F2F';
const COOLING_BLUE = '#1565C0';
const WARN_ORANGE = '#E65100';
const DARK_RED = '#C62828';

interface QuickStat {
  label: string;
  value: string;
  sub: string;
  accent: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const QUICK_STATS: QuickStat[] = [
  {
    label: 'Strefa (butla)',
    value: 'ok. 50 m',
    sub: 'odłamki do 250 m!',
    accent: DANGER_RED,
    icon: 'radio-button-on',
  },
  {
    label: 'Gęstość gazu',
    value: '~2× cięższy',
    sub: 'opada w zagłębienia',
    accent: WARN_ORANGE,
    icon: 'arrow-down-circle',
  },
  {
    label: 'Wybuchowość',
    value: '1,8 – 9,5 %',
    sub: 'faza skroplona (1:250)',
    accent: DARK_RED,
    icon: 'flame',
  },
  {
    label: 'Przemieszczanie butli',
    value: '≤ 60 °C',
    sub: 'kontrola temperatury płaszcza',
    accent: COOLING_BLUE,
    icon: 'thermometer',
  },
];

export function LpgGuideScreen() {
  const { colors, theme } = useTheme();
  const router = useRouter();
  const isDark = theme === 'dark';

  const [armatureExpanded, setArmatureExpanded] = useState(false);
  const [phenomenaExpanded, setPhenomenaExpanded] = useState(false);

  const handleOpenHazardZone = () => {
    router.push({
      pathname: '/strefa-zagrozenia',
      params: {
        mode: 'hazardZone',
        radius: '50',
        t: String(Date.now()),
      },
    } as any);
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
      {/* Szybki przegląd dla KDR — 4 kluczowe wartości */}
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
            bold="Strefa niebezpieczna ok. 50 m"
            rest=" dla pojedynczej butli (zwiększ przy dużym zbiorniku / cysternie). Pojazdy i ratownicy za osłoną — odłamki rozerwanej butli 11 kg lecą nawet do 250 m."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie gaś płonącego wypływu (jet fire),"
            rest=" jeśli nie możesz od razu zakręcić zaworu lub uszczelnić wycieku — zgaszenie tworzy ciężką chmurę gazu i ryzyko gwałtownego zapłonu (Flash Fire)."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Płomień NIE zostanie zassany do środka butli"
            rest=" — jeśli zawór jest sprawny i warunki pozwalają, podejdź pod osłoną wody i zamknij zawór."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie chłodź nieogrzewanej butli przy palącym się zaworze!"
            rest=" Rozprężający się gaz sam chłodzi płaszcz poniżej 0 °C; polewanie wodą (> 0 °C) ogrzewa butlę, zwiększa parowanie i wysokość płomienia. Chłódź tylko tam, gdzie ogień lub ciepło ogrzewa korpus."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Pomiary detektorem przy samej ziemi (wysokość kostki)"
            rest=" — LPG jest ~2× cięższe od powietrza (piwnice, kanały, studzienki, zagłębienia). 100% na detektorze = początek DGW!"
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Postaw leżącą butlę pionowo"
            rest=" (jeśli bezpieczne) — zatrzymuje wypływ fazy ciekłej (1 kg cieczy = ~500 dm³ gazu!) i chroni płaszcz przed omiataniem płomieniem (do 1200 °C)."
          />
        </View>
      </View>

      {/* PRIORYTET 2: Chłodzenie, temperatura i czas do rozerwania */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.coolingBg, borderColor: palette.coolingBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.coolingBorder }]}>
          <Ionicons name="water" size={20} color={palette.coolingHeading} />
          <Text style={[styles.sectionTitle, { color: palette.coolingHeading }]}>
            CHŁODZENIE I CZASY KRYTYCZNE
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <StepItem
            step="1"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Ogrzewany zbiornik/butlę chłódź bezwzględnie:"
            rest=" intensywność min. 10 l/min/m² (butlę narażoną na ogień min. 1 h). Priorytet: górna część płaszcza nad lustrem cieczy (faza gazowa najszybciej traci wytrzymałość)."
          />
          <StepItem
            step="2"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Przenoszenie butli wyłącznie przy temp. ≤ 60 °C"
            rest=" (ocena kamerą termowizyjną; powyżej 60 °C najpierw schłódź bez przenoszenia)."
          />
          <StepItem
            step="3"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Orientacyjny czas do rozerwania / BLEVE w pożarze:"
            rest=""
          />
          <View
            style={[
              styles.bleveTable,
              { backgroundColor: colors.card, borderColor: palette.coolingBorder },
            ]}
          >
            <BleveRow label="Butla 11 kg (ogrzewana w całości)" value="2 – 6 min" colors={colors} danger />
            <BleveRow label="Butla 11 kg (ogrzewana punktowo)" value="6 – 12 min" colors={colors} />
            <BleveRow label="Zbiornik 400 l" value="3 – 4 min" colors={colors} danger />
            <BleveRow label="Zbiornik 4 000 l" value="5 – 7 min" colors={colors} />
            <BleveRow label="Zbiornik 40 000 l" value="8 – 12 min" colors={colors} isLast />
          </View>
          <StepItem
            step="4"
            accent={COOLING_BLUE}
            textColor={colors.text}
            bold="Po zakończeniu działań:"
            rest=" sprawdź temperaturę kamerą termowizyjną, skontroluj atmosferę w zagłębieniach i powiadom dostawcę / właściciela zbiornika."
          />
        </View>
      </View>

      {/* POŻARY ZBIORNIKÓW LPG — KRÓTKA TAKTYKA DLA KDR */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.infoBg, borderColor: palette.infoBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.infoBorder }]}>
          <Ionicons name="flame" size={20} color={WARN_ORANGE} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            POŻARY ZBIORNIKÓW LPG — TAKTYKA (SKRÓT)
          </Text>
        </View>
        <View style={styles.sectionBody}>
          {/* Hierarchia ryzyka */}
          <View
            style={[
              styles.riskBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.riskHeading, { color: colors.text }]}>
              Szybka ocena zagrożenia:
            </Text>
            <Text style={[styles.riskLine, { color: colors.text }]}>
              <Text style={[styles.boldText, { color: isDark ? '#81C784' : '#2E7D32' }]}>
                • Najmniejsze ryzyko:{' '}
              </Text>
              wyciek z zapłonem <Text style={styles.boldText}>bez ogrzewania płaszcza</Text> (przy
              uszkodzonym zaworze można nadzorować kontrolowane wypalenie bez chłodzenia).
            </Text>
            <Text style={[styles.riskLine, { color: colors.text }]}>
              <Text style={[styles.boldText, { color: palette.dangerHeading }]}>
                • Najwyższe ryzyko:{' '}
              </Text>
              <Text style={styles.boldText}>wyciek bez zapłonu</Text> (chmura wybuchowa) oraz{' '}
              <Text style={styles.boldText}>płomień ogrzewający płaszcz</Text> (ryzyko BLEVE).
            </Text>
          </View>

          <BulletItem
            color={WARN_ORANGE}
            textColor={colors.text}
            bold="Podejście do zaworu („parasol”, > 400 l/min): "
            rest="pamiętaj o zasadzie 2 sekund — skutek ruchu prądownicą lub zmiany kąta/wydajności widać na płomieniu z ~2 s opóźnieniem. Duża ilość ciemnego dymu oznacza za małą wydajność wody — natychmiast przerwij podejście!"
          />
          <BulletItem
            color={WARN_ORANGE}
            textColor={colors.text}
            bold="Sygnał spadku ciśnienia: "
            rest="gdy płomień wyraźnie słabnie, staje się niestabilny i miota nim wiatr — ciśnienie i temperatura cieczy spadły do minimum (dobry moment na uszczelnienie / przepompowanie dużego zbiornika)."
          />
          <BulletItem
            color={WARN_ORANGE}
            textColor={colors.text}
            bold="Gaszenie umiarkowanego jet fire proszkiem: "
            rest="podawaj proszek wyłącznie zgodnie z kierunkiem (kubaturą) płomienia — nie tnij go w poprzek i nie podawaj pod prąd do zaworu. Zawsze miej przygotowane natychmiastowe odcięcie wypływu."
          />
          <BulletItem
            color={WARN_ORANGE}
            textColor={colors.text}
            bold="Doraźne ograniczanie wycieku (bez zapłonu): "
            rest="dobrze namoczone szmaty + schłodzenie gaśnicą śniegową/proszkową (przy fazie ciekłej lód sam „doszczelnia” wyciek; przy fazie gazowej wymaga stałego domrażania)."
          />
          <BulletItem
            color={WARN_ORANGE}
            textColor={colors.text}
            bold="Termowizja przy grubych ściankach: "
            rest="poziom lustra cieczy bywa niewidoczny przy grubym płaszczu lub słabym ogrzaniu; kamera ujawnia jednak niewidoczny gołym okiem płomień i gorące strefy."
          />

          <View
            style={[
              styles.warnNoteBox,
              { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
            ]}
          >
            <Ionicons name="car-outline" size={18} color={palette.warnText} />
            <Text style={[styles.warnNoteText, { color: palette.warnText }]}>
              <Text style={styles.boldText}>AUTA Z INSTALACJĄ LPG: </Text>
              Nie ma w pełni bezpiecznych zbiorników LPG — przy dużym obciążeniu ogniowym (np.
              pożar w garażu, pełny bagażnik) zawór bezpieczeństwa może nie zapobiec rozerwaniu.
            </Text>
          </View>

          {/* Rozwijany akordeon 1: Armatura zbiornika i ciśnienia */}
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setArmatureExpanded((prev) => !prev)}
              style={styles.accordionHeader}
            >
              <Ionicons name="construct-outline" size={18} color={COOLING_BLUE} />
              <Text style={[styles.accordionTitle, { color: colors.text }]}>
                Armatura zbiornika i wzrost ciśnienia
              </Text>
              <Ionicons
                name={armatureExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {armatureExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                <BulletItem
                  color={COOLING_BLUE}
                  textColor={colors.text}
                  bold="Zawór bezpieczeństwa (~15,6 bar): "
                  rest="upuszcza nadmiar gazu (upust ≠ zapłon). W zespole z zaworem odcinającym wykręcenie samej głowicy zaworu bezpieczeństwa hermetyzuje (uszczelnia) zbiornik."
                />
                <BulletItem
                  color={COOLING_BLUE}
                  textColor={colors.text}
                  bold="Rozpoznanie zaworów: "
                  rest="zawór fazy ciekłej jest cieńszy od zaworu fazy gazowej. Na poborze cieczy znajduje się zawór nadmiernego wypływu (automatycznie odcina gaz przy zerwaniu rurociągu)."
                />
                <BulletItem
                  color={COOLING_BLUE}
                  textColor={colors.text}
                  bold="Ciśnienie zależy TYLKO od temperatury, nie od napełnienia: "
                  rest="przy 20 °C zbiornik pełny w 50% i w 3% ma to samo ciśnienie (~6 bar). Przykłady: 15 °C → 6,5 bar · 38 °C → 12 bar · 50 °C → 16,8 bar."
                />
                <BulletItem
                  color={palette.dangerHeading}
                  textColor={colors.text}
                  bold="Przepełnienie (100% cieczy): "
                  rest="każdy wzrost temperatury o 1 °C podnosi ciśnienie o 7–8 bar! Ciśnienie rozrywające butli 11 kg to ok. 67 bar (dlatego max dopuszczalne napełnienie to 80–85%)."
                />
              </View>
            )}
          </View>

          {/* Rozwijany akordeon 2: Zjawiska i właściwości fizykochemiczne */}
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setPhenomenaExpanded((prev) => !prev)}
              style={styles.accordionHeader}
            >
              <Ionicons name="information-circle-outline" size={18} color={WARN_ORANGE} />
              <Text style={[styles.accordionTitle, { color: colors.text }]}>
                Zjawiska (BLEVE, Flash Fire) i parametry ADR
              </Text>
              <Ionicons
                name={phenomenaExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            {phenomenaExpanded && (
              <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                <View
                  style={[
                    styles.specTable,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <SpecRow
                    label="Kody ADR / Procedura"
                    value="UN 1965 (LPG) · UN 1978 (Propan) · UN 1011 (Butan) · Nr 23 · Proc. 115"
                    colors={colors}
                  />
                  <SpecRow
                    label="Gęstość względem powietrza"
                    value="Propan 1,55 · Butan 2,09 (LPG ~1,85 kg/m³)"
                    colors={colors}
                  />
                  <SpecRow
                    label="Granice wybuchowości"
                    value="Propan 2,1–9,5% · Butan 1,8–8,5% obj."
                    colors={colors}
                  />
                  <SpecRow
                    label="Temp. wrzenia / samozapłonu"
                    value="Propan -42 °C / 510 °C · Butan -0,5 °C / 490 °C"
                    colors={colors}
                  />
                  <SpecRow
                    label="Skład i zapach"
                    value="Mieszanina C₃H₈ + C₄H₁₀ (zimą ~70% propanu); bezwonny, nawaniany (np. THT)"
                    colors={colors}
                    isLast
                  />
                </View>

                <BulletItem
                  color={WARN_ORANGE}
                  textColor={colors.text}
                  bold="Flash Fire: "
                  rest="błyskawiczna deflagracja obłoku palnego bez niszczącej fali ciśnienia (biała mgła przy wycieku to skraplająca się para wodna — sam LPG jest bezbarwny)."
                />
                <BulletItem
                  color={WARN_ORANGE}
                  textColor={colors.text}
                  bold="Jet Fire / Pool Fire: "
                  rest="pożar strumieniowy pod ciśnieniem / spalanie par ze swobodnej powierzchni rozlanej cieczy."
                />
                <BulletItem
                  color={palette.dangerHeading}
                  textColor={colors.text}
                  bold="BLEVE i Fireball: "
                  rest="wybuch ekspandującej pary z wrzącej cieczy po pęknięciu zbiornika (BLEVE może wystąpić także bez zapłonu!); zapłon chmury tworzy kulę ognia (Fireball)."
                />
              </View>
            )}
          </View>

          <Text style={[styles.footerNote, { color: colors.textSecondary }]}>
            Wskazówki taktyczne stanowią skrót pomocniczy dla KDR — działania przy pożarach LPG
            wymagają odpowiedniego przeszkolenia, pełnych ŚOI i dostosowania do realnych warunków na
            miejscu zdarzenia.
          </Text>
        </View>
      </View>

      {/* Przycisk na samym dole: Wyznacz strefę zagrożenia */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleOpenHazardZone}
        style={[styles.zoneButton, { backgroundColor: DANGER_RED }]}
        testID="lpg-hazard-zone-btn"
      >
        <View style={styles.zoneButtonIconWrap}>
          <Ionicons name="map" size={24} color="#FFFFFF" />
        </View>
        <View style={styles.zoneButtonTextWrap}>
          <Text style={styles.zoneButtonTitle}>Wyznacz strefę zagrożenia</Text>
          <Text style={styles.zoneButtonSub}>Otwórz mapę z promieniem 50 m (butla LPG)</Text>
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

function BleveRow({
  label,
  value,
  colors,
  danger = false,
  isLast = false,
}: {
  label: string;
  value: string;
  colors: { text: string; textSecondary: string; border: string };
  danger?: boolean;
  isLast?: boolean;
}) {
  return (
    <View
      style={[
        styles.bleveRow,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.bleveLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.bleveValue, { color: danger ? DANGER_RED : COOLING_BLUE }]}>{value}</Text>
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
  bodyText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  boldText: {
    fontWeight: '800',
  },
  bleveTable: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    marginLeft: 31,
  },
  bleveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 7,
  },
  bleveLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  bleveValue: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  riskBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 11,
    gap: 6,
  },
  riskHeading: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  riskLine: {
    fontSize: 13.5,
    lineHeight: 20,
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
  specTable: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
  },
  specRow: {
    paddingVertical: 8,
    gap: 2,
  },
  specLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  specValue: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerNote: {
    fontSize: 11.5,
    lineHeight: 16.5,
    fontStyle: 'italic',
    marginTop: 2,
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
