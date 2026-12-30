import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import {
  formatKdrShareCode,
  normalizeKdrShareCode,
  StoredIncident,
  takeOverKdrNoteByShareCode,
} from '../../services/kdrSyncService';

interface KdrTakeoverModalProps {
  visible: boolean;
  onClose: () => void;
  onTakenOver: (incident: StoredIncident) => void;
}

export const KdrTakeoverModal: React.FC<KdrTakeoverModalProps> = ({
  visible,
  onClose,
  onTakenOver,
}) => {
  const { colors } = useTheme();
  const [codeInput, setCodeInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setCodeInput('');
      setError(null);
      setLoading(false);
    }
  }, [visible]);

  const cleanDigits = normalizeKdrShareCode(codeInput);

  const handleClose = () => {
    if (loading) return;
    Keyboard.dismiss();
    onClose();
  };

  const handleTakeOver = async () => {
    if (loading) return;
    if (cleanDigits.length !== 6) {
      setError('Wpisz pełny 6-cyfrowy kod od poprzedniego KDR (np. 482-915).');
      return;
    }

    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    try {
      const incident = await takeOverKdrNoteByShareCode(cleanDigits);
      onTakenOver(incident);
    } catch (err: any) {
      setError(err?.message || 'Nie udało się przejąć notatki.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <Pressable
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="swap-horizontal-outline" size={22} color="#1565C0" />
              <Text style={[styles.title, { color: colors.text }]}>Przejmij notatkę KDR</Text>
            </View>
            <TouchableOpacity onPress={handleClose} disabled={loading} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            Poproś poprzedniego KDR o kliknięcie na dole jego notatki{' '}
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              „Przekaż KDR / Otwórz na PC (www)”
            </Text>{' '}
            i wpisz wyświetlony 6-cyfrowy kod.
          </Text>

          <TextInput
            value={codeInput}
            onChangeText={(text) => {
              setCodeInput(formatKdrShareCode(text));
              if (error) setError(null);
            }}
            placeholder="000-000"
            placeholderTextColor={colors.textSecondary}
            keyboardType="number-pad"
            maxLength={7}
            editable={!loading}
            autoFocus
            onSubmitEditing={() => {
              void handleTakeOver();
            }}
            style={[
              styles.codeInput,
              {
                color: colors.text,
                backgroundColor: colors.background,
                borderColor: error ? colors.error : '#1565C0',
              },
            ]}
            testID="kdr-takeover-code-input"
          />

          {error ? (
            <View style={[styles.errorBox, { borderColor: colors.error }]}>
              <Ionicons name="alert-circle-outline" size={18} color={colors.error} />
              <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
            </View>
          ) : (
            <Text style={[styles.hintText, { color: colors.textSecondary }]}>
              Cała treść i czasy zdarzenia zapiszą się jako Twoja notatka, a Twój kryptonim z
              aktualną godziną dopisze się automatycznie jako kolejny KDR w punkcie 31.
            </Text>
          )}

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handleClose}
              disabled={loading}
              style={[
                styles.button,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>Anuluj</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                void handleTakeOver();
              }}
              disabled={loading || cleanDigits.length !== 6}
              style={[
                styles.button,
                {
                  backgroundColor: '#1565C0',
                  borderColor: '#1565C0',
                  opacity: loading || cleanDigits.length !== 6 ? 0.55 : 1,
                },
              ]}
              testID="kdr-takeover-submit-btn"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>Przejmij</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
  },
  codeInput: {
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 3,
    textAlign: 'center',
  },
  hintText: {
    fontSize: 12,
    lineHeight: 17,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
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
    fontWeight: '800',
  },
});
