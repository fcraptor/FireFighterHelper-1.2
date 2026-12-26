import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/contexts/ThemeContext';
import { useFavorites } from '../../src/contexts/FavoritesContext';
import { CategoryTile } from '../../src/components/CategoryTile';
import { ProcedureItem } from '../../src/components/ProcedureItem';
import { CategoryConfig, categoryMetaToConfig } from '../../src/utils/categoryConfig';
import { fetchProcedury, fetchCategories } from '../../src/utils/dataService';
import { ProceduraItem } from '../../src/types';

export default function AkcjaScreen() {
  const { colors } = useTheme();
  const { isFavorite, toggleFavorite } = useFavorites();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tabParam = Array.isArray(params.tab) ? params.tab[0] : params.tab;
  const [activeTab, setActiveTab] = useState<'pomocnik' | 'procedury'>(
    tabParam === 'procedury' ? 'procedury' : 'pomocnik',
  );

  useEffect(() => {
    if (tabParam === 'procedury') {
      setActiveTab('procedury');
    } else if (tabParam === 'pomocnik') {
      setActiveTab('pomocnik');
    }
  }, [tabParam]);
  const [procedures, setProcedures] = useState<ProceduraItem[]>([]);
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    if (activeTab === 'procedury') {
      loadProcedures();
    }
  }, [activeTab]);

  const loadCategories = async () => {
    setCategoriesLoading(true);
    const data = await fetchCategories();
    if (data && data.length > 0) {
      const configs = data.map(categoryMetaToConfig);
      setCategories(configs);
    }
    setCategoriesLoading(false);
  };

  const loadProcedures = async () => {
    setLoading(true);
    const data = await fetchProcedury();
    if (data && Array.isArray(data)) {
      setProcedures(data);
    }
    setLoading(false);
  };

  const handleCategoryPress = (categoryKey: string) => {
    router.push(`/akcja/szybki-pomocnik/${categoryKey}` as any);
  };

  const handleProcedurePress = (pdfLink: string, title: string) => {
    router.push({
      pathname: '/akcja/pdf-viewer',
      params: { url: pdfLink, title },
    } as any);
  };

  const handleRescueCardsPress = () => {
    router.push('/akcja/karty-ratownicze' as any);
  };

  const isRescueCardsFav = isFavorite('akcja-karty-ratownicze');
  const handleRescueCardsFavorite = () => {
    toggleFavorite({
      id: 'akcja-karty-ratownicze',
      type: 'akcja-karty-ratownicze',
      title: 'Karty ratownicze',
      route: '/akcja/karty-ratownicze',
    });
  };

  const isKdrNoteFav = isFavorite('akcja-notatka-kdr');
  const handleKdrNoteFavorite = () => {
    toggleFavorite({
      id: 'akcja-notatka-kdr',
      type: 'akcja-notatka-kdr',
      title: 'Notatka z akcji',
      route: '/akcja/historia-akcji',
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      {/* Tab Selector */}
      <View style={[styles.tabSelector, { backgroundColor: colors.surface }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'pomocnik' && { backgroundColor: colors.primary },
          ]}
          onPress={() => setActiveTab('pomocnik')}
        >
          <Ionicons
            name="grid"
            size={20}
            color={activeTab === 'pomocnik' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabButtonText,
              { color: activeTab === 'pomocnik' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Szybki pomocnik
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'procedury' && { backgroundColor: colors.primary },
          ]}
          onPress={() => setActiveTab('procedury')}
        >
          <Ionicons
            name="document-text"
            size={20}
            color={activeTab === 'procedury' ? '#FFFFFF' : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabButtonText,
              { color: activeTab === 'procedury' ? '#FFFFFF' : colors.textSecondary },
            ]}
          >
            Procedury
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {activeTab === 'pomocnik' ? (
          <>
            <TouchableOpacity
              style={[styles.rescueCardsButton, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={handleRescueCardsPress}
              activeOpacity={0.85}
              testID="open-rescue-cards-button"
            >
              <View style={[styles.rescueCardsIcon, { backgroundColor: colors.primary }]}>
                <Ionicons name="car-sport" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.rescueCardsContent}>
                <Text style={[styles.rescueCardsTitle, { color: colors.text }]}>Karty ratownicze</Text>
                <Text style={[styles.rescueCardsSubtitle, { color: colors.textSecondary }]}>Wyszukaj kartę po modelu lub rejestracji</Text>
              </View>
              <TouchableOpacity
                style={styles.favoriteStarBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  handleRescueCardsFavorite();
                }}
                hitSlop={8}
                testID="akcja-karty-ratownicze-favorite-btn"
                accessibilityLabel="Dodaj Karty ratownicze do ulubionych"
              >
                <Ionicons
                  name={isRescueCardsFav ? 'star' : 'star-outline'}
                  size={24}
                  color={isRescueCardsFav ? colors.accent : colors.textSecondary}
                />
              </TouchableOpacity>
              <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.rescueCardsButton, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push('/akcja/historia-akcji' as any)}
              activeOpacity={0.85}
              testID="open-kdr-note-button"
            >
              <View style={[styles.rescueCardsIcon, { backgroundColor: colors.primary }]}> 
                <Ionicons name="create" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.rescueCardsContent}>
                <Text style={[styles.rescueCardsTitle, { color: colors.text }]}>Notatka z akcji</Text>
                <Text style={[styles.rescueCardsSubtitle, { color: colors.textSecondary }]}>Dane KDR, dyktowanie i eksport do PDF</Text>
              </View>
              <TouchableOpacity
                style={styles.favoriteStarBtn}
                onPress={(e) => {
                  e.stopPropagation();
                  handleKdrNoteFavorite();
                }}
                hitSlop={8}
                testID="akcja-notatka-kdr-favorite-btn"
                accessibilityLabel="Dodaj Notatkę z akcji do ulubionych"
              >
                <Ionicons
                  name={isKdrNoteFav ? 'star' : 'star-outline'}
                  size={24}
                  color={isKdrNoteFav ? colors.accent : colors.textSecondary}
                />
              </TouchableOpacity>
              <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
            </TouchableOpacity>

            <Text style={[styles.sectionTitle, { color: colors.text }]}>Szybki pomocnik</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Wybierz kategorię aby zobaczyć materiały
            </Text>
            {categoriesLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : (
              <View style={styles.categoriesGrid}>
                {categories.map((cat) => (
                  <CategoryTile
                    key={cat.key}
                    id={`category-${cat.key}`}
                    title={cat.title}
                    icon={cat.icon}
                    color={cat.color}
                    onPress={() => handleCategoryPress(cat.key)}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Procedury</Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Dokumenty PDF z procedurami ratowniczymi
            </Text>
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : (
              procedures.map((proc, index) => (
                <ProcedureItem
                  key={index}
                  id={`procedure-${index}`}
                  title={proc.tytul}
                  pdfLink={proc.pdf_link}
                  onPress={() => handleProcedurePress(proc.pdf_link, proc.tytul)}
                />
              ))
            )}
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
  tabSelector: {
    flexDirection: 'row',
    margin: 16,
    borderRadius: 12,
    padding: 4,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  rescueCardsButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
  },
  rescueCardsIcon: {
    alignItems: 'center',
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  rescueCardsContent: {
    flex: 1,
  },
  favoriteStarBtn: {
    padding: 4,
  },
  rescueCardsTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 2,
  },
  rescueCardsSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
});
