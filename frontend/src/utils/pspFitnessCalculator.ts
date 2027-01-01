import {
  AGE_GROUPS,
  AgeGroupDefinition,
  BEEP_TEST_FIRST_SCORING_SHUTTLE_INDEX,
  BEEP_TEST_LEVEL_MAX_SHUTTLES,
  BEEP_TEST_MAX_LEVEL,
  BEEP_TEST_MIN_LEVEL,
  BEEP_TEST_SHUTTLE_METERS,
  ENVELOPE_RUN_HUNDREDTHS_TABLE,
  FitnessFirstTrialType,
  FitnessGender,
  FitnessGradeValue,
  FitnessServiceType,
  GRADE_THRESHOLDS,
  GradeThresholdDefinition,
  MEDICINE_BALL_CM_TABLE,
  PSP_FITNESS_MAX_TRIAL_POINTS,
  PSP_FITNESS_VOLUNTARY_AGE_THRESHOLD,
  PULLUPS_POINTS_TABLE,
} from '../constants/pspFitnessTables';

export interface BeepTestInput {
  level: number;
  shuttle: number;
}

export interface PspFitnessInput {
  gender: FitnessGender;
  serviceType: FitnessServiceType;
  age: number;
  pullups: number;
  pullupsFailed?: boolean;
  medicineBallMeters: number;
  medicineBallFailed?: boolean;
  envelopeRunSeconds: number | null;
  envelopeRunFailed?: boolean;
  beepTest: BeepTestInput;
  beepTestFailed?: boolean;
}

export interface NextGradeHint {
  nextGrade: FitnessGradeValue;
  nextGradeLabel: string;
  minPointsNeeded: number;
  missingRoundedPoints: number;
  missingExactAveragePoints: number;
  isPassTarget: boolean;
}

export interface PspFitnessResult {
  firstTrialType: FitnessFirstTrialType;
  firstTrialLabel: string;
  isVoluntary: boolean;
  ageGroup: AgeGroupDefinition;
  preferencePoints: number;
  trial1Points: number;
  trial2Points: number;
  trial3Points: number;
  trialsSum: number;
  rawAverage: number;
  totalExact: number;
  totalRounded: number;
  grade: FitnessGradeValue;
  gradeLabel: string;
  passed: boolean;
  beepTestDistanceMeters: number;
  beepTestTotalShuttles: number;
  nextGradeHint: NextGradeHint | null;
}

/**
 * Parsuje liczbę dziesiętną wpisaną przez użytkownika, akceptując zarówno przecinek, jak i kropkę
 * (w tym niepełny zapis z przecinkiem na końcu, np. „23,” podczas wpisywania).
 */
export function parseDecimalInput(raw: string): number | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned || !/^\d+(?:\.\d*)?$/.test(cleaned)) {
    return null;
  }
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/**
 * Formatuje czas biegu po kopercie (XX,XX s) z automatycznym dodaniem przecinka
 * po wpisaniu 2 cyfr sekund. Obsługuje płynne kasowanie (Backspace) oraz kropkę/przecinek.
 */
export function formatEnvelopeTimeInput(raw: string, prev: string = ''): string {
  const normalized = raw.replace(/\./g, ',').replace(/[^0-9,]/g, '');
  if (!normalized) return '';

  const isDeleting = raw.length < prev.length;
  const firstCommaIndex = normalized.indexOf(',');

  if (firstCommaIndex !== -1) {
    const intPart = normalized.slice(0, firstCommaIndex).replace(/\D/g, '').slice(0, 2);
    const fracPart = normalized.slice(firstCommaIndex + 1).replace(/\D/g, '').slice(0, 2);
    if (!intPart && !fracPart) return '';
    return `${intPart},${fracPart}`;
  }

  const digits = normalized.replace(/\D/g, '').slice(0, 4);
  if (digits.length > 2) {
    return `${digits.slice(0, 2)},${digits.slice(2, 4)}`;
  }
  if (digits.length === 2 && !isDeleting) {
    return `${digits},`;
  }
  return digits;
}

export function getFirstTrialType(
  gender: FitnessGender,
  serviceType: FitnessServiceType,
): FitnessFirstTrialType {
  if (gender === 'female' && serviceType === 'other') {
    return 'medicine_ball';
  }
  return 'pullups';
}

export function isTestVoluntary(age: number, serviceType: FitnessServiceType): boolean {
  return age > PSP_FITNESS_VOLUNTARY_AGE_THRESHOLD && serviceType === 'other';
}

export function getAgeGroup(age: number): AgeGroupDefinition {
  const safeAge = Number.isFinite(age) ? Math.max(0, Math.floor(age)) : 0;
  for (const group of AGE_GROUPS) {
    if (safeAge >= group.minAge && (group.maxAge === null || safeAge <= group.maxAge)) {
      return group;
    }
  }
  return AGE_GROUPS[AGE_GROUPS.length - 1];
}

export function calculatePullupsPoints(reps: number, failed: boolean = false): number {
  if (failed || !Number.isFinite(reps) || reps <= 0) return 0;
  const intReps = Math.floor(reps);
  for (const row of PULLUPS_POINTS_TABLE) {
    if (intReps >= row.threshold) {
      return row.points;
    }
  }
  return 0;
}

export function calculateMedicineBallPoints(meters: number, failed: boolean = false): number {
  if (failed || !Number.isFinite(meters) || meters <= 0) return 0;
  const distanceCm = Math.round(meters * 100);
  if (distanceCm < 500) return 0;
  for (const row of MEDICINE_BALL_CM_TABLE) {
    if (distanceCm >= row.threshold) {
      return row.points;
    }
  }
  return 0;
}

export function calculateEnvelopeRunPoints(
  seconds: number | null,
  failed: boolean = false,
): number {
  if (failed || seconds === null || !Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  const hundredths = Math.round(seconds * 100);
  for (const row of ENVELOPE_RUN_HUNDREDTHS_TABLE) {
    if (hundredths <= row.threshold) {
      return row.points;
    }
  }
  return 0;
}

export function getBeepTestMaxShuttle(level: number): number {
  const clampedLevel = Math.max(
    BEEP_TEST_MIN_LEVEL,
    Math.min(BEEP_TEST_MAX_LEVEL, Math.floor(level)),
  );
  return BEEP_TEST_LEVEL_MAX_SHUTTLES[clampedLevel] ?? 7;
}

export function clampBeepTestInput(input: BeepTestInput): BeepTestInput {
  const level = Math.max(
    BEEP_TEST_MIN_LEVEL,
    Math.min(BEEP_TEST_MAX_LEVEL, Math.floor(input.level || BEEP_TEST_MIN_LEVEL)),
  );
  const maxShuttle = getBeepTestMaxShuttle(level);
  const shuttle = Math.max(1, Math.min(maxShuttle, Math.floor(input.shuttle || 1)));
  return { level, shuttle };
}

export function getBeepTestTotalShuttles(input: BeepTestInput): number {
  const clamped = clampBeepTestInput(input);
  let total = 0;
  for (let lvl = BEEP_TEST_MIN_LEVEL; lvl < clamped.level; lvl += 1) {
    total += getBeepTestMaxShuttle(lvl);
  }
  return total + clamped.shuttle;
}

export function getBeepTestDistanceMeters(input: BeepTestInput): number {
  return getBeepTestTotalShuttles(input) * BEEP_TEST_SHUTTLE_METERS;
}

export function calculateBeepTestPoints(
  input: BeepTestInput,
  failed: boolean = false,
): number {
  if (failed) return 0;
  const totalShuttles = getBeepTestTotalShuttles(input);
  if (totalShuttles < BEEP_TEST_FIRST_SCORING_SHUTTLE_INDEX) {
    return 0;
  }
  const points = totalShuttles - (BEEP_TEST_FIRST_SCORING_SHUTTLE_INDEX - 1);
  return Math.min(PSP_FITNESS_MAX_TRIAL_POINTS, Math.max(0, points));
}

export function getGradeDefinition(totalRounded: number): GradeThresholdDefinition {
  for (const def of GRADE_THRESHOLDS) {
    if (totalRounded >= def.minPoints) {
      return def;
    }
  }
  return GRADE_THRESHOLDS[GRADE_THRESHOLDS.length - 1];
}

export function getNextGradeHint(
  totalExact: number,
  totalRounded: number,
  currentGrade: FitnessGradeValue,
): NextGradeHint | null {
  if (currentGrade >= 6) return null;
  const nextGrade = (currentGrade + 1) as FitnessGradeValue;
  const nextDef = GRADE_THRESHOLDS.find((g) => g.grade === nextGrade);
  if (!nextDef) return null;

  const missingRoundedPoints = Math.max(1, nextDef.minPoints - totalRounded);
  // Math.round(x) osiąga nextDef.minPoints przy x >= nextDef.minPoints - 0.5
  const minExactRequired = nextDef.minPoints - 0.5;
  const missingExactAveragePoints = Math.max(
    0.01,
    Math.round((minExactRequired - totalExact) * 100) / 100,
  );

  return {
    nextGrade: nextDef.grade,
    nextGradeLabel: nextDef.label,
    minPointsNeeded: nextDef.minPoints,
    missingRoundedPoints,
    missingExactAveragePoints,
    isPassTarget: currentGrade === 1,
  };
}

export function calculatePspFitness(input: PspFitnessInput): PspFitnessResult {
  const firstTrialType = getFirstTrialType(input.gender, input.serviceType);
  const firstTrialLabel =
    firstTrialType === 'pullups'
      ? 'Podciąganie się na drążku'
      : 'Rzut piłką lekarską 2 kg';

  const ageGroup = getAgeGroup(input.age);
  const isVoluntary = isTestVoluntary(input.age, input.serviceType);
  const preferencePoints = ageGroup.preferencePoints;

  const trial1Points =
    firstTrialType === 'pullups'
      ? calculatePullupsPoints(input.pullups, Boolean(input.pullupsFailed))
      : calculateMedicineBallPoints(input.medicineBallMeters, Boolean(input.medicineBallFailed));

  const trial2Points = calculateEnvelopeRunPoints(
    input.envelopeRunSeconds,
    Boolean(input.envelopeRunFailed),
  );

  const clampedBeep = clampBeepTestInput(input.beepTest);
  const beepTestTotalShuttles = input.beepTestFailed ? 0 : getBeepTestTotalShuttles(clampedBeep);
  const beepTestDistanceMeters = beepTestTotalShuttles * BEEP_TEST_SHUTTLE_METERS;
  const trial3Points = calculateBeepTestPoints(clampedBeep, Boolean(input.beepTestFailed));

  const trialsSum = trial1Points + trial2Points + trial3Points;
  const rawAverage = trialsSum / 3;
  const totalExact = rawAverage + preferencePoints;
  const totalRounded = Math.round(totalExact);

  const gradeDef = getGradeDefinition(totalRounded);
  const nextGradeHint = getNextGradeHint(totalExact, totalRounded, gradeDef.grade);

  return {
    firstTrialType,
    firstTrialLabel,
    isVoluntary,
    ageGroup,
    preferencePoints,
    trial1Points,
    trial2Points,
    trial3Points,
    trialsSum,
    rawAverage,
    totalExact,
    totalRounded,
    grade: gradeDef.grade,
    gradeLabel: gradeDef.label,
    passed: gradeDef.passed,
    beepTestDistanceMeters,
    beepTestTotalShuttles,
    nextGradeHint,
  };
}
