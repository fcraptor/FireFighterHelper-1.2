import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KppPalette } from '../../utils/kppTheme';

interface KppBottomNavBarProps {
  palette: KppPalette;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  hideRightButton?: boolean;
  rightLabel?: string;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  rightAccentColor?: string;
  centerText?: string;
}

export function KppBottomNavBar({
  palette,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  hideRightButton = false,
  rightLabel = 'Następne',
  rightIcon = 'arrow-forward',
  rightAccentColor,
  centerText,
}: KppBottomNavBarProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(12, insets.bottom + 8);

  const rightBg = canGoNext
    ? rightAccentColor || palette.navBtnBg
    : palette.navBtnDisabledBg;
  const rightTextColor = canGoNext ? palette.navBtnText : palette.navBtnDisabledText;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.bottomBarBg,
          borderTopColor: palette.bottomBarBorder,
          paddingBottom: bottomPadding,
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={!canGoPrev}
        onPress={onPrev}
        style={[
          styles.navButton,
          {
            backgroundColor: canGoPrev ? palette.navBtnBg : palette.navBtnDisabledBg,
          },
        ]}
        testID="kpp-nav-prev"
        accessibilityLabel="Poprzednie pytanie"
      >
        <Ionicons
          name="arrow-back"
          size={20}
          color={canGoPrev ? palette.navBtnText : palette.navBtnDisabledText}
        />
        <Text
          style={[
            styles.navButtonText,
            { color: canGoPrev ? palette.navBtnText : palette.navBtnDisabledText },
          ]}
        >
          Poprzednie
        </Text>
      </TouchableOpacity>

      {centerText ? (
        <Text style={[styles.centerText, { color: palette.textSecondary }]} numberOfLines={1}>
          {centerText}
        </Text>
      ) : null}

      {hideRightButton ? (
        <View style={styles.rightPlaceholder} />
      ) : (
        <TouchableOpacity
          activeOpacity={0.8}
          disabled={!canGoNext}
          onPress={onNext}
          style={[styles.navButton, { backgroundColor: rightBg }]}
          testID="kpp-nav-next"
          accessibilityLabel={rightLabel}
        >
          <Text style={[styles.navButtonText, { color: rightTextColor }]} numberOfLines={1}>
            {rightLabel}
          </Text>
          <Ionicons name={rightIcon} size={20} color={rightTextColor} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    gap: 12,
  },
  navButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 8,
    minHeight: 48,
  },
  navButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  centerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  rightPlaceholder: {
    flex: 1,
    minHeight: 48,
  },
});
