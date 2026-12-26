// ============================================================
// KNOWLEDGE BASE - SYNC SERVICE
// Fetches static JSON from GitHub first (<1s, zero cold-start),
// then falls back to cached Render FastAPI backend & local cache
// ============================================================

import NetInfo from '@react-native-community/netinfo';
import axios, { isAxiosError } from 'axios';
import {
  KnowledgeNode,
  KnowledgeIndexItem,
  KnowledgeSyncMeta,
  KnowledgeApiResponse,
  KnowledgeCacheData,
} from '../types/knowledge';
import {
  saveFullCache,
  loadFullCache,
  saveSyncMeta,
} from './knowledgeCacheService';
import {
  buildTreeFromFlatList,
  buildSearchIndex,
  countTreeItems,
} from './knowledgeTreeBuilder';
import { devError, devLog, devWarn } from '../utils/devLog';

// ============================================================
// CONFIGURATION
// ============================================================

const KNOWLEDGE_SYNC_PATH = '/api/baza-wiedzy';
const DEFAULT_PUBLIC_BACKEND_URL = 'https://firefighter-helper-backend.onrender.com';

// Statyczne pliki JSON aktualizowane automatycznie co 24h przez GitHub Actions
const STATIC_GITHUB_KNOWLEDGE_URLS = [
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/main3/frontend/assets/knowledge_snapshot.json',
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/main/frontend/assets/knowledge_snapshot.json',
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/master/frontend/assets/knowledge_snapshot.json',
];

const STATIC_TIMEOUT = 8000; // 8s dla szybkiego statycznego JSON z GitHuba
const BACKEND_TIMEOUT = 120000; // 120s awaryjnie dla cold-startu Render

interface EndpointCandidate {
  url: string;
  timeout: number;
  kind: 'static' | 'backend';
}

export const normalizeKnowledgeEndpoint = (value?: string): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const normalized = trimmed.replace(/\/+$/, '');
  if (normalized.endsWith(KNOWLEDGE_SYNC_PATH)) return normalized;
  if (/\.json$/i.test(normalized)) return normalized;
  if (/\/api$/i.test(normalized)) return `${normalized}/baza-wiedzy`;

  return `${normalized}${KNOWLEDGE_SYNC_PATH}`;
};

const getKnowledgeSyncCandidates = (): EndpointCandidate[] => {
  const list: EndpointCandidate[] = [];
  const seen = new Set<string>();

  const pushUnique = (url: string | null | undefined, timeout: number, kind: 'static' | 'backend') => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    list.push({ url, timeout, kind });
  };

  // 1. Opcjonalny własny URL statycznego JSON z env
  const customStaticUrl = process.env.EXPO_PUBLIC_KNOWLEDGE_JSON_URL?.trim();
  if (customStaticUrl) {
    pushUnique(customStaticUrl, STATIC_TIMEOUT, 'static');
  }

  // 2. Statyczny JSON z GitHuba (odpowiedź w ułamek sekundy, bez cold-startu)
  for (const staticUrl of STATIC_GITHUB_KNOWLEDGE_URLS) {
    pushUnique(staticUrl, STATIC_TIMEOUT, 'static');
  }

  // 3. Fallback: backend FastAPI na Render (z serwerowym cache 24h)
  const configuredBackend = normalizeKnowledgeEndpoint(process.env.EXPO_PUBLIC_BACKEND_URL);
  const defaultBackend = normalizeKnowledgeEndpoint(DEFAULT_PUBLIC_BACKEND_URL);
  pushUnique(configuredBackend, BACKEND_TIMEOUT, 'backend');
  pushUnique(defaultBackend, BACKEND_TIMEOUT, 'backend');

  return list;
};

const isUsableKnowledgePayload = (
  payload: unknown,
  allowPlaceholder = false,
): payload is KnowledgeApiResponse => {
  if (!payload || typeof payload !== 'object') return false;
  const data = payload as Partial<KnowledgeApiResponse>;
  if (!Array.isArray(data.nodes) || data.nodes.length === 0) return false;
  if (!allowPlaceholder && data.version === 'snapshot-1') return false;
  return true;
};

// ============================================================
// SYNC RESULT TYPE
// ============================================================

export interface SyncResult {
  success: boolean;
  fromCache: boolean;
  tree: KnowledgeNode[];
  index: KnowledgeIndexItem[];
  meta: KnowledgeSyncMeta;
  error?: string;
}

// ============================================================
// FETCH FROM ENDPOINT
// ============================================================

const fetchKnowledgeData = async (): Promise<KnowledgeApiResponse | null> => {
  try {
    const netState = await NetInfo.fetch();
    const isOnline = Boolean(netState.isConnected) && netState.isInternetReachable !== false;
    if (!isOnline) {
      devLog('[KnowledgeSync] Offline detected — skipping network sync');
      return null;
    }
  } catch {
    // Kontynuuj, jeśli NetInfo nie jest dostępny
  }

  const candidates = getKnowledgeSyncCandidates();

  for (const candidate of candidates) {
    try {
      devLog(`[KnowledgeSync] Fetching (${candidate.kind}) from:`, candidate.url);

      const response = await axios.get<KnowledgeApiResponse>(candidate.url, {
        timeout: candidate.timeout,
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache',
        },
      });

      if (isUsableKnowledgePayload(response.data, false)) {
        devLog('[KnowledgeSync] Received', response.data.nodes.length, 'nodes from', candidate.kind);
        return response.data;
      }

      devWarn('[KnowledgeSync] Empty or placeholder response from:', candidate.url);
    } catch (error) {
      if (isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          devWarn('[KnowledgeSync] Request timeout for:', candidate.url);
        } else if (error.response) {
          devWarn(`[KnowledgeSync] Server error ${error.response.status} for: ${candidate.url}`);
        } else if (error.request) {
          devWarn('[KnowledgeSync] Network error - no response received from:', candidate.url);
        } else {
          devError('[KnowledgeSync] Axios setup error:', error.message);
        }
      } else {
        devError('[KnowledgeSync] Generic fetch error for:', candidate.url, error);
      }
    }
  }

  devWarn('[KnowledgeSync] Failed to reach any endpoint.');
  return null;
};

// ============================================================
// SYNC WITH CACHE FALLBACK
// ============================================================

export const syncKnowledgeData = async (): Promise<SyncResult> => {
  // First, load cached data
  const cachedData = await loadFullCache();

  // Try to fetch fresh data (GitHub static JSON -> Render backend fallback)
  const freshData = await fetchKnowledgeData();

  if (freshData) {
    const tree = buildTreeFromFlatList(freshData.nodes);
    const index = buildSearchIndex(tree);
    const counts = countTreeItems(tree);

    const meta: KnowledgeSyncMeta = {
      lastSync: new Date().toISOString(),
      lastSyncSuccess: true,
      itemCount: counts.files + counts.links,
      version: freshData.version,
    };

    await saveFullCache({ tree, index, meta });

    return {
      success: true,
      fromCache: false,
      tree,
      index,
      meta,
    };
  }

  // Fetch failed - use cached data if available
  if (cachedData) {
    const meta: KnowledgeSyncMeta = {
      ...cachedData.meta,
      lastSyncSuccess: false,
    };
    await saveSyncMeta(meta);

    return {
      success: true,
      fromCache: true,
      tree: cachedData.tree,
      index: cachedData.index,
      meta,
      error: 'Nie udało się pobrać nowych danych. Wyświetlam ostatnią wersję.',
    };
  }

  // No cached data and fetch failed — try bundled snapshot as a last-resort fallback
  try {
    const snapshot = require('../../assets/knowledge_snapshot.json') as KnowledgeApiResponse;
    if (isUsableKnowledgePayload(snapshot, true)) {
      devWarn('[KnowledgeSync] Using bundled snapshot fallback with', snapshot.nodes.length, 'nodes');

      const tree = buildTreeFromFlatList(snapshot.nodes);
      const index = buildSearchIndex(tree);
      const counts = countTreeItems(tree);

      const meta: KnowledgeSyncMeta = {
        lastSync: snapshot.updated_at || null,
        lastSyncSuccess: false,
        itemCount: counts.files + counts.links,
        version: snapshot.version,
      };

      await saveFullCache({ tree, index, meta });

      return {
        success: true,
        fromCache: true,
        tree,
        index,
        meta,
        error: 'Użyto wbudowanej kopii bazy wiedzy (offline).',
      };
    }
  } catch (err) {
    devWarn('[KnowledgeSync] No bundled snapshot available or failed to load it:', err);
  }

  return {
    success: false,
    fromCache: false,
    tree: [],
    index: [],
    meta: {
      lastSync: null,
      lastSyncSuccess: false,
      itemCount: 0,
    },
    error: 'Serwer bazy wiedzy nie odpowiada i nie ma lokalnej kopii danych. Sprawdź połączenie z internetem.',
  };
};

// ============================================================
// LOAD FROM CACHE ONLY
// ============================================================

export const loadKnowledgeFromCache = async (): Promise<KnowledgeCacheData | null> => {
  return await loadFullCache();
};

// ============================================================
// BACKGROUND SYNC
// ============================================================

export const syncKnowledgeInBackground = async (
  onSuccess?: (data: SyncResult) => void,
  onError?: (error: string) => void
): Promise<void> => {
  try {
    const result = await syncKnowledgeData();

    if (result.success) {
      onSuccess?.(result);
    } else if (result.error) {
      onError?.(result.error);
    }
  } catch (error) {
    onError?.(error instanceof Error ? error.message : 'Błąd synchronizacji');
  }
};

// ============================================================
// GET SYNC ENDPOINT (for debugging/config display)
// ============================================================

export const getKnowledgeSyncEndpoint = (): string => {
  return getKnowledgeSyncCandidates()[0]?.url ?? '/api/baza-wiedzy';
};
