import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  KppAllSavedProgress,
  KppAnswerKeyProgress,
  KppExamHistoryItem,
  KppOptionKey,
  KppStudyMode,
  KppStudySession,
} from '../types/kppTests';
import { devError } from '../utils/devLog';

const LEGACY_STUDY_SESSION_KEY = '@firefighter_kpp_study_session_v1';

const STUDY_SESSION_KEYS: Record<KppStudyMode, string> = {
  sequential: '@firefighter_kpp_study_session_sequential_v2',
  start_from: '@firefighter_kpp_study_session_start_from_v2',
  random: '@firefighter_kpp_study_session_random_v2',
  search: '@firefighter_kpp_study_session_search_v2',
};

const ANSWER_KEY_PROGRESS_KEY = '@firefighter_kpp_answer_key_progress_v1';
const EXAM_HISTORY_KEY = '@firefighter_kpp_exam_history_v1';
const MAX_EXAM_HISTORY_ITEMS = 100;
const VALID_KPP_OPTIONS = new Set<KppOptionKey>(['A', 'B', 'C', 'D', 'E']);

function parseStudySession(
  raw: string | null,
  fallbackMode: KppStudyMode,
): KppStudySession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<KppStudySession>;
    if (
      !parsed ||
      !Array.isArray(parsed.questionIds) ||
      parsed.questionIds.length === 0 ||
      typeof parsed.currentIndex !== 'number'
    ) {
      return null;
    }

    const clampedIndex = Math.max(
      0,
      Math.min(parsed.currentIndex, parsed.questionIds.length - 1),
    );

    return {
      mode: parsed.mode || fallbackMode,
      questionIds: parsed.questionIds,
      currentIndex: clampedIndex,
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      correctCount: typeof parsed.correctCount === 'number' ? parsed.correctCount : 0,
      wrongCount: typeof parsed.wrongCount === 'number' ? parsed.wrongCount : 0,
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch (error) {
    devError('Error parsing KPP study session:', error);
    return null;
  }
}

/**
 * One-time migration from the old single-slot AsyncStorage key to per-mode keys
 * so existing user progress is preserved seamlessly.
 */
async function migrateLegacySessionIfNeeded(): Promise<void> {
  try {
    const legacyRaw = await AsyncStorage.getItem(LEGACY_STUDY_SESSION_KEY);
    if (!legacyRaw) return;

    const parsed = parseStudySession(legacyRaw, 'sequential');
    if (parsed) {
      const targetKey = STUDY_SESSION_KEYS[parsed.mode] || STUDY_SESSION_KEYS.sequential;
      const existingTarget = await AsyncStorage.getItem(targetKey);
      if (!existingTarget) {
        await AsyncStorage.setItem(targetKey, JSON.stringify(parsed));
      }
    }

    await AsyncStorage.removeItem(LEGACY_STUDY_SESSION_KEY);
  } catch (error) {
    devError('Error migrating legacy KPP study session:', error);
  }
}

export async function loadSavedStudySession(
  mode: KppStudyMode,
): Promise<KppStudySession | null> {
  try {
    await migrateLegacySessionIfNeeded();
    const key = STUDY_SESSION_KEYS[mode];
    const raw = await AsyncStorage.getItem(key);
    return parseStudySession(raw, mode);
  } catch (error) {
    devError(`Error loading KPP study session (${mode}):`, error);
    return null;
  }
}

export async function saveStudySession(session: KppStudySession): Promise<void> {
  try {
    const key = STUDY_SESSION_KEYS[session.mode] || STUDY_SESSION_KEYS.sequential;
    await AsyncStorage.setItem(key, JSON.stringify(session));
  } catch (error) {
    devError(`Error saving KPP study session (${session.mode}):`, error);
  }
}

export async function clearSavedStudySession(mode: KppStudyMode): Promise<void> {
  try {
    const key = STUDY_SESSION_KEYS[mode];
    await AsyncStorage.removeItem(key);
  } catch (error) {
    devError(`Error clearing KPP study session (${mode}):`, error);
  }
}

export async function loadAnswerKeyProgress(): Promise<KppAnswerKeyProgress | null> {
  try {
    const raw = await AsyncStorage.getItem(ANSWER_KEY_PROGRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KppAnswerKeyProgress>;
    if (
      !parsed ||
      typeof parsed.currentIndex !== 'number' ||
      !Number.isInteger(parsed.currentIndex) ||
      parsed.currentIndex <= 0
    ) {
      return null;
    }
    return {
      currentIndex: parsed.currentIndex,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch (error) {
    devError('Error loading KPP answer key progress:', error);
    return null;
  }
}

export async function saveAnswerKeyProgress(currentIndex: number): Promise<void> {
  try {
    if (currentIndex <= 0) {
      await AsyncStorage.removeItem(ANSWER_KEY_PROGRESS_KEY);
      return;
    }
    const payload: KppAnswerKeyProgress = {
      currentIndex,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(ANSWER_KEY_PROGRESS_KEY, JSON.stringify(payload));
  } catch (error) {
    devError('Error saving KPP answer key progress:', error);
  }
}

export async function clearAnswerKeyProgress(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ANSWER_KEY_PROGRESS_KEY);
  } catch (error) {
    devError('Error clearing KPP answer key progress:', error);
  }
}

export async function loadAllSavedKppProgress(): Promise<KppAllSavedProgress> {
  await migrateLegacySessionIfNeeded();

  const [sequential, startFrom, random, answerKey] = await Promise.all([
    loadSavedStudySession('sequential'),
    loadSavedStudySession('start_from'),
    loadSavedStudySession('random'),
    loadAnswerKeyProgress(),
  ]);

  return {
    sequential,
    start_from: startFrom,
    random,
    answer_key: answerKey,
  };
}

function parseExamHistory(raw: string | null): KppExamHistoryItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: KppExamHistoryItem[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Partial<KppExamHistoryItem>;
      if (
        typeof e.id !== 'string' ||
        !e.id.trim() ||
        !Array.isArray(e.questionIds) ||
        e.questionIds.length === 0
      ) {
        continue;
      }

      const questionIds = e.questionIds.filter(
        (id): id is number => typeof id === 'number' && Number.isInteger(id),
      );
      if (questionIds.length === 0) continue;

      const answers: Record<number, KppOptionKey> = {};
      if (e.answers && typeof e.answers === 'object') {
        for (const [k, v] of Object.entries(e.answers)) {
          const numKey = Number(k);
          if (Number.isInteger(numKey) && VALID_KPP_OPTIONS.has(v as KppOptionKey)) {
            answers[numKey] = v as KppOptionKey;
          }
        }
      }

      const total =
        typeof e.total === 'number' && Number.isFinite(e.total) && e.total > 0
          ? Math.floor(e.total)
          : questionIds.length;
      const correctCount =
        typeof e.correctCount === 'number' && Number.isFinite(e.correctCount)
          ? Math.max(0, Math.min(total, Math.floor(e.correctCount)))
          : 0;
      const wrongCount =
        typeof e.wrongCount === 'number' && Number.isFinite(e.wrongCount)
          ? Math.max(0, Math.min(total, Math.floor(e.wrongCount)))
          : Math.max(0, total - correctCount);

      valid.push({
        id: e.id.trim(),
        completedAt:
          typeof e.completedAt === 'number' && Number.isFinite(e.completedAt)
            ? e.completedAt
            : Date.now(),
        questionIds,
        answers,
        total,
        correctCount,
        wrongCount,
        passed: Boolean(e.passed),
        durationSeconds:
          typeof e.durationSeconds === 'number' && Number.isFinite(e.durationSeconds)
            ? Math.max(0, Math.floor(e.durationSeconds))
            : 0,
      });
    }

    return valid.sort((a, b) => b.completedAt - a.completedAt);
  } catch (error) {
    devError('Error parsing KPP exam history:', error);
    return [];
  }
}

export async function loadExamHistory(): Promise<KppExamHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(EXAM_HISTORY_KEY);
    return parseExamHistory(raw);
  } catch (error) {
    devError('Error loading KPP exam history:', error);
    return [];
  }
}

export async function loadExamHistoryItemById(
  id: string,
): Promise<KppExamHistoryItem | null> {
  if (!id) return null;
  const all = await loadExamHistory();
  return all.find((item) => item.id === id) || null;
}

export async function saveExamToHistory(
  entry: Omit<KppExamHistoryItem, 'id'>,
): Promise<KppExamHistoryItem> {
  const newItem: KppExamHistoryItem = {
    ...entry,
    id: `kpp-exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  };

  try {
    const existing = await loadExamHistory();
    const updated = [newItem, ...existing].slice(0, MAX_EXAM_HISTORY_ITEMS);
    await AsyncStorage.setItem(EXAM_HISTORY_KEY, JSON.stringify(updated));
  } catch (error) {
    devError('Error saving KPP exam to history:', error);
  }

  return newItem;
}

export async function deleteExamHistoryItem(id: string): Promise<KppExamHistoryItem[]> {
  try {
    const existing = await loadExamHistory();
    const updated = existing.filter((item) => item.id !== id);
    await AsyncStorage.setItem(EXAM_HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch (error) {
    devError('Error deleting KPP exam history item:', error);
    return loadExamHistory();
  }
}

export async function clearExamHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(EXAM_HISTORY_KEY);
  } catch (error) {
    devError('Error clearing KPP exam history:', error);
  }
}
