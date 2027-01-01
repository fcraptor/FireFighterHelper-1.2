export type KppOptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export type KppImageKey = 'kpp_255' | 'kpp_256';

export interface KppQuestion {
  id: number;
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
    E: string;
  };
  correct: KppOptionKey;
  imageKey?: KppImageKey;
}

export const KPP_OPTION_KEYS: readonly KppOptionKey[] = ['A', 'B', 'C', 'D', 'E'] as const;

export type KppStudyMode = 'sequential' | 'start_from' | 'random' | 'search';

export interface KppStudySession {
  mode: KppStudyMode;
  questionIds: number[];
  currentIndex: number;
  answers: Record<number, KppOptionKey>;
  correctCount: number;
  wrongCount: number;
  wrongIds: number[];
  updatedAt: number;
}

export interface KppAnswerKeyProgress {
  currentIndex: number;
  updatedAt: number;
}

export interface KppAllSavedProgress {
  sequential: KppStudySession | null;
  start_from: KppStudySession | null;
  random: KppStudySession | null;
  answer_key: KppAnswerKeyProgress | null;
}

export interface KppExamSummary {
  total: number;
  correctCount: number;
  wrongCount: number;
  passed: boolean;
  durationSeconds: number;
}

export interface KppExamHistoryItem extends KppExamSummary {
  id: string;
  completedAt: number;
  questionIds: number[];
  answers: Record<number, KppOptionKey>;
}
