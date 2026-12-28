import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../src/contexts/ThemeContext';
import { ZoomableImage } from '../../src/components/ZoomableImage';
import {
  deleteMyMaterial,
  exportAllMyMaterials,
  importMyMaterialsFromPicker,
  loadMyMaterials,
  MyMaterialAttachmentType,
  MyMaterialItem,
  saveMyMaterial,
  shareSingleMyMaterial,
} from '../../src/services/myMaterialsStorage';

const ACCENT_TEAL = '#00897B';
const PDF_RED = '#C62828';

interface DraftAttachment {
  type: MyMaterialAttachmentType;
  uri: string;
  base64?: string;
  fileName?: string;
  mimeType?: string;
}

const formatDatePl = (timestamp: number): string => {
  try {
    return new Date(timestamp).toLocaleDateString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};

export default function MojeMaterialyScreen() {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();

  const [items, setItems] = useState<MyMaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  // Podgląd wybranego materiału
  const [selectedItem, setSelectedItem] = useState<MyMaterialItem | null>(null);
  const [sharingSingle, setSharingSingle] = useState(false);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Modal dodawania / edycji
  const [editorVisible, setEditorVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftAttachment, setDraftAttachment] = useState<DraftAttachment | null>(null);
  const [titleError, setTitleError] = useState('');
  const [saving, setSaving] = useState(false);

  const refreshItems = useCallback(async () => {
    const loaded = await loadMyMaterials();
    setItems(loaded);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshItems();
    }, [refreshItems]),
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const inTitle = item.title.toLowerCase().includes(q);
      const inContent = (item.content || '').toLowerCase().includes(q);
      const inFile = (item.attachment?.fileName || '').toLowerCase().includes(q);
      return inTitle || inContent || inFile;
    });
  }, [items, searchQuery]);

  const openAddModal = () => {
    Keyboard.dismiss();
    setEditingId(null);
    setDraftTitle('');
    setDraftContent('');
    setDraftAttachment(null);
    setTitleError('');
    setEditorVisible(true);
  };

  const openEditModal = (item: MyMaterialItem) => {
    Keyboard.dismiss();
    setSelectedItem(null);
    setConfirmDeleteVisible(false);
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftContent(item.content || '');
    setDraftAttachment(
      item.attachment
        ? {
            type: item.attachment.type,
            uri: item.attachment.uri,
            fileName: item.attachment.fileName,
            mimeType: item.attachment.mimeType,
          }
        : null,
    );
    setTitleError('');
    // Krótka pauza zapobiega kolizji animacji zamykania/otwierania dwóch modali na Androidzie
    setTimeout(() => {
      setEditorVisible(true);
    }, 60);
  };

  const closeEditorModal = () => {
    if (saving) return;
    Keyboard.dismiss();
    setEditorVisible(false);
  };

  const handlePickCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Brak uprawnień', 'Zezwól na dostęp do aparatu, aby zrobić zdjęcie.');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.72,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setDraftAttachment({
        type: 'image',
        uri: asset.uri,
        fileName: asset.fileName || `zdjecie_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    } catch {
      Alert.alert('Błąd', 'Nie udało się uruchomić aparatu.');
    }
  };

  const handlePickGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.72,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setDraftAttachment({
        type: 'image',
        uri: asset.uri,
        fileName: asset.fileName || `zdjecie_${Date.now()}.jpg`,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    } catch {
      Alert.alert('Błąd', 'Nie udało się wybrać zdjęcia z galerii.');
    }
  };

  const handlePickPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      setDraftAttachment({
        type: 'pdf',
        uri: asset.uri,
        fileName: asset.name || `dokument_${Date.now()}.pdf`,
        mimeType: asset.mimeType || 'application/pdf',
      });
    } catch {
      Alert.alert('Błąd', 'Nie udało się wybrać pliku PDF.');
    }
  };

  const handleSaveMaterial = async () => {
    const cleanTitle = draftTitle.trim();
    if (!cleanTitle) {
      setTitleError('Wpisz tytuł materiału.');
      return;
    }

    Keyboard.dismiss();
    setSaving(true);
    try {
      await saveMyMaterial({
        id: editingId || undefined,
        title: cleanTitle,
        content: draftContent,
        attachment: draftAttachment,
      });
      await refreshItems();
      setEditorVisible(false);
    } catch {
      Alert.alert('Błąd', 'Nie udało się zapisać materiału.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = async () => {
    if (exporting) return;
    if (items.length === 0) {
      Alert.alert('Brak materiałów', 'Dodaj najpierw przynajmniej jeden materiał, aby go wyeksportować.');
      return;
    }
    setExporting(true);
    try {
      await exportAllMyMaterials();
    } catch (err: any) {
      Alert.alert('Błąd eksportu', err?.message || 'Nie udało się wyeksportować materiałów.');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    if (importing) return;
    setImporting(true);
    try {
      const result = await importMyMaterialsFromPicker();
      if (result.cancelled) return;
      if (result.error) {
        Alert.alert('Błąd importu', result.error);
        return;
      }
      await refreshItems();
      const parts: string[] = [];
      if (result.importedCount > 0) {
        parts.push(`Zaimportowano materiałów: ${result.importedCount}`);
      }
      if (result.skippedDuplicates > 0) {
        parts.push(`Pominięto istniejące duplikaty: ${result.skippedDuplicates}`);
      }
      if (parts.length === 0) {
        parts.push('Brak nowych materiałów do zaimportowania.');
      }
      Alert.alert('Import zakończony', parts.join('\n'));
    } catch (err: any) {
      Alert.alert('Błąd importu', err?.message || 'Nie udało się zaimportować pliku.');
    } finally {
      setImporting(false);
    }
  };

  const handleShareSingle = async (item: MyMaterialItem) => {
    if (sharingSingle) return;
    setSharingSingle(true);
    try {
      await shareSingleMyMaterial(item);
    } catch (err: any) {
      Alert.alert('Błąd udostępniania', err?.message || 'Nie udało się udostępnić materiału.');
    } finally {
      setSharingSingle(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem || deleting) return;
    setDeleting(true);
    try {
      await deleteMyMaterial(selectedItem.id);
      setConfirmDeleteVisible(false);
      setSelectedItem(null);
      await refreshItems();
    } catch {
      Alert.alert('Błąd', 'Nie udało się usunąć materiału.');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenPdf = (item: MyMaterialItem) => {
    if (!item.attachment || item.attachment.type !== 'pdf' || !item.attachment.uri) return;
    const pdfUri = item.attachment.uri;
    const pdfTitle = item.title;
    setSelectedItem(null);
    setConfirmDeleteVisible(false);
    router.push({
      pathname: '/biuro/pdf-viewer',
      params: { url: pdfUri, title: pdfTitle },
    } as any);
  };

  const renderThumbnail = (item: MyMaterialItem) => {
    if (item.attachment?.type === 'image' && item.attachment.uri) {
      return (
        <Image
          source={{ uri: item.attachment.uri }}
          style={[styles.thumbImage, { borderColor: colors.border }]}
          resizeMode="cover"
        />
      );
    }

    if (item.attachment?.type === 'pdf') {
      return (
        <View
          style={[
            styles.thumbBox,
            {
              backgroundColor: isDark ? 'rgba(198, 40, 40, 0.22)' : '#FFEBEE',
              borderColor: isDark ? 'rgba(239, 83, 80, 0.5)' : '#EF9A9A',
            },
          ]}
        >
          <Ionicons name="document-text" size={24} color={PDF_RED} />
          <Text style={[styles.thumbPdfBadge, { color: PDF_RED }]}>PDF</Text>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.thumbBox,
          {
            backgroundColor: isDark ? 'rgba(0, 137, 123, 0.2)' : '#E0F2F1',
            borderColor: isDark ? 'rgba(77, 182, 172, 0.4)' : '#B2DFDB',
          },
        ]}
      >
        <Ionicons name="document-text-outline" size={26} color={ACCENT_TEAL} />
      </View>
    );
  };

  const renderMaterialRow = ({ item }: { item: MyMaterialItem }) => {
    const typeLabel =
      item.attachment?.type === 'image'
        ? 'Zdjęcie'
        : item.attachment?.type === 'pdf'
          ? 'PDF'
          : 'Notatka';

    return (
      <TouchableOpacity
        activeOpacity={0.78}
        onPress={() => {
          setConfirmDeleteVisible(false);
          setSelectedItem(item);
        }}
        style={[styles.rowCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        testID={`my-material-row-${item.id}`}
      >
        {renderThumbnail(item)}

        <View style={styles.rowCenter}>
          <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          {item.content ? (
            <Text style={[styles.rowPreview, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.content}
            </Text>
          ) : item.attachment?.fileName && item.attachment.type === 'pdf' ? (
            <Text style={[styles.rowPreview, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.attachment.fileName}
            </Text>
          ) : null}
          <View style={styles.rowMeta}>
            <View
              style={[
                styles.typePill,
                {
                  backgroundColor:
                    item.attachment?.type === 'pdf'
                      ? isDark
                        ? 'rgba(198, 40, 40, 0.22)'
                        : '#FFEBEE'
                      : isDark
                        ? 'rgba(0, 137, 123, 0.2)'
                        : '#E0F2F1',
                },
              ]}
            >
              <Text
                style={[
                  styles.typePillText,
                  { color: item.attachment?.type === 'pdf' ? PDF_RED : ACCENT_TEAL },
                ]}
              >
                {typeLabel}
              </Text>
            </View>
            <Text style={[styles.rowDate, { color: colors.textSecondary }]}>
              {formatDatePl(item.updatedAt)}
            </Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      {/* Górny pasek akcji: Dodaj / Eksport / Import */}
      <View
        style={[
          styles.actionsBar,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          onPress={openAddModal}
          activeOpacity={0.85}
          style={[styles.primaryActionBtn, { backgroundColor: ACCENT_TEAL }]}
          testID="my-materials-add-btn"
        >
          <Ionicons name="add-circle-outline" size={19} color="#FFFFFF" />
          <Text style={styles.primaryActionText}>Dodaj</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleExportAll}
          disabled={exporting}
          activeOpacity={0.8}
          style={[
            styles.secondaryActionBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          testID="my-materials-export-btn"
        >
          {exporting ? (
            <ActivityIndicator size="small" color={ACCENT_TEAL} />
          ) : (
            <Ionicons name="share-outline" size={18} color={colors.text} />
          )}
          <Text style={[styles.secondaryActionText, { color: colors.text }]}>Eksport</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleImport}
          disabled={importing}
          activeOpacity={0.8}
          style={[
            styles.secondaryActionBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          testID="my-materials-import-btn"
        >
          {importing ? (
            <ActivityIndicator size="small" color={ACCENT_TEAL} />
          ) : (
            <Ionicons name="download-outline" size={18} color={colors.text} />
          )}
          <Text style={[styles.secondaryActionText, { color: colors.text }]}>Import</Text>
        </TouchableOpacity>
      </View>

      {/* Wyszukiwarka (widoczna gdy są materiały) */}
      {items.length > 0 ? (
        <View style={styles.searchWrap}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textSecondary} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Szukaj w moich materiałach..."
              placeholderTextColor={colors.textSecondary}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* Lista materiałów */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={ACCENT_TEAL} />
        </View>
      ) : (
        <FlatList
          data={filteredItems}
          keyExtractor={(item) => item.id}
          renderItem={renderMaterialRow}
          contentContainerStyle={
            filteredItems.length === 0 ? styles.emptyListContent : styles.listContent
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: isDark ? 'rgba(0, 137, 123, 0.18)' : '#E0F2F1' },
                ]}
              >
                <Ionicons name="folder-open-outline" size={44} color={ACCENT_TEAL} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {items.length === 0 ? 'Brak własnych materiałów' : 'Brak wyników wyszukiwania'}
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                {items.length === 0
                  ? 'Dodaj własne notatki, zdjęcia (np. plan obiektu, schemat autopompy) lub pliki PDF. Możesz je w każdej chwili wyeksportować lub udostępnić innej osobie.'
                  : 'Spróbuj wpisać inną frazę.'}
              </Text>
            </View>
          }
        />
      )}

      {/* ============================================================
          MODAL PODGLĄDU MATERIAŁU (+ POTWIERDZENIE USUNIĘCIA)
         ============================================================ */}
      <Modal
        visible={Boolean(selectedItem)}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          if (deleting) return;
          if (confirmDeleteVisible) {
            setConfirmDeleteVisible(false);
            return;
          }
          setSelectedItem(null);
        }}
      >
        <SafeAreaView
          style={[styles.modalFullScreen, { backgroundColor: colors.background }]}
          edges={['top', 'bottom', 'left', 'right']}
        >
          {selectedItem ? (
            <>
              <View style={[styles.detailHeader, { backgroundColor: '#1565C0' }]}>
                <TouchableOpacity
                  onPress={() => {
                    if (deleting) return;
                    setConfirmDeleteVisible(false);
                    setSelectedItem(null);
                  }}
                  hitSlop={10}
                  style={styles.detailHeaderBackBtn}
                >
                  <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.detailHeaderTitle} numberOfLines={2}>
                  {selectedItem.title}
                </Text>
              </View>

              {/* Pasek akcji: Edytuj / Udostępnij / Usuń */}
              <View
                style={[
                  styles.detailActionsBar,
                  { backgroundColor: colors.card, borderBottomColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  onPress={() => openEditModal(selectedItem)}
                  style={[
                    styles.detailActionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  testID="my-material-edit-btn"
                >
                  <Ionicons name="create-outline" size={18} color={colors.text} />
                  <Text style={[styles.detailActionText, { color: colors.text }]}>Edytuj</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleShareSingle(selectedItem)}
                  disabled={sharingSingle}
                  style={[
                    styles.detailActionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  testID="my-material-share-btn"
                >
                  {sharingSingle ? (
                    <ActivityIndicator size="small" color={ACCENT_TEAL} />
                  ) : (
                    <Ionicons name="share-social-outline" size={18} color={ACCENT_TEAL} />
                  )}
                  <Text style={[styles.detailActionText, { color: ACCENT_TEAL }]}>Udostępnij</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setConfirmDeleteVisible(true)}
                  style={[
                    styles.detailActionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                  testID="my-material-delete-btn"
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text style={[styles.detailActionText, { color: colors.error }]}>Usuń</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.detailScroll}
                contentContainerStyle={styles.detailScrollContent}
              >
                <Text style={[styles.detailMetaDate, { color: colors.textSecondary }]}>
                  Zaktualizowano: {formatDatePl(selectedItem.updatedAt)}
                </Text>

                {selectedItem.content ? (
                  <View
                    style={[
                      styles.detailTextCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <Text selectable style={[styles.detailTextBody, { color: colors.text }]}>
                      {selectedItem.content}
                    </Text>
                  </View>
                ) : null}

                {selectedItem.attachment?.type === 'image' && selectedItem.attachment.uri ? (
                  <View
                    style={[
                      styles.detailMediaCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <ZoomableImage
                      uri={selectedItem.attachment.uri}
                      title={selectedItem.title}
                      style={styles.detailZoomableImage}
                    />
                    <Text style={[styles.zoomHint, { color: colors.textSecondary }]}>
                      Dotknij zdjęcia, aby powiększyć na pełny ekran
                    </Text>
                  </View>
                ) : null}

                {selectedItem.attachment?.type === 'pdf' && selectedItem.attachment.uri ? (
                  <View
                    style={[
                      styles.detailPdfCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                  >
                    <View
                      style={[
                        styles.detailPdfIconWrap,
                        { backgroundColor: isDark ? 'rgba(198, 40, 40, 0.22)' : '#FFEBEE' },
                      ]}
                    >
                      <Ionicons name="document-text" size={38} color={PDF_RED} />
                    </View>
                    <Text style={[styles.detailPdfName, { color: colors.text }]}>
                      {selectedItem.attachment.fileName || 'Dokument PDF'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleOpenPdf(selectedItem)}
                      activeOpacity={0.85}
                      style={[styles.openPdfBtn, { backgroundColor: PDF_RED }]}
                      testID="my-material-open-pdf-btn"
                    >
                      <Ionicons name="open-outline" size={19} color="#FFFFFF" />
                      <Text style={styles.openPdfBtnText}>Otwórz dokument PDF</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {!selectedItem.content && !selectedItem.attachment ? (
                  <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                    Ten materiał zawiera tylko tytuł. Kliknij „Edytuj”, aby dodać treść, zdjęcie lub
                    plik PDF.
                  </Text>
                ) : null}
              </ScrollView>

              {/* Nakładka potwierdzenia usunięcia wewnątrz tego samego modala */}
              {confirmDeleteVisible ? (
                <Pressable
                  style={styles.confirmOverlay}
                  onPress={() => {
                    if (!deleting) setConfirmDeleteVisible(false);
                  }}
                >
                  <Pressable
                    style={[
                      styles.confirmCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                    onPress={(e) => e.stopPropagation()}
                  >
                    <View style={styles.confirmHeader}>
                      <Ionicons name="trash-outline" size={24} color={colors.error} />
                      <Text style={[styles.confirmTitle, { color: colors.text }]}>
                        Usunąć materiał?
                      </Text>
                    </View>
                    <Text style={[styles.confirmMessage, { color: colors.textSecondary }]}>
                      Czy na pewno chcesz usunąć „{selectedItem.title}” z pamięci telefonu? Tej
                      operacji nie można cofnąć.
                    </Text>
                    <View style={styles.confirmActions}>
                      <TouchableOpacity
                        onPress={() => setConfirmDeleteVisible(false)}
                        disabled={deleting}
                        style={[
                          styles.confirmBtn,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.confirmBtnText, { color: colors.text }]}>Anuluj</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={handleConfirmDelete}
                        disabled={deleting}
                        style={[
                          styles.confirmBtn,
                          { backgroundColor: colors.error, borderColor: colors.error },
                        ]}
                        testID="my-material-confirm-delete-btn"
                      >
                        {deleting ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={[styles.confirmBtnText, { color: '#FFFFFF' }]}>Usuń</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </Pressable>
                </Pressable>
              ) : null}
            </>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* ============================================================
          MODAL DODAWANIA / EDYCJI MATERIAŁU
         ============================================================ */}
      <Modal
        visible={editorVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeEditorModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.editorOverlay}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={closeEditorModal} />
          <Pressable
            style={[
              styles.editorCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.editorHeader}>
              <Text style={[styles.editorTitle, { color: colors.text }]}>
                {editingId ? 'Edytuj materiał' : 'Nowy materiał'}
              </Text>
              <TouchableOpacity onPress={closeEditorModal} disabled={saving} hitSlop={8}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.editorScroll}
              contentContainerStyle={styles.editorScrollContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: colors.text }]}>Tytuł *</Text>
                <TextInput
                  value={draftTitle}
                  onChangeText={(txt) => {
                    setDraftTitle(txt);
                    if (titleError) setTitleError('');
                  }}
                  placeholder="np. Plan zakładu, Schemat autopompy..."
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: colors.background,
                      borderColor: titleError ? colors.error : colors.border,
                      color: colors.text,
                    },
                  ]}
                  testID="my-material-title-input"
                />
                {titleError ? (
                  <Text style={[styles.formError, { color: colors.error }]}>{titleError}</Text>
                ) : null}
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: colors.text }]}>
                  Treść / notatka (opcjonalnie)
                </Text>
                <TextInput
                  value={draftContent}
                  onChangeText={setDraftContent}
                  placeholder="Dodatkowy opis, numery kontaktowe, uwagi..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  testID="my-material-content-input"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: colors.text }]}>
                  Załącznik (zdjęcie lub PDF — opcjonalnie)
                </Text>

                <View style={styles.attachButtonsRow}>
                  <TouchableOpacity
                    onPress={handlePickCamera}
                    style={[
                      styles.attachBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="camera-outline" size={18} color={ACCENT_TEAL} />
                    <Text style={[styles.attachBtnText, { color: colors.text }]}>Aparat</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handlePickGallery}
                    style={[
                      styles.attachBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="images-outline" size={18} color={ACCENT_TEAL} />
                    <Text style={[styles.attachBtnText, { color: colors.text }]}>Galeria</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handlePickPdf}
                    style={[
                      styles.attachBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="document-attach-outline" size={18} color={PDF_RED} />
                    <Text style={[styles.attachBtnText, { color: colors.text }]}>PDF</Text>
                  </TouchableOpacity>
                </View>

                {draftAttachment ? (
                  <View
                    style={[
                      styles.draftAttachmentPreview,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    {draftAttachment.type === 'image' ? (
                      <Image
                        source={{ uri: draftAttachment.uri }}
                        style={styles.draftThumbImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.draftPdfIcon,
                          { backgroundColor: isDark ? 'rgba(198, 40, 40, 0.22)' : '#FFEBEE' },
                        ]}
                      >
                        <Ionicons name="document-text" size={24} color={PDF_RED} />
                      </View>
                    )}
                    <View style={styles.draftAttachmentMeta}>
                      <Text style={[styles.draftAttachmentName, { color: colors.text }]} numberOfLines={1}>
                        {draftAttachment.fileName ||
                          (draftAttachment.type === 'pdf' ? 'Dokument PDF' : 'Zdjęcie')}
                      </Text>
                      <Text style={[styles.draftAttachmentType, { color: colors.textSecondary }]}>
                        {draftAttachment.type === 'pdf' ? 'Załącznik PDF' : 'Załącznik graficzny'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setDraftAttachment(null)}
                      hitSlop={8}
                      accessibilityLabel="Usuń załącznik"
                    >
                      <Ionicons name="close-circle" size={22} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            </ScrollView>

            <View style={styles.editorFooter}>
              <TouchableOpacity
                onPress={closeEditorModal}
                disabled={saving}
                style={[
                  styles.editorFooterBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.editorFooterBtnText, { color: colors.text }]}>Anuluj</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveMaterial}
                disabled={saving}
                style={[
                  styles.editorFooterBtn,
                  { backgroundColor: ACCENT_TEAL, borderColor: ACCENT_TEAL },
                ]}
                testID="my-material-save-btn"
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.editorFooterBtnText, { color: '#FFFFFF' }]}>Zapisz</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  primaryActionBtn: {
    flex: 1.2,
    height: 42,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  secondaryActionText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 4,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 14,
    paddingBottom: 28,
    gap: 10,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  emptyBox: {
    alignItems: 'center',
    gap: 10,
  },
  emptyIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    borderWidth: 1,
    padding: 11,
    gap: 12,
  },
  thumbImage: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  thumbBox: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: 1,
  },
  thumbPdfBadge: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  rowCenter: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    lineHeight: 20,
  },
  rowPreview: {
    fontSize: 13,
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  typePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  rowDate: {
    fontSize: 11.5,
  },

  // Modal podglądu
  modalFullScreen: {
    flex: 1,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  detailHeaderBackBtn: {
    padding: 4,
  },
  detailHeaderTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  detailActionsBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  detailActionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  detailActionText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  detailScroll: {
    flex: 1,
  },
  detailScrollContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 14,
  },
  detailMetaDate: {
    fontSize: 12,
  },
  detailTextCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 14,
  },
  detailTextBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  detailMediaCard: {
    borderRadius: 13,
    borderWidth: 1,
    padding: 10,
    gap: 8,
    alignItems: 'center',
  },
  detailZoomableImage: {
    width: '100%',
    height: 320,
    borderRadius: 10,
  },
  zoomHint: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  detailPdfCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  detailPdfIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailPdfName: {
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  openPdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    height: 46,
    borderRadius: 12,
    marginTop: 4,
  },
  openPdfBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  // Potwierdzenie usunięcia wewnątrz modala podglądu
  confirmOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 30,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  confirmMessage: {
    fontSize: 14,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  confirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },

  // Modal dodawania / edycji
  editorOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  editorCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '86%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
  },
  editorTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  editorScroll: {
    maxHeight: 420,
  },
  editorScrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    gap: 14,
  },
  formGroup: {
    gap: 6,
  },
  formLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  textInput: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  textArea: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    minHeight: 96,
  },
  formError: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  attachButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  attachBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  attachBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  draftAttachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 1,
    padding: 8,
    gap: 10,
    marginTop: 4,
  },
  draftThumbImage: {
    width: 46,
    height: 46,
    borderRadius: 8,
  },
  draftPdfIcon: {
    width: 46,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftAttachmentMeta: {
    flex: 1,
    minWidth: 0,
  },
  draftAttachmentName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  draftAttachmentType: {
    fontSize: 11.5,
  },
  editorFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    paddingTop: 10,
  },
  editorFooterBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorFooterBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
