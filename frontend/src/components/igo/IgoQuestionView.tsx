import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getIgoQuestionImage, IGO_SECTIONS_BY_ID } from '../../data/igoQuestions';
import { IgoOptionKey, IgoQuestion } from '../../types/igoTests';
import { getAvailableIgoOptionEntries } from '../../utils/igoHelpers';
import { KppPalette } from '../../utils/kppTheme';
import { IgoImageZoomModal } from './IgoImageZoomModal';

export type IgoQuestionViewMode = 'study' | 'answer_key';

interface IgoQuestionViewProps {
  question: IgoQuestion;
  palette: KppPalette;
  mode: IgoQuestionViewMode;
  selectedOption?: IgoOptionKey;
  onSelectOption?: (option: IgoOptionKey) => void;
  disabled?: boolean;
  subtitleBadge?: string;
}

export function IgoQuestionView({
  question,
  palette,
  mode,
  selectedOption,
  onSelectOption,
  disabled = false,
  subtitleBadge,
}: IgoQuestionViewProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [zoomVisible, setZoomVisible] = useState(false);

  const questionImage = getIgoQuestionImage(question.imageKey);
  const section = IGO_SECTIONS_BY_ID.get(question.sectionId);
  const optionEntries = useMemo(
    () => getAvailableIgoOptionEntries(question.options),
    [question.options],
  );

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    setZoomVisible(false);
  }, [question.id]);

  const getOptionAppearance = (optionKey: IgoOptionKey) => {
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

  const isInteractive = !disabled && mode === 'study';
  const sectionRoman = question.sectionRoman || section?.roman || String(question.sectionId);
  const pdfLabel = question.pdfNumber || String(question.id);

  return (
    <>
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
              <Text style={styles.questionNumberText}>
                Dział {sectionRoman} • Nr {pdfLabel}
              </Text>
            </View>
            {subtitleBadge ? (
              <Text style={[styles.subtitleBadge, { color: palette.textSecondary }]}>
                {subtitleBadge}
              </Text>
            ) : null}
          </View>

          {section?.name ? (
            <Text
              style={[styles.sectionNameText, { color: palette.textSecondary }]}
              numberOfLines={2}
            >
              {section.name}
            </Text>
          ) : null}

          <Text style={[styles.questionText, { color: palette.text }]}>
            {question.question}
          </Text>

          {questionImage ? (
            <TouchableOpacity
              activeOpacity={0.86}
              onPress={() => setZoomVisible(true)}
              style={[
                styles.imageWrapper,
                {
                  backgroundColor: '#FFFFFF',
                  borderColor: palette.imageContainerBorder,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Ilustracja do pytania nr ${pdfLabel}. Dotknij, aby powiększyć.`}
              testID="igo-question-image-btn"
            >
              <Image
                source={questionImage}
                style={styles.questionImage}
                resizeMode="contain"
              />
              <View style={styles.zoomHintPill}>
                <Ionicons name="expand-outline" size={14} color="#FFFFFF" />
                <Text style={styles.zoomHintText}>Powiększ</Text>
              </View>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Dynamic Options (2 to 5) */}
        <View style={styles.optionsList}>
          {optionEntries.map(([optionKey, optionText]) => {
            const appearance = getOptionAppearance(optionKey);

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
                testID={`igo-option-${optionKey}`}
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

      <IgoImageZoomModal
        visible={zoomVisible && Boolean(questionImage)}
        source={questionImage}
        caption={`Dział ${sectionRoman} • Nr ${pdfLabel}`}
        onClose={() => setZoomVisible(false)}
      />
    </>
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
    marginBottom: 6,
    gap: 8,
    flexWrap: 'wrap',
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
  sectionNameText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  questionText: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
  },
  imageWrapper: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  questionImage: {
    width: '100%',
    height: 220,
  },
  zoomHintPill: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  zoomHintText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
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
    paddingHorizontal: 13,
    gap: 12,
  },
  optionBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  optionBadgeText: {
    fontSize: 15,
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
    marginLeft: 2,
  },
});
