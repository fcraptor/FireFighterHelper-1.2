import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  AdrProcedureGroup,
  AdrProcedureSection,
  AdrProcedureSubsection,
  AdrSearchResult,
} from '../../types/adr';
import {
  ADR_PROCEDURES_DB,
  classifyProcedureItem,
  formatProceduresFoundBanner,
  searchAdrByUn,
} from '../../utils/adrLookup';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const ADR_RED = '#D32F2F';
const ADR_ORANGE = '#E65100';
const ADR_PLATE_BG = '#FF6F00';

interface Palette {
  isDark: boolean;
  text: string;
  textSecondary: string;
  surface: string;
  card: string;
  border: string;
  primary: string;
  inputBg: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  polyBg: string;
  polyBorder: string;
  polyText: string;
  infoBannerBg: string;
  infoBannerBorder: string;
  infoBannerText: string;
  firstAidBg: string;
  firstAidBorder: string;
  firstAidAccent: string;
  chipBg: string;
  chipBorder: string;
}

function getSectionMeta(heading: string, isDark: boolean): {
  icon: keyof typeof Ionicons.glyphMap;
  accent: string;
  headerBg: string;
  headerBorder: string;
} {
  const upper = heading.toUpperCase();
  if (upper.includes('ZAGROŻENIA')) {
    return {
      icon: 'warning',
      accent: isDark ? '#FF8A80' : '#C62828',
      headerBg: isDark ? 'rgba(211, 47, 47, 0.22)' : '#FFEBEE',
      headerBorder: isDark ? 'rgba(239, 83, 80, 0.45)' : '#EF9A9A',
    };
  }
  if (upper.includes('UWOLNIENIA') || upper.includes('POSTĘPOWANIE')) {
    return {
      icon: 'shield-checkmark',
      accent: isDark ? '#FFB74D' : '#E65100',
      headerBg: isDark ? 'rgba(230, 81, 0, 0.22)' : '#FFF3E0',
      headerBorder: isDark ? 'rgba(255, 167, 38, 0.45)' : '#FFCC80',
    };
  }
  if (upper.includes('RATOWNICZE')) {
    return {
      icon: 'flame',
      accent: isDark ? '#64B5F6' : '#1565C0',
      headerBg: isDark ? 'rgba(21, 101, 192, 0.24)' : '#E3F2FD',
      headerBorder: isDark ? 'rgba(100, 181, 246, 0.45)' : '#90CAF9',
    };
  }
  return {
    icon: 'information-circle',
    accent: isDark ? '#B0BEC5' : '#455A64',
    headerBg: isDark ? 'rgba(96, 125, 139, 0.22)' : '#ECEFF1',
    headerBorder: isDark ? 'rgba(144, 164, 174, 0.4)' : '#CFD8DC',
  };
}

function getSubsectionIcon(title: string): keyof typeof Ionicons.glyphMap {
  const upper = title.toUpperCase();
  if (upper.includes('POŻAR')) return 'flame-outline';
  if (upper.includes('ORGANIZM')) return 'heart-dislike-outline';
  if (upper.includes('ODZIEŻ')) return 'body-outline';
  if (upper.includes('EWAKUACJA')) return 'walk-outline';
  if (upper.includes('WYCIEK')) return 'water-outline';
  if (upper.includes('PIERWSZA POMOC')) return 'medkit-outline';
  return 'list-outline';
}

export function AdrUnSearchScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [inputValue, setInputValue] = useState('');
  const [searchResult, setSearchResult] = useState<AdrSearchResult | null>(null);
  const [expandedProcs, setExpandedProcs] = useState<Record<string, boolean>>({});
  const [expandedFirstAid, setExpandedFirstAid] = useState<Record<string, boolean>>({});

  const palette = useMemo<Palette>(
    () => ({
      isDark,
      text: colors.text,
      textSecondary: colors.textSecondary,
      surface: colors.surface,
      card: colors.card,
      border: colors.border,
      primary: colors.primary,
      inputBg: isDark ? '#1A1A1A' : '#FFFFFF',
      warningBg: isDark ? 'rgba(255, 179, 0, 0.16)' : '#FFF8E1',
      warningBorder: isDark ? 'rgba(255, 193, 7, 0.48)' : '#FFD54F',
      warningText: isDark ? '#FFE082' : '#7A4F01',
      polyBg: isDark ? 'rgba(211, 47, 47, 0.24)' : '#FFEBEE',
      polyBorder: isDark ? '#EF5350' : '#D32F2F',
      polyText: isDark ? '#FFCDD2' : '#B71C1C',
      infoBannerBg: isDark ? 'rgba(255, 111, 0, 0.2)' : '#FFF3E0',
      infoBannerBorder: isDark ? 'rgba(255, 152, 0, 0.5)' : '#FFB74D',
      infoBannerText: isDark ? '#FFCC80' : '#BF360C',
      firstAidBg: isDark ? 'rgba(46, 125, 50, 0.2)' : '#E8F5E9',
      firstAidBorder: isDark ? 'rgba(102, 187, 106, 0.45)' : '#81C784',
      firstAidAccent: isDark ? '#81C784' : '#2E7D32',
      chipBg: isDark ? '#2F2F2F' : '#F3F4F6',
      chipBorder: isDark ? '#454545' : '#D1D5DB',
    }),
    [colors, isDark],
  );

  const handleSearch = () => {
    Keyboard.dismiss();
    const result = searchAdrByUn(inputValue);
    setSearchResult(result);
    setExpandedFirstAid({});

    if (result.status === 'found') {
      if (result.groups.length === 1) {
        setExpandedProcs({ [result.groups[0].procNumber]: true });
      } else {
        setExpandedProcs({});
      }
    } else {
      setExpandedProcs({});
    }
  };

  const handleClear = () => {
    setInputValue('');
    setSearchResult(null);
    setExpandedProcs({});
    setExpandedFirstAid({});
  };

  const toggleProcedure = (procNumber: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedProcs((prev) => ({
      ...prev,
      [procNumber]: !prev[procNumber],
    }));
  };

  const toggleGeneralFirstAid = (procNumber: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedFirstAid((prev) => ({
      ...prev,
      [procNumber]: !prev[procNumber],
    }));
  };

  const renderProcedureItems = (
    items: string[],
    procNumber: string,
    isFirstAidSubsection: boolean,
  ) => {
    const hasGeneralRef = items.some(
      (it) => classifyProcedureItem(it).kind === 'general_first_aid_ref',
    );
    const isGeneralOpen = Boolean(expandedFirstAid[procNumber]);
    let renderedGeneralBlock = false;

    const renderGeneralFirstAidBox = (key: string) => (
      <View
        key={key}
        style={[
          styles.firstAidContainer,
          {
            backgroundColor: palette.firstAidBg,
            borderColor: palette.firstAidBorder,
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => toggleGeneralFirstAid(procNumber)}
          style={styles.firstAidToggleBtn}
          testID={`adr-general-first-aid-btn-${procNumber}`}
        >
          <View style={styles.firstAidToggleLeft}>
            <Ionicons name="medkit" size={18} color={palette.firstAidAccent} />
            <Text style={[styles.firstAidToggleText, { color: palette.firstAidAccent }]}>
              {isGeneralOpen
                ? 'Ukryj Ogólne zasady pierwszej pomocy'
                : 'Pokaż Ogólne zasady pierwszej pomocy'}
            </Text>
          </View>
          <Ionicons
            name={isGeneralOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={palette.firstAidAccent}
          />
        </TouchableOpacity>

        {isGeneralOpen ? (
          <View style={[styles.firstAidList, { borderTopColor: palette.firstAidBorder }]}>
            {ADR_PROCEDURES_DB._generalFirstAid.map((aidItem, idx) => {
              const classified = classifyProcedureItem(aidItem);
              if (classified.kind === 'warning') {
                return (
                  <View
                    key={`gfa-${idx}`}
                    style={[
                      styles.warningItemBox,
                      {
                        backgroundColor: palette.warningBg,
                        borderColor: palette.warningBorder,
                      },
                    ]}
                  >
                    <Text style={[styles.warningItemText, { color: palette.warningText }]}>
                      <Text style={styles.boldText}>{classified.prefix} </Text>
                      {classified.text}
                    </Text>
                  </View>
                );
              }
              if (classified.kind === 'sub_bullet') {
                return (
                  <View key={`gfa-${idx}`} style={styles.subBulletRow}>
                    <Text style={[styles.subBulletDash, { color: palette.firstAidAccent }]}>–</Text>
                    <Text style={[styles.itemText, { color: palette.text }]}>{classified.text}</Text>
                  </View>
                );
              }
              return (
                <View key={`gfa-${idx}`} style={styles.bulletRow}>
                  <Text style={[styles.bulletDot, { color: palette.firstAidAccent }]}>•</Text>
                  <Text style={[styles.itemText, { color: palette.text }]}>{classified.text}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
    );

    const nodes = items.map((rawItem, idx) => {
      const classified = classifyProcedureItem(rawItem);
      if (!classified.text && classified.kind !== 'warning') return null;

      if (classified.kind === 'general_first_aid_ref') {
        renderedGeneralBlock = true;
        return renderGeneralFirstAidBox(`gfa-ref-${idx}`);
      }

      if (classified.kind === 'label') {
        return (
          <Text
            key={`lbl-${idx}`}
            style={[
              styles.inlineLabel,
              idx === 0 && styles.inlineLabelFirst,
              { color: palette.text },
            ]}
          >
            {classified.text}
          </Text>
        );
      }

      if (classified.kind === 'warning') {
        return (
          <View
            key={`warn-${idx}`}
            style={[
              styles.warningItemBox,
              {
                backgroundColor: palette.warningBg,
                borderColor: palette.warningBorder,
              },
            ]}
          >
            <Text style={[styles.warningItemText, { color: palette.warningText }]}>
              <Text style={styles.boldText}>{classified.prefix} </Text>
              {classified.text}
            </Text>
          </View>
        );
      }

      if (classified.kind === 'sub_bullet') {
        return (
          <View key={`sub-${idx}`} style={styles.subBulletRow}>
            <Text style={[styles.subBulletDash, { color: palette.textSecondary }]}>–</Text>
            <Text style={[styles.itemText, { color: palette.text }]}>{classified.text}</Text>
          </View>
        );
      }

      return (
        <View key={`item-${idx}`} style={styles.bulletRow}>
          <Text style={[styles.bulletDot, { color: palette.primary }]}>•</Text>
          <Text style={[styles.itemText, { color: palette.text }]}>{classified.text}</Text>
        </View>
      );
    });

    if (isFirstAidSubsection && !hasGeneralRef && !renderedGeneralBlock) {
      nodes.push(renderGeneralFirstAidBox(`gfa-fallback-${procNumber}`));
    }

    return nodes;
  };

  const renderSubsection = (sub: AdrProcedureSubsection, procNumber: string, subIndex: number) => {
    const isFirstAid = sub.title.toUpperCase().includes('PIERWSZA POMOC');
    const subIcon = getSubsectionIcon(sub.title);

    return (
      <View
        key={`${procNumber}-sub-${subIndex}`}
        style={[styles.subsectionBlock, { borderTopColor: palette.border }]}
      >
        <View style={styles.subsectionHeader}>
          <Ionicons name={subIcon} size={16} color={palette.textSecondary} />
          <Text style={[styles.subsectionTitle, { color: palette.text }]}>{sub.title}</Text>
        </View>
        <View style={styles.subsectionBody}>
          {renderProcedureItems(sub.items, procNumber, isFirstAid)}
        </View>
      </View>
    );
  };

  const renderSection = (section: AdrProcedureSection, procNumber: string, secIndex: number) => {
    const meta = getSectionMeta(section.heading, palette.isDark);
    return (
      <View
        key={`${procNumber}-sec-${secIndex}`}
        style={[
          styles.sectionCard,
          {
            backgroundColor: palette.surface,
            borderColor: meta.headerBorder,
          },
        ]}
      >
        <View
          style={[
            styles.sectionHeader,
            {
              backgroundColor: meta.headerBg,
              borderBottomColor: meta.headerBorder,
            },
          ]}
        >
          <Ionicons name={meta.icon} size={18} color={meta.accent} />
          <Text style={[styles.sectionHeading, { color: meta.accent }]}>{section.heading}</Text>
        </View>

        {section.subsections.map((sub, subIdx) => renderSubsection(sub, procNumber, subIdx))}
      </View>
    );
  };

  const renderProcedureGroup = (
    group: AdrProcedureGroup,
    unNumber: string,
    isMultiProcedure: boolean,
  ) => {
    const isExpanded = Boolean(expandedProcs[group.procNumber]);
    const proc = group.procedure;

    return (
      <View
        key={`proc-${group.procNumber}`}
        style={[
          styles.procedureCard,
          {
            backgroundColor: palette.card,
            borderColor: group.hasPolymerizationRisk ? palette.polyBorder : palette.border,
          },
        ]}
        testID={`adr-procedure-card-${group.procNumber}`}
      >
        {/* Header karty procedury (zawsze widoczny: numer procedury, P, tytuł i substancje) */}
        <TouchableOpacity
          activeOpacity={0.82}
          onPress={() => toggleProcedure(group.procNumber)}
          style={styles.procedureCardHeader}
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
        >
          <View style={styles.badgeRow}>
            <View style={styles.unPlateBadge}>
              <Text style={styles.unPlateText}>UN {unNumber}</Text>
            </View>
            <View style={[styles.procBadge, { backgroundColor: ADR_RED }]}>
              <Text style={styles.procBadgeText}>
                PROCEDURA {group.procNumber}
                {group.hasPolymerizationRisk ? 'P' : ''}
              </Text>
            </View>
            <View style={styles.expandChevronWrap}>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={palette.textSecondary}
              />
            </View>
          </View>

          {group.hasPolymerizationRisk ? (
            <View
              style={[
                styles.polyWarningBox,
                {
                  backgroundColor: palette.polyBg,
                  borderColor: palette.polyBorder,
                },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={palette.polyText} />
              <Text style={[styles.polyWarningText, { color: palette.polyText }]}>
                P – ryzyko gwałtownej polimeryzacji
              </Text>
            </View>
          ) : null}

          {proc?.title ? (
            <Text style={[styles.procedureTitle, { color: palette.text }]}>{proc.title}</Text>
          ) : null}

          {/* Lista nazw substancji dla tej procedury */}
          <View style={styles.materialsBlock}>
            <Text style={[styles.materialsLabel, { color: palette.textSecondary }]}>
              {group.materials.length === 1 ? 'Substancja:' : `Substancje (${group.materials.length}):`}
            </Text>
            {group.materials.map((mat, idx) => (
              <View key={`${group.procNumber}-mat-${idx}`} style={styles.materialRow}>
                <Text style={[styles.materialBullet, { color: ADR_ORANGE }]}>▪</Text>
                <Text style={[styles.materialName, { color: palette.text }]}>{mat.name}</Text>
                {mat.poly && !group.materials.every((m) => m.poly) ? (
                  <View style={[styles.miniPolyTag, { backgroundColor: ADR_RED }]}>
                    <Text style={styles.miniPolyTagText}>P</Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>

          {isMultiProcedure ? (
            <View
              style={[
                styles.toggleHintRow,
                {
                  backgroundColor: palette.chipBg,
                  borderColor: palette.chipBorder,
                },
              ]}
            >
              <Text style={[styles.toggleHintText, { color: palette.text }]}>
                {isExpanded ? 'Zwiń treść procedury' : 'Rozwiń pełną procedurę'}
              </Text>
              <Ionicons
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={palette.textSecondary}
              />
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Pełna treść procedury */}
        {isExpanded ? (
          <View style={styles.procedureBody}>
            {proc ? (
              proc.sections.map((sec, secIdx) => renderSection(sec, group.procNumber, secIdx))
            ) : (
              <View
                style={[
                  styles.missingProcBox,
                  {
                    backgroundColor: palette.warningBg,
                    borderColor: palette.warningBorder,
                  },
                ]}
              >
                <Ionicons name="alert-circle-outline" size={20} color={palette.warningText} />
                <Text style={[styles.missingProcText, { color: palette.warningText }]}>
                  Brak szczegółowego opisu procedury {group.procNumber} w lokalnej bazie.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Pasek wyszukiwania numeru UN */}
      <View
        style={[
          styles.searchCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <Text style={[styles.searchLabel, { color: palette.textSecondary }]}>
          Numer rozpoznawczy materiału (dolna część tablicy ADR)
        </Text>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.inputWrapper,
              {
                backgroundColor: palette.inputBg,
                borderColor:
                  searchResult?.status === 'invalid' ? ADR_RED : palette.border,
              },
            ]}
          >
            <View style={styles.unPrefixBadge}>
              <Text style={styles.unPrefixText}>UN</Text>
            </View>
            <TextInput
              value={inputValue}
              onChangeText={(text) => {
                const digitsOnly = text.replace(/[^0-9]/g, '').slice(0, 4);
                setInputValue(digitsOnly);
                if (searchResult?.status === 'invalid') {
                  setSearchResult(null);
                }
              }}
              keyboardType="number-pad"
              maxLength={4}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
              placeholder="Wpisz numer UN (np. 1203)"
              placeholderTextColor={palette.textSecondary}
              style={[styles.input, { color: palette.text }]}
              testID="adr-un-input"
            />
            {inputValue.length > 0 ? (
              <TouchableOpacity
                onPress={handleClear}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Wyczyść numer UN"
                style={styles.clearButton}
                testID="adr-un-clear-btn"
              >
                <Ionicons name="close-circle" size={20} color={palette.textSecondary} />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            activeOpacity={0.82}
            onPress={handleSearch}
            style={[styles.searchButton, { backgroundColor: ADR_RED }]}
            testID="adr-un-search-btn"
          >
            <Ionicons name="search" size={18} color="#FFFFFF" />
            <Text style={styles.searchButtonText}>Szukaj</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stan początkowy (przed wyszukiwaniem) */}
      {!searchResult ? (
        <View
          style={[
            styles.hintBox,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
            },
          ]}
        >
          <Ionicons name="warning-outline" size={28} color={ADR_ORANGE} />
          <Text style={[styles.hintTitle, { color: palette.text }]}>
            Baza materiałów niebezpiecznych ADR (offline)
          </Text>
          <Text style={[styles.hintSubtitle, { color: palette.textSecondary }]}>
            Wpisz 4-cyfrowy numer UN (np. 1203, 1075, 1005, 3171), aby natychmiast sprawdzić nazwę
            substancji, strefy ewakuacji i pełną procedurę ratowniczą.
          </Text>
        </View>
      ) : null}

      {/* Błąd walidacji */}
      {searchResult?.status === 'invalid' ? (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: palette.warningBg,
              borderColor: palette.warningBorder,
            },
          ]}
          testID="adr-un-validation-error"
        >
          <Ionicons name="alert-circle-outline" size={22} color={palette.warningText} />
          <Text style={[styles.feedbackText, { color: palette.warningText }]}>
            {searchResult.validationError || 'Wpisz 4-cyfrowy numer UN'}
          </Text>
        </View>
      ) : null}

      {/* Brak wyników */}
      {searchResult?.status === 'not_found' ? (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: palette.polyBg,
              borderColor: palette.polyBorder,
            },
          ]}
          testID="adr-un-not-found"
        >
          <Ionicons name="search-outline" size={22} color={palette.polyText} />
          <Text style={[styles.feedbackText, { color: palette.polyText }]}>
            Nie znaleziono materiału dla numeru UN {searchResult.query}
          </Text>
        </View>
      ) : null}

      {/* Wyniki wyszukiwania */}
      {searchResult?.status === 'found' ? (
        <View style={styles.resultsContainer}>
          {searchResult.groups.length > 1 ? (
            <View
              style={[
                styles.multiBanner,
                {
                  backgroundColor: palette.infoBannerBg,
                  borderColor: palette.infoBannerBorder,
                },
              ]}
              testID="adr-multi-proc-banner"
            >
              <Ionicons name="git-branch-outline" size={20} color={palette.infoBannerText} />
              <Text style={[styles.multiBannerText, { color: palette.infoBannerText }]}>
                {formatProceduresFoundBanner(searchResult.groups.length, searchResult.query)}
              </Text>
            </View>
          ) : null}

          {searchResult.groups.map((group) =>
            renderProcedureGroup(group, searchResult.query, searchResult.groups.length > 1),
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  searchCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  searchLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 8,
    minHeight: 46,
  },
  unPrefixBadge: {
    backgroundColor: ADR_PLATE_BG,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#1A1A1A',
  },
  unPrefixText: {
    color: '#1A1A1A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  input: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
    marginLeft: 2,
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 46,
    borderRadius: 12,
  },
  searchButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  hintBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  hintTitle: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  hintSubtitle: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  feedbackText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  resultsContainer: {
    gap: 14,
  },
  multiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  multiBannerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  procedureCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  procedureCardHeader: {
    padding: 14,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  unPlateBadge: {
    backgroundColor: ADR_PLATE_BG,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#1A1A1A',
  },
  unPlateText: {
    color: '#1A1A1A',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  procBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
  },
  procBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  expandChevronWrap: {
    marginLeft: 'auto',
    paddingLeft: 4,
  },
  polyWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  polyWarningText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  procedureTitle: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  materialsBlock: {
    gap: 4,
  },
  materialsLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  materialRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  materialBullet: {
    fontSize: 14,
    lineHeight: 20,
  },
  materialName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
  miniPolyTag: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginTop: 2,
  },
  miniPolyTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  toggleHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 8,
    marginTop: 2,
  },
  toggleHintText: {
    fontSize: 13,
    fontWeight: '700',
  },
  procedureBody: {
    paddingHorizontal: 12,
    paddingBottom: 14,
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
  sectionHeading: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subsectionBlock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  subsectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  subsectionTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subsectionBody: {
    gap: 6,
  },
  inlineLabel: {
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 1,
  },
  inlineLabelFirst: {
    marginTop: 0,
  },
  warningItemBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginVertical: 2,
  },
  warningItemText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  boldText: {
    fontWeight: '800',
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  bulletDot: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '900',
  },
  subBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingLeft: 14,
  },
  subBulletDash: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '700',
  },
  itemText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 21,
  },
  firstAidContainer: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    marginVertical: 2,
  },
  firstAidToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  firstAidToggleLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  firstAidToggleText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  firstAidList: {
    borderTopWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  missingProcBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  missingProcText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
