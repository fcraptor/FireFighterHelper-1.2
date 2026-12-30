import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  IgoAllSavedProgress,
  IgoAnswerKeyProgress,
  IgoStudyMode,
  IgoStudySession,
} from '../types/igoTests';
import { devError } from '../utils/devLog';

const STUDY_SESSION_KEYS: Record<Exclude<IgoStudyMode, 'section'>, string> = {
  sequential: '@igo_study_session_sequential_v1',
  start_from: '@igo_study_session_start_from_v1',
  random: '@igo_study_session_random_v1',
  search: '@igo_study_session_search_v1',
};

const ANSWER_KEY_PROGRESS_KEY = '@igo_answer_key_progress_v1';

function getSectionSessionKey(sectionId: number): string {
  return `@igo_study_session_section_${sectionId}_v1`;
}

function resolveSessionStorageKey(mode: IgoStudyMode, sectionId?: number): string {
  if (mode === 'section') {
    const safeSectionId = Number.isInteger(sectionId) && (sectionId as number) > 0 ? (sectionId as number) : 1;
    return getSectionSessionKey(safeSectionId);
  }
  return STUDY_SESSION_KEYS[mode] || STUDY_SESSION_KEYS.sequential;
}

function parseIgoStudySession(
  raw: string | null,
  fallbackMode: IgoStudyMode,
  fallbackSectionId?: number,
): IgoStudySession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<IgoStudySession>;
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
      sectionId: typeof parsed.sectionId === 'number' ? parsed.sectionId : fallbackSectionId,
      questionIds: parsed.questionIds,
      currentIndex: clampedIndex,
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      correctCount: typeof parsed.correctCount === 'number' ? parsed.correctCount : 0,
      wrongCount: typeof parsed.wrongCount === 'number' ? parsed.wrongCount : 0,
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch (error) {
    devError('Error parsing IGO study session:', error);
    return null;
  }
}

export async function loadSavedIgoStudySession(
  mode: IgoStudyMode,
  sectionId?: number,
): Promise<IgoStudySession | null> {
  try {
    const key = resolveSessionStorageKey(mode, sectionId);
    const raw = await AsyncStorage.getItem(key);
    return parseIgoStudySession(raw, mode, sectionId);
  } catch (error) {
    devError(`Error loading IGO study session (${mode}, section=${sectionId ?? '-'}):`, error);
    return null;
  }
}

export async function saveIgoStudySession(session: IgoStudySession): Promise<void> {
  try {
    const key = resolveSessionStorageKey(session.mode, session.sectionId);
    await AsyncStorage.setItem(key, JSON.stringify(session));
  } catch (error) {
    devError(`Error saving IGO study session (${session.mode}):`, error);
  }
}

export async function clearSavedIgoStudySession(
  mode: IgoStudyMode,
  sectionId?: number,
): Promise<void> {
  try {
    const key = resolveSessionStorageKey(mode, sectionId);
    await AsyncStorage.removeItem(key);
  } catch (error) {
    devError(`Error clearing IGO study session (${mode}):`, error);
  }
}

export async function loadIgoAnswerKeyProgress(): Promise<IgoAnswerKeyProgress | null> {
  try {
    const raw = await AsyncStorage.getItem(ANSWER_KEY_PROGRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IgoAnswerKeyProgress>;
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
    devError('Error loading IGO answer key progress:', error);
    return null;
  }
}

export async function saveIgoAnswerKeyProgress(currentIndex: number): Promise<void> {
  try {
    if (currentIndex <= 0) {
      await AsyncStorage.removeItem(ANSWER_KEY_PROGRESS_KEY);
      return;
    }
    const payload: IgoAnswerKeyProgress = {
      currentIndex,
      updatedAt: Date.now(),
    };
    await AsyncStorage.setItem(ANSWER_KEY_PROGRESS_KEY, JSON.stringify(payload));
  } catch (error) {
    devError('Error saving IGO answer key progress:', error);
  }
}

export async function clearIgoAnswerKeyProgress(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ANSWER_KEY_PROGRESS_KEY);
  } catch (error) {
    devError('Error clearing IGO answer key progress:', error);
  }
}

export async function loadAllSavedIgoProgress(
  sectionIds: readonly number[],
): Promise<IgoAllSavedProgress> {
  const sectionKeys = sectionIds.map((id) => getSectionSessionKey(id));

  const [sequential, startFrom, random, answerKey, sectionPairs] = await Promise.all([
    loadSavedIgoStudySession('sequential'),
    loadSavedIgoStudySession('start_from'),
    loadSavedIgoStudySession('random'),
    loadIgoAnswerKeyProgress(),
    sectionKeys.length > 0 ? AsyncStorage.multiGet(sectionKeys) : Promise.resolve([]),
  ]);

  const sections: Record<number, IgoStudySession> = {};
  sectionPairs.forEach(([, raw], idx) => {
    const secId = sectionIds[idx];
    const parsed = parseIgoStudySession(raw, 'section', secId);
    if (parsed) {
      sections[secId] = parsed;
    }
  });

  return {
    sequential,
    start_from: startFrom,
    random,
    answer_key: answerKey,
    sections,
  };
}
