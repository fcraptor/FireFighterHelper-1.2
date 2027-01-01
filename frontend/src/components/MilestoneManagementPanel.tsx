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
import {
  RoadMilestoneWithDistance,
  getMilestoneDescription,
} from '../utils/mapOverlays';
import { HydrantSelectionMode } from './HydrantManagementPanel';

const MILESTONE_ACCENT = '#334155';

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

interface MilestoneManagementPanelProps {
  colors: Colors;
  selectionMode: HydrantSelectionMode;
  referencePoint: ReferencePoint | null;
  nearestMilestones: RoadMilestoneWithDistance[];
  selectedMilestoneId: string | null;
  loading: boolean;
  onSelectGeolocation: () => void;
  onSelectMapPoint: () => void;
  onMilestonePress: (milestone: RoadMilestoneWithDistance) => void;
}

export function MilestoneManagementPanel({
  colors,
  selectionMode,
  referencePoint,
  nearestMilestones,
  selectedMilestoneId,
  loading,
  onSelectGeolocation,
  onSelectMapPoint,
  onMilestonePress,
}: MilestoneManagementPanelProps) {
  return (
    <View style={styles.container} testID="milestone-management-panel">
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Punkt odniesienia</Text>

      <View style={styles.modeButtons}>
        <TouchableOpacity
          testID="milestone-mode-geolocation"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'geolocation' && {
              backgroundColor: MILESTONE_ACCENT,
              borderColor: MILESTONE_ACCENT,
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
          testID="milestone-mode-map-point"
          style={[
            styles.modeButton,
            { borderColor: colors.border },
            selectionMode === 'map-point' && {
              backgroundColor: MILESTONE_ACCENT,
              borderColor: MILESTONE_ACCENT,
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

      <Text style={[styles.sectionTitle, { color: colors.text }]}>Najbliższy pikietaż</Text>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator
        nestedScrollEnabled
      >
        {nearestMilestones.length === 0 && !loading ? (
          <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
            {referencePoint
              ? 'Brak słupków pikietażowych do wyświetlenia.'
              : 'Wybierz punkt odniesienia, aby zobaczyć listę.'}
          </Text>
        ) : null}

        {nearestMilestones.map((milestone) => {
          const isActive = milestone.id === selectedMilestoneId;
          const desc = getMilestoneDescription(milestone);

          return (
            <TouchableOpacity
              key={milestone.id}
              testID={`milestone-item-${milestone.id}`}
              style={[
                styles.listItem,
                {
                  backgroundColor: isActive ? MILESTONE_ACCENT : colors.surface,
                  borderColor: isActive ? MILESTONE_ACCENT : colors.border,
                },
              ]}
              onPress={() => onMilestonePress(milestone)}
            >
              <View
                style={[
                  styles.postIcon,
                  {
                    backgroundColor: '#FFFFFF',
                    borderColor: isActive ? '#FFFFFF' : '#64748B',
                  },
                ]}
              >
                <View style={styles.postTopStripe} />
                <Text style={styles.postIconText} numberOfLines={1}>
                  km
                </Text>
              </View>

              <View style={styles.listText}>
                <Text
                  style={[
                    styles.listTitle,
                    { color: isActive ? '#FFFFFF' : colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {milestone.label}
                </Text>

                <Text
                  style={[
                    styles.listSubtitle,
                    { color: isActive ? 'rgba(255,255,255,0.85)' : colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {desc || `${milestone.lat.toFixed(5)}, ${milestone.lng.toFixed(5)}`}
                </Text>
              </View>

              <Text
                style={[
                  styles.listDistance,
                  { color: isActive ? '#FFFFFF' : colors.primary },
                ]}
              >
                {formatDistance(milestone.distanceMeters)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Text style={[styles.attribution, { color: colors.textSecondary }]}>
        Dane: © OpenStreetMap contributors (highway=milestone)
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
  postIcon: {
    width: 30,
    height: 30,
    borderRadius: 7,
    borderWidth: 1.5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 3,
  },
  postTopStripe: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 7,
    backgroundColor: '#C8102E',
  },
  postIconText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0F172A',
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
