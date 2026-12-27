import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import type { Auth, Persistence } from 'firebase/auth';
import { getDatabase, ref, remove, set } from 'firebase/database';
import { Platform } from 'react-native';
import { firebaseConfig, firebaseConfigIsComplete } from '../config/firebaseConfig';
import {
  LEGACY_DZIALANIA_MAP,
  LEGACY_MIEJSCA_MAP,
  LEGACY_PODMIOTY_MAP,
  LEGACY_PODRODZAJE_MZ_MAP,
  LEGACY_SPRZET_MAP,
  LEGACY_ZRODLA_WODY_MAP,
  migrateRecordKeys,
  migrateStringList,
} from '../data/kdrSwdData';
import {
  createEmptyAccidents,
  createEmptyCrewInfo,
  createEmptyKdrNote,
  KdrAccidents,
  KdrNote,
  KdrVictimEntry,
} from '../types/kdr';
import { devError, devWarn } from '../utils/devLog';
import {
  analyzeSkConfigChange,
  buildIncidentFirebasePath,
  buildPresenceFirebasePath,
  collectIncidentFirebasePaths,
  doesIncidentBelongToConfig,
  isIncidentExpiredForServer,
  isSkConfigComplete,
  KDR_SERVER_RETENTION_DAYS,
  mergePendingFirebaseDeletes,
  normalizeSkCode,
  PendingFirebaseDelete,
  sanitizeFirebaseKey,
  sanitizeFirebasePayload,
  SkConfigChangeAnalysis,
  SkConfigChangeKind,
} from '../utils/kdrSyncHelpers';
import { deleteLocalPhoto, isDataUrl, savePhotoToDisk } from '../utils/localPhotoStorage';
import { withTimeout } from '../utils/networkTimeout';

export {
  analyzeSkConfigChange,
  buildIncidentFirebasePath,
  buildPresenceFirebasePath,
  isIncidentExpiredForServer,
  isSkConfigComplete,
  KDR_SERVER_RETENTION_DAYS,
  normalizeSkCode,
  sanitizeFirebaseKey,
};
export type { PendingFirebaseDelete, SkConfigChangeAnalysis, SkConfigChangeKind };

const SK_CODE_KEY = '@kdr/sk-code';
const KDR_NAME_KEY = '@kdr/kdr-name';
export const KDR_INCIDENTS_KEY = '@kdr/incidents';
const KDR_PENDING_DELETES_KEY = '@kdr/pending-firebase-deletes';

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

const initFirebaseAuth = (): Auth | null => {
  if (!firebaseApp) return null;
  if (Platform.OS === 'web') {
    return FirebaseAuth.getAuth(firebaseApp);
  }
  try {
    const rnAuthModule = FirebaseAuth as unknown as {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
    };
    if (typeof rnAuthModule.getReactNativePersistence === 'function') {
      return FirebaseAuth.initializeAuth(firebaseApp, {
        persistence: rnAuthModule.getReactNativePersistence(AsyncStorage),
      });
    }
    return FirebaseAuth.getAuth(firebaseApp);
  } catch {
    return FirebaseAuth.getAuth(firebaseApp);
  }
};

const firebaseAuth = initFirebaseAuth();
let authReadyPromise: Promise<string | null> | null = null;

/**
 * Zapewnia cichą, trwałą sesję Firebase Anonymous Auth dla tego urządzenia.
 * Najpierw czeka na przywrócenie zapisanego UID z AsyncStorage (authStateReady),
 * a dopiero przy jego braku tworzy nową anonimową sesję — dzięki temu telefon
 * zachowuje ten sam ownerUid między restartami aplikacji.
 */
export const ensureAnonymousAuth = async (): Promise<string | null> => {
  if (!firebaseAuth) return null;
  if (firebaseAuth.currentUser?.uid) {
    return firebaseAuth.currentUser.uid;
  }
  if (authReadyPromise) {
    return authReadyPromise;
  }

  authReadyPromise = (async () => {
    try {
      if (typeof firebaseAuth.authStateReady === 'function') {
        await withTimeout(
          firebaseAuth.authStateReady(),
          FIREBASE_TIMEOUT_MS,
          'Przekroczono limit czasu inicjalizacji sesji Firebase',
        );
      }
      if (firebaseAuth.currentUser?.uid) {
        return firebaseAuth.currentUser.uid;
      }

      const credential = await withTimeout(
        FirebaseAuth.signInAnonymously(firebaseAuth),
        FIREBASE_TIMEOUT_MS,
        'Przekroczono limit czasu anonimowego logowania Firebase',
      );
      return credential.user?.uid ?? null;
    } catch (err) {
      devWarn('[KDR] Anonymous Firebase auth failed:', err);
      return null;
    } finally {
      authReadyPromise = null;
    }
  })();

  return authReadyPromise;
};

const PRESENCE_THROTTLE_MS = 60 * 1000;
let lastPresenceSentAt = 0;
let lastPresenceKey = '';

/**
 * Aktualizuje status obecności KDR w bazie Firebase (`presence/{skCode}/{kdrName}`).
 * - `active: true` podczas aktywnej pracy z ekranem Notatki KDR (ograniczony do max 1 zapis/min),
 * - `active: false` przy zamknięciu ekranu lub przejściu aplikacji w tło (wysyłany natychmiast,
 *   zapisuje dokładny czas `lastSeen`, od którego panel SK odlicza 1 godzinę online).
 */
export const updateKdrPresence = async (
  configOverride?: SkConnectionConfig,
  options?: { active?: boolean; force?: boolean },
): Promise<boolean> => {
  if (!firebaseConfigIsComplete || !database) return false;

  const activeConfig = configOverride
    ? {
        skCode: normalizeSkCode(configOverride.skCode),
        kdrName: configOverride.kdrName.trim(),
      }
    : await loadSkConnectionConfig();

  const presencePath = buildPresenceFirebasePath(activeConfig.skCode, activeConfig.kdrName);
  if (!presencePath) return false;

  const isActive = options?.active !== false;
  const nowMs = Date.now();
  const cacheKey = `${presencePath}|${isActive ? '1' : '0'}`;

  if (
    isActive &&
    !options?.force &&
    cacheKey === lastPresenceKey &&
    nowMs - lastPresenceSentAt < PRESENCE_THROTTLE_MS
  ) {
    return false;
  }

  if (!(await isNetworkAvailable())) return false;

  try {
    const ownerUid = await ensureAnonymousAuth();
    const payload = sanitizeFirebasePayload({
      skCode: activeConfig.skCode,
      kdrDisplayName: activeConfig.kdrName,
      lastSeen: nowMs,
      active: isActive,
      ...(ownerUid ? { ownerUid } : {}),
    });

    await withTimeout(
      set(ref(database, presencePath), payload),
      FIREBASE_TIMEOUT_MS,
      'Przekroczono limit czasu aktualizacji obecności KDR',
    );
    lastPresenceSentAt = nowMs;
    lastPresenceKey = cacheKey;
    return true;
  } catch (err) {
    devWarn('[KDR] Failed to update KDR presence in Firebase:', err);
    return false;
  }
};

let incidentsStorageQueue: Promise<unknown> = Promise.resolve();
let pendingDeletesQueue: Promise<unknown> = Promise.resolve();
const incidentsChangeListeners = new Set<() => void>();

const notifyIncidentsChanged = () => {
  incidentsChangeListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
};

export const subscribeKdrIncidentsChanged = (listener: () => void): (() => void) => {
  incidentsChangeListeners.add(listener);
  return () => {
    incidentsChangeListeners.delete(listener);
  };
};

const enqueueIncidentsStorage = <T>(task: () => Promise<T>): Promise<T> => {
  const next = incidentsStorageQueue.then(task, task);
  incidentsStorageQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
};

const enqueuePendingDeletesStorage = <T>(task: () => Promise<T>): Promise<T> => {
  const next = pendingDeletesQueue.then(task, task);
  pendingDeletesQueue = next.then(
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

  const emptyAccidents = createEmptyAccidents();
  const rawAccidents = raw.wypadki && typeof raw.wypadki === 'object' ? raw.wypadki : undefined;
  const wypadki: KdrAccidents = {
    ratownicy: {
      smiertelne: String(rawAccidents?.ratownicy?.smiertelne ?? emptyAccidents.ratownicy.smiertelne),
      ranni: String(rawAccidents?.ratownicy?.ranni ?? emptyAccidents.ratownicy.ranni),
    },
    strazacy: {
      smiertelne: String(rawAccidents?.strazacy?.smiertelne ?? emptyAccidents.strazacy.smiertelne),
      ranni: String(rawAccidents?.strazacy?.ranni ?? emptyAccidents.strazacy.ranni),
    },
    inneOsoby: {
      smiertelne: String(rawAccidents?.inneOsoby?.smiertelne ?? emptyAccidents.inneOsoby.smiertelne),
      ranni: String(rawAccidents?.inneOsoby?.ranni ?? emptyAccidents.inneOsoby.ranni),
    },
    dzieci: {
      smiertelne: String(rawAccidents?.dzieci?.smiertelne ?? emptyAccidents.dzieci.smiertelne),
      ranni: String(rawAccidents?.dzieci?.ranni ?? emptyAccidents.dzieci.ranni),
    },
  };

  const poszkodowani: KdrVictimEntry[] = Array.isArray(raw.poszkodowani)
    ? raw.poszkodowani
        .filter((item): item is KdrVictimEntry => Boolean(item && typeof item === 'object'))
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `P${idx + 1}`,
          wiek: String(item.wiek ?? ''),
          plec: item.plec === 'K' || item.plec === 'M' ? item.plec : '',
        }))
    : base.poszkodowani;

  const emptyCrew = createEmptyCrewInfo();
  const rawCrew = raw.obsada && typeof raw.obsada === 'object' ? raw.obsada : undefined;
  const obsada = {
    dowodca: String(rawCrew?.dowodca ?? emptyCrew.dowodca),
    kierowca: String(rawCrew?.kierowca ?? emptyCrew.kierowca),
    ratownicy: String(rawCrew?.ratownicy ?? emptyCrew.ratownicy),
  };

  const migratedPodmioty =
    raw.pozostalePodmioty && typeof raw.pozostalePodmioty === 'object'
      ? migrateRecordKeys(raw.pozostalePodmioty, LEGACY_PODMIOTY_MAP)
      : base.pozostalePodmioty;

  const migratedPodmiotyOsoby =
    raw.pozostalePodmiotyOsoby && typeof raw.pozostalePodmiotyOsoby === 'object'
      ? migrateRecordKeys(raw.pozostalePodmiotyOsoby, LEGACY_PODMIOTY_MAP)
      : base.pozostalePodmiotyOsoby;

  const migratedZrodla = Array.isArray(raw.zrodlaWody)
    ? migrateStringList(raw.zrodlaWody, LEGACY_ZRODLA_WODY_MAP)
    : base.zrodlaWody;

  const migratedZrodlaIlosc =
    raw.zrodlaWodyIlosc && typeof raw.zrodlaWodyIlosc === 'object'
      ? migrateRecordKeys(raw.zrodlaWodyIlosc, LEGACY_ZRODLA_WODY_MAP)
      : base.zrodlaWodyIlosc;

  return {
    ...base,
    ...raw,
    podrodzajeMz: Array.isArray(raw.podrodzajeMz)
      ? migrateStringList(raw.podrodzajeMz, LEGACY_PODRODZAJE_MZ_MAP)
      : base.podrodzajeMz,
    instalacjeOchronne: Array.isArray(raw.instalacjeOchronne)
      ? raw.instalacjeOchronne
      : base.instalacjeOchronne,
    jopPojazdy:
      raw.jopPojazdy && typeof raw.jopPojazdy === 'object' ? raw.jopPojazdy : base.jopPojazdy,
    jopOsoby:
      raw.jopOsoby && typeof raw.jopOsoby === 'object' ? raw.jopOsoby : base.jopOsoby,
    pozostalePodmioty: migratedPodmioty,
    pozostalePodmiotyOsoby: migratedPodmiotyOsoby,
    prowadzonoDzialania: Array.isArray(raw.prowadzonoDzialania)
      ? migrateStringList(raw.prowadzonoDzialania, LEGACY_DZIALANIA_MAP)
      : base.prowadzonoDzialania,
    uzytySprzet: Array.isArray(raw.uzytySprzet)
      ? migrateStringList(raw.uzytySprzet, LEGACY_SPRZET_MAP)
      : base.uzytySprzet,
    miejscaDzialan: Array.isArray(raw.miejscaDzialan)
      ? migrateStringList(raw.miejscaDzialan, LEGACY_MIEJSCA_MAP)
      : base.miejscaDzialan,
    zrodlaWody: migratedZrodla,
    zrodlaWodyIlosc: migratedZrodlaIlosc,
    pradyWody: String(raw.pradyWody ?? raw.liczbaPradow ?? ''),
    pradyProszku: String(raw.pradyProszku ?? ''),
    pradyPiany: String(raw.pradyPiany ?? ''),
    wypadki,
    poszkodowani,
    rodzajBudynku: Array.isArray(raw.rodzajBudynku) ? raw.rodzajBudynku : base.rodzajBudynku,
    kierowalDzialaniami: String(raw.kierowalDzialaniami ?? ''),
    kierowalOdGodziny: String(raw.kierowalOdGodziny ?? ''),
    przybyliNaMiejsce: String(raw.przybyliNaMiejsce ?? ''),
    ulegloZniszczeniu: String(raw.ulegloZniszczeniu ?? ''),
    przekazanieMiejsca: String(raw.przekazanieMiejsca ?? ''),
    obsada,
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
  notifyIncidentsChanged();
};

export const buildIncidentFirebasePayload = (
  incident: StoredIncident,
  config: SkConnectionConfig,
  updatedAtIso: string = new Date().toISOString(),
  ownerUid?: string | null,
): Record<string, unknown> => {
  const {
    photos: _photos,
    syncStatus: _noteSyncStatus,
    manuallyEdited: _manuallyEdited,
    ...textNote
  } = incident.note;
  return sanitizeFirebasePayload({
    ...textNote,
    incidentId: incident.incidentId,
    skCode: normalizeSkCode(config.skCode),
    kdrDisplayName: config.kdrName.trim(),
    ...(ownerUid ? { ownerUid } : {}),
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
  notifyIncidentsChanged();
};

export const syncIncidentToSk = async (
  incident: StoredIncident,
  configOverride?: SkConnectionConfig,
  options?: { preserveTimestamp?: boolean },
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
    const ownerUid = await ensureAnonymousAuth();
    const syncTimestampMs = options?.preserveTimestamp
      ? incident.updatedAt || incident.createdAt || Date.now()
      : Date.now();
    const payload = buildIncidentFirebasePayload(
      enrichedIncident,
      activeConfig,
      new Date(syncTimestampMs).toISOString(),
      ownerUid,
    );
    await withTimeout(
      set(ref(database, firebasePath), payload),
      FIREBASE_TIMEOUT_MS,
      'Przekroczono limit czasu synchronizacji z Firebase',
    );
    await updateIncidentSyncStatusSafely(enrichedIncident, 'synced', syncTimestampMs);
    return 'synced';
  } catch (err) {
    devWarn('[KDR] Failed to sync incident to Firebase:', err);
    await updateIncidentSyncStatusSafely(enrichedIncident, 'pending');
    return 'pending';
  }
};

const loadPendingDeletesUnsafe = async (): Promise<PendingFirebaseDelete[]> => {
  try {
    const raw = await AsyncStorage.getItem(KDR_PENDING_DELETES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingFirebaseDelete =>
        Boolean(item && typeof item === 'object' && typeof item.path === 'string' && item.path.trim()),
    );
  } catch {
    return [];
  }
};

const enqueuePendingFirebaseDeletes = async (entries: PendingFirebaseDelete[]): Promise<void> => {
  if (!entries.length) return;
  await enqueuePendingDeletesStorage(async () => {
    const current = await loadPendingDeletesUnsafe();
    const merged = mergePendingFirebaseDeletes(current, entries);
    await AsyncStorage.setItem(KDR_PENDING_DELETES_KEY, JSON.stringify(merged));
  });
};

export const flushPendingFirebaseDeletes = async (): Promise<number> => {
  if (!firebaseConfigIsComplete || !database) return 0;
  if (!(await isNetworkAvailable())) return 0;

  const currentQueue = await enqueuePendingDeletesStorage(() => loadPendingDeletesUnsafe());
  if (!currentQueue.length) return 0;

  await ensureAnonymousAuth();

  const incidents = await loadStoredIncidents();
  const incidentsById = new Map<string, StoredIncident>(
    incidents.map((inc) => [inc.incidentId, inc]),
  );

  const succeededPaths = new Set<string>();
  const nowMs = Date.now();

  for (const entry of currentQueue) {
    if (entry.waitForIncidentId) {
      const target = incidentsById.get(entry.waitForIncidentId);
      // Jeśli notatka nadal istnieje lokalnie, nie jest przeterminowana (>180 dni) i jeszcze nie
      // potwierdzono jej zapisu pod nowym kryptonimem -> wstrzymujemy usunięcie starej kopii.
      if (target && !isIncidentExpiredForServer(target, nowMs) && target.syncStatus !== 'synced') {
        continue;
      }
    }

    try {
      await withTimeout(
        remove(ref(database, entry.path)),
        FIREBASE_TIMEOUT_MS,
        'Przekroczono limit czasu usuwania z Firebase',
      );
      succeededPaths.add(entry.path);
    } catch (err) {
      devWarn('[KDR] Failed to flush queued Firebase delete:', entry.path, err);
    }
  }

  if (succeededPaths.size > 0) {
    await enqueuePendingDeletesStorage(async () => {
      const latest = await loadPendingDeletesUnsafe();
      const remaining = latest.filter((item) => !succeededPaths.has(item.path));
      await AsyncStorage.setItem(KDR_PENDING_DELETES_KEY, JSON.stringify(remaining));
    });
  }

  return succeededPaths.size;
};

export interface ManualSyncResult {
  configured: boolean;
  online: boolean;
  syncedCount: number;
  failedCount: number;
  deletedQueuedCount: number;
  expiredSkippedCount: number;
}

export const syncPendingIncidentsDetailed = async (
  configOverride?: SkConnectionConfig,
): Promise<ManualSyncResult> => {
  const activeConfig = configOverride ?? (await loadSkConnectionConfig());
  const configured = isSkConfigComplete(activeConfig);
  const online = await isNetworkAvailable();

  if (!online) {
    return {
      configured,
      online: false,
      syncedCount: 0,
      failedCount: 0,
      deletedQueuedCount: 0,
      expiredSkippedCount: 0,
    };
  }

  let syncedCount = 0;
  let failedCount = 0;
  let expiredSkippedCount = 0;

  if (configured) {
    const incidents = await loadStoredIncidents();
    const nowMs = Date.now();
    for (const incident of incidents) {
      if (incident.syncStatus !== 'synced') {
        // Archiwalnych notatek starszych niż 180 dni nie wgrywamy ponownie na serwer
        if (isIncidentExpiredForServer(incident, nowMs)) {
          expiredSkippedCount += 1;
          continue;
        }
        const status = await syncIncidentToSk(incident, activeConfig, {
          preserveTimestamp: true,
        });
        if (status === 'synced') syncedCount += 1;
        else failedCount += 1;
      }
    }
  }

  const deletedQueuedCount = await flushPendingFirebaseDeletes();
  return {
    configured,
    online: true,
    syncedCount,
    failedCount,
    deletedQueuedCount,
    expiredSkippedCount,
  };
};

export const syncPendingIncidents = async (
  configOverride?: SkConnectionConfig,
): Promise<number> => {
  const result = await syncPendingIncidentsDetailed(configOverride);
  return result.syncedCount;
};

const removeIncidentFromFirebase = async (incident: StoredIncident): Promise<void> => {
  const fallbackConfig = await loadSkConnectionConfig();
  const paths = collectIncidentFirebasePaths(incident, fallbackConfig);
  if (!paths.length) return;

  const nowMs = Date.now();
  const canDeleteNow = firebaseConfigIsComplete && Boolean(database) && (await isNetworkAvailable());
  if (!canDeleteNow || !database) {
    await enqueuePendingFirebaseDeletes(paths.map((path) => ({ path, queuedAt: nowMs })));
    return;
  }

  await ensureAnonymousAuth();

  const failedEntries: PendingFirebaseDelete[] = [];
  for (const path of paths) {
    try {
      await withTimeout(
        remove(ref(database, path)),
        FIREBASE_TIMEOUT_MS,
        'Przekroczono limit czasu usuwania z Firebase',
      );
    } catch (err) {
      devWarn('[KDR] Failed to remove incident from Firebase, queueing retry:', path, err);
      failedEntries.push({ path, queuedAt: nowMs });
    }
  }

  if (failedEntries.length > 0) {
    await enqueuePendingFirebaseDeletes(failedEntries);
  }
};

export interface ApplySkConfigChangeResult {
  savedConfig: SkConnectionConfig;
  kind: SkConfigChangeKind;
  migratedCount: number;
  queuedMigrationCount: number;
  deletedServerCount: number;
  deletedLocalCount: number;
  expiredSkippedUploadCount: number;
}

export const inspectSkConfigChange = async (
  newConfig: SkConnectionConfig,
  hasUnsavedActiveNote: boolean = false,
): Promise<SkConfigChangeAnalysis> => {
  const [oldConfig, incidents] = await Promise.all([
    loadSkConnectionConfig(),
    loadStoredIncidents(),
  ]);
  return analyzeSkConfigChange(oldConfig, newConfig, incidents, hasUnsavedActiveNote);
};

export const applySkConfigChange = async (
  oldConfig: SkConnectionConfig,
  newConfig: SkConnectionConfig,
  kind: SkConfigChangeKind,
): Promise<ApplySkConfigChangeResult> => {
  const savedConfig = await saveSkConnectionConfig(newConfig);

  if (kind === 'none' || kind === 'initial') {
    if (isSkConfigComplete(savedConfig)) {
      void syncPendingIncidents(savedConfig);
    }
    return {
      savedConfig,
      kind,
      migratedCount: 0,
      queuedMigrationCount: 0,
      deletedServerCount: 0,
      deletedLocalCount: 0,
      expiredSkippedUploadCount: 0,
    };
  }

  const nowMs = Date.now();

  if (kind === 'sk_changed') {
    // Zmiana kodu SK: usuwamy wszystkie notatki ze starego SK (z Firebase i z pamięci telefonu)
    // oraz stary wpis obecności `presence/{oldSk}/{oldKdr}`.
    // Szablony opisu (@kdr/opis-templates) nie są ruszane.
    const existingIncidents = await loadStoredIncidents();
    const pathsToDelete = new Set<string>();
    const photosToDelete: string[] = [];

    const oldPresencePath = buildPresenceFirebasePath(oldConfig.skCode, oldConfig.kdrName);
    if (oldPresencePath) {
      pathsToDelete.add(oldPresencePath);
    }

    for (const incident of existingIncidents) {
      for (const path of collectIncidentFirebasePaths(incident, oldConfig)) {
        pathsToDelete.add(path);
      }
      if (incident.note?.photos?.length) {
        photosToDelete.push(...incident.note.photos);
      }
    }

    await enqueueIncidentsStorage(async () => {
      await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify([]));
    });
    notifyIncidentsChanged();

    if (photosToDelete.length > 0) {
      await Promise.all(photosToDelete.map((photo) => deleteLocalPhoto(photo)));
    }

    if (pathsToDelete.size > 0) {
      await enqueuePendingFirebaseDeletes(
        Array.from(pathsToDelete).map((path) => ({ path, queuedAt: nowMs })),
      );
    }

    const deletedServerCount = await flushPendingFirebaseDeletes();

    return {
      savedConfig,
      kind,
      migratedCount: 0,
      queuedMigrationCount: 0,
      deletedServerCount,
      deletedLocalCount: existingIncidents.length,
      expiredSkippedUploadCount: 0,
    };
  }

  // kind === 'kdr_changed': ten sam SK, zmiana kryptonimu KDR.
  // Najpierw kopiujemy lokalne notatki (< 180 dni) pod nowy kryptonim, a dopiero po udanym zapisie
  // usuwamy stare kopie z Firebase (w trybie offline kolejkujemy warunkowo, aby nic nie zginęło).
  const existingIncidents = await loadStoredIncidents();
  const targetIncidents = existingIncidents.filter((inc) =>
    doesIncidentBelongToConfig(inc, oldConfig),
  );

  let migratedCount = 0;
  let queuedMigrationCount = 0;
  let expiredSkippedUploadCount = 0;
  const deletesToQueue: PendingFirebaseDelete[] = [];

  const oldPresencePath = buildPresenceFirebasePath(oldConfig.skCode, oldConfig.kdrName);
  const newPresencePath = buildPresenceFirebasePath(savedConfig.skCode, savedConfig.kdrName);
  if (oldPresencePath && oldPresencePath !== newPresencePath) {
    deletesToQueue.push({ path: oldPresencePath, queuedAt: nowMs });
  }

  for (const incident of targetIncidents) {
    const oldPaths = collectIncidentFirebasePaths(incident, oldConfig);
    const newPath = isSkConfigComplete(savedConfig)
      ? buildIncidentFirebasePath(savedConfig.skCode, savedConfig.kdrName, incident.incidentId)
      : null;

    if (!isSkConfigComplete(savedConfig)) {
      // Użytkownik wyczyścił kryptonim KDR — zostawiamy notatki lokalnie, usuwamy stare kopie z serwera
      await saveStoredIncident({
        ...incident,
        skCode: savedConfig.skCode || undefined,
        kdrDisplayName: undefined,
        syncStatus: 'unconfigured',
      });
      for (const oldPath of oldPaths) {
        deletesToQueue.push({ path: oldPath, queuedAt: nowMs });
      }
      continue;
    }

    if (isIncidentExpiredForServer(incident, nowMs)) {
      // Archiwalna notatka (> 180 dni): zostaje lokalnie w telefonie, nie wgrywamy jej ponownie na serwer,
      // a starą kopię na serwerze usuwamy.
      expiredSkippedUploadCount += 1;
      await saveStoredIncident({
        ...incident,
        skCode: savedConfig.skCode,
        kdrDisplayName: savedConfig.kdrName,
      });
      for (const oldPath of oldPaths) {
        if (oldPath !== newPath) {
          deletesToQueue.push({ path: oldPath, queuedAt: nowMs });
        }
      }
      continue;
    }

    const updatedIncident: StoredIncident = {
      ...incident,
      skCode: savedConfig.skCode,
      kdrDisplayName: savedConfig.kdrName,
      syncStatus: 'pending',
    };

    await saveStoredIncident(updatedIncident);
    const status = await syncIncidentToSk(updatedIncident, savedConfig, {
      preserveTimestamp: true,
    });

    if (status === 'synced') {
      migratedCount += 1;
      for (const oldPath of oldPaths) {
        if (oldPath !== newPath) {
          // Nowa kopia jest już na serwerze — można bezpiecznie usunąć starą ścieżkę
          deletesToQueue.push({ path: oldPath, queuedAt: nowMs });
        }
      }
    } else {
      queuedMigrationCount += 1;
      for (const oldPath of oldPaths) {
        if (oldPath !== newPath) {
          // Offline lub błąd sieci — usunięcie starej ścieżki poczeka aż nowa się zsynchronizuje
          deletesToQueue.push({
            path: oldPath,
            waitForIncidentId: incident.incidentId,
            queuedAt: nowMs,
          });
        }
      }
    }
  }

  if (deletesToQueue.length > 0) {
    await enqueuePendingFirebaseDeletes(deletesToQueue);
  }

  const deletedServerCount = await flushPendingFirebaseDeletes();

  return {
    savedConfig,
    kind,
    migratedCount,
    queuedMigrationCount,
    deletedServerCount,
    deletedLocalCount: 0,
    expiredSkippedUploadCount,
  };
};

export const deleteIncident = async (incident: StoredIncident): Promise<void> => {
  await enqueueIncidentsStorage(async () => {
    const incidents = await loadStoredIncidentsUnsafe();
    const filtered = incidents.filter((item) => item.incidentId !== incident.incidentId);
    await AsyncStorage.setItem(KDR_INCIDENTS_KEY, JSON.stringify(filtered));
  });
  notifyIncidentsChanged();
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
  notifyIncidentsChanged();
  await Promise.all((incident.note?.photos || []).map((photo) => deleteLocalPhoto(photo)));
  void removeIncidentFromFirebase(incident);
};
