import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const LPR_CYAN = '#00838F';
const DANGER_RED = '#D32F2F';
const WARN_ORANGE = '#E65100';
const INFO_BLUE = '#1565C0';

interface QuickStat {
  label: string;
  value: string;
  sub: string;
  accent: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const QUICK_STATS: readonly QuickStat[] = [
  {
    label: 'Lądowisko DZIEŃ',
    value: '25 × 25 m',
    sub: 'EC135 / H135 (min.)',
    accent: INFO_BLUE,
    icon: 'sunny-outline',
  },
  {
    label: 'Lądowisko NOC',
    value: '50 × 25 m',
    sub: '50 m w osi podejścia',
    accent: LPR_CYAN,
    icon: 'moon-outline',
  },
  {
    label: 'Osoby postronne',
    value: 'min. 30 m',
    sub: 'od krawędzi lądowiska',
    accent: DANGER_RED,
    icon: 'people-outline',
  },
  {
    label: 'Łączność LPR',
    value: 'KSWL U02',
    sub: '149,900 MHz',
    accent: WARN_ORANGE,
    icon: 'radio-outline',
  },
];

interface ReminderPoint {
  num: string;
  headline: string;
  details: string;
  critical?: boolean;
}

const SITE_POINTS: readonly ReminderPoint[] = [
  {
    num: '1',
    headline: 'Wymiary: 25 × 25 m w dzień · 50 × 25 m w nocy',
    details:
      'Minimalny prostokąt wolny od przeszkód dla śmigłowca EC135 / H135. W nocy dłuższy bok (50 m) wyznaczaj wzdłuż osi podejścia i startu.',
  },
  {
    num: '2',
    headline: 'Płaska, zwarta nawierzchnia — pylący teren zroś wodą',
    details:
      'Bez nierówności, wystających kamieni i luźnego żwiru/piasku (mogą zranić ludzi lub uszkodzić wirnik/silnik). W okresie mrozów unikaj polewania, by nie utworzyć lodowiska.',
  },
  {
    num: '3',
    headline: 'Maksymalne nachylenie terenu: 1 m na 12 m (ok. 6°)',
    details:
      'Jeśli różnica poziomów na odcinku 12 metrów przekracza 1 metr, teren jest zbyt pochyły do bezpiecznego przyziemienia.',
  },
  {
    num: '4',
    headline: 'Teren czysty — szczególna uwaga na przewody napowietrzne!',
    details:
      'Usuń z płyty ludzi, pojazdy, zwierzęta i luźne przedmioty (folie NRC, pachołki, taśmy, namioty — podmuch wirnika zamienia je w pociski). Zawsze sprawdzaj słupy i druty energetyczne/telefoniczne — z powietrza są niemal niewidoczne!',
    critical: true,
  },
  {
    num: '5',
    headline: 'Droga: prosty, widoczny odcinek — ruch wstrzymany w obu kierunkach',
    details:
      'Wybierz prosty odcinek z dala od zakrętów, łuków, latarni i linii napowietrznych. Na drogach dwujezdniowych / autostradach wstrzymaj ruch na obu jezdniach.',
  },
  {
    num: '6',
    headline: 'Ścieżka podejścia 1:6 (na 60 m max 10 m wysokości)',
    details:
      'W osi lądowania i startu zapewnij wolny korytarz w stosunku 1:6 — w odległości 60 m od krawędzi lądowiska przeszkody (drzewa, budynki, linie) nie mogą być wyższe niż 10 m.',
  },
  {
    num: '7',
    headline: 'Przeszkody boczne 1:2 (na 2 m max 1 m wysokości)',
    details:
      'Po bokach lądowiska zachowaj odstęp w stosunku 1:2 — w odległości 2 m od krawędzi przeszkoda nie może być wyższa niż 1 m.',
  },
  {
    num: '8',
    headline: 'Ostateczną decyzję zawsze podejmuje pilot śmigłowca',
    details:
      'Straż proponuje i zabezpiecza najlepsze dostępne miejsce, ale o przyziemieniu lub zmianie lokalizacji decyduje dowódca statku powietrznego.',
  },
];

const OPS_POINTS: readonly ReminderPoint[] = [
  {
    num: '9',
    headline: 'Noc i noktowizja (NVG): NIE oślepiaj pilota!',
    details:
      'Przy lotach w noktowizji (NVG) nie oświetlaj płyty — wystarczą światła błyskowe pojazdu. BEZWZGLĘDNY ZAKAZ kierowania świateł drogowych („długich”), masztów oświetleniowych, szperaczy i latarek w stronę śmigłowca. W nocy maszyna wykonuje zazwyczaj 2 przeloty inspekcyjne (4–6 min).',
    critical: true,
  },
  {
    num: '10',
    headline: 'Łączność radiowa: kanał KSWL U02 (149,900 MHz)',
    details:
      'Jeśli nie znasz numeru kryptonimu („Ratownik XX”), użyj wywołania „Śmigłowiec Ratowniczy”. Przekaż zwięźle: przeszkody (zwłaszcza druty!), kierunek wiatru, rodzaj nawierzchni oraz gotowość lądowiska.',
  },
  {
    num: '11',
    headline: 'Zabezpieczenie obwodu: postronni min. 30 m, strażacy w narożnikach',
    details:
      'Osoby postronne i zbędne pojazdy odsuń na min. 30 m. Strażacy zabezpieczający narożniki stoją twarzą na zewnątrz (pilnują dostępu), w zapiętych hełmach i okularach ochronnych (pył!).',
  },
  {
    num: '12',
    headline: 'Zakaz podchodzenia przy kręcącym się wirniku (lampy beacon)',
    details:
      'Podchodź WYŁĄCZNIE po zatrzymaniu wirnika lub na wyraźny znak załogi LPR. Zbliżaj się lekko pochylony, z przodu lub z boku (w polu widzenia pilota) — NIGDY od strony ogona (wirnika ogonowego) ani od wyższej strony zbocza.',
    critical: true,
  },
];

export function LprLandingGuideScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const palette = {
    criticalBg: isDark ? 'rgba(211, 47, 47, 0.16)' : '#FFEBEE',
    criticalBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    criticalTitle: isDark ? '#FF8A80' : '#B71C1C',
  };

  return (
    <View style={styles.container}>
      {/* 4 kafelki szybkiego przypomnienia */}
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
              <Ionicons name={stat.icon} size={15} color={stat.accent} />
              <Text style={[styles.statLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {stat.label}
              </Text>
            </View>
            <Text style={[styles.statValue, { color: stat.accent }]}>{stat.value}</Text>
            <Text style={[styles.statSub, { color: colors.textSecondary }]}>{stat.sub}</Text>
          </View>
        ))}
      </View>

      {/* SEKCJA 1: Wymagania miejsca lądowania */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="airplane-outline" size={20} color={LPR_CYAN} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            WYBÓR I WYMIARY LĄDOWISKA (CHECKLISTA KDR)
          </Text>
        </View>
        <View style={styles.pointsWrap}>
          {SITE_POINTS.map((pt) => (
            <PointCard key={pt.num} point={pt} accent={LPR_CYAN} colors={colors} palette={palette} />
          ))}
        </View>
      </View>

      {/* SEKCJA 2: Zabezpieczenie, noc (NVG), łączność i podejście */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="shield-checkmark-outline" size={20} color={DANGER_RED} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            ZABEZPIECZENIE, NOC (NVG), ŁĄCZNOŚĆ I PODEJŚCIE
          </Text>
        </View>
        <View style={styles.pointsWrap}>
          {OPS_POINTS.map((pt) => (
            <PointCard
              key={pt.num}
              point={pt}
              accent={WARN_ORANGE}
              colors={colors}
              palette={palette}
            />
          ))}
        </View>
      </View>

      <Text style={[styles.footnote, { color: colors.textSecondary }]}>
        Opracowano na podstawie zasad współdziałania SP ZOZ LPR z jednostkami KSRG (śmigłowce
        EC135 / H135).
      </Text>
    </View>
  );
}

function PointCard({
  point,
  accent,
  colors,
  palette,
}: {
  point: ReminderPoint;
  accent: string;
  colors: { card: string; border: string; text: string; textSecondary: string };
  palette: { criticalBg: string; criticalBorder: string; criticalTitle: string };
}) {
  const isCritical = Boolean(point.critical);
  return (
    <View
      style={[
        styles.pointBox,
        {
          backgroundColor: isCritical ? palette.criticalBg : colors.card,
          borderColor: isCritical ? palette.criticalBorder : colors.border,
        },
      ]}
    >
      <View
        style={[
          styles.numBadge,
          { backgroundColor: isCritical ? DANGER_RED : accent },
        ]}
      >
        <Text style={styles.numBadgeText}>{point.num}</Text>
      </View>
      <View style={styles.pointTextCol}>
        <Text
          style={[
            styles.pointHeadline,
            { color: isCritical ? palette.criticalTitle : colors.text },
          ]}
        >
          {point.headline}
        </Text>
        <Text style={[styles.pointDetails, { color: colors.textSecondary }]}>
          {point.details}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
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
    paddingVertical: 9,
    gap: 2,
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
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  pointsWrap: {
    padding: 10,
    gap: 9,
  },
  pointBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 10,
    borderWidth: 1,
    padding: 10,
  },
  numBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  numBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  pointTextCol: {
    flex: 1,
    gap: 4,
  },
  pointHeadline: {
    fontSize: 15.5,
    fontWeight: '900',
    lineHeight: 20.5,
  },
  pointDetails: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  footnote: {
    fontSize: 11.5,
    lineHeight: 16,
    fontStyle: 'italic',
  },
});
