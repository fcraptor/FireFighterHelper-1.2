import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getDatabase, ref, remove, set } from 'firebase/database';
import { Platform } from 'react-native';
import { firebaseConfig, firebaseConfigIsComplete } from '../config/firebaseConfig';
import { KdrNote } from '../types/kdr';
import { deleteLocalPhoto, isDataUrl, savePhotoToDisk } from '../utils/localPhotoStorage';

const SK_CODE_KEY = '@kdr/sk-code';
const KDR_NAME_KEY = '@kdr/kdr-name';
export const KDR_INCIDENTS_KEY = '@kdr/incidents';

export type IncidentSyncStatus = 'synced' | 'pending' | 'offline' | 'unconfigured';

export interface SkConnectionConfig {
  skCode: string;
  kdrName: string;
}

export interface StoredIncident {
  incidentId: string;
  kdrId?: string;
  skCode?: string;
  kdrDisplayName?: string;
  note: KdrNote;
  createdAt: number;
  updatedAt: number;
  syncStatus: IncidentSyncStatus;
}

const firebaseApp = firebaseConfigIsComplete
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;
const database = firebaseApp ? getDatabase(firebaseApp, firebaseConfig.databaseURL) : null;

/**
 * Usuwa/zamienia na `_` znaki zakazane w kluczach Firebase Realtime Database (., #, $, [, ], /)
 * oraz przycina białe znaki.
 */
export const sanitizeFirebaseKey = (value: string): string =>
  value
    .trim()
    .replace(/[.#$\[\]\/]/g, '_')
    .replace(/[\u0000-\u001F\u007F]/g, '');

export const normalizeSkCode = (value: string): string => value.trim().toUpperCase();

export const isSkConfigComplete = (config?: Partial<SkConnectionConfig> | null): boolean => {
  if (!config) return false;
  const safeSkCode = sanitizeFirebaseKey(config.skCode || '').toUpperCase();
  const safeKdrKey = sanitizeFirebaseKey(config.kdrName || '');
  return safeSkCode.length > 0 && safeKdrKey.length > 0;
};

export const buildIncidentFirebasePath = (
  skCode: string,
  kdrName: string,
  incidentId: string,
): string | null => {
  const safeSkCode = sanitizeFirebaseKey(skCode).toUpperCase();
  const safeKdrKey = sanitizeFirebaseKey(kdrName);
  const safeIncidentId = sanitizeFirebaseKey(incidentId);
  if (!safeSkCode || !safeKdrKey || !safeIncidentId) return null;
  return `incidents/${safeSkCode}/${safeKdrKey}/${safeIncidentId}`;
};

export const loadSkConnectionConfig = async (): Promise<SkConnectionConfig> => {
  try {
    const [rawSkCode, rawKdrName] = await Promise.all([
      AsyncStorage.getItem(SK_CODE_KEY),
      AsyncStorage.getItem(KDR_NAME_KEY),
    ]);
    return {
      skCode: normalizeSkCode(rawSkCode || ''),
      kdrName: (rawKdrName || '').trim(),
    };
  } catch (err) {
    console.error('[KDR] Failed to load SK connection config:', err);
    return { skCode: '', kdrName: '' };
  }
};

export const saveSkConnectionConfig = async (
  config: SkConnectionConfig,
): Promise<SkConnectionConfig> => {
  const normalized: SkConnectionConfig = {
    skCode: normalizeSkCode(config.skCode || ''),
    kdrName: (config.kdrName || '').trim(),
  };
  await Promise.all([
    AsyncStorage.setItem(SK_CODE_KEY, normalized.skCode),
    AsyncStorage.setItem(KDR_NAME_KEY, normalized.kdrName),
  ]);
  return normalized;
};

export const createIncidentId = (): string => {
  const now = new Date();
  const stamp = now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `INC-${stamp}-${random}`;
};

const migrateIncidentPhotosToDisk = async (
  incident: StoredIncident,
): Promise<{ incident: StoredIncident; changed: boolean }> => {
  if (Platform.OS === 'web' || !incident.note?.photos?.length) {
    return { incident, changed: false };
  }

  let changed = false;
  const migratedPhotos = await Promise.all(
    incident.note.photos.map(async (photo, index) => {
      if (isDataUrl(photo)) {
        changed = true;
        return savePhotoToDisk(
          'kdr_photos',
          `${incident.incidentId}_migrated_${index}.jpg`,
          { base64: photo },
        );
      }
      return photo;
    }),
  );

  if (!changed) {
    return { incident, changed: false };
  }

  return {
    incident: {
      ...incident,
      note: {
        ...incident.note,
        photos: migratedPhotos.filter(Boolean),
      },
    },
    changed: true,
  };
};

export const loadStoredIncidents = async (): Promise<StoredIncident[]> => {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KDR_INCIDENTS_KEY);
  } catch (err) {
    console.error('[KDR] Failed to read incidents from AsyncStorage:', err);
    return [];
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const incidents = parsed as StoredIncident[];

    let anyMigrated = false;
    const migrated = await Promise.all(
      incidents.map(async (item) => {
        const result = await migrateIncidentPhotosToDisk(item);
        if (result.changed) anyMigrated = true;
        return result.incident;
      }),
    );

    if (anyMigrated) {
      try {
        await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(migrated));
      } catch (saveErr) {
        console.warn('[KDR] Failed to persist migrated incident photo URIs:', saveErr);
      }
    }

    return migrated.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
};

export const saveStoredIncident = async (incident: StoredIncident): Promise<void> => {
  const { incident: normalizedIncident } = await migrateIncidentPhotosToDisk(incident);
  const incidents = await loadStoredIncidents();
  const index = incidents.findIndex((item) => item.incidentId === normalizedIncident.incidentId);
  if (index >= 0) incidents[index] = normalizedIncident;
  else incidents.unshift(normalizedIncident);
  await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(incidents));
};

const stripUndefined = <T extends Record<string, unknown>>(obj: T): Record<string, unknown> => {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned;
};

export const buildIncidentFirebasePayload = (
  incident: StoredIncident,
  config: SkConnectionConfig,
  updatedAtIso: string = new Date().toISOString(),
): Record<string, unknown> => {
  const { photos: _photos, syncStatus: _noteSyncStatus, ...textNote } = incident.note;
  return stripUndefined({
    ...textNote,
    incidentId: incident.incidentId,
    skCode: normalizeSkCode(config.skCode),
    kdrDisplayName: config.kdrName.trim(),
    createdAt: incident.createdAt,
    updatedAt: updatedAtIso,
  });
};

export const syncIncidentToSk = async (
  incident: StoredIncident,
  configOverride?: SkConnectionConfig,
): Promise<IncidentSyncStatus> => {
  const activeConfig = configOverride
    ? {
        skCode: normalizeSkCode(configOverride.skCode),
        kdrName: configOverride.kdrName.trim(),
      }
    : await loadSkConnectionConfig();

  const firebasePath = buildIncidentFirebasePath(
    activeConfig.skCode,
    activeConfig.kdrName,
    incident.incidentId,
  );

  if (!firebasePath) {
    await saveStoredIncident({
      ...incident,
      skCode: activeConfig.skCode || incident.skCode,
      kdrDisplayName: activeConfig.kdrName || incident.kdrDisplayName,
      syncStatus: 'unconfigured',
    });
    return 'unconfigured';
  }

  const enrichedIncident: StoredIncident = {
    ...incident,
    skCode: activeConfig.skCode,
    kdrDisplayName: activeConfig.kdrName,
  };

  const network = await NetInfo.fetch();
  if (!network.isConnected || !firebaseConfigIsComplete || !database) {
    await saveStoredIncident({ ...enrichedIncident, syncStatus: 'offline' });
    return 'offline';
  }

  try {
    const nowMs = Date.now();
    const payload = buildIncidentFirebasePayload(
      enrichedIncident,
      activeConfig,
      new Date(nowMs).toISOString(),
    );
    await set(ref(database, firebasePath), payload);
    await saveStoredIncident({
      ...enrichedIncident,
      syncStatus: 'synced',
      updatedAt: nowMs,
    });
    return 'synced';
  } catch (err) {
    console.warn('[KDR] Failed to sync incident to Firebase:', err);
    await saveStoredIncident({ ...enrichedIncident, syncStatus: 'pending' });
    return 'pending';
  }
};

export const syncPendingIncidents = async (
  configOverride?: SkConnectionConfig,
): Promise<number> => {
  const activeConfig = configOverride ?? (await loadSkConnectionConfig());
  if (!isSkConfigComplete(activeConfig)) return 0;

  const network = await NetInfo.fetch();
  if (!network.isConnected) return 0;
  const incidents = await loadStoredIncidents();
  let synced = 0;
  for (const incident of incidents) {
    if (incident.syncStatus !== 'synced') {
      if ((await syncIncidentToSk(incident, activeConfig)) === 'synced') synced += 1;
    }
  }
  return synced;
};

const removeIncidentFromFirebase = async (incident: StoredIncident): Promise<void> => {
  if (!firebaseConfigIsComplete || !database) return;

  const skCode = incident.skCode || (await loadSkConnectionConfig()).skCode;
  const kdrName = incident.kdrDisplayName || (await loadSkConnectionConfig()).kdrName;
  const newPath = buildIncidentFirebasePath(skCode, kdrName, incident.incidentId);

  if (newPath) {
    try {
      await remove(ref(database, newPath));
    } catch (err) {
      console.warn('[KDR] Failed to remove incident from Firebase:', err);
    }
    return;
  }

  // Kompatybilność wsteczna dla starszych wpisów z losowym kdrId
  if (incident.kdrId) {
    try {
      await remove(ref(database, `incidents/${incident.kdrId}/${incident.incidentId}`));
    } catch (err) {
      console.warn('[KDR] Failed to remove legacy incident from Firebase:', err);
    }
  }
};

export const deleteIncident = async (incident: StoredIncident): Promise<void> => {
  const incidents = await loadStoredIncidents();
  const index = incidents.findIndex((item) => item.incidentId === incident.incidentId);
  if (index >= 0) incidents.splice(index, 1);
  await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(incidents));
  await Promise.all((incident.note?.photos || []).map((photo) => deleteLocalPhoto(photo)));
  await removeIncidentFromFirebase(incident);
};

export const deleteStoredIncident = async (incident: StoredIncident): Promise<void> => {
  const incidents = await loadStoredIncidents();
  await AsyncStorage.setItem(
    KDR_INCIDENTS_KEY,
    JSON.stringify(incidents.filter((item) => item.incidentId !== incident.incidentId)),
  );
  await Promise.all((incident.note?.photos || []).map((photo) => deleteLocalPhoto(photo)));

  const network = await NetInfo.fetch();
  if (network.isConnected) {
    await removeIncidentFromFirebase(incident);
  }
};
