import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions } from '@react-navigation/native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../src/contexts/ThemeContext';
import { useFavorites } from '../src/contexts/FavoritesContext';
import { SearchBar } from '../src/components/SearchBar';
import { SortableFavoritesGrid } from '../src/components/SortableFavoritesGrid';
import { syncAllData, fetchCategories, hasInitialData, refreshDataInBackground, fetchMainPageSubtitles, MainPageSubtitles } from '../src/utils/dataService';
import { CategoryConfig, categoryMetaToConfig } from '../src/utils/categoryConfig';
import { navigateToFavorite } from '../src/utils/favoritesHelper';
import { resetAllNestedStacks } from '../src/utils/navigationHelpers';
import { KPP_OFFLINE_PROCEDURES } from '../src/data/kppProcedures';

export default function HomeScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const { favorites, removeFavorite, moveFavoriteById } = useFavorites();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(true);
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [noDataError, setNoDataError] = useState(false);
  const [isEditingFavorites, setIsEditingFavorites] = useState(false);
  const [isDraggingFavorite, setIsDraggingFavorite] = useState(false);
  const [subtitles, setSubtitles] = useState<MainPageSubtitles>({
    akcja: 'Szybki pomocnik, procedury',
    biuro: 'Testy, pogadanki',
  });

  const isMountedRef = useRef(true);

  // Gdy użytkownik wraca na ekran główny, wyczyść zagnieżdżone stosy Akcja/Biuro,
  // aby wejście w Ulubione lub Wyszukiwarkę zawsze cofało czysto do Akcja/Biuro.
  useFocusEffect(
    useCallback(() => {
      resetAllNestedStacks(navigation);
    }, [navigation]),
  );

  useEffect(() => {
    if (favorites.length === 0 && isEditingFavorites) {
      setIsEditingFavorites(false);
      setIsDraggingFavorite(false);
    }
  }, [favorites.length, isEditingFavorites]);

  const initialLoad = useCallback(async () => {
    setSyncing(true);
    setNoDataError(false);

    try {
      // Load subtitles
      fetchMainPageSubtitles()
        .then((nextSubtitles) => {
          if (isMountedRef.current) setSubtitles(nextSubtitles);
        })
        .catch(() => {});

      // First, try to load from cache
      const categoriesData = await fetchCategories(false);
      if (!isMountedRef.current) return;

      if (categoriesData && categoriesData.length > 0) {
        // We have cached data - show it immediately
        setCategories(categoriesData.map(categoryMetaToConfig));
        setSyncing(false);

        // Then refresh in background
        refreshDataInBackground()
          .then(async () => {
            const freshData = await fetchCategories(false);
            if (isMountedRef.current && freshData && freshData.length > 0) {
              setCategories(freshData.map(categoryMetaToConfig));
            }
            const freshSubtitles = await fetchMainPageSubtitles();
            if (isMountedRef.current) {
              setSubtitles(freshSubtitles);
            }
          })
          .catch(() => {});
      } else {
        // No cache - must fetch from network
        const hasData = await hasInitialData();
        if (!isMountedRef.current) return;

        if (!hasData) {
          // First time launch - need to sync
          await syncAllData();
          const freshCategories = await fetchCategories(false);
          if (!isMountedRef.current) return;

          if (freshCategories && freshCategories.length > 0) {
            setCategories(freshCategories.map(categoryMetaToConfig));
          } else {
            // Failed to get data on first launch
            setNoDataError(true);
          }
        } else {
          // Has data flag but no cache - try to sync
          await syncAllData();
          const freshCategories = await fetchCategories(false);
          if (isMountedRef.current && freshCategories && freshCategories.length > 0) {
            setCategories(freshCategories.map(categoryMetaToConfig));
          }
        }
      }
    } catch {
      if (isMountedRef.current) {
        setNoDataError(true);
      }
    } finally {
      if (isMountedRef.current) {
        setSyncing(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    void initialLoad();
    return () => {
      isMountedRef.current = false;
    };
  }, [initialLoad]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setNoDataError(false);
    try {
      await syncAllData();
      const categoriesData = await fetchCategories(false);
      if (isMountedRef.current && categoriesData && categoriesData.length > 0) {
        setCategories(categoriesData.map(categoryMetaToConfig));
      }
    } finally {
      if (isMountedRef.current) {
        setRefreshing(false);
      }
    }
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  // Filter categories and items based on search
  const getSearchResults = () => {
    if (!searchQuery) return null;
    const query = searchQuery.toLowerCase();
    
    const results: { title: string; route: string; type: string }[] = [];
    
    // Search in category titles
    categories.forEach((cat: CategoryConfig) => {
      if (cat.title.toLowerCase().includes(query)) {
        results.push({ title: cat.title, route: `/akcja/szybki-pomocnik/${cat.key}`, type: 'Kategoria' });
      }
      // Search in tab titles
      cat.tabs.forEach((tab: { key: string; title: string }) => {
        if (tab.title.toLowerCase().includes(query)) {
          results.push({
            title: `${cat.title} - ${tab.title}`,
            route: `/akcja/szybki-pomocnik/${cat.key}?tab=${encodeURIComponent(tab.key)}`,
            type: 'Karta',
          });
        }
      });
    });

    // Search in built-in water relay calculator
    if (
      'przetłaczanie'.includes(query) ||
      'przetlaczanie'.includes(query) ||
      'kalkulator przetłaczania wody'.includes(query)
    ) {
      results.push({
        title: 'Woda - Przetłaczanie',
        route: '/akcja/szybki-pomocnik/woda?tab=kalkulator_przetlaczania',
        type: 'Kalkulator',
      });
    }

    // Search in built-in offline hose types table
    const hasHoseTypesAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('rodzaje węży'),
    );
    if (
      !hasHoseTypesAlready &&
      ('rodzaje węży'.includes(query) ||
        'rodzaje wezy'.includes(query) ||
        'węże'.includes(query) ||
        'weze'.includes(query) ||
        ['w25', 'w52', 'w75', 'w110'].includes(query.trim()))
    ) {
      results.push({
        title: 'Woda - Rodzaje węży',
        route: '/akcja/szybki-pomocnik/woda?tab=rodzaje%20w%C4%99%C5%BCy',
        type: 'Karta',
      });
    }

    // Search in built-in offline foam agents table
    const hasFoamAgentsAlready = results.some(
      (r) =>
        r.type === 'Karta' &&
        (r.title.toLowerCase().includes('środki pianotw') ||
          r.title.toLowerCase().includes('srodki pianotw')),
    );
    if (
      !hasFoamAgentsAlready &&
      ('środki pianotwórcze'.includes(query) ||
        'srodki pianotworcze'.includes(query) ||
        'pianotwórcze'.includes(query) ||
        'pianotworcze'.includes(query) ||
        ['afff', 'fffp', 'f3', 'ar', 'turbojet'].includes(query.trim()))
    ) {
      results.push({
        title: 'Piana - Środki pianotwórcze',
        route: '/akcja/szybki-pomocnik/piana?tab=%C5%9Arodki_pianotworcze',
        type: 'Karta',
      });
    }

    // Search in built-in offline foam usage calculator
    if (
      'zużycie środka pianotwórczego'.includes(query) ||
      'zuzycie srodka pianotworczego'.includes(query) ||
      'kalkulator piany'.includes(query) ||
      'czas podawania piany'.includes(query) ||
      'stoper piany'.includes(query)
    ) {
      results.push({
        title: 'Piana - Zużycie środka pianotwórczego',
        route: '/akcja/szybki-pomocnik/piana?tab=zuzycie_srodka_pianotworczego',
        type: 'Kalkulator',
      });
    }

    // Search in built-in ADR UN lookup
    if (
      'szukaj po kod un'.includes(query) ||
      'szukaj po un'.includes(query) ||
      'numer un'.includes(query) ||
      'kod un'.includes(query) ||
      'adr un'.includes(query) ||
      /^\d{4}$/.test(query.trim())
    ) {
      results.push({
        title: 'ADR - Szukaj po kod UN',
        route: '/akcja/szybki-pomocnik/adr?tab=szukaj_po_un',
        type: 'Narzędzie ADR',
      });
    }

    // Search in built-in offline ADR placard guide
    const hasAdrPlacardAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('tablica adr'),
    );
    if (
      !hasAdrPlacardAlready &&
      ('tablica adr'.includes(query) ||
        'kemler'.includes(query) ||
        'pomarańczowa tablica'.includes(query) ||
        'pomaranczowa tablica'.includes(query))
    ) {
      results.push({
        title: 'ADR - Tablica ADR',
        route: '/akcja/szybki-pomocnik/adr?tab=Tablica%20ADR',
        type: 'Karta',
      });
    }

    // Search in built-in offline LPR landing security guide
    const hasLprSecurityAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('opis zabezpieczenia'),
    );
    if (
      !hasLprSecurityAlready &&
      ('opis zabezpieczenia'.includes(query) ||
        'lądowisko'.includes(query) ||
        'ladowisko'.includes(query) ||
        'śmigłowiec'.includes(query) ||
        'smiglowiec'.includes(query) ||
        ['lpr', 'ec135', 'h135', 'u02', 'nvg'].includes(query.trim()))
    ) {
      results.push({
        title: 'LPR - Opis zabezpieczenia',
        route: '/akcja/szybki-pomocnik/lpr?tab=Opis%20zabezpieczenia',
        type: 'Karta',
      });
    }

    // Search in built-in offline explosive gas LEL calculator
    const hasGasResultAlready = results.some((r) =>
      r.title.toLowerCase().includes('przeliczenie gazu wybuchowego'),
    );
    if (
      !hasGasResultAlready &&
      ('przeliczenie gazu wybuchowego'.includes(query) ||
        'gaz wybuchowy'.includes(query) ||
        'lel'.includes(query) ||
        'dgw'.includes(query))
    ) {
      results.push({
        title: 'Chemia - Przeliczenie gazu wybuchowego',
        route: '/akcja/szybki-pomocnik/chemia?tab=Przeliczenie%20gazu%20wybuchowego',
        type: 'Kalkulator',
      });
    }

    // Search in built-in offline Acetylene guide
    const hasAcetyleneCardAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('acetylen'),
    );
    if (!hasAcetyleneCardAlready && ('acetylen'.includes(query) || 'un 1001'.includes(query))) {
      results.push({
        title: 'Chemia - Acetylen',
        route: '/akcja/szybki-pomocnik/chemia?tab=acetylen',
        type: 'Karta',
      });
    }

    // Search in built-in offline LPG guide
    const hasLpgCardAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('lpg'),
    );
    if (
      !hasLpgCardAlready &&
      ('lpg'.includes(query) ||
        'propan'.includes(query) ||
        'butan'.includes(query) ||
        'bleve'.includes(query) ||
        'un 1965'.includes(query))
    ) {
      results.push({
        title: 'Chemia - LPG',
        route: '/akcja/szybki-pomocnik/chemia?tab=LPG',
        type: 'Karta',
      });
    }

    // Search in built-in offline Methane / LNG guide
    const hasMethaneCardAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('metan'),
    );
    if (
      !hasMethaneCardAlready &&
      ('metan'.includes(query) ||
        'lng'.includes(query) ||
        'cng'.includes(query) ||
        'gaz ziemny'.includes(query) ||
        'un 1971'.includes(query) ||
        'un 1972'.includes(query))
    ) {
      results.push({
        title: 'Chemia - Metan (LNG / CNG)',
        route: '/akcja/szybki-pomocnik/chemia?tab=metan',
        type: 'Karta',
      });
    }

    // Search in built-in offline Odor phenomena guide
    const hasOdorCardAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('zapach'),
    );
    if (
      !hasOdorCardAlready &&
      ('zapach'.includes(query) ||
        'fenomeny zapachowe'.includes(query) ||
        'migdały'.includes(query) ||
        'migdaly'.includes(query) ||
        'zgniłe jaja'.includes(query) ||
        'siarkowodór'.includes(query) ||
        'siarkowodor'.includes(query) ||
        'fosgen'.includes(query) ||
        'czosnek'.includes(query))
    ) {
      results.push({
        title: 'Chemia - Zapach (fenomeny zapachowe)',
        route: '/akcja/szybki-pomocnik/chemia?tab=Zapach',
        type: 'Karta',
      });
    }

    // Search in built-in offline KDR rights regulation
    const hasKdrRightsAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('uprawnienia'),
    );
    if (
      !hasKdrRightsAlready &&
      ('uprawnienia kdr'.includes(query) ||
        'uprawnienia'.includes(query) ||
        'rozporządzenie'.includes(query) ||
        'rozporzadzenie'.includes(query) ||
        'pokwitowanie'.includes(query))
    ) {
      results.push({
        title: 'KDR - Uprawnienia',
        route: '/akcja/szybki-pomocnik/kdr?tab=Uprawnienia',
        type: 'Karta',
      });
    }

    // Search in built-in offline KDR command regulation
    const hasKdrCommandAlready = results.some(
      (r) => r.type === 'Karta' && r.title.toLowerCase().includes('kierowanie'),
    );
    if (
      !hasKdrCommandAlready &&
      ('kierowanie'.includes(query) ||
        'interwencyjne'.includes(query) ||
        'taktyczne'.includes(query) ||
        'strategiczne'.includes(query) ||
        'sztab'.includes(query))
    ) {
      results.push({
        title: 'KDR - Kierowanie',
        route: '/akcja/szybki-pomocnik/kdr?tab=Kierowanie',
        type: 'Karta',
      });
    }

    // Search in built-in offline KDR incident sizes guide
    const hasIncidentSizeAlready = results.some(
      (r) =>
        r.type === 'Karta' &&
        (r.title.toLowerCase().includes('wielkość zdarzeń') ||
          r.title.toLowerCase().includes('wielkosc zdarzen')),
    );
    if (
      !hasIncidentSizeAlready &&
      ('wielkość zdarzeń'.includes(query) ||
        'wielkosc zdarzen'.includes(query) ||
        'miejscowe zagrożenie'.includes(query) ||
        'miejscowe zagrozenie'.includes(query) ||
        ['mz/m', 'mz/l', 'mz/ś', 'mz/s', 'mz/d', 'mz/g', 'swd'].includes(query.trim()))
    ) {
      results.push({
        title: 'KDR - Wielkość zdarzeń',
        route: '/akcja/szybki-pomocnik/kdr?tab=Wielko%C5%9B%C4%87_zdarze%C5%84',
        type: 'Karta',
      });
    }

    // Search in built-in offline KDR building classification (WT 2026)
    const hasBuildingsAlready = results.some(
      (r) =>
        r.type === 'Karta' &&
        (r.title.toLowerCase().includes('klasyfikacja budynk') ||
          r.title.toLowerCase().includes('kategorie zagrożenia')),
    );
    if (
      !hasBuildingsAlready &&
      ('klasyfikacja budynków'.includes(query) ||
        'klasyfikacja budynkow'.includes(query) ||
        'kategorie zagrożenia ludzi'.includes(query) ||
        'wysokościowy'.includes(query) ||
        'średniowysoki'.includes(query) ||
        ['zl', 'zl i', 'zl ii', 'zl iii', 'zl iv', 'zl v', 'wt 2026'].includes(query.trim()))
    ) {
      results.push({
        title: 'KDR - Klasyfikacja budynków',
        route: '/akcja/szybki-pomocnik/kdr?tab=Klasyfikacja%20budynk%C3%B3w',
        type: 'Karta',
      });
    }

    // Search in built-in offline KPP procedures (ERC 2025)
    KPP_OFFLINE_PROCEDURES.forEach((proc) => {
      const titleLower = proc.title.toLowerCase();
      const alreadyPresent = results.some(
        (r) => r.type === 'Karta' && r.title.toLowerCase().includes(titleLower),
      );
      if (
        !alreadyPresent &&
        (titleLower.includes(query) || proc.matchKeys.some((k) => k.includes(query)))
      ) {
        results.push({
          title: `KPP - ${proc.title}`,
          route: '/akcja/szybki-pomocnik/kpp',
          type: 'Karta',
        });
      }
    });

    // Search in procedure titles
    const procedures = ['Acetylen', 'Samochody elektryczne', 'Fotowoltaika', 'Katastrofy budowlane', 'Promieniotwórczość', 'KPP'];
    procedures.forEach(proc => {
      if (proc.toLowerCase().includes(query)) {
        results.push({ title: proc, route: '/akcja?tab=procedury', type: 'Procedura' });
      }
    });

    // Search in biuro items
    const biuroItems = [
      { title: 'Testy wiedzy PSP', route: '/biuro/testy-psp' },
      { title: 'Testy KPP', route: '/biuro/testy-kpp' },
      { title: 'Pogadanki dzieci', route: '/biuro' },
    ];
    biuroItems.forEach(item => {
      if (item.title.toLowerCase().includes(query)) {
        results.push({ title: item.title, route: item.route, type: 'Biuro' });
      }
    });

    return results;
  };

  const searchResults = getSearchResults();

  // Show error screen if first launch without internet
  if (noDataError) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <View style={styles.errorContainer}>
          <Ionicons name="cloud-offline" size={80} color={colors.textSecondary} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>
            Brak połączenia z internetem
          </Text>
          <Text style={[styles.errorSubtitle, { color: colors.textSecondary }]}>
            Przy pierwszym uruchomieniu aplikacja wymaga połączenia z internetem, aby pobrać dane.
          </Text>
          <Text style={[styles.errorHint, { color: colors.textSecondary }]}>
            Połącz się z internetem i spróbuj ponownie.
          </Text>
          <TouchableOpacity
            style={[styles.retryButton, { backgroundColor: colors.primary }]}
            onPress={initialLoad}
          >
            <Ionicons name="refresh" size={20} color="#FFFFFF" />
            <Text style={styles.retryButtonText}>Spróbuj ponownie</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <SearchBar
          onSearch={handleSearch}
          placeholder="Szukaj ..."
          style={styles.topSearchBar}
        />
        <TouchableOpacity
          style={[
            styles.settingsTopButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={() => router.push('/ustawienia' as any)}
          activeOpacity={0.8}
          hitSlop={6}
          accessibilityLabel="Ustawienia"
          testID="home-settings-button"
        >
          <Ionicons name="settings-outline" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>
      
      {syncing && (
        <View style={styles.syncBanner}>
          <ActivityIndicator size="small" color="#FFFFFF" />
          <Text style={styles.syncText}>Synchronizacja danych...</Text>
        </View>
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        scrollEnabled={!isDraggingFavorite}
        refreshControl={
          !isEditingFavorites ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
          ) : undefined
        }
      >
        {searchResults && searchResults.length > 0 ? (
          <View style={styles.searchResults}>
            <Text style={[styles.searchResultsTitle, { color: colors.textSecondary }]}>
              Wyniki wyszukiwania ({searchResults.length})
            </Text>
            {searchResults.map((result, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.searchResultItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => {
                  resetAllNestedStacks(navigation);
                  if (result.route === '/biuro' || result.route === '/akcja') {
                    navigation.dispatch(
                      CommonActions.navigate({
                        name: result.route.slice(1),
                        params: { screen: 'index' },
                      }),
                    );
                  } else {
                    router.push(result.route as any, { withAnchor: true });
                  }
                }}
              >
                <View style={styles.searchResultInfo}>
                  <Text style={[styles.searchResultType, { color: colors.primary }]}>{result.type}</Text>
                  <Text style={[styles.searchResultText, { color: colors.text }]}>{result.title}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        ) : searchQuery ? (
          <View style={styles.noResults}>
            <Ionicons name="search" size={48} color={colors.textSecondary} />
            <Text style={[styles.noResultsText, { color: colors.textSecondary }]}>Brak wyników</Text>
          </View>
        ) : (
          <>
            {/* Main Tiles */}
            <View style={styles.mainTiles}>
              <TouchableOpacity
                style={[styles.mainTile, { backgroundColor: colors.primary }]}
                onPress={() => {
                  resetAllNestedStacks(navigation);
                  navigation.dispatch(
                    CommonActions.navigate({
                      name: 'akcja',
                      params: { screen: 'index' },
                    }),
                  );
                }}
                activeOpacity={0.8}
              >
                <View style={styles.mainTileIcon}>
                  <Ionicons name="flame" size={56} color="#FFFFFF" />
                </View>
                <Text style={styles.mainTileTitle}>AKCJA</Text>
                <Text style={styles.mainTileSubtitle}>{subtitles.akcja}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.mainTile, { backgroundColor: '#1565C0' }]}
                onPress={() => {
                  resetAllNestedStacks(navigation);
                  navigation.dispatch(
                    CommonActions.navigate({
                      name: 'biuro',
                      params: { screen: 'index' },
                    }),
                  );
                }}
                activeOpacity={0.8}
              >
                <View style={styles.mainTileIcon}>
                  <Ionicons name="briefcase" size={56} color="#FFFFFF" />
                </View>
                <Text style={styles.mainTileTitle}>BIURO</Text>
                <Text style={styles.mainTileSubtitle}>{subtitles.biuro}</Text>
              </TouchableOpacity>
            </View>

            {/* Hazard Zone Button */}
            <TouchableOpacity
              style={[styles.hazardZoneButton, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push('/strefa-zagrozenia' as any)}
            >
              <View style={[styles.hazardZoneIcon, { backgroundColor: '#FF6B35' }]}>
                <Ionicons name="warning" size={28} color="#FFFFFF" />
              </View>
              <View style={styles.hazardZoneContent}>
                <Text style={[styles.hazardZoneTitle, { color: colors.text }]}>
                  Mapa
                </Text>
                <Text style={[styles.hazardZoneSubtitle, { color: colors.textSecondary }]}>
                  Hydranty / Strefa zagrożenia
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Air Management Button */}
            <TouchableOpacity
              style={[styles.hazardZoneButton, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push('/zarzadzanie-powietrzem' as any)}
            >
              <View style={[styles.hazardZoneIcon, { backgroundColor: '#1E88E5' }]}>
                <Ionicons name="timer" size={28} color="#FFFFFF" />
              </View>
              <View style={styles.hazardZoneContent}>
                <Text style={[styles.hazardZoneTitle, { color: colors.text }]}>
                  Zarządzanie powietrzem
                </Text>
                <Text style={[styles.hazardZoneSubtitle, { color: colors.textSecondary }]}>
                  Kontrola czasu pracy rot.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={24} color={colors.textSecondary} />
            </TouchableOpacity>

            {/* Ulubione */}
            <View style={styles.favoritesSection}>
              <View style={styles.favoritesHeaderRow}>
                <View style={styles.favoritesHeaderLeft}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Ulubione</Text>
                  <Text style={[styles.favoritesHint, { color: colors.textSecondary }]}>
                    {isEditingFavorites
                      ? 'Przytrzymaj kafelek i przeciągnij, aby ułożyć kolejność'
                      : favorites.length > 0
                        ? 'Twoje przypięte skróty • przytrzymaj, aby ułożyć'
                        : 'Przypnij ulubione elementy gwiazdką w aplikacji'}
                  </Text>
                </View>

                {favorites.length > 0 ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setIsEditingFavorites((prev) => !prev);
                      setIsDraggingFavorite(false);
                    }}
                    style={[
                      styles.editFavoritesBtn,
                      {
                        backgroundColor: isEditingFavorites ? colors.primary : colors.card,
                        borderColor: isEditingFavorites ? colors.primary : colors.border,
                      },
                    ]}
                    testID="home-edit-favorites-btn"
                  >
                    <Ionicons
                      name={isEditingFavorites ? 'checkmark' : 'swap-vertical'}
                      size={16}
                      color={isEditingFavorites ? '#FFFFFF' : colors.text}
                    />
                    <Text
                      style={[
                        styles.editFavoritesBtnText,
                        { color: isEditingFavorites ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {isEditingFavorites ? 'Gotowe' : 'Ułóż'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {favorites.length === 0 ? (
                <View
                  style={[
                    styles.emptyFavoritesCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <Ionicons name="star-outline" size={32} color={colors.textSecondary} />
                  <Text style={[styles.emptyFavoritesTitle, { color: colors.text }]}>
                    Brak ulubionych kafelków
                  </Text>
                  <Text style={[styles.emptyFavoritesText, { color: colors.textSecondary }]}>
                    Kliknij ikonę gwiazdki przy kategoriach, kartach, procedurach lub modułach (np. Karty ratownicze, Notatka z akcji, Kalendarz PSP, Testy KPP), aby dodać je tutaj.
                  </Text>
                </View>
              ) : (
                <SortableFavoritesGrid
                  favorites={favorites}
                  categories={categories}
                  colors={colors}
                  isEditing={isEditingFavorites}
                  onPressItem={(item) => {
                    resetAllNestedStacks(navigation);
                    navigateToFavorite(item, router);
                  }}
                  onLongPressEnterEdit={() => setIsEditingFavorites(true)}
                  onRemoveItem={removeFavorite}
                  onMoveItemById={moveFavoriteById}
                  onDraggingChange={setIsDraggingFavorite}
                />
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
  },
  topSearchBar: {
    flex: 1,
    marginHorizontal: 0,
    marginVertical: 0,
  },
  settingsTopButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  syncBanner: {
    backgroundColor: '#C8102E',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  syncText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  mainTiles: {
    flexDirection: 'row',
    padding: 16,
    gap: 16,
  },
  mainTile: {
    flex: 1,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  mainTileIcon: {
    marginBottom: 12,
  },
  mainTileTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  mainTileSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  favoritesSection: {
    padding: 16,
  },
  favoritesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  favoritesHeaderLeft: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 2,
  },
  favoritesHint: {
    fontSize: 12,
    lineHeight: 16,
  },
  editFavoritesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  editFavoritesBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyFavoritesCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  emptyFavoritesTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 4,
  },
  emptyFavoritesText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  searchResults: {
    padding: 16,
  },
  searchResultsTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 12,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  searchResultInfo: {
    flex: 1,
  },
  searchResultType: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  searchResultText: {
    fontSize: 15,
    fontWeight: '500',
  },
  noResults: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  noResultsText: {
    fontSize: 16,
    marginTop: 12,
  },
  hazardZoneButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 8,
    marginHorizontal: 16,
    gap: 14,
  },
  hazardZoneIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hazardZoneContent: {
    flex: 1,
  },
  hazardZoneTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 2,
  },
  hazardZoneSubtitle: {
    fontSize: 13,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginTop: 24,
    marginBottom: 12,
    textAlign: 'center',
  },
  errorSubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 8,
  },
  errorHint: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 32,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 12,
    gap: 10,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
