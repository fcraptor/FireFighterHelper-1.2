import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import ReactNativeBlobUtil from 'react-native-blob-util';
import Pdf, { type PdfRef } from 'react-native-pdf';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

interface PdfDocumentViewerProps {
  url?: string | string[];
  title?: string | string[];
  accentColor?: string;
}

const GOOGLE_DRIVE_HOST_RE = /drive\.google\.com|docs\.google\.com/i;
const GOOGLE_DRIVE_ID_RE = /(?:\/d\/|[?&]id=)([^/&]+)/;

function getFirstParam(value?: string | string[]): string {
  if (Array.isArray(value)) {
    return value[0] ?? '';
  }
  return value ?? '';
}

function normalizeFileSystemPath(uriOrPath: string): string {
  const withoutScheme = uriOrPath.replace(/^file:\/\//i, '');
  try {
    return decodeURIComponent(withoutScheme);
  } catch {
    return withoutScheme;
  }
}

function ensureFileUri(uriOrPath: string): string {
  const trimmed = uriOrPath.trim();
  if (/^file:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `file://${trimmed}`;
}

function getBrowserUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  const isGoogleDriveUrl = GOOGLE_DRIVE_HOST_RE.test(trimmed);
  const match = isGoogleDriveUrl ? trimmed.match(GOOGLE_DRIVE_ID_RE) : null;
  if (match) {
    return `https://drive.google.com/file/d/${match[1]}/view?usp=sharing`;
  }
  return trimmed;
}

export function PdfDocumentViewer({ url, title, accentColor }: PdfDocumentViewerProps) {
  const { colors, theme } = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = theme === 'dark';
  const effectiveAccent = accentColor || colors.primary;

  const resolvedUrl = getFirstParam(url).trim();
  const resolvedTitle = getFirstParam(title).trim() || 'Dokument';
  const isLocalFile = /^file:\/\//i.test(resolvedUrl);
  const isWebFallback = Platform.OS === 'web';

  const pdfRef = useRef<PdfRef>(null);

  const [pdfError, setPdfError] = useState<string | null>(null);
  const [checkingLocalFile, setCheckingLocalFile] = useState(false);
  const [localFileExists, setLocalFileExists] = useState(!isLocalFile);
  const [loadedFilePath, setLoadedFilePath] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [openingExternal, setOpeningExternal] = useState(false);

  const [jumpModalVisible, setJumpModalVisible] = useState(false);
  const [pageInput, setPageInput] = useState('');
  const [pageInputError, setPageInputError] = useState<string | null>(null);

  const [infoModal, setInfoModal] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    setPdfError(null);
    setLoadedFilePath(null);
    setCurrentPage(1);
    setTotalPages(0);

    if (!resolvedUrl) {
      setCheckingLocalFile(false);
      setLocalFileExists(false);
      setPdfError('Brak adresu dokumentu PDF.');
      return;
    }

    if (!isLocalFile || isWebFallback) {
      setCheckingLocalFile(false);
      setLocalFileExists(true);
      return;
    }

    setCheckingLocalFile(true);
    FileSystem.getInfoAsync(resolvedUrl)
      .then((info) => {
        if (!active) return;
        if (!info.exists) {
          setLocalFileExists(false);
          setPdfError(
            'Plik offline nie istnieje na urządzeniu. Pobierz materiały offline ponownie w Ustawieniach.'
          );
        } else {
          setLocalFileExists(true);
        }
      })
      .catch(() => {
        if (!active) return;
        setLocalFileExists(false);
        setPdfError('Nie udało się odczytać lokalnego pliku PDF.');
      })
      .finally(() => {
        if (active) setCheckingLocalFile(false);
      });

    return () => {
      active = false;
    };
  }, [resolvedUrl, isLocalFile, isWebFallback]);

  const pdfSource = useMemo(() => {
    if (!resolvedUrl) return null;

    if (isLocalFile) {
      return { uri: resolvedUrl, cache: false };
    }

    const isGoogleDriveUrl = GOOGLE_DRIVE_HOST_RE.test(resolvedUrl);
    const match = isGoogleDriveUrl ? resolvedUrl.match(GOOGLE_DRIVE_ID_RE) : null;
    if (match) {
      return {
        uri: `https://drive.google.com/uc?export=download&id=${match[1]}`,
        cache: true,
      };
    }

    return { uri: resolvedUrl, cache: true };
  }, [resolvedUrl, isLocalFile]);

  const openExternally = useCallback(async () => {
    if (!resolvedUrl || openingExternal) return;

    if (isWebFallback) {
      const targetUrl = getBrowserUrl(resolvedUrl);
      if (targetUrl) {
        await Linking.openURL(targetUrl).catch(() => {
          setInfoModal({
            title: 'Nie udało się otworzyć',
            message: 'Nie można otworzyć linku do dokumentu PDF w przeglądarce.',
          });
        });
      }
      return;
    }

    setOpeningExternal(true);
    try {
      const candidateLocalPath = isLocalFile ? resolvedUrl : loadedFilePath;

      if (candidateLocalPath) {
        const fileUri = ensureFileUri(candidateLocalPath);
        const fsPath = normalizeFileSystemPath(candidateLocalPath);

        const info = await FileSystem.getInfoAsync(fileUri).catch(() => ({ exists: false }));
        if (info.exists) {
          if (Platform.OS === 'android') {
            try {
              await ReactNativeBlobUtil.android.actionViewIntent(fsPath, 'application/pdf');
              return;
            } catch {
              // Fallback: jeśli na telefonie brak domyślnego czytnika PDF dla ACTION_VIEW,
              // dla dokumentów online otwórz w przeglądarce/Dysku Google, a dla offline użyj Sharing.
              if (!isLocalFile && /^https?:\/\//i.test(resolvedUrl)) {
                const browserUrl = getBrowserUrl(resolvedUrl);
                if (browserUrl) {
                  await Linking.openURL(browserUrl);
                  return;
                }
              }

              const sharingAvailable = await Sharing.isAvailableAsync();
              if (sharingAvailable) {
                await Sharing.shareAsync(fileUri, {
                  mimeType: 'application/pdf',
                  dialogTitle: resolvedTitle,
                  UTI: 'com.adobe.pdf',
                });
                return;
              }

              setInfoModal({
                title: 'Brak zewnętrznej aplikacji PDF',
                message:
                  'Na tym telefonie nie znaleziono zewnętrznej aplikacji do przeglądania PDF. Dokument możesz nadal czytać w podglądzie w aplikacji.',
              });
              return;
            }
          }

          if (Platform.OS === 'ios') {
            try {
              await ReactNativeBlobUtil.ios.openDocument(fsPath);
              return;
            } catch {
              const sharingAvailable = await Sharing.isAvailableAsync();
              if (sharingAvailable) {
                await Sharing.shareAsync(fileUri, {
                  mimeType: 'application/pdf',
                  dialogTitle: resolvedTitle,
                  UTI: 'com.adobe.pdf',
                });
                return;
              }
            }
          }
        }
      }

      if (!isLocalFile && /^https?:\/\//i.test(resolvedUrl)) {
        const browserUrl = getBrowserUrl(resolvedUrl);
        await Linking.openURL(browserUrl);
        return;
      }

      setInfoModal({
        title: 'Plik niedostępny',
        message:
          'Nie udało się przekazać pliku do zewnętrznej aplikacji. Sprawdź, czy dokument został pobrany poprawnie.',
      });
    } catch {
      setInfoModal({
        title: 'Błąd otwierania',
        message: 'Nie udało się otworzyć dokumentu w zewnętrznej aplikacji.',
      });
    } finally {
      setOpeningExternal(false);
    }
  }, [resolvedUrl, openingExternal, isWebFallback, isLocalFile, loadedFilePath, resolvedTitle]);

  const goToPage = useCallback(
    (targetPage: number) => {
      if (totalPages <= 0) return;
      const clamped = Math.max(1, Math.min(totalPages, Math.floor(targetPage)));
      try {
        pdfRef.current?.setPage(clamped);
        setCurrentPage(clamped);
      } catch {
        // Ignore transient native viewer errors during layout
      }
    },
    [totalPages]
  );

  const openJumpModal = useCallback(() => {
    if (totalPages <= 1) return;
    setPageInput(String(currentPage));
    setPageInputError(null);
    setJumpModalVisible(true);
  }, [currentPage, totalPages]);

  const handleConfirmJump = useCallback(() => {
    const cleaned = pageInput.trim();
    if (!/^\d+$/.test(cleaned)) {
      setPageInputError(`Wpisz numer strony od 1 do ${totalPages}.`);
      return;
    }
    const parsed = parseInt(cleaned, 10);
    if (parsed < 1 || parsed > totalPages) {
      setPageInputError(`Numer strony musi być z zakresu 1–${totalPages}.`);
      return;
    }
    setJumpModalVisible(false);
    setPageInputError(null);
    goToPage(parsed);
  }, [pageInput, totalPages, goToPage]);

  const canOpenExternally = Boolean(resolvedUrl) && (!isLocalFile || localFileExists);

  const renderHeaderRight = useCallback(() => {
    if (!canOpenExternally) return null;
    return (
      <TouchableOpacity
        onPress={openExternally}
        disabled={openingExternal}
        activeOpacity={0.75}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityRole="button"
        accessibilityLabel="Otwórz w zewnętrznej aplikacji"
        style={styles.headerActionButton}
        testID="pdf-open-external-btn"
      >
        {openingExternal ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="open-outline" size={18} color="#FFFFFF" />
            <Text style={styles.headerActionText}>Otwórz</Text>
          </>
        )}
      </TouchableOpacity>
    );
  }, [canOpenExternally, openExternally, openingExternal]);

  const showPageBar = !isWebFallback && !checkingLocalFile && !pdfError && totalPages > 1;
  const pageBarBottom = Math.max(insets.bottom, 10) + 12;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right', 'bottom']}
    >
      <Stack.Screen
        options={{
          title: resolvedTitle,
          headerRight: renderHeaderRight,
        }}
      />

      {isWebFallback ? (
        <View style={styles.webFallback}>
          <Ionicons name="document-text" size={80} color={effectiveAccent} />
          <Text style={[styles.webFallbackTitle, { color: colors.text }]}>{resolvedTitle}</Text>
          <Text style={[styles.webFallbackText, { color: colors.textSecondary }]}>
            Aby otworzyć dokument PDF, kliknij przycisk poniżej.
          </Text>
          <TouchableOpacity
            style={[styles.openButton, { backgroundColor: effectiveAccent }]}
            onPress={openExternally}
          >
            <Ionicons name="open-outline" size={24} color="#FFFFFF" />
            <Text style={styles.openButtonText}>Otwórz PDF</Text>
          </TouchableOpacity>
        </View>
      ) : checkingLocalFile ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={effectiveAccent} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Otwieranie dokumentu offline...
          </Text>
        </View>
      ) : pdfSource && !pdfError ? (
        <Pdf
          ref={pdfRef}
          source={pdfSource}
          style={[styles.pdfView, { backgroundColor: isDark ? '#181818' : '#ECECEC' }]}
          trustAllCerts={false}
          onError={(error) => {
            setPdfError(error?.message || 'Nie udało się otworzyć dokumentu PDF.');
          }}
          onLoadComplete={(pages, filePath) => {
            setPdfError(null);
            setTotalPages(pages);
            setCurrentPage(1);
            if (filePath) {
              setLoadedFilePath(filePath);
            }
          }}
          onPageChanged={(page, pages) => {
            setCurrentPage(page);
            if (pages > 0) {
              setTotalPages(pages);
            }
          }}
          renderActivityIndicator={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={effectiveAccent} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Ładowanie dokumentu...
              </Text>
            </View>
          )}
        />
      ) : null}

      {showPageBar ? (
        <View pointerEvents="box-none" style={[styles.pageBarWrapper, { bottom: pageBarBottom }]}>
          <View
            style={[
              styles.pageBar,
              {
                backgroundColor: isDark ? 'rgba(34, 34, 34, 0.94)' : 'rgba(255, 255, 255, 0.95)',
                borderColor: colors.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => goToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Poprzednia strona"
              style={[styles.pageNavButton, currentPage <= 1 && styles.pageNavButtonDisabled]}
            >
              <Ionicons
                name="chevron-back"
                size={20}
                color={currentPage <= 1 ? colors.textSecondary : colors.text}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={openJumpModal}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Strona ${currentPage} z ${totalPages}. Kliknij, aby przejść do wybranej strony`}
              style={[
                styles.pageCounterButton,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                },
              ]}
              testID="pdf-page-counter-btn"
            >
              <Text style={[styles.pageCounterText, { color: colors.text }]}>
                {currentPage} / {totalPages}
              </Text>
              <Ionicons name="swap-vertical" size={14} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => goToPage(currentPage + 1)}
              disabled={currentPage >= totalPages}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Następna strona"
              style={[
                styles.pageNavButton,
                currentPage >= totalPages && styles.pageNavButtonDisabled,
              ]}
            >
              <Ionicons
                name="chevron-forward"
                size={20}
                color={currentPage >= totalPages ? colors.textSecondary : colors.text}
              />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {pdfError ? (
        <View
          style={[
            styles.errorContainer,
            { backgroundColor: isDark ? 'rgba(18, 18, 18, 0.92)' : 'rgba(255, 255, 255, 0.94)' },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={48} color={effectiveAccent} />
          <Text style={[styles.errorText, { color: colors.text }]}>{pdfError}</Text>
          {canOpenExternally ? (
            <TouchableOpacity
              style={[styles.openButton, { backgroundColor: effectiveAccent, marginTop: 18 }]}
              onPress={openExternally}
              disabled={openingExternal}
            >
              <Ionicons name="open-outline" size={22} color="#FFFFFF" />
              <Text style={styles.openButtonText}>
                {isLocalFile ? 'Otwórz w zewnętrznej aplikacji' : 'Otwórz w przeglądarce / aplikacji'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Modal: Skok do strony */}
      <Modal
        visible={jumpModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setJumpModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setJumpModalVisible(false)}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>Przejdź do strony</Text>
            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
              Wpisz numer strony od 1 do {totalPages}
            </Text>

            <TextInput
              value={pageInput}
              onChangeText={(text) => {
                setPageInput(text.replace(/[^0-9]/g, ''));
                if (pageInputError) setPageInputError(null);
              }}
              keyboardType="number-pad"
              returnKeyType="go"
              onSubmitEditing={handleConfirmJump}
              autoFocus
              selectTextOnFocus
              placeholder={`1–${totalPages}`}
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.pageInput,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: pageInputError ? colors.error : colors.border,
                },
              ]}
              maxLength={5}
            />

            {pageInputError ? (
              <Text style={[styles.inputErrorText, { color: colors.error }]}>{pageInputError}</Text>
            ) : null}

            <View style={styles.quickJumpRow}>
              <TouchableOpacity
                onPress={() => {
                  setJumpModalVisible(false);
                  goToPage(1);
                }}
                style={[
                  styles.quickJumpChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.quickJumpChipText, { color: colors.text }]}>Początek (1)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setJumpModalVisible(false);
                  goToPage(totalPages);
                }}
                style={[
                  styles.quickJumpChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.quickJumpChipText, { color: colors.text }]}>
                  Koniec ({totalPages})
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setJumpModalVisible(false)}
                style={[
                  styles.modalButton,
                  styles.modalCancelButton,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Text style={[styles.modalCancelText, { color: colors.text }]}>Anuluj</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmJump}
                style={[styles.modalButton, { backgroundColor: effectiveAccent }]}
              >
                <Text style={styles.modalConfirmText}>Przejdź</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal informacyjny (błąd / brak aplikacji PDF) */}
      <Modal
        visible={infoModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoModal(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setInfoModal(null)} />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>{infoModal?.title}</Text>
            <Text style={[styles.infoModalMessage, { color: colors.textSecondary }]}>
              {infoModal?.message}
            </Text>
            <TouchableOpacity
              onPress={() => setInfoModal(null)}
              style={[styles.infoModalButton, { backgroundColor: effectiveAccent }]}
            >
              <Text style={styles.modalConfirmText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pdfView: {
    flex: 1,
  },
  headerActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  webFallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  webFallbackTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 24,
    textAlign: 'center',
  },
  webFallbackText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  openButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
    gap: 8,
  },
  openButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  errorContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
    lineHeight: 22,
  },
  pageBarWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pageBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  pageNavButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pageNavButtonDisabled: {
    opacity: 0.35,
  },
  pageCounterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  pageCounterText: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    marginBottom: 14,
  },
  pageInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  inputErrorText: {
    fontSize: 12,
    marginTop: 6,
  },
  quickJumpRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  quickJumpChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  quickJumpChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelButton: {
    borderWidth: 1,
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalConfirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  infoModalMessage: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  infoModalButton: {
    marginTop: 18,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
