import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const FIRE_RED = '#D32F2F';
const MZ_BLUE = '#1565C0';

interface FireSizeSpec {
  id: string;
  code: string;
  label: string;
  accent: string;
  area: string;
  volume: string;
  forestArea: string;
  streams: string;
}

const FIRE_SIZES: readonly FireSizeSpec[] = [
  {
    id: 'fire_m',
    code: 'P/M',
    label: 'Mały',
    accent: '#2E7D32',
    area: 'do 70 m²',
    volume: 'do 350 m³',
    forestArea: 'do 1 ha',
    streams: 'do 4 prądów',
  },
  {
    id: 'fire_s',
    code: 'P/Ś',
    label: 'Średni',
    accent: '#EF6C00',
    area: '71 – 300 m²',
    volume: '351 – 1500 m³',
    forestArea: 'powyżej 1 do 10 ha',
    streams: '5 – 12 prądów',
  },
  {
    id: 'fire_d',
    code: 'P/D',
    label: 'Duży',
    accent: '#D84315',
    area: '301 – 1000 m²',
    volume: '1501 – 5000 m³',
    forestArea: 'powyżej 10 do 100 ha',
    streams: '13 – 36 prądów',
  },
  {
    id: 'fire_bd',
    code: 'P/BD',
    label: 'Bardzo duży',
    accent: '#B71C1C',
    area: 'ponad 1000 m²',
    volume: 'ponad 5000 m³',
    forestArea: 'ponad 100 ha',
    streams: 'powyżej 36 prądów',
  },
];

interface MzSizeSpec {
  id: string;
  code: string;
  label: string;
  accent: string;
  description?: string;
  criteria?: readonly { letter: string; text: string }[];
  note?: string;
}

const MZ_SIZES: readonly MzSizeSpec[] = [
  {
    id: 'mz_m',
    code: 'MZ/M',
    label: 'Małe',
    accent: '#1565C0',
    description:
      'Działania bez użycia sprzętu lub ze sprzętem pomiarowym z negatywnym wynikiem. W szczególności: rozpoznanie bez działań; zabezpieczenie prac ppoż.; zabezpieczenie imprez masowych; asysta JOP; współpraca z SOP; inne zdarzenia, gdzie nie były wymagane działania JOP poza zabezpieczeniem miejsca zdarzenia.',
  },
  {
    id: 'mz_l',
    code: 'MZ/L',
    label: 'Lokalne',
    accent: '#00796B',
    criteria: [
      { letter: 'a)', text: 'nie więcej niż 1 ofiara śmiertelna,' },
      { letter: 'b)', text: 'lub nie więcej niż 3 osoby ranne (zabrane lub przekazane do ZRM),' },
      { letter: 'c)', text: 'lub nie więcej niż 4 zastępy (działające jednocześnie).' },
    ],
    note: 'Zawsze jako MZ/L klasyfikuje się także: zabezpieczenie lądowania śmigłowca LPR oraz usunięcie oleju lub innych mediów z jezdni (Zasady SWD PSP 2026).',
  },
  {
    id: 'mz_s',
    code: 'MZ/Ś',
    label: 'Średnie',
    accent: '#E65100',
    criteria: [
      { letter: 'a)', text: 'wystąpiło od 2 do 3 ofiar śmiertelnych,' },
      { letter: 'b)', text: 'lub wystąpiło od 4 do 10 osób rannych (zabranych lub przekazanych do ZRM),' },
      { letter: 'c)', text: 'lub brało udział od 5 do 12 zastępów (działających jednocześnie),' },
      { letter: 'd)', text: 'lub brała udział jedna grupa specjalistyczna.' },
    ],
  },
  {
    id: 'mz_d',
    code: 'MZ/D',
    label: 'Duże',
    accent: '#C62828',
    description:
      'Zbiorowe zagrożenie dla życia, zdrowia, mienia lub środowiska w SiS większych od ŚREDNIEGO, a mniejszych od batalionu (3–5 kompanii).',
  },
  {
    id: 'mz_g',
    code: 'MZ/G',
    label: 'Gigantyczne / klęska żywiołowa',
    accent: '#880E4F',
    description:
      'Zbiorowe zagrożenie dla życia, zdrowia, mienia lub środowiska w SiS co najmniej batalionu (3–5 kompanii).',
  },
];

export function IncidentSizeScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const toggleItem = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const palette = {
    fireHeaderBg: isDark ? 'rgba(211, 47, 47, 0.20)' : '#FFEBEE',
    fireBorder: isDark ? 'rgba(239, 83, 80, 0.45)' : '#EF9A9A',
    fireTitle: isDark ? '#FF8A80' : '#B71C1C',
    mzHeaderBg: isDark ? 'rgba(21, 101, 192, 0.20)' : '#E3F2FD',
    mzBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    mzTitle: isDark ? '#90CAF9' : '#0D47A1',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnHeading: isDark ? '#FFE082' : '#7A4F01',
    noteBg: isDark ? 'rgba(0, 121, 107, 0.18)' : '#E0F2F1',
    noteBorder: isDark ? 'rgba(77, 182, 172, 0.45)' : '#80CBC4',
    noteText: isDark ? '#80CBC4' : '#004D40',
  };

  return (
    <View style={styles.container}>
      {/* SEKCJA 1: POŻARY */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: palette.fireBorder },
        ]}
      >
        <View
          style={[
            styles.sectionHeader,
            { backgroundColor: palette.fireHeaderBg, borderBottomColor: palette.fireBorder },
          ]}
        >
          <Ionicons name="flame" size={20} color={FIRE_RED} />
          <Text style={[styles.sectionTitle, { color: palette.fireTitle }]}>
            POŻARY (KLIKNIJ WIELKOŚĆ, ABY ROZWINĄĆ)
          </Text>
        </View>

        <View style={styles.listBody}>
          {FIRE_SIZES.map((item) => {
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
                    <ParamRow label="Powierzchnia (obiekty)" value={item.area} accent={item.accent} colors={colors} />
                    <ParamRow label="Kubatura" value={item.volume} accent={item.accent} colors={colors} />
                    <ParamRow label="Lasy, uprawy, trawy" value={item.forestArea} accent={item.accent} colors={colors} />
                    <ParamRow label="Prądy gaśnicze" value={item.streams} accent={item.accent} colors={colors} isLast />
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* SEKCJA 2: MIEJSCOWE ZAGROŻENIA (MZ) */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: palette.mzBorder },
        ]}
      >
        <View
          style={[
            styles.sectionHeader,
            { backgroundColor: palette.mzHeaderBg, borderBottomColor: palette.mzBorder },
          ]}
        >
          <Ionicons name="construct" size={20} color={MZ_BLUE} />
          <Text style={[styles.sectionTitle, { color: palette.mzTitle }]}>
            MIEJSCOWE ZAGROŻENIA — MZ (KLIKNIJ, ABY ROZWINĄĆ)
          </Text>
        </View>

        <View style={styles.listBody}>
          {MZ_SIZES.map((item) => {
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
                    {item.description && (
                      <Text style={[styles.descText, { color: colors.text }]}>
                        {item.description}
                      </Text>
                    )}

                    {item.criteria && (
                      <View style={styles.criteriaList}>
                        {item.criteria.map((crit) => (
                          <View key={`${item.id}-${crit.letter}`} style={styles.criteriaRow}>
                            <Text style={[styles.criteriaLetter, { color: item.accent }]}>
                              {crit.letter}
                            </Text>
                            <Text style={[styles.criteriaText, { color: colors.text }]}>
                              {crit.text}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {item.note && (
                      <View
                        style={[
                          styles.inlineNoteBox,
                          { backgroundColor: palette.noteBg, borderColor: palette.noteBorder },
                        ]}
                      >
                        <Ionicons name="information-circle" size={16} color={palette.noteText} />
                        <Text style={[styles.inlineNoteText, { color: palette.noteText }]}>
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

      {/* WAŻNE UWAGI PRZY MELDUNKACH I W SWD PSP */}
      <View
        style={[
          styles.warnCard,
          { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
        ]}
      >
        <View style={styles.warnHeader}>
          <Ionicons name="alert-circle" size={20} color={palette.warnHeading} />
          <Text style={[styles.warnTitle, { color: palette.warnHeading }]}>
            WAŻNE SZCZEGÓŁY (ZASADY SWD PSP 2026)
          </Text>
        </View>

        <View style={styles.warnList}>
          <WarnBullet
            accent={palette.warnHeading}
            textColor={colors.text}
            bold="Liczba zastępów „jednocześnie”: "
            rest="przy określaniu wielkości MZ bierze się pod uwagę liczbę zastępów działających na miejscu jednocześnie (nie sumuje się podmian przy długotrwałych akcjach)."
          />
          <WarnBullet
            accent={palette.warnHeading}
            textColor={colors.text}
            bold="Zasada najwyższego kryterium: "
            rest="w MZ/L i MZ/Ś poszczególne podpunkty łączy spójnik „lub” — wystarczy przekroczyć jeden próg (np. 1 zastęp na miejscu, ale 2 ofiary śmiertelne), żeby zdarzenie zakwalifikować wyżej (jako MZ/Ś)."
          />
        </View>
      </View>

      {/* Podstawa prawna małym drukiem na dole */}
      <Text style={[styles.footnote, { color: colors.textSecondary }]}>
        Wartości pochodzą z Rozporządzenia MSWiA z dnia 24 czerwca 2026 r. w sprawie szczegółowej
        organizacji KSRG oraz „Zasad ewidencjonowania zdarzeń w SWD PSP”.
      </Text>
    </View>
  );
}

function ParamRow({
  label,
  value,
  accent,
  colors,
  isLast = false,
}: {
  label: string;
  value: string;
  accent: string;
  colors: { textSecondary: string; border: string };
  isLast?: boolean;
}) {
  return (
    <View
      style={[
        styles.paramRow,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[styles.paramLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.paramValue, { color: accent }]}>{value}</Text>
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
    fontSize: 12.8,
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
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 20,
  },
  accordionBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  paramRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 6,
  },
  paramLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  paramValue: {
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'right',
  },
  descText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  criteriaList: {
    gap: 5,
  },
  criteriaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  criteriaLetter: {
    fontSize: 13.5,
    fontWeight: '900',
    minWidth: 20,
    lineHeight: 19.5,
  },
  criteriaText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19.5,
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
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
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
    fontSize: 13,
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
