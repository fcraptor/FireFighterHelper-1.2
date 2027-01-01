import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AgeGroupRoman,
  FitnessFirstTrialType,
  FitnessGender,
  FitnessGradeValue,
  FitnessServiceType,
} from '../constants/pspFitnessTables';
import { devError } from '../utils/devLog';

const FITNESS_HISTORY_KEY = '@firefighter_psp_fitness_history_v1';
const FITNESS_PROFILE_KEY = '@firefighter_psp_fitness_profile_v1';
const MAX_FITNESS_HISTORY_ITEMS = 100;

export interface PspFitnessProfile {
  gender: FitnessGender;
  serviceType: FitnessServiceType;
  age: number;
}

export interface PspFitnessHistoryItem {
  id: string;
  savedAt: number;
  gender: FitnessGender;
  serviceType: FitnessServiceType;
  age: number;
  ageGroupRoman: AgeGroupRoman;
  preferencePoints: number;
  firstTrialType: FitnessFirstTrialType;
  trial1ValueLabel: string;
  trial1Points: number;
  trial2ValueLabel: string;
  trial2Points: number;
  trial3ValueLabel: string;
  trial3Points: number;
  rawAverage: number;
  totalExact: number;
  totalRounded: number;
  grade: FitnessGradeValue;
  gradeLabel: string;
  passed: boolean;
}

export async function loadPspFitnessProfile(): Promise<PspFitnessProfile | null> {
  try {
    const raw = await AsyncStorage.getItem(FITNESS_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PspFitnessProfile>;
    if (
      (parsed.gender !== 'male' && parsed.gender !== 'female') ||
      (parsed.serviceType !== 'combat' && parsed.serviceType !== 'other') ||
      typeof parsed.age !== 'number' ||
      !Number.isFinite(parsed.age)
    ) {
      return null;
    }
    return {
      gender: parsed.gender,
      serviceType: parsed.serviceType,
      age: Math.max(18, Math.min(80, Math.floor(parsed.age))),
    };
  } catch (error) {
    devError('[PspFitness] Failed to load profile:', error);
    return null;
  }
}

export async function savePspFitnessProfile(profile: PspFitnessProfile): Promise<void> {
  try {
    await AsyncStorage.setItem(FITNESS_PROFILE_KEY, JSON.stringify(profile));
  } catch (error) {
    devError('[PspFitness] Failed to save profile:', error);
  }
}

export async function loadPspFitnessHistory(): Promise<PspFitnessHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(FITNESS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as PspFitnessHistoryItem[])
      .filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.savedAt === 'number',
      )
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch (error) {
    devError('[PspFitness] Failed to load history:', error);
    return [];
  }
}

export async function savePspFitnessHistoryItem(
  entry: Omit<PspFitnessHistoryItem, 'id'>,
): Promise<PspFitnessHistoryItem> {
  const newItem: PspFitnessHistoryItem = {
    ...entry,
    id: `psp-fit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };
  try {
    const existing = await loadPspFitnessHistory();
    const updated = [newItem, ...existing].slice(0, MAX_FITNESS_HISTORY_ITEMS);
    await AsyncStorage.setItem(FITNESS_HISTORY_KEY, JSON.stringify(updated));
  } catch (error) {
    devError('[PspFitness] Failed to save history item:', error);
  }
  return newItem;
}

export async function deletePspFitnessHistoryItem(
  id: string,
): Promise<PspFitnessHistoryItem[]> {
  try {
    const existing = await loadPspFitnessHistory();
    const updated = existing.filter((item) => item.id !== id);
    await AsyncStorage.setItem(FITNESS_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch (error) {
    devError('[PspFitness] Failed to delete history item:', error);
    return loadPspFitnessHistory();
  }
}

export async function clearPspFitnessHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(FITNESS_HISTORY_KEY);
  } catch (error) {
    devError('[PspFitness] Failed to clear history:', error);
  }
}
