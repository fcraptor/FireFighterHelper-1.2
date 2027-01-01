import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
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
  guessVoivodeshipByCoords,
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
  // 1. Najpierw natywny geokoder systemu (Android/iOS) — bez limitów Nominatim
  if (Platform.OS !== 'web') {
    try {
      const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (Array.isArray(results)) {
        for (const r of results) {
          const candidates = [r.region, r.subregion, r.district].filter(Boolean) as string[];
          for (const candidate of candidates) {
            const matched = findVoivodeshipEntry(candidate);
            if (matched) return matched;
          }
        }
      }
    } catch (err) {
      devWarn('[MapOverlays] Native reverseGeocodeAsync failed, trying Nominatim:', err);
    }
  }

  // 2. Fallback: Nominatim (state + kod ISO3166-2-lvl4 np. PL-24)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=pl`;
    const response = await fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': 'FireFighterHelper/1.0 (https://github.com/fcraptor/FireFighterHelper-1.2)',
        },
      },
      8000,
    );
    if (response.ok) {
      const data = await response.json();
      const addr = data?.address || {};
      const stateCandidates = [addr['ISO3166-2-lvl4'], addr.state, addr.region].filter(Boolean);
      for (const candidate of stateCandidates) {
        const matched = findVoivodeshipEntry(String(candidate));
        if (matched) return matched;
      }
    }
  } catch {
    // Przejdź do fallbacku po współrzędnych
  }

  // 3. Ostateczny fallback offline po współrzędnych w Polsce
  return guessVoivodeshipByCoords(lat, lng);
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
  const dir = await ensureOverlaysDir();

  // Na Androidzie/iOS FileSystem.downloadAsync natywnie i niezawodnie obsługuje przekierowania GitHub CDN
  if (dir && Platform.OS !== 'web') {
    const targetPath = `${dir}${fileName}`;
    const tmpPath = `${dir}${fileName}.tmp`;
    try {
      devLog(`[MapOverlays] Native download ${url}`);
      const dl = await FileSystem.downloadAsync(url, tmpPath, {
        headers: {
          Accept: 'application/json,application/octet-stream,*/*',
          'User-Agent': 'FireFighterHelper/1.0',
        },
      });
      if (dl.status >= 200 && dl.status < 300) {
        const text = await FileSystem.readAsStringAsync(tmpPath);
        const parsed = parseVoivodeshipOverlayJson<T>(text, kind);
        if (parsed) {
          await FileSystem.deleteAsync(targetPath, { idempotent: true });
          await FileSystem.moveAsync({ from: tmpPath, to: targetPath });
          await saveMetaEntry(fileName, parsed.length);
          return parsed;
        }
      }
      await FileSystem.deleteAsync(tmpPath, { idempotent: true });
    } catch (dlErr) {
      devWarn(`[MapOverlays] Native downloadAsync failed for ${fileName}, trying fetch:`, dlErr);
      try {
        await FileSystem.deleteAsync(tmpPath, { idempotent: true });
      } catch {}
    }
  }

  try {
    devLog(`[MapOverlays] Fetch download ${url}`);
    const response = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json,application/octet-stream,*/*',
          'User-Agent': 'FireFighterHelper/1.0',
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
