import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KppPalette } from '../../utils/kppTheme';

export interface KppConfirmAction {
  label: string;
  variant?: 'primary' | 'danger' | 'secondary';
  onPress: () => void;
}

export interface KppConfirmModalProps {
  visible: boolean;
  title: string;
  message?: string;
  palette: KppPalette;
  actions: KppConfirmAction[];
  stacked?: boolean;
  onRequestClose: () => void;
}

export function KppConfirmModal({
  visible,
  title,
  message,
  palette,
  actions,
  stacked = false,
  onRequestClose,
}: KppConfirmModalProps) {
  const insets = useSafeAreaInsets();
  const shouldStack = stacked || actions.length > 2 || actions.some((a) => a.label.length > 14);

  const getButtonStyle = (variant: KppConfirmAction['variant']) => {
    switch (variant) {
      case 'danger':
        return { bg: palette.wrongBadgeBg, text: '#FFFFFF', border: palette.wrongBadgeBg };
      case 'primary':
        return { bg: palette.biuroAccent, text: '#FFFFFF', border: palette.biuroAccent };
      default:
        return { bg: palette.optionBg, text: palette.text, border: palette.border };
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onRequestClose}
      statusBarTranslucent
    >
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: palette.modalOverlay,
            paddingBottom: Math.max(20, insets.bottom + 12),
          },
        ]}
      >
        <Pressable style={styles.backdrop} onPress={onRequestClose} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
            },
          ]}
        >
          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
          {message ? (
            <Text style={[styles.message, { color: palette.textSecondary }]}>{message}</Text>
          ) : null}

          <View style={shouldStack ? styles.actionsColumn : styles.actionsRow}>
            {actions.map((action, index) => {
              const btn = getButtonStyle(action.variant);
              return (
                <TouchableOpacity
                  key={`${action.label}-${index}`}
                  activeOpacity={0.85}
                  onPress={action.onPress}
                  style={[
                    styles.actionButton,
                    !shouldStack && styles.actionButtonRow,
                    {
                      backgroundColor: btn.bg,
                      borderColor: btn.border,
                    },
                  ]}
                >
                  <Text style={[styles.actionButtonText, { color: btn.text }]}>
                    {action.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 22,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  actionsColumn: {
    flexDirection: 'column',
    gap: 10,
    marginTop: 4,
  },
  actionButton: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonRow: {
    flex: 1,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
});
