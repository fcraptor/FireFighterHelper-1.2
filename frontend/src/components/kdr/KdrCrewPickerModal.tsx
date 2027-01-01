import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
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
import {
  CrewFieldValues,
  filterCrewMembersByRole,
  formatCrewMemberDisplay,
  getMemberConflictRoleInCrew,
  KdrCrewMember,
  KdrCrewRole,
  parseExistingCrewEntriesSet,
} from '../../utils/kdrCrewHelpers';

interface KdrCrewPickerModalProps {
  visible: boolean;
  role: KdrCrewRole | null;
  members: KdrCrewMember[];
  crew: CrewFieldValues;
  onClose: () => void;
  onSelectSingle: (displayName: string) => void;
  onAddMultiple: (displayNames: string[]) => void;
  onOpenDatabase: (role: KdrCrewRole) => void;
}

const CONFLICT_ROLE_LABELS: Record<KdrCrewRole, string> = {
  dowodca: 'już: Dowódca',
  kierowca: 'już: Kierowca',
  ratownik: 'już: Ratownik',
};

const ROLE_TITLES: Record<KdrCrewRole, { title: string; emptyLabel: string }> = {
  dowodca: {
    title: 'Wybierz dowódcę',
    emptyLabel: 'Brak zapisanych dowódców w bazie ratowników.',
  },
  kierowca: {
    title: 'Wybierz kierowcę',
    emptyLabel: 'Brak zapisanych kierowców w bazie ratowników.',
  },
  ratownik: {
    title: 'Dodaj ratowników',
    emptyLabel: 'Brak zapisanych ratowników w bazie ratowników.',
  },
};

export const KdrCrewPickerModal: React.FC<KdrCrewPickerModalProps> = ({
  visible,
  role,
  members,
  crew,
  onClose,
  onSelectSingle,
  onAddMultiple,
  onOpenDatabase,
}) => {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (visible) {
      setSelectedIds([]);
      setSearchQuery('');
    }
  }, [visible, role]);

  const roleMembers = useMemo(
    () => (role ? filterCrewMembersByRole(members, role) : []),
    [members, role],
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('pl');
    if (!q) return roleMembers;
    return roleMembers.filter((m) =>
      formatCrewMemberDisplay(m).toLocaleLowerCase('pl').includes(q),
    );
  }, [roleMembers, searchQuery]);

  const currentFieldValue =
    role === 'dowodca'
      ? crew.dowodca
      : role === 'kierowca'
        ? crew.kierowca
        : crew.ratownicy;

  const existingEntriesSet = useMemo(
    () => parseExistingCrewEntriesSet(currentFieldValue),
    [currentFieldValue],
  );

  const isMultiSelect = role === 'ratownik';

  const toggleMultiItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleConfirmMulti = () => {
    if (selectedIds.length === 0 || !role) {
      onClose();
      return;
    }
    const labels = roleMembers
      .filter(
        (m) =>
          selectedIds.includes(m.id) &&
          getMemberConflictRoleInCrew(m, role, crew) === null,
      )
      .map((m) => formatCrewMemberDisplay(m));
    if (labels.length > 0) {
      onAddMultiple(labels);
    }
    onClose();
  };

  const roleMeta = role ? ROLE_TITLES[role] : null;
  const normalizedSingleCurrent = currentFieldValue.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pl');

  return (
    <Modal
      visible={visible && role !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Nagłówek */}
          <View style={styles.headerRow}>
            <View style={styles.titleRow}>
              <Ionicons name="person-add-outline" size={20} color={colors.primary} />
              <Text style={[styles.title, { color: colors.text }]}>
                {roleMeta?.title || 'Wybierz z bazy'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={8} accessibilityLabel="Zamknij">
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {roleMembers.length > 5 ? (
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
                placeholder="Szukaj osoby..."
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

          {roleMembers.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="people-outline" size={34} color={colors.textSecondary} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {roleMeta?.emptyLabel}
              </Text>
              {role ? (
                <TouchableOpacity
                  onPress={() => onOpenDatabase(role)}
                  activeOpacity={0.85}
                  style={[styles.openDbBtn, { backgroundColor: colors.primary }]}
                  testID="kdr-crew-picker-open-db-btn"
                >
                  <Ionicons name="add-circle-outline" size={17} color="#FFFFFF" />
                  <Text style={styles.openDbBtnText}>Dodaj w Bazie ratowników</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : filteredMembers.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Brak osób pasujących do wyszukiwania.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={styles.listScroll}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredMembers.map((member) => {
                const display = formatCrewMemberDisplay(member);
                const normalizedDisplay = display.toLocaleLowerCase('pl');
                const conflictRole = role ? getMemberConflictRoleInCrew(member, role, crew) : null;
                const isBlockedByOtherField = conflictRole !== null;

                if (isMultiSelect) {
                  const alreadyInField = existingEntriesSet.has(normalizedDisplay);
                  const isDisabled = isBlockedByOtherField || alreadyInField;
                  const checked = !isDisabled && selectedIds.includes(member.id);
                  return (
                    <TouchableOpacity
                      key={member.id}
                      onPress={() => {
                        if (!isDisabled) toggleMultiItem(member.id);
                      }}
                      disabled={isDisabled}
                      activeOpacity={0.75}
                      style={[
                        styles.optionRow,
                        {
                          backgroundColor: checked
                            ? isDark
                              ? 'rgba(200, 16, 46, 0.2)'
                              : '#FDECEF'
                            : colors.surface,
                          borderColor: checked ? colors.primary : colors.border,
                          opacity: isDisabled ? 0.55 : 1,
                        },
                      ]}
                      testID={`kdr-crew-picker-option-${member.id}`}
                    >
                      <Ionicons
                        name={
                          isBlockedByOtherField
                            ? 'ban-outline'
                            : alreadyInField
                              ? 'checkmark-circle'
                              : checked
                                ? 'checkbox'
                                : 'square-outline'
                        }
                        size={21}
                        color={
                          isBlockedByOtherField
                            ? colors.textSecondary
                            : alreadyInField
                              ? colors.success
                              : checked
                                ? colors.primary
                                : colors.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.optionName,
                          { color: isDisabled ? colors.textSecondary : colors.text },
                        ]}
                      >
                        {display}
                      </Text>
                      {isBlockedByOtherField && conflictRole ? (
                        <Text style={[styles.conflictTag, { color: colors.textSecondary }]}>
                          {CONFLICT_ROLE_LABELS[conflictRole]}
                        </Text>
                      ) : alreadyInField ? (
                        <Text style={[styles.alreadyTag, { color: colors.success }]}>
                          w notatce
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                }

                const isCurrent = normalizedSingleCurrent === normalizedDisplay;
                return (
                  <TouchableOpacity
                    key={member.id}
                    onPress={() => {
                      if (isBlockedByOtherField) return;
                      onSelectSingle(display);
                      onClose();
                    }}
                    disabled={isBlockedByOtherField}
                    activeOpacity={0.75}
                    style={[
                      styles.optionRow,
                      {
                        backgroundColor: isCurrent
                          ? isDark
                            ? 'rgba(46, 125, 50, 0.2)'
                            : '#EDF7ED'
                          : colors.surface,
                        borderColor: isCurrent ? colors.success : colors.border,
                        opacity: isBlockedByOtherField ? 0.55 : 1,
                      },
                    ]}
                    testID={`kdr-crew-picker-option-${member.id}`}
                  >
                    <Ionicons
                      name={
                        isBlockedByOtherField
                          ? 'ban-outline'
                          : isCurrent
                            ? 'checkmark-circle'
                            : 'person-outline'
                      }
                      size={20}
                      color={
                        isBlockedByOtherField
                          ? colors.textSecondary
                          : isCurrent
                            ? colors.success
                            : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.optionName,
                        { color: isBlockedByOtherField ? colors.textSecondary : colors.text },
                      ]}
                    >
                      {display}
                    </Text>
                    {isBlockedByOtherField && conflictRole ? (
                      <Text style={[styles.conflictTag, { color: colors.textSecondary }]}>
                        {CONFLICT_ROLE_LABELS[conflictRole]}
                      </Text>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Przyciski dolne */}
          {isMultiSelect && roleMembers.length > 0 ? (
            <View style={styles.footerRow}>
              <TouchableOpacity
                onPress={onClose}
                style={[
                  styles.cancelBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.cancelBtnText, { color: colors.text }]}>Anuluj</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirmMulti}
                disabled={selectedIds.length === 0}
                activeOpacity={0.85}
                style={[
                  styles.confirmBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: selectedIds.length === 0 ? 0.5 : 1,
                  },
                ]}
                testID="kdr-crew-picker-confirm-btn"
              >
                <Text style={styles.confirmBtnText}>
                  Dodaj{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeOnlyBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cancelBtnText, { color: colors.text }]}>Anuluj</Text>
            </TouchableOpacity>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '80%',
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
    gap: 10,
  },
  emptyText: {
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  openDbBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 10,
    marginTop: 2,
  },
  openDbBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  listScroll: {
    flexGrow: 0,
  },
  listContent: {
    gap: 8,
    paddingBottom: 2,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  optionName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '600',
  },
  alreadyTag: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  conflictTag: {
    fontSize: 11.5,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  cancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.3,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  closeOnlyBtn: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
