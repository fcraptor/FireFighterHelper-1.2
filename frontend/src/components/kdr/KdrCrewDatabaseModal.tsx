import React, { useEffect, useMemo, useState } from 'react';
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
  formatCrewMemberDisplay,
  getInitialCrewRoles,
  KDR_CREW_ROLES,
  KdrCrewMember,
  KdrCrewRole,
  toggleCrewRoleSelection,
} from '../../utils/kdrCrewHelpers';
import {
  deleteCrewMember,
  upsertCrewMember,
} from '../../services/kdrCrewDatabaseStorage';

interface KdrCrewDatabaseModalProps {
  visible: boolean;
  members: KdrCrewMember[];
  initialRole?: KdrCrewRole | null;
  onMembersChange: (members: KdrCrewMember[]) => void;
  onClose: () => void;
}

const ROLE_BADGE_COLORS: Record<KdrCrewRole, { bg: string; darkBg: string; text: string; darkText: string }> = {
  dowodca: {
    bg: '#FFEBEE',
    darkBg: 'rgba(200, 16, 46, 0.22)',
    text: '#B71C1C',
    darkText: '#FF8A80',
  },
  kierowca: {
    bg: '#E3F2FD',
    darkBg: 'rgba(21, 101, 192, 0.24)',
    text: '#0D47A1',
    darkText: '#90CAF9',
  },
  ratownik: {
    bg: '#E8F5E9',
    darkBg: 'rgba(46, 125, 50, 0.24)',
    text: '#1B5E20',
    darkText: '#A5D6A7',
  },
};

export const KdrCrewDatabaseModal: React.FC<KdrCrewDatabaseModalProps> = ({
  visible,
  members,
  initialRole = null,
  onMembersChange,
  onClose,
}) => {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [rank, setRank] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedRoles, setSelectedRoles] = useState<KdrCrewRole[]>(['ratownik']);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const keyboardHeight = useKeyboardHeight(visible);

  const resetForm = (preselectedRole: KdrCrewRole | null = null) => {
    setEditingId(null);
    setRank('');
    setFullName('');
    setSelectedRoles(getInitialCrewRoles(preselectedRole));
  };

  useEffect(() => {
    if (visible) {
      resetForm(initialRole);
      setSearchQuery('');
      setSaving(false);
    }
  }, [visible, initialRole]);

  const toggleRole = (role: KdrCrewRole) => {
    setSelectedRoles((prev) => toggleCrewRoleSelection(prev, role));
  };

  const handleStartEdit = (member: KdrCrewMember) => {
    setEditingId(member.id);
    setRank(member.rank);
    setFullName(member.fullName);
    setSelectedRoles([...member.roles]);
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Brak danych', 'Wpisz imię i nazwisko osoby.');
      return;
    }
    if (selectedRoles.length === 0) {
      Alert.alert('Brak roli', 'Zaznacz przynajmniej jedną rolę (Dowódca, Kierowca lub Ratownik).');
      return;
    }

    Keyboard.dismiss();
    setSaving(true);
    try {
      const updated = await upsertCrewMember({
        id: editingId ?? undefined,
        rank,
        fullName,
        roles: selectedRoles,
      });
      onMembersChange(updated);
      resetForm(initialRole);
    } catch (error: any) {
      Alert.alert('Baza ratowników', error?.message || 'Nie udało się zapisać osoby.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = (member: KdrCrewMember) => {
    const label = formatCrewMemberDisplay(member);
    Alert.alert(
      'Usunąć z bazy?',
      `Czy na pewno chcesz usunąć „${label}” z bazy ratowników?`,
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: async () => {
            const updated = await deleteCrewMember(member.id);
            onMembersChange(updated);
            if (editingId === member.id) {
              resetForm(initialRole);
            }
          },
        },
      ],
    );
  };

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('pl');
    if (!q) return members;
    return members.filter((m) =>
      formatCrewMemberDisplay(m).toLocaleLowerCase('pl').includes(q),
    );
  }, [members, searchQuery]);

  const handleClose = () => {
    if (saving) return;
    Keyboard.dismiss();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          Platform.OS === 'android' &&
            keyboardHeight > 0 && { paddingBottom: keyboardHeight + 8 },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <Pressable
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Nagłówek */}
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <Ionicons name="people" size={21} color={colors.primary} />
              <Text style={[styles.title, { color: colors.text }]}>
                Baza ratowników ({members.length})
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={8}
              accessibilityLabel="Zamknij bazę ratowników"
              testID="kdr-crew-db-close-btn"
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Formularz dodawania / edycji */}
            <View
              style={[
                styles.formBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.formTitle, { color: colors.text }]}>
                {editingId ? 'Edytuj osobę w bazie' : 'Dodaj nową osobę'}
              </Text>

              <View style={styles.formFieldsRow}>
                <View style={styles.rankCol}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Stopień</Text>
                  <TextInput
                    value={rank}
                    onChangeText={setRank}
                    placeholder="stopień lub dh."
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[
                      styles.input,
                      {
                        color: colors.text,
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                    testID="kdr-crew-db-rank-input"
                  />
                </View>

                <View style={styles.nameCol}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                    Imię i nazwisko
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="np. Jan Kowalski"
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="words"
                    autoCorrect={false}
                    style={[
                      styles.input,
                      {
                        color: colors.text,
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                    testID="kdr-crew-db-name-input"
                  />
                </View>
              </View>

              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>
                Funkcje (można zaznaczyć kilka)
              </Text>
              <View style={styles.rolesRow}>
                {KDR_CREW_ROLES.map((r) => {
                  const checked = selectedRoles.includes(r.key);
                  return (
                    <TouchableOpacity
                      key={r.key}
                      onPress={() => toggleRole(r.key)}
                      activeOpacity={0.75}
                      style={[
                        styles.roleCheckChip,
                        {
                          backgroundColor: checked
                            ? isDark
                              ? 'rgba(200, 16, 46, 0.2)'
                              : '#FDECEF'
                            : colors.background,
                          borderColor: checked ? colors.primary : colors.border,
                        },
                      ]}
                      testID={`kdr-crew-db-role-${r.key}`}
                    >
                      <Ionicons
                        name={checked ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={checked ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.roleCheckText,
                          { color: checked ? colors.text : colors.textSecondary },
                        ]}
                      >
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.formActionsRow}>
                {editingId ? (
                  <TouchableOpacity
                    onPress={() => resetForm(initialRole)}
                    style={[
                      styles.cancelEditBtn,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.cancelEditBtnText, { color: colors.text }]}>Anuluj</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={handleSave}
                  disabled={saving}
                  activeOpacity={0.85}
                  style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                  testID="kdr-crew-db-save-btn"
                >
                  <Ionicons
                    name={editingId ? 'checkmark-circle-outline' : 'person-add-outline'}
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.saveBtnText}>
                    {editingId ? 'Zapisz zmiany' : 'Dodaj do bazy'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Wyszukiwarka przy większej bazie */}
            {members.length > 5 ? (
              <View
                style={[
                  styles.searchWrap,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Szukaj w bazie..."
                  placeholderTextColor={colors.textSecondary}
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {searchQuery ? (
                  <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* Lista osób */}
            {filteredMembers.length === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="people-outline" size={32} color={colors.textSecondary} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  {members.length === 0
                    ? 'Baza ratowników jest pusta. Dodaj osoby powyżej, aby szybko wybierać obsadę w notatce KDR.'
                    : 'Brak osób pasujących do wyszukiwania.'}
                </Text>
              </View>
            ) : (
              <View style={styles.listWrap}>
                {filteredMembers.map((member) => {
                  const isEditingThis = editingId === member.id;
                  return (
                    <View
                      key={member.id}
                      style={[
                        styles.memberRow,
                        {
                          backgroundColor: colors.surface,
                          borderColor: isEditingThis ? colors.primary : colors.border,
                        },
                      ]}
                      testID={`kdr-crew-db-item-${member.id}`}
                    >
                      <View style={styles.memberInfo}>
                        <Text style={[styles.memberName, { color: colors.text }]}>
                          {formatCrewMemberDisplay(member)}
                        </Text>
                        <View style={styles.roleBadgesRow}>
                          {member.roles.map((rKey) => {
                            const roleMeta = KDR_CREW_ROLES.find((x) => x.key === rKey);
                            const palette = ROLE_BADGE_COLORS[rKey];
                            return (
                              <View
                                key={rKey}
                                style={[
                                  styles.roleBadge,
                                  { backgroundColor: isDark ? palette.darkBg : palette.bg },
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.roleBadgeText,
                                    { color: isDark ? palette.darkText : palette.text },
                                  ]}
                                >
                                  {roleMeta?.label ?? rKey}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>

                      <View style={styles.memberActions}>
                        <TouchableOpacity
                          onPress={() => handleStartEdit(member)}
                          hitSlop={6}
                          style={[
                            styles.iconBtn,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                          accessibilityLabel="Edytuj osobę"
                        >
                          <Ionicons name="pencil-outline" size={16} color={colors.text} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleConfirmDelete(member)}
                          hitSlop={6}
                          style={[
                            styles.iconBtn,
                            { backgroundColor: colors.background, borderColor: colors.border },
                          ]}
                          accessibilityLabel="Usuń osobę"
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.error} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <TouchableOpacity
            onPress={handleClose}
            activeOpacity={0.85}
            style={[
              styles.doneBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.doneBtnText, { color: colors.text }]}>Zamknij</Text>
          </TouchableOpacity>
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
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 12,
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
  title: {
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 4,
  },
  formBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  formFieldsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rankCol: {
    flex: 0.9,
    gap: 4,
  },
  nameCol: {
    flex: 1.5,
    gap: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    height: 40,
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 14,
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleCheckChip: {
    flex: 1,
    minWidth: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  roleCheckText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  formActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  cancelEditBtn: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelEditBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    height: 40,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  emptyBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  listWrap: {
    gap: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
  },
  memberInfo: {
    flex: 1,
    gap: 5,
  },
  memberName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  roleBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  memberActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
});
