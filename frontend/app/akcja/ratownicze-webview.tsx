import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import { useTheme } from '../../src/contexts/ThemeContext';
import {
  buildKartyRatowniczeInjectionScript,
  buildKartyRatowniczeUrl,
  buildRescueCodeInjectionScript,
  buildRescueCodeUrl,
} from '../../src/utils/rescueCards';

type SearchTarget = 'rescue-code' | 'karty-ratownicze';

export default function RatowniczeWebViewScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ target?: SearchTarget; query?: string }>();
  const [showClipboardHint, setShowClipboardHint] = useState(false);
  const [copiedFeedback, setCopiedFeedback] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const webViewRef = useRef<WebView | null>(null);
  const didInjectOnLoadEndRef = useRef(false);

  const target = params.target === 'karty-ratownicze' ? 'karty-ratownicze' : 'rescue-code';
  const rawQuery = Array.isArray(params.query) ? params.query[0] : params.query;
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const pageUrl = useMemo(
    () => (target === 'karty-ratownicze' ? buildKartyRatowniczeUrl(query) : buildRescueCodeUrl(query)),
    [query, target],
  );

  const injectedJavaScript = useMemo(
    () =>
      target === 'karty-ratownicze'
        ? buildKartyRatowniczeInjectionScript(query)
        : buildRescueCodeInjectionScript(query),
    [query, target],
  );

  const openInBrowser = useCallback(async () => {
    try {
      await Linking.openURL(pageUrl);
    } catch {
      // Keep screen open if browser cannot be launched.
    }
  }, [pageUrl]);

  const handleCopyQuery = useCallback(async () => {
    if (!query) return;
    try {
      await Clipboard.setStringAsync(query);
      setCopiedFeedback(true);
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = setTimeout(() => {
        copiedTimerRef.current = null;
        setCopiedFeedback(false);
      }, 2000);
    } catch {
      // Ignore clipboard write errors
    }
  }, [query]);

  const handleRetry = useCallback(() => {
    setLoadError(null);
    setShowClipboardHint(false);
    didInjectOnLoadEndRef.current = false;
    setWebViewKey((prev) => prev + 1);
  }, []);

  const title = target === 'karty-ratownicze' ? 'Karty ratownicze' : 'Rescue Code';

  const handleWebViewMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data);
      if (
        payload?.type === 'prefill-status' &&
        (payload.target === 'rescue-code' || payload.target === 'karty-ratownicze') &&
        query.length > 0
      ) {
        setShowClipboardHint(payload.status !== 'success');
      }
    } catch {
      // Ignore unrelated messages.
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      <Stack.Screen options={{ title }} />

      {Platform.OS === 'web' ? (
        <View style={styles.webFallback}>
          <Text style={[styles.fallbackTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.fallbackText, { color: colors.textSecondary }]}>
            Otworzę stronę i przekażę tekst tam, gdzie jest to możliwe. Jeśli serwis nie przyjmie danych automatycznie, strona nadal się otworzy.
          </Text>
          {query ? (
            <View style={[styles.hintBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.hintText, { color: colors.textSecondary }]}>
                Jeśli pole nie uzupełni się automatycznie, skopiuj i wklej ręcznie: <Text style={{ color: colors.text, fontWeight: '700' }}>{query}</Text>
              </Text>
              <TouchableOpacity
                onPress={handleCopyQuery}
                style={[styles.copyButton, { backgroundColor: colors.primary }]}
              >
                <Ionicons name={copiedFeedback ? 'checkmark' : 'copy-outline'} size={16} color="#FFFFFF" />
                <Text style={styles.copyButtonText}>{copiedFeedback ? 'Skopiowano' : 'Kopiuj'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <Pressable
            testID="open-external-search-button"
            onPress={openInBrowser}
            style={[styles.openButton, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.openButtonText}>Otwórz stronę</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.container}>
          {showClipboardHint && query && !loadError ? (
            <View style={[styles.hintBanner, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
              <View style={styles.hintBannerTextWrap}>
                <Text style={[styles.hintBannerTitle, { color: colors.text }]} numberOfLines={1}>
                  Wklej ręcznie: {query}
                </Text>
                <Text style={[styles.hintBannerSubtitle, { color: colors.textSecondary }]}>
                  Nie udało się automatycznie uzupełnić pola wyszukiwania na stronie.
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleCopyQuery}
                style={[styles.copyButton, { backgroundColor: colors.primary }]}
                testID="rescue-copy-query-btn"
              >
                <Ionicons name={copiedFeedback ? 'checkmark' : 'copy-outline'} size={15} color="#FFFFFF" />
                <Text style={styles.copyButtonText}>{copiedFeedback ? 'Skopiowano' : 'Kopiuj'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.webViewWrap}>
            <WebView
              ref={webViewRef}
              key={webViewKey}
              source={{ uri: pageUrl }}
              injectedJavaScript={injectedJavaScript}
              javaScriptEnabled
              domStorageEnabled
              onMessage={handleWebViewMessage}
              onLoadStart={() => setLoadError(null)}
              onLoadEnd={() => {
                if (target === 'karty-ratownicze' && query && !didInjectOnLoadEndRef.current) {
                  didInjectOnLoadEndRef.current = true;
                  webViewRef.current?.injectJavaScript(injectedJavaScript);
                }
              }}
              onError={(syntheticEvent) => {
                const desc = syntheticEvent.nativeEvent?.description || '';
                const isOffline = /INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|ERR_CONNECTION|TIMED_OUT|NETWORK/i.test(desc);
                setLoadError(
                  isOffline
                    ? 'Brak połączenia z internetem. Wyszukiwarka kart ratowniczych wymaga dostępu do sieci.'
                    : 'Nie udało się załadować zewnętrznego serwisu kart ratowniczych. Sprawdź połączenie z internetem i spróbuj ponownie.',
                );
              }}
              startInLoadingState
              renderLoading={() => (
                <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                    Ładowanie wyszukiwarki…
                  </Text>
                </View>
              )}
            />

            {loadError ? (
              <View style={[styles.errorOverlay, { backgroundColor: colors.background }]}>
                <Ionicons name="cloud-offline-outline" size={54} color={colors.textSecondary} />
                <Text style={[styles.errorTitle, { color: colors.text }]}>
                  Brak dostępu do strony
                </Text>
                <Text style={[styles.errorMessage, { color: colors.textSecondary }]}>
                  {loadError}
                </Text>
                <View style={styles.errorActions}>
                  <TouchableOpacity
                    onPress={handleRetry}
                    style={[styles.retryButton, { backgroundColor: colors.primary }]}
                    testID="rescue-webview-retry-btn"
                  >
                    <Ionicons name="refresh" size={18} color="#FFFFFF" />
                    <Text style={styles.retryButtonText}>Spróbuj ponownie</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={openInBrowser}
                    style={[styles.secondaryActionButton, { borderColor: colors.border, backgroundColor: colors.card }]}
                  >
                    <Ionicons name="open-outline" size={18} color={colors.text} />
                    <Text style={[styles.secondaryActionText, { color: colors.text }]}>
                      Otwórz w przeglądarce
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webViewWrap: {
    flex: 1,
    position: 'relative',
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  webFallback: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  hintBox: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    padding: 14,
    gap: 10,
  },
  hintText: {
    fontSize: 13,
    lineHeight: 18,
  },
  hintBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  hintBannerTextWrap: {
    flex: 1,
    gap: 2,
  },
  hintBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  hintBannerSubtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  copyButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 12,
    zIndex: 10,
  },
  errorTitle: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  errorMessage: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 8,
  },
  errorActions: {
    width: '100%',
    maxWidth: 280,
    gap: 10,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 16,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  fallbackTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 12,
  },
  fallbackText: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 20,
  },
  openButton: {
    alignItems: 'center',
    borderRadius: 16,
    justifyContent: 'center',
    minHeight: 52,
  },
  openButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
