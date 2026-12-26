import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const WATER_BLUE = '#1565C0';

interface HoseRow {
  diameter: string;
  freeFlow100m: string;
  capacity: string;
  weightWithWater: string;
  accent: string;
  usage: string;
}

const HOSE_ROWS: readonly HoseRow[] = [
  {
    diameter: 'W25',
    freeFlow100m: '—',
    capacity: '10 l',
    weightWithWater: '25 kg',
    accent: '#0288D1',
    usage: 'Linie szybkiego natarcia, pożary traw i lasów',
  },
  {
    diameter: 'W52',
    freeFlow100m: '1250 l/min',
    capacity: '42 l',
    weightWithWater: '50 kg',
    accent: '#1565C0',
    usage: 'Standardowe linie gaśnicze (natarcie)',
  },
  {
    diameter: 'W75',
    freeFlow100m: '2500 l/min',
    capacity: '89 l',
    weightWithWater: '100 kg',
    accent: '#283593',
    usage: 'Linie główne, zasilające i przetłaczanie',
  },
  {
    diameter: 'W110',
    freeFlow100m: '4100 l/min',
    capacity: '185 l',
    weightWithWater: '200 kg',
    accent: '#4527A0',
    usage: 'Linie zasilające o dużej wydajności i magistrale',
  },
];

export function HoseTypesScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const stripeBg = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(21, 101, 192, 0.04)';
  const headerBg = isDark ? '#0D47A1' : WATER_BLUE;

  return (
    <View style={styles.container}>
      {/* Główna tabela parametrów węży */}
      <View
        style={[
          styles.tableCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {/* Nagłówek tabeli */}
        <View style={[styles.tableRow, styles.tableHeaderRow, { backgroundColor: headerBg }]}>
          <View style={[styles.cell, styles.colHose]}>
            <Text style={styles.headerText}>Węże</Text>
          </View>
          <View style={[styles.cell, styles.colFlow, styles.cellDividerLight]}>
            <Text style={styles.headerText}>Przepływ na wolny wylew (100 m)</Text>
          </View>
          <View style={[styles.cell, styles.colCapacity, styles.cellDividerLight]}>
            <Text style={styles.headerText}>Pojemność</Text>
          </View>
          <View style={[styles.cell, styles.colWeight, styles.cellDividerLight]}>
            <Text style={styles.headerText}>Waga z wodą</Text>
          </View>
        </View>

        {/* Wiersze danych */}
        {HOSE_ROWS.map((row, idx) => (
          <View
            key={row.diameter}
            style={[
              styles.tableRow,
              idx % 2 === 1 && { backgroundColor: stripeBg },
              idx < HOSE_ROWS.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View style={[styles.cell, styles.colHose]}>
              <View style={[styles.hoseBadge, { backgroundColor: row.accent }]}>
                <Text style={styles.hoseBadgeText}>{row.diameter}</Text>
              </View>
            </View>
            <View
              style={[
                styles.cell,
                styles.colFlow,
                { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.valueText,
                  { color: row.freeFlow100m === '—' ? colors.textSecondary : colors.text },
                ]}
              >
                {row.freeFlow100m}
              </Text>
            </View>
            <View
              style={[
                styles.cell,
                styles.colCapacity,
                { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
              ]}
            >
              <Text style={[styles.valueText, { color: colors.text }]}>{row.capacity}</Text>
            </View>
            <View
              style={[
                styles.cell,
                styles.colWeight,
                { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
              ]}
            >
              <Text style={[styles.valueText, { color: colors.text }]}>{row.weightWithWater}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Kompaktowa legenda / zastosowanie */}
      <View
        style={[
          styles.infoCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.infoHeader}>
          <Ionicons name="water-outline" size={18} color={WATER_BLUE} />
          <Text style={[styles.infoTitle, { color: colors.text }]}>
            Typowe zastosowanie i uwagi (odcinek 20 m)
          </Text>
        </View>
        <View style={styles.usageList}>
          {HOSE_ROWS.map((row) => (
            <View key={`usage-${row.diameter}`} style={styles.usageRow}>
              <Text style={[styles.usageCode, { color: row.accent }]}>{row.diameter}</Text>
              <Text style={[styles.usageText, { color: colors.textSecondary }]}>{row.usage}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.footnote, { color: colors.textSecondary }]}>
          Wartości pojemności i wagi z wodą podane orientacyjnie dla pojedynczego odcinka 20 m;
          przepływ na wolny wylew dotyczy odcinka 100 m (5 × 20 m).
        </Text>
      </View>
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
    minHeight: 50,
  },
  cell: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 12,
  },
  cellDividerLight: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255,255,255,0.28)',
  },
  colHose: {
    flex: 0.95,
  },
  colFlow: {
    flex: 1.5,
  },
  colCapacity: {
    flex: 1.0,
  },
  colWeight: {
    flex: 1.05,
  },
  headerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 16,
  },
  hoseBadge: {
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    minWidth: 50,
    alignItems: 'center',
  },
  hoseBadgeText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '900',
  },
  valueText: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  infoCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  infoTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '800',
  },
  usageList: {
    gap: 6,
  },
  usageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  usageCode: {
    fontSize: 13,
    fontWeight: '900',
    minWidth: 42,
    lineHeight: 19,
  },
  usageText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  footnote: {
    fontSize: 11.5,
    lineHeight: 16.5,
    fontStyle: 'italic',
    marginTop: 2,
  },
});
