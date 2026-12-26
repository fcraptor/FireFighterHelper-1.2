export const FOAM_MIN_CONCENTRATION = 0.5;
export const FOAM_MAX_CONCENTRATION = 6.0;
export const FOAM_DEFAULT_CONCENTRATION = 3.0;
export const FOAM_DEFAULT_FLOW_LPM = 200;
export const FOAM_DEFAULT_VOLUME_L = 250;
export const FOAM_CANISTER_LITERS = 20;

export const FOAM_CONCENTRATION_PRESETS = [0.5, 1, 2, 3, 6] as const;
export const FOAM_FLOW_PRESETS = [100, 200, 400, 600, 800] as const;
export const FOAM_VOLUME_PRESETS = [100, 200, 250, 300, 350, 500] as const;

export interface FoamUsageInput {
  /** Dostępna ilość koncentratu (środka pianotwórczego) [l] */
  concentrateVolumeL: number;
  /** Stężenie dozowania [%] — zakres 0,5% – 6% */
  concentrationPercent: number;
  /** Wydajność roztworu wodno-pianowego [l/min] */
  flowRateLpm: number;
}

export interface FoamUsageResult {
  valid: boolean;
  error?: string;
  /** Zużycie koncentratu [l/min] */
  concentrateRateLpm: number;
  /** Zużycie wody [l/min] */
  waterRateLpm: number;
  /** Czas podawania w minutach (dokładny) */
  durationMinutes: number;
  /** Czas podawania w pełnych sekundach */
  durationSeconds: number;
  /** Łączna ilość wytworzonego roztworu [l] */
  totalSolutionL: number;
  /** Łączna potrzebna ilość wody [l] */
  totalWaterL: number;
  /** Ekwiwalent w kanistrach 20 l */
  canisters20L: number;
}

export function parseSafePositiveNumber(raw: string): number | null {
  const normalized = (raw ?? '').replace(',', '.').replace(/\s+/g, '').trim();
  if (!normalized || normalized === '.' || normalized === '-') return null;
  const val = Number(normalized);
  if (!Number.isFinite(val) || val < 0) return null;
  return val;
}

export function sanitizeDecimalInput(raw: string): string {
  const cleaned = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

export function clampConcentration(value: number): number {
  const clamped = Math.min(FOAM_MAX_CONCENTRATION, Math.max(FOAM_MIN_CONCENTRATION, value));
  return Math.round(clamped * 10) / 10;
}

export function calculateFoamUsage(input: FoamUsageInput): FoamUsageResult {
  const { concentrateVolumeL, concentrationPercent, flowRateLpm } = input;

  if (!Number.isFinite(concentrateVolumeL) || concentrateVolumeL <= 0) {
    return invalidResult('Podaj dodatnią ilość środka pianotwórczego (w litrach).');
  }
  if (
    !Number.isFinite(concentrationPercent) ||
    concentrationPercent < FOAM_MIN_CONCENTRATION ||
    concentrationPercent > FOAM_MAX_CONCENTRATION
  ) {
    return invalidResult(
      `Stężenie musi mieścić się w zakresie od ${FOAM_MIN_CONCENTRATION.toString().replace('.', ',')}% do ${FOAM_MAX_CONCENTRATION}%.`,
    );
  }
  if (!Number.isFinite(flowRateLpm) || flowRateLpm <= 0) {
    return invalidResult('Podaj dodatnią wydajność podawania (w l/min).');
  }

  const ratio = concentrationPercent / 100;
  const concentrateRateLpm = flowRateLpm * ratio;
  const waterRateLpm = flowRateLpm - concentrateRateLpm;
  const durationMinutes = concentrateVolumeL / concentrateRateLpm;
  const durationSeconds = Math.max(0, Math.round(durationMinutes * 60));
  const totalSolutionL = concentrateVolumeL / ratio;
  const totalWaterL = Math.max(0, totalSolutionL - concentrateVolumeL);
  const canisters20L = concentrateVolumeL / FOAM_CANISTER_LITERS;

  return {
    valid: true,
    concentrateRateLpm,
    waterRateLpm,
    durationMinutes,
    durationSeconds,
    totalSolutionL,
    totalWaterL,
    canisters20L,
  };
}

function invalidResult(error: string): FoamUsageResult {
  return {
    valid: false,
    error,
    concentrateRateLpm: 0,
    waterRateLpm: 0,
    durationMinutes: 0,
    durationSeconds: 0,
    totalSolutionL: 0,
    totalWaterL: 0,
    canisters20L: 0,
  };
}

/**
 * Formatuje sekundy jako MM:SS (poniżej 1 h) lub HH:MM:SS (od 1 h wzwyż).
 */
export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Formatuje czas w sposób czytelny słownie, np. "33 min 20 s" lub "1 h 06 min".
 */
export function formatDurationHuman(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return seconds > 0
      ? `${hours} h ${String(minutes).padStart(2, '0')} min ${String(seconds).padStart(2, '0')} s`
      : `${hours} h ${String(minutes).padStart(2, '0')} min`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes} min ${String(seconds).padStart(2, '0')} s` : `${minutes} min`;
  }
  return `${seconds} s`;
}

export function formatPlNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(maxDecimals));
  return rounded.toString().replace('.', ',');
}
