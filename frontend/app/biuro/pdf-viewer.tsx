import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform, TouchableOpacity, Linking } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/contexts/ThemeContext';

export default function BiuroPDFViewerScreen() {
  const { url, title } = useLocalSearchParams<{ url: string; title: string }>();
  const { colors } = useTheme();
  const [pdfError, setPdfError] = useState<string | null>(null);
  const resolvedUrl = Array.isArray(url) ? url[0] ?? '' : url ?? '';

  const openInBrowser = () => {
    if (!resolvedUrl) return;

    const match = resolvedUrl.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
    const browserUrl = match
      ? `https://drive.google.com/file/d/${match[1]}/view?usp=sharing`
      : resolvedUrl;

    Linking.openURL(browserUrl);
  };

  const pdfSource = useMemo(() => {
    if (!resolvedUrl) return null;

    const originalUrl = resolvedUrl.trim();
    if (!originalUrl) return null;

    if (originalUrl.startsWith('file://')) {
      return { uri: originalUrl, cache: false };
    }

    const match = originalUrl.match(/(?:\/d\/|[?&]id=)([^/&]+)/);
    if (match) {
      return {
        uri: `https://drive.google.com/uc?export=download&id=${match[1]}`,
        cache: true,
      };
    }

    return { uri: originalUrl, cache: true };
  }, [resolvedUrl]);

  const isWebFallback = Platform.OS === 'web';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: title || 'Dokument' }} />

      {isWebFallback ? (
        <View style={styles.webFallback}>
          <Ionicons name="document-text" size={80} color={colors.primary} />
          <Text style={[styles.webFallbackTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.webFallbackText, { color: colors.textSecondary }]}>
            Aby otworzyć dokument PDF, kliknij przycisk poniżej.
          </Text>
          <TouchableOpacity
            style={[styles.openButton, { backgroundColor: colors.primary }]}
            onPress={openInBrowser}
          >
            <Ionicons name="open-outline" size={24} color="#FFFFFF" />
            <Text style={styles.openButtonText}>Otwórz PDF</Text>
          </TouchableOpacity>
        </View>
      ) : pdfSource ? (
        <Pdf
          source={pdfSource}
          style={styles.webview}
          trustAllCerts={false}
          onError={(error) => {
            setPdfError(error?.message || 'Nie udało się otworzyć dokumentu PDF.');
          }}
          onLoadComplete={() => setPdfError(null)}
          renderActivityIndicator={() => (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Ładowanie dokumentu...
              </Text>
            </View>
          )}
        />
      ) : null}

      {pdfError ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.primary} />
          <Text style={[styles.errorText, { color: colors.text }]}>{pdfError}</Text>
          <TouchableOpacity
            style={[styles.openButton, { backgroundColor: colors.primary, marginTop: 16 }]}
            onPress={openInBrowser}
          >
            <Ionicons name="open-outline" size={24} color="#FFFFFF" />
            <Text style={styles.openButtonText}>Spróbuj w przeglądarce</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webview: {
    flex: 1,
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
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  openButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 12,
  },
});
