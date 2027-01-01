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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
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
  ApplySkConfigChangeResult,
  isSkConfigComplete,
  loadSkConnectionConfig,
  SkConnectionConfig,
} from '../src/services/kdrSyncService';
import { SkConnectionModal } from '../src/components/kdr/SkConnectionModal';
import {
  loadKeepAwakeEnabled,
  saveKeepAwakeEnabled,
} from '../src/services/keepAwakeSettings';
import {
  compareVersions,
  fetchLatestAppVersion,
  getCurrentAppVersion,
} from '../src/services/appUpdateService';
import { markAppUpdateVersionNotified } from '../src/services/appUpdateBackgroundTask';
import { AppUpdateDialog } from '../src/components/AppUpdateDialog';
import { PrivacyPolicyModal } from '../src/components/PrivacyPolicyModal';
import { AboutAppData } from '../src/types';

const SUPPORT_EMAIL = 'pomocnik.strazaka@gmail.com';
const PANEL_SK_URL = 'https://panel-sk-kdr.web.app';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'system', label: 'Systemowy', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Jasny', icon: 'sunny-outline' },
  { value: 'dark', label: 'Ciemny', icon: 'moon-outline' },
];

export default function UstawieniaScreen() {
  const { colors, theme, themePreference, setThemePreference } = useTheme();
  const router = useRouter();
  const isMountedRef = useRef(true);

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/' as any);
    }
  };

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
  const [skInfoExpanded, setSkInfoExpanded] = useState(false);
  const [skUrlCopied, setSkUrlCopied] = useState(false);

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
    setSkModalVisible(true);
  };

  const handleOpenPanelSk = async () => {
    try {
      await Linking.openURL(PANEL_SK_URL);
    } catch {
      Alert.alert('Panel SK', `Otwórz w przeglądarce na komputerze:\n\n${PANEL_SK_URL}`);
    }
  };

  const handleCopyPanelSkUrl = async () => {
    try {
      await Clipboard.setStringAsync(PANEL_SK_URL);
      if (!isMountedRef.current) return;
      setSkUrlCopied(true);
      setTimeout(() => {
        if (isMountedRef.current) {
          setSkUrlCopied(false);
        }
      }, 2000);
    } catch {
      Alert.alert('Panel SK', PANEL_SK_URL);
    }
  };

  const handleSkConfigCompleted = (result: ApplySkConfigChangeResult) => {
    if (!isMountedRef.current) return;
    setSkConfig(result.savedConfig);

    if (result.kind === 'sk_changed') {
      Alert.alert(
        'Zmieniono kod SK',
        'Nowy kod SK został zapisany. Kopie notatek z poprzedniego SK zostały usunięte z serwera Firebase, natomiast wszystkie Twoje notatki, zdjęcia i szablony pozostały bezpieczne w pamięci telefonu (nie zostaną automatycznie wysłane do nowego SK).',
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
        void markAppUpdateVersionNotified(payload.version);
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
        <TouchableOpacity
          onPress={handleGoBack}
          style={styles.backButton}
          hitSlop={8}
          accessibilityLabel="Wróć"
          testID="settings-back-button"
        >
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Ionicons name="settings" size={26} color="#FFFFFF" />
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

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => setSkInfoExpanded((prev) => !prev)}
            activeOpacity={0.75}
            testID="settings-panel-sk-info-toggle"
          >
            <View style={styles.settingInfo}>
              <Ionicons name="desktop-outline" size={22} color={colors.text} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>
                  Jak działa Panel SK?
                </Text>
                <Text style={[styles.settingHint, { color: colors.textSecondary }]}>
                  Podgląd notatek KDR na żywo na komputerze w Stanowisku Kierowania
                </Text>
              </View>
            </View>
            <Ionicons
              name={skInfoExpanded ? 'chevron-up' : 'chevron-down'}
              size={22}
              color={colors.textSecondary}
            />
          </TouchableOpacity>

          {skInfoExpanded && (
            <View
              style={[
                styles.skInfoBody,
                { backgroundColor: colors.surface, borderTopColor: colors.border },
              ]}
              testID="settings-panel-sk-info-body"
            >
              <Text style={[styles.skInfoIntro, { color: colors.text }]}>
                Panel SK pozwala dyspozytorowi podglądać na komputerze dane z Notatki KDR w czasie
                rzeczywistym i kopiować je jednym kliknięciem do SWD.
              </Text>

              <View style={styles.skInfoSteps}>
                <Text style={[styles.skInfoStep, { color: colors.textSecondary }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>1. Konto w SK: </Text>
                  Stanowisko Kierowania zakłada konto na stronie Panelu SK (e-mail, unikalny Kod SK
                  i hasło). Kod SK jest na stałe przypisany do tego konta — inne jednostki nie mają
                  dostępu do notatek.
                </Text>
                <Text style={[styles.skInfoStep, { color: colors.textSecondary }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>2. Konfiguracja KDR: </Text>
                  Wpisz w pozycji powyżej otrzymany Kod SK oraz swój Kryptonim KDR.
                </Text>
                <Text style={[styles.skInfoStep, { color: colors.textSecondary }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>3. Synchronizacja: </Text>
                  Podczas akcji dane z Notatki KDR przesyłają się automatycznie. Bez zasięgu
                  zapisują się w telefonie i trafią do SK po powrocie sieci.
                </Text>
                <Text style={[styles.skInfoStep, { color: colors.textSecondary }]}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>4. Prywatność: </Text>
                  Zdjęcia z akcji nigdy nie opuszczają telefonu, a kopie notatek na serwerze są
                  automatycznie usuwane po 180 dniach.
                </Text>
              </View>

              <View
                style={[
                  styles.skLinkRow,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  style={styles.skLinkPress}
                  onPress={handleOpenPanelSk}
                  activeOpacity={0.75}
                  testID="settings-panel-sk-open-url"
                >
                  <Ionicons name="globe-outline" size={18} color={colors.primary} />
                  <Text
                    style={[styles.skLinkText, { color: colors.primary }]}
                    numberOfLines={1}
                  >
                    panel-sk-kdr.web.app
                  </Text>
                  <Ionicons name="open-outline" size={16} color={colors.primary} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.skCopyBtn,
                    {
                      backgroundColor: skUrlCopied ? colors.success : colors.primary,
                    },
                  ]}
                  onPress={handleCopyPanelSkUrl}
                  activeOpacity={0.8}
                  testID="settings-panel-sk-copy-url"
                >
                  <Ionicons
                    name={skUrlCopied ? 'checkmark' : 'copy-outline'}
                    size={15}
                    color="#FFFFFF"
                  />
                  <Text style={styles.skCopyBtnText}>
                    {skUrlCopied ? 'Skopiowano' : 'Kopiuj'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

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

      {/* Modal: Konfiguracja SK / KDR + potwierdzenie zmian */}
      <SkConnectionModal
        visible={skModalVisible}
        currentConfig={skConfig}
        onClose={() => setSkModalVisible(false)}
        onCompleted={handleSkConfigCompleted}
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
  backButton: {
    padding: 2,
    marginRight: 2,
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
  skInfoBody: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  skInfoIntro: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '500',
  },
  skInfoSteps: {
    gap: 7,
  },
  skInfoStep: {
    fontSize: 12.5,
    lineHeight: 18.5,
  },
  skLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
    marginTop: 2,
  },
  skLinkPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  skLinkText: {
    fontSize: 13.5,
    fontWeight: '700',
    textDecorationLine: 'underline',
    flexShrink: 1,
  },
  skCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  skCopyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
