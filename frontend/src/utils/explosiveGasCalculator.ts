export type CalibrationGasKey = 'metan' | 'pentan';

export type MeasuredGasKey =
  | 'aceton'
  | 'acetylen'
  | 'benzen'
  | 'butan'
  | 'etan'
  | 'etanol'
  | 'etylen'
  | 'heksan'
  | 'ksylen'
  | 'metan'
  | 'metanol'
  | 'pentan'
  | 'propan'
  | 'styren'
  | 'toluen'
  | 'wodor';

export interface CalibrationGasOption {
  key: CalibrationGasKey;
  label: string;
  formula: string;
}

export interface ExplosiveGasSpec {
  key: MeasuredGasKey;
  label: string;
  formula: string;
  factors: Record<CalibrationGasKey, number>;
}

export const CALIBRATION_GASES: readonly CalibrationGasOption[] = [
  { key: 'metan', label: 'Metan', formula: 'CH₄' },
  { key: 'pentan', label: 'Pentan', formula: 'C₅H₁₂' },
];

export const EXPLOSIVE_GASES: readonly ExplosiveGasSpec[] = [
  { key: 'aceton', label: 'Aceton', formula: 'C₃H₆O', factors: { metan: 1.7, pentan: 0.9 } },
  { key: 'acetylen', label: 'Acetylen', formula: 'C₂H₂', factors: { metan: 1.3, pentan: 0.7 } },
  { key: 'benzen', label: 'Benzen', formula: 'C₆H₆', factors: { metan: 1.9, pentan: 1.0 } },
  { key: 'butan', label: 'Butan', formula: 'C₄H₁₀', factors: { metan: 1.7, pentan: 0.9 } },
  { key: 'etan', label: 'Etan', formula: 'C₂H₆', factors: { metan: 1.3, pentan: 0.7 } },
  { key: 'etanol', label: 'Etanol', formula: 'C₂H₅OH', factors: { metan: 1.5, pentan: 0.8 } },
  { key: 'etylen', label: 'Etylen', formula: 'C₂H₄', factors: { metan: 1.3, pentan: 0.7 } },
  { key: 'heksan', label: 'Heksan', formula: 'C₆H₁₄', factors: { metan: 2.3, pentan: 1.3 } },
  { key: 'ksylen', label: 'Ksylen', formula: 'C₈H₁₀', factors: { metan: 2.5, pentan: 1.3 } },
  { key: 'metan', label: 'Metan', formula: 'CH₄', factors: { metan: 1.0, pentan: 0.5 } },
  { key: 'metanol', label: 'Metanol', formula: 'CH₃OH', factors: { metan: 1.1, pentan: 0.6 } },
  { key: 'pentan', label: 'Pentan', formula: 'C₅H₁₂', factors: { metan: 1.9, pentan: 1.0 } },
  { key: 'propan', label: 'Propan', formula: 'C₃H₈', factors: { metan: 1.6, pentan: 0.8 } },
  { key: 'styren', label: 'Styren', formula: 'C₈H₈', factors: { metan: 2.2, pentan: 1.1 } },
  { key: 'toluen', label: 'Toluen', formula: 'C₇H₈', factors: { metan: 2.1, pentan: 1.1 } },
  { key: 'wodor', label: 'Wodór', formula: 'H₂', factors: { metan: 1.0, pentan: 0.5 } },
];

export const EXPLOSIVE_GAS_MAP: Record<MeasuredGasKey, ExplosiveGasSpec> = EXPLOSIVE_GASES.reduce(
  (acc, spec) => {
    acc[spec.key] = spec;
    return acc;
  },
  {} as Record<MeasuredGasKey, ExplosiveGasSpec>,
);

export const QUICK_MEASURED_GASES: readonly MeasuredGasKey[] = [
  'metan',
  'propan',
  'butan',
  'acetylen',
  'wodor',
];

export const LEL_MIN = 0;
export const LEL_MAX = 100;
export const LEL_PRESETS: readonly number[] = [5, 10, 20, 50, 100];

export const EXPLOSIVE_GAS_DEFAULTS = {
  inputLel: '50',
  calibrationGas: 'metan' as CalibrationGasKey,
  measuredGas: 'metan' as MeasuredGasKey,
};

export type GasAlertLevel = 'safe' | 'warning' | 'danger' | 'explosive';

export interface ExplosiveGasInput {
  inputLel: number | null;
  calibrationGas: CalibrationGasKey;
  measuredGas: MeasuredGasKey;
}

export interface ExplosiveGasResult {
  valid: boolean;
  validationError?: string;
  inputLel: number;
  factor: number;
  convertedLel: number;
  alertLevel: GasAlertLevel;
  alertTitle: string;
  alertMessage: string;
  measuredGasSpec: ExplosiveGasSpec;
  calibrationGasOption: CalibrationGasOption;
}

export function parseSafeGasLel(raw: string): number | null {
  const cleaned = (raw || '').trim().replace(',', '.');
  if (!cleaned || cleaned === '.' || cleaned === '-' || cleaned === '+') {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function sanitizeGasLelInput(raw: string): string {
  const normalized = (raw || '').replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const parts = normalized.split('.');
  if (parts.length <= 1) return normalized;
  return `${parts[0]}.${parts.slice(1).join('').slice(0, 1)}`;
}

export function clampGasLel(value: number): number {
  const clamped = Math.max(LEL_MIN, Math.min(LEL_MAX, value));
  return Math.round(clamped * 10) / 10;
}

export function formatDecimalPl(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(decimals).replace('.', ',');
}

export function getGasFactor(
  measuredGas: MeasuredGasKey,
  calibrationGas: CalibrationGasKey,
): number {
  const spec = EXPLOSIVE_GAS_MAP[measuredGas];
  return spec ? spec.factors[calibrationGas] : 1;
}

export function calculateExplosiveGasLel(input: ExplosiveGasInput): ExplosiveGasResult {
  const measuredGasSpec = EXPLOSIVE_GAS_MAP[input.measuredGas] ?? EXPLOSIVE_GAS_MAP.metan;
  const calibrationGasOption =
    CALIBRATION_GASES.find((c) => c.key === input.calibrationGas) ?? CALIBRATION_GASES[0];
  const factor = measuredGasSpec.factors[calibrationGasOption.key];

  if (input.inputLel === null || !Number.isFinite(input.inputLel)) {
    return {
      valid: false,
      validationError: 'Podaj wartość od 0 do 100 %LEL.',
      inputLel: 0,
      factor,
      convertedLel: 0,
      alertLevel: 'safe',
      alertTitle: '',
      alertMessage: '',
      measuredGasSpec,
      calibrationGasOption,
    };
  }

  if (input.inputLel < LEL_MIN || input.inputLel > LEL_MAX) {
    return {
      valid: false,
      validationError: 'Podaj wartość od 0 do 100 %LEL.',
      inputLel: input.inputLel,
      factor,
      convertedLel: 0,
      alertLevel: 'safe',
      alertTitle: '',
      alertMessage: '',
      measuredGasSpec,
      calibrationGasOption,
    };
  }

  const convertedLel = Math.round(input.inputLel * factor * 10) / 10;

  let alertLevel: GasAlertLevel = 'safe';
  let alertTitle = 'Poniżej progu alarmowego A1';
  let alertMessage = 'Stężenie poniżej 10 %LEL — monitoruj atmosferę na bieżąco.';

  if (convertedLel >= 100) {
    alertLevel = 'explosive';
    alertTitle = 'PRZEKROCZONO 100 %LEL (DGW)!';
    alertMessage =
      'Atmosfera wybuchowa (powyżej Dolnej Granicy Wybuchowości). Natychmiast wycofaj ratowników i wyeliminuj źródła zapłonu!';
  } else if (convertedLel >= 20) {
    alertLevel = 'danger';
    alertTitle = 'Przekroczony próg alarmowy A2 (≥ 20 %LEL)';
    alertMessage = 'Wysokie zagrożenie wybuchem — ewakuuj strefę, zakaz prac iskrzących, intensywna wentylacja.';
  } else if (convertedLel >= 10) {
    alertLevel = 'warning';
    alertTitle = 'Przekroczony próg alarmowy A1 (≥ 10 %LEL)';
    alertMessage = 'Podwyższone stężenie gazu palnego — zachowaj ostrożność, szukaj źródła wycieku i wietrz pomieszczenie.';
  }

  return {
    valid: true,
    inputLel: input.inputLel,
    factor,
    convertedLel,
    alertLevel,
    alertTitle,
    alertMessage,
    measuredGasSpec,
    calibrationGasOption,
  };
}
