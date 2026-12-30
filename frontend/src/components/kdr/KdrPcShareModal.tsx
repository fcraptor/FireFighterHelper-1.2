import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../contexts/ThemeContext';
import {
  formatKdrShareCode,
  isKdrPcShareActive,
  KDR_PC_SHARE_BASE_URL,
  KdrPcShareSession,
} from '../../services/kdrSyncService';

interface KdrPcShareModalProps {
  visible: boolean;
  session: KdrPcShareSession | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onGenerateNewCode: () => void;
  onStopSharing: () => void;
}

const formatRemainingTime = (expiresAt: number, nowMs: number): string => {
  const diffMs = Math.max(0, expiresAt - nowMs);
  if (diffMs <= 0) return 'Wygasł';
  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) {
    return `${hours} godz. ${minutes} min`;
  }
  if (hours > 0) {
    return `${hours} godz.`;
  }
  return `${minutes} min`;
};

export const KdrPcShareModal: React.FC<KdrPcShareModalProps> = ({
  visible,
  session,
  loading,
  error,
  onClose,
  onGenerateNewCode,
  onStopSharing,
}) => {
  const { colors } = useTheme();
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'url' | null>(null);

  useEffect(() => {
    if (!visible) {
      setCopiedTarget(null);
      return;
    }
    setNowMs(Date.now());
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, [visible]);

  const isActive = isKdrPcShareActive(session, nowMs);
  const formattedCode = session ? formatKdrShareCode(session.shareCode) : '---';
  const displayUrl = KDR_PC_SHARE_BASE_URL.replace(/^https?:\/\//i, '');

  const handleCopyCode = async () => {
    if (!session) return;
    await Clipboard.setStringAsync(session.shareCode);
    setCopiedTarget('code');
    setTimeout(() => setCopiedTarget((prev) => (prev === 'code' ? null : prev)), 2000);
  };

  const handleCopyDirectLink = async () => {
    const baseUrl = KDR_PC_SHARE_BASE_URL.replace(/\/+$/, '');
    const link = session
      ? `${baseUrl}/?code=${encodeURIComponent(session.shareCode)}`
      : KDR_PC_SHARE_BASE_URL;
    await Clipboard.setStringAsync(link);
    setCopiedTarget('url');
    setTimeout(() => setCopiedTarget((prev) => (prev === 'url' ? null : prev)), 2000);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons name="share-social-outline" size={22} color="#1565C0" />
              <Text style={[styles.title, { color: colors.text }]}>
                Przekaż KDR / Otwórz na PC
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#1565C0" />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Przygotowywanie jednorazowego kodu dostępu...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.errorWrap}>
              <View style={[styles.errorBox, { borderColor: colors.error }]}>
                <Ionicons name="alert-circle-outline" size={22} color={colors.error} />
                <Text style={[styles.errorText, { color: colors.text }]}>{error}</Text>
              </View>
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.secondaryBtn, { borderColor: colors.border }]}
                >
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Zamknij</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={onGenerateNewCode}
                  style={[styles.primaryBtn, { backgroundColor: '#1565C0' }]}
                >
                  <Ionicons name="refresh" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Spróbuj ponownie</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : session ? (
            <>
              <View
                style={[
                  styles.stepBox,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.stepLabel, { color: colors.textSecondary }]}>
                  Na komputerze (SWD) otwórz stronę:
                </Text>
                <View style={styles.urlRow}>
                  <Text
                    style={[styles.urlText, { color: colors.text }]}
                    numberOfLines={1}
                    selectable
                  >
                    {displayUrl}
                  </Text>
                  <TouchableOpacity
                    onPress={handleCopyDirectLink}
                    style={[styles.smallCopyBtn, { borderColor: colors.border }]}
                  >
                    <Ionicons
                      name={copiedTarget === 'url' ? 'checkmark' : 'copy-outline'}
                      size={14}
                      color={copiedTarget === 'url' ? colors.success : colors.text}
                    />
                    <Text
                      style={[
                        styles.smallCopyText,
                        { color: copiedTarget === 'url' ? colors.success : colors.text },
                      ]}
                    >
                      {copiedTarget === 'url' ? 'Skopiowano' : 'Link'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View
                style={[
                  styles.codeContainer,
                  {
                    backgroundColor: colors.background,
                    borderColor: isActive ? '#1565C0' : colors.border,
                  },
                ]}
              >
                <Text style={[styles.stepLabel, { color: colors.textSecondary }]}>
                  Jednorazowy kod (na PC lub dla innego KDR):
                </Text>
                <Text
                  style={[
                    styles.bigCode,
                    { color: isActive ? colors.text : colors.textSecondary },
                  ]}
                  selectable
                >
                  {formattedCode}
                </Text>

                <View style={styles.codeMetaRow}>
                  <View
                    style={[
                      styles.expiryBadge,
                      {
                        backgroundColor: isActive
                          ? 'rgba(21, 101, 192, 0.12)'
                          : 'rgba(244, 67, 54, 0.14)',
                      },
                    ]}
                  >
                    <Ionicons
                      name="time-outline"
                      size={14}
                      color={isActive ? '#1565C0' : colors.error}
                    />
                    <Text
                      style={[
                        styles.expiryText,
                        { color: isActive ? '#1565C0' : colors.error },
                      ]}
                    >
                      {isActive
                        ? `Ważny jeszcze: ${formatRemainingTime(session.expiresAt, nowMs)}`
                        : 'Kod wygasł'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={handleCopyCode}
                    style={[styles.smallCopyBtn, { borderColor: colors.border }]}
                  >
                    <Ionicons
                      name={copiedTarget === 'code' ? 'checkmark' : 'copy-outline'}
                      size={14}
                      color={copiedTarget === 'code' ? colors.success : colors.text}
                    />
                    <Text
                      style={[
                        styles.smallCopyText,
                        { color: copiedTarget === 'code' ? colors.success : colors.text },
                      ]}
                    >
                      {copiedTarget === 'code' ? 'Skopiowano' : 'Kopiuj kod'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.hintText, { color: colors.textSecondary }]}>
                • Inny KDR może przejąć tę notatkę w aplikacji: Historia akcji → „Przejmij” i wpisać ten kod (automatycznie dopisze się jako kolejny KDR w pkt 31).{'\n'}
                • Na komputerze wpisz ten sam kod na {displayUrl}, aby kopiować pola do SWD (bez dostępu do Panelu SK).
              </Text>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={onGenerateNewCode}
                  style={[styles.secondaryBtn, { borderColor: colors.border }]}
                >
                  <Ionicons name="refresh" size={16} color={colors.text} />
                  <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                    Nowy kod (2h)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onStopSharing}
                  style={[styles.stopBtn, { borderColor: colors.error }]}
                >
                  <Ionicons name="stop-circle-outline" size={17} color={colors.error} />
                  <Text style={[styles.stopBtnText, { color: colors.error }]}>
                    Zakończ
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={onClose}
                style={[styles.doneBtn, { backgroundColor: '#1565C0' }]}
              >
                <Text style={styles.primaryBtnText}>Gotowe</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    textAlign: 'center',
  },
  errorWrap: {
    gap: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  stepBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 6,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  urlText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  codeContainer: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  bigCode: {
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 3,
    marginVertical: 8,
  },
  codeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  expiryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  expiryText: {
    fontSize: 12,
    fontWeight: '800',
  },
  smallCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  smallCopyText: {
    fontSize: 12,
    fontWeight: '700',
  },
  hintText: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  stopBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  stopBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  doneBtn: {
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
