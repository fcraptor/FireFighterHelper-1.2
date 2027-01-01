import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { devLog, devWarn } from '../utils/devLog';
import {
  AedPoint,
  MapOverlayKind,
  RoadMilestone,
  VOIVODESHIP_CACHE_TTL_MS,
  VoivodeshipEntry,
  findVoivodeshipEntry,
  getVoivodeshipOverlayFileName,
  getVoivodeshipOverlayUrl,
  parseVoivodeshipOverlayJson,
} from '../utils/mapOverlays';
import { fetchWithTimeout } from '../utils/networkTimeout';

const OVERLAYS_META_KEY = 'ffh_voivodeship_overlays_meta_v1';
const OVERLAYS_FOLDER_NAME = 'map_overlays';

type OverlayMetaRecord = Record<string, { fetchedAt: number; count: number }>;

const getOverlaysDir = (): string => {
  if (Platform.OS === 'web') return '';
  const root = FileSystem.documentDirectory || FileSystem.cacheDirectory || '';
  return root ? `${root}${OVERLAYS_FOLDER_NAME}/` : '';
};

const ensureOverlaysDir = async (): Promise<string> => {
  const dir = getOverlaysDir();
  if (!dir) return '';
  try {
    const info = await FileSystem.getInfoAsync(dir);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
    }
    return dir;
  } catch (err) {
    devWarn('[MapOverlays] Could not create local directory:', err);
    return '';
  }
};

const loadMeta = async (): Promise<OverlayMetaRecord> => {
  try {
    const raw = await AsyncStorage.getItem(OVERLAYS_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as OverlayMetaRecord) : {};
  } catch {
    return {};
  }
};

const saveMetaEntry = async (fileName: string, count: number): Promise<void> => {
  try {
    const meta = await loadMeta();
    meta[fileName] = { fetchedAt: Date.now(), count };
    await AsyncStorage.setItem(OVERLAYS_META_KEY, JSON.stringify(meta));
  } catch {
    // Non-critical
  }
};

export async function resolveVoivodeshipFromLocation(
  lat: number,
  lng: number,
): Promise<VoivodeshipEntry | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=pl`;
    const response = await fetchWithTimeout(
      url,
      { headers: { 'User-Agent': 'FireFighterHelper' } },
      8000,
    );
    if (!response.ok) return null;
    const data = await response.json();
    const state = data?.address?.state || data?.address?.region || '';
    return findVoivodeshipEntry(String(state));
  } catch {
    return null;
  }
}

export interface VoivodeshipLoadResult<T> {
  items: T[];
  voivodeship: VoivodeshipEntry;
  source: 'local' | 'remote';
  isStale: boolean;
}

const downloadVoivodeshipFile = async <T extends AedPoint | RoadMilestone>(
  kind: MapOverlayKind,
  voivodeship: VoivodeshipEntry,
): Promise<T[] | null> => {
  const url = getVoivodeshipOverlayUrl(kind, voivodeship.slug);
  const fileName = getVoivodeshipOverlayFileName(kind, voivodeship.slug);

  try {
    devLog(`[MapOverlays] Downloading ${url}`);
    const response = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json,application/octet-stream,*/*',
          'User-Agent': 'FireFighterHelper',
        },
      },
      15000,
    );

    if (!response.ok) {
      devWarn(`[MapOverlays] HTTP ${response.status} for ${url}`);
      return null;
    }

    const text = await response.text();
    const parsed = parseVoivodeshipOverlayJson<T>(text, kind);
    if (!parsed) {
      devWarn(`[MapOverlays] Invalid JSON payload for ${fileName}`);
      return null;
    }

    const dir = await ensureOverlaysDir();
    if (dir) {
      try {
        await FileSystem.writeAsStringAsync(`${dir}${fileName}`, text);
        await saveMetaEntry(fileName, parsed.length);
      } catch (writeErr) {
        devWarn(`[MapOverlays] Failed to persist ${fileName}:`, writeErr);
      }
    }

    return parsed;
  } catch (err) {
    devWarn(`[MapOverlays] Download failed for ${fileName}:`, err);
    return null;
  }
};

export async function loadVoivodeshipOverlay<T extends AedPoint | RoadMilestone>(
  kind: MapOverlayKind,
  voivodeship: VoivodeshipEntry,
  options?: { forceDownload?: boolean },
): Promise<VoivodeshipLoadResult<T> | null> {
  const fileName = getVoivodeshipOverlayFileName(kind, voivodeship.slug);
  const dir = getOverlaysDir();

  if (!options?.forceDownload && dir) {
    const localPath = `${dir}${fileName}`;
    try {
      const info = await FileSystem.getInfoAsync(localPath);
      if (info.exists) {
        const rawText = await FileSystem.readAsStringAsync(localPath);
        const parsed = parseVoivodeshipOverlayJson<T>(rawText, kind);
        if (parsed) {
          const meta = await loadMeta();
          const fetchedAt = meta[fileName]?.fetchedAt ?? 0;
          const isStale = Date.now() - fetchedAt > VOIVODESHIP_CACHE_TTL_MS;
          return {
            items: parsed,
            voivodeship,
            source: 'local',
            isStale,
          };
        }
      }
    } catch (readErr) {
      devWarn(`[MapOverlays] Failed reading local ${fileName}:`, readErr);
    }
  }

  const downloaded = await downloadVoivodeshipFile<T>(kind, voivodeship);
  if (!downloaded) return null;

  return {
    items: downloaded,
    voivodeship,
    source: 'remote',
    isStale: false,
  };
}
