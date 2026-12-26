import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const KDR_BROWN = '#6D4C41';
const KDR_ACCENT = '#C8102E';

interface SubPoint {
  letter: string;
  text: string;
}

interface NumberedPoint {
  num: string;
  text: string;
  subPoints?: readonly SubPoint[];
}

const PARAGRAPH_1_POINTS: readonly NumberedPoint[] = [
  {
    num: '1)',
    text: 'ewakuacji ludzi z rejonu objętego działaniem ratowniczym w przypadku zagrożenia życia i zdrowia, w szczególności gdy:',
    subPoints: [
      { letter: 'a)', text: 'istnieje możliwość powstania paniki,' },
      { letter: 'b)', text: 'przewidywany rozwój zdarzeń może spowodować odcięcie drogi ewakuacyjnej,' },
    ],
  },
  {
    num: '2)',
    text: 'zakazu przebywania w rejonie objętym działaniem ratowniczym osób postronnych oraz utrudniających prowadzenie działania ratowniczego,',
  },
  {
    num: '3)',
    text: 'ewakuacji mienia, w szczególności gdy:',
    subPoints: [
      { letter: 'a)', text: 'istnieje możliwość rozprzestrzenienia się pożaru lub innego zagrożenia,' },
      { letter: 'b)', text: 'usytuowanie mienia utrudnia prowadzenie działania ratowniczego,' },
    ],
  },
  {
    num: '4)',
    text: 'prac wyburzeniowych oraz rozbiórkowych, w szczególności w sytuacjach:',
    subPoints: [
      { letter: 'a)', text: 'zagrożenia ludzi, zwierząt lub mienia,' },
      { letter: 'b)', text: 'potrzeby dotarcia do źródeł zagrożenia w celu jego rozpoznania oraz ograniczenia wzrostu,' },
      { letter: 'c)', text: 'potrzeby użycia środków gaśniczych i neutralizatorów oraz odprowadzenia substancji toksycznych,' },
      { letter: 'd)', text: 'potrzeby zapewnienia dróg dojścia i ewakuacji,' },
    ],
  },
  {
    num: '5)',
    text: 'wstrzymania komunikacji w ruchu lądowym, w szczególności w celu:',
    subPoints: [
      { letter: 'a)', text: 'zapewnienia właściwego ustawienia i eksploatacji sprzętu ratowniczego,' },
      { letter: 'b)', text: 'zapewnienia dróg komunikacyjnych na potrzeby działania ratowniczego,' },
      { letter: 'c)', text: 'eliminacji zagrożeń powodowanych przez środki komunikacji,' },
      { letter: 'd)', text: 'realizacji zadań określonych w pkt 1-4,' },
    ],
  },
  {
    num: '6)',
    text: 'przejęcia w użytkowanie, na czas niezbędny do działania ratowniczego, pojazdów, środków technicznych i innych przedmiotów, a także ujęć wody, środków gaśniczych oraz nieruchomości przydatnych w działaniu ratowniczym, z wyjątkiem przypadków określonych w art. 24 ustawy z dnia 24 sierpnia 1991 r. o ochronie przeciwpożarowej (Dz. U. Nr 81, poz. 351),',
  },
  {
    num: '7)',
    text: 'odstąpienia od zasad działania uznanych powszechnie za bezpieczne, z zachowaniem wszelkich dostępnych w danych warunkach zabezpieczeń, jeżeli w ocenie kierującego działaniem ratowniczym, dokonanej w miejscu i czasie zdarzenia, istnieje prawdopodobieństwo uratowania życia ludzkiego, w szczególności w przypadkach, gdy:',
    subPoints: [
      { letter: 'a)', text: 'z powodu braku specjalistycznego sprzętu zachodzi konieczność zastosowania sprzętu zastępczego,' },
      { letter: 'b)', text: 'fizyczne możliwości ratownika mogą zastąpić brak możliwości użycia właściwego sprzętu,' },
      { letter: 'c)', text: 'jest możliwe wykonanie określonej czynności przez osobę zgłaszającą się dobrowolnie.' },
    ],
  },
];

const PARAGRAPH_3_1_POINTS: readonly NumberedPoint[] = [
  {
    num: '1)',
    text: 'do skorzystania z uprawnień określonych w § 1 ust. 1 pkt 1-5 wystarczające jest wydanie ustnego polecenia, które należy potwierdzić na piśmie na żądanie zainteresowanego,',
  },
  {
    num: '2)',
    text: 'przejęcie w użytkowanie, na czas niezbędny do działania ratowniczego, nieruchomości, środków i przedmiotów, o których mowa w § 1 ust. 1 pkt 6, wymaga wydania pokwitowania określającego istotne cechy przejętego mienia; pokwitowanie podlega zwrotowi przy zwrocie mienia, a w razie potrzeby sporządza się protokół zniszczenia lub uszkodzenia mienia.',
  },
];

const PARAGRAPH_3_2_POINTS: readonly NumberedPoint[] = [
  {
    num: '1)',
    text: 'imię, nazwisko i stopień służbowy kierującego działaniem ratowniczym, a także określenie jego jednostki organizacyjnej,',
  },
  {
    num: '2)',
    text: 'imię i nazwisko lub nazwę posiadacza mienia,',
  },
  {
    num: '3)',
    text: 'datę i godzinę przejęcia mienia, a w odniesieniu do pojazdu - także markę, numer rejestracyjny oraz wskazanie licznika zainstalowanego w pojeździe,',
  },
  {
    num: '4)',
    text: 'opis stanu przejmowanego mienia,',
  },
  {
    num: '5)',
    text: 'określenie miejsca i w miarę możliwości terminu zwrotu mienia,',
  },
  {
    num: '6)',
    text: 'podpisy kierującego działaniem ratowniczym oraz posiadacza mienia.',
  },
];

const PARAGRAPH_4_2_POINTS: readonly NumberedPoint[] = [
  {
    num: '1)',
    text: 'imię, nazwisko i stopień służbowy kierującego działaniem ratowniczym, a także określenie jego jednostki organizacyjnej,',
  },
  {
    num: '2)',
    text: 'określenie uprawnienia, z którego skorzystano,',
  },
  {
    num: '3)',
    text: 'szczegółowy opis wydarzeń uzasadniających skorzystanie z uprawnienia,',
  },
  {
    num: '4)',
    text: 'dane osób, od których kierujący działaniem ratowniczym zażądał udzielenia pomocy,',
  },
  {
    num: '5)',
    text: 'określenie ewentualnego uszczerbku na zdrowiu osób ewakuowanych albo udzielających pomocy lub opis szkody materialnej w udostępnionym mieniu,',
  },
  {
    num: '6)',
    text: 'podpis sporządzającego raport.',
  },
];

export function KdrRightsScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const headerBg = isDark ? 'rgba(109, 76, 65, 0.28)' : '#EFEBE9';
  const headerBorder = isDark ? 'rgba(161, 136, 127, 0.5)' : '#BCAAA4';
  const paragraphHeaderBg = isDark ? 'rgba(200, 16, 46, 0.16)' : '#FFF5F5';
  const paragraphBorder = isDark ? 'rgba(239, 83, 80, 0.35)' : '#FFCDD2';

  return (
    <View style={styles.container}>
      {/* Nagłówek aktu prawnego */}
      <View
        style={[
          styles.actHeaderCard,
          { backgroundColor: headerBg, borderColor: headerBorder },
        ]}
      >
        <View style={styles.actTitleRow}>
          <Ionicons name="document-text-outline" size={20} color={isDark ? '#D7CCC8' : KDR_BROWN} />
          <Text style={[styles.actMainTitle, { color: colors.text }]}>
            ROZPORZĄDZENIE RADY MINISTRÓW
          </Text>
        </View>
        <Text style={[styles.actDate, { color: colors.text }]}>z dnia 4 lipca 1992 r.</Text>
        <Text style={[styles.actSubtitle, { color: colors.text }]}>
          w sprawie zakresu i trybu korzystania z praw przez kierującego działaniem ratowniczym.
        </Text>
        <View style={[styles.actDivider, { backgroundColor: headerBorder }]} />
        <Text style={[styles.actPreamble, { color: colors.textSecondary }]}>
          Na podstawie art. 25 ust. 4 ustawy z dnia 24 sierpnia 1991 r. o ochronie przeciwpożarowej
          (Dz. U. Nr 81, poz. 351) oraz art. 21 ust. 4 ustawy z dnia 24 sierpnia 1991 r. o
          Państwowej Straży Pożarnej (Dz. U. Nr 88, poz. 400 i z 1992 r. Nr 21, poz. 86) zarządza
          się, co następuje:
        </Text>
      </View>

      {/* § 1 */}
      <View
        style={[
          styles.paragraphCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.paragraphHeader,
            { backgroundColor: paragraphHeaderBg, borderBottomColor: paragraphBorder },
          ]}
        >
          <View style={styles.paragraphBadge}>
            <Text style={styles.paragraphBadgeText}>§ 1</Text>
          </View>
          <Text style={[styles.paragraphHeaderTitle, { color: colors.text }]}>
            Zarządzenia kierującego działaniem ratowniczym
          </Text>
        </View>

        <View style={styles.paragraphBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 1. 1. </Text>
            Kierujący akcją ratowniczą lub innym działaniem ratowniczym prowadzonym przez jednostki
            ochrony przeciwpożarowej jest uprawniony do zarządzenia:
          </Text>

          <PointList points={PARAGRAPH_1_POINTS} colors={colors} />

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            Zarządzenia kierującego działaniem ratowniczym, o którym mowa w ust. 1, są decyzjami,
            którym może być nadany rygor natychmiastowej wykonalności, w trybie przepisów Kodeksu
            postępowania administracyjnego.
          </Text>
        </View>
      </View>

      {/* § 2 */}
      <View
        style={[
          styles.paragraphCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.paragraphHeader,
            { backgroundColor: paragraphHeaderBg, borderBottomColor: paragraphBorder },
          ]}
        >
          <View style={styles.paragraphBadge}>
            <Text style={styles.paragraphBadgeText}>§ 2</Text>
          </View>
          <Text style={[styles.paragraphHeaderTitle, { color: colors.text }]}>
            Żądanie niezbędnej pomocy i okazanie legitymacji
          </Text>
        </View>

        <View style={styles.paragraphBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 2. 1. </Text>
            Kierujący działaniem ratowniczym jest uprawniony do żądania niezbędnej pomocy od
            instytucji państwowych, jednostek gospodarczych i organizacji społecznych oraz od
            obywateli.
          </Text>

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            Udzielenie pomocy, o której mowa w ust. 1, może polegać na współdziałaniu w realizacji
            zadań wymienionych w § 1 ust. 1 pkt 1-5, udostępnieniu nieruchomości, środków i
            przedmiotów, o których mowa w § 1 ust. 1 pkt 6, albo na bezpośrednim wykonaniu
            wskazanych czynności.
          </Text>

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>3. </Text>
            Kierujący działaniem ratowniczym, zwracając się z żądaniem o udzielenie pomocy przez
            instytucje państwowe, jednostkę gospodarczą, organizację społeczną, a także obywatela,
            jest obowiązany okazać legitymację służbową albo legitymację stwierdzającą członkostwo
            lub zatrudnienie w jednostce ochrony przeciwpożarowej.
          </Text>
        </View>
      </View>

      {/* § 3 */}
      <View
        style={[
          styles.paragraphCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.paragraphHeader,
            { backgroundColor: paragraphHeaderBg, borderBottomColor: paragraphBorder },
          ]}
        >
          <View style={styles.paragraphBadge}>
            <Text style={styles.paragraphBadgeText}>§ 3</Text>
          </View>
          <Text style={[styles.paragraphHeaderTitle, { color: colors.text }]}>
            Stan wyższej konieczności i pokwitowanie
          </Text>
        </View>

        <View style={styles.paragraphBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 3. 1. </Text>
            Realizacja uprawnień określonych w § 1 i 2 następuje wyłącznie w okolicznościach
            uzasadnionych stanem wyższej konieczności, przy czym:
          </Text>

          <PointList points={PARAGRAPH_3_1_POINTS} colors={colors} />

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            Pokwitowanie powinno zawierać:
          </Text>

          <PointList points={PARAGRAPH_3_2_POINTS} colors={colors} />

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>3. </Text>
            W przypadkach szczególnie uzasadnionych koniecznością natychmiastowego podjęcia
            czynności, kierujący działaniem ratowniczym może odstąpić od wydania pokwitowania,
            poprzestając na ustnym poinformowaniu posiadacza mienia o danych określonych w ust. 2
            pkt 1 i 4.
          </Text>
        </View>
      </View>

      {/* § 4 */}
      <View
        style={[
          styles.paragraphCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.paragraphHeader,
            { backgroundColor: paragraphHeaderBg, borderBottomColor: paragraphBorder },
          ]}
        >
          <View style={styles.paragraphBadge}>
            <Text style={styles.paragraphBadgeText}>§ 4</Text>
          </View>
          <Text style={[styles.paragraphHeaderTitle, { color: colors.text }]}>
            Raport do przełożonego
          </Text>
        </View>

        <View style={styles.paragraphBody}>
          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>§ 4. 1. </Text>
            O każdym wypadku skorzystania z uprawnień określonych w rozporządzeniu kierujący
            działaniem ratowniczym informuje w raporcie swojego przełożonego.
          </Text>

          <View style={[styles.subsectionDivider, { backgroundColor: colors.border }]} />

          <Text style={[styles.clauseText, { color: colors.text }]}>
            <Text style={styles.boldText}>2. </Text>
            Raport, o którym mowa w ust. 1, powinien zawierać:
          </Text>

          <PointList points={PARAGRAPH_4_2_POINTS} colors={colors} />
        </View>
      </View>
    </View>
  );
}

function PointList({
  points,
  colors,
}: {
  points: readonly NumberedPoint[];
  colors: { text: string; textSecondary: string; border: string; card: string };
}) {
  return (
    <View style={styles.pointsList}>
      {points.map((pt) => (
        <View key={pt.num} style={styles.pointBlock}>
          <View style={styles.pointRow}>
            <Text style={[styles.pointNum, { color: KDR_ACCENT }]}>{pt.num}</Text>
            <Text style={[styles.pointText, { color: colors.text }]}>{pt.text}</Text>
          </View>
          {pt.subPoints && pt.subPoints.length > 0 && (
            <View style={styles.subPointsList}>
              {pt.subPoints.map((sub) => (
                <View key={`${pt.num}-${sub.letter}`} style={styles.subPointRow}>
                  <Text style={[styles.subPointLetter, { color: colors.textSecondary }]}>
                    {sub.letter}
                  </Text>
                  <Text style={[styles.subPointText, { color: colors.text }]}>{sub.text}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  actHeaderCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 13,
    gap: 5,
  },
  actTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actMainTitle: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
    textAlign: 'center',
  },
  actDate: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  actSubtitle: {
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 19,
  },
  actDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
  },
  actPreamble: {
    fontSize: 12.2,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  paragraphCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  paragraphHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  paragraphBadge: {
    backgroundColor: KDR_ACCENT,
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3,
    minWidth: 42,
    alignItems: 'center',
  },
  paragraphBadgeText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  paragraphHeaderTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
    lineHeight: 18,
  },
  paragraphBody: {
    padding: 12,
    gap: 10,
  },
  clauseText: {
    fontSize: 13.8,
    lineHeight: 20.5,
  },
  boldText: {
    fontWeight: '800',
  },
  subsectionDivider: {
    height: StyleSheet.hairlineWidth,
  },
  pointsList: {
    gap: 8,
    paddingLeft: 4,
  },
  pointBlock: {
    gap: 4,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  pointNum: {
    fontSize: 13.8,
    fontWeight: '900',
    minWidth: 22,
    lineHeight: 20,
  },
  pointText: {
    flex: 1,
    fontSize: 13.6,
    lineHeight: 20,
  },
  subPointsList: {
    paddingLeft: 29,
    gap: 4,
  },
  subPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  subPointLetter: {
    fontSize: 13.2,
    fontWeight: '800',
    minWidth: 18,
    lineHeight: 19.5,
  },
  subPointText: {
    flex: 1,
    fontSize: 13.2,
    lineHeight: 19.5,
  },
});
