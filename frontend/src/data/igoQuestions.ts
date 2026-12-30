import { ImageSourcePropType } from 'react-native';
import { IGO_IMAGES } from '../../assets/images/igo_images/igoImages';
import { IgoDataset, IgoQuestion, IgoSection } from '../types/igoTests';
import rawDataset from './igoQuestions.json';

const FALLBACK_SECTIONS: IgoSection[] = [
  {
    id: 1,
    roman: 'I',
    name: 'Ogólne zagadnienia (podmień src/data/igoQuestions.json pełną bazą)',
    count: 1,
  },
];

const FALLBACK_QUESTIONS: IgoQuestion[] = [
  {
    id: 1,
    pdfNumber: '1',
    sectionId: 1,
    sectionRoman: 'I',
    question: 'Przykładowe pytanie IGO (podmień plik src/data/igoQuestions.json pełną bazą).',
    options: {
      A: 'Odpowiedź A',
      B: 'Odpowiedź B',
      C: 'Odpowiedź C',
    },
    correct: 'A',
  },
];

const typedRaw = rawDataset as Partial<IgoDataset> | undefined;

const parsedQuestions: IgoQuestion[] =
  typedRaw && Array.isArray(typedRaw.questions) && typedRaw.questions.length > 0
    ? (typedRaw.questions as IgoQuestion[])
    : FALLBACK_QUESTIONS;

const parsedSections: IgoSection[] =
  typedRaw && Array.isArray(typedRaw.sections) && typedRaw.sections.length > 0
    ? (typedRaw.sections as IgoSection[])
    : FALLBACK_SECTIONS;

export const IGO_TITLE: string =
  (typedRaw && typeof typedRaw.title === 'string' && typedRaw.title.trim()) ||
  'Testy wiedzy PSP (baza marzec 2026)';

export const IGO_SECTIONS: IgoSection[] = parsedSections;

export const IGO_SECTIONS_BY_ID: Map<number, IgoSection> = new Map(
  IGO_SECTIONS.map((sec) => [sec.id, sec]),
);

export const IGO_QUESTIONS: IgoQuestion[] = parsedQuestions;

export const IGO_QUESTIONS_BY_ID: Map<number, IgoQuestion> = new Map(
  IGO_QUESTIONS.map((q) => [q.id, q]),
);

export const IGO_QUESTIONS_BY_PDF_NUMBER: Map<string, IgoQuestion> = new Map(
  IGO_QUESTIONS.map((q) => [String(q.pdfNumber || q.id).trim().toLowerCase(), q]),
);

export const IGO_QUESTIONS_BY_SECTION: Map<number, IgoQuestion[]> = (() => {
  const map = new Map<number, IgoQuestion[]>();
  for (const sec of IGO_SECTIONS) {
    map.set(sec.id, []);
  }
  for (const q of IGO_QUESTIONS) {
    const existing = map.get(q.sectionId);
    if (existing) {
      existing.push(q);
    } else {
      map.set(q.sectionId, [q]);
    }
  }
  return map;
})();

export const IGO_TOTAL_QUESTIONS: number = IGO_QUESTIONS.length;

export function getIgoQuestionImage(imageKey?: string): ImageSourcePropType | null {
  if (!imageKey) return null;
  return (IGO_IMAGES[imageKey] as ImageSourcePropType | undefined) ?? null;
}
