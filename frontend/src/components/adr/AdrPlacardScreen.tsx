import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const ADR_ORANGE = '#FF9800';
const ADR_BLACK = '#111111';
const DANGER_RED = '#D32F2F';
const INFO_BLUE = '#1565C0';

interface HazardDigit {
  digit: string;
  meaning: string;
}

const HAZARD_DIGITS: readonly HazardDigit[] = [
  { digit: '2', meaning: 'Emisja gazu wskutek ciśnienia lub reakcji chemicznej' },
  { digit: '3', meaning: 'Zapalność cieczy (par) i gazów lub ciecz samonagrzewająca się' },
  { digit: '4', meaning: 'Zapalność ciał stałych lub ciało stałe samonagrzewające się' },
  { digit: '5', meaning: 'Działanie utleniające (podtrzymujące palenie)' },
  { digit: '6', meaning: 'Działanie trujące lub zagrożenie zakażeniem' },
  { digit: '7', meaning: 'Działanie promieniotwórcze' },
  { digit: '8', meaning: 'Działanie żrące' },
  { digit: '9', meaning: 'Zagrożenie samorzutną i gwałtowną reakcją' },
];

interface CommonUnItem {
  un: string;
  kemler: string;
  name: string;
}

const COMMON_UN_NUMBERS: readonly CommonUnItem[] = [
  { un: '1202', kemler: '30', name: 'Olej napędowy / olej opałowy lekki' },
  { un: '1203', kemler: '33', name: 'Benzyna silnikowa' },
  { un: '1223', kemler: '30', name: 'Nafta' },
  { un: '1230', kemler: '336', name: 'Metanol (palny i trujący)' },
  { un: '1266', kemler: '30/33', name: 'Łatwopalne wyroby perfumeryjne' },
  { un: '1268', kemler: '30/33', name: 'Destylaty ropy naftowej' },
  { un: '1965', kemler: '23', name: 'LPG (mieszanina propan-butan)' },
  { un: '1972', kemler: '223', name: 'LNG (skroplony gaz ziemny — kriogeniczny)' },
  { un: '1001', kemler: '239', name: 'Acetylen rozpuszczony' },
  { un: '1005', kemler: '268', name: 'Amoniak bezwodny' },
  { un: '1017', kemler: '265', name: 'Chlor' },
  { un: '1789', kemler: '80', name: 'Kwas chlorowodorowy (solny)' },
  { un: '1805', kemler: '80', name: 'Kwas fosforowy' },
  { un: '1830', kemler: '80', name: 'Kwas siarkowy (powyżej 51%)' },
  { un: '2031', kemler: '80', name: 'Kwas azotowy (poniżej 55%)' },
];

export function AdrPlacardScreen() {
  const { colors, theme } = useTheme();
  const router = useRouter();
  const isDark = theme === 'dark';

  const handleOpenUnSearch = () => {
    router.setParams({ tab: 'szukaj_po_un', tabTs: String(Date.now()) } as any);
  };

  const palette = {
    dangerBg: isDark ? 'rgba(211, 47, 47, 0.2)' : '#FFEBEE',
    dangerBorder: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
    dangerHeading: isDark ? '#FF8A80' : '#B71C1C',
    warnBg: isDark ? 'rgba(255, 160, 0, 0.16)' : '#FFF8E1',
    warnBorder: isDark ? 'rgba(255, 193, 7, 0.45)' : '#FFD54F',
    warnText: isDark ? '#FFE082' : '#7A4F01',
    blueBg: isDark ? 'rgba(21, 101, 192, 0.2)' : '#E3F2FD',
    blueBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    blueHeading: isDark ? '#64B5F6' : '#0D47A1',
    stripeBg: isDark ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.03)',
  };

  return (
    <View style={styles.container}>
      {/* GRAFIKA TABLICY ADR NA SAMEJ GÓRZE + PODPISY PÓL */}
      <View
        style={[
          styles.placardCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.placardVisualRow}>
          {/* Natywna pomarańczowa tablica ADR (33 / 1203) */}
          <View style={styles.adrPlate}>
            <View style={styles.adrPlateTop}>
              <Text style={styles.adrPlateDigits}>33</Text>
            </View>
            <View style={styles.adrPlateDivider} />
            <View style={styles.adrPlateBottom}>
              <Text style={styles.adrPlateDigits}>1203</Text>
            </View>
          </View>

          {/* Objaśnienia pól obok tablicy */}
          <View style={styles.placardCallouts}>
            <View style={styles.calloutBlock}>
              <View style={styles.calloutHeaderRow}>
                <Ionicons name="arrow-back" size={14} color={ADR_ORANGE} />
                <Text style={[styles.calloutTitle, { color: colors.text }]}>
                  GÓRA: Kod zagrożenia
                </Text>
              </View>
              <Text style={[styles.calloutDesc, { color: colors.textSecondary }]}>
                2–3 cyfry (ew. litera X) określające rodzaj i nasilenie zagrożenia (nr Kemlera)
              </Text>
            </View>

            <View style={[styles.calloutDivider, { backgroundColor: colors.border }]} />

            <View style={styles.calloutBlock}>
              <View style={styles.calloutHeaderRow}>
                <Ionicons name="arrow-back" size={14} color={ADR_ORANGE} />
                <Text style={[styles.calloutTitle, { color: colors.text }]}>
                  DÓŁ: Kod UN (ONZ)
                </Text>
              </View>
              <Text style={[styles.calloutDesc, { color: colors.textSecondary }]}>
                4-cyfrowy numer identyfikujący konkretną substancję (np. 1203 = benzyna)
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* KARTA 1: Górna część tablicy — cyfry zagrożenia */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="warning-outline" size={20} color={ADR_ORANGE} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            GÓRNY NUMER — ZNACZENIE CYFR ZAGROŻENIA
          </Text>
        </View>
        <View style={styles.sectionBody}>
          {/* Najważniejsze zasady specjalne: X, podwojenie, 0 */}
          <View
            style={[
              styles.xAlertBox,
              { backgroundColor: palette.dangerBg, borderColor: palette.dangerBorder },
            ]}
          >
            <View style={[styles.digitTile, { backgroundColor: DANGER_RED, borderColor: DANGER_RED }]}>
              <Text style={[styles.digitTileText, { color: '#FFFFFF' }]}>X</Text>
            </View>
            <Text style={[styles.xAlertText, { color: palette.dangerHeading }]}>
              <Text style={styles.boldText}>Litera „X” przed cyframi (np. X323, X423, X80): </Text>
              ZAKAZ GASZENIA WODĄ! Materiał gwałtownie i niebezpiecznie reaguje z wodą.
            </Text>
          </View>

          <View
            style={[
              styles.digitsTable,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {HAZARD_DIGITS.map((item, idx) => (
              <View
                key={item.digit}
                style={[
                  styles.digitRow,
                  idx % 2 === 1 && { backgroundColor: palette.stripeBg },
                  idx < HAZARD_DIGITS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View style={styles.digitTile}>
                  <Text style={styles.digitTileText}>{item.digit}</Text>
                </View>
                <Text style={[styles.digitMeaning, { color: colors.text }]}>{item.meaning}</Text>
              </View>
            ))}
          </View>

          {/* Reguły odczytu kombinacji cyfr */}
          <View
            style={[
              styles.warnBox,
              { backgroundColor: palette.warnBg, borderColor: palette.warnBorder },
            ]}
          >
            <Ionicons name="bulb-outline" size={18} color={palette.warnText} />
            <View style={styles.rulesList}>
              <Text style={[styles.ruleText, { color: palette.warnText }]}>
                <Text style={styles.boldText}>• Podwojenie cyfry (np. 33, 66, 88):</Text>{' '}
                spotęgowanie (nasilenie) głównego zagrożenia — np. 33 = ciecz łatwo zapalna.
              </Text>
              <Text style={[styles.ruleText, { color: palette.warnText }]}>
                <Text style={styles.boldText}>• Cyfra „0” na końcu (np. 30, 80):</Text> brak
                dodatkowego zagrożenia.
              </Text>
              <Text style={[styles.ruleText, { color: palette.warnText }]}>
                <Text style={styles.boldText}>• Podwójna dwójka (22, 223, 225):</Text> gaz
                skroplony schłodzony (kriogeniczny, np. 223/1972 = LNG, 225/1073 = ciekły tlen!).
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* KARTA 2: Praktyczne wskazówki dla KDR na miejscu zdarzenia */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: palette.blueBg, borderColor: palette.blueBorder },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: palette.blueBorder }]}>
          <Ionicons name="shield-checkmark-outline" size={20} color={palette.blueHeading} />
          <Text style={[styles.sectionTitle, { color: palette.blueHeading }]}>
            WSKAZÓWKI DLA KDR PRZY ROZPOZNANIU ADR
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Odczytuj tablicę z dystansu (lornetka)"
            rest=" — podjeżdżaj od strony nawietrznej (z wiatrem w plecy), nie wjeżdżaj w chmurę ani rozlewisko."
          />
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Pusta pomarańczowa tablica (bez cyfr):"
            rest=" pojazd przewozi sztuki przesyłki (beczki, mauzery IBC, butle) albo cysterna ma kilka komór z różnymi substancjami (tablice z numerami są wtedy na bokach komór!)."
          />
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Cysterny paliwowe (1202 / 1203 / 1223):"
            rest=" mogą mieć z przodu i tyłu tablicę tylko dla najgroźniejszego paliwa (zazwyczaj 33/1203 — benzyna), mimo że w innych komorach jest olej napędowy."
          />
          <BulletItem
            color={palette.blueHeading}
            textColor={colors.text}
            bold="Sprawdź kabinę kierowcy:"
            rest=" dokument przewozowy ADR (dokładne ilości i nazwy), instrukcje pisemne ADR oraz nalepki ostrzegawcze (romby) na pojeździe."
          />
        </View>
      </View>

      {/* KARTA 3: Dolny numer UN — najczęstsze substancje na drogach */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.sectionHeader, { borderBottomColor: colors.border }]}>
          <Ionicons name="list-outline" size={20} color={colors.text} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            DOLNY NUMER (UN) — NAJCZĘSTSZE NA DROGACH
          </Text>
        </View>
        <View style={styles.sectionBody}>
          <View
            style={[
              styles.unTable,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {COMMON_UN_NUMBERS.map((item, idx) => (
              <View
                key={item.un}
                style={[
                  styles.unRow,
                  idx % 2 === 1 && { backgroundColor: palette.stripeBg },
                  idx < COMMON_UN_NUMBERS.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <View style={styles.miniPlate}>
                  <Text style={styles.miniPlateTop}>{item.kemler}</Text>
                  <View style={styles.miniPlateLine} />
                  <Text style={styles.miniPlateBottom}>{item.un}</Text>
                </View>
                <Text style={[styles.unNameText, { color: colors.text }]}>{item.name}</Text>
              </View>
            ))}
          </View>

          {/* Szybki przycisk do wbudowanej wyszukiwarki UN offline */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleOpenUnSearch}
            style={[styles.searchJumpBtn, { backgroundColor: INFO_BLUE }]}
          >
            <Ionicons name="search" size={20} color="#FFFFFF" />
            <View style={styles.searchJumpTextWrap}>
              <Text style={styles.searchJumpTitle}>Szukaj dowolnego kodu UN (offline)</Text>
              <Text style={styles.searchJumpSub}>
                Pełna baza materiałów i procedur ratowniczych ADR
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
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
  placardCard: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  placardVisualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adrPlate: {
    width: 132,
    backgroundColor: ADR_ORANGE,
    borderWidth: 5,
    borderColor: ADR_BLACK,
    borderRadius: 4,
    overflow: 'hidden',
  },
  adrPlateTop: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adrPlateDivider: {
    height: 4,
    backgroundColor: ADR_BLACK,
  },
  adrPlateBottom: {
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adrPlateDigits: {
    color: ADR_BLACK,
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
  },
  placardCallouts: {
    flex: 1,
    gap: 8,
  },
  calloutBlock: {
    gap: 2,
  },
  calloutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  calloutTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  calloutDesc: {
    fontSize: 11.8,
    lineHeight: 16.5,
  },
  calloutDivider: {
    height: StyleSheet.hairlineWidth,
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
    gap: 10,
  },
  xAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  xAlertText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  digitsTable: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  digitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  digitTile: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: ADR_ORANGE,
    borderWidth: 2,
    borderColor: ADR_BLACK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitTileText: {
    color: ADR_BLACK,
    fontSize: 16,
    fontWeight: '900',
  },
  digitMeaning: {
    flex: 1,
    fontSize: 13.2,
    lineHeight: 18.5,
    fontWeight: '600',
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  rulesList: {
    flex: 1,
    gap: 5,
  },
  ruleText: {
    fontSize: 12.8,
    lineHeight: 18.5,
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
  unTable: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  unRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  miniPlate: {
    width: 58,
    backgroundColor: ADR_ORANGE,
    borderWidth: 2,
    borderColor: ADR_BLACK,
    borderRadius: 4,
    overflow: 'hidden',
  },
  miniPlateTop: {
    color: ADR_BLACK,
    fontSize: 10.5,
    fontWeight: '900',
    textAlign: 'center',
    paddingVertical: 1,
    fontVariant: ['tabular-nums'],
  },
  miniPlateLine: {
    height: 1.5,
    backgroundColor: ADR_BLACK,
  },
  miniPlateBottom: {
    color: ADR_BLACK,
    fontSize: 12,
    fontWeight: '900',
    textAlign: 'center',
    paddingVertical: 1,
    fontVariant: ['tabular-nums'],
  },
  unNameText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18.5,
  },
  searchJumpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 2,
  },
  searchJumpTextWrap: {
    flex: 1,
    gap: 1,
  },
  searchJumpTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  searchJumpSub: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '600',
  },
});
