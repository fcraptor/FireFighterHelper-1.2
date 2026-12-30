import React, { useCallback, useMemo, useState } from 'react';
import {
  BackHandler,
  FlatList,
  ListRenderItem,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { KppConfirmModal } from '../../../src/components/kpp/KppConfirmModal';
import { useTheme } from '../../../src/contexts/ThemeContext';
import { IGO_QUESTIONS_BY_SECTION, IGO_SECTIONS } from '../../../src/data/igoQuestions';
import { loadAllSavedIgoProgress } from '../../../src/services/igoStudyStorage';
import { IgoSection, IgoStudySession } from '../../../src/types/igoTests';
import { getKppPalette } from '../../../src/utils/kppTheme';

const SECTION_IDS = IGO_SECTIONS.map((s) => s.id);

export default function TestyPspSectionsScreen() {
  const { colors, theme } = useTheme();
  const palette = useMemo(() => getKppPalette(theme, colors), [theme, colors]);
  const router = useRouter();

  const [savedSections, setSavedSections] = useState<Record<number, IgoStudySession>>({});
  const [promptSection, setPromptSection] = useState<IgoSection | null>(null);

  const refreshProgress = useCallback(async () => {
    const all = await loadAllSavedIgoProgress(SECTION_IDS);
    setSavedSections(all.sections);
    return all.sections;
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshProgress();

      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (promptSection !== null) {
          setPromptSection(null);
          return true;
        }
        router.back();
        return true;
      });

      return () => sub.remove();
    }, [refreshProgress, promptSection, router]),
  );

  const handlePressSection = async (section: IgoSection) => {
    const latest = await refreshProgress();
    if (latest[section.id]) {
      setPromptSection(section);
      return;
    }

    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'section', sectionId: String(section.id) },
    } as any);
  };

  const handleContinueSection = () => {
    const sec = promptSection;
    setPromptSection(null);
    if (!sec) return;

    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'section', sectionId: String(sec.id), resume: '1' },
    } as any);
  };

  const handleRestartSection = () => {
    const sec = promptSection;
    setPromptSection(null);
    if (!sec) return;

    router.push({
      pathname: '/biuro/testy-psp/nauka-sesja',
      params: { mode: 'section', sectionId: String(sec.id) },
    } as any);
  };

  const promptSaved = promptSection ? savedSections[promptSection.id] : undefined;

  const renderSection: ListRenderItem<IgoSection> = useCallback(
    ({ item }) => {
      const sectionQuestions = IGO_QUESTIONS_BY_SECTION.get(item.id);
      const count = sectionQuestions?.length || item.count || 0;
      const saved = savedSections[item.id];

      return (
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => {
            void handlePressSection(item);
          }}
          style={[
            styles.sectionCard,
            {
              backgroundColor: palette.card,
              borderColor: saved ? palette.selectedBorder : palette.border,
            },
          ]}
          testID={`igo-section-${item.id}-btn`}
        >
          <View style={[styles.romanBox, { backgroundColor: palette.biuroAccent }]}>
            <Text style={styles.romanText}>{item.roman}</Text>
          </View>

          <View style={styles.cardBody}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{item.name}</Text>
            <Text style={[styles.sectionMeta, { color: palette.textSecondary }]}>
              Dział {item.roman} • {count} {count === 1 ? 'pytanie' : count >= 2 && count <= 4 ? 'pytania' : 'pytań'}
            </Text>

            {saved ? (
              <View
                style={[
                  styles.savedBadge,
                  {
                    backgroundColor: palette.selectedBg,
                    borderColor: palette.selectedBorder,
                  },
                ]}
              >
                <Ionicons name="bookmark" size={12} color={palette.selectedText} />
                <Text style={[styles.savedBadgeText, { color: palette.selectedText }]}>
                  Postęp: {saved.currentIndex + 1}/{saved.questionIds.length} • Poprawne: {saved.correctCount} • Błędne: {saved.wrongCount}
                </Text>
              </View>
            ) : null}
          </View>

          <Ionicons name="chevron-forward" size={22} color={palette.textSecondary} />
        </TouchableOpacity>
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [palette, savedSections],
  );

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: palette.background }]}
      edges={['top', 'left', 'right']}
    >
      <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={8}
          accessibilityLabel="Wróć"
        >
          <Ionicons name="arrow-back" size={24} color={palette.headerText} />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>Wybór działu</Text>
          <Text style={styles.headerSubtitle}>
            {IGO_SECTIONS.length} działów tematycznych • osobna historia dla każdego działu
          </Text>
        </View>
      </View>

      <FlatList
        data={IGO_SECTIONS}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderSection}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <KppConfirmModal
        visible={Boolean(promptSection && promptSaved)}
        title={promptSection ? `Dział ${promptSection.roman}` : 'Zapisany postęp działu'}
        message={
          promptSection && promptSaved
            ? `Masz zapisany postęp w dziale „${promptSection.name}” (pytanie ${promptSaved.currentIndex + 1} / ${promptSaved.questionIds.length}, poprawne: ${promptSaved.correctCount}, błędne: ${promptSaved.wrongCount}). Czy chcesz kontynuować?`
            : undefined
        }
        palette={palette}
        stacked
        onRequestClose={() => setPromptSection(null)}
        actions={[
          {
            label: 'Kontynuuj',
            variant: 'primary',
            onPress: handleContinueSection,
          },
          {
            label: 'Zacznij od początku',
            variant: 'secondary',
            onPress: handleRestartSection,
          },
        ]}
      />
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
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  sectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    borderWidth: 1,
    padding: 14,
    gap: 13,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  romanBox: {
    minWidth: 48,
    height: 48,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  romanText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  cardBody: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 4,
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  savedBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  savedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
