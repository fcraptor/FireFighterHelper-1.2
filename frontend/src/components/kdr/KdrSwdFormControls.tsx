import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { SWD_WYPADKI_ROWS, SwdAccidentRowKey } from '../../data/kdrSwdData';
import { KdrAccidents, KdrVictimEntry } from '../../types/kdr';

interface CollapsibleSectionProps {
  title: string;
  selectedCount?: number;
  selectedPreview?: string[];
  defaultExpanded?: boolean;
  children: React.ReactNode;
}

export const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  selectedCount = 0,
  selectedPreview,
  defaultExpanded = false,
  children,
}) => {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <View
      style={[
        styles.collapsibleBox,
        { backgroundColor: colors.card, borderColor: selectedCount > 0 ? colors.primary : colors.border },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.collapsibleHeader}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={styles.collapsibleTitleWrap}>
          <Text style={[styles.collapsibleTitle, { color: colors.text }]}>{title}</Text>
          {selectedCount > 0 ? (
            <View style={[styles.countBadge, { backgroundColor: colors.primary }]}>
              <Text style={styles.countBadgeText}>{selectedCount}</Text>
            </View>
          ) : null}
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textSecondary}
        />
      </TouchableOpacity>

      {!expanded && selectedPreview && selectedPreview.length > 0 ? (
        <View style={styles.previewChipsWrap}>
          {selectedPreview.map((item) => (
            <View
              key={item}
              style={[
                styles.previewChip,
                { backgroundColor: colors.background, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.previewChipText, { color: colors.text }]} numberOfLines={2}>
                {item}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {expanded ? (
        <View style={[styles.collapsibleBody, { borderTopColor: colors.border }]}>{children}</View>
      ) : null}
    </View>
  );
};

interface NumberedChecklistProps {
  items: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
}

export const NumberedChecklist: React.FC<NumberedChecklistProps> = ({
  items,
  selected,
  onToggle,
  searchable = false,
  searchPlaceholder = 'Szukaj na liście (np. numer lub nazwa)...',
}) => {
  const { colors } = useTheme();
  const [filterText, setFilterText] = useState('');

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.toLowerCase().includes(q));
  }, [items, filterText]);

  return (
    <View style={styles.checklistWrap}>
      {searchable ? (
        <View
          style={[
            styles.filterBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={16} color={colors.textSecondary} />
          <TextInput
            value={filterText}
            onChangeText={setFilterText}
            placeholder={searchPlaceholder}
            placeholderTextColor={colors.textSecondary}
            style={[styles.filterInput, { color: colors.text }]}
            autoCorrect={false}
          />
          {filterText.length > 0 ? (
            <TouchableOpacity onPress={() => setFilterText('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {filteredItems.length === 0 ? (
        <Text style={[styles.emptyFilterText, { color: colors.textSecondary }]}>
          Brak pasujących pozycji
        </Text>
      ) : (
        filteredItems.map((item) => {
          const active = selected.includes(item);
          return (
            <TouchableOpacity
              key={item}
              activeOpacity={0.75}
              onPress={() => onToggle(item)}
              style={[
                styles.checkRow,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primary : colors.background,
                },
              ]}
            >
              <Ionicons
                name={active ? 'checkbox' : 'square-outline'}
                size={19}
                color={active ? '#FFFFFF' : colors.textSecondary}
                style={styles.checkIcon}
              />
              <Text style={[styles.checkRowText, { color: active ? '#FFFFFF' : colors.text }]}>
                {item}
              </Text>
            </TouchableOpacity>
          );
        })
      )}
    </View>
  );
};

interface UnitCounterRowsProps {
  names: readonly string[];
  vehicles: Record<string, string>;
  persons: Record<string, string>;
  vehiclesLabel?: string;
  onChange: (name: string, type: 'vehicles' | 'persons', delta: number) => void;
}

export const UnitCounterRows: React.FC<UnitCounterRowsProps> = ({
  names,
  vehicles,
  persons,
  vehiclesLabel = 'Pojazdy',
  onChange,
}) => {
  const { colors } = useTheme();

  return (
    <View>
      {names.map((name, idx) => (
        <View
          key={name}
          style={[
            styles.unitRow,
            idx < names.length - 1 && {
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderBottomColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.unitLabel, { color: colors.text }]}>{name}</Text>

          <View style={styles.unitGroupsWrap}>
            <View style={styles.unitGroup}>
              <Text style={[styles.unitGroupLabel, { color: colors.textSecondary }]}>
                {vehiclesLabel}
              </Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  onPress={() => onChange(name, 'vehicles', -1)}
                  style={[
                    styles.stepperButton,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <Ionicons name="remove" size={16} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.stepperValue, { color: colors.text }]}>
                  {vehicles[name] || '0'}
                </Text>
                <TouchableOpacity
                  onPress={() => onChange(name, 'vehicles', 1)}
                  style={[
                    styles.stepperButton,
                    { borderColor: colors.primary, backgroundColor: colors.primary },
                  ]}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.unitGroup}>
              <Text style={[styles.unitGroupLabel, { color: colors.textSecondary }]}>Osoby</Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  onPress={() => onChange(name, 'persons', -1)}
                  style={[
                    styles.stepperButton,
                    { borderColor: colors.border, backgroundColor: colors.background },
                  ]}
                >
                  <Ionicons name="remove" size={16} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.stepperValue, { color: colors.text }]}>
                  {persons[name] || '0'}
                </Text>
                <TouchableOpacity
                  onPress={() => onChange(name, 'persons', 1)}
                  style={[
                    styles.stepperButton,
                    { borderColor: colors.primary, backgroundColor: colors.primary },
                  ]}
                >
                  <Ionicons name="add" size={16} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

interface AccidentsTableProps {
  accidents: KdrAccidents;
  onChange: (rowKey: SwdAccidentRowKey, column: 'smiertelne' | 'ranni', delta: number) => void;
}

export const AccidentsTable: React.FC<AccidentsTableProps> = ({ accidents, onChange }) => {
  const { colors } = useTheme();

  return (
    <View>
      <View style={[styles.accidentsHeaderRow, { borderBottomColor: colors.border }]}>
        <Text style={[styles.accidentsColLabel, { color: colors.textSecondary, flex: 1 }]}>
          Kategoria
        </Text>
        <Text style={[styles.accidentsColHeader, { color: colors.error }]}>Śmiertelne</Text>
        <Text style={[styles.accidentsColHeader, { color: colors.text }]}>Ranni</Text>
      </View>

      {SWD_WYPADKI_ROWS.map((rowItem, idx) => {
        const entry = accidents[rowItem.key] || { smiertelne: '', ranni: '' };
        const isSubRow = rowItem.key === 'strazacy' || rowItem.key === 'dzieci';
        return (
          <View
            key={rowItem.key}
            style={[
              styles.accidentRow,
              idx < SWD_WYPADKI_ROWS.length - 1 && {
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.accidentRowLabel,
                isSubRow && styles.accidentSubRowLabel,
                { color: isSubRow ? colors.textSecondary : colors.text },
              ]}
            >
              {rowItem.label}
            </Text>

            <View style={styles.accidentStepperCol}>
              <TouchableOpacity
                onPress={() => onChange(rowItem.key, 'smiertelne', -1)}
                style={[
                  styles.smallStepperBtn,
                  { borderColor: colors.border, backgroundColor: colors.background },
                ]}
              >
                <Ionicons name="remove" size={14} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.smallStepperVal, { color: colors.text }]}>
                {entry.smiertelne || '0'}
              </Text>
              <TouchableOpacity
                onPress={() => onChange(rowItem.key, 'smiertelne', 1)}
                style={[
                  styles.smallStepperBtn,
                  { borderColor: colors.error, backgroundColor: colors.error },
                ]}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.accidentStepperCol}>
              <TouchableOpacity
                onPress={() => onChange(rowItem.key, 'ranni', -1)}
                style={[
                  styles.smallStepperBtn,
                  { borderColor: colors.border, backgroundColor: colors.background },
                ]}
              >
                <Ionicons name="remove" size={14} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.smallStepperVal, { color: colors.text }]}>
                {entry.ranni || '0'}
              </Text>
              <TouchableOpacity
                onPress={() => onChange(rowItem.key, 'ranni', 1)}
                style={[
                  styles.smallStepperBtn,
                  { borderColor: colors.primary, backgroundColor: colors.primary },
                ]}
              >
                <Ionicons name="add" size={14} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
};

interface VictimsListEditorProps {
  victims: KdrVictimEntry[];
  onAdd: () => void;
  onUpdate: (index: number, patch: Partial<KdrVictimEntry>) => void;
  onRemove: (index: number) => void;
}

export const VictimsListEditor: React.FC<VictimsListEditorProps> = ({
  victims,
  onAdd,
  onUpdate,
  onRemove,
}) => {
  const { colors } = useTheme();

  return (
    <View style={styles.victimsWrap}>
      <Text style={[styles.victimsHint, { color: colors.textSecondary }]}>
        Bez danych osobowych — zapisz wyłącznie wiek oraz płeć (P1, P2…).
      </Text>

      {victims.map((victim, index) => (
        <View
          key={`${victim.id}-${index}`}
          style={[
            styles.victimRow,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}
        >
          <View style={[styles.victimBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.victimBadgeText}>{victim.id || `P${index + 1}`}</Text>
          </View>

          <View style={styles.victimAgeWrap}>
            <Text style={[styles.victimMiniLabel, { color: colors.textSecondary }]}>Wiek</Text>
            <TextInput
              value={victim.wiek}
              onChangeText={(value) => onUpdate(index, { wiek: value.replace(/[^0-9]/g, '') })}
              placeholder="lat"
              placeholderTextColor={colors.textSecondary}
              keyboardType="numeric"
              maxLength={3}
              style={[
                styles.victimAgeInput,
                { color: colors.text, backgroundColor: colors.card, borderColor: colors.border },
              ]}
            />
          </View>

          <View style={styles.victimGenderWrap}>
            <Text style={[styles.victimMiniLabel, { color: colors.textSecondary }]}>Płeć</Text>
            <View style={styles.genderBtns}>
              {(['K', 'M'] as const).map((g) => {
                const active = victim.plec === g;
                return (
                  <TouchableOpacity
                    key={g}
                    onPress={() => onUpdate(index, { plec: active ? '' : g })}
                    style={[
                      styles.genderBtn,
                      {
                        backgroundColor: active ? colors.primary : colors.card,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.genderBtnText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <TouchableOpacity
            onPress={() => onRemove(index)}
            hitSlop={8}
            style={styles.victimDeleteBtn}
            accessibilityLabel={`Usuń ${victim.id || `P${index + 1}`}`}
          >
            <Ionicons name="trash-outline" size={19} color={colors.error} />
          </TouchableOpacity>
        </View>
      ))}

      <TouchableOpacity
        onPress={onAdd}
        activeOpacity={0.8}
        style={[
          styles.addVictimBtn,
          { borderColor: colors.primary, backgroundColor: colors.background },
        ]}
        testID="kdr-add-victim-btn"
      >
        <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
        <Text style={[styles.addVictimBtnText, { color: colors.primary }]}>
          Dodaj poszkodowanego (P{victims.length + 1})
        </Text>
      </TouchableOpacity>
    </View>
  );
};

interface WaterSourcesEditorProps {
  sources: readonly string[];
  selected: string[];
  amounts: Record<string, string>;
  onToggleSource: (source: string) => void;
  onChangeAmount: (source: string, value: string) => void;
}

export const WaterSourcesEditor: React.FC<WaterSourcesEditorProps> = ({
  sources,
  selected,
  amounts,
  onToggleSource,
  onChangeAmount,
}) => {
  const { colors } = useTheme();

  return (
    <View style={styles.waterSourcesWrap}>
      {sources.map((src) => {
        const active = selected.includes(src);
        return (
          <View
            key={src}
            style={[
              styles.waterSourceRow,
              {
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: colors.background,
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => onToggleSource(src)}
              style={styles.waterSourceToggle}
            >
              <Ionicons
                name={active ? 'checkbox' : 'square-outline'}
                size={20}
                color={active ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.waterSourceLabel,
                  { color: colors.text, fontWeight: active ? '700' : '600' },
                ]}
              >
                {src}
              </Text>
            </TouchableOpacity>

            {active ? (
              <View style={styles.waterSourceQtyWrap}>
                <TextInput
                  value={amounts[src] ?? ''}
                  onChangeText={(value) => onChangeAmount(src, value)}
                  placeholder="0,000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  style={[
                    styles.waterSourceQtyInput,
                    { color: colors.text, backgroundColor: colors.card, borderColor: colors.primary },
                  ]}
                />
                <Text style={[styles.waterSourceUnit, { color: colors.textSecondary }]}>m³</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  collapsibleBox: {
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  collapsibleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
  },
  collapsibleTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  collapsibleTitle: {
    fontSize: 15,
    fontWeight: '800',
    flexShrink: 1,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  previewChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  previewChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  previewChipText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  collapsibleBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 10,
  },
  checklistWrap: {
    gap: 6,
  },
  filterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 4,
  },
  filterInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 2,
  },
  emptyFilterText: {
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 10,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 8,
  },
  checkIcon: {
    flexShrink: 0,
  },
  checkRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 46,
    paddingVertical: 7,
  },
  unitLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    paddingRight: 4,
  },
  unitGroupsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  unitGroup: {
    alignItems: 'center',
  },
  unitGroupLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 3,
    textAlign: 'center',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  stepperButton: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 14.5,
    fontWeight: '800',
  },
  accidentsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    marginBottom: 4,
    borderBottomWidth: 1,
  },
  accidentsColLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  accidentsColHeader: {
    width: 96,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '800',
  },
  accidentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    gap: 4,
  },
  accidentRowLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  accidentSubRowLabel: {
    paddingLeft: 10,
    fontWeight: '600',
    fontSize: 12.5,
  },
  accidentStepperCol: {
    width: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  smallStepperBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallStepperVal: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '800',
  },
  victimsWrap: {
    gap: 8,
  },
  victimsHint: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  victimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  victimBadge: {
    minWidth: 36,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  victimBadgeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  victimAgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  victimMiniLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  victimAgeInput: {
    width: 56,
    height: 34,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  victimGenderWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  genderBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  genderBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genderBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
  victimDeleteBtn: {
    padding: 4,
  },
  addVictimBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    minHeight: 42,
    paddingHorizontal: 12,
  },
  addVictimBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  waterSourcesWrap: {
    gap: 7,
  },
  waterSourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  waterSourceToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  waterSourceLabel: {
    fontSize: 13.5,
    flex: 1,
  },
  waterSourceQtyWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  waterSourceQtyInput: {
    width: 68,
    height: 34,
    borderWidth: 1,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    paddingHorizontal: 6,
  },
  waterSourceUnit: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
