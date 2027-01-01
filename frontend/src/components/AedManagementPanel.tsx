import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ReferencePoint, formatDistance } from '../utils/hydrants';
import { AedWithDistance, getAedShortSummary } from '../utils/mapOverlays';
import { HydrantSelectionMode } from './HydrantManagementPanel';

const AED_GREEN = '#2E7D32';

interface Colors {
  background: string;
  border: string;
  card: string;
  error: string;
  primary: string;
  surface: string;
  text: string;
  textSecondary: string;
}

interface AedManagementPanelProps {
  colors: Colors;
  selectionMode: HydrantSelectionMode;
  referencePoint: ReferencePoint | null;
  nearestAeds: AedWithDistance[];
  selectedAedId: string | null;
  loading: boolean;
  onSelectGeolocation: () => void;
  onSelectMapPoint: () => void;
  onAedPress: (aed: AedWithDistance) => void;
}

export function AedManagementPanel({
  colors,
  selectionMode,
  referencePoint,
  nearestAeds,
  selectedAedId,
  loading,
  onSelectGeolocation,
  onSelectMapPoint,
  onAedPress,
}: AedManagementPanelProps) {
  return (
    <View style={styles.container} testID="aed-management-panel">
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Punkt odniesienia</Text>

      <View style={styles.modeButtons}>
        <TouchableOpacity
          testID="aed-mode-geolocation"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'geolocation' && {
              backgroundColor: AED_GREEN,
              borderColor: AED_GREEN,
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
          testID="aed-mode-map-point"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'map-point' && {
              backgroundColor: AED_GREEN,
              borderColor: AED_GREEN,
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

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Najbliższe AED</Text>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator
        nestedScrollEnabled
      >
        {nearestAeds.length === 0 && !loading ? (
          <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
            {referencePoint
              ? 'Brak punktów AED do wyświetlenia.'
              : 'Wybierz punkt odniesienia, aby zobaczyć listę.'}
          </Text>
        ) : null}

        {nearestAeds.map((aed) => {
          const isActive = aed.id === selectedAedId;
          const summary = getAedShortSummary(aed);

          return (
            <TouchableOpacity
              key={aed.id}
              testID={`aed-item-${aed.id}`}
              style={[
                styles.listItem,
                {
                  backgroundColor: isActive ? AED_GREEN : colors.surface,
                  borderColor: isActive ? AED_GREEN : colors.border,
                },
              ]}
              onPress={() => onAedPress(aed)}
            >
              <View
                style={[
                  styles.listIcon,
                  { backgroundColor: isActive ? 'rgba(255,255,255,0.22)' : AED_GREEN },
                ]}
              >
                <Ionicons name="heart" size={17} color="#FFFFFF" />
              </View>

              <View style={styles.listText}>
                <Text
                  style={[
                    styles.listTitle,
                    { color: isActive ? '#FFFFFF' : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {aed.label}
                </Text>

                <Text
                  style={[
                    styles.listSubtitle,
                    { color: isActive ? 'rgba(255,255,255,0.88)' : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {summary || `${aed.lat.toFixed(5)}, ${aed.lng.toFixed(5)}`}
                </Text>
              </View>

              <Text
                style={[
                  styles.listDistance,
                  { color: isActive ? '#FFFFFF' : AED_GREEN },
                ]}
              >
                {formatDistance(aed.distanceMeters)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={[styles.attribution, { color: colors.textSecondary }]}>
        Dane: © OpenStreetMap / OpenAEDMap contributors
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
