import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { IGO_SECTIONS, IGO_TOTAL_QUESTIONS } from '../../../src/data/igoQuestions';
import { fetchBiuro } from '../../../src/utils/dataService';
import { isTestyWiedzyPspBiuroItem } from '../../../src/utils/igoHelpers';
import { getKppPalette } from '../../../src/utils/kppTheme';

export default function TestyPspHomeScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();
  const params = useLocalSearchParams<{ pdfUrl?: string; pdfTitle?: string }>();

  const initialUrl = Array.isArray(params.pdfUrl) ? params.pdfUrl[0] : params.pdfUrl;
  const initialTitle = Array.isArray(params.pdfTitle) ? params.pdfTitle[0] : params.pdfTitle;

  const [pdfUrl, setPdfUrl] = useState<string | null>(initialUrl || null);
  const [pdfTitle, setPdfTitle] = useState<string>(initialTitle || 'Testy wiedzy PSP');
  const [loadingPdf, setLoadingPdf] = useState(false);

  const resolvePdfLinkFromSheets = useCallback(
    async (forceRefresh = false): Promise<{ url: string | null; title: string }> => {
      const biuroData = await fetchBiuro(forceRefresh);
      if (!biuroData || typeof biuroData !== 'object') {
        return { url: null, title: 'Testy wiedzy PSP' };
      }

      for (const [key, item] of Object.entries(biuroData)) {
        if (key.startsWith('_') || !item || typeof item !== 'object') continue;
        const biuroItem = item as { tytul?: string; pdf_link?: string };
        if (isTestyWiedzyPspBiuroItem(key, biuroItem.tytul) && biuroItem.pdf_link) {
          return {
            url: biuroItem.pdf_link,
            title: 'Testy wiedzy PSP',
          };
        }
      }

      return { url: null, title: 'Testy wiedzy PSP' };
    },
    [],
  );

  useEffect(() => {
    if (pdfUrl) return;
    let active = true;
    resolvePdfLinkFromSheets(false).then((res) => {
      if (!active) return;
      if (res.url) {
        setPdfUrl(res.url);
        setPdfTitle(res.title);
      }
    });
    return () => {
      active = false;
    };
  }, [pdfUrl, resolvePdfLinkFromSheets]);

  const handleGoBack = useCallback(() => {
    router.dismissTo('/biuro' as any);
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        handleGoBack();
        return true;
      });
      return () => sub.remove();
    }, [handleGoBack]),
  );

  const handleOpenPdf = async () => {
    if (pdfUrl) {
      router.push({
        pathname: '/biuro/pdf-viewer',
        params: { url: pdfUrl, title: pdfTitle || 'Testy wiedzy PSP' },
      } as any);
      return;
    }

    setLoadingPdf(true);
    try {
      const fresh = await resolvePdfLinkFromSheets(true);
      if (fresh.url) {
        setPdfUrl(fresh.url);
        setPdfTitle(fresh.title);
        router.push({
          pathname: '/biuro/pdf-viewer',
          params: { url: fresh.url, title: fresh.title },
        } as any);
      } else {
        Alert.alert(
          'Brak linku PDF',
          'Nie udało się pobrać linku do pliku PDF z arkusza Google Sheets. Sprawdź połączenie z internetem i spróbuj ponownie.',
        );
      }
    } finally {
      setLoadingPdf(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      {/* Header */}
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <TouchableOpacity
          onPress={handleGoBack}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityLabel="Wróć"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>
            Testy wiedzy PSP
          </Text>
          <Text style={styles.headerSubtitle}>
            Pytania inspekcyjne PSP/OSP • {IGO_TOTAL_QUESTIONS} pytań • {IGO_SECTIONS.length} działów
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Przycisk 1: Testy (baza marzec 2026) -> bezpośrednio do trybów nauki */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => router.push('/biuro/testy-psp/nauka' as any)}
          style={[
            styles.menuCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
          testID="igo-main-tests-btn"
        >
          <View style={[styles.iconCircle, { backgroundColor: '#1565C0' }]}>
            <Ionicons name="school" size={34} color="#FFFFFF" />
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              Testy (baza marzec 2026)
            </Text>
            <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
              Pytania i odpowiedzi, nauka działami, klucz odpowiedzi, tryb losowy i wyszukiwarka (offline)
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={palette.textSecondary} />
        </TouchableOpacity>

        {/* Przycisk 2: PDF do pobrania */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={handleOpenPdf}
          disabled={loadingPdf}
          style={[
            styles.menuCard,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
          testID="igo-main-pdf-btn"
        >
          <View style={[styles.iconCircle, { backgroundColor: '#C8102E' }]}>
            {loadingPdf ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="document-text" size={34} color="#FFFFFF" />
            )}
          </View>
          <View style={styles.cardBody}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>PDF do pobrania</Text>
            <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
              Otwórz lub pobierz oficjalny zestaw pytań testowych PSP w formacie PDF
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={24} color={palette.textSecondary} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 32,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  iconCircle: {
    width: 62,
    height: 62,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
});
