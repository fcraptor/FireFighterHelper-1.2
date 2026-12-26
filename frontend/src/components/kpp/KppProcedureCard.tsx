import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { KppProcedureItem } from '../../data/kppProcedures';

interface KppProcedureCardProps {
  item: KppProcedureItem;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export function KppProcedureCard({
  item,
  isFavorite,
  onToggleFavorite,
}: KppProcedureCardProps) {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';
  const [expanded, setExpanded] = useState(false);

  const warnBg = isDark ? 'rgba(211, 47, 47, 0.18)' : '#FFEBEE';
  const warnBorder = isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A';
  const warnText = isDark ? '#FF8A80' : '#B71C1C';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderLeftColor: item.accent,
        },
      ]}
    >
      {/* Klikalny nagłówek: ikona, tytuł, gwiazdka, strzałka rozwinięcia */}
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.headerRow}
      >
        <View style={[styles.iconWrap, { backgroundColor: item.accent }]}>
          <Ionicons name={item.icon} size={18} color="#FFFFFF" />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
        <TouchableOpacity
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          style={styles.favBtn}
        >
          <Ionicons
            name={isFavorite ? 'star' : 'star-outline'}
            size={21}
            color={isFavorite ? colors.accent : colors.textSecondary}
          />
        </TouchableOpacity>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      {/* Rozwijana treść postępowania (ERC 2025 / KPP) */}
      {expanded && (
        <View style={[styles.bodyWrap, { borderTopColor: colors.border }]}>
          <View style={styles.stepsList}>
            {item.steps.map((step, idx) => (
              <View key={`${item.key}-step-${idx}`} style={styles.stepRow}>
                <Text style={[styles.stepBullet, { color: item.accent }]}>•</Text>
                <Text style={[styles.stepText, { color: colors.text }]}>{step}</Text>
              </View>
            ))}
          </View>

          {item.warning && (
            <View
              style={[
                styles.warningBox,
                { backgroundColor: warnBg, borderColor: warnBorder },
              ]}
            >
              <Ionicons name="alert-circle" size={16} color={warnText} style={styles.warningIcon} />
              <Text style={[styles.warningText, { color: warnText }]}>{item.warning}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 4,
    marginBottom: 9,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 20,
  },
  favBtn: {
    padding: 4,
  },
  bodyWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 8,
  },
  stepsList: {
    gap: 5,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  stepBullet: {
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '900',
  },
  stepText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    marginTop: 2,
  },
  warningIcon: {
    marginTop: 1,
  },
  warningText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '700',
  },
});
