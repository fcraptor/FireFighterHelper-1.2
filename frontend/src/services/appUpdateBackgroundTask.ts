import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { devLog, devWarn } from '../utils/devLog';
import {
  compareVersions,
  fetchLatestAppVersion,
  getCurrentAppVersion,
  openPlayStore,
} from './appUpdateService';

export const APP_UPDATE_BACKGROUND_TASK = 'app-update-background-check';
export const APP_UPDATE_NOTIFICATION_CHANNEL = 'app-updates';
const LAST_NOTIFIED_VERSION_KEY = '@app-update/last-notified-version';
const BACKGROUND_CHECK_INTERVAL_MINUTES = 360; // min. co 6 godzin

export type AppUpdateNotificationData = {
  type: 'app-update';
  version: string;
  storeUrl?: string;
};

let lastHandledNotificationId: string | null = null;

export const ensureAppUpdateNotificationChannel = async (): Promise<void> => {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(APP_UPDATE_NOTIFICATION_CHANNEL, {
      name: 'Aktualizacje aplikacji',
      description: 'Powiadomienia o nowej wersji FireFighter Helper w Sklepie Play',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      enableVibrate: true,
      showBadge: true,
    });
  } catch (err) {
    devWarn('[AppUpdateBG] Failed to setup notification channel:', err);
  }
};

export const markAppUpdateVersionNotified = async (version: string): Promise<void> => {
  const clean = version.trim();
  if (!clean) return;
  try {
    const prev = await AsyncStorage.getItem(LAST_NOTIFIED_VERSION_KEY);
    if (!prev || compareVersions(prev, clean) < 0) {
      await AsyncStorage.setItem(LAST_NOTIFIED_VERSION_KEY, clean);
    }
  } catch {
    // Bez wpływu na działanie aplikacji
  }
};

export const checkAndNotifyAppUpdateInBackground = async (): Promise<BackgroundTask.BackgroundTaskResult> => {
  try {
    if (Platform.OS === 'web') {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const latestPayload = await fetchLatestAppVersion({ includeBackendFallback: false });
    if (!latestPayload?.version) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const currentVersion = getCurrentAppVersion();
    const targetVersion = latestPayload.version;
    if (compareVersions(currentVersion, targetVersion) >= 0) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    const lastNotifiedVersion = await AsyncStorage.getItem(LAST_NOTIFIED_VERSION_KEY);
    if (lastNotifiedVersion && compareVersions(lastNotifiedVersion, targetVersion) >= 0) {
      return BackgroundTask.BackgroundTaskResult.Success;
    }

    await ensureAppUpdateNotificationChannel();

    const data: AppUpdateNotificationData = {
      type: 'app-update',
      version: targetVersion,
      storeUrl: latestPayload.storeUrl,
    };

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Nowa wersja FireFighter Helper',
        body: `Dostępna jest aktualizacja ${targetVersion} w Sklepie Play. Dotknij, aby zaktualizować.`,
        sound: 'default',
        data,
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: APP_UPDATE_NOTIFICATION_CHANNEL }
          : null,
    });

    await AsyncStorage.setItem(LAST_NOTIFIED_VERSION_KEY, targetVersion);
    devLog('[AppUpdateBG] Sent status-bar update notification for version:', targetVersion);
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch (err) {
    devWarn('[AppUpdateBG] Background update check failed:', err);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
};

// Zadanie w tle MUSI być zdefiniowane w zasięgu globalnym (poza komponentami React)
if (Platform.OS !== 'web') {
  try {
    if (
      typeof TaskManager.defineTask === 'function' &&
      !TaskManager.isTaskDefined(APP_UPDATE_BACKGROUND_TASK)
    ) {
      TaskManager.defineTask(APP_UPDATE_BACKGROUND_TASK, async () => {
        return checkAndNotifyAppUpdateInBackground();
      });
    }
  } catch (err) {
    devWarn('[AppUpdateBG] Could not define background task:', err);
  }
}

export const registerAppUpdateBackgroundCheck = async (): Promise<void> => {
  if (Platform.OS === 'web') return;

  await ensureAppUpdateNotificationChannel();

  try {
    const taskManagerAvailable = await TaskManager.isAvailableAsync();
    if (!taskManagerAvailable) return;

    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
      return;
    }

    const alreadyRegistered = await TaskManager.isTaskRegisteredAsync(APP_UPDATE_BACKGROUND_TASK);
    if (!alreadyRegistered) {
      await BackgroundTask.registerTaskAsync(APP_UPDATE_BACKGROUND_TASK, {
        minimumInterval: BACKGROUND_CHECK_INTERVAL_MINUTES,
      });
      devLog('[AppUpdateBG] Registered periodic background update check');
    }
  } catch (err) {
    // Bezpieczne obejście np. dla starszego dev-clienta przed ponownym buildem natywnym
    devWarn('[AppUpdateBG] Failed to register background task:', err);
  }
};

export const handleAppUpdateNotificationResponse = async (
  response: Notifications.NotificationResponse | null,
): Promise<boolean> => {
  if (!response) return false;
  const notificationId = response.notification.request.identifier;
  if (notificationId && notificationId === lastHandledNotificationId) {
    return false;
  }

  const rawData = response.notification.request.content.data as
    | Partial<AppUpdateNotificationData>
    | undefined;
  if (rawData?.type !== 'app-update') {
    return false;
  }

  lastHandledNotificationId = notificationId || null;
  await openPlayStore(typeof rawData.storeUrl === 'string' ? rawData.storeUrl : undefined);
  return true;
};
