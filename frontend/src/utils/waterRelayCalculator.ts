// ============================================================
// WATER RELAY CALCULATOR (Standard PSP)
// Pure calculation engine separated from UI
// ============================================================

export type HoseLayoutKey = 'W75' | '2xW75' | 'W110' | '2xW110';

export type SupplyModeKey = 'relay' | 'buffer';

export interface HoseSpec {
  key: HoseLayoutKey;
  label: string;
  /** Pressure loss in bar / 100 m at 1000 l/min in a single hose */
  k: number;
  /** Number of parallel hose lines */
  n: number;
  /** Maximum working pressure in bar */
  maxPressure: number;
}

export const HOSE_LENGTH = 20; // meters per standard PSP hose section

export const HOSE_SPECS: Record<HoseLayoutKey, HoseSpec> = {
  W75: { key: 'W75', label: 'W75', k: 2.15, n: 1, maxPressure: 15 },
  '2xW75': { key: '2xW75', label: '2×W75', k: 2.15, n: 2, maxPressure: 15 },
  W110: { key: 'W110', label: 'W110', k: 0.30, n: 1, maxPressure: 12 },
  '2xW110': { key: '2xW110', label: '2×W110', k: 0.30, n: 2, maxPressure: 12 },
};

export const HOSE_LAYOUT_ORDER: readonly HoseLayoutKey[] = ['W75', '2xW75', 'W110', '2xW110'] as const;

export const SUPPLY_MODES: Record<
  SupplyModeKey,
  { key: SupplyModeKey; label: string; shortLabel: string; pressureBar: number; description: string }
> = {
  relay: {
    key: 'relay',
    label: 'Przetłaczanie (1,5 bar)',
    shortLabel: 'Przetłaczanie\n(1,5 bar)',
    pressureBar: 1.5,
    description: 'Zasilanie kolejnej pompy (ochrona przed kawitacją)',
  },
  buffer: {
    key: 'buffer',
    label: 'Przepompowywanie (0,5 bar)',
    shortLabel: 'Przepompowywanie\n(0,5 bar)',
    pressureBar: 0.5,
    description: 'Zrzut do zbiornika buforowego',
  },
};

export interface BaseRelayInputs {
  hoseLayout: HoseLayoutKey;
  pumpPressureBar: number | null;
  elevationDiffM: number | null;
  supplyMode: SupplyModeKey;
  terrainCorrection: boolean;
}

export interface Mode1FlowInputs extends BaseRelayInputs {
  distanceM: number | null;
  pumpMaxFlowLpm: number | null;
}

export interface Mode2RelayInputs extends BaseRelayInputs {
  flowLpm: number | null;
  totalDistanceM: number | null;
}

export type WarningSeverity = 'warning' | 'danger';

export interface OperationalWarning {
  id: 'uneconomical_w75' | 'static_overpressure' | 'working_pressure_exceeded';
  severity: WarningSeverity;
  message: string;
}

export interface Mode1FlowResult {
  valid: boolean;
  error?: string;
  maxFlowLpm?: number;
  lineCapacityLpm?: number;
  pumpMaxFlowLpm?: number;
  limitedByPump?: boolean;
  flowPerLineLpm?: number;
  availablePressureBar?: number;
  lossPer100m?: number;
  roundedDistanceM?: number;
  sectionsPerLine?: number;
  totalSections?: number;
  linesCount: number;
  warnings: OperationalWarning[];
}

export interface Mode2Result {
  valid: boolean;
  error?: string;
  lossPer100m?: number;
  pressurePerPump?: number;
  roundedDistanceM?: number;
  sectionsPerLine?: number;
  totalSections?: number;
  linesCount: number;
  totalFrictionLossBar?: number;
  elevationLossBar?: number;
  totalRequiredPressureBar?: number;
  pumpsCount?: number;
  intermediatePumps?: number;
  avgSpacingM?: number;
  avgSpacingSections?: number;
  hasElevationSlope: boolean;
  warnings: OperationalWarning[];
}

export const MODE1_DEFAULTS = {
  hoseLayout: 'W75' as HoseLayoutKey,
  distanceM: '300',
  pumpMaxFlowLpm: '2400',
  pumpPressureBar: '7',
  elevationDiffM: '0',
  supplyMode: 'relay' as SupplyModeKey,
  terrainCorrection: true,
};

export const MODE2_DEFAULTS = {
  hoseLayout: 'W110' as HoseLayoutKey,
  flowLpm: '1000',
  pumpPressureBar: '7',
  elevationDiffM: '0',
  supplyMode: 'relay' as SupplyModeKey,
  terrainCorrection: true,
  totalDistanceM: '1000',
};

/**
 * Safely parses numeric text input (supports comma decimals, negative values, incomplete strings).
 * Returns null for empty or incomplete input like "-" or ".".
 */
export function parseSafeNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const normalized = raw.replace(/\s+/g, '').replace(',', '.');
  if (
    normalized === '' ||
    normalized === '-' ||
    normalized === '+' ||
    normalized === '.' ||
    normalized === '-.' ||
    normalized === '+.'
  ) {
    return null;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatDecimalPl(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const fixed = value.toFixed(decimals);
  return fixed.replace('.', ',');
}

/**
 * Pressure loss per 100 m [bar / 100 m]
 */
export function calculateLossPer100m(
  hoseLayout: HoseLayoutKey,
  flowLpm: number,
  terrainCorrection: boolean,
): number {
  const spec = HOSE_SPECS[hoseLayout];
  const terrainFactor = terrainCorrection ? 1.15 : 1.0;
  const flowPerLine = flowLpm / spec.n;
  return spec.k * Math.pow(flowPerLine / 1000, 2) * terrainFactor;
}

/**
 * Evaluates operational warnings based on inputs and flow.
 */
export function evaluateOperationalWarnings(
  inputs: BaseRelayInputs & { flowLpm: number | null },
): OperationalWarning[] {
  const warnings: OperationalWarning[] = [];
  const spec = HOSE_SPECS[inputs.hoseLayout];
  const Q = inputs.flowLpm;
  const P_wyj = inputs.pumpPressureBar;
  const dH = inputs.elevationDiffM;

  // 1. Uneconomical layout: single W75 with Q > 800 l/min
  if (inputs.hoseLayout === 'W75' && Q !== null && Q > 800) {
    warnings.push({
      id: 'uneconomical_w75',
      severity: 'warning',
      message:
        'Wysokie straty ciśnienia dla pojedynczej linii W75. Rozważ układ 2×W75 lub W110.',
    });
  }

  // 2. Working pressure exceeded: P_wyj > maxPressure
  if (P_wyj !== null && P_wyj > spec.maxPressure) {
    warnings.push({
      id: 'working_pressure_exceeded',
      severity: 'danger',
      message: `Uwaga: ciśnienie tłoczenia (${formatDecimalPl(P_wyj, 1)} bar) przekracza dopuszczalne ciśnienie robocze węża (${spec.maxPressure} bar) dla układu ${spec.label}.`,
    });
  }

  // 3. Static overpressure on downhill slope: dH < 0 and P_wyj + |dH|/10 > maxPressure
  if (P_wyj !== null && dH !== null && dH < 0) {
    const pStatic = P_wyj + Math.abs(dH) / 10;
    if (pStatic > spec.maxPressure) {
      warnings.push({
        id: 'static_overpressure',
        severity: 'danger',
        message: `Uwaga: ciśnienie statyczne (${formatDecimalPl(pStatic, 1)} bar) przekracza ciśnienie robocze węża (${spec.maxPressure} bar) przy zamknięciu prądownicy!`,
      });
    }
  }

  return warnings;
}

/**
 * Mode 1: Achievable flow [l/min] for 1 pump at a given distance from PCW to fire.
 *
 * From p_avail = k * (q_line / 1000)^2 * c_teren * (L_rounded / 100):
 * q_line = 1000 * sqrt((p_avail * 100) / (k * c_teren * L_rounded))
 * Q_max = n * q_line (floored to whole l/min for safety margin)
 */
export function calculateMode1MaxFlow(inputs: Mode1FlowInputs): Mode1FlowResult {
  const spec = HOSE_SPECS[inputs.hoseLayout];
  const baseWarnings = evaluateOperationalWarnings({ ...inputs, flowLpm: null });

  if (inputs.distanceM === null || inputs.distanceM <= 0) {
    return {
      valid: false,
      error: 'Podaj odległość od punktu czerpania wody (PCW) do pożaru większą od 0 m.',
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  if (inputs.pumpMaxFlowLpm === null || inputs.pumpMaxFlowLpm <= 0) {
    return {
      valid: false,
      error: 'Podaj wydajność pompy większą od 0 l/min.',
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  if (inputs.pumpPressureBar === null || inputs.pumpPressureBar <= 0) {
    return {
      valid: false,
      error: 'Podaj poprawne ciśnienie tłoczenia pompy (większe od 0 bar).',
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  if (inputs.elevationDiffM === null) {
    return {
      valid: false,
      error: 'Podaj poprawną różnicę wysokości terenu (np. 0, +15 lub -10 m).',
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  const pIn = SUPPLY_MODES[inputs.supplyMode].pressureBar;
  const pAvail = inputs.pumpPressureBar - pIn - inputs.elevationDiffM / 10;

  if (pAvail <= 0) {
    return {
      valid: false,
      error:
        'Brak zapasu ciśnienia dla jednej pompy przy tej różnicy wysokości — użyj Trybu 2 (przetłaczanie) lub zwiększ ciśnienie.',
      availablePressureBar: pAvail,
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  const roundedDistanceM = Math.ceil(inputs.distanceM / HOSE_LENGTH) * HOSE_LENGTH;
  const sectionsPerLine = roundedDistanceM / HOSE_LENGTH;
  const totalSections = sectionsPerLine * spec.n;
  const terrainFactor = inputs.terrainCorrection ? 1.15 : 1.0;

  const denominator = spec.k * terrainFactor * roundedDistanceM;
  if (!Number.isFinite(denominator) || denominator <= 0) {
    return {
      valid: false,
      error: 'Nie można wyliczyć wydajności dla podanych parametrów.',
      linesCount: spec.n,
      warnings: baseWarnings,
    };
  }

  const rawFlowPerLine = 1000 * Math.sqrt((pAvail * 100) / denominator);
  const rawTotalFlow = rawFlowPerLine * spec.n;
  const lineCapacityLpm = Math.max(0, Math.floor(rawTotalFlow));
  const pumpMaxFlowLpm = Math.floor(inputs.pumpMaxFlowLpm);
  const limitedByPump = lineCapacityLpm > pumpMaxFlowLpm;
  const maxFlowLpm = Math.min(lineCapacityLpm, pumpMaxFlowLpm);
  const flowPerLineLpm = Math.floor(maxFlowLpm / spec.n);
  const lossPer100m = calculateLossPer100m(inputs.hoseLayout, maxFlowLpm, inputs.terrainCorrection);

  const warnings = evaluateOperationalWarnings({ ...inputs, flowLpm: maxFlowLpm });

  return {
    valid: true,
    maxFlowLpm,
    lineCapacityLpm,
    pumpMaxFlowLpm,
    limitedByPump,
    flowPerLineLpm,
    availablePressureBar: pAvail,
    lossPer100m,
    roundedDistanceM,
    sectionsPerLine,
    totalSections,
    linesCount: spec.n,
    warnings,
  };
}

/**
 * Mode 2: Water relay planning (pump count, spacing & hose demand)
 */
export function calculateMode2RelayPlan(inputs: Mode2RelayInputs): Mode2Result {
  const spec = HOSE_SPECS[inputs.hoseLayout];
  const warnings = evaluateOperationalWarnings(inputs);
  const hasElevationSlope = inputs.elevationDiffM !== null && inputs.elevationDiffM !== 0;

  if (inputs.totalDistanceM === null || inputs.totalDistanceM <= 0) {
    return {
      valid: false,
      error: 'Podaj całkowity dystans od PCW do pożaru większy od 0 m.',
      linesCount: spec.n,
      hasElevationSlope,
      warnings,
    };
  }

  if (inputs.flowLpm === null || inputs.flowLpm <= 0) {
    return {
      valid: false,
      error: 'Podaj poprawną wydajność większą od 0 l/min.',
      linesCount: spec.n,
      hasElevationSlope,
      warnings,
    };
  }

  if (inputs.pumpPressureBar === null || inputs.pumpPressureBar <= 0) {
    return {
      valid: false,
      error: 'Podaj poprawne ciśnienie tłoczenia pompy (większe od 0 bar).',
      linesCount: spec.n,
      hasElevationSlope,
      warnings,
    };
  }

  if (inputs.elevationDiffM === null) {
    return {
      valid: false,
      error: 'Podaj poprawną różnicę wysokości terenu (np. 0, +15 lub -10 m).',
      linesCount: spec.n,
      hasElevationSlope,
      warnings,
    };
  }

  const pIn = SUPPLY_MODES[inputs.supplyMode].pressureBar;
  const pPerPump = inputs.pumpPressureBar - pIn;

  if (pPerPump <= 0) {
    return {
      valid: false,
      error: `Ciśnienie tłoczenia pompy musi być wyższe niż ciśnienie końcowe (${formatDecimalPl(pIn, 1)} bar).`,
      linesCount: spec.n,
      hasElevationSlope,
      warnings,
    };
  }

  const r100 = calculateLossPer100m(inputs.hoseLayout, inputs.flowLpm, inputs.terrainCorrection);
  const roundedDistanceM = Math.ceil(inputs.totalDistanceM / HOSE_LENGTH) * HOSE_LENGTH;
  const sectionsPerLine = roundedDistanceM / HOSE_LENGTH;
  const totalSections = sectionsPerLine * spec.n;
  const totalFrictionLossBar = r100 * (roundedDistanceM / 100);
  const elevationLossBar = inputs.elevationDiffM / 10;
  const totalRequiredPressureBar = totalFrictionLossBar + elevationLossBar;

  const pumpsCount = Math.max(1, Math.ceil(totalRequiredPressureBar / pPerPump));
  const intermediatePumps = pumpsCount - 1;
  const avgSpacingM = Math.floor(roundedDistanceM / pumpsCount / HOSE_LENGTH) * HOSE_LENGTH;
  const avgSpacingSections = avgSpacingM / HOSE_LENGTH;

  return {
    valid: true,
    lossPer100m: r100,
    pressurePerPump: pPerPump,
    roundedDistanceM,
    sectionsPerLine,
    totalSections,
    linesCount: spec.n,
    totalFrictionLossBar,
    elevationLossBar,
    totalRequiredPressureBar,
    pumpsCount,
    intermediatePumps,
    avgSpacingM,
    avgSpacingSections,
    hasElevationSlope,
    warnings,
  };
}

/**
 * Polish pluralization helper for pumps count summary
 */
export function formatPumpsSummary(pumpsCount: number): string {
  const intermediate = Math.max(0, pumpsCount - 1);

  const pumpWord = (() => {
    if (pumpsCount === 1) return 'pompa';
    const mod10 = pumpsCount % 10;
    const mod100 = pumpsCount % 100;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'pompy';
    return 'pomp';
  })();

  if (intermediate === 0) {
    return `${pumpsCount} ${pumpWord} (1 na PCW)`;
  }

  const intermediateWord = (() => {
    if (intermediate === 1) return 'pośrednia';
    const mod10 = intermediate % 10;
    const mod100 = intermediate % 100;
    if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'pośrednie';
    return 'pośrednich';
  })();

  return `${pumpsCount} ${pumpWord} (1 na PCW + ${intermediate} ${intermediateWord})`;
}

export function formatSectionsSummary(
  sectionsPerLine: number,
  totalSections: number,
  linesCount: number,
): string {
  if (linesCount === 1) {
    return `${totalSections} odc. × ${HOSE_LENGTH} m`;
  }
  return `${totalSections} odc. łącznie (${linesCount} × ${sectionsPerLine} odc.)`;
}
