import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KppPalette } from '../../utils/kppTheme';
import { parseQuestionNumberInput } from '../../utils/kppHelpers';

interface KppStartFromModalProps {
  visible: boolean;
  maxQuestionId: number;
  palette: KppPalette;
  onClose: () => void;
  onStart: (questionId: number) => void;
}

export function KppStartFromModal({
  visible,
  maxQuestionId,
  palette,
  onClose,
  onStart,
}: KppStartFromModalProps) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setValue('');
      setError(null);
    }
  }, [visible]);

  const handleSubmit = () => {
    const parsed = parseQuestionNumberInput(value, maxQuestionId);
    if (parsed === null) {
      setError(`Wpisz numer pytania od 1 do ${maxQuestionId}.`);
      return;
    }
    setError(null);
    onStart(parsed);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.overlay, { backgroundColor: palette.modalOverlay }]}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.card,
              borderColor: palette.border,
              marginBottom: Math.max(16, insets.bottom),
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: palette.text }]}>Zacznij od pytania</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={24} color={palette.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Podaj numer pytania w zakresie 1–{maxQuestionId}:
          </Text>

          <View style={styles.inputRow}>
            <TextInput
              value={value}
              onChangeText={(text) => {
                setValue(text.replace(/[^0-9]/g, ''));
                if (error) setError(null);
              }}
              placeholder={`np. 25 (1–${maxQuestionId})`}
              placeholderTextColor={palette.inputPlaceholder}
              keyboardType="number-pad"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              maxLength={4}
              autoFocus
              style={[
                styles.input,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: error ? palette.wrongBorder : palette.inputBorder,
                  color: palette.text,
                },
              ]}
            />
            <TouchableOpacity
              style={[styles.startButton, { backgroundColor: palette.biuroAccent }]}
              onPress={handleSubmit}
              activeOpacity={0.85}
            >
              <Text style={styles.startButtonText}>Rozpocznij</Text>
            </TouchableOpacity>
          </View>

          {error ? (
            <Text style={[styles.errorText, { color: palette.wrongBorder }]}>{error}</Text>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 14,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    height: 48,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: '600',
  },
  startButton: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  errorText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
  },
});
