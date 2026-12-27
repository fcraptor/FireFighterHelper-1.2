import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  Platform,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import { useTheme, ThemePreference } from '../src/contexts/ThemeContext';
import {
  clearCache,
  getLastSyncTime,
  downloadAkcjaDataForOffline,
  fetchAboutApp,
  getOfflineStorageSizeBytes,
  formatStorageSize,
} from '../src/utils/dataService';
import {
  applySkConfigChange,
  inspectSkConfigChange,
  isSkConfigComplete,
  loadSkConnectionConfig,
  SkConfigChangeAnalysis,
  SkConnectionConfig,
} from '../src/services/kdrSyncService';
import { SkConfigChangeConfirmModal } from '../src/components/kdr/SkConfigChangeConfirmModal';
import {
  loadKeepAwakeEnabled,
  saveKeepAwakeEnabled,
} from '../src/services/keepAwakeSettings';
import {
  compareVersions,
  fetchLatestAppVersion,
  getCurrentAppVersion,
} from '../src/services/appUpdateService';
import { AppUpdateDialog } from '../src/components/AppUpdateDialog';
import { PrivacyPolicyModal } from '../src/components/PrivacyPolicyModal';
import { AboutAppData } from '../src/types';

const SUPPORT_EMAIL = 'pomocnik.strazaka@gmail.com';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'system', label: 'Systemowy', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Jasny', icon: 'sunny-outline' },
  { value: 'dark', label: 'Ciemny', icon: 'moon-outline' },
];

export default function UstawieniaScreen() {
  const { colors, theme, themePreference, setThemePreference } = useTheme();
  const insets = useSafeAreaInsets();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [offlineSizeBytes, setOfflineSizeBytes] = useState<number>(0);
  const [aboutData, setAboutData] = useState<AboutAppData | null>(null);

  // KDR / SK connection config
  const [skConfig, setSkConfig] = useState<SkConnectionConfig>({ skCode: '', kdrName: '' });
  const [skModalVisible, setSkModalVisible] = useState(false);
  const [draftSkCode, setDraftSkCode] = useState('');
  const [draftKdrName, setDraftKdrName] = useState('');
  const [savingSk, setSavingSk] = useState(false);
  const [pendingSkChange, setPendingSkChange] = useState<SkConfigChangeAnalysis | null>(null);

  // Keep screen awake during action
  const [keepAwakeAction, setKeepAwakeAction] = useState(false);

  // Manual update check
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateDialogVisible, setUpdateDialogVisible] = useState(false);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | undefined>();
  const [updateStoreUrl, setUpdateStoreUrl] = useState<string | undefined>();
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);

  const loadLastSync = useCallback(async () => {
    const syncTime = await getLastSyncTime();
    setLastSync(syncTime);
  }, []);

  const loadOfflineSize = useCallback(async () => {
    const bytes = await getOfflineStorageSizeBytes();
    setOfflineSizeBytes(bytes);
  }, []);

  const loadAboutData = useCallback(async () => {
    const data = await fetchAboutApp();
    setAboutData(data);
  }, []);

  const loadSkAndActionSettings = useCallback(async () => {
    const [config, keepAwake] = await Promise.all([
      loadSkConnectionConfig(),
      loadKeepAwakeEnabled(),
    ]);
    setSkConfig(config);
    setKeepAwakeAction(keepAwake);
  }, []);

  useEffect(() => {
    void loadAboutData();
  }, [loadAboutData]);

  useFocusEffect(
    useCallback(() => {
      void loadLastSync();
      void loadOfflineSize();
      void loadSkAndActionSettings();
    }, [loadLastSync, loadOfflineSize, loadSkAndActionSettings]),
  );

  const openSkModal = () => {
    setDraftSkCode(skConfig.skCode);
    setDraftKdrName(skConfig.kdrName);
    setSkModalVisible(true);
  };

  const executeSkConfigChange = async (analysis: SkConfigChangeAnalysis) => {
    setSavingSk(true);
    try {
      const result = await applySkConfigChange(
        analysis.oldConfig,
        analysis.newConfig,
        analysis.kind,
      );
      if (!isMountedRef.current) return;
      setSkConfig(result.savedConfig);
      setPendingSkChange(null);
      setSkModalVisible(false);

      if (result.kind === 'sk_changed') {
        Alert.alert(
          'Zmieniono kod SK',
          'Nowy kod SK został zapisany. Notatki z poprzedniego SK zostały usunięte z telefonu i zaplanowane do usunięcia z serwera Firebase. Szablony opisu pozostały bezpieczne.',
        );
      } else if (result.kind === 'kdr_changed') {
        const offlineNote =
          result.queuedMigrationCount > 0
            ? ' Notatki oczekujące na sieć przeniosą się automatycznie po odzyskaniu zasięgu.'
            : '';
        Alert.alert(
          'Zmieniono kryptonim KDR',
          `Nowy kryptonim został zapisany.${offlineNote}`,
        );
      } else {
        Alert.alert('Zapisano', 'Ustawienia połączenia z SK zostały zapisane.');
      }
    } catch {
      Alert.alert('Błąd', 'Nie udało się zapisać ustawień połączenia z SK.');
    } finally {
      if (isMountedRef.current) {
        setSavingSk(false);
      }
    }
  };

  const handleSaveSkConfig = async () => {
    Keyboard.dismiss();
    setSavingSk(true);
    try {
      const analysis = await inspectSkConfigChange({
        skCode: draftSkCode,
        kdrName: draftKdrName,
      });
      if (!isMountedRef.current) return;

      if (analysis.requiresConfirmation) {
        setSavingSk(false);
        setSkModalVisible(false);
        setPendingSkChange(analysis);
        return;
      }

      await executeSkConfigChange(analysis);
    } catch {
      if (isMountedRef.current) {
        setSavingSk(false);
        Alert.alert('Błąd', 'Nie udało się zapisać ustawień połączenia z SK.');
      }
    }
  };

  const handleCancelPendingSkChange = () => {
    if (savingSk) return;
    setPendingSkChange(null);
    setSkModalVisible(true);
  };

  const handleToggleKeepAwake = async (nextVal: boolean) => {
    setKeepAwakeAction(nextVal);
    await saveKeepAwakeEnabled(nextVal);
  };

  const handleClearCache = () => {
    Alert.alert(
      'Wyczyść pamięć podręczną',
      'Czy na pewno chcesz usunąć pobrane materiały i pliki offline? Kalendarz PSP, notatki KDR, ulubione oraz postępy testów KPP pozostaną bez zmian.',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Wyczyść',
          style: 'destructive',
          onPress: async () => {
            try {
              await clearCache();
              if (!isMountedRef.current) return;
              setLastSync(null);
              await loadOfflineSize();
              Alert.alert('Gotowe', 'Pamięć podręczna oraz pobrane pliki offline zostały usunięte.');
            } catch {
              Alert.alert('Błąd', 'Nie udało się wyczyścić pamięci podręcznej.');
            }
          },
        },
      ],
    );
  };

  const handleOfflineDownload = async () => {
    setDownloadingOffline(true);
    try {
      const result = await downloadAkcjaDataForOffline();
      if (!isMountedRef.current) return;

      if (result.success) {
        await loadLastSync();
        await loadOfflineSize();
        await loadAboutData();
        Alert.alert(
          'Gotowe',
          `Pobrano materiały do działania offline. Obrazy: ${result.imageCount}, PDF: ${result.pdfCount}.`,
        );
      } else {
        Alert.alert(
          'Błąd',
          'Nie udało się pobrać materiałów offline. Sprawdź połączenie z internetem i spróbuj ponownie.',
        );
      }
    } catch {
      if (isMountedRef.current) {
        Alert.alert(
          'Błąd',
          'Nie udało się pobrać materiałów offline. Sprawdź połączenie z internetem i spróbuj ponownie.',
        );
      }
    } finally {
      if (isMountedRef.current) {
        setDownloadingOffline(false);
      }
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const payload = await fetchLatestAppVersion();
      if (!isMountedRef.current) return;
      const currentVersion = getCurrentAppVersion();

      if (!payload?.version) {
        Alert.alert(
          'Sprawdzanie aktualizacji',
          'Nie udało się sprawdzić najnowszej wersji. Sprawdź połączenie z internetem i spróbuj ponownie.',
        );
        return;
      }

      if (compareVersions(currentVersion, payload.version) < 0) {
        setLatestVersion(payload.version);
        setUpdateMessage(payload.message);
        setUpdateStoreUrl(payload.storeUrl);
        setUpdateDialogVisible(true);
      } else {
        Alert.alert(
          'Aktualna wersja',
          `Korzystasz z najnowszej wersji aplikacji (${currentVersion}).`,
        );
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingUpdate(false);
      }
    }
  };

  const handleSendFeedback = async () => {
    const version = Constants.expoConfig?.version || '1.0.0';
    const osInfo = `${Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iOS' : Platform.OS} ${String(Platform.Version ?? '')}`.trim();
    const subject = encodeURIComponent(`FireFighter Helper v${version} - Zgłoszenie / Sugestia`);
    const body = encodeURIComponent(
      `\n\n---\nWersja aplikacji: ${version}\nSystem: ${osInfo}\n`,
    );
    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;

    try {
      const supported = await Linking.canOpenURL(mailtoUrl);
      if (supported) {
        await Linking.openURL(mailtoUrl);
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      await Clipboard.setStringAsync(SUPPORT_EMAIL);
      Alert.alert(
        'Zgłoś błąd / Sugestia',
        `Nie wykryto aplikacji pocztowej. Adres e-mail został skopiowany do schowka:\n\n${SUPPORT_EMAIL}`,
      );
    } catch {
      Alert.alert(
        'Zgłoś błąd / Sugestia',
        `Nie wykryto aplikacji pocztowej. Wyślij wiadomość na adres:\n\n${SUPPORT_EMAIL}`,
      );
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Nigdy';
    const date = new Date(dateString);
    return date.toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const skConfigured = isSkConfigComplete(skConfig);
  const skSummary = skConfigured
    ? `SK: ${skConfig.skCode} | KDR: ${skConfig.kdrName}`
    : 'Nie skonfigurowano — kliknij, aby uzupełnić';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <Ionicons name="settings" size={28} color="#FFFFFF" />
        <Text style={styles.headerTitle}>Ustawienia</Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Appearance Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Wygląd</Text>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.themeBlock}>
            <View style={styles.settingInfo}>
              <Ionicons name="contrast-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Tryb jasności</Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  {themePreference === 'system'
                    ? `Automatycznie zgodnie z telefonem (teraz: ${theme === 'dark' ? 'ciemny' : 'jasny'})`
                    : `Ustawiony ręcznie na ${themePreference === 'dark' ? 'ciemny' : 'jasny'}`}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.segmentedControl,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {THEME_OPTIONS.map((option) => {
                const active = themePreference === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    activeOpacity={0.8}
                    onPress={() => setThemePreference(option.value)}
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: colors.primary },
                    ]}
                    testID={`theme-option-${option.value}`}
                  >
                    <Ionicons
                      name={option.icon}
                      size={16}
                      color={active ? '#FFFFFF' : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.segmentBtnText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Action & KDR Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Akcja i KDR</Text>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity style={styles.settingRow} onPress={openSkModal} testID="settings-sk-config-btn">
            <View style={styles.settingInfo}>
              <Ionicons
                name="radio-outline"
                size={22}
                color={skConfigured ? colors.success : colors.text}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Połączenie z SK / Kryptonim KDR
                </Text>
                <Text
                  style={[
                    styles.settingHint,
                    { color: skConfigured ? colors.success : colors.textSecondary },
                  ]}
                  numberOfLines={2}
                >
                  {skSummary}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="sunny-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Nie wygaszaj ekranu w trakcie akcji
                </Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Utrzymuje podświetlony ekran w: Zarządzanie powietrzem, Mapa oraz Notatka KDR
                </Text>
              </View>
            </View>
            <Switch
              value={keepAwakeAction}
              onValueChange={handleToggleKeepAwake}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#FFFFFF"
              testID="settings-keep-awake-switch"
            />
          </View>
        </View>

        {/* Data Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Dane</Text>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity
            testID="download-offline-button"
            style={styles.settingRow}
            onPress={handleOfflineDownload}
            disabled={downloadingOffline}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="download" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  {downloadingOffline ? 'Pobieranie materiałów offline...' : 'Pobierz materiały offline'}
                </Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Zapisuje teksty, grafiki i PDF-y (Akcja) w telefonie • Ostatnia: {formatDate(lastSync)}
                </Text>
              </View>
            </View>
            {downloadingOffline ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
            )}
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity style={styles.settingRow} onPress={handleClearCache}>
            <View style={styles.settingInfo}>
              <Ionicons name="trash" size={22} color={colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.error }]}>Wyczyść pamięć podręczną</Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Zajęte miejsce: {formatStorageSize(offlineSizeBytes)} • Nie usuwa kalendarza, notatek ani testów
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Notifications Section - tylko na Android */}
        {Platform.OS === 'android' && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Powiadomienia</Text>
            <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={() => {
                  Linking.openSettings();
                }}
              >
                <View style={styles.settingInfo}>
                  <Ionicons name="notifications" size={22} color={colors.text} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.settingLabel, { color: colors.text }]}>Ustawienia powiadomień</Text>
                    <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                      Otwórz ustawienia systemowe aplikacji
                    </Text>
                  </View>
                </View>
                <Ionicons name="open-outline" size={22} color={colors.textSecondary} />
              </TouchableOpacity>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.notificationInfoRow}>
                <Ionicons name="warning" size={20} color="#FF9500" />
                <Text style={[styles.notificationInfoText, { color: colors.textSecondary }]}>
                  Aby powiadomienia o ciśnieniu powietrza działały przy wyłączonym ekranie:
                </Text>
              </View>

              <View style={styles.notificationSteps}>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  • Włącz powiadomienia z najwyższym priorytetem
                </Text>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  • Zezwól na wyświetlanie na ekranie blokady
                </Text>
                <Text style={[styles.stepText, { color: colors.text }]}>
                  • Wyłącz oszczędzanie baterii dla tej aplikacji
                </Text>
              </View>

              <View style={[styles.brandNote, { backgroundColor: colors.background }]}>
                <Text style={[styles.brandNoteText, { color: colors.textSecondary }]}>
                  📱 Xiaomi/Huawei/Samsung: Dodatkowo dodaj aplikację do „Autostart” i wyłącz „Usypianie aplikacji w tle”
                </Text>
              </View>
            </View>
          </>
        )}

        {/* About Section */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>O aplikacji</Text>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.aboutRow}>
            <View style={[styles.appIcon, { backgroundColor: colors.primary }]}>
              <Ionicons name="flame" size={32} color="#FFFFFF" />
            </View>
            <View style={styles.aboutInfo}>
              <Text style={[styles.appName, { color: colors.text }]}>
                {aboutData?.tytul || 'FireFighter Helper'}
              </Text>
              <Text style={[styles.appVersion, { color: colors.textSecondary }]}>
                Wersja {Constants.expoConfig?.version || '1.0.0'}
              </Text>
              <Text style={[styles.appDesc, { color: colors.textSecondary }]}>
                {aboutData?.opis || 'Podręcznik PSP/OSP dla strażaków'}
              </Text>
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleCheckUpdate}
            disabled={checkingUpdate}
            testID="settings-check-update-btn"
          >
            <View style={styles.settingInfo}>
              <Ionicons name="cloud-download-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  {checkingUpdate ? 'Sprawdzanie aktualizacji...' : 'Sprawdź aktualizację'}
                </Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Sprawdź, czy w Sklepie Play jest dostępna nowsza wersja
                </Text>
              </View>
            </View>
            {checkingUpdate ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
            )}
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={handleSendFeedback}
            testID="settings-feedback-btn"
          >
            <View style={styles.settingInfo}>
              <Ionicons name="mail-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Zgłoś błąd / Sugestia</Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  {SUPPORT_EMAIL}
                </Text>
              </View>
            </View>
            <Ionicons name="open-outline" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => setPrivacyModalVisible(true)}
            testID="settings-privacy-policy-btn"
          >
            <View style={styles.settingInfo}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Polityka prywatności</Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Zasady przetwarzania danych i uprawnień aplikacji
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Info */}
        <View style={styles.infoBox}>
          <Ionicons name="information-circle" size={20} color={colors.textSecondary} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            Dane są pobierane z Google Drive i przechowywane lokalnie dla dostępu offline.
          </Text>
        </View>
      </ScrollView>

      {/* Modal: Konfiguracja SK i Kryptonimu KDR */}
      <Modal
        visible={skModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSkModalVisible(false)}
        statusBarTranslucent
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setSkModalVisible(false)} />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                marginBottom: Math.max(16, insets.bottom),
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Połączenie z SK / KDR
              </Text>
              <TouchableOpacity onPress={() => setSkModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
              Dane służą do synchronizacji Notatki z akcji KDR z panelem Stanowiska Kierowania.
            </Text>

            <Text style={[styles.inputLabel, { color: colors.text }]}>Kod SK / Powiatu</Text>
            <TextInput
              value={draftSkCode}
              onChangeText={setDraftSkCode}
              placeholder="np. SKKP-433-10"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="characters"
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            <Text style={[styles.inputLabel, { color: colors.text }]}>Kryptonim / KDR</Text>
            <TextInput
              value={draftKdrName}
              onChangeText={setDraftKdrName}
              placeholder="np. 433-21 lub 433-21 - asp. Kowalski"
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => setSkModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Anuluj</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                onPress={handleSaveSkConfig}
                disabled={savingSk}
              >
                {savingSk ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Zapisz</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Potwierdzenie zmiany kodu SK / kryptonimu KDR */}
      <SkConfigChangeConfirmModal
        visible={Boolean(pendingSkChange)}
        analysis={pendingSkChange}
        loading={savingSk}
        onCancel={handleCancelPendingSkChange}
        onConfirm={() => {
          if (pendingSkChange) {
            void executeSkConfigChange(pendingSkChange);
          }
        }}
      />

      {/* Dialog aktualizacji */}
      <AppUpdateDialog
        visible={updateDialogVisible}
        latestVersion={latestVersion}
        message={updateMessage}
        storeUrl={updateStoreUrl}
        onClose={() => setUpdateDialogVisible(false)}
        onUpdate={() => setUpdateDialogVisible(false)}
      />

      {/* Modal: Polityka prywatności */}
      <PrivacyPolicyModal
        visible={privacyModalVisible}
        onClose={() => setPrivacyModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginTop: 16,
    marginLeft: 4,
  },
  section: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  themeBlock: {
    padding: 16,
    gap: 12,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 8,
    gap: 5,
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    gap: 10,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
  },
  settingHint: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  divider: {
    height: 1,
    marginLeft: 52,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 16,
  },
  appIcon: {
    borderRadius: 16,
    padding: 12,
  },
  aboutInfo: {
    flex: 1,
  },
  appName: {
    fontSize: 18,
    fontWeight: '700',
  },
  appVersion: {
    fontSize: 13,
    marginTop: 2,
  },
  appDesc: {
    fontSize: 13,
    marginTop: 4,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 24,
    paddingHorizontal: 8,
  },
  infoText: {
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  notificationInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  notificationInfoText: {
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  notificationSteps: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 6,
  },
  stepText: {
    fontSize: 13,
    lineHeight: 20,
    paddingLeft: 30,
  },
  brandNote: {
    margin: 12,
    marginTop: 4,
    padding: 12,
    borderRadius: 8,
  },
  brandNoteText: {
    fontSize: 12,
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
