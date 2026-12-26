import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const FOAM_TEAL = '#00695C';

interface FoamAgentRow {
  code: string;
  name: string;
  target: string;
  application: string;
  applicationTone: 'gentle' | 'direct';
  accent: string;
  extraNote?: string;
}

const FOAM_ROWS: readonly FoamAgentRow[] = [
  {
    code: 'P',
    name: 'Proteinowe',
    target: 'Węglowodory (benzyna, oleje, nafta) — dobra odporność termiczna',
    application: 'Łagodne (na ściankę / przeszkodę)',
    applicationTone: 'gentle',
    accent: '#5D4037',
  },
  {
    code: 'S',
    name: 'Syntetyczne',
    target: 'Węglowodory (kl. B) oraz ciała stałe kl. A (zwilżacz, piana średnia i lekka)',
    application: 'Łagodne (na ściankę / przeszkodę)',
    applicationTone: 'gentle',
    accent: '#1565C0',
  },
  {
    code: 'FP',
    name: 'Fluoroproteinowe',
    target: 'Węglowodory (benzyna, oleje, nafta) — odporne na skażenie paliwem',
    application: 'Bezpośrednio (na rozlewisko)',
    applicationTone: 'direct',
    accent: '#00838F',
  },
  {
    code: 'AFFF',
    name: 'Fluorosyntetyczne',
    target: 'Węglowodory — tworzy film wodny, szybko odcina pary paliwa',
    application: 'Bezpośrednio (na rozlewisko)',
    applicationTone: 'direct',
    accent: '#2E7D32',
  },
  {
    code: 'FFFP',
    name: 'Fluoroproteinowe filmotwórcze',
    target: 'Węglowodory — tworzy film wodny + wysoka odporność termiczna',
    application: 'Bezpośrednio (na rozlewisko)',
    applicationTone: 'direct',
    accent: '#00695C',
  },
  {
    code: 'F3',
    name: 'Bezfluorowe (FFF)',
    target: 'Węglowodory (wersje F3-AR także polarne) — NIE tworzy filmu wodnego, gasi warstwą piany',
    application: 'Łagodne (wymaga dobrej jakości piany!)',
    applicationTone: 'gentle',
    accent: '#1B5E20',
  },
  {
    code: 'AR',
    name: 'Alkoholoodporne (np. AFFF-AR, F3-AR)',
    target: 'Ciecze polarne (alkohole, ketony, estry, aceton) — tworzy membranę polimerową; także węglowodory',
    application: 'WYŁĄCZNIE łagodne (na ściankę, nie mieszać z paliwem)',
    applicationTone: 'gentle',
    accent: '#C62828',
  },
];

export function FoamAgentsScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const palette = {
    headerBg: isDark ? '#004D40' : FOAM_TEAL,
    stripeBg: isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0, 105, 92, 0.04)',
    directBg: isDark ? 'rgba(46, 125, 50, 0.22)' : '#E8F5E9',
    directText: isDark ? '#A5D6A7' : '#1B5E20',
    gentleBg: isDark ? 'rgba(230, 81, 0, 0.22)' : '#FFF3E0',
    gentleText: isDark ? '#FFCC80' : '#BF360C',
    blueBg: isDark ? 'rgba(21, 101, 192, 0.2)' : '#E3F2FD',
    blueBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    blueHeading: isDark ? '#64B5F6' : '#0D47A1',
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerHeading: isDark ? '#FF8A80' : '#B71C1C',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnText: isDark ? '#FFE082' : '#7A4F01',
  };

  return (
    <View style={styles.container}>
      {/* Główna tabela środków pianotwórczych */}
      <View
        style={[
          styles.tableCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.tableRow, styles.tableHeaderRow, { backgroundColor: palette.headerBg }]}>
          <View style={[styles.cell, styles.colAgent]}>
            <Text style={styles.headerText}>Środek</Text>
          </View>
          <View style={[styles.cell, styles.colTarget, styles.cellDividerLight]}>
            <Text style={styles.headerText}>Co gasić / działanie</Text>
          </View>
          <View style={[styles.cell, styles.colApply, styles.cellDividerLight]}>
            <Text style={styles.headerText}>Podawanie</Text>
          </View>
        </View>

        {FOAM_ROWS.map((row, idx) => {
          const isDirect = row.applicationTone === 'direct';
          return (
            <View
              key={row.code}
              style={[
                styles.tableRow,
                idx % 2 === 1 && { backgroundColor: palette.stripeBg },
                idx < FOAM_ROWS.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View style={[styles.cell, styles.colAgent, styles.agentCell]}>
                <View style={[styles.codeBadge, { backgroundColor: row.accent }]}>
                  <Text style={styles.codeBadgeText}>{row.code}</Text>
                </View>
                <Text style={[styles.agentNameText, { color: colors.text }]}>{row.name}</Text>
              </View>

              <View
                style={[
                  styles.cell,
                  styles.colTarget,
                  styles.leftCell,
                  { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
                ]}
              >
                <Text style={[styles.bodyCellText, { color: colors.text }]}>{row.target}</Text>
              </View>

              <View
                style={[
                  styles.cell,
                  styles.colApply,
                  { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.applyPill,
                    { backgroundColor: isDirect ? palette.directBg : palette.gentleBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.applyPillText,
                      { color: isDirect ? palette.directText : palette.gentleText },
                    ]}
                  >
                    {row.application}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* Prądownica TURBOJET vs prądownica pianowa */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.blueBg, borderColor: palette.blueBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.blueBorder }]}>
          <Ionicons name="speedometer-outline" size={20} color={palette.blueHeading} />
          <Text style={[styles.sectionTitle, { color: palette.blueHeading }]}>
            PRĄDOWNICA TURBOJET VS PRĄDOWNICA PIANOWA
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Piana z prądownicy wodnej TURBOJET (bez nakładki): "
            rest="stosować wyłącznie środki filmotwórcze AFFF lub FFFP na węglowodory (bardzo niskie spienienie — gasi głównie film wodny)."
          />
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Środki bezfluorowe (F3), syntetyczne (S), proteinowe (P) i AR (ciecze polarne): "
            rest="wymagają zasysania powietrza — używaj prądownicy pianowej (PP), nakładki pianowej lub wytwornicy pianowej, inaczej piana nie utworzy stabilnego koca."
          />
        </View>
      </View>

      {/* Kluczowe zasady dla KDR */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.dangerBorder }]}>
          <Ionicons name="warning" size={20} color={palette.dangerHeading} />
          <Text style={[styles.sectionTitle, { color: palette.dangerHeading }]}>
            ZASADY KDR — NAJCZĘSTSZE BŁĘDY Z PIANĄ
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie podawaj jednocześnie wody i piany w to samo miejsce"
            rest=" — prąd wody niszczy koc pianowy i zmywa film wodny (prowadząc do nawrotu pożaru)."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Nie mieszaj różnych rodzajów koncentratów w jednym zbiorniku"
            rest=" (szczególnie proteinowych P/FP z syntetycznymi S/AFFF/F3) — mogą się ściąć/zżelować i zablokować układ dozujący."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Dobierz właściwe stężenie dozowania:"
            rest=" pożary kl. B (węglowodory) zazwyczaj 3% (ciecze polarne AR często 3% lub 6% — sprawdź etykietę środka!), pożary kl. A / zwilżacz: 0,1% – 1%."
          />
          <BulletItem
            color={palette.dangerHeading}
            textColor={colors.text}
            bold="Ogranicz spływ do wód i kanalizacji:"
            rest=" środki fluorowe (AFFF, FP, FFFP) zawierają trwałe związki PFAS — zabezpiecz studzienki i cieki wodne; środki F3 są ich nowoczesnym, bezfluorowym zamiennikiem."
          />
        </View>
      </View>

      {/* Szybka podpowiedź: Polarne vs Niepolarne */}
      <View
        style={[
          styles.warnBox,
          { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
        ]}
      >
        <Ionicons name="flask-outline" size={18} color={palette.warnText} />
        <Text style={[styles.warnText, { color: palette.warnText }]}>
          <Text style={styles.boldText}>JAK ROZRÓŻNIĆ CIECZE? </Text>
          <Text style={styles.boldText}>Węglowodory (niepolarne)</Text> nie mieszają się z wodą
          (benzyna, diesel, olej, nafta). <Text style={styles.boldText}>Ciecze polarne</Text>{' '}
          mieszają się z wodą (alkohole, aceton, rozpuszczalniki, benzyny z dodatkiem etanolu E10/E85)
          — niszczą zwykłą pianę i wymagają środka <Text style={styles.boldText}>AR</Text>!
        </Text>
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

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  tableCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  tableHeaderRow: {
    minHeight: 42,
  },
  cell: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingVertical: 10,
  },
  leftCell: {
    alignItems: 'flex-start',
  },
  agentCell: {
    alignItems: 'center',
    gap: 4,
  },
  cellDividerLight: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255,255,255,0.28)',
  },
  colAgent: {
    flex: 1.0,
  },
  colTarget: {
    flex: 1.75,
  },
  colApply: {
    flex: 1.2,
  },
  headerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
  },
  codeBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minWidth: 46,
    alignItems: 'center',
  },
  codeBadgeText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '900',
  },
  agentNameText: {
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 15,
  },
  bodyCellText: {
    fontSize: 12.5,
    lineHeight: 17.5,
  },
  applyPill: {
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 5,
    width: '100%',
    alignItems: 'center',
  },
  applyPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 15.5,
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
  sectionBody: {
    padding: 12,
    gap: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  bulletDot: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '900',
  },
  bodyText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  boldText: {
    fontWeight: '800',
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 11,
  },
  warnText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
