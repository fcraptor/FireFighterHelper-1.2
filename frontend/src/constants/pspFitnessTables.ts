// Tabele punktowe zgodne z Rozporządzeniem MSWiA z dnia 9 marca 2018 r. (Dz. U. 2018 poz. 673)

export type FitnessGender = 'male' | 'female';
export type FitnessServiceType = 'combat' | 'other';
export type FitnessFirstTrialType = 'pullups' | 'medicine_ball';
export type FitnessGradeValue = 1 | 2 | 3 | 4 | 5 | 6;
export type AgeGroupRoman = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI';

export interface AgeGroupDefinition {
  roman: AgeGroupRoman;
  label: string;
  rangeLabel: string;
  minAge: number;
  maxAge: number | null;
  representativeAge: number;
  preferencePoints: number;
}

export interface GradeThresholdDefinition {
  grade: FitnessGradeValue;
  label: string;
  minPoints: number;
  maxPoints: number | null;
  passed: boolean;
}

export interface ThresholdPointsRow {
  threshold: number;
  points: number;
}

export const PSP_FITNESS_MAX_TRIAL_POINTS = 75;
export const PSP_FITNESS_PASS_MIN_POINTS = 41;
export const PSP_FITNESS_VOLUNTARY_AGE_THRESHOLD = 55;
export const BEEP_TEST_SHUTTLE_METERS = 20;

export const AGE_GROUPS: readonly AgeGroupDefinition[] = [
  { roman: 'I', label: 'Grupa I', rangeLabel: 'do 29 lat', minAge: 0, maxAge: 29, representativeAge: 25, preferencePoints: 0 },
  { roman: 'II', label: 'Grupa II', rangeLabel: '30–34 lata', minAge: 30, maxAge: 34, representativeAge: 32, preferencePoints: 10 },
  { roman: 'III', label: 'Grupa III', rangeLabel: '35–39 lat', minAge: 35, maxAge: 39, representativeAge: 37, preferencePoints: 20 },
  { roman: 'IV', label: 'Grupa IV', rangeLabel: '40–44 lata', minAge: 40, maxAge: 44, representativeAge: 42, preferencePoints: 25 },
  { roman: 'V', label: 'Grupa V', rangeLabel: '45–49 lat', minAge: 45, maxAge: 49, representativeAge: 47, preferencePoints: 30 },
  { roman: 'VI', label: 'Grupa VI', rangeLabel: '50 lat i więcej', minAge: 50, maxAge: null, representativeAge: 52, preferencePoints: 35 },
] as const;

export const GRADE_THRESHOLDS: readonly GradeThresholdDefinition[] = [
  { grade: 6, label: 'wybitna', minPoints: 61, maxPoints: null, passed: true },
  { grade: 5, label: 'bardzo dobra', minPoints: 56, maxPoints: 60, passed: true },
  { grade: 4, label: 'dobra', minPoints: 51, maxPoints: 55, passed: true },
  { grade: 3, label: 'dostateczna', minPoints: 46, maxPoints: 50, passed: true },
  { grade: 2, label: 'słaba', minPoints: 41, maxPoints: 45, passed: true },
  { grade: 1, label: 'niedostateczna', minPoints: 0, maxPoints: 40, passed: false },
] as const;

// D. Podciąganie się na drążku (powtórzenia -> punkty)
export const PULLUPS_POINTS_TABLE: readonly ThresholdPointsRow[] = [
  { threshold: 26, points: 75 },
  { threshold: 25, points: 74 },
  { threshold: 24, points: 73 },
  { threshold: 23, points: 72 },
  { threshold: 22, points: 71 },
  { threshold: 21, points: 70 },
  { threshold: 20, points: 69 },
  { threshold: 19, points: 68 },
  { threshold: 18, points: 67 },
  { threshold: 17, points: 66 },
  { threshold: 16, points: 65 },
  { threshold: 15, points: 63 },
  { threshold: 14, points: 61 },
  { threshold: 13, points: 58 },
  { threshold: 12, points: 55 },
  { threshold: 11, points: 50 },
  { threshold: 10, points: 45 },
  { threshold: 9, points: 40 },
  { threshold: 8, points: 35 },
  { threshold: 7, points: 30 },
  { threshold: 6, points: 25 },
  { threshold: 5, points: 20 },
  { threshold: 4, points: 15 },
  { threshold: 3, points: 10 },
  { threshold: 2, points: 5 },
  { threshold: 1, points: 1 },
  { threshold: 0, points: 0 },
] as const;

// E. Rzut piłką lekarską 2 kg (odległość w centymetrach -> punkty)
export const MEDICINE_BALL_CM_TABLE: readonly ThresholdPointsRow[] = [
  { threshold: 1000, points: 75 },
  { threshold: 990, points: 74 },
  { threshold: 980, points: 73 },
  { threshold: 970, points: 72 },
  { threshold: 960, points: 71 },
  { threshold: 950, points: 70 },
  { threshold: 940, points: 69 },
  { threshold: 930, points: 68 },
  { threshold: 920, points: 67 },
  { threshold: 910, points: 66 },
  { threshold: 900, points: 65 },
  { threshold: 890, points: 64 },
  { threshold: 880, points: 63 },
  { threshold: 870, points: 62 },
  { threshold: 860, points: 61 },
  { threshold: 850, points: 60 },
  { threshold: 840, points: 59 },
  { threshold: 830, points: 58 },
  { threshold: 820, points: 57 },
  { threshold: 810, points: 56 },
  { threshold: 800, points: 55 },
  { threshold: 790, points: 53 },
  { threshold: 780, points: 51 },
  { threshold: 770, points: 49 },
  { threshold: 760, points: 47 },
  { threshold: 750, points: 45 },
  { threshold: 740, points: 43 },
  { threshold: 730, points: 41 },
  { threshold: 720, points: 39 },
  { threshold: 710, points: 37 },
  { threshold: 700, points: 35 },
  { threshold: 690, points: 33 },
  { threshold: 680, points: 31 },
  { threshold: 670, points: 29 },
  { threshold: 660, points: 27 },
  { threshold: 650, points: 25 },
  { threshold: 640, points: 23 },
  { threshold: 630, points: 21 },
  { threshold: 620, points: 19 },
  { threshold: 610, points: 17 },
  { threshold: 600, points: 15 },
  { threshold: 590, points: 13 },
  { threshold: 580, points: 11 },
  { threshold: 570, points: 9 },
  { threshold: 560, points: 7 },
  { threshold: 550, points: 6 },
  { threshold: 540, points: 5 },
  { threshold: 530, points: 4 },
  { threshold: 520, points: 3 },
  { threshold: 510, points: 2 },
  { threshold: 500, points: 1 },
] as const;

// F. Bieg po kopercie (maksymalny czas w setnych sekundy -> punkty)
// 75..45 pkt: 22.00 s .. 23.50 s co 0.05 s
// 44..1 pkt:  23.60 s .. 27.90 s co 0.10 s
export const ENVELOPE_RUN_HUNDREDTHS_TABLE: readonly ThresholdPointsRow[] = (() => {
  const rows: ThresholdPointsRow[] = [];
  for (let points = 75; points >= 45; points -= 1) {
    rows.push({
      threshold: 2200 + (75 - points) * 5,
      points,
    });
  }
  for (let points = 44; points >= 1; points -= 1) {
    rows.push({
      threshold: 2360 + (44 - points) * 10,
      points,
    });
  }
  return rows;
})();

// G. Beep test – maksymalna liczba odcinków na każdym poziomie (1..12)
export const BEEP_TEST_LEVEL_MAX_SHUTTLES: Readonly<Record<number, number>> = {
  1: 7,
  2: 8,
  3: 8,
  4: 9,
  5: 9,
  6: 10,
  7: 10,
  8: 11,
  9: 11,
  10: 11,
  11: 12,
  12: 5,
} as const;

export const BEEP_TEST_MIN_LEVEL = 1;
export const BEEP_TEST_MAX_LEVEL = 12;
// 5-5 jest 37. odcinkiem (7+8+8+9+5 = 37) i daje 1 pkt
export const BEEP_TEST_FIRST_SCORING_SHUTTLE_INDEX = 37;
