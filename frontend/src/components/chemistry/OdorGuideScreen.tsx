import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const DANGER_RED = '#D32F2F';
const WARN_ORANGE = '#E65100';
const INFO_BLUE = '#1565C0';
const PURPLE_TOX = '#6A1B9A';

type DensityTag = 'heavier' | 'lighter' | 'mixed';

interface OdorEntry {
  id: string;
  odor: string;
  substances: string;
  formulas: string;
  density: DensityTag;
  densityLabel: string;
  accent: string;
  kdrNote: string;
  whereFound: string;
  criticalTrap?: string;
  searchTokens: string;
}

const ODOR_ENTRIES: readonly OdorEntry[] = [
  {
    id: 'rotten-eggs',
    odor: 'Zapach zgniłych jajek',
    substances: 'Siarkowodór',
    formulas: 'H₂S · UN 1053',
    density: 'heavier',
    densityLabel: 'Cięższy ↓ (1,19)',
    accent: DANGER_RED,
    kdrNote:
      'Skrajnie toksyczny i palny gaz. Wymagane pełne ODO i ciągły pomiar wielogazowy.',
    whereFound:
      'Studzienki kanalizacyjne, szamba, zbiorniki gnojowicy, oczyszczalnie ścieków, biogazownie, rafinerie, zakłady papiernicze.',
    criticalTrap:
      'PUŁAPKA: powyżej ~100 ppm natychmiast paraliżuje węch — zanik zapachu może oznaczać śmiertelne stężenie!',
    searchTokens: 'zgnilych jajek jaja siarkowodor h2s szambo kanalizacja studzienka',
  },
  {
    id: 'bitter-almonds',
    odor: 'Zapach gorzkich migdałów',
    substances: 'Cyjanowodór, cyjanki, nitrobenzen',
    formulas: 'HCN · UN 1051 / 1662',
    density: 'mixed',
    densityLabel: 'HCN lżejszy ↑ (0,94)',
    accent: DANGER_RED,
    kdrNote:
      'Błyskawicznie działająca trucizna blokująca oddychanie komórkowe; wchłania się też przez skórę.',
    whereFound:
      'Pożary mieszkań i hal (spalanie pianek PUR, wełny, nylonu, akryli), galwanizernie, zakłady chemiczne i jubilerskie, produkcja barwników (nitrobenzen).',
    criticalTrap:
      'PUŁAPKA: ok. 20–40% ludzi genetycznie NIE czuje zapachu gorzkich migdałów!',
    searchTokens: 'gorzkich migdalow migdaly cyjanowodor cyjanki nitrobenzen hcn pozar',
  },
  {
    id: 'garlic',
    odor: 'Zapach czosnku',
    substances:
      'Fosfor (biały), fosforowodór (fosfina), arsenowodór, acetylen techniczny, iperyt siarkowy',
    formulas: 'P₄ · PH₃ · AsH₃',
    density: 'heavier',
    densityLabel: 'PH₃ / AsH₃ cięższe ↓',
    accent: INFO_BLUE,
    kdrNote:
      'Fosfina (PH₃) i arsenowodór (AsH₃) są śmiertelnie toksyczne. Acetylen techniczny pachnie czosnkiem przez śladowe zanieczyszczenia PH₃.',
    whereFound:
      'Silosy i magazyny zboża (środki gryzoniobójcze / fumiganty z fosforkiem glinu + wilgoć), butle i wytwornice acetylenu, zakłady metalurgiczne i elektroniczne, niewybuchy (fosfor biały).',
    criticalTrap:
      'Fosfor biały zapala się samorzutnie w powietrzu (gasić wodą/piaskiem, nie dopuszczać do wyschnięcia).',
    searchTokens: 'czosnku czosnek fosfor fosfina fosforowodor arsenowodor acetylen iperyt ph3 ash3',
  },
  {
    id: 'rotten-cabbage',
    odor: 'Zapach zgniłej kapusty / „gazu z kuchenki”',
    substances: 'Dwusiarczek węgla, merkaptany, THT (nawaniacz gazu)',
    formulas: 'CS₂ · UN 1131 · THT',
    density: 'heavier',
    densityLabel: 'Cięższe ↓ (CS₂: 2,63)',
    accent: WARN_ORANGE,
    kdrNote:
      'Merkaptany i THT dodawane są do bezwonnego gazu ziemnego i LPG, by umożliwić wykrycie wycieku. Dwusiarczek węgla (CS₂) jest skrajnie łatwopalny i toksyczny.',
    whereFound:
      'Instalacje i sieci gazu ziemnego, butle i zbiorniki LPG, stacje redukcyjno-pomiarowe i rozlewnie gazu, zakłady wiskozowe i chemiczne (CS₂).',
    criticalTrap:
      'CS₂ ma skrajnie niską temp. samozapłonu (~90 °C) — potrafi zapalić się od gorącej rury lub żarówki!',
    searchTokens: 'zgnilej kapusty kapusta dwusiarczek wegla cs2 merkaptany tht nawaniacz gaz lpg',
  },
  {
    id: 'fresh-hay',
    odor: 'Zapach świeżo skoszonego siana / zgniłych liści',
    substances: 'Fosgen (dichlorek karbonylu)',
    formulas: 'COCl₂ · UN 1076',
    density: 'heavier',
    densityLabel: 'Cięższy ↓ (3,4)',
    accent: DANGER_RED,
    kdrNote:
      'Silny gaz duszący powodujący ciężkie uszkodzenie pęcherzyków płucnych; wymagane pełne ODO i pilna obserwacja medyczna poszkodowanych.',
    whereFound:
      'Pożary i prace spawalnicze w obecności chlorowanych rozpuszczalników, czynników chłodniczych (chłodnie, warsztaty, klimatyzacja) oraz niektórych tworzyw PVC; zakłady chemiczne.',
    criticalTrap:
      'PUŁAPKA: opóźniony obrzęk płuc — objawy zagrażające życiu mogą pojawić się dopiero po 4–24 godzinach!',
    searchTokens: 'skoszonego siana siano trawy lisci fosgen cocl2 obrzek pluc',
  },
  {
    id: 'urine-pungent',
    odor: 'Ostry, gryzący zapach moczu / stajni',
    substances: 'Amoniak',
    formulas: 'NH₃ · UN 1005',
    density: 'lighter',
    densityLabel: 'Lżejszy ↑ (0,59)',
    accent: INFO_BLUE,
    kdrNote:
      'Silnie drażniący i żrący dla oczu oraz dróg oddechowych. Bardzo dobrze rozpuszcza się w wodzie — skuteczne kurtyny wodne.',
    whereFound:
      'Chłodnie przemysłowe, ubojnie, mleczarnie, lodowiska, zakłady azotowe, gospodarstwa rolne (nawozy, chlewnie/obory), cysterny kolejowe i drogowe.',
    criticalTrap:
      'UWAGA: schłodzony amoniak z wycieku tworzy początkowo zimną, ciężką mgłę ścielącą się przy ziemi!',
    searchTokens: 'moczu mocz stajni gryzacy ostry amoniak nh3 chlodnia',
  },
  {
    id: 'bleach-pool',
    odor: 'Ostry, duszący zapach basenu / wybielacza',
    substances: 'Chlor',
    formulas: 'Cl₂ · UN 1017',
    density: 'heavier',
    densityLabel: 'Cięższy ↓ (2,5)',
    accent: DANGER_RED,
    kdrNote:
      'Żółtozielony, silnie toksyczny gaz utleniający. Zalega w piwnicach i zagłębieniach, powoduje oparzenia dróg oddechowych i obrzęk płuc.',
    whereFound:
      'Baseny i aquaparki, stacje uzdatniania wody (SUW), oczyszczalnie, zakłady papiernicze; w domach po zmieszaniu wybielacza (podchlorynu) z kwasem lub odkamieniaczem.',
    searchTokens: 'basenu basen wybielacza wybielacz chlor cl2 podchloryn',
  },
  {
    id: 'burnt-match',
    odor: 'Zapach palonej zapałki / duszący dym siarkowy',
    substances: 'Dwutlenek siarki',
    formulas: 'SO₂ · UN 1079',
    density: 'heavier',
    densityLabel: 'Cięższy ↓ (2,26)',
    accent: WARN_ORANGE,
    kdrNote:
      'Silnie drażniący gaz — z wilgocią na błonach śluzowych tworzy kwas siarkawy, wywołując skurcz oskrzeli i silne łzawienie.',
    whereFound:
      'Pożary siarki, węgla, opon i gumy, winiarnie i przetwórnie owoców (siarkowanie), huty, elektrownie, transport kolejowy i drogowy.',
    searchTokens: 'palonej zapalki zapalka siarka siarkowy dwutlenek siarki so2',
  },
  {
    id: 'vinegar-acid',
    odor: 'Ostry, kwaśny zapach octu / dymiącego kwasu',
    substances: 'Kwas octowy, bezwodnik octowy, chlorowodór (kwas solny)',
    formulas: 'CH₃COOH · HCl',
    density: 'heavier',
    densityLabel: 'Cięższe ↓ (HCl: 1,27)',
    accent: WARN_ORANGE,
    kdrNote:
      'Opary silnie żrące dla dróg oddechowych, oczu i skóry. Chlorowodór (HCl) tworzy gęstą, gryzącą białą mgłę w wilgotnym powietrzu.',
    whereFound:
      'Zakłady chemiczne, wytrawialnie metali, przetwórnie spożywcze (ocet), magazyny chemii basenowej i budowlanej, pożary tworzyw PVC (HCl).',
    searchTokens: 'octu ocet kwasny kwas octowy solny chlorowodor hcl',
  },
  {
    id: 'sweet-ether',
    odor: 'Słodkawy, eterowy / szpitalny (chloroformowy)',
    substances: 'Chloroform, trichloroetylen (TRI), eter dietylowy, tlenek etylenu',
    formulas: 'CHCl₃ · C₄H₁₀O',
    density: 'heavier',
    densityLabel: 'Cięższe ↓',
    accent: PURPLE_TOX,
    kdrNote:
      'Działanie narkotyczne i odurzające — ryzyko nagłej utraty przytomności. Eter i tlenek etylenu są skrajnie łatwopalne i wybuchowe.',
    whereFound:
      'Pralnie chemiczne, warsztaty (odtłuszczanie metali), laboratoria, szpitale (sterylizacja tlenkiem etylenu), zakłady farmaceutyczne i kosmetyczne.',
    searchTokens: 'slodkawy eterowy eter chloroform tri trichloroetylen tlenek etylenu szpitalny',
  },
  {
    id: 'nail-polish',
    odor: 'Zapach zmywacza do paznokci / owocowo-słodkawy',
    substances: 'Aceton, octan etylu, ketony (MEK)',
    formulas: 'C₃H₆O · UN 1090',
    density: 'heavier',
    densityLabel: 'Cięższe ↓ (~2,0)',
    accent: WARN_ORANGE,
    kdrNote:
      'Ciecze skrajnie łatwopalne (temp. zapłonu acetonu -20 °C). Pary ścielą się przy podłodze i mogą zapalić się od odległego źródła iskry.',
    whereFound:
      'Lakiernie, zakłady stolarskie i meblarskie, drukarnie, gabinety kosmetyczne, warsztaty samochodowe, magazyny farb i rozpuszczalników.',
    searchTokens: 'zmywacza paznokci owocowy aceton octan etylu ketony rozpuszczalnik',
  },
  {
    id: 'paint-glue',
    odor: 'Słodkawy zapach lakieru / kleju / benzyny',
    substances: 'Benzen, toluen, ksylen, styren (węglowodory aromatyczne)',
    formulas: 'BTEX · UN 1114 / 1294',
    density: 'heavier',
    densityLabel: 'Cięższe ↓ (2,7–3,7)',
    accent: WARN_ORANGE,
    kdrNote:
      'Wysoce łatwopalne pary gromadzące się w zagłębieniach i kanałach. Działanie neurotoksyczne; benzen jest silnie rakotwórczy i wchłania się przez skórę.',
    whereFound:
      'Stacje paliw, cysterny, lakiernie i warsztaty, zakłady laminatów/łodzi/żywic (styren), drukarnie, magazyny klejów i farb.',
    searchTokens: 'lakieru lakier kleju klej benzyny benzyna benzen toluen ksylen styren btex',
  },
  {
    id: 'brown-acid-fumes',
    odor: 'Ostry, duszący zapach + rdzawo-brunatny gaz',
    substances: 'Dwutlenek azotu / tlenki azotu, kwas azotowy dymiący',
    formulas: 'NO₂ / NOₓ · UN 1067',
    density: 'heavier',
    densityLabel: 'Cięższy ↓ (1,58)',
    accent: DANGER_RED,
    kdrNote:
      'Charakterystyczna rdzawo-brązowa chmura. Silny utleniacz i gaz duszący — wymagane ODO i ewakuacja ze strefy zawietrznej.',
    whereFound:
      'Silosy z kiszonką w rolnictwie („choroba silosowa”), pożary i magazyny nawozów sztucznych (saletra), zakłady galwaniczne i chemiczne, reakcja kwasu azotowego z metalami.',
    criticalTrap:
      'PUŁAPKA: jak fosgen może wywołać ciężki, opóźniony obrzęk płuc po kilku godzinach!',
    searchTokens: 'brunatny rdzawy brazowy azot tlenki azotu no2 kwas azotowy silos kiszonka',
  },
  {
    id: 'disinfectant-acrid',
    odor: 'Piekący zapach dezynfekcji / spalonego tłuszczu',
    substances: 'Formaldehyd (formalina), akroleina',
    formulas: 'HCHO · C₃H₄O',
    density: 'mixed',
    densityLabel: 'Akroleina cięższa ↓ (1,9)',
    accent: PURPLE_TOX,
    kdrNote:
      'Natychmiastowe, silne łzawienie, pieczenie i skurcz dróg oddechowych. Akroleina (zapach przypalonego tłuszczu) jest skrajnie toksyczna już w małych stężeniach.',
    whereFound:
      'Szpitale, prosektoria, laboratoria, fermy i kurniki (dezynfekcja), zakłady płyt wiórowych i meblarskie (formalina), pożary olejów, tłuszczów i tworzyw (akroleina).',
    searchTokens: 'dezynfekcji formalina formaldehyd akroleina spalonego tluszczu piekacy',
  },
];

function normalizePolish(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .trim();
}

export function OdorGuideScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredEntries = useMemo(() => {
    const q = normalizePolish(query);
    if (!q) return ODOR_ENTRIES;
    const parts = q.split(/\s+/).filter(Boolean);
    return ODOR_ENTRIES.filter((entry) => {
      const haystack = normalizePolish(
        `${entry.odor} ${entry.substances} ${entry.formulas} ${entry.kdrNote} ${entry.whereFound} ${entry.searchTokens}`,
      );
      return parts.every((p) => haystack.includes(p));
    });
  }, [query]);

  const palette = {
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerHeading: isDark ? '#FF8A80' : '#B71C1C',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnText: isDark ? '#FFE082' : '#7A4F01',
    chipBg: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
    whereBg: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
  };

  return (
    <View style={styles.container}>
      {/* Krytyczna zasada BHP dla KDR */}
      <View
        style={[
          styles.alertCard,
          { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
        ]}
      >
        <View style={styles.alertHeader}>
          <Ionicons name="warning" size={20} color={palette.dangerHeading} />
          <Text style={[styles.alertTitle, { color: palette.dangerHeading }]}>
            ZASADA KDR — WĘCH NIE ZASTĘPUJE MIERNIKA
          </Text>
        </View>
        <Text style={[styles.alertText, { color: colors.text }]}>
          Zapach jest wyłącznie <Text style={styles.boldText}>wskazówką pomocniczą</Text>. Wiele
          śmiertelnych gazów jest całkowicie bezwonnych (<Text style={styles.boldText}>CO</Text>,{' '}
          <Text style={styles.boldText}>CO₂</Text>, <Text style={styles.boldText}>N₂</Text>, czysty{' '}
          <Text style={styles.boldText}>metan/LNG</Text>, <Text style={styles.boldText}>H₂</Text>),
          a <Text style={styles.boldText}>H₂S</Text> poraża węch. Zawsze używaj miernika i ODO!
        </Text>
      </View>

      {/* Szybka wyszukiwarka offline */}
      <View
        style={[
          styles.searchWrap,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Szukaj zapachu, gazu lub miejsca (np. migdały, basen)..."
          placeholderTextColor={colors.textSecondary}
          style={[styles.searchInput, { color: colors.text }]}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn}>
            <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.listHeaderRow}>
        <Text style={[styles.countLabel, { color: colors.textSecondary }]}>
          Fenomeny zapachowe ({filteredEntries.length} / {ODOR_ENTRIES.length})
        </Text>
        <Text style={[styles.tapHintLabel, { color: colors.textSecondary }]}>
          Kliknij, aby rozwinąć opis
        </Text>
      </View>

      {/* Lista fenomenów zapachowych */}
      {filteredEntries.length === 0 ? (
        <View
          style={[
            styles.emptyBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={28} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            Brak dopasowań dla „{query.trim()}”. Spróbuj wpisać np. „jaja”, „czosnek”, „chlor”,
            „siano” lub „basen”.
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          {filteredEntries.map((item) => {
            const isExpanded = Boolean(expandedIds[item.id]);
            return (
              <View
                key={item.id}
                style={[
                  styles.odorCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderLeftColor: item.accent,
                  },
                ]}
              >
                {/* Nagłówek klikalny: zawsze widoczny ZAPACH + NAZWA SUBSTANCJI + strzałka */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => toggleExpand(item.id)}
                  style={styles.odorHeaderTouchable}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${item.odor} — ${item.substances}`}
                >
                  <View style={styles.odorHeaderLeft}>
                    <View style={[styles.odorBadge, { backgroundColor: item.accent }]}>
                      <Text style={styles.odorBadgeText}>{item.odor}</Text>
                    </View>
                    <Text style={[styles.substanceText, { color: colors.text }]}>
                      {item.substances}
                    </Text>
                  </View>
                  <View style={styles.chevronWrap}>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={22}
                      color={colors.textSecondary}
                    />
                  </View>
                </TouchableOpacity>

                {/* Rozwijany opis szczegółowy */}
                {isExpanded ? (
                  <View style={[styles.expandedBody, { borderTopColor: colors.border }]}>
                    <View style={styles.metaRow}>
                      <Text style={[styles.formulaPlainText, { color: colors.textSecondary }]}>
                        {item.formulas}
                      </Text>
                      <View style={[styles.densityChip, { backgroundColor: palette.chipBg }]}>
                        <Text style={[styles.densityChipText, { color: colors.textSecondary }]}>
                          {item.densityLabel}
                        </Text>
                      </View>
                    </View>

                    {/* Wskazówka KDR */}
                    <Text style={[styles.kdrNoteText, { color: colors.text }]}>{item.kdrNote}</Text>

                    {/* Gdzie najczęściej występuje */}
                    <View
                      style={[
                        styles.whereBox,
                        { backgroundColor: palette.whereBg, borderColor: colors.border },
                      ]}
                    >
                      <Ionicons
                        name="location-outline"
                        size={15}
                        color={colors.textSecondary}
                        style={styles.whereIcon}
                      />
                      <Text style={[styles.whereText, { color: colors.textSecondary }]}>
                        <Text style={[styles.boldText, { color: colors.text }]}>
                          Gdzie występuje:{' '}
                        </Text>
                        {item.whereFound}
                      </Text>
                    </View>

                    {/* Krytyczna pułapka (jeśli dotyczy) */}
                    {item.criticalTrap && (
                      <View
                        style={[
                          styles.trapBox,
                          { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
                        ]}
                      >
                        <Ionicons name="alert-circle" size={16} color={palette.warnText} />
                        <Text style={[styles.trapText, { color: palette.warnText }]}>
                          {item.criticalTrap}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Kompaktowe przypomnienie: Gazy całkowicie BEZWONNE */}
      <View
        style={[
          styles.odorlessCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.odorlessHeader}>
          <Ionicons name="eye-off-outline" size={18} color={colors.text} />
          <Text style={[styles.odorlessTitle, { color: colors.text }]}>
            NIEBEZPIECZNE GAZY BEZWONNE (brak zapachu!)
          </Text>
        </View>
        <Text style={[styles.odorlessLine, { color: colors.text }]}>
          <Text style={styles.boldText}>• Tlenek węgla (CO — czad):</Text> gęstość ~0,97 (miesza
          się z powietrzem), silnie toksyczny i palny.
        </Text>
        <Text style={[styles.odorlessLine, { color: colors.text }]}>
          <Text style={styles.boldText}>• Dwutlenek węgla (CO₂):</Text> cięższy od powietrza (1,53)
          — zalega w piwnicach, studniach, silosach; dusi i wywołuje nagłą utratę przytomności.
        </Text>
        <Text style={[styles.odorlessLine, { color: colors.text }]}>
          <Text style={styles.boldText}>• Azot (N₂), argon (Ar), hel (He):</Text> wypierają tlen —
          ciche uduszenie bez uczucia duszności (kontroluj O₂ tlenomierzem!).
        </Text>
        <Text style={[styles.odorlessLine, { color: colors.text }]}>
          <Text style={styles.boldText}>• Czysty metan / LNG, wodór (H₂), nienawaniany LPG:</Text>{' '}
          wysokie ryzyko wybuchu bez żadnego ostrzeżenia węchowego.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  alertCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  alertTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  alertText: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  boldText: {
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 2,
  },
  clearBtn: {
    padding: 2,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -4,
    gap: 8,
  },
  countLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  tapHintLabel: {
    fontSize: 11,
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  listWrap: {
    gap: 8,
  },
  odorCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  odorHeaderTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  odorHeaderLeft: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 5,
  },
  chevronWrap: {
    paddingLeft: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  odorBadge: {
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  odorBadgeText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
    lineHeight: 18,
  },
  expandedBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  densityChip: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  densityChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  substanceText: {
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 19,
  },
  formulaPlainText: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  kdrNoteText: {
    fontSize: 13.2,
    lineHeight: 19,
  },
  whereBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  whereIcon: {
    marginTop: 2,
  },
  whereText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  trapBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  trapText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
  },
  odorlessCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 6,
    marginTop: 2,
  },
  odorlessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 2,
  },
  odorlessTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  odorlessLine: {
    fontSize: 13,
    lineHeight: 19,
  },
});
