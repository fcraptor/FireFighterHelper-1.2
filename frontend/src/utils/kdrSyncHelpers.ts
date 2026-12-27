export const KDR_SERVER_RETENTION_DAYS = 180;
export const KDR_SERVER_RETENTION_MS = KDR_SERVER_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface SkConnectionConfigLike {
  skCode: string;
  kdrName: string;
}

export interface StoredIncidentMeta {
  incidentId: string;
  kdrId?: string;
  skCode?: string;
  kdrDisplayName?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PendingFirebaseDelete {
  path: string;
  /**
   * Jeśli ustawione, stara ścieżka zostanie usunięta dopiero po potwierdzeniu,
   * że notatka o tym ID ma status 'synced' pod nową ścieżką (albo nie istnieje już lokalnie).
   */
  waitForIncidentId?: string;
  queuedAt: number;
}

export type SkConfigChangeKind = 'none' | 'initial' | 'kdr_changed' | 'sk_changed';

export interface SkConfigChangeAnalysis {
  kind: SkConfigChangeKind;
  oldConfig: SkConnectionConfigLike;
  newConfig: SkConnectionConfigLike;
  affectedIncidentsCount: number;
  totalLocalIncidentsCount: number;
  requiresConfirmation: boolean;
}

/**
 * Usuwa/zamienia na `_` znaki zakazane w kluczach Firebase Realtime Database (., #, $, [, ], /)
 * oraz przycina białe znaki.
 */
export const sanitizeFirebaseKey = (value: string): string =>
  value
    .trim()
    .replace(/[.#$\[\]\/]/g, '_')
    .replace(/[\u0000-\u001F\u007F]/g, '');

/**
 * Sanityzuje klucz obiektu wewnątrz payloadu Firebase RTDB.
 * Usuwa kropki ze skrótów (np. "Pog. ratunkowe" -> "Pog ratunkowe", "Hydr. zew." -> "Hydr zew")
 * oraz zamienia pozostałe znaki zakazane przez Firebase (#, $, [, ], /) na "_".
 */
export const sanitizeFirebaseObjectKey = (value: string): string =>
  value
    .replace(/\./g, '')
    .replace(/[#$\[\]\/]/g, '_')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Rekurencyjnie usuwa pola `undefined` oraz sanityzuje wszystkie klucze obiektów
 * pod kątem ograniczeń Firebase Realtime Database (brak ".", "#", "$", "[", "]", "/", "").
 * Wartości stringowe (w tym elementy tablic) pozostają nietknięte.
 */
export const sanitizeFirebasePayload = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirebasePayload(item));
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      const safeKey = sanitizeFirebaseObjectKey(k);
      if (!safeKey) continue;
      cleaned[safeKey] = sanitizeFirebasePayload(v);
    }
    return cleaned;
  }
  return value;
};

export const normalizeSkCode = (value: string): string => value.trim().toUpperCase();

export const isSkConfigComplete = (config?: Partial<SkConnectionConfigLike> | null): boolean => {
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

export const buildPresenceFirebasePath = (
  skCode: string,
  kdrName: string,
): string | null => {
  const safeSkCode = sanitizeFirebaseKey(skCode).toUpperCase();
  const safeKdrKey = sanitizeFirebaseKey(kdrName);
  if (!safeSkCode || !safeKdrKey) return null;
  return `presence/${safeSkCode}/${safeKdrKey}`;
};

export const isIncidentExpiredForServer = (
  incident: Pick<StoredIncidentMeta, 'createdAt' | 'updatedAt'>,
  nowMs: number = Date.now(),
): boolean => {
  const updated = Number(incident.updatedAt) || 0;
  const created = Number(incident.createdAt) || 0;
  const referenceTs = Math.max(updated, created);
  if (referenceTs <= 0) return false;
  return nowMs - referenceTs > KDR_SERVER_RETENTION_MS;
};

export const collectIncidentFirebasePaths = (
  incident: StoredIncidentMeta,
  fallbackConfig?: Partial<SkConnectionConfigLike> | null,
): string[] => {
  const paths = new Set<string>();
  const skCode = incident.skCode || fallbackConfig?.skCode || '';
  const kdrName = incident.kdrDisplayName || fallbackConfig?.kdrName || '';
  const primary = buildIncidentFirebasePath(skCode, kdrName, incident.incidentId);
  if (primary) paths.add(primary);

  if (incident.kdrId) {
    const safeLegacyKdr = sanitizeFirebaseKey(incident.kdrId);
    const safeIncidentId = sanitizeFirebaseKey(incident.incidentId);
    if (safeLegacyKdr && safeIncidentId) {
      paths.add(`incidents/${safeLegacyKdr}/${safeIncidentId}`);
    }
  }
  return Array.from(paths);
};

export const doesIncidentBelongToConfig = (
  incident: StoredIncidentMeta,
  config: SkConnectionConfigLike,
): boolean => {
  const targetSk = sanitizeFirebaseKey(config.skCode).toUpperCase();
  const targetKdr = sanitizeFirebaseKey(config.kdrName);
  const incSk = sanitizeFirebaseKey(incident.skCode || '').toUpperCase();
  const incKdr = sanitizeFirebaseKey(incident.kdrDisplayName || '');

  // Jeśli notatka nie miała zapisanego SK, traktujemy ją jako należącą do obecnego SK
  const skMatches = !incSk || incSk === targetSk;
  const kdrMatches = !incKdr || incKdr === targetKdr;
  return skMatches && kdrMatches;
};

export const analyzeSkConfigChange = (
  rawOldConfig: SkConnectionConfigLike,
  rawNewConfig: SkConnectionConfigLike,
  localIncidents: StoredIncidentMeta[],
  _hasUnsavedActiveNote: boolean = false,
): SkConfigChangeAnalysis => {
  const oldConfig: SkConnectionConfigLike = {
    skCode: normalizeSkCode(rawOldConfig.skCode || ''),
    kdrName: (rawOldConfig.kdrName || '').trim(),
  };
  const newConfig: SkConnectionConfigLike = {
    skCode: normalizeSkCode(rawNewConfig.skCode || ''),
    kdrName: (rawNewConfig.kdrName || '').trim(),
  };

  const oldSkKey = sanitizeFirebaseKey(oldConfig.skCode).toUpperCase();
  const newSkKey = sanitizeFirebaseKey(newConfig.skCode).toUpperCase();
  const oldKdrKey = sanitizeFirebaseKey(oldConfig.kdrName);
  const newKdrKey = sanitizeFirebaseKey(newConfig.kdrName);

  const totalLocalIncidentsCount = localIncidents.length;

  if (oldSkKey === newSkKey && oldKdrKey === newKdrKey) {
    return {
      kind: 'none',
      oldConfig,
      newConfig,
      affectedIncidentsCount: 0,
      totalLocalIncidentsCount,
      requiresConfirmation: false,
    };
  }

  // Pierwsza konfiguracja SK (wcześniej brak kodu SK -> nic nie mogło być wysłane do Firebase)
  if (!oldSkKey) {
    return {
      kind: 'initial',
      oldConfig,
      newConfig,
      affectedIncidentsCount: 0,
      totalLocalIncidentsCount,
      requiresConfirmation: false,
    };
  }

  // Zmiana kodu SK (lub wyczyszczenie dotychczasowego kodu SK)
  if (oldSkKey !== newSkKey) {
    return {
      kind: 'sk_changed',
      oldConfig,
      newConfig,
      affectedIncidentsCount: totalLocalIncidentsCount,
      totalLocalIncidentsCount,
      requiresConfirmation: true,
    };
  }

  // Ten sam kod SK, ale zmiana kryptonimu KDR (wcześniej kryptonim był ustawiony)
  if (oldKdrKey && oldKdrKey !== newKdrKey) {
    const affectedIncidentsCount = localIncidents.filter((inc) =>
      doesIncidentBelongToConfig(inc, oldConfig),
    ).length;
    return {
      kind: 'kdr_changed',
      oldConfig,
      newConfig,
      affectedIncidentsCount,
      totalLocalIncidentsCount,
      requiresConfirmation: true,
    };
  }

  // Pierwsze ustawienie kryptonimu KDR przy już wpisanym kodzie SK
  return {
    kind: 'initial',
    oldConfig,
    newConfig,
    affectedIncidentsCount: 0,
    totalLocalIncidentsCount,
    requiresConfirmation: false,
  };
};

export const mergePendingFirebaseDeletes = (
  existing: PendingFirebaseDelete[],
  incoming: PendingFirebaseDelete[],
): PendingFirebaseDelete[] => {
  const byPath = new Map<string, PendingFirebaseDelete>();
  for (const item of existing) {
    if (item && typeof item.path === 'string' && item.path.trim()) {
      byPath.set(item.path, item);
    }
  }
  for (const item of incoming) {
    if (!item || typeof item.path !== 'string' || !item.path.trim()) continue;
    const prev = byPath.get(item.path);
    if (!prev) {
      byPath.set(item.path, item);
      continue;
    }
    // Bezwarunkowe usunięcie (brak waitForIncidentId) ma pierwszeństwo przed warunkowym
    if (!item.waitForIncidentId) {
      byPath.set(item.path, {
        path: item.path,
        queuedAt: Math.min(prev.queuedAt || item.queuedAt, item.queuedAt),
      });
    } else if (prev.waitForIncidentId) {
      byPath.set(item.path, {
        path: item.path,
        waitForIncidentId: item.waitForIncidentId,
        queuedAt: Math.min(prev.queuedAt || item.queuedAt, item.queuedAt),
      });
    }
  }
  return Array.from(byPath.values());
};
