import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { SkConfigChangeAnalysis } from '../../services/kdrSyncService';

interface SkConfigChangeConfirmModalProps {
  visible: boolean;
  analysis: SkConfigChangeAnalysis | null;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SkConfigChangeConfirmModal: React.FC<SkConfigChangeConfirmModalProps> = ({
  visible,
  analysis,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  if (!analysis || (analysis.kind !== 'kdr_changed' && analysis.kind !== 'sk_changed')) {
    return null;
  }

  const isSkChange = analysis.kind === 'sk_changed';
  const accentColor = isSkChange ? colors.error : colors.primary;
  const iconBg = isSkChange
    ? isDark
      ? 'rgba(239, 83, 80, 0.18)'
      : '#FDECEA'
    : isDark
      ? 'rgba(200, 16, 46, 0.18)'
      : '#FDECEF';

  const title = isSkChange ? 'Zmiana kodu SK' : 'Zmiana kryptonimu KDR';

  const description = isSkChange
    ? `Zmieniasz kod Stanowiska Kierowania z „${analysis.oldConfig.skCode}” na „${
        analysis.newConfig.skCode || 'brak'
      }”.\n\nWszystkie zapisane notatki z poprzedniego SK zostaną usunięte z serwera Firebase oraz z pamięci telefonu, aby nie zsynchronizowały się z nowym SK.`
    : analysis.newConfig.kdrName
      ? `Zmieniasz kryptonim KDR z „${analysis.oldConfig.kdrName}” na „${analysis.newConfig.kdrName}”.\n\nTwoje notatki z ostatnich 6 miesięcy zostaną skopiowane na serwer pod nowy kryptonim, a stare kopie spod poprzedniego kryptonimu zostaną usunięte z Firebase.`
      : `Usuwasz kryptonim KDR „${analysis.oldConfig.kdrName}”.\n\nStare kopie Twoich notatek zostaną usunięte z serwera Firebase. Lokalna historia notatek w telefonie pozostanie bez zmian.`;

  const safeNote = isSkChange
    ? 'Szablony opisu pozostają bezpieczne w pamięci telefonu.'
    : 'Szablony opisu, zdjęcia oraz lokalna kopia notatek pozostają bezpieczne w telefonie.';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onCancel();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!loading) onCancel();
        }}
      >
        <Pressable
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.headerRow}>
            <View style={[styles.iconBadge, { backgroundColor: iconBg }]}>
              <Ionicons
                name={isSkChange ? 'warning-outline' : 'swap-horizontal-outline'}
                size={24}
                color={accentColor}
              />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          </View>

          <Text style={[styles.description, { color: colors.text }]}>{description}</Text>

          <View
            style={[
              styles.safeBox,
              {
                backgroundColor: isDark ? 'rgba(76, 175, 80, 0.14)' : '#EDF7ED',
                borderColor: isDark ? 'rgba(76, 175, 80, 0.35)' : '#B7DFB9',
              },
            ]}
          >
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
            <Text style={[styles.safeText, { color: colors.text }]}>{safeNote}</Text>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={onCancel}
              disabled={loading}
              style={[
                styles.button,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              testID="sk-change-cancel-btn"
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>Anuluj</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirm}
              disabled={loading}
              style={[
                styles.button,
                { backgroundColor: accentColor, borderColor: accentColor },
              ]}
              testID="sk-change-confirm-btn"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>OK</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  safeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  safeText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  button: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
