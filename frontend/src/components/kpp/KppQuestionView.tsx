import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KPP_OPTION_KEYS, KppOptionKey, KppQuestion } from '../../types/kppTests';
import { getKppQuestionImage } from '../../data/kppQuestions';
import { KppPalette } from '../../utils/kppTheme';

export type KppQuestionViewMode = 'study' | 'exam' | 'exam_review' | 'answer_key';

interface KppQuestionViewProps {
  question: KppQuestion;
  palette: KppPalette;
  mode: KppQuestionViewMode;
  selectedOption?: KppOptionKey;
  onSelectOption?: (option: KppOptionKey) => void;
  disabled?: boolean;
  subtitleBadge?: string;
}

export function KppQuestionView({
  question,
  palette,
  mode,
  selectedOption,
  onSelectOption,
  disabled = false,
  subtitleBadge,
}: KppQuestionViewProps) {
  const scrollRef = useRef<ScrollView>(null);
  const questionImage = getKppQuestionImage(question.imageKey);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [question.id]);

  const getOptionAppearance = (optionKey: KppOptionKey) => {
    const isCorrect = optionKey === question.correct;
    const isSelected = selectedOption === optionKey;

    if (mode === 'answer_key') {
      if (isCorrect) {
        return {
          bg: palette.correctBg,
          border: palette.correctBorder,
          text: palette.correctText,
          badgeBg: palette.correctBadgeBg,
          badgeText: palette.correctBadgeText,
          icon: 'checkmark-circle' as const,
          iconColor: palette.correctBorder,
        };
      }
      return {
        bg: palette.optionBg,
        border: palette.optionBorder,
        text: palette.optionText,
        badgeBg: palette.optionBadgeBg,
        badgeText: palette.optionBadgeText,
        icon: null,
        iconColor: palette.optionText,
      };
    }

    if (mode === 'exam') {
      if (isSelected) {
        return {
          bg: palette.selectedBg,
          border: palette.selectedBorder,
          text: palette.selectedText,
          badgeBg: palette.selectedBadgeBg,
          badgeText: palette.selectedBadgeText,
          icon: 'radio-button-on' as const,
          iconColor: palette.selectedBorder,
        };
      }
      return {
        bg: palette.optionBg,
        border: palette.optionBorder,
        text: palette.optionText,
        badgeBg: palette.optionBadgeBg,
        badgeText: palette.optionBadgeText,
        icon: null,
        iconColor: palette.optionText,
      };
    }

    if (mode === 'exam_review') {
      if (isCorrect) {
        return {
          bg: palette.correctBg,
          border: palette.correctBorder,
          text: palette.correctText,
          badgeBg: palette.correctBadgeBg,
          badgeText: palette.correctBadgeText,
          icon: 'checkmark-circle' as const,
          iconColor: palette.correctBorder,
        };
      }
      if (isSelected && !isCorrect) {
        return {
          bg: palette.wrongBg,
          border: palette.wrongBorder,
          text: palette.wrongText,
          badgeBg: palette.wrongBadgeBg,
          badgeText: palette.wrongBadgeText,
          icon: 'close-circle' as const,
          iconColor: palette.wrongBorder,
        };
      }
      return {
        bg: palette.optionBg,
        border: palette.optionBorder,
        text: palette.optionText,
        badgeBg: palette.optionBadgeBg,
        badgeText: palette.optionBadgeText,
        icon: null,
        iconColor: palette.optionText,
      };
    }

    // mode === 'study'
    if (selectedOption) {
      if (isCorrect) {
        return {
          bg: palette.correctBg,
          border: palette.correctBorder,
          text: palette.correctText,
          badgeBg: palette.correctBadgeBg,
          badgeText: palette.correctBadgeText,
          icon: 'checkmark-circle' as const,
          iconColor: palette.correctBorder,
        };
      }
      if (isSelected && !isCorrect) {
        return {
          bg: palette.wrongBg,
          border: palette.wrongBorder,
          text: palette.wrongText,
          badgeBg: palette.wrongBadgeBg,
          badgeText: palette.wrongBadgeText,
          icon: 'close-circle' as const,
          iconColor: palette.wrongBorder,
        };
      }
    }

    return {
      bg: palette.optionBg,
      border: palette.optionBorder,
      text: palette.optionText,
      badgeBg: palette.optionBadgeBg,
      badgeText: palette.optionBadgeText,
      icon: null,
      iconColor: palette.optionText,
    };
  };

  const isInteractive = !disabled && (mode === 'exam' || mode === 'study');

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.scrollView}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Question card */}
      <View
        style={[
          styles.questionCard,
          {
            backgroundColor: palette.card,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={styles.questionHeaderRow}>
          <View style={[styles.questionNumberPill, { backgroundColor: palette.biuroAccent }]}>
            <Text style={styles.questionNumberText}>Pytanie {question.id}</Text>
          </View>
          {subtitleBadge ? (
            <Text style={[styles.subtitleBadge, { color: palette.textSecondary }]}>
              {subtitleBadge}
            </Text>
          ) : null}
        </View>

        <Text style={[styles.questionText, { color: palette.text }]}>
          {question.question}
        </Text>

        {questionImage ? (
          <View
            style={[
              styles.imageWrapper,
              {
                backgroundColor: palette.imageContainerBg,
                borderColor: palette.imageContainerBorder,
              },
            ]}
          >
            <Image
              source={questionImage}
              style={styles.questionImage}
              resizeMode="contain"
              accessibilityLabel={`Ilustracja do pytania ${question.id}`}
            />
          </View>
        ) : null}
      </View>

      {/* Options A-E */}
      <View style={styles.optionsList}>
        {KPP_OPTION_KEYS.map((optionKey) => {
          const appearance = getOptionAppearance(optionKey);
          const optionText = question.options[optionKey];

          return (
            <TouchableOpacity
              key={optionKey}
              activeOpacity={isInteractive ? 0.78 : 1}
              disabled={!isInteractive}
              onPress={() => onSelectOption?.(optionKey)}
              style={[
                styles.optionCard,
                {
                  backgroundColor: appearance.bg,
                  borderColor: appearance.border,
                },
              ]}
              testID={`kpp-option-${optionKey}`}
            >
              <View style={[styles.optionBadge, { backgroundColor: appearance.badgeBg }]}>
                <Text style={[styles.optionBadgeText, { color: appearance.badgeText }]}>
                  {optionKey}
                </Text>
              </View>

              <Text style={[styles.optionText, { color: appearance.text }]}>
                {optionText}
              </Text>

              {appearance.icon ? (
                <Ionicons
                  name={appearance.icon}
                  size={22}
                  color={appearance.iconColor}
                  style={styles.optionIcon}
                />
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
    gap: 14,
  },
  questionCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  questionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  questionNumberPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  questionNumberText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  subtitleBadge: {
    fontSize: 12,
    fontWeight: '600',
  },
  questionText: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '600',
  },
  imageWrapper: {
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionImage: {
    width: '100%',
    height: 190,
  },
  optionsList: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 13,
    paddingHorizontal: 14,
    minHeight: 58,
    gap: 12,
  },
  optionBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionBadgeText: {
    fontSize: 14,
    fontWeight: '800',
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
  },
  optionIcon: {
    flexShrink: 0,
  },
});
