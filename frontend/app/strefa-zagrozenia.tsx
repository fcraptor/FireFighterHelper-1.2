import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { useTheme } from '../src/contexts/ThemeContext';
import { useActionKeepAwake } from '../src/services/keepAwakeSettings';
import {
  BBox,
  Hydrant,
  HydrantWithDistance,
  MIN_ZOOM_FOR_HYDRANTS,
  OverpassError,
  ReferencePoint,
  fetchHydrantsForBounds,
  formatDistance,
  getHydrantDescription,
  getHydrantLabel,
  getNearestHydrants,
  resolveCountyFromLocation,
  ensurePowiatDataExists,
  isPowiatDataStale,
  loadHydrantsFromPowiatGeoJSON,
  findPowiatEntry,
  PowiatEntry,
} from '../src/utils/hydrants';
import { HydrantManagementPanel, HydrantSelectionMode } from '../src/components/HydrantManagementPanel';
import { AedManagementPanel } from '../src/components/AedManagementPanel';
import { MilestoneManagementPanel } from '../src/components/MilestoneManagementPanel';
import { CountySelectionModal } from '../src/components/CountySelectionModal';
import {
  AedPoint,
  AedWithDistance,
  CachedOverlayRegion,
  MIN_ZOOM_FOR_AED,
  MIN_ZOOM_FOR_MILESTONES,
  MapOverlayKind,
  RoadMilestone,
  RoadMilestoneWithDistance,
  VoivodeshipEntry,
  addCachedOverlayRegion,
  fetchAedForBounds,
  fetchMilestonesForBounds,
  getAedDetailLines,
  getAedLabel,
  getMilestoneBadgeText,
  getMilestoneDescription,
  getMilestoneLabel,
  getNearestAeds,
  getNearestMilestones,
  isBboxCoveredByCachedRegions,
} from '../src/utils/mapOverlays';
import {
  loadVoivodeshipOverlay,
  resolveVoivodeshipFromLocation,
} from '../src/services/mapOverlaysStorage';
import { LEAFLET_CSS, LEAFLET_JS } from '../src/data/leafletBundle';
import { devError } from '../src/utils/devLog';
import { fetchWithTimeout } from '../src/utils/networkTimeout';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const WIND_CACHE_DURATION_MS = 10 * 60 * 1000;
const HYDRANTS_DEBOUNCE_MS = 900;
const HYDRANTS_MAX_RESULTS = 500;
const HYDRANTS_CACHE_KEY = 'ffh_hydrants_cache';
const AED_CACHE_KEY = 'ffh_aed_cache';
const MILESTONES_CACHE_KEY = 'ffh_milestones_cache';
const AED_MAX_RESULTS = 400;
const MILESTONES_MAX_RESULTS = 300;
const MILESTONES_MAX_CACHED = 1000;

interface CachedHydrant extends Hydrant {
  cachedAt: number;
}

interface HydrantsCache {
  hydrants: CachedHydrant[];
  lastUpdated: number;
}

interface CachedAed extends AedPoint {
  cachedAt: number;
}

interface AedCache {
  aeds: CachedAed[];
  regions?: CachedOverlayRegion[];
  lastUpdated: number;
}

interface CachedMilestone extends RoadMilestone {
  cachedAt: number;
}

interface MilestonesCache {
  milestones: CachedMilestone[];
  regions?: CachedOverlayRegion[];
  lastUpdated: number;
}

interface RangeItem {
  id: number;
  radius: string;
  color: string;
  visible: boolean;
}

interface SelectedPoint {
  lat: number;
  lng: number;
}

interface WindState {
  directionDegrees: number | null;
  directionLabel: string;
  error: string;
  loading: boolean;
  speedKmh: number | null;
}

type SelectionMode = 'geolocation' | 'map-point';
type MapView = 'osm' | 'satellite';
type ActiveMapMode = 'hydrants' | 'aed' | 'mileage' | 'hazardZone';

interface MapModeOption {
  id: ActiveMapMode;
  label: string;
  headerTitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  bgColor: string;
  textColor: string;
  borderColor: string;
}

const MAP_MODE_OPTIONS: MapModeOption[] = [
  {
    id: 'hydrants',
    label: 'Hydranty',
    headerTitle: 'Hydranty',
    icon: 'water',
    bgColor: '#C8102E',
    textColor: '#FFFFFF',
    borderColor: '#C8102E',
  },
  {
    id: 'aed',
    label: 'AED',
    headerTitle: 'AED',
    icon: 'heart',
    bgColor: '#2E7D32',
    textColor: '#FFFFFF',
    borderColor: '#2E7D32',
  },
  {
    id: 'mileage',
    label: 'Pikietaż',
    headerTitle: 'Pikietaż dróg',
    icon: 'trail-sign-outline',
    bgColor: '#FFFFFF',
    textColor: '#0F172A',
    borderColor: '#CBD5E1',
  },
  {
    id: 'hazardZone',
    label: 'Strefa',
    headerTitle: 'Tworzenie strefy zagrożenia',
    icon: 'warning',
    bgColor: '#FFD600',
    textColor: '#1A1A1A',
    borderColor: '#EAB308',
  },
];

const escapePopupHtml = (raw: string): string =>
  raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/\r?\n/g, '<br/>');

const formatPolishNoun = (count: number, one: string, few: string, many: string): string => {
  if (count === 1) return one;
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return few;
  }
  return many;
};

interface MapToastState {
  message: string;
  icon: keyof typeof Ionicons.glyphMap;
  accentColor: string;
}

const MAP_BASE_URL = 'https://firefighter-helper.local';
const MAP_REFERRER_POLICY = 'strict-origin-when-cross-origin';

const getWindDirectionCardinal = (degrees: number): string => {
  const normalized = ((degrees % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'N';
  if (normalized < 67.5) return 'NE';
  if (normalized < 112.5) return 'E';
  if (normalized < 157.5) return 'SE';
  if (normalized < 202.5) return 'S';
  if (normalized < 247.5) return 'SW';
  if (normalized < 292.5) return 'W';
  return 'NW';
};

const buildWindCacheKey = (lat: number, lng: number): string => `${lat.toFixed(3)}:${lng.toFixed(3)}`;
const parseRadius = (raw: string): number => parseFloat(raw.trim().replace(',', '.'));

export default function StrefaZagrozenia() {
  useActionKeepAwake('action-hazard-zone');
  const { colors } = useTheme();
  const router = useRouter();
  const { mode: requestedModeParam, radius: requestedRadiusParam, t: requestedTriggerParam } =
    useLocalSearchParams<{ mode?: string; radius?: string; t?: string }>();
  const requestedMapMode = Array.isArray(requestedModeParam) ? requestedModeParam[0] : requestedModeParam;
  const requestedRadius = Array.isArray(requestedRadiusParam) ? requestedRadiusParam[0] : requestedRadiusParam;
  const requestedTrigger = Array.isArray(requestedTriggerParam) ? requestedTriggerParam[0] : requestedTriggerParam;
  const initialMapMode: ActiveMapMode = requestedMapMode === 'hazardZone' ? 'hazardZone' : 'hydrants';
  const initialRadius =
    typeof requestedRadius === 'string' && /^\d+(?:[.,]\d+)?$/.test(requestedRadius.trim())
      ? requestedRadius.trim()
      : '';
  const webViewRef = useRef<WebView>(null);

  // ========================== HAZARD ZONE STATE ==========================
  const [mode, setMode] = useState<SelectionMode>('geolocation');
  const [selectedPoint, setSelectedPoint] = useState<SelectedPoint | null>(null);
  const [mapView, setMapView] = useState<MapView>('osm');
  const [ranges, setRanges] = useState<RangeItem[]>([
    { id: 1, radius: initialRadius, color: '#ff0000', visible: true },
    { id: 2, radius: '', color: '#ffd600', visible: false },
    { id: 3, radius: '', color: '#0066ff', visible: false },
  ]);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [mapError, setMapError] = useState('');
  const [webViewKey, setWebViewKey] = useState(0);
  const mapReadyRef = useRef(false);
  const pendingWebViewScriptsRef = useRef<string[]>([]);
  
  const [windState, setWindState] = useState<WindState>({
    directionDegrees: null,
    directionLabel: '—',
    error: '',
    loading: false,
    speedKmh: null,
  });
  const windCacheRef = useRef<Map<string, { timestamp: number; value: Omit<WindState, 'loading' | 'error'> }>>(new Map());
  const windDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ========================== HYDRANT / AED / MILEAGE STATE ==========================
  const [activeMapMode, setActiveMapMode] = useState<ActiveMapMode>(initialMapMode);
  const [mapModeMenuVisible, setMapModeMenuVisible] = useState(false);
  const [hydrantSelectionMode, setHydrantSelectionMode] = useState<HydrantSelectionMode>('geolocation');
  const [referencePoint, setReferencePoint] = useState<ReferencePoint | null>(null);
  const [hydrants, setHydrants] = useState<Hydrant[]>([]);
  const [selectedHydrantId, setSelectedHydrantId] = useState<string | null>(null);
  const [hydrantsLoading, setHydrantsLoading] = useState(false);
  const [hydrantsError, setHydrantsError] = useState('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [countyModalVisible, setCountyModalVisible] = useState<boolean>(false);

  const [aeds, setAeds] = useState<AedPoint[]>([]);
  const [selectedAedId, setSelectedAedId] = useState<string | null>(null);
  const [aedsLoading, setAedsLoading] = useState(false);
  const [aedsError, setAedsError] = useState('');

  const [milestones, setMilestones] = useState<RoadMilestone[]>([]);
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [milestonesError, setMilestonesError] = useState('');
  const [mapToast, setMapToast] = useState<MapToastState | null>(null);
  const mapToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showMapToast = useCallback(
    (message: string, icon: keyof typeof Ionicons.glyphMap, accentColor: string) => {
      if (mapToastTimerRef.current) clearTimeout(mapToastTimerRef.current);
      setMapToast({ message, icon, accentColor });
      mapToastTimerRef.current = setTimeout(() => {
        setMapToast(null);
        mapToastTimerRef.current = null;
      }, 2000);
    },
    [],
  );

  const clearMapToast = useCallback(() => {
    if (mapToastTimerRef.current) {
      clearTimeout(mapToastTimerRef.current);
      mapToastTimerRef.current = null;
    }
    setMapToast(null);
  }, []);

  const currentBoundsRef = useRef<BBox | null>(null);
  const currentZoomRef = useRef<number>(6);
  const hydrantsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aedsDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const milestonesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrantsRequestIdRef = useRef(0);
  const aedsRequestIdRef = useRef(0);
  const milestonesRequestIdRef = useRef(0);
  const hydrantAutoStartRef = useRef(false);

  const activeMapModeRef = useRef<ActiveMapMode>(initialMapMode);
  const hydrantSelectionModeRef = useRef<HydrantSelectionMode>('geolocation');
  const referencePointRef = useRef<ReferencePoint | null>(null);
  const hydrantsRef = useRef<Hydrant[]>([]);
  const aedsRef = useRef<AedPoint[]>([]);
  const milestonesRef = useRef<RoadMilestone[]>([]);
  const aedRegionsRef = useRef<CachedOverlayRegion[]>([]);
  const milestoneRegionsRef = useRef<CachedOverlayRegion[]>([]);
  const loadedAedVoivodeshipsRef = useRef<Set<string>>(new Set());
  const loadedMilestoneVoivodeshipsRef = useRef<Set<string>>(new Set());
  const aedVoivodeshipLoadingRef = useRef<boolean>(false);
  const milestoneVoivodeshipLoadingRef = useRef<boolean>(false);
  const resolvedVoivodeshipRef = useRef<VoivodeshipEntry | null>(null);
  const resolvedVoivodeshipCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => { activeMapModeRef.current = activeMapMode; }, [activeMapMode]);
  useEffect(() => { hydrantSelectionModeRef.current = hydrantSelectionMode; }, [hydrantSelectionMode]);
  useEffect(() => { referencePointRef.current = referencePoint; }, [referencePoint]);
  useEffect(() => { hydrantsRef.current = hydrants; }, [hydrants]);
  useEffect(() => { aedsRef.current = aeds; }, [aeds]);
  useEffect(() => { milestonesRef.current = milestones; }, [milestones]);

  const flushPendingWebViewScripts = useCallback(() => {
    if (!webViewRef.current || pendingWebViewScriptsRef.current.length === 0) return;
    const scripts = pendingWebViewScriptsRef.current.splice(0);
    webViewRef.current.injectJavaScript(`${scripts.join('\n')} true;`);
  }, []);

  const injectWebViewScript = useCallback((script: string) => {
    if (mapReadyRef.current && webViewRef.current) {
      webViewRef.current.injectJavaScript(`${script} true;`);
      return;
    }
    pendingWebViewScriptsRef.current.push(script);
  }, []);

  const markMapReady = useCallback((ready: boolean) => {
    mapReadyRef.current = ready;
    if (ready) {
      setMapError('');
      flushPendingWebViewScripts();
    }
  }, [flushPendingWebViewScripts]);

  // ========================== MEMOIZED DATA ==========================
  const hydrantsById = useMemo(() => {
    const map: Record<string, { hydrant: Hydrant; label: string }> = {};
    hydrants.forEach((h, idx) => {
      map[h.id] = { hydrant: h, label: getHydrantLabel(h, idx) };
    });
    return map;
  }, [hydrants]);

  const nearestHydrants: HydrantWithDistance[] = useMemo(() => {
    if (!referencePoint) return [];
    return getNearestHydrants(hydrants, referencePoint, 5);
  }, [hydrants, referencePoint]);

  const aedsById = useMemo(() => {
    const map: Record<string, { aed: AedPoint; label: string }> = {};
    aeds.forEach((item, idx) => {
      map[item.id] = { aed: item, label: getAedLabel(item, idx) };
    });
    return map;
  }, [aeds]);

  const nearestAeds: AedWithDistance[] = useMemo(() => {
    if (!referencePoint) return [];
    return getNearestAeds(aeds, referencePoint, 5);
  }, [aeds, referencePoint]);

  const milestonesById = useMemo(() => {
    const map: Record<string, { milestone: RoadMilestone; label: string }> = {};
    milestones.forEach((item, idx) => {
      map[item.id] = { milestone: item, label: getMilestoneLabel(item, idx) };
    });
    return map;
  }, [milestones]);

  const nearestMilestones: RoadMilestoneWithDistance[] = useMemo(() => {
    if (!referencePoint) return [];
    return getNearestMilestones(milestones, referencePoint, 5);
  }, [milestones, referencePoint]);

  // ========================== HYDRANT DATA LOGIC ==========================
  const saveHydrantsToCache = useCallback(async (newHydrants: Hydrant[]) => {
    try {
      const existingRaw = await AsyncStorage.getItem(HYDRANTS_CACHE_KEY);
      const existingMap: Map<string, CachedHydrant> = new Map();

      if (existingRaw) {
        const existing: HydrantsCache = JSON.parse(existingRaw);
        if (Array.isArray(existing?.hydrants)) {
          existing.hydrants.forEach(h => existingMap.set(h.id, h));
        }
      }

      const now = Date.now();
      newHydrants.forEach(h => {
        existingMap.set(h.id, { ...h, cachedAt: now });
      });

      const merged = Array.from(existingMap.values())
        .sort((a, b) => b.cachedAt - a.cachedAt)
        .slice(0, 1500);
      const cacheData: HydrantsCache = {
        hydrants: merged,
        lastUpdated: now,
      };

      await AsyncStorage.setItem(HYDRANTS_CACHE_KEY, JSON.stringify(cacheData));
    } catch (e) {
      devError('[Hydranty] Błąd zapisu cache:', e);
    }
  }, []);

  const fetchHydrantsForCurrentBounds = useCallback(async (options?: { force?: boolean }) => {
    const bbox = currentBoundsRef.current;
    const zoom = currentZoomRef.current;
    if (!bbox) return;

    if (!options?.force && zoom < MIN_ZOOM_FOR_HYDRANTS) {
      setHydrantsLoading(false);
      setHydrantsError(`Przybliż mapę, aby pobrać nowe hydranty (zoom ${zoom} < ${MIN_ZOOM_FOR_HYDRANTS}).`);
      return;
    }

    const requestId = ++hydrantsRequestIdRef.current;
    setHydrantsLoading(true);
    setHydrantsError('');

    try {
      const fetched = await fetchHydrantsForBounds(bbox);
      if (requestId !== hydrantsRequestIdRef.current) return;

      const limited = fetched.slice(0, HYDRANTS_MAX_RESULTS);
      const existingMap = new Map(hydrantsRef.current.map(h => [h.id, h]));
      limited.forEach(h => existingMap.set(h.id, h));
      const merged = Array.from(existingMap.values());

      hydrantsRef.current = merged;
      setHydrants(merged);
      void saveHydrantsToCache(limited);

      const payload = merged.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng }));
      injectWebViewScript(`renderHydrants(${JSON.stringify(payload)});`);

      if (activeMapModeRef.current === 'hydrants') {
        const msg =
          merged.length > 0
            ? `Znaleziono ${merged.length} ${formatPolishNoun(merged.length, 'hydrant', 'hydranty', 'hydrantów')} w obszarze`
            : 'Brak hydrantów w tym obszarze';
        showMapToast(msg, 'water', '#C8102E');
      }
    } catch (error) {
      if (requestId === hydrantsRequestIdRef.current) {
        const overpassError = error instanceof OverpassError ? error : null;
        let message = 'Nie udało się pobrać hydrantów z OpenStreetMap.';
        if (overpassError) {
          if (overpassError.code === 'timeout') message = 'Serwer OpenStreetMap jest przeciążony.';
          else if (overpassError.code === 'network') message = 'Brak połączenia z internetem.';
          else if (overpassError.code === 'parse') message = 'Nieoczekiwana odpowiedź serwera OSM.';
        }
        setHydrantsError(message);
      }
    } finally {
      if (requestId === hydrantsRequestIdRef.current) {
        setHydrantsLoading(false);
      }
    }
  }, [injectWebViewScript, saveHydrantsToCache, showMapToast]);

  // ========================== AED & MILESTONE DATA LOGIC ==========================
  const renderVisibleAedsOnMap = useCallback(
    (sourceItems?: AedPoint[]) => {
      if (activeMapModeRef.current !== 'aed') return;
      const all = sourceItems ?? aedsRef.current;
      const payload = all.map((a) => ({ id: a.id, lat: a.lat, lng: a.lng }));
      injectWebViewScript(`renderAeds(${JSON.stringify(payload)});`);
    },
    [injectWebViewScript],
  );

  const renderVisibleMilestonesOnMap = useCallback(
    (sourceItems?: RoadMilestone[]) => {
      if (activeMapModeRef.current !== 'mileage') return;
      const all = sourceItems ?? milestonesRef.current;
      const payload = all.map((m) => ({
        id: m.id,
        lat: m.lat,
        lng: m.lng,
        badge: getMilestoneBadgeText(m),
      }));
      injectWebViewScript(`renderMilestones(${JSON.stringify(payload)});`);
    },
    [injectWebViewScript],
  );

  const mergeAedItems = useCallback(
    (incoming: AedPoint[]) => {
      const existingMap = new Map(aedsRef.current.map((a) => [a.id, a]));
      incoming.forEach((a) => existingMap.set(a.id, a));
      const merged = Array.from(existingMap.values());
      aedsRef.current = merged;
      setAeds(merged);
      return merged;
    },
    [],
  );

  const mergeMilestoneItems = useCallback(
    (incoming: RoadMilestone[]) => {
      const existingMap = new Map(milestonesRef.current.map((m) => [m.id, m]));
      incoming.forEach((m) => existingMap.set(m.id, m));
      const merged = Array.from(existingMap.values());
      milestonesRef.current = merged;
      setMilestones(merged);
      return merged;
    },
    [],
  );

  const resolveVoivodeshipCached = useCallback(async (lat: number, lng: number) => {
    const prevCoords = resolvedVoivodeshipCoordsRef.current;
    if (
      resolvedVoivodeshipRef.current &&
      prevCoords &&
      Math.abs(prevCoords.lat - lat) < 0.08 &&
      Math.abs(prevCoords.lng - lng) < 0.08
    ) {
      return resolvedVoivodeshipRef.current;
    }

    const found = await resolveVoivodeshipFromLocation(lat, lng);
    if (found) {
      resolvedVoivodeshipRef.current = found;
      resolvedVoivodeshipCoordsRef.current = { lat, lng };
    }
    return found;
  }, []);

  const ensureVoivodeshipOverlayForPoint = useCallback(
    async (kind: MapOverlayKind, lat: number, lng: number): Promise<boolean> => {
      const isAed = kind === 'aed';
      const loadedSet = isAed ? loadedAedVoivodeshipsRef.current : loadedMilestoneVoivodeshipsRef.current;

      if (isAed) {
        aedVoivodeshipLoadingRef.current = true;
        if (aedsDebounceRef.current) clearTimeout(aedsDebounceRef.current);
        aedsRequestIdRef.current += 1;
        setAedsLoading(true);
        setAedsError('');
      } else {
        milestoneVoivodeshipLoadingRef.current = true;
        if (milestonesDebounceRef.current) clearTimeout(milestonesDebounceRef.current);
        milestonesRequestIdRef.current += 1;
        setMilestonesLoading(true);
        setMilestonesError('');
      }

      try {
        const voivodeship = await resolveVoivodeshipCached(lat, lng);
        if (!voivodeship) {
          return false;
        }

        if (loadedSet.has(voivodeship.slug)) {
          if (isAed) renderVisibleAedsOnMap();
          else renderVisibleMilestonesOnMap();
          return true;
        }

        const result = await loadVoivodeshipOverlay(kind, voivodeship);
        if (!result) {
          return false;
        }

        loadedSet.add(voivodeship.slug);

        if (isAed) {
          if (aedsDebounceRef.current) clearTimeout(aedsDebounceRef.current);
          aedsRequestIdRef.current += 1;
          const merged = mergeAedItems(result.items as AedPoint[]);
          renderVisibleAedsOnMap(merged);
          if (activeMapModeRef.current === 'aed') {
            const count = result.items.length;
            const msg =
              count > 0
                ? `Załadowano ${count} ${formatPolishNoun(count, 'punkt AED', 'punkty AED', 'punktów AED')} (${voivodeship.displayName})`
                : `Brak punktów AED (${voivodeship.displayName})`;
            showMapToast(msg, 'heart', '#2E7D32');
          }
        } else {
          if (milestonesDebounceRef.current) clearTimeout(milestonesDebounceRef.current);
          milestonesRequestIdRef.current += 1;
          const merged = mergeMilestoneItems(result.items as RoadMilestone[]);
          renderVisibleMilestonesOnMap(merged);
          if (activeMapModeRef.current === 'mileage') {
            const count = result.items.length;
            const msg =
              count > 0
                ? `Załadowano ${count} ${formatPolishNoun(count, 'słupek pikietażowy', 'słupki pikietażowe', 'słupków pikietażowych')} (${voivodeship.displayName})`
                : `Brak słupków pikietażowych (${voivodeship.displayName})`;
            showMapToast(msg, 'trail-sign-outline', '#334155');
          }
        }

        // Jeśli lokalny plik województwa ma > 14 dni, odśwież cicho w tle
        if (result.isStale) {
          void loadVoivodeshipOverlay(kind, voivodeship, { forceDownload: true }).then((fresh) => {
            if (!fresh) return;
            if (isAed) {
              const merged = mergeAedItems(fresh.items as AedPoint[]);
              renderVisibleAedsOnMap(merged);
            } else {
              const merged = mergeMilestoneItems(fresh.items as RoadMilestone[]);
              renderVisibleMilestonesOnMap(merged);
            }
          });
        }

        return true;
      } finally {
        if (isAed) {
          aedVoivodeshipLoadingRef.current = false;
          setAedsLoading(false);
        } else {
          milestoneVoivodeshipLoadingRef.current = false;
          setMilestonesLoading(false);
        }
      }
    },
    [
      mergeAedItems,
      mergeMilestoneItems,
      renderVisibleAedsOnMap,
      renderVisibleMilestonesOnMap,
      resolveVoivodeshipCached,
      showMapToast,
    ],
  );

  const saveAedsToCache = useCallback(
    async (newAeds: AedPoint[], fetchedBbox?: BBox) => {
      try {
        const existingRaw = await AsyncStorage.getItem(AED_CACHE_KEY);
        const existingMap: Map<string, CachedAed> = new Map();
        let regions: CachedOverlayRegion[] = aedRegionsRef.current;

        if (existingRaw) {
          const existing: AedCache = JSON.parse(existingRaw);
          if (Array.isArray(existing?.aeds)) {
            existing.aeds.forEach((a) => existingMap.set(a.id, a));
          }
          if (regions.length === 0 && Array.isArray(existing?.regions)) {
            regions = existing.regions;
          }
        }

        const now = Date.now();
        newAeds.forEach((a) => {
          existingMap.set(a.id, { ...a, cachedAt: now });
        });

        if (fetchedBbox) {
          regions = addCachedOverlayRegion(regions, fetchedBbox, now);
          aedRegionsRef.current = regions;
        }

        const merged = Array.from(existingMap.values())
          .sort((a, b) => b.cachedAt - a.cachedAt)
          .slice(0, 800);
        await AsyncStorage.setItem(
          AED_CACHE_KEY,
          JSON.stringify({ aeds: merged, regions, lastUpdated: now } satisfies AedCache),
        );
      } catch (e) {
        devError('[AED] Błąd zapisu cache:', e);
      }
    },
    [],
  );

  const saveMilestonesToCache = useCallback(
    async (newMilestones: RoadMilestone[], fetchedBbox?: BBox) => {
      try {
        const existingRaw = await AsyncStorage.getItem(MILESTONES_CACHE_KEY);
        const existingMap: Map<string, CachedMilestone> = new Map();
        let regions: CachedOverlayRegion[] = milestoneRegionsRef.current;

        if (existingRaw) {
          const existing: MilestonesCache = JSON.parse(existingRaw);
          if (Array.isArray(existing?.milestones)) {
            existing.milestones.forEach((m) => existingMap.set(m.id, m));
          }
          if (regions.length === 0 && Array.isArray(existing?.regions)) {
            regions = existing.regions;
          }
        }

        const now = Date.now();
        newMilestones.forEach((m) => {
          existingMap.set(m.id, { ...m, cachedAt: now });
        });

        if (fetchedBbox) {
          regions = addCachedOverlayRegion(regions, fetchedBbox, now);
          milestoneRegionsRef.current = regions;
        }

        const merged = Array.from(existingMap.values())
          .sort((a, b) => b.cachedAt - a.cachedAt)
          .slice(0, MILESTONES_MAX_CACHED);
        await AsyncStorage.setItem(
          MILESTONES_CACHE_KEY,
          JSON.stringify({
            milestones: merged,
            regions,
            lastUpdated: now,
          } satisfies MilestonesCache),
        );
      } catch (e) {
        devError('[Pikietaż] Błąd zapisu cache:', e);
      }
    },
    [],
  );

  const fetchAedsForCurrentBounds = useCallback(async (options?: { force?: boolean; forceRefresh?: boolean }) => {
    const bbox = currentBoundsRef.current;
    const zoom = currentZoomRef.current;
    if (!bbox) return;

    if (!options?.force && zoom < MIN_ZOOM_FOR_AED) {
      setAedsLoading(false);
      setAedsError(`Przybliż mapę, aby pobrać punkty AED (zoom ${zoom} < ${MIN_ZOOM_FOR_AED}).`);
      return;
    }

    if (!options?.forceRefresh && isBboxCoveredByCachedRegions(bbox, aedRegionsRef.current)) {
      setAedsLoading(false);
      setAedsError('');
      renderVisibleAedsOnMap();
      return;
    }

    const requestId = ++aedsRequestIdRef.current;
    setAedsLoading(true);
    setAedsError('');

    try {
      const fetched = await fetchAedForBounds(bbox);
      if (requestId !== aedsRequestIdRef.current) return;

      const limited = fetched.slice(0, AED_MAX_RESULTS);
      const merged = mergeAedItems(limited);
      void saveAedsToCache(limited, bbox);

      if (activeMapModeRef.current === 'aed') {
        renderVisibleAedsOnMap(merged);
        const msg =
          limited.length > 0
            ? `Znaleziono ${limited.length} ${formatPolishNoun(limited.length, 'punkt AED', 'punkty AED', 'punktów AED')} w obszarze`
            : 'Brak punktów AED w tym obszarze';
        showMapToast(msg, 'heart', '#2E7D32');
      }
    } catch (error) {
      if (requestId === aedsRequestIdRef.current) {
        const overpassError = error instanceof OverpassError ? error : null;
        let message = 'Nie udało się pobrać punktów AED z OpenStreetMap.';
        if (overpassError) {
          if (overpassError.code === 'timeout') message = 'Serwer OpenStreetMap jest przeciążony.';
          else if (overpassError.code === 'network') message = 'Brak połączenia z internetem.';
          else if (overpassError.code === 'parse') message = 'Nieoczekiwana odpowiedź serwera OSM.';
        }
        setAedsError(message);
      }
    } finally {
      if (requestId === aedsRequestIdRef.current) {
        setAedsLoading(false);
      }
    }
  }, [mergeAedItems, renderVisibleAedsOnMap, saveAedsToCache, showMapToast]);

  const fetchMilestonesForCurrentBounds = useCallback(async (options?: { force?: boolean; forceRefresh?: boolean }) => {
    const bbox = currentBoundsRef.current;
    const zoom = currentZoomRef.current;
    if (!bbox) return;

    if (!options?.force && zoom < MIN_ZOOM_FOR_MILESTONES) {
      setMilestonesLoading(false);
      setMilestonesError(
        `Przybliż mapę, aby pobrać słupki pikietażowe (zoom ${zoom} < ${MIN_ZOOM_FOR_MILESTONES}).`,
      );
      return;
    }

    if (
      !options?.forceRefresh &&
      isBboxCoveredByCachedRegions(bbox, milestoneRegionsRef.current)
    ) {
      setMilestonesLoading(false);
      setMilestonesError('');
      renderVisibleMilestonesOnMap();
      return;
    }

    const requestId = ++milestonesRequestIdRef.current;
    setMilestonesLoading(true);
    setMilestonesError('');

    try {
      const fetched = await fetchMilestonesForBounds(bbox);
      if (requestId !== milestonesRequestIdRef.current) return;

      const limited = fetched.slice(0, MILESTONES_MAX_RESULTS);
      const merged = mergeMilestoneItems(limited);
      void saveMilestonesToCache(limited, bbox);

      if (activeMapModeRef.current === 'mileage') {
        renderVisibleMilestonesOnMap(merged);
        const msg =
          limited.length > 0
            ? `Znaleziono ${limited.length} ${formatPolishNoun(limited.length, 'słupek pikietażowy', 'słupki pikietażowe', 'słupków pikietażowych')} w obszarze`
            : 'Brak słupków pikietażowych w tym obszarze';
        showMapToast(msg, 'trail-sign-outline', '#334155');
      }
    } catch (error) {
      if (requestId === milestonesRequestIdRef.current) {
        const overpassError = error instanceof OverpassError ? error : null;
        let message = 'Nie udało się pobrać pikietażu dróg z OpenStreetMap.';
        if (overpassError) {
          if (overpassError.code === 'timeout') message = 'Serwer OpenStreetMap jest przeciążony.';
          else if (overpassError.code === 'network') message = 'Brak połączenia z internetem.';
          else if (overpassError.code === 'parse') message = 'Nieoczekiwana odpowiedź serwera OSM.';
        }
        setMilestonesError(message);
      }
    } finally {
      if (requestId === milestonesRequestIdRef.current) {
        setMilestonesLoading(false);
      }
    }
  }, [mergeMilestoneItems, renderVisibleMilestonesOnMap, saveMilestonesToCache, showMapToast]);

  // ========================== POWIAT LOGIC ==========================
  const loadHydrantsByCounty = useCallback(async (powiat: PowiatEntry) => {
    setHydrantsLoading(true);
    setStatusMessage(`Pobieranie: ${powiat.displayName}...`);
    try {
      const localPath = await ensurePowiatDataExists(powiat.fileNameGeoJSON);
      if (localPath) {
        const loadedHydrants = await loadHydrantsFromPowiatGeoJSON(localPath);
        hydrantsRef.current = loadedHydrants;
        setHydrants(loadedHydrants);

        const payload = loadedHydrants.map(h => ({ id: h.id, lat: h.lat, lng: h.lng }));
        injectWebViewScript(`renderHydrants(${JSON.stringify(payload)});`);
        setHydrantsError('');
        if (activeMapModeRef.current === 'hydrants') {
          const msg =
            loadedHydrants.length > 0
              ? `Znaleziono ${loadedHydrants.length} ${formatPolishNoun(loadedHydrants.length, 'hydrant', 'hydranty', 'hydrantów')} w obszarze`
              : 'Brak hydrantów w tym obszarze';
          showMapToast(msg, 'water', '#C8102E');
        }

        // Jeśli lokalny plik powiatu jest starszy niż 14 dni, odśwież cicho w tle z nowej bazy
        void isPowiatDataStale(powiat.fileNameGeoJSON).then(async (stale) => {
          if (!stale) return;
          const refreshedPath = await ensurePowiatDataExists(powiat.fileNameGeoJSON, {
            forceDownload: true,
          });
          if (!refreshedPath) return;
          const refreshedHydrants = await loadHydrantsFromPowiatGeoJSON(refreshedPath);
          if (refreshedHydrants.length === 0) return;
          hydrantsRef.current = refreshedHydrants;
          setHydrants(refreshedHydrants);
          if (activeMapModeRef.current === 'hydrants') {
            const refreshedPayload = refreshedHydrants.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng }));
            injectWebViewScript(`renderHydrants(${JSON.stringify(refreshedPayload)});`);
          }
        });
      } else {
        await fetchHydrantsForCurrentBounds({ force: true });
        setHydrantsError('Nie udało się pobrać paczki GeoJSON, więc pokazano dane z OSM dla bieżącego obszaru.');
      }
    } catch (err) {
      devError(err);
      setHydrantsError('Nie udało się załadować danych powiatu.');
    } finally {
      setStatusMessage('');
      setHydrantsLoading(false);
    }
  }, [fetchHydrantsForCurrentBounds, injectWebViewScript, showMapToast]);

  const startAutomatedCountySequence = useCallback(async () => {
    setHydrantsLoading(true);
    setStatusMessage('Ustalanie lokalizacji...');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        await fetchHydrantsForCurrentBounds({ force: true });
        return;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = location.coords;

      setReferencePoint({ lat: latitude, lng: longitude, source: 'gps' });
      injectWebViewScript(`setHydrantReference(${latitude}, ${longitude});`);

      setStatusMessage('Rozpoznawanie powiatu...');
      const countyName = await resolveCountyFromLocation(latitude, longitude);

      if (!countyName) {
        await fetchHydrantsForCurrentBounds({ force: true });
        return;
      }

      const entry = findPowiatEntry(countyName);
      if (entry) {
        await loadHydrantsByCounty(entry);
      } else {
        await fetchHydrantsForCurrentBounds({ force: true });
      }
    } catch (err: any) {
      if (err?.message === 'MISSING_PERMISSIONS') {
        Alert.alert('Błąd', 'Brak uprawnień do lokalizacji. Wybierz powiat ręcznie.');
      }
      await fetchHydrantsForCurrentBounds({ force: true });
      setCountyModalVisible(true);
    } finally {
      setHydrantsLoading(false);
      setStatusMessage('');
    }
  }, [fetchHydrantsForCurrentBounds, injectWebViewScript, loadHydrantsByCounty]);

  const handleManualCountySelect = useCallback(async (powiat: PowiatEntry) => {
    setCountyModalVisible(false);
    await loadHydrantsByCounty(powiat);
  }, [loadHydrantsByCounty]);

  const scheduleFetchHydrants = useCallback(() => {
    if (activeMapModeRef.current !== 'hydrants') return;
    if (hydrantsDebounceRef.current) clearTimeout(hydrantsDebounceRef.current);
    hydrantsDebounceRef.current = setTimeout(() => {
      fetchHydrantsForCurrentBounds();
    }, HYDRANTS_DEBOUNCE_MS);
  }, [fetchHydrantsForCurrentBounds]);

  const scheduleFetchAeds = useCallback(() => {
    if (activeMapModeRef.current !== 'aed') return;
    if (aedsDebounceRef.current) clearTimeout(aedsDebounceRef.current);
    aedsDebounceRef.current = setTimeout(() => {
      fetchAedsForCurrentBounds();
    }, HYDRANTS_DEBOUNCE_MS);
  }, [fetchAedsForCurrentBounds]);

  const scheduleFetchMilestones = useCallback(() => {
    if (activeMapModeRef.current !== 'mileage') return;
    if (milestonesDebounceRef.current) clearTimeout(milestonesDebounceRef.current);
    milestonesDebounceRef.current = setTimeout(() => {
      fetchMilestonesForCurrentBounds();
    }, HYDRANTS_DEBOUNCE_MS);
  }, [fetchMilestonesForCurrentBounds]);

  const setReferencePointFromGeolocation = useCallback(async (targetZoom: number = 16): Promise<ReferencePoint | null> => {
    setHydrantsError('');
    setAedsError('');
    setMilestonesError('');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const msg = 'Brak dostępu do lokalizacji. Włącz uprawnienia w ustawieniach.';
        setHydrantsError(msg);
        setAedsError(msg);
        setMilestonesError(msg);
        return null;
      }

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const next: ReferencePoint = {
        lat: location.coords.latitude,
        lng: location.coords.longitude,
        source: 'gps',
      };

      setReferencePoint(next);
      setSelectedHydrantId(null);
      setSelectedAedId(null);
      setSelectedMilestoneId(null);

      injectWebViewScript(
        `setHydrantReference(${next.lat}, ${next.lng});
         clearAllOverlaySelections();
         try { map.flyTo([${next.lat}, ${next.lng}], ${targetZoom}, { duration: 0.7 }); }
         catch (e) { map.setView([${next.lat}, ${next.lng}], ${targetZoom}); }`
      );
      return next;
    } catch {
      const msg = 'Nie udało się pobrać lokalizacji. Spróbuj ponownie.';
      setHydrantsError(msg);
      setAedsError(msg);
      setMilestonesError(msg);
      return null;
    }
  }, [injectWebViewScript]);

  const selectHydrant = useCallback((hydrant: Hydrant, centerOnHydrant: boolean) => {
    setSelectedHydrantId(hydrant.id);
    const currentRefPoint = referencePointRef.current;

    const safeLabel = escapePopupHtml(
      getHydrantLabel(hydrant, hydrants.findIndex((h) => h.id === hydrant.id)),
    );
    let popupHtml = `<b>${safeLabel}</b>`;
    const description = getHydrantDescription(hydrant);
    if (description) popupHtml += `<br/>${escapePopupHtml(description)}`;
    popupHtml += `<br/>${hydrant.lat.toFixed(5)}, ${hydrant.lng.toFixed(5)}`;

    if (currentRefPoint) {
      const distance = formatDistance(getNearestHydrants([hydrant], currentRefPoint, 1)[0]?.distanceMeters ?? 0);
      popupHtml += `<br/><b>Odległość: ${escapePopupHtml(distance)}</b>`;
    } else {
      popupHtml += `<br/><i>Brak punktu odniesienia</i>`;
    }

    const refLat = currentRefPoint ? currentRefPoint.lat : 'null';
    const refLng = currentRefPoint ? currentRefPoint.lng : 'null';

    injectWebViewScript(
      `focusHydrant(${JSON.stringify(hydrant.id)}, ${refLat}, ${refLng}, ${JSON.stringify(popupHtml)}, ${centerOnHydrant ? 'true' : 'false'});`
    );
  }, [hydrants, injectWebViewScript]);

  const selectAed = useCallback((aed: AedPoint, centerOnAed: boolean) => {
    setSelectedAedId(aed.id);
    const currentRefPoint = referencePointRef.current;

    const safeLabel = escapePopupHtml(
      getAedLabel(aed, aeds.findIndex((item) => item.id === aed.id)),
    );
    let popupHtml = `<b class="aed-title">AED: ${safeLabel}</b>`;

    const details = getAedDetailLines(aed);
    if (details.length > 0) {
      details.forEach((line) => {
        popupHtml += `<br/><span class="popup-meta-lbl">${escapePopupHtml(line.label)}:</span> ${escapePopupHtml(line.value)}`;
      });
    } else {
      popupHtml += `<br/><i>Brak dodatkowego opisu w bazie OSM</i>`;
    }

    popupHtml += `<br/><span class="popup-coords">${aed.lat.toFixed(5)}, ${aed.lng.toFixed(5)}</span>`;

    if (currentRefPoint) {
      const distance = formatDistance(getNearestAeds([aed], currentRefPoint, 1)[0]?.distanceMeters ?? 0);
      popupHtml += `<br/><b class="aed-dist">Odległość: ${escapePopupHtml(distance)}</b>`;
    } else {
      popupHtml += `<br/><i>Brak punktu odniesienia</i>`;
    }

    const refLat = currentRefPoint ? currentRefPoint.lat : 'null';
    const refLng = currentRefPoint ? currentRefPoint.lng : 'null';

    injectWebViewScript(
      `focusAed(${JSON.stringify(aed.id)}, ${refLat}, ${refLng}, ${JSON.stringify(popupHtml)}, ${centerOnAed ? 'true' : 'false'});`,
    );
  }, [aeds, injectWebViewScript]);

  const selectMilestone = useCallback((milestone: RoadMilestone, centerOnMilestone: boolean) => {
    setSelectedMilestoneId(milestone.id);
    const currentRefPoint = referencePointRef.current;

    const safeLabel = escapePopupHtml(
      getMilestoneLabel(milestone, milestones.findIndex((item) => item.id === milestone.id)),
    );
    let popupHtml = `<b class="milestone-title">${safeLabel}</b>`;
    const desc = getMilestoneDescription(milestone);
    if (desc) popupHtml += `<br/>${escapePopupHtml(desc)}`;
    popupHtml += `<br/><span class="popup-coords">${milestone.lat.toFixed(5)}, ${milestone.lng.toFixed(5)}</span>`;

    if (currentRefPoint) {
      const distance = formatDistance(
        getNearestMilestones([milestone], currentRefPoint, 1)[0]?.distanceMeters ?? 0,
      );
      popupHtml += `<br/><b>Odległość: ${escapePopupHtml(distance)}</b>`;
    } else {
      popupHtml += `<br/><i>Brak punktu odniesienia</i>`;
    }

    const refLat = currentRefPoint ? currentRefPoint.lat : 'null';
    const refLng = currentRefPoint ? currentRefPoint.lng : 'null';

    injectWebViewScript(
      `focusMilestone(${JSON.stringify(milestone.id)}, ${refLat}, ${refLng}, ${JSON.stringify(popupHtml)}, ${centerOnMilestone ? 'true' : 'false'});`,
    );
  }, [milestones, injectWebViewScript]);

  const clearOverlayModes = useCallback(() => {
    if (hydrantsDebounceRef.current) clearTimeout(hydrantsDebounceRef.current);
    if (aedsDebounceRef.current) clearTimeout(aedsDebounceRef.current);
    if (milestonesDebounceRef.current) clearTimeout(milestonesDebounceRef.current);
    setSelectedHydrantId(null);
    setSelectedAedId(null);
    setSelectedMilestoneId(null);
    setHydrantsError('');
    setAedsError('');
    setMilestonesError('');
    setHydrantsLoading(false);
    setAedsLoading(false);
    setMilestonesLoading(false);
  }, []);

  // ========================== WEBVIEW MESSAGE HANDLER ==========================
  const handleWebViewMessage = useCallback((event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);

      if (data.type === 'mapError') {
        setMapError(typeof data.message === 'string' ? data.message : 'Nie udało się uruchomić mapy.');
        return;
      }

      if (data.type === 'mapReady') {
        markMapReady(true);
        if (activeMapModeRef.current === 'hydrants') {
          injectWebViewScript(`setMapOverlayMode('hydrants');`);
          setReferencePointFromGeolocation(16);
          if (!hydrantAutoStartRef.current) {
            hydrantAutoStartRef.current = true;
            startAutomatedCountySequence();
          }
        } else if (activeMapModeRef.current === 'aed') {
          injectWebViewScript(`setMapOverlayMode('aed');`);
          void setReferencePointFromGeolocation(15).then((ref) => {
            if (ref) void ensureVoivodeshipOverlayForPoint('aed', ref.lat, ref.lng);
          });
        } else if (activeMapModeRef.current === 'mileage') {
          injectWebViewScript(`setMapOverlayMode('mileage');`);
          void setReferencePointFromGeolocation(15).then((ref) => {
            if (ref) void ensureVoivodeshipOverlayForPoint('milestones', ref.lat, ref.lng);
          });
        }
        return;
      }

      if (data.type === 'mapClick') {
        if (activeMapModeRef.current === 'hazardZone') {
          if (mode === 'map-point') {
            setSelectedPoint({ lat: data.lat, lng: data.lng });
            injectWebViewScript(`setCenter(${data.lat}, ${data.lng});`);
            setErrors({});
          }
          return;
        }

        if (
          (activeMapModeRef.current === 'hydrants' ||
            activeMapModeRef.current === 'aed' ||
            activeMapModeRef.current === 'mileage') &&
          hydrantSelectionModeRef.current === 'map-point'
        ) {
          const next: ReferencePoint = { lat: data.lat, lng: data.lng, source: 'map' };
          setReferencePoint(next);
          setSelectedHydrantId(null);
          setSelectedAedId(null);
          setSelectedMilestoneId(null);
          injectWebViewScript(`setHydrantReference(${data.lat}, ${data.lng}); clearAllOverlaySelections();`);
        }
        return;
      }

      if (data.type === 'pointSelected') {
        setSelectedPoint({ lat: data.lat, lng: data.lng });
        return;
      }

      if (data.type === 'boundsChanged') {
        currentBoundsRef.current = { south: data.south, west: data.west, north: data.north, east: data.east };
        if (typeof data.zoom === 'number') currentZoomRef.current = data.zoom;
        if (activeMapModeRef.current === 'hydrants') {
          scheduleFetchHydrants();
        } else if (activeMapModeRef.current === 'aed') {
          if (loadedAedVoivodeshipsRef.current.size === 0 && !aedVoivodeshipLoadingRef.current) {
            scheduleFetchAeds();
          }
        } else if (activeMapModeRef.current === 'mileage') {
          if (
            loadedMilestoneVoivodeshipsRef.current.size === 0 &&
            !milestoneVoivodeshipLoadingRef.current
          ) {
            scheduleFetchMilestones();
          }
        }
        return;
      }

      if (data.type === 'hydrantClick') {
        const entry = hydrantsById[data.id];
        if (entry) selectHydrant(entry.hydrant, false);
        return;
      }

      if (data.type === 'aedClick') {
        const entry = aedsById[data.id];
        if (entry) selectAed(entry.aed, false);
        return;
      }

      if (data.type === 'milestoneClick') {
        const entry = milestonesById[data.id];
        if (entry) selectMilestone(entry.milestone, false);
        return;
      }
    } catch (e) {
      devError('Error parsing WebView message:', e);
    }
  }, [
    mode,
    hydrantsById,
    aedsById,
    milestonesById,
    injectWebViewScript,
    markMapReady,
    selectHydrant,
    selectAed,
    selectMilestone,
    scheduleFetchHydrants,
    scheduleFetchAeds,
    scheduleFetchMilestones,
    ensureVoivodeshipOverlayForPoint,
    setReferencePointFromGeolocation,
    startAutomatedCountySequence,
  ]);

  // ========================== WIND AND HAZARD LOGIC ==========================
  const fetchWindData = useCallback(async (lat: number, lng: number) => {
    const cacheKey = buildWindCacheKey(lat, lng);
    const cached = windCacheRef.current.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < WIND_CACHE_DURATION_MS) {
      setWindState({ ...cached.value, error: '', loading: false });
      return;
    }

    setWindState((prev) => ({ ...prev, error: '', loading: true }));

    try {
      const response = await fetchWithTimeout(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true`,
        {},
        10000
      );
      if (!response.ok) throw new Error('WIND_REQUEST_FAILED');

      const payload = await response.json();
      const currentWeather = payload?.current_weather;

      if (!currentWeather || typeof currentWeather.windspeed !== 'number' || typeof currentWeather.winddirection !== 'number') {
        throw new Error('WIND_DATA_UNAVAILABLE');
      }

      const nextValue = {
        directionDegrees: currentWeather.winddirection,
        directionLabel: getWindDirectionCardinal(currentWeather.winddirection),
        speedKmh: Math.round(currentWeather.windspeed),
      };
      
      windCacheRef.current.set(cacheKey, { timestamp: Date.now(), value: nextValue });
      setWindState({ ...nextValue, error: '', loading: false });
    } catch {
      setWindState({ directionDegrees: null, directionLabel: '—', error: 'Brak danych o wietrze', loading: false, speedKmh: null });
    }
  }, []);

  const scheduleWindFetch = useCallback((lat: number, lng: number) => {
    if (windDebounceRef.current) clearTimeout(windDebounceRef.current);
    windDebounceRef.current = setTimeout(() => {
      fetchWindData(lat, lng);
    }, 500);
  }, [fetchWindData]);

  const updateWindFromCurrentLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setWindState(prev => ({ ...prev, error: 'Brak dostępu do lokalizacji', loading: false }));
        return;
      }
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      scheduleWindFetch(location.coords.latitude, location.coords.longitude);
    } catch {
      setWindState(prev => ({ ...prev, error: 'Brak internetu lub danych', loading: false }));
    }
  }, [scheduleWindFetch]);

  const enterHydrantMode = useCallback(() => {
    clearOverlayModes();
    activeMapModeRef.current = 'hydrants';
    setActiveMapMode('hydrants');
    setSelectedPoint(null);
    injectWebViewScript(`setMapOverlayMode('hydrants');`);

    const currentRef = referencePointRef.current;
    if (currentRef) {
      injectWebViewScript(`setHydrantReference(${currentRef.lat}, ${currentRef.lng});`);
    }

    const current = hydrantsRef.current;
    if (current.length > 0) {
      const payload = current.map((h) => ({ id: h.id, lat: h.lat, lng: h.lng }));
      injectWebViewScript(`renderHydrants(${JSON.stringify(payload)});`);
    }

    startAutomatedCountySequence();
  }, [clearOverlayModes, injectWebViewScript, startAutomatedCountySequence]);

  const enterAedMode = useCallback(async () => {
    clearOverlayModes();
    aedVoivodeshipLoadingRef.current = true;
    activeMapModeRef.current = 'aed';
    setActiveMapMode('aed');
    setSelectedPoint(null);
    injectWebViewScript(`setMapOverlayMode('aed');`);

    if (aedsRef.current.length > 0) {
      renderVisibleAedsOnMap();
    }

    let ref = referencePointRef.current;
    if (ref) {
      injectWebViewScript(`setHydrantReference(${ref.lat}, ${ref.lng});`);
      if (currentZoomRef.current < MIN_ZOOM_FOR_AED) {
        injectWebViewScript(
          `try { map.flyTo([${ref.lat}, ${ref.lng}], 15, { duration: 0.6 }); }
           catch (e) { map.setView([${ref.lat}, ${ref.lng}], 15); }`,
        );
      }
    } else {
      ref = await setReferencePointFromGeolocation(15);
    }

    if (ref) {
      const loadedFromVoivodeship = await ensureVoivodeshipOverlayForPoint('aed', ref.lat, ref.lng);
      if (loadedFromVoivodeship) return;
    } else {
      aedVoivodeshipLoadingRef.current = false;
    }

    void fetchAedsForCurrentBounds();
  }, [
    clearOverlayModes,
    ensureVoivodeshipOverlayForPoint,
    fetchAedsForCurrentBounds,
    injectWebViewScript,
    renderVisibleAedsOnMap,
    setReferencePointFromGeolocation,
  ]);

  const enterMileageMode = useCallback(async () => {
    clearOverlayModes();
    milestoneVoivodeshipLoadingRef.current = true;
    activeMapModeRef.current = 'mileage';
    setActiveMapMode('mileage');
    setSelectedPoint(null);
    injectWebViewScript(`setMapOverlayMode('mileage');`);

    if (milestonesRef.current.length > 0) {
      renderVisibleMilestonesOnMap();
    }

    let ref = referencePointRef.current;
    if (ref) {
      injectWebViewScript(`setHydrantReference(${ref.lat}, ${ref.lng});`);
      if (currentZoomRef.current < MIN_ZOOM_FOR_MILESTONES) {
        injectWebViewScript(
          `try { map.flyTo([${ref.lat}, ${ref.lng}], 15, { duration: 0.6 }); }
           catch (e) { map.setView([${ref.lat}, ${ref.lng}], 15); }`,
        );
      }
    } else {
      ref = await setReferencePointFromGeolocation(15);
    }

    if (ref) {
      const loadedFromVoivodeship = await ensureVoivodeshipOverlayForPoint(
        'milestones',
        ref.lat,
        ref.lng,
      );
      if (loadedFromVoivodeship) return;
    } else {
      milestoneVoivodeshipLoadingRef.current = false;
    }

    void fetchMilestonesForCurrentBounds();
  }, [
    clearOverlayModes,
    ensureVoivodeshipOverlayForPoint,
    fetchMilestonesForCurrentBounds,
    injectWebViewScript,
    renderVisibleMilestonesOnMap,
    setReferencePointFromGeolocation,
  ]);

  const exitHydrantMode = useCallback(async () => {
    clearOverlayModes();
    clearMapToast();
    activeMapModeRef.current = 'hazardZone';
    setReferencePoint(null);
    setActiveMapMode('hazardZone');
    injectWebViewScript(`setMapOverlayMode('hazardZone');`);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrors({ center: 'Brak dostępu do lokalizacji. Włącz uprawnienia w ustawieniach.' });
        return;
      }
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const point: SelectedPoint = { lat: location.coords.latitude, lng: location.coords.longitude };

      setSelectedPoint(point);
      setMode('geolocation');
      setErrors({});
      injectWebViewScript(
        `setCenter(${point.lat}, ${point.lng});
         try { map.flyTo([${point.lat}, ${point.lng}], 15, { duration: 0.7 }); }
         catch (e) { map.setView([${point.lat}, ${point.lng}], 15); }`
      );
      scheduleWindFetch(point.lat, point.lng);
    } catch {
      setErrors({ center: 'Nie udało się pobrać lokalizacji. Spróbuj ponownie.' });
    }
  }, [clearOverlayModes, clearMapToast, injectWebViewScript, scheduleWindFetch]);

  const handleSelectMapMode = useCallback((nextMode: ActiveMapMode) => {
    setMapModeMenuVisible(false);
    if (nextMode === activeMapModeRef.current) return;
    if (nextMode === 'hydrants') enterHydrantMode();
    else if (nextMode === 'aed') void enterAedMode();
    else if (nextMode === 'mileage') void enterMileageMode();
    else void exitHydrantMode();
  }, [enterHydrantMode, enterAedMode, enterMileageMode, exitHydrantMode]);

  // Obsługa bezpośredniego przejścia do wyznaczania strefy (np. z karty Acetylen z promieniem 200 m)
  useEffect(() => {
    if (requestedMapMode !== 'hazardZone') return;
    const cleanRadius =
      typeof requestedRadius === 'string' && /^\d+(?:[.,]\d+)?$/.test(requestedRadius.trim())
        ? requestedRadius.trim()
        : '';
    if (cleanRadius) {
      setRanges((prev) =>
        prev.map((r, idx) => (idx === 0 ? { ...r, radius: cleanRadius, visible: true } : r)),
      );
    }
    setIsPanelCollapsed(false);
    exitHydrantMode();
  }, [requestedMapMode, requestedRadius, requestedTrigger, exitHydrantMode]);

  const handleHydrantListPress = useCallback((hydrant: HydrantWithDistance) => {
    selectHydrant(hydrant, false);
  }, [selectHydrant]);

  const handleAedListPress = useCallback((aed: AedWithDistance) => {
    selectAed(aed, true);
  }, [selectAed]);

  const handleMilestoneListPress = useCallback((milestone: RoadMilestoneWithDistance) => {
    selectMilestone(milestone, true);
  }, [selectMilestone]);

  const switchMapLayer = (layer: MapView) => {
    setMapView(layer);
    webViewRef.current?.injectJavaScript(`switchLayer('${layer}'); true;`);
  };

  const addRange = () => {
    const nextRange = ranges.find(r => !r.visible);
    if (nextRange) setRanges(ranges.map(r => r.id === nextRange.id ? { ...r, visible: true } : r));
  };

  const updateRange = (id: number, value: string) => {
    setRanges(ranges.map(r => r.id === id ? { ...r, radius: value } : r));
    setErrors(prev => ({ ...prev, [`range${id}`]: '' }));
  };

  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    const firstRadius = parseRadius(ranges[0].radius);
    if (!ranges[0].radius || isNaN(firstRadius) || firstRadius < 1) {
      newErrors.range1 = 'Promień 1 jest wymagany (min. 1m)';
    }

    ranges.filter(r => r.visible && r.radius).forEach(r => {
      const value = parseRadius(r.radius);
      if (isNaN(value) || value < 1) newErrors[`range${r.id}`] = 'Wartość musi być liczbą dodatnią (min. 1m)';
    });

    if (mode === 'map-point' && !selectedPoint) newErrors.center = 'Najpierw wskaż punkt na mapie';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const getCurrentLocation = async (): Promise<SelectedPoint | null> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrors({ center: 'Brak dostępu do lokalizacji. Włącz uprawnienia w ustawieniach.' });
        return null;
      }
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      return { lat: location.coords.latitude, lng: location.coords.longitude };
    } catch {
      setErrors({ center: 'Nie udało się pobrać lokalizacji. Spróbuj ponownie.' });
      return null;
    }
  };

  const createHazardZone = async () => {
    if (!validateForm()) return;
    setIsLoading(true);
    let centerPoint = selectedPoint;

    if (mode === 'geolocation') {
      centerPoint = await getCurrentLocation();
      if (!centerPoint) {
        setIsLoading(false);
        return;
      }
      setSelectedPoint(centerPoint);
      scheduleWindFetch(centerPoint.lat, centerPoint.lng);
    }

    if (!centerPoint) {
      setErrors({ center: 'Brak punktu środka strefy' });
      setIsLoading(false);
      return;
    }

    const activeRadii = ranges
      .filter(r => r.visible && r.radius && parseRadius(r.radius) >= 1)
      .map(r => ({ radius: parseRadius(r.radius), color: r.color }));

    if (activeRadii.length === 0) {
      setErrors({ range1: 'Podaj przynajmniej jeden promień' });
      setIsLoading(false);
      return;
    }

    webViewRef.current?.injectJavaScript(`
      setCenter(${centerPoint.lat}, ${centerPoint.lng});
      drawCircles(${centerPoint.lat}, ${centerPoint.lng}, ${JSON.stringify(activeRadii)});
      true;
    `);
    setIsLoading(false);
  };

  const clearAll = () => {
    webViewRef.current?.injectJavaScript('clearHazard(); true;');
    setSelectedPoint(null);
    setRanges([
      { id: 1, radius: '', color: '#ff0000', visible: true },
      { id: 2, radius: '', color: '#ffd600', visible: false },
      { id: 3, radius: '', color: '#0066ff', visible: false },
    ]);
    setErrors({});
  };

  // ========================== EFFECTS ==========================
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        const cached = await AsyncStorage.getItem(HYDRANTS_CACHE_KEY);
        if (cached) {
          const data: HydrantsCache = JSON.parse(cached);
          if (Array.isArray(data?.hydrants) && data.hydrants.length > 0) {
            const hydrantsList: Hydrant[] = data.hydrants.map(({ cachedAt: _cachedAt, ...rest }) => rest);
            hydrantsRef.current = hydrantsList;
            setHydrants(hydrantsList);
          }
        }
      } catch (e) {
        devError('[Hydranty] Błąd ładowania cache:', e);
      }

      try {
        const cachedAed = await AsyncStorage.getItem(AED_CACHE_KEY);
        if (cachedAed) {
          const data: AedCache = JSON.parse(cachedAed);
          if (Array.isArray(data?.aeds) && data.aeds.length > 0) {
            const aedList: AedPoint[] = data.aeds.map(({ cachedAt: _cachedAt, ...rest }) => rest);
            aedsRef.current = aedList;
            setAeds(aedList);
          }
          if (Array.isArray(data?.regions)) {
            aedRegionsRef.current = data.regions;
          }
        }
      } catch (e) {
        devError('[AED] Błąd ładowania cache:', e);
      }

      try {
        const cachedMilestones = await AsyncStorage.getItem(MILESTONES_CACHE_KEY);
        if (cachedMilestones) {
          const data: MilestonesCache = JSON.parse(cachedMilestones);
          if (Array.isArray(data?.milestones) && data.milestones.length > 0) {
            const msList: RoadMilestone[] = data.milestones.map(
              ({ cachedAt: _cachedAt, ...rest }) => rest,
            );
            milestonesRef.current = msList;
            setMilestones(msList);
          }
          if (Array.isArray(data?.regions)) {
            milestoneRegionsRef.current = data.regions;
          }
        }
      } catch (e) {
        devError('[Pikietaż] Błąd ładowania cache:', e);
      }
    };
    loadCachedData();
  }, []);

  useEffect(() => {
    if (mode === 'geolocation') updateWindFromCurrentLocation();
    else if (mode === 'map-point' && selectedPoint) scheduleWindFetch(selectedPoint.lat, selectedPoint.lng);
  }, [mode, scheduleWindFetch, selectedPoint, updateWindFromCurrentLocation]);

  useEffect(() => {
    if ((activeMapMode === 'hydrants' || activeMapMode === 'aed' || activeMapMode === 'mileage') && referencePoint) {
      scheduleWindFetch(referencePoint.lat, referencePoint.lng);
    }
  }, [activeMapMode, referencePoint, scheduleWindFetch]);

  useEffect(() => {
    return () => {
      if (windDebounceRef.current) clearTimeout(windDebounceRef.current);
      if (hydrantsDebounceRef.current) clearTimeout(hydrantsDebounceRef.current);
      if (aedsDebounceRef.current) clearTimeout(aedsDebounceRef.current);
      if (milestonesDebounceRef.current) clearTimeout(milestonesDebounceRef.current);
      if (mapToastTimerRef.current) clearTimeout(mapToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (activeMapMode === 'hydrants' && selectedHydrantId) {
      const entry = hydrantsById[selectedHydrantId];
      if (entry) selectHydrant(entry.hydrant, false);
    } else if (activeMapMode === 'aed' && selectedAedId) {
      const entry = aedsById[selectedAedId];
      if (entry) selectAed(entry.aed, false);
    } else if (activeMapMode === 'mileage' && selectedMilestoneId) {
      const entry = milestonesById[selectedMilestoneId];
      if (entry) selectMilestone(entry.milestone, false);
    }
  }, [
    activeMapMode,
    hydrantsById,
    aedsById,
    milestonesById,
    referencePoint,
    selectHydrant,
    selectAed,
    selectMilestone,
    selectedHydrantId,
    selectedAedId,
    selectedMilestoneId,
  ]);

  // ========================== LEAFLET HTML ==========================
  const leafletHTML = useMemo(() => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <meta name="referrer" content="${MAP_REFERRER_POLICY}">
  <style>${LEAFLET_CSS}</style>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; overflow: hidden; }
    #map { width: 100%; height: 100%; }
    .leaflet-control-attribution { font-size: 10px !important; background: rgba(255,255,255,0.8) !important; }
    .hydrant-popup { font-size: 13px; line-height: 1.45; }
    .hydrant-popup b { color: #C8102E; }
    .aed-popup { font-size: 13px; line-height: 1.45; max-width: 250px; }
    .aed-popup .aed-title { color: #2E7D32; font-size: 13.5px; }
    .aed-popup .aed-dist { color: #2E7D32; }
    .milestone-popup { font-size: 13px; line-height: 1.45; }
    .milestone-popup .milestone-title { color: #0F172A; font-size: 13.5px; }
    .popup-meta-lbl { color: #475569; font-weight: 700; }
    .popup-coords { color: #64748B; font-size: 11.5px; }
    .hazard-pin-icon, .aed-pin-icon, .milestone-pin-icon { background: transparent; border: none; }
    .aed-dot {
      width: 26px; height: 26px; border-radius: 50%;
      background: #2E7D32; border: 2px solid #FFFFFF;
      box-shadow: 0 2px 5px rgba(0,0,0,0.35);
      display: flex; align-items: center; justify-content: center;
      color: #FFFFFF; font-size: 9px; font-weight: 900; letter-spacing: 0.2px;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .aed-dot.active {
      width: 32px; height: 32px; background: #1565C0; border-width: 3px; font-size: 10px;
    }
    .ms-badge {
      display: inline-flex; align-items: center; justify-content: center;
      background: #FFFFFF; color: #0F172A;
      border: 1.5px solid #334155; border-top: 4px solid #C8102E;
      border-radius: 5px; padding: 1px 5px;
      font-size: 10px; font-weight: 800; white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.28);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .ms-badge.active {
      background: #1565C0; color: #FFFFFF; border-color: #FFFFFF; border-top-color: #FFD600;
      transform: scale(1.12);
    }
  </style>
  <script>${LEAFLET_JS}</script>
</head>
<body>
  <div id="map"></div>
  <script>
    if (typeof L === 'undefined') {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapError', message: 'Nie udało się zainicjalizować silnika mapy.' }));
    } else {
    var map = L.map('map', { preferCanvas: true, zoomControl: false, attributionControl: true }).setView([52.0, 19.0], 6);
    var canvasRenderer = L.canvas({ padding: 0.5, tolerance: 10 });
    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    var osmLayer = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      referrerPolicy: '${MAP_REFERRER_POLICY}'
    });
    var esriSatelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles © Esri',
      maxZoom: 19
    });
    osmLayer.addTo(map);
    var currentLayer = 'osm';

    var BADGE_MIN_ZOOM = 14;
    var MAX_AED_BADGES = 100;
    var MAX_MS_BADGES = 90;

    var hazardMarker = null;
    var hazardCircles = [];
    var hydrantLayer = L.layerGroup();
    var hydrantMarkersById = {};
    var activeHydrantId = null;

    var aedLayer = L.layerGroup();
    var allAedItems = [];
    var allAedItemsById = {};
    var aedMarkersById = {};
    var activeAedId = null;
    var aedRenderMode = null;

    var milestoneLayer = L.layerGroup();
    var allMilestoneItems = [];
    var allMilestoneItemsById = {};
    var milestoneMarkersById = {};
    var activeMilestoneId = null;
    var milestoneRenderMode = null;

    var referenceMarker = null;
    var activeDashedLine = null;
    var activeOverlayMode = 'hydrants';

    function switchLayer(layerType) {
      if (layerType === 'satellite' && currentLayer !== 'satellite') {
        map.removeLayer(osmLayer);
        esriSatelliteLayer.addTo(map);
        currentLayer = 'satellite';
      } else if (layerType === 'osm' && currentLayer !== 'osm') {
        map.removeLayer(esriSatelliteLayer);
        osmLayer.addTo(map);
        currentLayer = 'osm';
      }
    }

    function clearHazard() {
      if (hazardMarker) { map.removeLayer(hazardMarker); hazardMarker = null; }
      hazardCircles.forEach(function(c) { map.removeLayer(c); });
      hazardCircles = [];
    }

    var hazardPinIcon = L.divIcon({
      className: 'hazard-pin-icon',
      html: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="42" viewBox="0 0 28 42" style="filter: drop-shadow(0 2px 3px rgba(0,0,0,0.45));"><path d="M14 1C6.82 1 1 6.82 1 14c0 9.75 13 26.5 13 26.5S27 23.75 27 14C27 6.82 21.18 1 14 1z" fill="#2A81CB" stroke="#FFFFFF" stroke-width="2"/><circle cx="14" cy="14" r="5" fill="#FFFFFF"/></svg>',
      iconSize: [28, 42],
      iconAnchor: [14, 41],
      popupAnchor: [0, -38]
    });

    function setCenter(lat, lng) {
      clearHazard();
      hazardMarker = L.marker([lat, lng], { icon: hazardPinIcon, zIndexOffset: 1000 }).addTo(map);
      map.setView([lat, lng], 15);
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pointSelected', lat: lat, lng: lng }));
    }

    function drawCircles(lat, lng, radii) {
      hazardCircles.forEach(function(c) { map.removeLayer(c); });
      hazardCircles = [];
      var sortedRadii = radii.slice().sort(function(a, b) { return b.radius - a.radius; });
      sortedRadii.forEach(function(item) {
        var circle = L.circle([lat, lng], { radius: item.radius, color: item.color, fillColor: item.color, fillOpacity: 0.2, weight: 3 }).addTo(map);
        hazardCircles.push(circle);
      });
      if (hazardMarker && typeof hazardMarker.setZIndexOffset === 'function') hazardMarker.setZIndexOffset(1000);
      if (sortedRadii.length > 0) {
        var bounds = L.latLng(lat, lng).toBounds(sortedRadii[0].radius * 2.5);
        map.fitBounds(bounds);
      }
    }

    function emitBounds() {
      var b = map.getBounds();
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'boundsChanged', south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast(), zoom: map.getZoom()
      }));
    }

    function createAedIcon(isActive) {
      var size = isActive ? 32 : 26;
      return L.divIcon({
        className: 'aed-pin-icon',
        html: '<div class="aed-dot' + (isActive ? ' active' : '') + '">AED</div>',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -(size / 2 + 2)]
      });
    }

    function escapeDomText(str) {
      return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function createMilestoneIcon(badgeText, isActive) {
      return L.divIcon({
        className: 'milestone-pin-icon',
        html: '<div class="ms-badge' + (isActive ? ' active' : '') + '">' + escapeDomText(badgeText) + '</div>',
        iconSize: [44, 22],
        iconAnchor: [22, 11],
        popupAnchor: [0, -14]
      });
    }

    function setMapOverlayMode(nextMode) {
      activeOverlayMode = nextMode;
      clearActiveLine();
      map.closePopup();
      activeHydrantId = null;
      activeAedId = null;
      activeMilestoneId = null;

      if (nextMode !== 'hydrants') {
        if (map.hasLayer(hydrantLayer)) map.removeLayer(hydrantLayer);
        hydrantLayer.clearLayers();
        hydrantMarkersById = {};
      }
      if (nextMode !== 'aed') {
        if (map.hasLayer(aedLayer)) map.removeLayer(aedLayer);
        aedLayer.clearLayers();
        aedMarkersById = {};
        aedRenderMode = null;
      }
      if (nextMode !== 'mileage') {
        if (map.hasLayer(milestoneLayer)) map.removeLayer(milestoneLayer);
        milestoneLayer.clearLayers();
        milestoneMarkersById = {};
        milestoneRenderMode = null;
      }

      if (nextMode === 'hazardZone') {
        clearReferenceMarker();
        return;
      }

      clearHazard();
      if (nextMode === 'hydrants' && !map.hasLayer(hydrantLayer)) map.addLayer(hydrantLayer);
      if (nextMode === 'aed' && !map.hasLayer(aedLayer)) map.addLayer(aedLayer);
      if (nextMode === 'mileage' && !map.hasLayer(milestoneLayer)) map.addLayer(milestoneLayer);
      emitBounds();
    }

    function setHydrantModeActive(active) {
      setMapOverlayMode(active ? 'hydrants' : 'hazardZone');
    }

    function filterItemsToViewport(items, maxCount) {
      var b = map.getBounds();
      var latPad = Math.max(0.003, (b.getNorth() - b.getSouth()) * 0.25);
      var lngPad = Math.max(0.005, (b.getEast() - b.getWest()) * 0.25);
      var s = b.getSouth() - latPad;
      var n = b.getNorth() + latPad;
      var w = b.getWest() - lngPad;
      var e = b.getEast() + lngPad;
      var inView = [];
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        if (it.lat >= s && it.lat <= n && it.lng >= w && it.lng <= e) {
          inView.push(it);
        }
      }
      if (inView.length <= maxCount) return inView;
      var c = map.getCenter();
      inView.sort(function(a, b2) {
        var da = (a.lat - c.lat) * (a.lat - c.lat) + (a.lng - c.lng) * (a.lng - c.lng);
        var db = (b2.lat - c.lat) * (b2.lat - c.lat) + (b2.lng - c.lng) * (b2.lng - c.lng);
        return da - db;
      });
      return inView.slice(0, maxCount);
    }

    function renderHydrants(items) {
      if (activeOverlayMode !== 'hydrants') return;
      if (!map.hasLayer(hydrantLayer)) map.addLayer(hydrantLayer);
      hydrantLayer.clearLayers();
      hydrantMarkersById = {};
      activeHydrantId = null;
      items.forEach(function(h) {
        var m = L.circleMarker([h.lat, h.lng], {
          renderer: canvasRenderer,
          radius: 6.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: '#C8102E',
          fillOpacity: 1
        });
        m._hydrantId = h.id;
        m.on('click', function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'hydrantClick', id: h.id })); });
        m.addTo(hydrantLayer);
        hydrantMarkersById[h.id] = m;
      });
    }

    function redrawAedLayer(forceRebuild) {
      if (activeOverlayMode !== 'aed') return;
      if (!map.hasLayer(aedLayer)) map.addLayer(aedLayer);
      var wantBadges = map.getZoom() >= BADGE_MIN_ZOOM;
      var targetMode = wantBadges ? 'badges' : 'dots';

      // W trybie canvas dots (oddalona mapa) nie przebudowuj wszystkich punktow przy kazdym przesunieciu!
      if (!forceRebuild && targetMode === 'dots' && aedRenderMode === 'dots') {
        return;
      }

      aedLayer.clearLayers();
      aedMarkersById = {};
      aedRenderMode = targetMode;

      if (targetMode === 'dots') {
        allAedItems.forEach(function(a) {
          var isAct = a.id === activeAedId;
          var m = L.circleMarker([a.lat, a.lng], {
            renderer: canvasRenderer,
            radius: isAct ? 10 : 6,
            color: '#FFFFFF',
            weight: isAct ? 3 : 1.5,
            fillColor: isAct ? '#1565C0' : '#2E7D32',
            fillOpacity: 1
          });
          m._isCanvasDot = true;
          m.on('click', function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'aedClick', id: a.id })); });
          m.addTo(aedLayer);
          aedMarkersById[a.id] = m;
        });
      } else {
        var visible = filterItemsToViewport(allAedItems, MAX_AED_BADGES);
        visible.forEach(function(a) {
          var isAct = a.id === activeAedId;
          var m = L.marker([a.lat, a.lng], { icon: createAedIcon(isAct), zIndexOffset: isAct ? 1000 : 0 });
          m._isCanvasDot = false;
          m.on('click', function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'aedClick', id: a.id })); });
          m.addTo(aedLayer);
          aedMarkersById[a.id] = m;
        });
      }
    }

    function renderAeds(items) {
      allAedItems = items || [];
      allAedItemsById = {};
      allAedItems.forEach(function(a) { allAedItemsById[a.id] = a; });
      if (activeOverlayMode !== 'aed') return;
      redrawAedLayer(true);
    }

    function redrawMilestoneLayer(forceRebuild) {
      if (activeOverlayMode !== 'mileage') return;
      if (!map.hasLayer(milestoneLayer)) map.addLayer(milestoneLayer);
      var wantBadges = map.getZoom() >= BADGE_MIN_ZOOM;
      var targetMode = wantBadges ? 'badges' : 'dots';

      if (!forceRebuild && targetMode === 'dots' && milestoneRenderMode === 'dots') {
        return;
      }

      milestoneLayer.clearLayers();
      milestoneMarkersById = {};
      milestoneRenderMode = targetMode;

      if (targetMode === 'dots') {
        allMilestoneItems.forEach(function(ms) {
          var isAct = ms.id === activeMilestoneId;
          var m = L.circleMarker([ms.lat, ms.lng], {
            renderer: canvasRenderer,
            radius: isAct ? 9 : 4.5,
            color: isAct ? '#FFFFFF' : '#334155',
            weight: isAct ? 3 : 1.5,
            fillColor: isAct ? '#1565C0' : '#FFFFFF',
            fillOpacity: 1
          });
          m._isCanvasDot = true;
          m.on('click', function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'milestoneClick', id: ms.id })); });
          m.addTo(milestoneLayer);
          milestoneMarkersById[ms.id] = m;
        });
      } else {
        var visible = filterItemsToViewport(allMilestoneItems, MAX_MS_BADGES);
        visible.forEach(function(ms) {
          var badge = ms.badge || 'km';
          var isAct = ms.id === activeMilestoneId;
          var m = L.marker([ms.lat, ms.lng], { icon: createMilestoneIcon(badge, isAct), zIndexOffset: isAct ? 1000 : 0 });
          m._isCanvasDot = false;
          m.on('click', function() { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'milestoneClick', id: ms.id })); });
          m.addTo(milestoneLayer);
          milestoneMarkersById[ms.id] = m;
        });
      }
    }

    function renderMilestones(items) {
      allMilestoneItems = items || [];
      allMilestoneItemsById = {};
      allMilestoneItems.forEach(function(ms) { allMilestoneItemsById[ms.id] = ms; });
      if (activeOverlayMode !== 'mileage') return;
      redrawMilestoneLayer(true);
    }

    function setHydrantReference(lat, lng) {
      if (referenceMarker) map.removeLayer(referenceMarker);
      referenceMarker = L.circleMarker([lat, lng], { renderer: canvasRenderer, radius: 10, color: '#FFFFFF', weight: 3, fillColor: '#FFD600', fillOpacity: 1 }).addTo(map);
      referenceMarker.bindPopup('Punkt odniesienia');
    }

    function clearReferenceMarker() {
      if (referenceMarker) { map.removeLayer(referenceMarker); referenceMarker = null; }
    }

    function clearActiveLine() {
      if (activeDashedLine) { map.removeLayer(activeDashedLine); activeDashedLine = null; }
    }

    function resetHydrantStyles() {
      if (activeHydrantId && hydrantMarkersById[activeHydrantId]) {
        hydrantMarkersById[activeHydrantId].setStyle({ radius: 6.5, color: '#FFFFFF', weight: 1.5, fillColor: '#C8102E', fillOpacity: 1 });
      }
      activeHydrantId = null;
    }

    function resetAedStyles() {
      if (activeAedId && aedMarkersById[activeAedId]) {
        var prev = aedMarkersById[activeAedId];
        if (prev._isCanvasDot) {
          prev.setStyle({ radius: 6, color: '#FFFFFF', weight: 1.5, fillColor: '#2E7D32', fillOpacity: 1 });
        } else {
          prev.setIcon(createAedIcon(false));
          prev.setZIndexOffset(0);
        }
      }
      activeAedId = null;
    }

    function resetMilestoneStyles() {
      if (activeMilestoneId && milestoneMarkersById[activeMilestoneId]) {
        var prev = milestoneMarkersById[activeMilestoneId];
        if (prev._isCanvasDot) {
          prev.setStyle({ radius: 4.5, color: '#334155', weight: 1.5, fillColor: '#FFFFFF', fillOpacity: 1 });
        } else {
          var prevData = allMilestoneItemsById[activeMilestoneId];
          prev.setIcon(createMilestoneIcon((prevData && prevData.badge) || 'km', false));
          prev.setZIndexOffset(0);
        }
      }
      activeMilestoneId = null;
    }

    function focusHydrant(id, refLat, refLng, popupHtml, centerOnHydrant) {
      clearActiveLine();
      resetHydrantStyles();
      map.closePopup();
      var m = hydrantMarkersById[id];
      if (!m) return;
      activeHydrantId = id;
      m.setStyle({ radius: 11, color: '#FFFFFF', weight: 3, fillColor: '#1565C0', fillOpacity: 1 });
      m.bringToFront();
      if (popupHtml) { m.bindPopup(popupHtml, { className: 'hydrant-popup' }); m.openPopup(); }
      if (centerOnHydrant) map.panTo(m.getLatLng());
      if (typeof refLat === 'number' && typeof refLng === 'number') {
        var ll = m.getLatLng();
        activeDashedLine = L.polyline([[refLat, refLng], [ll.lat, ll.lng]], { color: '#C8102E', weight: 4, dashArray: '8, 8', opacity: 0.95 }).addTo(map);
      }
    }

    function focusAed(id, refLat, refLng, popupHtml, centerOnAed) {
      clearActiveLine();
      resetAedStyles();
      map.closePopup();
      var item = allAedItemsById[id];
      if (centerOnAed && item) {
        map.panTo([item.lat, item.lng]);
      }
      activeAedId = id;
      if (!aedMarkersById[id] && item) {
        redrawAedLayer(true);
      }
      var m = aedMarkersById[id];
      if (!m) return;
      if (m._isCanvasDot) {
        m.setStyle({ radius: 10, color: '#FFFFFF', weight: 3, fillColor: '#1565C0', fillOpacity: 1 });
        m.bringToFront();
      } else {
        m.setIcon(createAedIcon(true));
        m.setZIndexOffset(1000);
      }
      if (popupHtml) { m.bindPopup(popupHtml, { className: 'aed-popup' }); m.openPopup(); }
      if (typeof refLat === 'number' && typeof refLng === 'number') {
        var ll = m.getLatLng();
        activeDashedLine = L.polyline([[refLat, refLng], [ll.lat, ll.lng]], { color: '#2E7D32', weight: 4, dashArray: '8, 8', opacity: 0.95 }).addTo(map);
      }
    }

    function focusMilestone(id, refLat, refLng, popupHtml, centerOnMilestone) {
      clearActiveLine();
      resetMilestoneStyles();
      map.closePopup();
      var item = allMilestoneItemsById[id];
      if (centerOnMilestone && item) {
        map.panTo([item.lat, item.lng]);
      }
      activeMilestoneId = id;
      if (!milestoneMarkersById[id] && item) {
        redrawMilestoneLayer(true);
      }
      var m = milestoneMarkersById[id];
      if (!m) return;
      if (m._isCanvasDot) {
        m.setStyle({ radius: 9, color: '#FFFFFF', weight: 3, fillColor: '#1565C0', fillOpacity: 1 });
        m.bringToFront();
      } else {
        m.setIcon(createMilestoneIcon((item && item.badge) || 'km', true));
        m.setZIndexOffset(1000);
      }
      if (popupHtml) { m.bindPopup(popupHtml, { className: 'milestone-popup' }); m.openPopup(); }
      if (typeof refLat === 'number' && typeof refLng === 'number') {
        var ll = m.getLatLng();
        activeDashedLine = L.polyline([[refLat, refLng], [ll.lat, ll.lng]], { color: '#334155', weight: 4, dashArray: '8, 8', opacity: 0.95 }).addTo(map);
      }
    }

    function clearAllOverlaySelections() {
      clearActiveLine();
      resetHydrantStyles();
      resetAedStyles();
      resetMilestoneStyles();
      map.closePopup();
    }

    function clearHydrantSelection() {
      clearAllOverlaySelections();
    }

    map.on('click', function(e) { window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapClick', lat: e.latlng.lat, lng: e.latlng.lng })); });
    map.on('moveend', function() {
      if (activeOverlayMode === 'aed') redrawAedLayer(false);
      else if (activeOverlayMode === 'mileage') redrawMilestoneLayer(false);
      if (activeOverlayMode !== 'hazardZone') emitBounds();
    });

    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'mapReady' }));
    }
  </script>
</body>
</html>
  `, []);

  const retryMapLoad = useCallback(() => {
    setMapError('');
    markMapReady(false);
    setWebViewKey((prev) => prev + 1);
  }, [markMapReady]);

  const visibleRangesCount = ranges.filter(r => r.visible).length;
  const activeModeOption =
    MAP_MODE_OPTIONS.find((opt) => opt.id === activeMapMode) || MAP_MODE_OPTIONS[0];
  const isOverlayLoading =
    (activeMapMode === 'hydrants' && hydrantsLoading) ||
    (activeMapMode === 'aed' && aedsLoading) ||
    (activeMapMode === 'mileage' && milestonesLoading);
  const overlayLoadingText =
    activeMapMode === 'hydrants'
      ? statusMessage || 'Pobieranie hydrantów…'
      : activeMapMode === 'aed'
        ? 'Pobieranie AED…'
        : 'Pobieranie pikietażu…';
  const activeOverlayError =
    activeMapMode === 'hydrants'
      ? hydrantsError
      : activeMapMode === 'aed'
        ? aedsError
        : activeMapMode === 'mileage'
          ? milestonesError
          : '';
  const isZoomHintError = /przybliż mapę/i.test(activeOverlayError);
  const handleRetryActiveOverlay = () => {
    if (activeMapMode === 'hydrants') void fetchHydrantsForCurrentBounds();
    else if (activeMapMode === 'aed') void fetchAedsForCurrentBounds({ forceRefresh: true });
    else if (activeMapMode === 'mileage') void fetchMilestonesForCurrentBounds({ forceRefresh: true });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{activeModeOption.headerTitle}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.mapContainer, isPanelCollapsed ? styles.mapContainerCollapsed : styles.mapContainerExpanded]}>
        <WebView
          key={webViewKey}
          ref={webViewRef}
          source={{ html: leafletHTML, baseUrl: MAP_BASE_URL }}
          style={styles.map}
          onMessage={handleWebViewMessage}
          onError={() => setMapError('Nie udało się załadować widoku mapy.')}
          mixedContentMode="always"
          originWhitelist={['*']}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          renderLoading={() => (
            <View style={[styles.mapLoading, { backgroundColor: colors.background }]}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          )}
        />

        {mapError ? (
          <View style={[styles.mapErrorOverlay, { backgroundColor: colors.background }]}>
            <Ionicons name="map-outline" size={40} color={colors.textSecondary} />
            <Text style={[styles.mapErrorText, { color: colors.text }]}>{mapError}</Text>
            <TouchableOpacity
              style={[styles.mapRetryButton, { backgroundColor: colors.primary }]}
              onPress={retryMapLoad}
            >
              <Ionicons name="refresh" size={18} color="#FFFFFF" />
              <Text style={styles.mapRetryButtonText}>Spróbuj ponownie</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <View style={[styles.mapViewToggle, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity style={[styles.mapViewToggleBtn, mapView === 'osm' && { backgroundColor: colors.primary }]} onPress={() => switchMapLayer('osm')}>
            <Ionicons name="map" size={14} color={mapView === 'osm' ? '#FFFFFF' : colors.text} />
            <Text style={[styles.mapViewToggleText, { color: mapView === 'osm' ? '#FFFFFF' : colors.text }]}>Domyślny</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.mapViewToggleBtn, mapView === 'satellite' && { backgroundColor: colors.primary }]} onPress={() => switchMapLayer('satellite')}>
            <Ionicons name="globe" size={14} color={mapView === 'satellite' ? '#FFFFFF' : colors.text} />
            <Text style={[styles.mapViewToggleText, { color: mapView === 'satellite' ? '#FFFFFF' : colors.text }]}>Satelitarny</Text>
          </TouchableOpacity>
        </View>

        <View pointerEvents="box-none" style={styles.rightTopStack}>
          <View pointerEvents="none" style={[styles.windOverlay, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {windState.loading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Ionicons name="arrow-up" size={18} color={colors.primary} style={{ transform: [{ rotate: `${windState.directionDegrees ?? 0}deg` }] }} />
                <Text style={[styles.windSpeed, { color: colors.text }]}>{windState.speedKmh !== null ? `${windState.speedKmh} km/h` : '—'}</Text>
                <Text style={[styles.windDirection, { color: colors.textSecondary }]}>{windState.directionLabel}</Text>
                {windState.error ? <Text style={[styles.windError, { color: colors.error }]}>{windState.error}</Text> : null}
              </>
            )}
          </View>

          {isOverlayLoading ? (
            <View pointerEvents="none" style={[styles.hydrantsLoadingBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={activeMapMode === 'aed' ? '#2E7D32' : colors.primary} />
              <Text style={[styles.hydrantsLoadingText, { color: colors.text }]}>{overlayLoadingText}</Text>
            </View>
          ) : null}

          {activeMapMode !== 'hazardZone' && !isOverlayLoading ? (
            <View style={styles.overlayMapControls}>
              {activeOverlayError ? (
                <View
                  style={[
                    styles.mapNoticeBadge,
                    {
                      backgroundColor: colors.card,
                      borderColor: isZoomHintError ? colors.border : colors.error,
                    },
                  ]}
                  testID="map-overlay-notice"
                >
                  <Ionicons
                    name={isZoomHintError ? 'search-outline' : 'cloud-offline-outline'}
                    size={15}
                    color={isZoomHintError ? colors.textSecondary : colors.error}
                  />
                  <Text
                    style={[
                      styles.mapNoticeText,
                      { color: isZoomHintError ? colors.text : colors.error },
                    ]}
                    numberOfLines={2}
                  >
                    {activeOverlayError}
                  </Text>
                </View>
              ) : null}
              <TouchableOpacity
                onPress={handleRetryActiveOverlay}
                activeOpacity={0.8}
                hitSlop={6}
                style={[
                  styles.mapRetryIconBtn,
                  {
                    backgroundColor: colors.card,
                    borderColor: activeOverlayError && !isZoomHintError ? colors.error : colors.border,
                  },
                ]}
                accessibilityLabel="Ponów pobieranie danych"
                testID="map-overlay-retry-icon-btn"
              >
                <Ionicons
                  name="refresh"
                  size={18}
                  color={activeOverlayError && !isZoomHintError ? colors.error : colors.text}
                />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {mapToast ? (
          <View pointerEvents="none" style={styles.mapToastWrap} testID="map-info-toast">
            <View
              style={[
                styles.mapToastPill,
                {
                  backgroundColor: colors.card,
                  borderColor: mapToast.accentColor,
                },
              ]}
            >
              <Ionicons name={mapToast.icon} size={16} color={mapToast.accentColor} />
              <Text style={[styles.mapToastText, { color: colors.text }]} numberOfLines={2}>
                {mapToast.message}
              </Text>
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={() => setMapModeMenuVisible(true)}
          activeOpacity={0.85}
          style={[
            styles.mapModeFab,
            {
              backgroundColor: activeModeOption.bgColor,
              borderColor: activeModeOption.borderColor,
            },
          ]}
          testID="map-mode-picker-fab"
        >
          <Ionicons name={activeModeOption.icon} size={18} color={activeModeOption.textColor} />
          <Text style={[styles.mapModeFabText, { color: activeModeOption.textColor }]}>
            {activeModeOption.label}
          </Text>
          <Ionicons name="chevron-up" size={16} color={activeModeOption.textColor} />
        </TouchableOpacity>
      </View>

      <View style={[styles.controlPanel, isPanelCollapsed ? styles.controlPanelCollapsed : styles.controlPanelExpanded, { backgroundColor: colors.card }]}>
        <TouchableOpacity onPress={() => setIsPanelCollapsed((prev) => !prev)} style={[styles.panelToggleHandle, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Ionicons name={isPanelCollapsed ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
        </TouchableOpacity>

        {!isPanelCollapsed ? (
          activeMapMode === 'hydrants' ? (
            <View style={styles.controlPanelHydrantWrap}>
              <HydrantManagementPanel
                colors={colors}
                selectionMode={hydrantSelectionMode}
                referencePoint={referencePoint}
                nearestHydrants={nearestHydrants}
                selectedHydrantId={selectedHydrantId}
                loading={hydrantsLoading}
                onSelectGeolocation={() => {
                  hydrantSelectionModeRef.current = 'geolocation';
                  setHydrantSelectionMode('geolocation');
                  setReferencePointFromGeolocation(16);
                }}
                onSelectMapPoint={() => {
                  hydrantSelectionModeRef.current = 'map-point';
                  setHydrantSelectionMode('map-point');
                  setHydrantsError('');
                }}
                onHydrantPress={handleHydrantListPress}
              />
            </View>
          ) : activeMapMode === 'aed' ? (
            <View style={styles.controlPanelHydrantWrap}>
              <AedManagementPanel
                colors={colors}
                selectionMode={hydrantSelectionMode}
                referencePoint={referencePoint}
                nearestAeds={nearestAeds}
                selectedAedId={selectedAedId}
                loading={aedsLoading}
                onSelectGeolocation={() => {
                  hydrantSelectionModeRef.current = 'geolocation';
                  setHydrantSelectionMode('geolocation');
                  void setReferencePointFromGeolocation(15).then((ref) => {
                    if (ref) void ensureVoivodeshipOverlayForPoint('aed', ref.lat, ref.lng);
                  });
                }}
                onSelectMapPoint={() => {
                  hydrantSelectionModeRef.current = 'map-point';
                  setHydrantSelectionMode('map-point');
                  setAedsError('');
                }}
                onAedPress={handleAedListPress}
              />
            </View>
          ) : activeMapMode === 'mileage' ? (
            <View style={styles.controlPanelHydrantWrap}>
              <MilestoneManagementPanel
                colors={colors}
                selectionMode={hydrantSelectionMode}
                referencePoint={referencePoint}
                nearestMilestones={nearestMilestones}
                selectedMilestoneId={selectedMilestoneId}
                loading={milestonesLoading}
                onSelectGeolocation={() => {
                  hydrantSelectionModeRef.current = 'geolocation';
                  setHydrantSelectionMode('geolocation');
                  void setReferencePointFromGeolocation(15).then((ref) => {
                    if (ref) void ensureVoivodeshipOverlayForPoint('milestones', ref.lat, ref.lng);
                  });
                }}
                onSelectMapPoint={() => {
                  hydrantSelectionModeRef.current = 'map-point';
                  setHydrantSelectionMode('map-point');
                  setMilestonesError('');
                }}
                onMilestonePress={handleMilestoneListPress}
              />
            </View>
          ) : (
            <ScrollView style={styles.controlPanelScroll} contentContainerStyle={[styles.controlPanelContent, { paddingBottom: 16 }]} showsVerticalScrollIndicator={false}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Wybór środka strefy</Text>
              <View style={styles.modeButtons}>
                <TouchableOpacity style={[styles.modeButton, { borderColor: colors.border }, mode === 'geolocation' && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setMode('geolocation')}>
                  <Ionicons name="locate" size={20} color={mode === 'geolocation' ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.modeButtonText, { color: mode === 'geolocation' ? '#FFFFFF' : colors.text }]}>Moja lokalizacja</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modeButton, { borderColor: colors.border }, mode === 'map-point' && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setMode('map-point')}>
                  <Ionicons name="location" size={20} color={mode === 'map-point' ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.modeButtonText, { color: mode === 'map-point' ? '#FFFFFF' : colors.text }]}>Wskaż na mapie</Text>
                </TouchableOpacity>
              </View>

              {errors.center && <Text style={styles.errorText}>{errors.center}</Text>}

              <Text style={[styles.sectionTitle, { color: colors.text }]}>Zakresy strefy</Text>
              {ranges.filter(r => r.visible).map((range) => (
                <View key={range.id} style={styles.rangeRow}>
                  <View style={[styles.rangeColorDot, { backgroundColor: range.color }]} />
                  <Text style={[styles.rangeLabel, { color: colors.text }]}>Promień {range.id}</Text>
                  <TextInput
                    style={[styles.rangeInput, { backgroundColor: colors.surface, color: colors.text, borderColor: errors[`range${range.id}`] ? '#ff0000' : colors.border }]}
                    placeholder="metry"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={range.radius}
                    onChangeText={(value) => updateRange(range.id, value)}
                  />
                  <Text style={[styles.rangeUnit, { color: colors.textSecondary }]}>m</Text>
                </View>
              ))}

              {ranges.filter(r => r.visible).map((range) => (
                errors[`range${range.id}`] ? <Text key={`error-${range.id}`} style={styles.errorText}>{errors[`range${range.id}`]}</Text> : null
              ))}

              {visibleRangesCount < 3 && (
                <TouchableOpacity style={[styles.addRangeButton, { borderColor: colors.border }]} onPress={addRange}>
                  <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                  <Text style={[styles.addRangeText, { color: colors.primary }]}>Dodaj kolejny zakres</Text>
                </TouchableOpacity>
              )}

              <View style={styles.actionButtons}>
                <TouchableOpacity style={[styles.secondaryButton, { borderColor: colors.border }]} onPress={clearAll}>
                  <Ionicons name="trash-outline" size={18} color={colors.text} />
                  <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Wyczyść</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={createHazardZone} disabled={isLoading}>
                  {isLoading ? <ActivityIndicator color="#FFFFFF" /> : <><Ionicons name="radio-button-on" size={18} color="#FFFFFF" /><Text style={styles.primaryButtonText}>Wyznacz strefę</Text></>}
                </TouchableOpacity>
              </View>
            </ScrollView>
          )
        ) : (
          <View style={[styles.panelCollapsedSpacer, { paddingBottom: 8 }]} />
        )}
      </View>

      <Modal
        visible={mapModeMenuVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setMapModeMenuVisible(false)}
      >
        <Pressable
          style={styles.modeMenuBackdrop}
          onPress={() => setMapModeMenuVisible(false)}
        >
          <Pressable
            style={[
              styles.modeMenuCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modeMenuHeader}>
              <Text style={[styles.modeMenuTitle, { color: colors.text }]}>Wybierz warstwę mapy</Text>
              <TouchableOpacity
                onPress={() => setMapModeMenuVisible(false)}
                hitSlop={8}
                accessibilityLabel="Zamknij wybór trybu"
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.modeMenuList}>
              {MAP_MODE_OPTIONS.map((option) => {
                const isSelected = option.id === activeMapMode;
                return (
                  <TouchableOpacity
                    key={option.id}
                    activeOpacity={0.85}
                    onPress={() => handleSelectMapMode(option.id)}
                    style={[
                      styles.modeMenuOptionBtn,
                      {
                        backgroundColor: option.bgColor,
                        borderColor: option.borderColor,
                      },
                    ]}
                    testID={`map-mode-option-${option.id}`}
                  >
                    <Ionicons name={option.icon} size={20} color={option.textColor} />
                    <Text style={[styles.modeMenuOptionText, { color: option.textColor }]}>
                      {option.label}
                    </Text>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={option.textColor}
                        style={styles.modeMenuCheck}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <CountySelectionModal
        visible={countyModalVisible}
        onClose={() => setCountyModalVisible(false)}
        onSelect={handleManualCountySelect}
        colors={colors}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: '#FFFFFF', textAlign: 'center' },
  headerSpacer: { width: 40 },
  mapContainer: { position: 'relative' },
  mapContainerExpanded: { flex: 1, minHeight: 220 },
  mapContainerCollapsed: { flex: 1, minHeight: 260 },
  map: { flex: 1 },
  mapLoading: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0f0f0' },
  mapErrorOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
    zIndex: 20,
  },
  mapErrorText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  mapRetryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  mapRetryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  controlPanel: { borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: -16, overflow: 'hidden' },
  controlPanelExpanded: { height: SCREEN_HEIGHT * 0.4 },
  controlPanelCollapsed: { height: 40 },
  controlPanelScroll: { flex: 1 },
  controlPanelContent: { paddingHorizontal: 14, paddingTop: 6 },
  controlPanelHydrantWrap: { flex: 1 },
  panelToggleHandle: { alignItems: 'center', alignSelf: 'center', borderRadius: 999, borderWidth: 1, height: 18, justifyContent: 'center', marginTop: 8, marginBottom: 4, width: 34 },
  panelCollapsedSpacer: { minHeight: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 8, marginTop: 4 },
  modeButtons: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  modeButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, paddingHorizontal: 10, borderRadius: 12, borderWidth: 2, gap: 6 },
  modeButtonText: { fontSize: 12, fontWeight: '600' },
  rangeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  rangeColorDot: { width: 16, height: 16, borderRadius: 8 },
  rangeLabel: { fontSize: 13, fontWeight: '600', width: 72 },
  rangeInput: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontSize: 15 },
  rangeUnit: { fontSize: 13, width: 20 },
  addRangeButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', gap: 8, marginTop: 2, marginBottom: 12 },
  addRangeText: { fontSize: 13, fontWeight: '600' },
  errorText: { color: '#ff0000', fontSize: 11, marginBottom: 6, marginLeft: 26 },
  actionButtons: { flexDirection: 'row', gap: 8, marginTop: 6 },
  primaryButton: { flex: 1.3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 46, borderRadius: 14, gap: 8 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  rightTopStack: {
    position: 'absolute',
    right: 12,
    top: 12,
    alignItems: 'flex-end',
    gap: 6,
    maxWidth: '64%',
    zIndex: 10,
  },
  windOverlay: { alignItems: 'center', borderRadius: 14, borderWidth: 1, minWidth: 96, paddingHorizontal: 10, paddingVertical: 8 },
  windSpeed: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  windDirection: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  windError: { fontSize: 10, marginTop: 4, textAlign: 'center' },
  secondaryButton: { flex: 0.9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 46, borderRadius: 14, borderWidth: 2, gap: 6 },
  secondaryButtonText: { fontSize: 14, fontWeight: '600' },
  mapModeFab: { position: 'absolute', right: 12, bottom: 30, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1.5, gap: 6, elevation: 6, shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 5 },
  mapModeFabText: { fontSize: 13, fontWeight: '700' },
  mapViewToggle: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', borderRadius: 999, borderWidth: 1, padding: 3, gap: 2, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 3 },
  mapViewToggleBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, gap: 4 },
  mapViewToggleText: { fontSize: 11, fontWeight: '700' },
  hydrantsLoadingBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, gap: 6, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.18, shadowRadius: 3 },
  hydrantsLoadingText: { fontSize: 11, fontWeight: '600' },
  overlayMapControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  mapNoticeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    gap: 5,
    maxWidth: 195,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
  },
  mapNoticeText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 14,
  },
  mapRetryIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  mapToastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 78,
    alignItems: 'center',
    zIndex: 15,
  },
  mapToastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    gap: 7,
    maxWidth: '100%',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  mapToastText: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  modeMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modeMenuCard: {
    width: '100%',
    maxWidth: 290,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
  },
  modeMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modeMenuTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  modeMenuList: {
    gap: 10,
  },
  modeMenuOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1.5,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
  },
  modeMenuOptionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  modeMenuCheck: {
    marginLeft: 'auto',
  },
});
