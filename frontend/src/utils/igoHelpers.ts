import { IGO_OPTION_ORDER, IgoOptionKey, IgoQuestion } from '../types/igoTests';

/**
 * Detects whether a dynamic Biuro Google Sheets entry corresponds to
 * "Testy wiedzy" / "Testy wiedzy PSP" (excluding Testy KPP).
 */
export function isTestyWiedzyPspBiuroItem(key: string, title?: string): boolean {
  const normalizedKey = (key || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normalizedTitle = (title || '')
    .toLocaleLowerCase('pl-PL')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalizedKey.includes('kpp') || normalizedTitle.includes('kpp')) {
    return false;
  }

  if (
    normalizedKey === 'testywiedzy' ||
    normalizedKey === 'testywiedzypsp' ||
    normalizedKey === 'testypsp' ||
    normalizedKey === 'testyigo'
  ) {
    return true;
  }

  return (
    normalizedTitle === 'testy wiedzy' ||
    normalizedTitle.includes('testy wiedzy psp') ||
    normalizedTitle === 'testy psp' ||
    normalizedTitle.includes('pytania inspekcyjne')
  );
}

/**
 * Returns ONLY the option keys actually present on the question (2 to 5 options),
 * preserving canonical A..E order.
 */
export function getAvailableIgoOptionEntries(
  options: Partial<Record<IgoOptionKey, string>> | undefined | null,
): [IgoOptionKey, string][] {
  if (!options || typeof options !== 'object') {
    return [];
  }

  const entries: [IgoOptionKey, string][] = [];
  const seen = new Set<string>();

  for (const key of IGO_OPTION_ORDER) {
    const val = options[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      entries.push([key, val]);
      seen.add(key);
    }
  }

  for (const [rawKey, val] of Object.entries(options)) {
    if (!seen.has(rawKey) && typeof val === 'string' && val.trim().length > 0) {
      entries.push([rawKey as IgoOptionKey, val]);
    }
  }

  return entries;
}

export function normalizeIgoPdfNumberInput(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/^(?:pyt\.?|pytanie|nr\.?)\s*/i, '')
    .trim()
    .toLowerCase();
}

export function looksLikeIgoPdfNumberQuery(raw: string): boolean {
  const normalized = normalizeIgoPdfNumberInput(raw);
  return /^\d+[a-z]?$/i.test(normalized);
}

export function findIgoQuestionByPdfNumber(
  questionsByPdfNumber: ReadonlyMap<string, IgoQuestion>,
  rawInput: string,
): IgoQuestion | null {
  const normalized = normalizeIgoPdfNumberInput(rawInput);
  if (!normalized) return null;
  return questionsByPdfNumber.get(normalized) ?? null;
}

/**
 * Searches IGO questions by PDF number (including "738a") or by question text
 * (minimum 3 characters, case-insensitive, preserving Polish diacritics).
 */
export function searchIgoQuestions(
  questions: readonly IgoQuestion[],
  rawQuery: string,
): IgoQuestion[] {
  const trimmed = (rawQuery || '').trim();
  if (!trimmed) return [];

  if (looksLikeIgoPdfNumberQuery(trimmed)) {
    const normalizedNum = normalizeIgoPdfNumberInput(trimmed);
    const exact: IgoQuestion[] = [];
    const prefix: IgoQuestion[] = [];

    for (const q of questions) {
      const pdfLower = String(q.pdfNumber || q.id).trim().toLowerCase();
      if (pdfLower === normalizedNum) {
        exact.push(q);
      } else if (pdfLower.startsWith(normalizedNum)) {
        // e.g. typing "738" surfaces both "738" (exact) and "738a" (prefix)
        // while keeping exact match first and avoiding flooding "1" -> "100..1495" unless <= 20
        prefix.push(q);
      }
    }

    // For short numeric queries like "1" or "12", return exact + letter-suffixed variants (like "738a")
    const letterVariants = prefix.filter((q) => {
      const pdfLower = String(q.pdfNumber || q.id).trim().toLowerCase();
      return pdfLower.length === normalizedNum.length + 1 && /[a-z]$/.test(pdfLower);
    });

    const combined = [...exact, ...letterVariants];
    if (combined.length > 0) {
      return combined;
    }

    return prefix.slice(0, 50);
  }

  const normalizedQuery = trimmed.toLocaleLowerCase('pl-PL');
  if (normalizedQuery.length < 3) return [];

  return questions.filter((q) =>
    q.question.toLocaleLowerCase('pl-PL').includes(normalizedQuery),
  );
}
