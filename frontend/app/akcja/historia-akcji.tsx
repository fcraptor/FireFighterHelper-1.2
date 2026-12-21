import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/contexts/ThemeContext';
import { loadStoredIncidents, deleteStoredIncident, StoredIncident } from '../../src/services/kdrSyncService';

type SortKey = 'time' | 'type' | 'city';
type SortDirection = 'asc' | 'desc';

const TYPE_SORT_ORDER: Record<string, number> = {
  'POŻAR': 1,
  MZ: 2,
  AF: 3,
};

const extractCityFromAddress = (address?: string): string => {
  const trimmed = (address || '').trim();
  if (!trimmed) return '';

  // Kod pocztowy + miejscowość (np. "ul. Polna 5 00-123 Warszawa")
  const postalMatch = trimmed.match(/\b\d{2}-\d{3}\s+(.+)$/);
  if (postalMatch?.[1]) {
    return postalMatch[1].trim();
  }

  // Adres z przecinkiem (np. "ul. Polna 5, Kraków")
  if (trimmed.includes(',')) {
    const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      return parts[parts.length - 1];
    }
  }

  return trimmed;
};

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'time', label: 'Czas' },
  { key: 'type', label: 'Rodzaj' },
  { key: 'city', label: 'Miejscowość' },
];

export default function HistoriaAkcjiScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [incidents, setIncidents] = useState<StoredIncident[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>('time');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  useFocusEffect(useCallback(() => {
    loadStoredIncidents().then(setIncidents);
  }, []));

  const handleSortPress = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir(key === 'time' ? 'desc' : 'asc');
    }
  };

  const sortedIncidents = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...incidents].sort((a, b) => {
      const timeA = a.createdAt || a.updatedAt || 0;
      const timeB = b.createdAt || b.updatedAt || 0;

      if (sortBy === 'time') {
        return (timeA - timeB) * dir;
      }

      if (sortBy === 'type') {
        const orderA = TYPE_SORT_ORDER[a.note.incidentType] ?? 99;
        const orderB = TYPE_SORT_ORDER[b.note.incidentType] ?? 99;
        if (orderA !== orderB) {
          return (orderA - orderB) * dir;
        }
        return timeB - timeA;
      }

      // sortBy === 'city'
      const cityA = extractCityFromAddress(a.note.adres);
      const cityB = extractCityFromAddress(b.note.adres);
      if (!cityA && !cityB) return timeB - timeA;
      if (!cityA) return 1;
      if (!cityB) return -1;
      const cmp = cityA.localeCompare(cityB, 'pl', { sensitivity: 'base' });
      if (cmp !== 0) return cmp * dir;
      return timeB - timeA;
    });
  }, [incidents, sortBy, sortDir]);

  const openIncident = (incidentId: string) => {
    router.push({ pathname: '/akcja/notatka-kdr' as any, params: { incidentId } });
  };

  const confirmDelete = (incident: StoredIncident) => {
    Alert.alert(
      'Usuń akcję',
      'Czy na pewno chcesz usunąć tę notatkę z tego telefonu i historii SK?',
      [
        { text: 'Anuluj', style: 'cancel' },
        {
          text: 'Usuń',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteStoredIncident(incident);
              setIncidents((current) => current.filter((item) => item.incidentId !== incident.incidentId));
            } catch (error: any) {
              Alert.alert('Błąd', error.message || 'Nie udało się usunąć akcji.');
            }
          },
        },
      ],
    );
  };

  const formatDate = (timestamp: number) => new Date(timestamp).toLocaleString('pl-PL', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  const statusLabel = (status: StoredIncident['syncStatus']) => {
    if (status === 'synced') return 'Zsynchronizowano z SK';
    if (status === 'offline') return 'Tryb offline';
    if (status === 'unconfigured') return 'Brak konfiguracji SK';
    return 'Oczekuje na wysłanie';
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['left', 'right', 'bottom']}>
      <TouchableOpacity onPress={() => openIncident('')} style={[styles.newButton, { backgroundColor: colors.primary }]}>
        <Ionicons name="add-circle" size={24} color="#fff" />
        <Text style={styles.newButtonText}>Nowa akcja</Text>
      </TouchableOpacity>

      <View style={styles.sortBar}>
        <Text style={[styles.sortLabel, { color: colors.textSecondary }]}>Sortuj:</Text>
        <View style={styles.sortButtons}>
          {SORT_OPTIONS.map((option) => {
            const active = sortBy === option.key;
            return (
              <TouchableOpacity
                key={option.key}
                onPress={() => handleSortPress(option.key)}
                style={[
                  styles.sortBtn,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.sortBtnText, { color: active ? '#fff' : colors.text }]}>
                  {option.label}
                </Text>
                {active ? (
                  <Ionicons
                    name={sortDir === 'asc' ? 'arrow-up' : 'arrow-down'}
                    size={13}
                    color="#fff"
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <FlatList
        data={sortedIncidents}
        keyExtractor={(item) => item.incidentId}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<View style={styles.empty}><Ionicons name="archive-outline" size={48} color={colors.textSecondary} /><Text style={[styles.emptyText, { color: colors.textSecondary }]}>Brak zapisanych akcji</Text></View>}
        renderItem={({ item }) => {
          const statusColor = item.syncStatus === 'synced' ? '#2E7D32' : '#F57C00';
          const displayTimestamp = item.createdAt || item.updatedAt;
          return (
            <TouchableOpacity onPress={() => openIncident(item.incidentId)} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <View style={[styles.typeBadge, { backgroundColor: item.note.incidentType === 'POŻAR' ? '#C8102E' : item.note.incidentType === 'MZ' ? '#1565C0' : '#616161' }]}><Text style={styles.typeText}>{item.note.incidentType}</Text></View>
                <View style={styles.cardHeaderRight}>
                  <Text style={[styles.date, { color: colors.textSecondary }]}>{formatDate(displayTimestamp)}</Text>
                  <TouchableOpacity
                    onPress={() => confirmDelete(item)}
                    style={styles.deleteButton}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={20} color="#C8102E" />
                  </TouchableOpacity>
                </View>
              </View>
              <Text style={[styles.address, { color: colors.text }]} numberOfLines={2}>{item.note.adres || 'Adres nieustalony'}</Text>
              <View style={styles.statusRow}><View style={[styles.statusDot, { backgroundColor: statusColor }]} /><Text style={[styles.statusText, { color: statusColor }]}>{statusLabel(item.syncStatus)}</Text></View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:{flex:1},
  newButton:{marginHorizontal:16,marginTop:10,marginBottom:10,height:50,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
  newButtonText:{color:'#fff',fontSize:16,fontWeight:'800'},
  sortBar:{flexDirection:'row',alignItems:'center',paddingHorizontal:16,marginBottom:10,gap:8},
  sortLabel:{fontSize:12,fontWeight:'700'},
  sortButtons:{flex:1,flexDirection:'row',gap:6},
  sortBtn:{flex:1,height:34,borderRadius:9,borderWidth:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:6},
  sortBtnText:{fontSize:12,fontWeight:'700'},
  listContent:{paddingHorizontal:16,paddingBottom:24},
  card:{borderWidth:1,borderRadius:14,padding:14,marginBottom:10},
  cardHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  cardHeaderRight:{flexDirection:'row',alignItems:'center',gap:8},
  typeBadge:{borderRadius:7,paddingHorizontal:9,paddingVertical:5},
  typeText:{color:'#fff',fontSize:12,fontWeight:'800'},
  date:{fontSize:12},
  address:{fontSize:16,fontWeight:'700',marginTop:10,marginBottom:8},
  statusRow:{flexDirection:'row',alignItems:'center',gap:7},
  statusDot:{width:8,height:8,borderRadius:4},
  statusText:{fontSize:12,fontWeight:'700'},
  empty:{alignItems:'center',paddingTop:80},
  emptyText:{marginTop:12,fontSize:15},
  deleteButton:{width:32,height:32,alignItems:'center',justifyContent:'center'},
});
