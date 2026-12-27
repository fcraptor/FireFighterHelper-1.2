import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  applySkConfigChange,
  ApplySkConfigChangeResult,
  inspectSkConfigChange,
  isSkConfigComplete,
  SkConfigChangeAnalysis,
  SkConnectionConfig,
} from '../../services/kdrSyncService';

interface SkConnectionModalProps {
  visible: boolean;
  currentConfig: SkConnectionConfig;
  hasUnsavedActiveNote?: boolean;
  onClose: () => void;
  /**
   * Wywoływane tuż przed wykonaniem zmiany (po kliknięciu OK lub bezpośrednim zapisie).
   * Pozwala np. w Notatce KDR zatrzymać timery i zapisać bieżącą edytowaną notatkę przed migracją.
   */
  onBeforeApply?: (analysis: SkConfigChangeAnalysis) => Promise<void>;
  /**
   * Wywoływane po zapisaniu nowej konfiguracji i zakończeniu migracji/czyszczenia.
   */
  onCompleted: (result: ApplySkConfigChangeResult) => Promise<void> | void;
}

export const SkConnectionModal: React.FC<SkConnectionModalProps> = ({
  visible,
  currentConfig,
  hasUnsavedActiveNote = false,
  onClose,
  onBeforeApply,
  onCompleted,
}) => {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [draftSkCode, setDraftSkCode] = useState(currentConfig.skCode);
  const [draftKdrName, setDraftKdrName] = useState(currentConfig.kdrName);
  const [saving, setSaving] = useState(false);
  const [pendingAnalysis, setPendingAnalysis] = useState<SkConfigChangeAnalysis | null>(null);

  useEffect(() => {
    if (visible) {
      setDraftSkCode(currentConfig.skCode);
      setDraftKdrName(currentConfig.kdrName);
      setPendingAnalysis(null);
      setSaving(false);
    }
  }, [visible, currentConfig.skCode, currentConfig.kdrName]);

  const skConfigured = isSkConfigComplete(currentConfig);

  const handleClose = () => {
    if (saving) return;
    Keyboard.dismiss();
    setPendingAnalysis(null);
    onClose();
  };

  const executeChange = async (analysis: SkConfigChangeAnalysis) => {
    setSaving(true);
    try {
      if (onBeforeApply) {
        await onBeforeApply(analysis);
      }
      const result = await applySkConfigChange(
        analysis.oldConfig,
        analysis.newConfig,
        analysis.kind,
      );
      setPendingAnalysis(null);
      onClose();
      await onCompleted(result);
    } catch (error: any) {
      Alert.alert(
        'Połączenie z SK',
        error?.message || 'Nie udało się zapisać ustawień połączenia z SK.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSavePress = async () => {
    Keyboard.dismiss();
    setSaving(true);
    try {
      const analysis = await inspectSkConfigChange(
        {
          skCode: draftSkCode,
          kdrName: draftKdrName,
        },
        hasUnsavedActiveNote,
      );

      if (analysis.requiresConfirmation) {
        setSaving(false);
        setPendingAnalysis(analysis);
        return;
      }

      await executeChange(analysis);
    } catch (error: any) {
      setSaving(false);
      Alert.alert(
        'Połączenie z SK',
        error?.message || 'Nie udało się zapisać ustawień połączenia z SK.',
      );
    }
  };

  const renderConfirmView = (analysis: SkConfigChangeAnalysis) => {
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
      <>
        <View style={styles.confirmHeaderRow}>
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
            onPress={() => {
              if (!saving) setPendingAnalysis(null);
            }}
            disabled={saving}
            style={[
              styles.button,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            testID="sk-change-cancel-btn"
          >
            <Text style={[styles.buttonText, { color: colors.text }]}>Anuluj</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              void executeChange(analysis);
            }}
            disabled={saving}
            style={[
              styles.button,
              { backgroundColor: accentColor, borderColor: accentColor },
            ]}
            testID="sk-change-confirm-btn"
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>OK</Text>
            )}
          </TouchableOpacity>
        </View>
      </>
    );
  };

  const renderEditView = () => (
    <>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="radio" size={20} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Połączenie z SK / KDR</Text>
        </View>
        <TouchableOpacity onPress={handleClose} disabled={saving} hitSlop={8}>
          <Ionicons name="close" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.statusBox,
          { backgroundColor: colors.background, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>Aktualny status</Text>
        <Text style={[styles.statusValue, { color: skConfigured ? colors.text : '#F57C00' }]}>
          {skConfigured
            ? `SK: ${currentConfig.skCode} | ${currentConfig.kdrName}`
            : 'Nie skonfigurowano — dane zapisywane tylko lokalnie'}
        </Text>
      </View>

      <View style={styles.fieldWrap}>
        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Kod SK / Powiatu</Text>
        <TextInput
          value={draftSkCode}
          onChangeText={(value) => setDraftSkCode(value.toUpperCase())}
          placeholder="np. SKKP-433-10"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!saving}
          style={[
            styles.input,
            {
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        />
      </View>

      <View style={styles.fieldWrap}>
        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Kryptonim / KDR</Text>
        <TextInput
          value={draftKdrName}
          onChangeText={setDraftKdrName}
          placeholder="np. 433-21 lub 431-21 - asp. Kowalski"
          placeholderTextColor={colors.textSecondary}
          autoCorrect={false}
          editable={!saving}
          style={[
            styles.input,
            {
              color: colors.text,
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        />
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={handleClose}
          disabled={saving}
          style={[
            styles.button,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.buttonText, { color: colors.text }]}>Anuluj</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSavePress}
          disabled={saving}
          style={[
            styles.button,
            { backgroundColor: colors.primary, borderColor: colors.primary },
          ]}
          testID="sk-config-save-btn"
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={[styles.buttonText, { color: '#FFFFFF' }]}>Zapisz</Text>
          )}
        </TouchableOpacity>
      </View>
    </>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (saving) return;
        if (pendingAnalysis) {
          setPendingAnalysis(null);
          return;
        }
        handleClose();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (saving) return;
            if (pendingAnalysis) {
              setPendingAnalysis(null);
              return;
            }
            handleClose();
          }}
        />
        <Pressable
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {pendingAnalysis ? renderConfirmView(pendingAnalysis) : renderEditView()}
        </Pressable>
      </KeyboardAvoidingView>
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
    justifyContent: 'space-between',
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  confirmHeaderRow: {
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
  statusBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statusValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  fieldWrap: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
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
