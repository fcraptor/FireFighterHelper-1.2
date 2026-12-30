import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  ListRenderItem,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IgoQuestion } from '../../types/igoTests';
import {
  findIgoQuestionByPdfNumber,
  looksLikeIgoPdfNumberQuery,
  searchIgoQuestions,
} from '../../utils/igoHelpers';
import { KppPalette } from '../../utils/kppTheme';

const SEARCH_DEBOUNCE_MS = 220;

interface IgoSearchModalProps {
  visible: boolean;
  questions: readonly IgoQuestion[];
  questionsByPdfNumber: ReadonlyMap<string, IgoQuestion>;
  maxPdfNumberLabel: string;
  palette: KppPalette;
  onClose: () => void;
  onSelectQuestion: (questionId: number) => void;
}

export function IgoSearchModal({
  visible,
  questions,
  questionsByPdfNumber,
  maxPdfNumberLabel,
  palette,
  onClose,
  onSelectQuestion,
}: IgoSearchModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setDebouncedQuery('');
      setFeedback(null);
    }
  }, [visible]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const trimmedImmediate = query.trim();
  const trimmedDebounced = debouncedQuery.trim();
  const isPdfNumQuery = looksLikeIgoPdfNumberQuery(trimmedDebounced);

  const matchedQuestions = useMemo(
    () => searchIgoQuestions(questions, trimmedDebounced),
    [questions, trimmedDebounced],
  );

  const handleSearchPress = () => {
    if (!trimmedImmediate) {
      setFeedback(`Wpisz numer pytania (${maxPdfNumberLabel}) lub co najmniej 3 litery.`);
      return;
    }

    if (looksLikeIgoPdfNumberQuery(trimmedImmediate)) {
      const exact = findIgoQuestionByPdfNumber(questionsByPdfNumber, trimmedImmediate);
      if (exact) {
        setFeedback(null);
        onSelectQuestion(exact.id);
        return;
      }
      setFeedback(`Nie znaleziono pytania o numerze „${trimmedImmediate}” (${maxPdfNumberLabel}).`);
      return;
    }

    if (trimmedImmediate.length < 3) {
      setFeedback('Wpisz co najmniej 3 litery, aby przeszukać treść pytań.');
      return;
    }

    const immediateMatches = searchIgoQuestions(questions, trimmedImmediate);
    setDebouncedQuery(query);
    if (immediateMatches.length === 0) {
      setFeedback('Nie znaleziono pytań pasujących do podanej frazy.');
      return;
    }

    setFeedback(null);
  };

  const renderItem: ListRenderItem<IgoQuestion> = useCallback(
    ({ item }) => (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => onSelectQuestion(item.id)}
        style={[
          styles.resultCard,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.resultContent}>
          <View style={styles.resultMetaRow}>
            <View style={[styles.resultBadge, { backgroundColor: palette.biuroAccent }]}>
              <Text style={styles.resultBadgeText}>
                Dział {item.sectionRoman} • Nr {item.pdfNumber}
              </Text>
            </View>
          </View>
          <Text style={[styles.resultText, { color: palette.text }]} numberOfLines={3}>
            {item.question}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={palette.textSecondary} />
      </TouchableOpacity>
    ),
    [onSelectQuestion, palette.biuroAccent, palette.border, palette.card, palette.text, palette.textSecondary],
  );

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[
          styles.container,
          {
            backgroundColor: palette.background,
            paddingTop: insets.top,
          },
        ]}
      >
        {/* Top bar */}
        <View style={[styles.header, { backgroundColor: palette.headerBg }]}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="arrow-back" size={24} color={palette.headerText} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.headerText }]}>Szukaj pytania</Text>
        </View>

        {/* Search bar */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.card, borderBottomColor: palette.border },
          ]}
        >
          <View style={styles.inputRow}>
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                if (feedback) setFeedback(null);
              }}
              placeholder="Numer (np. 312, 738a) lub min. 3 litery..."
              placeholderTextColor={palette.inputPlaceholder}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={handleSearchPress}
              autoFocus
              style={[
                styles.input,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.inputBorder,
                  color: palette.text,
                },
              ]}
            />
            {query.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  setDebouncedQuery('');
                  setFeedback(null);
                }}
                style={styles.clearBtn}
                hitSlop={8}
                accessibilityLabel="Wyczyść wyszukiwanie"
              >
                <Ionicons name="close-circle" size={20} color={palette.textSecondary} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.searchBtn, { backgroundColor: palette.biuroAccent }]}
              onPress={handleSearchPress}
              activeOpacity={0.85}
            >
              <Ionicons name="search" size={18} color="#FFFFFF" />
              <Text style={styles.searchBtnText}>Szukaj</Text>
            </TouchableOpacity>
          </View>

          {feedback ? (
            <Text style={[styles.feedbackText, { color: palette.wrongBorder }]}>{feedback}</Text>
          ) : (
            <Text style={[styles.hintText, { color: palette.textSecondary }]}>
              Wpisz numer PDF (np. 738a) i kliknij „Szukaj” albo wpisz min. 3 litery z treści pytania.
            </Text>
          )}
        </View>

        {/* Results */}
        <FlatList
          data={matchedQuestions}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(24, insets.bottom + 16) },
          ]}
          ListHeaderComponent={
            matchedQuestions.length > 0 ? (
              <Text style={[styles.resultsCount, { color: palette.textSecondary }]}>
                Znaleziono: {matchedQuestions.length}
              </Text>
            ) : null
          }
          ListEmptyComponent={
            (trimmedDebounced.length >= 3 || isPdfNumQuery) && trimmedDebounced.length > 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="search-outline" size={44} color={palette.textSecondary} />
                <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                  Brak pytań pasujących do „{trimmedDebounced}”
                </Text>
              </View>
            ) : null
          }
        />
      </KeyboardAvoidingView>
    </Modal>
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
  headerTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  searchBox: {
    padding: 14,
    borderBottomWidth: 1,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 46,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  clearBtn: {
    padding: 4,
  },
  searchBtn: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  searchBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  hintText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 16,
  },
  feedbackText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    padding: 14,
    gap: 10,
  },
  resultsCount: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 13,
    gap: 10,
  },
  resultContent: {
    flex: 1,
    gap: 6,
  },
  resultMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  resultBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  resultBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  resultText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
