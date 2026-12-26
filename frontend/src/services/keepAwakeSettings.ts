import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { devError } from '../utils/devLog';

const KEEP_AWAKE_ACTION_KEY = '@firefighter_keep_awake_action_v1';

type Listener = (enabled: boolean) => void;
const listeners = new Set<Listener>();
let cachedValue: boolean | null = null;

export async function loadKeepAwakeEnabled(): Promise<boolean> {
  if (cachedValue !== null) return cachedValue;
  try {
    const raw = await AsyncStorage.getItem(KEEP_AWAKE_ACTION_KEY);
    cachedValue = raw === 'true';
    return cachedValue;
  } catch {
    return false;
  }
}

export async function saveKeepAwakeEnabled(enabled: boolean): Promise<void> {
  cachedValue = enabled;
  listeners.forEach((listener) => listener(enabled));
  try {
    await AsyncStorage.setItem(KEEP_AWAKE_ACTION_KEY, enabled ? 'true' : 'false');
  } catch (error) {
    devError('Error saving keep-awake setting:', error);
  }
}

export function subscribeKeepAwakeEnabled(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Keeps the device screen awake while the calling screen is focused,
 * if the user enabled "Nie wygaszaj ekranu w trakcie akcji" in Settings.
 */
export function useActionKeepAwake(tag: string): void {
  const [enabled, setEnabled] = useState<boolean>(cachedValue ?? false);

  useEffect(() => {
    let active = true;
    loadKeepAwakeEnabled().then((val) => {
      if (active) setEnabled(val);
    });
    const unsubscribe = subscribeKeepAwakeEnabled((nextVal) => {
      if (active) setEnabled(nextVal);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!enabled || Platform.OS === 'web') {
        return;
      }

      let cancelled = false;
      activateKeepAwakeAsync(tag).catch(() => {
        // Ignore platform errors (e.g. unsupported environment)
      });

      return () => {
        if (!cancelled) {
          cancelled = true;
          deactivateKeepAwake(tag).catch(() => {});
        }
      };
    }, [enabled, tag]),
  );
}
