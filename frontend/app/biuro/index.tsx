import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useFavorites } from '../../src/contexts/FavoritesContext';
import { fetchBiuro } from '../../src/utils/dataService';
import { isTestyKppBiuroItem } from '../../src/utils/kppHelpers';
import { isTestyWiedzyPspBiuroItem } from '../../src/utils/igoHelpers';

// Color palette for dynamic tiles
const TILE_COLORS = [
  '#4CAF50', // Green
  '#E91E63', // Pink
  '#FF9800', // Orange
  '#2196F3', // Blue
  '#9C27B0', // Purple
  '#00BCD4', // Cyan
  '#795548', // Brown
  '#607D8B', // Blue Grey
];

interface BiuroItem {
  tytul: string;
  pod_tytul: string;
  pdf_link: string;
  ikona: string;
}

export default function BiuroScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [data, setData] = useState<Record<string, BiuroItem> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const fetchedData = await fetchBiuro();
    setData(fetchedData);
    setLoading(false);
  };

  const handleTilePress = (key: string, item: BiuroItem) => {
    if (isTestyKppBiuroItem(key, item?.tytul)) {
      router.push({
        pathname: '/biuro/testy-kpp',
        params: {
          pdfUrl: item?.pdf_link || '',
          pdfTitle: item?.tytul || 'Testy KPP',
        },
      } as any);
      return;
    }
    if (isTestyWiedzyPspBiuroItem(key, item?.tytul)) {
      router.push({
        pathname: '/biuro/testy-psp',
        params: {
          pdfUrl: item?.pdf_link || '',
          pdfTitle: 'Testy wiedzy PSP',
        },
      } as any);
      return;
    }
    if (item?.pdf_link) {
      router.push({
        pathname: '/biuro/pdf-viewer',
        params: { url: item.pdf_link, title: item.tytul || key },
      } as any);
    }
  };

  const handleFavorite = (key: string, item: BiuroItem) => {
    const itemId = `biuro-${key}`;
    const displayTitle = isTestyWiedzyPspBiuroItem(key, item?.tytul)
      ? 'Testy wiedzy PSP'
      : item?.tytul || key;
    toggleFavorite({
      id: itemId,
      type: 'biuro',
      title: displayTitle,
      pdfLink: item?.pdf_link,
    });
  };

  const handleKalendarzFavorite = () => {
    const itemId = 'biuro-kalendarz-psp';
    toggleFavorite({
      id: itemId,
      type: 'biuro-kalendarz',
      title: 'Kalendarz PSP',
      route: '/biuro/kalendarz-psp',
    });
  };

  const isKalendarzFavorite = isFavorite('biuro-kalendarz-psp');

  const handleBazaWiedzyFavorite = () => {
    const itemId = 'biuro-baza-wiedzy';
    toggleFavorite({
      id: itemId,
      type: 'biuro-baza-wiedzy',
      title: 'Baza Wiedzy KG',
      route: '/biuro/baza-wiedzy',
    });
  };
  const isBazaWiedzyFavorite = isFavorite('biuro-baza-wiedzy');

  const handleMojeMaterialyFavorite = () => {
    toggleFavorite({
      id: 'biuro-moje-materialy',
      type: 'biuro-moje-materialy',
      title: 'Moje materiały',
      route: '/biuro/moje-materialy',
    });
  };
  const isMojeMaterialyFavorite = isFavorite('biuro-moje-materialy');

  const handleTestSprawnosciFavorite = () => {
    toggleFavorite({
      id: 'biuro-test-sprawnosci',
      type: 'biuro-test-sprawnosci',
      title: 'Test sprawności fizycznej',
      route: '/biuro/test-sprawnosci',
    });
  };
  const isTestSprawnosciFavorite = isFavorite('biuro-test-sprawnosci');

  const handleDokumentyFavorite = () => {
    toggleFavorite({
      id: 'biuro-dokumenty',
      type: 'biuro-dokumenty',
      title: 'Dokumenty dla strażaków',
      route: '/biuro/dokumenty',
    });
  };
  const isDokumentyFavorite = isFavorite('biuro-dokumenty');

  const hasDynamicTestyKpp = Boolean(
    data &&
      Object.entries(data).some(
        ([key, item]) => !key.startsWith('_') && isTestyKppBiuroItem(key, item?.tytul),
      ),
  );

  const hasDynamicTestyWiedzyPsp = Boolean(
    data &&
      Object.entries(data).some(
        ([key, item]) => !key.startsWith('_') && isTestyWiedzyPspBiuroItem(key, item?.tytul),
      ),
  );

  const handleFallbackTestyKppFavorite = () => {
    toggleFavorite({
      id: 'biuro-testy_kpp',
      type: 'biuro',
      title: 'Testy KPP',
      route: '/biuro/testy-kpp',
    });
  };
  const isFallbackTestyKppFavorite = isFavorite('biuro-testy_kpp');

  const handleFallbackTestyWiedzyPspFavorite = () => {
    toggleFavorite({
      id: 'biuro-testy_wiedzy',
      type: 'biuro',
      title: 'Testy wiedzy PSP',
      route: '/biuro/testy-psp',
    });
  };
  const isFallbackTestyWiedzyPspFavorite = isFavorite('biuro-testy_wiedzy');

  // Get color based on index
  const getColor = (index: number) => TILE_COLORS[index % TILE_COLORS.length];

  const renderHorizontalTile = ({
    tileKey,
    title,
    description,
    iconName,
    iconColor,
    isFav,
    onPress,
    onFavoritePress,
    tileTestID,
    favTestID,
  }: {
    tileKey: string;
    title: string;
    description?: string;
    iconName: keyof typeof Ionicons.glyphMap;
    iconColor: string;
    isFav: boolean;
    onPress: () => void;
    onFavoritePress: () => void;
    tileTestID?: string;
    favTestID?: string;
  }) => (
    <TouchableOpacity
      key={tileKey}
      style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.85}
      testID={tileTestID}
    >
      <View style={[styles.tileIcon, { backgroundColor: iconColor }]}>
        <Ionicons name={iconName} size={28} color="#FFFFFF" />
      </View>
      <View style={styles.tileContent}>
        <Text style={[styles.tileTitle, { color: colors.text }]}>{title}</Text>
        {description ? (
          <Text style={[styles.tileDescription, { color: colors.textSecondary }]}>
            {description}
          </Text>
        ) : null}
      </View>
      <TouchableOpacity
        style={styles.favoriteButton}
        onPress={(e) => {
          e.stopPropagation();
          onFavoritePress();
        }}
        hitSlop={8}
        testID={favTestID}
        accessibilityLabel={`Dodaj ${title} do ulubionych`}
      >
        <Ionicons
          name={isFav ? 'star' : 'star-outline'}
          size={24}
          color={isFav ? colors.accent : colors.textSecondary}
        />
      </TouchableOpacity>
      <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
    </TouchableOpacity>
  );

  // Render tiles from data
  const renderTiles = () => {
    if (!data) return null;

    // Filter out internal keys like _subtitles
    const entries = Object.entries(data).filter(([key]) => !key.startsWith('_'));

    return entries.map(([key, item], index) => {
      const itemId = `biuro-${key}`;
      const isFav = isFavorite(itemId);
      const isTestyPsp = isTestyWiedzyPspBiuroItem(key, item?.tytul);
      const iconName = (
        isTestyPsp ? 'school' : item.ikona || 'document-text'
      ) as keyof typeof Ionicons.glyphMap;
      const tileColor = getColor(index);
      const displayTitle = isTestyPsp ? 'Testy wiedzy PSP' : item.tytul || key;

      return renderHorizontalTile({
        tileKey: key,
        title: displayTitle,
        description: item.pod_tytul,
        iconName,
        iconColor: tileColor,
        isFav,
        onPress: () => handleTilePress(key, item),
        onFavoritePress: () => handleFavorite(key, item),
      });
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1565C0" />
          </View>
        ) : (
          <View style={styles.tilesContainer}>
            {/* Stały kafel: Kalendarz PSP (na górze listy) */}
            {renderHorizontalTile({
              tileKey: 'static-kalendarz-psp',
              title: 'Kalendarz PSP',
              description: 'Grafik służb, urlopy, dyżury i notatki',
              iconName: 'calendar',
              iconColor: '#C8102E',
              isFav: isKalendarzFavorite,
              onPress: () => router.push('/biuro/kalendarz-psp' as any),
              onFavoritePress: handleKalendarzFavorite,
              tileTestID: 'biuro-kalendarz-psp-tile',
            })}

            {/* Stały kafel: Baza Wiedzy KG */}
            {renderHorizontalTile({
              tileKey: 'static-baza-wiedzy',
              title: 'Baza Wiedzy KG',
              description: 'Materiały szkoleniowe KG PSP',
              iconName: 'library',
              iconColor: '#1565C0',
              isFav: isBazaWiedzyFavorite,
              onPress: () => router.push('/biuro/baza-wiedzy' as any),
              onFavoritePress: handleBazaWiedzyFavorite,
              favTestID: 'biuro-baza-wiedzy-favorite-btn',
            })}

            {/* Stały kafel: Moje materiały */}
            {renderHorizontalTile({
              tileKey: 'static-moje-materialy',
              title: 'Moje materiały',
              description: 'Własne notatki, zdjęcia, pliki PDF oraz eksport/import',
              iconName: 'folder-open',
              iconColor: '#00897B',
              isFav: isMojeMaterialyFavorite,
              onPress: () => router.push('/biuro/moje-materialy' as any),
              onFavoritePress: handleMojeMaterialyFavorite,
              tileTestID: 'biuro-moje-materialy-tile',
              favTestID: 'biuro-moje-materialy-favorite-btn',
            })}

            {/* Stały kafel: Test sprawności fizycznej */}
            {renderHorizontalTile({
              tileKey: 'static-test-sprawnosci',
              title: 'Test sprawności fizycznej',
              description: 'Kalkulator punktów PSP (Dz. U. 2018 poz. 673) i historia wyników',
              iconName: 'fitness',
              iconColor: '#E65100',
              isFav: isTestSprawnosciFavorite,
              onPress: () => router.push('/biuro/test-sprawnosci' as any),
              onFavoritePress: handleTestSprawnosciFavorite,
              tileTestID: 'biuro-test-sprawnosci-tile',
              favTestID: 'biuro-test-sprawnosci-favorite-btn',
            })}

            {/* Stały kafel: Dokumenty dla strażaków */}
            {renderHorizontalTile({
              tileKey: 'static-dokumenty',
              title: 'Dokumenty dla strażaków',
              description: 'Wzory dokumentów, karty ewidencji i pliki do pobrania',
              iconName: 'documents',
              iconColor: '#5C6BC0',
              isFav: isDokumentyFavorite,
              onPress: () => router.push('/biuro/dokumenty' as any),
              onFavoritePress: handleDokumentyFavorite,
              tileTestID: 'biuro-dokumenty-tile',
              favTestID: 'biuro-dokumenty-favorite-btn',
            })}

            {!hasDynamicTestyWiedzyPsp
              ? renderHorizontalTile({
                  tileKey: 'fallback-testy-psp',
                  title: 'Testy wiedzy PSP',
                  description: 'Pytania i odpowiedzi, 16 działów, klucz odpowiedzi i PDF (baza marzec 2026)',
                  iconName: 'school',
                  iconColor: '#1565C0',
                  isFav: isFallbackTestyWiedzyPspFavorite,
                  onPress: () => router.push('/biuro/testy-psp' as any),
                  onFavoritePress: handleFallbackTestyWiedzyPspFavorite,
                  tileTestID: 'biuro-testy-psp-fallback-tile',
                })
              : null}

            {!hasDynamicTestyKpp
              ? renderHorizontalTile({
                  tileKey: 'fallback-testy-kpp',
                  title: 'Testy KPP',
                  description: 'Nauka, klucz odpowiedzi, symulator egzaminu i PDF',
                  iconName: 'medkit',
                  iconColor: '#2E7D32',
                  isFav: isFallbackTestyKppFavorite,
                  onPress: () => router.push('/biuro/testy-kpp' as any),
                  onFavoritePress: handleFallbackTestyKppFavorite,
                  tileTestID: 'biuro-testy-kpp-fallback-tile',
                })
              : null}

            {data && Object.keys(data).filter(k => !k.startsWith('_')).length > 0 ? renderTiles() : null}

            {(!data || Object.keys(data).filter(k => !k.startsWith('_')).length === 0) ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="folder-open-outline" size={64} color={colors.textSecondary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Brak dostępnych materiałów PDF
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  tilesContainer: {
    gap: 12,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  tileIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tileContent: {
    flex: 1,
  },
  tileTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  tileDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  favoriteButton: {
    padding: 4,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
  },
});
