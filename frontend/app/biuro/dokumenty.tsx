import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useTheme } from '../../src/contexts/ThemeContext';
import {
  DOCUMENT_IOS_UTI,
  DOCUMENT_MIME_TYPES,
  FIREFIGHTER_DOCUMENTS,
  FirefighterDocumentItem,
  FirefighterDocumentType,
} from '../../src/data/firefighterDocuments';

const ACCENT_INDIGO = '#5C6BC0';

/**
 * Mostek wstrzykiwany do WebView (nie modyfikuje oryginalnego pliku HTML przy pobieraniu):
 * - Przechwytuje window.print() i przekazuje bieżący dokument do natywnego drukowania / zapisu PDF (expo-print).
 * - Przechwytuje pobieranie plików przez Blob (<a download="...">) i zapisuje/udostępnia je natywnie.
 */
const WEBVIEW_PRINT_AND_DOWNLOAD_BRIDGE = `
(function() {
  if (window.__ffhBridgeInstalled) return;
  window.__ffhBridgeInstalled = true;

  var blobStore = new Map();
  var origCreateObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function(obj) {
    var url = origCreateObjectURL(obj);
    if (obj instanceof Blob) {
      blobStore.set(url, obj);
    }
    return url;
  };

  window.print = function() {
    try {
      var html = '<!DOCTYPE html>\\n' + document.documentElement.outerHTML;
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'print',
          html: html
        }));
      }
    } catch (e) {}
  };

  document.addEventListener('click', function(ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('a[download]') : null;
    if (!target) return;
    var href = target.getAttribute('href') || '';
    if (href.indexOf('blob:') === 0 && blobStore.has(href)) {
      ev.preventDefault();
      var blob = blobStore.get(href);
      var fileName = target.getAttribute('download') || 'dokument.html';
      var reader = new FileReader();
      reader.onload = function() {
        try {
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'download_text',
              fileName: fileName,
              content: String(reader.result || '')
            }));
          }
        } catch (e) {}
      };
      reader.readAsText(blob, 'utf-8');
    }
  }, true);
})();
true;
`;

const TYPE_BADGE_MAP: Record<
  FirefighterDocumentType,
  {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    badgeBg: string;
    badgeDarkBg: string;
    badgeText: string;
    badgeDarkText: string;
  }
> = {
  html: {
    label: 'HTML',
    icon: 'code-slash-outline',
    color: '#5C6BC0',
    badgeBg: '#E8EAF6',
    badgeDarkBg: 'rgba(92, 107, 192, 0.25)',
    badgeText: '#3949AB',
    badgeDarkText: '#C5CAE9',
  },
  pdf: {
    label: 'PDF',
    icon: 'document-text-outline',
    color: '#C62828',
    badgeBg: '#FFEBEE',
    badgeDarkBg: 'rgba(198, 40, 40, 0.25)',
    badgeText: '#B71C1C',
    badgeDarkText: '#FFCDD2',
  },
  doc: {
    label: 'DOC',
    icon: 'document-outline',
    color: '#1565C0',
    badgeBg: '#E3F2FD',
    badgeDarkBg: 'rgba(21, 101, 192, 0.25)',
    badgeText: '#0D47A1',
    badgeDarkText: '#90CAF9',
  },
  docx: {
    label: 'DOCX',
    icon: 'document-outline',
    color: '#1565C0',
    badgeBg: '#E3F2FD',
    badgeDarkBg: 'rgba(21, 101, 192, 0.25)',
    badgeText: '#0D47A1',
    badgeDarkText: '#90CAF9',
  },
  xls: {
    label: 'XLS',
    icon: 'grid-outline',
    color: '#2E7D32',
    badgeBg: '#E8F5E9',
    badgeDarkBg: 'rgba(46, 125, 50, 0.25)',
    badgeText: '#1B5E20',
    badgeDarkText: '#A5D6A7',
  },
  xlsx: {
    label: 'XLSX',
    icon: 'grid-outline',
    color: '#2E7D32',
    badgeBg: '#E8F5E9',
    badgeDarkBg: 'rgba(46, 125, 50, 0.25)',
    badgeText: '#1B5E20',
    badgeDarkText: '#A5D6A7',
  },
  url: {
    label: 'WWW',
    icon: 'globe-outline',
    color: '#00838F',
    badgeBg: '#E0F7FA',
    badgeDarkBg: 'rgba(0, 131, 143, 0.25)',
    badgeText: '#006064',
    badgeDarkText: '#80DEEA',
  },
};

export default function DokumentyDlaStrazakowScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();

  const [activeHtmlDoc, setActiveHtmlDoc] = useState<FirefighterDocumentItem | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  // Obsługa sprzętowego przycisku Wstecz (Android) — zamyka podgląd HTML przed wyjściem z ekranu
  useEffect(() => {
    if (!activeHtmlDoc) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setActiveHtmlDoc(null);
      return true;
    });
    return () => sub.remove();
  }, [activeHtmlDoc]);

  /**
   * Przygotowuje lokalną kopię pliku (HTML / PDF / DOC / DOCX / XLS / XLSX) w pamięci podręcznej.
   */
  const materializeLocalFile = useCallback(async (doc: FirefighterDocumentItem): Promise<string> => {
    const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
    if (!dir) {
      throw new Error('Brak dostępu do pamięci urządzenia.');
    }
    const targetUri = `${dir}${doc.fileName}`;

    if (doc.type === 'html' && typeof doc.htmlContent === 'string') {
      await FileSystem.writeAsStringAsync(targetUri, doc.htmlContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      return targetUri;
    }

    if (typeof doc.assetModule === 'number') {
      const resolved = Image.resolveAssetSource(doc.assetModule);
      if (!resolved?.uri) {
        throw new Error('Nie udało się odczytać zasobu dokumentu.');
      }
      if (/^https?:\/\//i.test(resolved.uri)) {
        const downloaded = await FileSystem.downloadAsync(resolved.uri, targetUri);
        return downloaded.uri;
      }
      await FileSystem.copyAsync({ from: resolved.uri, to: targetUri });
      return targetUri;
    }

    if (doc.url && /^https?:\/\//i.test(doc.url)) {
      const downloaded = await FileSystem.downloadAsync(doc.url, targetUri);
      if (downloaded.status && downloaded.status >= 400) {
        throw new Error(`Błąd pobierania (HTTP ${downloaded.status}).`);
      }
      return downloaded.uri;
    }

    throw new Error('Brak źródła pliku dla tego dokumentu.');
  }, []);

  const shareDocumentFile = useCallback(
    async (doc: FirefighterDocumentItem) => {
      setBusyDocId(doc.id);
      try {
        if (Platform.OS === 'web') {
          if (doc.type === 'html' && doc.htmlContent) {
            const blob = new Blob([doc.htmlContent], { type: 'text/html;charset=utf-8' });
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = doc.fileName;
            a.click();
            URL.revokeObjectURL(blobUrl);
            return;
          }
          if (doc.url) {
            await Linking.openURL(doc.url);
            return;
          }
          return;
        }

        const fileUri = await materializeLocalFile(doc);
        const canShare = await Sharing.isAvailableAsync();
        if (!canShare) {
          Alert.alert(
            'Udostępnianie niedostępne',
            'Nie można uruchomić systemowego okna udostępniania.',
          );
          return;
        }
        await Sharing.shareAsync(fileUri, {
          mimeType: DOCUMENT_MIME_TYPES[doc.type],
          dialogTitle: doc.title,
          UTI: DOCUMENT_IOS_UTI[doc.type],
        });
      } catch {
        Alert.alert('Błąd', 'Nie udało się przygotować pliku do udostępnienia.');
      } finally {
        setBusyDocId(null);
      }
    },
    [materializeLocalFile],
  );

  const saveDocumentToAndroidFolder = useCallback(
    async (doc: FirefighterDocumentItem) => {
      setBusyDocId(doc.id);
      try {
        const localUri = await materializeLocalFile(doc);
        const permissions =
          await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!permissions.granted) {
          return;
        }

        const mimeType = DOCUMENT_MIME_TYPES[doc.type];
        const baseName = doc.fileName.replace(/\.[^.]+$/, '');
        const createdUri = await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          baseName,
          mimeType,
        );

        if (doc.type === 'html') {
          const textContent = await FileSystem.readAsStringAsync(localUri, {
            encoding: FileSystem.EncodingType.UTF8,
          });
          await FileSystem.writeAsStringAsync(createdUri, textContent, {
            encoding: FileSystem.EncodingType.UTF8,
          });
        } else {
          const base64Content = await FileSystem.readAsStringAsync(localUri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          await FileSystem.writeAsStringAsync(createdUri, base64Content, {
            encoding: FileSystem.EncodingType.Base64,
          });
        }

        Alert.alert(
          'Zapisano plik',
          `Plik „${doc.fileName}” został zapisany w wybranym folderze na urządzeniu.`,
        );
      } catch {
        Alert.alert(
          'Nie udało się zapisać bezpośrednio',
          'Użyj opcji „Udostępnij / Wyślij”, aby zapisać plik w Plikach, Dysku Google lub wysłać na komputer.',
        );
      } finally {
        setBusyDocId(null);
      }
    },
    [materializeLocalFile],
  );

  const handleOpenDocument = useCallback(
    async (doc: FirefighterDocumentItem) => {
      if (doc.type === 'html') {
        if (doc.url && /^https?:\/\//i.test(doc.url)) {
          try {
            await Linking.openURL(doc.url);
            return;
          } catch {
            // Jeśli przeglądarka nie otworzy linku, pokaż lokalną kopię w WebView
          }
        }
        if (!doc.htmlContent) {
          Alert.alert('Brak zawartości', 'Plik dokumentu nie jest jeszcze dostępny.');
          return;
        }
        setActiveHtmlDoc(doc);
        return;
      }

      if (doc.type === 'url' && doc.url) {
        try {
          await Linking.openURL(doc.url);
        } catch {
          Alert.alert('Błąd', 'Nie udało się otworzyć adresu dokumentu.');
        }
        return;
      }

      if (doc.type === 'pdf') {
        if (doc.url) {
          router.push({
            pathname: '/biuro/pdf-viewer',
            params: { url: doc.url, title: doc.title },
          } as any);
          return;
        }
        setBusyDocId(doc.id);
        try {
          const localUri = await materializeLocalFile(doc);
          router.push({
            pathname: '/biuro/pdf-viewer',
            params: { url: localUri, title: doc.title },
          } as any);
        } catch {
          Alert.alert('Błąd', 'Nie udało się otworzyć pliku PDF.');
        } finally {
          setBusyDocId(null);
        }
        return;
      }

      // DOC / DOCX / XLS / XLSX — otwarcie w aplikacji zewnętrznej (Word / Dokumenty Google / Arkusze)
      setBusyDocId(doc.id);
      try {
        if (Platform.OS === 'web') {
          if (doc.url) await Linking.openURL(doc.url);
          return;
        }

        const localUri = await materializeLocalFile(doc);
        const fsPath = localUri.replace(/^file:\/\//i, '');
        const mimeType = DOCUMENT_MIME_TYPES[doc.type];

        if (Platform.OS === 'android') {
          try {
            await ReactNativeBlobUtil.android.actionViewIntent(fsPath, mimeType);
            return;
          } catch {
            // Fallback do systemowego okna udostępniania, jeśli brak domyślnej aplikacji
          }
        } else if (Platform.OS === 'ios') {
          try {
            await ReactNativeBlobUtil.ios.openDocument(fsPath);
            return;
          } catch {
            // Fallback poniżej
          }
        }

        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(localUri, {
            mimeType,
            dialogTitle: doc.title,
            UTI: DOCUMENT_IOS_UTI[doc.type],
          });
        } else {
          Alert.alert(
            'Brak aplikacji do podglądu',
            'Zainstaluj aplikację obsługującą ten format (np. Word, Dokumenty Google) lub użyj przycisku Pobierz.',
          );
        }
      } catch {
        Alert.alert('Błąd', 'Nie udało się otworzyć dokumentu.');
      } finally {
        setBusyDocId(null);
      }
    },
    [materializeLocalFile, router],
  );

  const copyDocumentUrl = useCallback(async (doc: FirefighterDocumentItem) => {
    if (!doc.url) return;
    try {
      await Clipboard.setStringAsync(doc.url);
      Alert.alert('Skopiowano link', `Adres został skopiowany do schowka:\n\n${doc.url}`);
    } catch {
      Alert.alert('Link do dokumentu', doc.url);
    }
  }, []);

  const handleDownloadDocument = useCallback(
    (doc: FirefighterDocumentItem) => {
      if (doc.type === 'url' && doc.url) {
        void Linking.openURL(doc.url).catch(() => {
          Alert.alert('Błąd', 'Nie udało się otworzyć adresu dokumentu.');
        });
        return;
      }

      if (doc.type === 'html' && !doc.htmlContent) {
        Alert.alert('Brak zawartości', 'Plik dokumentu nie jest jeszcze dostępny.');
        return;
      }

      if (Platform.OS === 'android') {
        const buttons: { text: string; onPress?: () => void; style?: 'cancel' }[] = [
          {
            text: 'Zapisz plik na telefonie',
            onPress: () => {
              void saveDocumentToAndroidFolder(doc);
            },
          },
          {
            text: 'Udostępnij / Wyślij plik',
            onPress: () => {
              void shareDocumentFile(doc);
            },
          },
        ];
        if (doc.url && /^https?:\/\//i.test(doc.url)) {
          buttons.push({
            text: 'Kopiuj link WWW',
            onPress: () => {
              void copyDocumentUrl(doc);
            },
          });
        }
        buttons.push({ text: 'Anuluj', style: 'cancel' });

        Alert.alert(
          doc.title,
          `Wybierz sposób pobrania (${TYPE_BADGE_MAP[doc.type].label}):`,
          buttons,
        );
        return;
      }

      if (doc.url && /^https?:\/\//i.test(doc.url)) {
        Alert.alert(doc.title, 'Wybierz opcję:', [
          {
            text: 'Kopiuj link WWW (do wysłania)',
            onPress: () => {
              void copyDocumentUrl(doc);
            },
          },
          {
            text: 'Udostępnij / Zapisz plik offline',
            onPress: () => {
              void shareDocumentFile(doc);
            },
          },
          { text: 'Anuluj', style: 'cancel' },
        ]);
        return;
      }

      void shareDocumentFile(doc);
    },
    [copyDocumentUrl, saveDocumentToAndroidFolder, shareDocumentFile],
  );

  const handleWebViewMessage = useCallback(async (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data || '{}');
      if (payload?.type === 'print' && typeof payload.html === 'string') {
        await Print.printAsync({
          html: payload.html,
          orientation: Print.Orientation.landscape,
        });
        return;
      }

      if (payload?.type === 'download_text' && typeof payload.content === 'string') {
        const safeName = String(payload.fileName || 'dokument.html').replace(/[\\/:*?"<>|]/g, '_');
        const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
        if (!dir) {
          Alert.alert('Błąd', 'Brak dostępu do pamięci urządzenia.');
          return;
        }
        const targetUri = `${dir}${safeName}`;
        await FileSystem.writeAsStringAsync(targetUri, payload.content, {
          encoding: FileSystem.EncodingType.UTF8,
        });

        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(targetUri, {
            mimeType: 'text/html',
            dialogTitle: safeName,
            UTI: 'public.html',
          });
        }
      }
    } catch {
      Alert.alert('Błąd', 'Nie udało się wykonać akcji drukowania lub zapisu pliku.');
    }
  }, []);

  // Pełny podgląd otwartego dokumentu HTML
  if (activeHtmlDoc) {
    const isBusy = busyDocId === activeHtmlDoc.id;
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
        edges={['left', 'right']}
      >
        <View
          style={[
            styles.viewerToolbar,
            { backgroundColor: colors.card, borderBottomColor: colors.border },
          ]}
        >
          <TouchableOpacity
            onPress={() => setActiveHtmlDoc(null)}
            style={[
              styles.viewerBackBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            activeOpacity={0.8}
            testID="biuro-doc-viewer-back-btn"
          >
            <Ionicons name="arrow-back" size={18} color={colors.text} />
            <Text style={[styles.viewerBackText, { color: colors.text }]}>Lista</Text>
          </TouchableOpacity>

          <Text style={[styles.viewerTitle, { color: colors.text }]} numberOfLines={1}>
            {activeHtmlDoc.title}
          </Text>

          <TouchableOpacity
            onPress={() => handleDownloadDocument(activeHtmlDoc)}
            disabled={isBusy}
            style={[styles.viewerDownloadBtn, { backgroundColor: ACCENT_INDIGO }]}
            activeOpacity={0.8}
            testID="biuro-doc-viewer-download-btn"
          >
            {isBusy ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="download-outline" size={17} color="#FFFFFF" />
                <Text style={styles.viewerDownloadText}>Pobierz</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        <WebView
          originWhitelist={['*']}
          source={{
            html: activeHtmlDoc.htmlContent || '',
            baseUrl: 'https://firefighterhelper.local/',
          }}
          injectedJavaScript={WEBVIEW_PRINT_AND_DOWNLOAD_BRIDGE}
          onMessage={(event) => {
            void handleWebViewMessage(event);
          }}
          javaScriptEnabled
          domStorageEnabled
          allowFileAccess
          scalesPageToFit
          style={styles.webview}
          testID="biuro-doc-html-webview"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.infoCard,
            {
              backgroundColor: isDark ? 'rgba(92, 107, 192, 0.16)' : '#EEF2FF',
              borderColor: isDark ? 'rgba(159, 168, 218, 0.35)' : '#C5CAE9',
            },
          ]}
        >
          <Ionicons
            name="documents-outline"
            size={20}
            color={isDark ? '#9FA8DA' : ACCENT_INDIGO}
          />
          <Text style={[styles.infoText, { color: colors.text }]}>
            Dokumenty i wzory (HTML, PDF, DOC/DOCX, XLS) do bezpośredniego otwarcia lub pobrania na
            telefon i komputer.
          </Text>
        </View>

        <View style={styles.list}>
          {FIREFIGHTER_DOCUMENTS.map((doc) => {
            const typeMeta = TYPE_BADGE_MAP[doc.type];
            const isBusy = busyDocId === doc.id;

            return (
              <View
                key={doc.id}
                style={[
                  styles.docCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID={`biuro-doc-card-${doc.id}`}
              >
                <View style={styles.docHeader}>
                  <View style={[styles.docIconBox, { backgroundColor: typeMeta.color }]}>
                    <Ionicons name={typeMeta.icon} size={24} color="#FFFFFF" />
                  </View>
                  <View style={styles.docTextWrap}>
                    <View style={styles.docTitleRow}>
                      <Text style={[styles.docTitle, { color: colors.text }]}>{doc.title}</Text>
                      <View
                        style={[
                          styles.formatBadge,
                          {
                            backgroundColor: isDark
                              ? typeMeta.badgeDarkBg
                              : typeMeta.badgeBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.formatBadgeText,
                            { color: isDark ? typeMeta.badgeDarkText : typeMeta.badgeText },
                          ]}
                        >
                          {typeMeta.label}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.docDescription, { color: colors.textSecondary }]}>
                      {doc.description}
                    </Text>
                  </View>
                </View>

                <View style={styles.actionsRow}>
                  <TouchableOpacity
                    onPress={() => {
                      void handleOpenDocument(doc);
                    }}
                    disabled={isBusy}
                    activeOpacity={0.85}
                    style={[styles.primaryBtn, { backgroundColor: '#1565C0' }]}
                    testID={`biuro-doc-open-${doc.id}`}
                  >
                    <Ionicons name="open-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Otwórz</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleDownloadDocument(doc)}
                    disabled={isBusy}
                    activeOpacity={0.85}
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                    testID={`biuro-doc-download-${doc.id}`}
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color={colors.text} />
                    ) : (
                      <>
                        <Ionicons name="download-outline" size={18} color={colors.text} />
                        <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                          Pobierz
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  list: {
    gap: 12,
  },
  docCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 14,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  docIconBox: {
    width: 48,
    height: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  docTextWrap: {
    flex: 1,
    gap: 4,
  },
  docTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  docTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  formatBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  formatBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  docDescription: {
    fontSize: 13,
    lineHeight: 18.5,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  viewerToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  viewerBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 9,
    borderWidth: 1,
  },
  viewerBackText: {
    fontSize: 13,
    fontWeight: '700',
  },
  viewerTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
  },
  viewerDownloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    height: 36,
    borderRadius: 9,
  },
  viewerDownloadText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  webview: {
    flex: 1,
  },
});
