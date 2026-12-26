import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform, Vibration } from 'react-native';
import { Rota, AppTemplate } from '../types/air-management';
import { APP_TEMPLATE_STORAGE_KEY, createDefaultTemplate, createStandardRota, createRitRota, getForecast, getRotaPressureModel, PAL } from '../utils/air-management';
import { devError, devLog } from '../utils/devLog';

// Próg alertu 170 bar
const LOW_PRESSURE_ALERT_THRESHOLD = 170;
// Próg alarmu 50 bar
const ALARM_THRESHOLD = PAL; // 50 bar

// Klucz do przechowywania ID zaplanowanych powiadomień
const SCHEDULED_NOTIFICATIONS_KEY = '@firefighter_scheduled_notifications';

interface ScheduledNotification {
  rotaId: string;
  notificationId: string;
  type: '170bar' | '50bar';
  scheduledFor: number;
}

interface AirManagementState {
  rotas: Rota[];
  actionStartTimestamp: number;
  nextStandardOrder: number;
  nextRitOrder: number;
  loading: boolean;
  actionTimeRunning: boolean;
}

interface AirManagementContextType extends AirManagementState {
  now: number;
  updateRota: (rotaId: string, updater: (rota: Rota) => Rota) => void;
  setRotas: React.Dispatch<React.SetStateAction<Rota[]>>;
  addRota: () => void;
  activateRit: () => void;
  clearAllData: () => Promise<void>;
  startActionTime: () => void;
  resetLowPressureAlert: (rotaId: string) => void;
  rotasWithLowPressureAlert: string[];
  // Planowanie i anulowanie powiadomień dla roty
  scheduleRotaNotifications: (rota: Rota) => Promise<void>;
  cancelRotaNotifications: (rotaId: string) => Promise<void>;
}

const AirManagementContext = createContext<AirManagementContextType | null>(null);

// Konfiguracja kanału powiadomień Android o wysokim priorytecie
// Zwraca Promise aby można było czekać na utworzenie kanału
async function setupNotificationChannel(): Promise<void> {
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('air-management-alerts', {
        name: 'Alerty zarządzania powietrzem',
        description: 'Krytyczne alerty ciśnienia powietrza dla strażaków',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500],
        lightColor: '#FF0000',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        bypassDnd: true,
        sound: 'default',
        enableVibrate: true,
        enableLights: true,
        showBadge: true,
      });
      devLog('[NOTIFICATIONS] Android channel created successfully');
    } catch (err) {
      devError('[NOTIFICATIONS] Failed to create Android channel:', err);
    }
  }
}

// Kolejka serializująca operacje na zaplanowanych powiadomieniach i AsyncStorage
// Eliminuje wyścigi przy równoczesnym planowaniu/anulowaniu dla tej samej roty.
let notificationOpsQueue: Promise<void> = Promise.resolve();

function enqueueNotificationOp<T>(operation: () => Promise<T>): Promise<T> {
  const run = notificationOpsQueue.then(operation, operation);
  notificationOpsQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

// Funkcja do anulowania zaplanowanych powiadomień dla roty (wszystkich lub konkretnego typu)
async function cancelScheduledNotificationsForRotaInternal(
  rotaId: string,
  type?: ScheduledNotification['type'],
): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(SCHEDULED_NOTIFICATIONS_KEY);
    const scheduled: ScheduledNotification[] = stored ? JSON.parse(stored) : [];

    const matches = (n: ScheduledNotification) =>
      n.rotaId === rotaId && (type ? n.type === type : true);

    const toCancel = scheduled.filter(matches);
    const remaining = scheduled.filter((n) => !matches(n));

    for (const notification of toCancel) {
      try {
        await Notifications.cancelScheduledNotificationAsync(notification.notificationId);
      } catch {}
    }

    await AsyncStorage.setItem(SCHEDULED_NOTIFICATIONS_KEY, JSON.stringify(remaining));
  } catch {}
}

// Funkcja do zapisywania zaplanowanego powiadomienia (wywoływana wewnątrz kolejki)
async function saveScheduledNotificationInternal(notification: ScheduledNotification): Promise<void> {
  try {
    const stored = await AsyncStorage.getItem(SCHEDULED_NOTIFICATIONS_KEY);
    const scheduled: ScheduledNotification[] = stored ? JSON.parse(stored) : [];
    scheduled.push(notification);
    await AsyncStorage.setItem(SCHEDULED_NOTIFICATIONS_KEY, JSON.stringify(scheduled));
  } catch {}
}

function cancelScheduledNotificationsForRota(
  rotaId: string,
  type?: ScheduledNotification['type'],
): Promise<void> {
  return enqueueNotificationOp(() => cancelScheduledNotificationsForRotaInternal(rotaId, type));
}

// Bezpieczne planowanie powiadomienia z opóźnieniem (bez wymagania SCHEDULE_EXACT_ALARM na Android 14+):
// próbuje DATE trigger, a w razie błędu uprawnień/systemu spada na TIME_INTERVAL.
async function scheduleDelayedNotificationSafely(
  content: Notifications.NotificationContentInput,
  secondsUntil: number,
  targetDate: Date,
): Promise<string> {
  const dateTrigger: Notifications.NotificationTriggerInput =
    Platform.OS === 'android'
      ? {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: targetDate,
          channelId: 'air-management-alerts',
        }
      : {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: targetDate,
        };

  try {
    return await Notifications.scheduleNotificationAsync({
      content,
      trigger: dateTrigger,
    });
  } catch (dateErr) {
    devError('[NOTIFICATIONS] DATE trigger failed, falling back to TIME_INTERVAL:', dateErr);
    const intervalTrigger: Notifications.NotificationTriggerInput =
      Platform.OS === 'android'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(5, Math.floor(secondsUntil)),
            channelId: 'air-management-alerts',
          }
        : {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(5, Math.floor(secondsUntil)),
          };

    return Notifications.scheduleNotificationAsync({
      content,
      trigger: intervalTrigger,
    });
  }
}

export function AirManagementProvider({ children }: { children: React.ReactNode }) {
  const [now, setNow] = useState(Date.now());
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [actionStartTimestamp, setActionStartTimestamp] = useState(Date.now());
  const [nextStandardOrder, setNextStandardOrder] = useState(2);
  const [nextRitOrder, setNextRitOrder] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionTimeRunning, setActionTimeRunning] = useState(false);
  
  const notifiedRotaIdsRef = useRef<string[]>([]);
  const lowPressureNotifiedRef = useRef<Set<string>>(new Set());
  const [rotasWithLowPressureAlert, setRotasWithLowPressureAlert] = useState<string[]>([]);
  const notificationChannelReady = useRef<boolean>(false);

  // Setup notifications - MUSI być przed planowaniem powiadomień
  useEffect(() => {
    const initNotifications = async () => {
      if (Platform.OS === 'web') return;
      try {
        // 1. Ustaw handler
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldPlaySound: true,
            shouldSetBadge: true,
            shouldShowBanner: true,
            shouldShowList: true,
            priority: Notifications.AndroidNotificationPriority.MAX,
          }),
        });

        // 2. Utwórz kanał Android (PRZED planowaniem powiadomień)
        await setupNotificationChannel();
        notificationChannelReady.current = true;

        // 3. Poproś o uprawnienia
        const { status } = await Notifications.requestPermissionsAsync();
        devLog('[NOTIFICATIONS] Permission status:', status);
      } catch (err) {
        devError('[NOTIFICATIONS] Initialization failed:', err);
      }
    };

    initNotifications();
  }, []);

  // Timer — działa wyłącznie gdy aktywny jest czas akcji lub co najmniej jedna rota (oszczędność baterii)
  const hasActiveRota = rotas.some((r) => r.state === 'active');
  useEffect(() => {
    if (!actionTimeRunning && !hasActiveRota) {
      return;
    }
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [actionTimeRunning, hasActiveRota]);

  // Load saved data
  useEffect(() => {
    const loadTemplate = async () => {
      try {
        const storedTemplate = await AsyncStorage.getItem(APP_TEMPLATE_STORAGE_KEY);
        if (storedTemplate) {
          const parsedTemplate = JSON.parse(storedTemplate) as AppTemplate & { actionTimeRunning?: boolean };
          const nextRotas = parsedTemplate.rotas?.length ? parsedTemplate.rotas : createDefaultTemplate().rotas;
          setRotas(nextRotas);
          setActionStartTimestamp(parsedTemplate.actionStartTimestamp || Date.now());
          setActionTimeRunning(parsedTemplate.actionTimeRunning ?? false);
          setNextStandardOrder(Math.max(2, ...nextRotas.filter((rota) => rota.kind === 'standard').map((rota) => rota.displayOrder + 1)));
          setNextRitOrder(Math.max(1, ...nextRotas.filter((rota) => rota.kind === 'rit').map((rota) => rota.displayOrder + 1)));
        } else {
          const template = createDefaultTemplate();
          await AsyncStorage.setItem(APP_TEMPLATE_STORAGE_KEY, JSON.stringify({ ...template, actionTimeRunning: false }));
          setRotas(template.rotas);
          setActionStartTimestamp(template.actionStartTimestamp);
          setActionTimeRunning(false);
          setNextStandardOrder(2);
          setNextRitOrder(1);
        }
      } catch {
        const template = createDefaultTemplate();
        setRotas(template.rotas);
        setActionStartTimestamp(template.actionStartTimestamp);
        setActionTimeRunning(false);
        setNextStandardOrder(2);
        setNextRitOrder(1);
      } finally {
        setLoading(false);
      }
    };

    loadTemplate();
  }, []);

  // Save data
  useEffect(() => {
    if (!loading) {
      const saveTemplate = async () => {
        try {
          const template = {
            version: '1.0.0',
            createdAt: Date.now(),
            actionStartTimestamp,
            actionTimeRunning,
            rotas,
          };
          await AsyncStorage.setItem(APP_TEMPLATE_STORAGE_KEY, JSON.stringify(template));
        } catch {}
      };
      saveTemplate();
    }
  }, [rotas, actionStartTimestamp, actionTimeRunning, loading]);

  // Funkcja do planowania powiadomień dla roty (spójna z getForecast i uwzględniająca lastControl)
  const scheduleRotaNotifications = useCallback(async (rota: Rota) => {
    if (Platform.OS === 'web') return;
    if (rota.state !== 'active' || !rota.entryTimestamp) return;

    await enqueueNotificationOp(async () => {
      // Anuluj poprzednie powiadomienia dla tej roty (oba typy, bo przeplanowujemy komplet)
      await cancelScheduledNotificationsForRotaInternal(rota.id);

      const currentNow = Date.now();
      const model = getRotaPressureModel(rota, currentNow);
      if (!model) return;

      const { estimatedPressure: estimatedCurrentPressure, consumptionRateBarPerMin: consumptionRate } = model;

      devLog(`[AIR] Scheduling notifications for ${rota.label}:`);
      devLog(`  - Base: ${rota.lastControl ? `control ${rota.lastControl.pressure} bar` : `initial ${rota.selectedPressure} bar`}`);
      devLog(`  - Consumption rate: ${consumptionRate.toFixed(2)} bar/min`);
      devLog(`  - Estimated pressure now: ${estimatedCurrentPressure.toFixed(1)} bar`);

      // 1. Powiadomienie 170 bar - tylko jeśli jeszcze nie było wysłane
      if (estimatedCurrentPressure <= LOW_PRESSURE_ALERT_THRESHOLD) {
        if (!rota.lowPressureAlertShown && !lowPressureNotifiedRef.current.has(rota.id)) {
          // Oznacz synchronicznie przed await, aby pętla 1s nie zdublowała alertu
          lowPressureNotifiedRef.current.add(rota.id);
          setRotasWithLowPressureAlert((prev) => (prev.includes(rota.id) ? prev : [...prev, rota.id]));
          setRotas((currentRotas) =>
            currentRotas.map((r) =>
              r.id === rota.id ? { ...r, lowPressureAlertShown: true } : r,
            ),
          );
          devLog(`  ⚡ 170bar: sending immediately (already at ${estimatedCurrentPressure.toFixed(0)} bar)`);
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: '⚠️ Sprawdź ciśnienie!',
                body: `${rota.label} - ciśnienie spadło do ${Math.round(estimatedCurrentPressure)} bar`,
                sound: 'default',
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: { rotaId: rota.id, type: '170bar' },
              },
              trigger: Platform.OS === 'android'
                ? { channelId: 'air-management-alerts' }
                : null,
            });
          } catch (err) {
            devError('  ✗ Failed to send immediate 170bar notification:', err);
          }
        } else {
          devLog(`  - 170bar: already notified, skipping`);
        }
      } else {
        const minutesTo170 = (estimatedCurrentPressure - LOW_PRESSURE_ALERT_THRESHOLD) / consumptionRate;
        const secondsUntil170 = Math.max(5, Math.floor(minutesTo170 * 60));

        devLog(`  → 170bar in ${minutesTo170.toFixed(1)} min (${secondsUntil170}s)`);

        try {
          const targetDate = new Date(currentNow + secondsUntil170 * 1000);
          const notificationId = await scheduleDelayedNotificationSafely(
            {
              title: '⚠️ Sprawdź ciśnienie!',
              body: `${rota.label} - szacowane ciśnienie: 170 bar`,
              sound: 'default',
              priority: Notifications.AndroidNotificationPriority.MAX,
              data: { rotaId: rota.id, type: '170bar' },
            },
            secondsUntil170,
            targetDate,
          );

          await saveScheduledNotificationInternal({
            rotaId: rota.id,
            notificationId,
            type: '170bar',
            scheduledFor: targetDate.getTime(),
          });

          devLog(`  ✓ 170bar scheduled for ${targetDate.toLocaleTimeString()}`);
        } catch (err) {
          devError('  ✗ Failed to schedule 170bar notification:', err);
        }
      }

      // 2. Powiadomienie 50 bar (alarm)
      if (estimatedCurrentPressure <= ALARM_THRESHOLD) {
        if (!notifiedRotaIdsRef.current.includes(rota.id)) {
          notifiedRotaIdsRef.current = [...notifiedRotaIdsRef.current, rota.id];
          devLog(`  ⚡ 50bar ALARM: sending immediately (already at ${estimatedCurrentPressure.toFixed(0)} bar)`);
          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: '🚨 ALARM ROTY!',
                body: `${rota.label} - ciśnienie ${Math.round(estimatedCurrentPressure)} bar!`,
                sound: 'default',
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: { rotaId: rota.id, type: '50bar' },
              },
              trigger: Platform.OS === 'android'
                ? { channelId: 'air-management-alerts' }
                : null,
            });
          } catch (err) {
            devError('  ✗ Failed to send immediate 50bar notification:', err);
          }
        }
      } else {
        notifiedRotaIdsRef.current = notifiedRotaIdsRef.current.filter((id) => id !== rota.id);
        const minutesTo50 = (estimatedCurrentPressure - ALARM_THRESHOLD) / consumptionRate;
        const secondsUntil50 = Math.max(5, Math.floor(minutesTo50 * 60));

        devLog(`  → 50bar in ${minutesTo50.toFixed(1)} min (${secondsUntil50}s)`);

        try {
          const targetDate = new Date(currentNow + secondsUntil50 * 1000);
          const notificationId = await scheduleDelayedNotificationSafely(
            {
              title: '🚨 ALARM ROTY!',
              body: `${rota.label} - ciśnienie osiągnęło 50 bar!`,
              sound: 'default',
              priority: Notifications.AndroidNotificationPriority.MAX,
              data: { rotaId: rota.id, type: '50bar' },
            },
            secondsUntil50,
            targetDate,
          );

          await saveScheduledNotificationInternal({
            rotaId: rota.id,
            notificationId,
            type: '50bar',
            scheduledFor: targetDate.getTime(),
          });

          devLog(`  ✓ 50bar scheduled for ${targetDate.toLocaleTimeString()}`);
        } catch (err) {
          devError('  ✗ Failed to schedule 50bar notification:', err);
        }
      }
    });
  }, []);

  // Anulowanie powiadomień oraz czyszczenie stanu alertów przy wyjściu lub usunięciu roty
  const cancelRotaNotifications = useCallback(async (rotaId: string) => {
    lowPressureNotifiedRef.current.delete(rotaId);
    notifiedRotaIdsRef.current = notifiedRotaIdsRef.current.filter((id) => id !== rotaId);
    setRotasWithLowPressureAlert((prev) => prev.filter((id) => id !== rotaId));

    if (Platform.OS === 'web') return;
    await cancelScheduledNotificationsForRota(rotaId);
  }, []);

  // Monitorowanie na żywo (gdy aplikacja jest aktywna)
  // Wysyła powiadomienie NATYCHMIAST gdy ciśnienie spadnie poniżej progu 170 bar,
  // NIE kasując zaplanowanego w tle alarmu 50 bar.
  useEffect(() => {
    const toNotify: { rota: Rota; estimatedPressure: number }[] = [];
    const newAlertsToAdd: string[] = [];

    for (const rota of rotas) {
      if (rota.state !== 'active') continue;

      const forecast = getForecast(rota, now);
      const estimatedPressure = forecast.estimatedPressureValue;

      if (estimatedPressure === null || estimatedPressure === undefined) continue;

      if (estimatedPressure <= LOW_PRESSURE_ALERT_THRESHOLD) {
        if (!lowPressureNotifiedRef.current.has(rota.id) && !rota.lowPressureAlertShown) {
          // Oznacz synchronicznie PRZED operacjami async, żeby kolejny tick 1s nie zdublował alertu
          lowPressureNotifiedRef.current.add(rota.id);
          toNotify.push({ rota, estimatedPressure });
          newAlertsToAdd.push(rota.id);
        } else if (rota.lowPressureAlertShown && !rotasWithLowPressureAlert.includes(rota.id)) {
          newAlertsToAdd.push(rota.id);
        }
      }
    }

    if (toNotify.length > 0) {
      const notifiedIds = new Set(toNotify.map((item) => item.rota.id));
      setRotas((currentRotas) =>
        currentRotas.map((r) =>
          notifiedIds.has(r.id) ? { ...r, lowPressureAlertShown: true } : r,
        ),
      );
    }

    if (newAlertsToAdd.length > 0) {
      setRotasWithLowPressureAlert((prev) => {
        const combined = new Set([...prev, ...newAlertsToAdd]);
        return Array.from(combined);
      });
    }

    if (toNotify.length > 0 && Platform.OS !== 'web') {
      (async () => {
        for (const { rota, estimatedPressure } of toNotify) {
          Vibration.vibrate([0, 500, 200, 500]);

          // Anuluj WYŁĄCZNIE zaplanowane powiadomienie 170bar — alarm 50bar w tle pozostaje aktywny!
          await cancelScheduledNotificationsForRota(rota.id, '170bar');

          try {
            await Notifications.scheduleNotificationAsync({
              content: {
                title: '⚠️ Sprawdź ciśnienie!',
                body: `${rota.label} - ciśnienie ${Math.round(estimatedPressure)} bar`,
                sound: 'default',
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: { rotaId: rota.id, type: '170bar' },
              },
              trigger: Platform.OS === 'android'
                ? { channelId: 'air-management-alerts' }
                : null,
            });
          } catch (err) {
            devError('Failed to send 170bar notification:', err);
          }
        }
      })();
    }
  }, [now, rotas, rotasWithLowPressureAlert]);

  // Check 50 bar alarm - wysyła powiadomienie NATYCHMIAST gdy ciśnienie spadnie <= 50 bar
  useEffect(() => {
    const activeAlarmRotas = rotas.filter(
      (rota) => rota.state === 'active' && getForecast(rota, now).alarmReached,
    );
    const activeAlarmIds = activeAlarmRotas.map((rota) => rota.id);

    const newlyAlarmed = activeAlarmRotas.filter(
      (rota) => !notifiedRotaIdsRef.current.includes(rota.id),
    );

    // Zaktualizuj ref synchronicznie PRZED await, aby zapobiec duplikatom na kolejnym ticku
    notifiedRotaIdsRef.current = activeAlarmIds;

    if (newlyAlarmed.length > 0 && Platform.OS !== 'web') {
      (async () => {
        for (const rota of newlyAlarmed) {
          Vibration.vibrate([0, 500, 500, 500, 500, 500]);

          // Anuluj zaplanowany alarm 50bar i wyślij natychmiast
          await cancelScheduledNotificationsForRota(rota.id, '50bar');

          try {
            const forecast = getForecast(rota, now);
            await Notifications.scheduleNotificationAsync({
              content: {
                title: '🚨 ALARM ROTY!',
                body: `${rota.label || 'Rota'} - ciśnienie ${Math.round(forecast.estimatedPressureValue ?? PAL)} bar!`,
                sound: 'default',
                priority: Notifications.AndroidNotificationPriority.MAX,
                data: { rotaId: rota.id, type: '50bar' },
              },
              trigger: Platform.OS === 'android'
                ? { channelId: 'air-management-alerts' }
                : null,
            });
          } catch (err) {
            devError('Failed to send 50bar alarm notification:', err);
          }
        }
      })();
    }
  }, [now, rotas]);

  const updateRota = useCallback((rotaId: string, updater: (rota: Rota) => Rota) => {
    setRotas((currentRotas) => currentRotas.map((rota) => (rota.id === rotaId ? updater(rota) : rota)));
  }, []);

  const addRota = useCallback(() => {
    const existingStandard = rotas.filter((r) => r.kind === 'standard');
    if (existingStandard.length >= 30) return false;
    const usedOrders = new Set(existingStandard.map((r) => r.displayOrder));
    let nextOrder = 1;
    while (usedOrders.has(nextOrder) && nextOrder <= 30) {
      nextOrder += 1;
    }
    if (nextOrder > 30) return false;
    setRotas((currentRotas) => [...currentRotas, createStandardRota(nextOrder)]);
    setNextStandardOrder(nextOrder + 1);
    return true;
  }, [rotas]);

  const activateRit = useCallback(() => {
    const existingRit = rotas.filter((r) => r.kind === 'rit');
    if (existingRit.length >= 3) return false;
    const usedOrders = new Set(existingRit.map((r) => r.displayOrder));
    let nextOrder = 1;
    while (usedOrders.has(nextOrder) && nextOrder <= 3) {
      nextOrder += 1;
    }
    if (nextOrder > 3) return false;
    setRotas((currentRotas) => [...currentRotas, createRitRota(nextOrder)]);
    setNextRitOrder(nextOrder + 1);
    return true;
  }, [rotas]);

  const startActionTime = useCallback(() => {
    const newTimestamp = Date.now();
    setActionStartTimestamp(newTimestamp);
    setActionTimeRunning(true);
  }, []);

  const resetLowPressureAlert = useCallback((rotaId: string) => {
    setRotasWithLowPressureAlert((prev) => prev.filter((id) => id !== rotaId));
    lowPressureNotifiedRef.current.delete(rotaId);
    setRotas((currentRotas) =>
      currentRotas.map((rota) =>
        rota.id === rotaId ? { ...rota, lowPressureAlertShown: false } : rota
      )
    );
  }, []);

  const clearAllData = useCallback(async () => {
    // Anuluj wszystkie zaplanowane powiadomienia w kolejce
    if (Platform.OS !== 'web') {
      await enqueueNotificationOp(async () => {
        try {
          const stored = await AsyncStorage.getItem(SCHEDULED_NOTIFICATIONS_KEY);
          const scheduled: ScheduledNotification[] = stored ? JSON.parse(stored) : [];
          for (const notification of scheduled) {
            try {
              await Notifications.cancelScheduledNotificationAsync(notification.notificationId);
            } catch {}
          }
          await AsyncStorage.removeItem(SCHEDULED_NOTIFICATIONS_KEY);
        } catch {}
      });
    }

    const template = createDefaultTemplate();
    setRotas(template.rotas);
    setActionStartTimestamp(template.actionStartTimestamp);
    setNextStandardOrder(2);
    setNextRitOrder(1);
    setActionTimeRunning(false);
    setRotasWithLowPressureAlert([]);
    notifiedRotaIdsRef.current = [];
    lowPressureNotifiedRef.current.clear();
    await AsyncStorage.setItem(APP_TEMPLATE_STORAGE_KEY, JSON.stringify({ ...template, actionTimeRunning: false }));
  }, []);

  return (
    <AirManagementContext.Provider
      value={{
        now,
        rotas,
        actionStartTimestamp,
        nextStandardOrder,
        nextRitOrder,
        loading,
        actionTimeRunning,
        updateRota,
        setRotas,
        addRota,
        activateRit,
        clearAllData,
        startActionTime,
        resetLowPressureAlert,
        rotasWithLowPressureAlert,
        scheduleRotaNotifications,
        cancelRotaNotifications,
      }}
    >
      {children}
    </AirManagementContext.Provider>
  );
}

export function useAirManagement() {
  const context = useContext(AirManagementContext);
  if (!context) {
    throw new Error('useAirManagement must be used within AirManagementProvider');
  }
  return context;
}
