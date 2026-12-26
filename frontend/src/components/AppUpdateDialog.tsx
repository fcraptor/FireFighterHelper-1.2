import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { openPlayStore } from '../services/appUpdateService';

type AppUpdateDialogProps = {
  visible: boolean;
  latestVersion: string | null;
  message?: string;
  storeUrl?: string;
  onClose: () => void;
  onUpdate: () => void;
};

export function AppUpdateDialog({
  visible,
  latestVersion,
  message,
  storeUrl,
  onClose,
  onUpdate,
}: AppUpdateDialogProps) {
  const { colors } = useTheme();

  const contentMessage =
    message ||
    `Dostępna jest nowa wersja aplikacji${latestVersion ? ` ${latestVersion}` : ''}. Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek.`;

  const handleUpdate = async () => {
    await openPlayStore(storeUrl);
    onUpdate();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.modalContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Nowa wersja aplikacji</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{contentMessage}</Text>

          <View style={styles.buttonStack}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleUpdate}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryButtonText}>Przejdź do sklepu Play</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={onClose}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.secondaryButtonText, { color: colors.textSecondary }]}>POMIŃ</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 15, 23, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 20,
  },
  buttonStack: {
    gap: 12,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.4,
  },
});
