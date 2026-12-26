import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getDatabase, ref, remove, set } from 'firebase/database';
import { Platform } from 'react-native';
import { firebaseConfig, firebaseConfigIsComplete } from '../config/firebaseConfig';
import { createEmptyKdrNote, KdrNote } from '../types/kdr';
import { devError, devWarn } from '../utils/devLog';
import { deleteLocalPhoto, isDataUrl, savePhotoToDisk } from '../utils/localPhotoStorage';
import { withTimeout } from '../utils/networkTimeout';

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
const FIREBASE_TIMEOUT_MS = 10000;

let incidentsStorageQueue: Promise<unknown> = Promise.resolve();

const enqueueIncidentsStorage = <T>(task: () => Promise<T>): Promise<T> => {
  const next = incidentsStorageQueue.then(task, task);
  incidentsStorageQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const isNetworkAvailable = async (): Promise<boolean> => {
  try {
    const network = await NetInfo.fetch();
    return Boolean(network.isConnected) && network.isInternetReachable !== false;
  } catch {
    return false;
  }
};

export const normalizeKdrNote = (raw?: Partial<KdrNote> | null): KdrNote => {
  const base = createEmptyKdrNote();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    podrodzajeMz: Array.isArray(raw.podrodzajeMz) ? raw.podrodzajeMz : base.podrodzajeMz,
    instalacjeOchronne: Array.isArray(raw.instalacjeOchronne)
      ? raw.instalacjeOchronne
      : base.instalacjeOchronne,
    pozostalePodmioty:
      raw.pozostalePodmioty && typeof raw.pozostalePodmioty === 'object'
        ? raw.pozostalePodmioty
        : base.pozostalePodmioty,
    pozostalePodmiotyOsoby:
      raw.pozostalePodmiotyOsoby && typeof raw.pozostalePodmiotyOsoby === 'object'
        ? raw.pozostalePodmiotyOsoby
        : base.pozostalePodmiotyOsoby,
    prowadzonoDzialania: Array.isArray(raw.prowadzonoDzialania)
      ? raw.prowadzonoDzialania
      : base.prowadzonoDzialania,
    uzytySprzet: Array.isArray(raw.uzytySprzet) ? raw.uzytySprzet : base.uzytySprzet,
    miejscaDzialan: Array.isArray(raw.miejscaDzialan) ? raw.miejscaDzialan : base.miejscaDzialan,
    zrodlaWody: Array.isArray(raw.zrodlaWody) ? raw.zrodlaWody : base.zrodlaWody,
    wymiaryObiektu:
      raw.wymiaryObiektu && typeof raw.wymiaryObiektu === 'object'
        ? raw.wymiaryObiektu
        : base.wymiaryObiektu,
    czasyZdarzenia:
      raw.czasyZdarzenia && typeof raw.czasyZdarzenia === 'object'
        ? raw.czasyZdarzenia
        : base.czasyZdarzenia,
    photos: Array.isArray(raw.photos) ? raw.photos : base.photos,
    manuallyEdited:
      raw.manuallyEdited && typeof raw.manuallyEdited === 'object'
        ? raw.manuallyEdited
        : base.manuallyEdited,
  };
};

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
    devError('[KDR] Failed to load SK connection config:', err);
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

const loadStoredIncidentsUnsafe = async (): Promise<StoredIncident[]> => {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KDR_INCIDENTS_KEY);
  } catch (err) {
    devError('[KDR] Failed to read incidents from AsyncStorage:', err);
    return [];
  }
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const incidents = (parsed as StoredIncident[])
      .filter((item) => item && typeof item === 'object' && typeof item.incidentId === 'string')
      .map((item) => ({
        ...item,
        note: normalizeKdrNote(item.note),
      }));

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
        devWarn('[KDR] Failed to persist migrated incident photo URIs:', saveErr);
      }
    }

    return migrated.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
};

export const loadStoredIncidents = async (): Promise<StoredIncident[]> =>
  enqueueIncidentsStorage(() => loadStoredIncidentsUnsafe());

export const saveStoredIncident = async (incident: StoredIncident): Promise<void> => {
  const { incident: normalizedIncident } = await migrateIncidentPhotosToDisk({
    ...incident,
    note: normalizeKdrNote(incident.note),
  });
  await enqueueIncidentsStorage(async () => {
    const incidents = await loadStoredIncidentsUnsafe();
    const index = incidents.findIndex((item) => item.incidentId === normalizedIncident.incidentId);
    if (index >= 0) incidents[index] = normalizedIncident;
    else incidents.unshift(normalizedIncident);
    await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(incidents));
  });
};

const stripUndefinedDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item));
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefinedDeep(v);
      }
    }
    return cleaned;
  }
  return value;
};

export const buildIncidentFirebasePayload = (
  incident: StoredIncident,
  config: SkConnectionConfig,
  updatedAtIso: string = new Date().toISOString(),
): Record<string, unknown> => {
  const { photos: _photos, syncStatus: _noteSyncStatus, ...textNote } = incident.note;
  return stripUndefinedDeep({
    ...textNote,
    incidentId: incident.incidentId,
    skCode: normalizeSkCode(config.skCode),
    kdrDisplayName: config.kdrName.trim(),
    createdAt: incident.createdAt,
    updatedAt: updatedAtIso,
  }) as Record<string, unknown>;
};

const updateIncidentSyncStatusSafely = async (
  incident: StoredIncident,
  status: IncidentSyncStatus,
  syncedAtMs?: number,
): Promise<void> => {
  await enqueueIncidentsStorage(async () => {
    const incidents = await loadStoredIncidentsUnsafe();
    const idx = incidents.findIndex((item) => item.incidentId === incident.incidentId);
    if (idx >= 0) {
      const latest = incidents[idx];
      // If user edited the note while sync was in-flight, keep latest note text and keep it pending
      if (latest.updatedAt > incident.updatedAt) {
        incidents[idx] = {
          ...latest,
          skCode: incident.skCode || latest.skCode,
          kdrDisplayName: incident.kdrDisplayName || latest.kdrDisplayName,
          syncStatus: status === 'synced' ? 'pending' : status,
        };
      } else {
        incidents[idx] = {
          ...latest,
          skCode: incident.skCode || latest.skCode,
          kdrDisplayName: incident.kdrDisplayName || latest.kdrDisplayName,
          syncStatus: status,
          updatedAt: syncedAtMs ?? latest.updatedAt,
        };
      }
      await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(incidents));
      return;
    }

    incidents.unshift({
      ...incident,
      note: normalizeKdrNote(incident.note),
      syncStatus: status,
      updatedAt: syncedAtMs ?? incident.updatedAt,
    });
    await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(incidents));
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

  const online = await isNetworkAvailable();
  if (!online || !firebaseConfigIsComplete || !database) {
    await updateIncidentSyncStatusSafely(enrichedIncident, 'offline');
    return 'offline';
  }

  try {
    const nowMs = Date.now();
    const payload = buildIncidentFirebasePayload(
      enrichedIncident,
      activeConfig,
      new Date(nowMs).toISOString(),
    );
    await withTimeout(
      set(ref(database, firebasePath), payload),
      FIREBASE_TIMEOUT_MS,
      'Przekroczono limit czasu synchronizacji z Firebase',
    );
    await updateIncidentSyncStatusSafely(enrichedIncident, 'synced', nowMs);
    return 'synced';
  } catch (err) {
    devWarn('[KDR] Failed to sync incident to Firebase:', err);
    await updateIncidentSyncStatusSafely(enrichedIncident, 'pending');
    return 'pending';
  }
};

export const syncPendingIncidents = async (
  configOverride?: SkConnectionConfig,
): Promise<number> => {
  const activeConfig = configOverride ?? (await loadSkConnectionConfig());
  if (!isSkConfigComplete(activeConfig)) return 0;

  if (!(await isNetworkAvailable())) return 0;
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
  if (!(await isNetworkAvailable())) return;

  const fallbackConfig = await loadSkConnectionConfig();
  const skCode = incident.skCode || fallbackConfig.skCode;
  const kdrName = incident.kdrDisplayName || fallbackConfig.kdrName;
  const newPath = buildIncidentFirebasePath(skCode, kdrName, incident.incidentId);

  if (newPath) {
    try {
      await withTimeout(
        remove(ref(database, newPath)),
        FIREBASE_TIMEOUT_MS,
        'Przekroczono limit czasu usuwania z Firebase',
      );
    } catch (err) {
      devWarn('[KDR] Failed to remove incident from Firebase:', err);
    }
    return;
  }

  // Kompatybilność wsteczna dla starszych wpisów z losowym kdrId
  if (incident.kdrId) {
    try {
      await withTimeout(
        remove(ref(database, `incidents/${incident.kdrId}/${incident.incidentId}`)),
        FIREBASE_TIMEOUT_MS,
        'Przekroczono limit czasu usuwania z Firebase',
      );
    } catch (err) {
      devWarn('[KDR] Failed to remove legacy incident from Firebase:', err);
    }
  }
};

export const deleteIncident = async (incident: StoredIncident): Promise<void> => {
  await enqueueIncidentsStorage(async () => {
    const incidents = await loadStoredIncidentsUnsafe();
    const filtered = incidents.filter((item) => item.incidentId !== incident.incidentId);
    await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(filtered));
  });
  await Promise.all((incident.note?.photos || []).map((photo) => deleteLocalPhoto(photo)));
  void removeIncidentFromFirebase(incident);
};

export const deleteStoredIncident = async (incident: StoredIncident): Promise<void> => {
  await enqueueIncidentsStorage(async () => {
    const incidents = await loadStoredIncidentsUnsafe();
    await AsyncStorage.setItem(
      KDR_INCIDENTS_KEY,
      JSON.stringify(incidents.filter((item) => item.incidentId !== incident.incidentId)),
    );
  });
  await Promise.all((incident.note?.photos || []).map((photo) => deleteLocalPhoto(photo)));
  void removeIncidentFromFirebase(incident);
};
