import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useKeyboardHeight } from '../../hooks/useKeyboardScroll';
import {
  createKdrTemplate,
  deleteKdrTemplate,
  INITIAL_GENERAL_TEMPLATE,
  KdrDescriptionTemplate,
  loadKdrTemplates,
  updateKdrTemplate,
} from '../../services/kdrTemplatesStorage';

type ModalViewMode = 'list' | 'preview' | 'editor';

interface KdrTemplatesModalProps {
  visible: boolean;
  onClose: () => void;
  onInsertTemplate: (content: string) => void;
}

export const KdrTemplatesModal: React.FC<KdrTemplatesModalProps> = ({
  visible,
  onClose,
  onInsertTemplate,
}) => {
  const { colors } = useTheme();
  const [templates, setTemplates] = useState<KdrDescriptionTemplate[]>([INITIAL_GENERAL_TEMPLATE]);
  const [mode, setMode] = useState<ModalViewMode>('list');
  const [selectedTemplate, setSelectedTemplate] = useState<KdrDescriptionTemplate | null>(null);
  const keyboardHeight = useKeyboardHeight(visible);

  // Editor state (create / edit)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const refreshTemplates = useCallback(async () => {
    const loaded = await loadKdrTemplates();
    setTemplates(loaded);
  }, []);

  // Preload once on mount so the first open never jumps in height
  useEffect(() => {
    void refreshTemplates();
  }, [refreshTemplates]);

  useEffect(() => {
    if (visible) {
      Keyboard.dismiss();
      setMode('list');
      setSelectedTemplate(null);
      setEditingId(null);
      setFormError('');
      void refreshTemplates();
    }
  }, [visible, refreshTemplates]);

  const openCreateForm = () => {
    setEditingId(null);
    setDraftName('');
    setDraftContent('');
    setFormError('');
    setMode('editor');
  };

  const openEditForm = (template: KdrDescriptionTemplate) => {
    setEditingId(template.id);
    setDraftName(template.name);
    setDraftContent(template.content);
    setFormError('');
    setMode('editor');
  };

  const openPreview = (template: KdrDescriptionTemplate) => {
    setSelectedTemplate(template);
    setMode('preview');
  };

  const handleSaveEditor = async () => {
    const cleanName = draftName.trim();
    const cleanContent = draftContent.trim();
    if (!cleanName) {
      setFormError('Podaj nazwę szablonu.');
      return;
    }
    if (!cleanContent) {
      setFormError('Wpisz treść szablonu.');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const updated = editingId
        ? await updateKdrTemplate(editingId, cleanName, draftContent)
        : await createKdrTemplate(cleanName, draftContent);
      setTemplates(updated);
      Keyboard.dismiss();
      setMode('list');
      setEditingId(null);
    } catch {
      setFormError('Nie udało się zapisać szablonu.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (template: KdrDescriptionTemplate) => {
    Alert.alert(
      'Usuń szablon',
      `Czy na pewno chcesz usunąć szablon „${template.name}”?`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: async () => {
            try {
              const updated = await deleteKdrTemplate(template.id);
              setTemplates(updated);
              if (selectedTemplate?.id === template.id) {
                setSelectedTemplate(null);
                setMode('list');
              }
            } catch {
              Alert.alert('Błąd', 'Nie udało się usunąć szablonu.');
            }
          },
        },
      ],
    );
  };

  const handleInsert = (template: KdrDescriptionTemplate) => {
    Keyboard.dismiss();
    onInsertTemplate(template.content);
    onClose();
  };

  const handleRequestClose = () => {
    Keyboard.dismiss();
    if (mode !== 'list') {
      setMode('list');
      setFormError('');
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={handleRequestClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' &&
            keyboardHeight > 0 && { paddingBottom: keyboardHeight + 8 },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleRequestClose} />
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              {mode !== 'list' ? (
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    setMode('list');
                    setFormError('');
                  }}
                  style={styles.headerIconBtn}
                  hitSlop={8}
                >
                  <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
              ) : (
                <Ionicons name="document-text-outline" size={21} color={colors.primary} />
              )}
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                {mode === 'list'
                  ? 'Szablony opisu (33.1)'
                  : mode === 'preview'
                    ? selectedTemplate?.name || 'Podgląd szablonu'
                    : editingId
                      ? 'Edytuj szablon'
                      : 'Nowy szablon'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                Keyboard.dismiss();
                onClose();
              }}
              style={styles.headerIconBtn}
              hitSlop={8}
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {mode === 'list' ? (
            <>
              {/* Przycisk + Dodaj nowy szablon u góry */}
              <TouchableOpacity
                onPress={openCreateForm}
                activeOpacity={0.82}
                style={[styles.addBtn, { backgroundColor: colors.primary }]}
                testID="kdr-add-template-btn"
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
                <Text style={styles.addBtnText}>Dodaj nowy szablon</Text>
              </TouchableOpacity>

              <ScrollView
                style={styles.listScroll}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
              >
                {templates.length === 0 ? (
                  <View
                    style={[
                      styles.emptyBox,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="document-text-outline" size={30} color={colors.textSecondary} />
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      Brak zapisanych szablonów. Kliknij „Dodaj nowy szablon”, aby utworzyć własny.
                    </Text>
                  </View>
                ) : (
                  templates.map((tpl) => (
                    <View
                      key={tpl.id}
                      style={[
                        styles.templateRow,
                        { backgroundColor: colors.background, borderColor: colors.border },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => openPreview(tpl)}
                        activeOpacity={0.75}
                        style={styles.templateInfoTouch}
                      >
                        <Text style={[styles.templateName, { color: colors.text }]} numberOfLines={1}>
                          {tpl.name}
                        </Text>
                        <Text
                          style={[styles.templateSnippet, { color: colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {tpl.content.replace(/\s+/g, ' ').trim()}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.rowActions}>
                        <TouchableOpacity
                          onPress={() => openEditForm(tpl)}
                          style={[
                            styles.actionIconBtn,
                            { borderColor: colors.border, backgroundColor: colors.card },
                          ]}
                          hitSlop={4}
                          accessibilityLabel={`Edytuj szablon ${tpl.name}`}
                        >
                          <Ionicons name="pencil" size={17} color={colors.text} />
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => confirmDelete(tpl)}
                          style={[
                            styles.actionIconBtn,
                            { borderColor: colors.border, backgroundColor: colors.card },
                          ]}
                          hitSlop={4}
                          accessibilityLabel={`Usuń szablon ${tpl.name}`}
                        >
                          <Ionicons name="trash-outline" size={17} color={colors.error} />
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => handleInsert(tpl)}
                          style={[styles.insertArrowBtn, { backgroundColor: colors.primary }]}
                          hitSlop={4}
                          accessibilityLabel={`Wprowadź szablon ${tpl.name} do 33.1`}
                          testID={`kdr-insert-template-${tpl.id}`}
                        >
                          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>
            </>
          ) : mode === 'preview' && selectedTemplate ? (
            <>
              <ScrollView
                style={[
                  styles.previewScroll,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
                contentContainerStyle={styles.previewContent}
              >
                <Text style={[styles.previewText, { color: colors.text }]}>
                  {selectedTemplate.content}
                </Text>
              </ScrollView>

              <View style={styles.footerActions}>
                <TouchableOpacity
                  onPress={() => openEditForm(selectedTemplate)}
                  style={[
                    styles.footerBtn,
                    styles.footerBtnSecondary,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <Ionicons name="pencil" size={17} color={colors.text} />
                  <Text style={[styles.footerBtnSecondaryText, { color: colors.text }]}>Edytuj</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleInsert(selectedTemplate)}
                  style={[styles.footerBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.footerBtnPrimaryText}>Wprowadź do 33.1</Text>
                  <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <ScrollView
              style={styles.editorScroll}
              contentContainerStyle={styles.editorContent}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Nazwa szablonu
                </Text>
                <TextInput
                  value={draftName}
                  onChangeText={(v) => {
                    setDraftName(v);
                    if (formError) setFormError('');
                  }}
                  placeholder="np. Pożar sadzy, Wypadek drogowy..."
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.nameInput,
                    { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                />
              </View>

              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  Treść szablonu
                </Text>
                <TextInput
                  value={draftContent}
                  onChangeText={(v) => {
                    setDraftContent(v);
                    if (formError) setFormError('');
                  }}
                  placeholder="Wpisz treść szablonu..."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={[
                    styles.contentInput,
                    { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
                  ]}
                />
              </View>

              {formError ? (
                <Text style={[styles.errorText, { color: colors.error }]}>{formError}</Text>
              ) : null}

              <View style={styles.footerActions}>
                <TouchableOpacity
                  onPress={() => {
                    Keyboard.dismiss();
                    setMode('list');
                    setFormError('');
                  }}
                  disabled={saving}
                  style={[
                    styles.footerBtn,
                    styles.footerBtnSecondary,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <Text style={[styles.footerBtnSecondaryText, { color: colors.text }]}>Anuluj</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveEditor}
                  disabled={saving}
                  style={[styles.footerBtn, { backgroundColor: colors.primary }]}
                  testID="kdr-save-template-btn"
                >
                  <Text style={styles.footerBtnPrimaryText}>Zapisz</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '84%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    padding: 4,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17.5,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    marginBottom: 12,
    paddingHorizontal: 14,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  listScroll: {
    maxHeight: 380,
  },
  listContent: {
    gap: 8,
    paddingBottom: 4,
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
    gap: 8,
  },
  templateInfoTouch: {
    flex: 1,
    gap: 3,
  },
  templateName: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  templateSnippet: {
    fontSize: 12,
    lineHeight: 16,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insertArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewScroll: {
    maxHeight: 340,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 12,
  },
  previewContent: {
    padding: 12,
  },
  previewText: {
    fontSize: 14,
    lineHeight: 20,
  },
  editorScroll: {
    flexGrow: 0,
  },
  editorContent: {
    paddingBottom: 4,
  },
  fieldWrap: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 5,
  },
  nameInput: {
    borderWidth: 1,
    borderRadius: 9,
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 14.5,
  },
  contentInput: {
    borderWidth: 1,
    borderRadius: 9,
    minHeight: 160,
    maxHeight: 240,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 14,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '700',
    marginBottom: 8,
  },
  footerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  footerBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
  },
  footerBtnSecondary: {
    borderWidth: 1,
  },
  footerBtnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  footerBtnSecondaryText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
