import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import {
  HydrantWithDistance,
  ReferencePoint,
  formatDistance,
  getHydrantDescription,
} from '../utils/hydrants';

export type HydrantSelectionMode = 'geolocation' | 'map-point';

interface Colors {
  background: string;
  border: string;
  card: string;
  error: string;
  primary: string;
  surface: string;
  text: string;
  textSecondary: string;
  accent?: string;
}

interface HydrantManagementPanelProps {
  colors: Colors;
  selectionMode: HydrantSelectionMode;
  referencePoint: ReferencePoint | null;
  nearestHydrants: HydrantWithDistance[];
  selectedHydrantId: string | null;
  loading: boolean;
  onSelectGeolocation: () => void;
  onSelectMapPoint: () => void;
  onHydrantPress: (hydrant: HydrantWithDistance) => void;
}

export function HydrantManagementPanel({
  colors,
  selectionMode,
  referencePoint,
  nearestHydrants,
  selectedHydrantId,
  loading,
  onSelectGeolocation,
  onSelectMapPoint,
  onHydrantPress,
}: HydrantManagementPanelProps) {
  return (
    <View style={styles.container} testID="hydrant-management-panel">
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Punkt odniesienia</Text>

      <View style={styles.modeButtons}>
        <TouchableOpacity
          testID="hydrant-mode-geolocation"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'geolocation' && {
              backgroundColor: colors.primary,
              borderColor: colors.primary,
            },
          ]}
          onPress={onSelectGeolocation}
        >
          <Ionicons
            name="locate"
            size={20}
            color={selectionMode === 'geolocation' ? '#FFFFFF' : colors.text}
          />
          <Text
            style={[
              styles.modeButtonText,
              { color: selectionMode === 'geolocation' ? '#FFFFFF' : colors.text },
            ]}
          >
            Moja lokalizacja
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="hydrant-mode-map-point"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'map-point' && {
              backgroundColor: colors.primary,
              borderColor: colors.primary,
            },
          ]}
          onPress={onSelectMapPoint}
        >
          <Ionicons
            name="location"
            size={20}
            color={selectionMode === 'map-point' ? '#FFFFFF' : colors.text}
          />
          <Text
            style={[
              styles.modeButtonText,
              { color: selectionMode === 'map-point' ? '#FFFFFF' : colors.text },
            ]}
          >
            Wskaż na mapie
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Najbliższe hydranty</Text>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator
        nestedScrollEnabled
      >
        {nearestHydrants.length === 0 && !loading ? (
          <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
            {referencePoint
              ? 'Brak hydrantów do wyświetlenia.'
              : 'Wybierz punkt odniesienia, aby zobaczyć listę.'}
          </Text>
        ) : null}

        {nearestHydrants.map((hydrant) => {
          const isActive = hydrant.id === selectedHydrantId;
          const description = getHydrantDescription(hydrant);

          return (
            <TouchableOpacity
              key={hydrant.id}
              testID={`hydrant-item-${hydrant.id}`}
              style={[
                styles.listItem,
                {
                  backgroundColor: isActive ? colors.primary : colors.surface,
                  borderColor: isActive ? colors.primary : colors.border,
                },
              ]}
              onPress={() => onHydrantPress(hydrant)}
            >
              <View
                style={[
                  styles.listIcon,
                  { backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : colors.primary },
                ]}
              >
                <Ionicons name="water" size={18} color="#FFFFFF" />
              </View>

              <View style={styles.listText}>
                <Text
                  style={[
                    styles.listTitle,
                    { color: isActive ? '#FFFFFF' : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {hydrant.label}
                </Text>

                {description ? (
                  <Text
                    style={[
                      styles.listSubtitle,
                      { color: isActive ? 'rgba(255,255,255,0.85)' : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {description}
                  </Text>
                ) : (
                  <Text
                    style={[
                      styles.listSubtitle,
                      { color: isActive ? 'rgba(255,255,255,0.85)' : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {hydrant.lat.toFixed(5)}, {hydrant.lng.toFixed(5)}
                  </Text>
                )}
              </View>

              <Text
                style={[
                  styles.listDistance,
                  { color: isActive ? '#FFFFFF' : colors.primary },
                ]}
              >
                {formatDistance(hydrant.distanceMeters)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={[styles.attribution, { color: colors.textSecondary }]}>
        Dane: © OpenStreetMap contributors
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 0,
    marginBottom: 4,
  },
  modeButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  modeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 2,
    gap: 6,
  },
  modeButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 12,
  },
  emptyHint: {
    fontSize: 13,
    paddingVertical: 12,
    textAlign: 'center',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 6,
    gap: 10,
  },
  listIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listText: {
    flex: 1,
  },
  listTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  listSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  listDistance: {
    fontSize: 13,
    fontWeight: '800',
  },
  attribution: {
    fontSize: 10,
    textAlign: 'right',
    marginTop: 8,
    marginBottom: 4,
  },
});