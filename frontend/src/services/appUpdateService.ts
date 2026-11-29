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

const getConfiguredUpdateUrl = (): string | undefined => {
  const extra = Constants.expoConfig?.extra as { appUpdateCheckUrl?: string } | undefined;
  const configuredUrl = extra?.appUpdateCheckUrl?.trim();
  const envUrl = process.env.EXPO_PUBLIC_BACKEND_URL?.trim();

  if (configuredUrl && !configuredUrl.includes('example.com')) {
    return configuredUrl;
  }

  const backendUrl = envUrl || DEFAULT_PUBLIC_BACKEND_URL;
  return `${backendUrl.replace(/\/+$/, '')}/api/app-version`;
};

const normalizeVersion = (value: string): number[] => {
  const cleanValue = value.trim().replace(/^v/i, '');
  if (!cleanValue) {
    return [0];
  }

  return cleanValue
    .split(/[._-]/)
    .map((segment) => Number.parseInt(segment.replace(/\D/g, ''), 10) || 0);
};

export const compareVersions = (currentVersion: string, latestVersion: string): number => {
  const current = normalizeVersion(currentVersion);
  const latest = normalizeVersion(latestVersion);
  const maxLength = Math.max(current.length, latest.length);

  for (let index = 0; index < maxLength; index += 1) {
    const currentPart = current[index] ?? 0;
    const latestPart = latest[index] ?? 0;

    if (currentPart === latestPart) {
      continue;
    }

    return currentPart > latestPart ? 1 : -1;
  }

  return 0;
};

export const getCurrentAppVersion = (): string => {
  return Constants.expoConfig?.version ?? '0.0.0';
};

export const fetchLatestAppVersion = async (): Promise<AppVersionPayload | null> => {
  const endpoint = getConfiguredUpdateUrl();
  if (!endpoint) {
    return null;
  }

  try {
    const networkState = await NetInfo.fetch();
    const isOnline = Boolean(networkState.isConnected) && networkState.isInternetReachable !== false;
    if (!isOnline) {
      return null;
    }

    const response = await axios.get<AppVersionPayload>(endpoint, {
      timeout: 5000,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    const version = response.data?.version ?? response.data?.latestVersion ?? response.data?.appVersion;
    if (!version) {
      return null;
    }

    return {
      ...response.data,
      version,
      message:
        response.data?.message ||
        `Dostępna jest nowa wersja aplikacji ${version}. Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek.`,
      storeUrl: response.data?.storeUrl || DEFAULT_STORE_URL,
    };
  } catch (error) {
    return null;
  }
};

export const openPlayStore = async (storeUrl?: string): Promise<void> => {
  const packageName = Constants.expoConfig?.android?.package ?? 'com.firefighter.helper';
  const marketUrl = `market://details?id=${packageName}`;
  const fallbackUrl = storeUrl?.trim() || `https://play.google.com/store/apps/details?id=${packageName}`;

  try {
    if (Platform.OS === 'android') {
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : fallbackUrl);
      return;
    }

    await Linking.openURL(fallbackUrl);
  } catch (error) {
    try {
      await Linking.openURL(fallbackUrl);
    } catch (fallbackError) {
      // App usage can continue even if no browser or store app is available.
    }
  }
};
