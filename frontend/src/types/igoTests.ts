export type IgoOptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export const IGO_OPTION_ORDER: readonly IgoOptionKey[] = ['A', 'B', 'C', 'D', 'E'] as const;

export interface IgoSection {
  id: number;       // 1..16
  roman: string;    // "I".."XVI"
  name: string;
  count: number;
}

export interface IgoQuestion {
  id: number;       // unikalne ID 1..1496
  pdfNumber: string; // numer z oficjalnego PDF ("1".."1495", w tym "738a")
  sectionId: number;
  sectionRoman: string;
  question: string;
  options: Partial<Record<IgoOptionKey, string>>; // ZMIENNA liczba odpowiedzi (2 do 5!)
  correct: IgoOptionKey;
  imageKey?: string;
}

export interface IgoDataset {
  title: string;
  totalQuestions: number;
  sections: IgoSection[];
  questions: IgoQuestion[];
}

export type IgoStudyMode = 'sequential' | 'start_from' | 'random' | 'search' | 'section';

export interface IgoStudySession {
  mode: IgoStudyMode;
  sectionId?: number;
  questionIds: number[];
  currentIndex: number;
  answers: Record<number, IgoOptionKey>;
  correctCount: number;
  wrongCount: number;
  wrongIds: number[];
  updatedAt: number;
}

export interface IgoAnswerKeyProgress {
  currentIndex: number;
  updatedAt: number;
}

export interface IgoAllSavedProgress {
  sequential: IgoStudySession | null;
  start_from: IgoStudySession | null;
  random: IgoStudySession | null;
  answer_key: IgoAnswerKeyProgress | null;
  sections: Record<number, IgoStudySession>;
}
