import NetInfo from '@react-native-community/netinfo';
import axios from 'axios';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

export type AppVersionPayload = {
  version?: string;
  latestVersion?: string;
  appVersion?: string;
  message?: string;
  storeUrl?: string;
};

const DEFAULT_STORE_URL = 'https://play.google.com/store/apps/details?id=com.firefighter.helper';
const DEFAULT_PUBLIC_BACKEND_URL = 'https://firefighter-helper-backend.onrender.com';

// Szybkie statyczne źródła wersji z GitHuba (<0.5s, bez cold-startu Render)
const STATIC_GITHUB_VERSION_URLS = [
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/main3/frontend/assets/app-version.json',
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/main/frontend/assets/app-version.json',
  'https://raw.githubusercontent.com/fcraptor/FireFighterHelper-1.2/master/frontend/assets/app-version.json',
];

const STATIC_VERSION_TIMEOUT = 6000; // 6s dla statycznego JSON
const BACKEND_VERSION_TIMEOUT = 60000; // 60s w tle — wystarcza na wybudzenie darmowego Render

interface VersionEndpointCandidate {
  url: string;
  timeout: number;
}

const getConfiguredBackendUpdateUrl = (): string => {
  const extra = Constants.expoConfig?.extra as { appUpdateCheckUrl?: string } | undefined;
  const configuredUrl = extra?.appUpdateCheckUrl?.trim();
  const envUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();

  if (configuredUrl && !configuredUrl.includes('example.com')) {
    return configuredUrl;
  }

  const backendUrl = envUrl || DEFAULT_PUBLIC_BACKEND_URL;
  return `${backendUrl.replace(/\/+$/, '')}/api/app-version`;
};

const getVersionCheckCandidates = (includeBackendFallback: boolean = true): VersionEndpointCandidate[] => {
  const candidates: VersionEndpointCandidate[] = [];
  const seen = new Set<string>();

  const pushUnique = (url: string | undefined, timeout: number) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    candidates.push({ url, timeout });
  };

  for (const staticUrl of STATIC_GITHUB_VERSION_URLS) {
    pushUnique(staticUrl, STATIC_VERSION_TIMEOUT);
  }

  if (includeBackendFallback) {
    pushUnique(getConfiguredBackendUpdateUrl(), BACKEND_VERSION_TIMEOUT);
  }
  return candidates;
};

const parseVersion = (value: unknown): { parts: number[]; isPreRelease: boolean } => {
  const raw = String(value ?? '').trim().replace(/^v/i, '');
  if (!raw) {
    return { parts: [0], isPreRelease: false };
  }

  const [corePart, preReleasePart] = raw.split('-', 2);
  const parts = corePart
    .split(/[._]/)
    .map((segment) => Number.parseInt(segment.replace(/\D/g, ''), 10) || 0);

  return {
    parts: parts.length ? parts : [0],
    isPreRelease: Boolean(preReleasePart && preReleasePart.trim().length > 0),
  };
};

export const compareVersions = (currentVersion: string, latestVersion: string): number => {
  const current = parseVersion(currentVersion);
  const latest = parseVersion(latestVersion);
  const maxLength = Math.max(current.parts.length, latest.parts.length);

  for (let index = 0; index < maxLength; index += 1) {
    const currentPart = current.parts[index] ?? 0;
    const latestPart = latest.parts[index] ?? 0;

    if (currentPart === latestPart) {
      continue;
    }

    return currentPart > latestPart ? 1 : -1;
  }

  if (current.isPreRelease !== latest.isPreRelease) {
    return current.isPreRelease ? -1 : 1;
  }

  return 0;
};

export const getCurrentAppVersion = (): string => {
  return Constants.expoConfig?.version ?? '0.0.0';
};

export const fetchLatestAppVersion = async (options?: {
  includeBackendFallback?: boolean;
}): Promise<AppVersionPayload | null> => {
  try {
    const networkState = await NetInfo.fetch();
    const isOnline = Boolean(networkState.isConnected) && networkState.isInternetReachable !== false;
    if (!isOnline) {
      return null;
    }
  } catch {
    // Kontynuuj, jeśli NetInfo niedostępny
  }

  const candidates = getVersionCheckCandidates(options?.includeBackendFallback ?? true);
  const cacheBuster = Date.now();

  for (const candidate of candidates) {
    try {
      const separator = candidate.url.includes('?') ? '&' : '?';
      const requestUrl = `${candidate.url}${separator}t=${cacheBuster}`;
      const response = await axios.get<AppVersionPayload>(requestUrl, {
        timeout: candidate.timeout,
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
        validateStatus: (status) => status >= 200 && status < 300,
      });

      const rawVersion =
        response.data?.version ?? response.data?.latestVersion ?? response.data?.appVersion;
      const version = rawVersion != null ? String(rawVersion).trim() : '';
      if (!version || version === '0.0.0') {
        continue;
      }

      return {
        ...response.data,
        version,
        message:
          response.data?.message ||
          `Dostępna jest nowa wersja aplikacji ${version}. Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek.`,
        storeUrl: response.data?.storeUrl || DEFAULT_STORE_URL,
      };
    } catch {
      // Spróbuj kolejnego źródła (np. Render fallback)
    }
  }

  return null;
};

export const openPlayStore = async (storeUrl?: string): Promise<void> => {
  const packageName = 'com.firefighter.helper';
  const marketUrl = `market://details?id=${packageName}`;
  const fallbackUrl = storeUrl?.trim() || `https://play.google.com/store/apps/details?id=${packageName}`;

  try {
    if (Platform.OS === 'android') {
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : fallbackUrl);
      return;
    }

    await Linking.openURL(fallbackUrl);
  } catch {
    try {
      await Linking.openURL(fallbackUrl);
    } catch {
      // App usage can continue even if no browser or store app is available.
    }
  }
};
