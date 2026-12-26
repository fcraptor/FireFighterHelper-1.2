import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KppQuestion } from '../../types/kppTests';
import { KppPalette } from '../../utils/kppTheme';
import { parseQuestionNumberInput, searchKppQuestions } from '../../utils/kppHelpers';

interface KppSearchModalProps {
  visible: boolean;
  questions: readonly KppQuestion[];
  palette: KppPalette;
  onClose: () => void;
  onSelectQuestion: (questionId: number) => void;
}

export function KppSearchModal({
  visible,
  questions,
  palette,
  onClose,
  onSelectQuestion,
}: KppSearchModalProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setFeedback(null);
    }
  }, [visible]);

  const trimmed = query.trim();
  const isNumericQuery = /^\d+$/.test(trimmed);

  const matchedQuestions = useMemo(() => {
    if (!trimmed) return [];

    if (isNumericQuery) {
      const id = parseQuestionNumberInput(trimmed, questions.length);
      if (id === null) return [];
      const found = questions.find((q) => q.id === id);
      return found ? [found] : [];
    }

    return searchKppQuestions(questions, trimmed);
  }, [trimmed, isNumericQuery, questions]);

  const handleSearchPress = () => {
    if (!trimmed) {
      setFeedback(`Wpisz numer pytania (1–${questions.length}) lub co najmniej 3 litery.`);
      return;
    }

    if (isNumericQuery) {
      const id = parseQuestionNumberInput(trimmed, questions.length);
      if (id === null) {
        setFeedback(`Numer pytania musi mieścić się w zakresie 1–${questions.length}.`);
        return;
      }
      setFeedback(null);
      onSelectQuestion(id);
      return;
    }

    if (trimmed.length < 3) {
      setFeedback('Wpisz co najmniej 3 litery, aby przeszukać treść pytań.');
      return;
    }

    if (matchedQuestions.length === 0) {
      setFeedback('Nie znaleziono pytań pasujących do podanej frazy.');
      return;
    }

    setFeedback(null);
  };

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
        <View style={[styles.searchBox, { backgroundColor: palette.card, borderBottomColor: palette.border }]}>
          <View style={styles.inputRow}>
            <TextInput
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                if (feedback) setFeedback(null);
              }}
              placeholder={`Numer (1–${questions.length}) lub min. 3 litery...`}
              placeholderTextColor={palette.inputPlaceholder}
              returnKeyType="search"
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
              Wpisz numer i kliknij „Szukaj” albo wpisz min. 3 litery, aby zobaczyć pasujące pytania.
            </Text>
          )}
        </View>

        {/* Results */}
        <FlatList
          data={matchedQuestions}
          keyExtractor={(item) => String(item.id)}
          keyboardShouldPersistTaps="handled"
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
            trimmed.length >= 3 && !isNumericQuery ? (
              <View style={styles.emptyBox}>
                <Ionicons name="search-outline" size={44} color={palette.textSecondary} />
                <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
                  Brak pytań zawierających „{trimmed}”
                </Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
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
              <View style={[styles.resultBadge, { backgroundColor: palette.biuroAccent }]}>
                <Text style={styles.resultBadgeText}>{item.id}</Text>
              </View>
              <Text style={[styles.resultText, { color: palette.text }]} numberOfLines={3}>
                {item.question}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={palette.textSecondary} />
            </TouchableOpacity>
          )}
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
    gap: 10,
  },
  input: {
    flex: 1,
    height: 46,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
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
    fontSize: 15,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
    marginTop: 8,
    lineHeight: 17,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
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
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  resultBadge: {
    minWidth: 38,
    height: 30,
    borderRadius: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  resultText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
  },
});
