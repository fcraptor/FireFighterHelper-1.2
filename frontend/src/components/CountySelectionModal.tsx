import React, { useState, useMemo } from 'react';
import { Modal, View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PowiatEntry, getAllPowiats } from '../utils/hydrants';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelect: (powiat: PowiatEntry) => void;
  colors: any;
}

const normalizeSearch = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

export const CountySelectionModal = ({ visible, onClose, onSelect, colors }: Props) => {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const powiats = useMemo(() => getAllPowiats(), []);

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    if (!q) return powiats;
    return powiats.filter((p) => {
      if (p.teryt.includes(q)) return true;
      if (normalizeSearch(p.displayName).includes(q)) return true;
      if (p.normalizedName && normalizeSearch(p.normalizedName).includes(q)) return true;
      if (Array.isArray(p.aliases) && p.aliases.some((alias) => normalizeSearch(alias).includes(q))) {
        return true;
      }
      return false;
    });
  }, [search, powiats]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.container,
            { backgroundColor: colors.card, paddingBottom: Math.max(20, insets.bottom + 12) },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Wybierz powiat ręcznie</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={20} color={colors.textSecondary} />
            <TextInput
              style={[styles.input, { color: colors.text }]}
              placeholder="Szukaj powiatu (np. lodz, bialystok) lub TERYT..."
              placeholderTextColor={colors.textSecondary}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <FlatList
            data={filtered}
            keyExtractor={(item) => item.teryt}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.item, { borderBottomColor: colors.border }]}
                onPress={() => onSelect(item)}
              >
                <Text style={[styles.itemText, { color: colors.text }]}>{item.displayName}</Text>
                <Text style={[styles.teryt, { color: colors.textSecondary }]}>TERYT: {item.teryt}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  container: { height: '80%', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 18, fontWeight: '700' },
  searchBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, marginBottom: 15 },
  input: { flex: 1, height: 44, marginLeft: 8 },
  item: { paddingVertical: 15, borderBottomWidth: 1 },
  itemText: { fontSize: 16, fontWeight: '500' },
  teryt: { fontSize: 12, marginTop: 2 },
});
