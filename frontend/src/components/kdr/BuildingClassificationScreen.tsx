import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const HEIGHT_BLUE = '#1565C0';
const ZL_RED = '#C62828';

interface HeightGroupSpec {
  id: string;
  code: string;
  label: string;
  accent: string;
  residential: string;
  other: string;
  note?: string;
}

const HEIGHT_GROUPS: readonly HeightGroupSpec[] = [
  {
    id: 'h_n',
    code: 'N',
    label: 'Budynki niskie',
    accent: '#2E7D32',
    residential: 'do 4 kondygnacji nadziemnych włącznie',
    other: 'do 12 m włącznie nad poziomem przylegającego terenu',
  },
  {
    id: 'h_sw',
    code: 'SW',
    label: 'Budynki średniowysokie',
    accent: '#1565C0',
    residential: 'ponad 4 do 9 kondygnacji nadziemnych włącznie',
    other: 'ponad 12 m do 25 m włącznie nad poziomem przylegającego terenu',
  },
  {
    id: 'h_w',
    code: 'W',
    label: 'Budynki wysokie',
    accent: '#E65100',
    residential: 'ponad 9 do 18 kondygnacji nadziemnych włącznie',
    other: 'ponad 25 m do 55 m włącznie nad poziomem przylegającego terenu',
    note: 'Z uwzględnieniem górnego limitu 55 m — jeśli budynek mieszkalny do 18 kondygnacji przekracza 55 m, należy już do grupy WW.',
  },
  {
    id: 'h_ww',
    code: 'WW',
    label: 'Budynki wysokościowe',
    accent: '#C62828',
    residential: 'powyżej 55 m nad poziomem przylegającego terenu',
    other: 'powyżej 55 m nad poziomem przylegającego terenu',
    note: 'Niezależnie od liczby kondygnacji — przekroczenie 55 m zawsze kwalifikuje budynek jako wysokościowy (WW).',
  },
];

interface ZlCategorySpec {
  id: string;
  code: string;
  shortTitle: string;
  accent: string;
  definition: string;
  examplesLabel: string;
  examples: string;
  note?: string;
}

const ZL_CATEGORIES: readonly ZlCategorySpec[] = [
  {
    id: 'zl_1',
    code: 'ZL I',
    shortTitle: 'Ponad 50 osób (niestałych użytkowników)',
    accent: '#D32F2F',
    definition:
      'Zawierające pomieszczenie przeznaczone do jednoczesnego przebywania więcej niż 50 osób niebędących jego stałymi użytkownikami, a nieprzeznaczone przede wszystkim do użytku ludzi o ograniczonej zdolności poruszania się.',
    examplesLabel: 'Przykłady (dydaktyczne):',
    examples: 'teatry, kina, hale widowiskowo-sportowe, duże obiekty handlowe.',
  },
  {
    id: 'zl_2',
    code: 'ZL II',
    shortTitle: 'Osoby o ograniczonej zdolności poruszania się',
    accent: '#AD1457',
    definition:
      'Przeznaczone przede wszystkim do użytku ludzi o ograniczonej zdolności poruszania się.',
    examplesLabel: 'Przykłady (z rozporządzenia):',
    examples: 'szpitale, żłobki, przedszkola, domy dla osób starszych, hospicja.',
  },
  {
    id: 'zl_3',
    code: 'ZL III',
    shortTitle: 'Użyteczności publicznej',
    accent: '#1565C0',
    definition: 'Użyteczności publicznej niezakwalifikowane do ZL I i ZL II.',
    examplesLabel: 'Przykłady (dydaktyczne):',
    examples: 'biurowce, urzędy, szkoły, przychodnie.',
  },
  {
    id: 'zl_4',
    code: 'ZL IV',
    shortTitle: 'Mieszkalne',
    accent: '#2E7D32',
    definition: 'Mieszkalne.',
    examplesLabel: 'Przykłady (dydaktyczne):',
    examples: 'domy jednorodzinne, budynki wielorodzinne (bloki mieszkalne).',
  },
  {
    id: 'zl_5',
    code: 'ZL V',
    shortTitle: 'Zamieszkania zbiorowego',
    accent: '#E65100',
    definition: 'Zamieszkania zbiorowego.',
    examplesLabel: 'Przykłady (dydaktyczne):',
    examples: 'hotele, motele, pensjonaty, domy wypoczynkowe, internaty.',
    note: 'Zmiana w WT 2026 (§ 220 ust. 2 pkt 5): wykreślono dawny dopisek „niezakwalifikowane do ZL I i ZL II” — przy łączeniu kategorii w jednej strefie obiekt musi spełniać wymagania dla każdej z nich (z wyjątkami dla ZL V).',
  },
];

export function BuildingClassificationScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const palette = {
    heightHeaderBg: isDark ? 'rgba(21, 101, 192, 0.20)' : '#E3F2FD',
    heightBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    heightTitle: isDark ? '#90CAF9' : '#0D47A1',
    zlHeaderBg: isDark ? 'rgba(198, 40, 40, 0.20)' : '#FFEBEE',
    zlBorder: isDark ? 'rgba(239, 83, 80, 0.45)' : '#EF9A9A',
    zlTitle: isDark ? '#FF8A80' : '#B71C1C',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnHeading: isDark ? '#FFE082' : '#7A4F01',
    noteBg: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.035)',
  };

  return (
    <View style={styles.container}>
      {/* SEKCJA 1: PODZIAŁ ZE WZGLĘDU NA WYSOKOŚĆ (§ 8 ust. 1 WT 2026) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: palette.heightBorder },
        ]}
      >
        <View
          style={[
            styles.sectionHeader,
            { backgroundColor: palette.heightHeaderBg, borderBottomColor: palette.heightBorder },
          ]}
        >
          <Ionicons name="business" size={20} color={HEIGHT_BLUE} />
          <Text style={[styles.sectionTitle, { color: palette.heightTitle }]}>
            WEDŁUG WYSOKOŚCI — § 8 UST. 1 (KLIKNIJ, ABY ROZWINĄĆ)
          </Text>
        </View>

        <View style={styles.listBody}>
          {HEIGHT_GROUPS.map((item) => {
            const expanded = Boolean(openIds[item.id]);
            return (
              <View
                key={item.id}
                style={[
                  styles.accordionItem,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderLeftColor: item.accent,
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => toggleItem(item.id)}
                  style={styles.accordionHeader}
                >
                  <View style={[styles.codeBadge, { backgroundColor: item.accent }]}>
                    <Text style={styles.codeBadgeText}>{item.code}</Text>
                  </View>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{item.label}</Text>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>

                {expanded && (
                  <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                    <View
                      style={[
                        styles.paramBlock,
                        { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                      ]}
                    >
                      <Text style={[styles.paramLabel, { color: colors.textSecondary }]}>
                        Budynki mieszkalne
                      </Text>
                      <Text style={[styles.paramValue, { color: item.accent }]}>
                        {item.residential}
                      </Text>
                    </View>
                    <View style={styles.paramBlock}>
                      <Text style={[styles.paramLabel, { color: colors.textSecondary }]}>
                        Pozostałe budynki
                      </Text>
                      <Text style={[styles.paramValue, { color: colors.text }]}>{item.other}</Text>
                    </View>
                    {item.note && (
                      <View
                        style={[
                          styles.inlineNoteBox,
                          { backgroundColor: palette.noteBg, borderColor: colors.border },
                        ]}
                      >
                        <Ionicons name="information-circle-outline" size={16} color={colors.textSecondary} />
                        <Text style={[styles.inlineNoteText, { color: colors.textSecondary }]}>
                          {item.note}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* SEKCJA 2: KATEGORIE ZAGROŻENIA LUDZI — ZL (§ 220 ust. 2 WT 2026) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: palette.zlBorder },
        ]}
      >
        <View
          style={[
            styles.sectionHeader,
            { backgroundColor: palette.zlHeaderBg, borderBottomColor: palette.zlBorder },
          ]}
        >
          <Ionicons name="people" size={20} color={ZL_RED} />
          <Text style={[styles.sectionTitle, { color: palette.zlTitle }]}>
            KATEGORIE ZAGROŻENIA LUDZI — ZL (§ 220 UST. 2)
          </Text>
        </View>

        <View style={styles.listBody}>
          {ZL_CATEGORIES.map((item) => {
            const expanded = Boolean(openIds[item.id]);
            return (
              <View
                key={item.id}
                style={[
                  styles.accordionItem,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    borderLeftColor: item.accent,
                  },
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => toggleItem(item.id)}
                  style={styles.accordionHeader}
                >
                  <View style={[styles.codeBadge, { backgroundColor: item.accent }]}>
                    <Text style={styles.codeBadgeText}>{item.code}</Text>
                  </View>
                  <Text style={[styles.itemTitle, { color: colors.text }]}>{item.shortTitle}</Text>
                  <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>

                {expanded && (
                  <View style={[styles.accordionBody, { borderTopColor: colors.border }]}>
                    <Text style={[styles.descText, { color: colors.text }]}>{item.definition}</Text>
                    <Text style={[styles.examplesText, { color: colors.textSecondary }]}>
                      <Text style={[styles.boldText, { color: colors.text }]}>
                        {item.examplesLabel}{' '}
                      </Text>
                      {item.examples}
                    </Text>
                    {item.note && (
                      <View
                        style={[
                          styles.inlineNoteBox,
                          { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
                        ]}
                      >
                        <Ionicons name="alert-circle" size={16} color={palette.warnHeading} />
                        <Text style={[styles.inlineNoteText, { color: palette.warnHeading }]}>
                          {item.note}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* WAŻNE SZCZEGÓŁY W PRAKTYCE (WT 2026 i KSRG 2026) */}
      <View
        style={[
          styles.warnCard,
          { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
        ]}
      >
        <View style={styles.warnHeader}>
          <Ionicons name="alert-circle" size={20} color={palette.warnHeading} />
          <Text style={[styles.warnTitle, { color: palette.warnHeading }]}>
            WAŻNE SZCZEGÓŁY W PRAKTYCE (WT 2026 I KSRG 2026)
          </Text>
        </View>

        <View style={styles.warnList}>
          <WarnBullet
            accent={palette.warnHeading}
            textColor={colors.text}
            bold="Kondygnacje nadziemne i limit 55 m: "
            rest="w budynkach mieszkalnych liczą się wyłącznie kondygnacje nadziemne, a przekroczenie 55 m zawsze oznacza budynek wysokościowy (WW) niezależnie od liczby kondygnacji."
          />
          <WarnBullet
            accent={palette.warnHeading}
            textColor={colors.text}
            bold="Pomiar poziomu terenu (§ 8 ust. 2 WT 2026): "
            rest="wysokość określa się nad poziomem przylegającego terenu (średnia wysokość projektowanego terenu przy kondygnacji)."
          />
          <WarnBullet
            accent={palette.warnHeading}
            textColor={colors.text}
            bold="Informacja ze zdarzenia (KSRG 2026, Zał. nr 5 pkt 30): "
            rest="w rubryce Rodzaj budynku stosuje się uproszczone progi metrowe: niski do 12 m, średniowysoki 12–25 m, wysoki 25–55 m i wysokościowy powyżej 55 m."
          />
        </View>
      </View>

      {/* Podstawa prawna małym drukiem na dole */}
      <Text style={[styles.footnote, { color: colors.textSecondary }]}>
        Wartości pochodzą z Rozporządzenia Ministra Finansów i Gospodarki z dnia 20 listopada 2026
        r. w sprawie warunków technicznych, jakim powinny odpowiadać budynki i ich usytuowanie, oraz
        warunków technicznych użytkowania budynków mieszkalnych (Dz. U. z 2026 r. poz. 1579; § 8
        ust. 1 i § 220 ust. 2) oraz Rozporządzenia MSWiA z dnia 24 czerwca 2026 r. w sprawie
        szczegółowej organizacji KSRG (Załącznik nr 5, pkt 30).
      </Text>
    </View>
  );
}

function WarnBullet({
  accent,
  textColor,
  bold,
  rest,
}: {
  accent: string;
  textColor: string;
  bold: string;
  rest: string;
}) {
  return (
    <View style={styles.warnBulletRow}>
      <Text style={[styles.warnBulletDot, { color: accent }]}>•</Text>
      <Text style={[styles.warnBulletText, { color: textColor }]}>
        <Text style={styles.boldText}>{bold}</Text>
        {rest}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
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
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  listBody: {
    padding: 10,
    gap: 8,
  },
  accordionItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  codeBadge: {
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 50,
    alignItems: 'center',
  },
  codeBadgeText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  itemTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 19.5,
  },
  accordionBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  paramBlock: {
    paddingBottom: 6,
    gap: 2,
  },
  paramLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  paramValue: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 19.5,
  },
  descText: {
    fontSize: 13.6,
    lineHeight: 20,
  },
  examplesText: {
    fontSize: 12.8,
    lineHeight: 18.5,
  },
  inlineNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  inlineNoteText: {
    flex: 1,
    fontSize: 12.3,
    lineHeight: 17.5,
    fontWeight: '600',
  },
  warnCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  warnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  warnTitle: {
    flex: 1,
    fontSize: 12.8,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  warnList: {
    gap: 7,
  },
  warnBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  warnBulletDot: {
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '900',
  },
  warnBulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  boldText: {
    fontWeight: '800',
  },
  footnote: {
    fontSize: 11.5,
    lineHeight: 16.5,
    fontStyle: 'italic',
  },
});
