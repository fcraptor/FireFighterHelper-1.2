import { ImageSourcePropType } from 'react-native';
import { KppImageKey, KppQuestion } from '../types/kppTests';
import rawQuestions from './kppQuestions.json';

const FALLBACK_QUESTIONS: KppQuestion[] = [
  {
    id: 1,
    question: 'Przykładowe pytanie KPP (podmień plik src/data/kppQuestions.json pełną bazą).',
    options: {
      A: 'Odpowiedź A',
      B: 'Odpowiedź B',
      C: 'Odpowiedź C',
      D: 'Odpowiedź D',
      E: 'Odpowiedź E',
    },
    correct: 'A',
  },
];

export const KPP_IMAGES: Record<KppImageKey, ImageSourcePropType> = {
  kpp_255: require('../../assets/images/kpp/kpp_255.png'),
  kpp_256: require('../../assets/images/kpp/kpp_256.png'),
};

const parsedQuestions: KppQuestion[] =
  Array.isArray(rawQuestions) && rawQuestions.length > 0
    ? (rawQuestions as KppQuestion[])
    : FALLBACK_QUESTIONS;

export const KPP_QUESTIONS: KppQuestion[] = parsedQuestions;

export const KPP_QUESTIONS_BY_ID: Map<number, KppQuestion> = new Map(
  KPP_QUESTIONS.map((q) => [q.id, q]),
);

export const KPP_TOTAL_QUESTIONS = KPP_QUESTIONS.length;

export function getKppQuestionImage(imageKey?: KppImageKey): ImageSourcePropType | null {
  if (!imageKey) return null;
  return KPP_IMAGES[imageKey] ?? null;
}
