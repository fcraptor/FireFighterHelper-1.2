import { KppOptionKey, KppQuestion } from '../types/kppTests';

export const KPP_EXAM_QUESTION_COUNT = 30;
export const KPP_EXAM_PASS_THRESHOLD = 27;

/**
 * Detects whether a dynamic Biuro Google Sheets entry corresponds to "Testy KPP".
 */
export function isTestyKppBiuroItem(key: string, title?: string): boolean {
  const normalizedKey = (key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normalizedTitle = (title || '').toLowerCase().replace(/\s+/g, ' ').trim();

  if (normalizedKey === 'testykpp' || (normalizedKey.includes('test') && normalizedKey.includes('kpp'))) {
    return true;
  }

  return normalizedTitle.includes('testy kpp') || normalizedTitle === 'kpp testy';
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export function drawExamQuestionIds(
  questions: readonly KppQuestion[],
  count: number = KPP_EXAM_QUESTION_COUNT,
): number[] {
  const ids = questions.map((q) => q.id);
  return shuffleArray(ids).slice(0, Math.min(count, ids.length));
}

export function formatExamDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function evaluateExamAnswers(
  questionIds: readonly number[],
  answers: Record<number, KppOptionKey>,
  questionsById: Map<number, KppQuestion>,
): { total: number; correctCount: number; wrongCount: number; passed: boolean } {
  let correctCount = 0;
  for (const id of questionIds) {
    const q = questionsById.get(id);
    if (q && answers[id] === q.correct) {
      correctCount += 1;
    }
  }
  const total = questionIds.length;
  const wrongCount = Math.max(0, total - correctCount);
  const passed = correctCount >= KPP_EXAM_PASS_THRESHOLD;
  return { total, correctCount, wrongCount, passed };
}

export function parseQuestionNumberInput(raw: string, maxId: number): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 1 || num > maxId) return null;
  return num;
}

/**
 * Case-insensitive search across all KPP questions preserving Polish characters.
 * Triggers when trimmed query has at least 3 characters.
 */
export function searchKppQuestions(
  questions: readonly KppQuestion[],
  rawQuery: string,
): KppQuestion[] {
  const normalizedQuery = rawQuery.trim().toLocaleLowerCase('pl-PL');
  if (normalizedQuery.length < 3) return [];

  return questions.filter((q) =>
    q.question.toLocaleLowerCase('pl-PL').includes(normalizedQuery),
  );
}
