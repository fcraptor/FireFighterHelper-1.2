/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const calcPath = path.resolve(__dirname, '..', 'src', 'utils', 'waterRelayCalculator.ts');
const src = fs.readFileSync(calcPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const calc = mod.exports;

// 1. Safe parsing of empty / incomplete inputs
assert.strictEqual(calc.parseSafeNumber(''), null);
assert.strictEqual(calc.parseSafeNumber('-'), null);
assert.strictEqual(calc.parseSafeNumber('+.'), null);
assert.strictEqual(calc.parseSafeNumber('7,5'), 7.5);
assert.strictEqual(calc.parseSafeNumber('-20'), -20);

// 2. Mode 1: Line-limited (W75, 340 m, pump 2400, P_wyj=7, P_wej=1.5, dH=0, +15%)
const m1 = calc.calculateMode1MaxFlow({
  hoseLayout: 'W75',
  distanceM: 340,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 7,
  elevationDiffM: 0,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1.valid, true);
assert.strictEqual(m1.maxFlowLpm, 808);
assert.strictEqual(m1.lineCapacityLpm, 808);
assert.strictEqual(m1.limitedByPump, false);
assert.strictEqual(m1.roundedDistanceM, 340);
assert.strictEqual(m1.sectionsPerLine, 17);
assert.strictEqual(m1.totalSections, 17);
assert.ok(m1.warnings.some((w) => w.id === 'uneconomical_w75' && w.severity === 'warning'));

// 3. Mode 1: Pump-limited (W110, 100 m, pump 2400 -> line allows ~4000+, capped to 2400)
const m1PumpLimited = calc.calculateMode1MaxFlow({
  hoseLayout: 'W110',
  distanceM: 100,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 7,
  elevationDiffM: 0,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1PumpLimited.valid, true);
assert.strictEqual(m1PumpLimited.maxFlowLpm, 2400);
assert.strictEqual(m1PumpLimited.limitedByPump, true);
assert.ok(m1PumpLimited.lineCapacityLpm > 2400);

// 4. Mode 1: Double line 2xW75 at 340 m with 2400 pump
const m1Double = calc.calculateMode1MaxFlow({
  hoseLayout: '2xW75',
  distanceM: 340,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 7,
  elevationDiffM: 0,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1Double.valid, true);
assert.strictEqual(m1Double.maxFlowLpm, 1617);
assert.strictEqual(m1Double.flowPerLineLpm, 808);
assert.strictEqual(m1Double.limitedByPump, false);
assert.strictEqual(m1Double.totalSections, 34);

// 5. Mode 1: Distance rounding UP to 20 m (305 -> 320 m = 16 sections)
const m1Rounded = calc.calculateMode1MaxFlow({
  hoseLayout: 'W110',
  distanceM: 305,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 7,
  elevationDiffM: 0,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1Rounded.valid, true);
assert.strictEqual(m1Rounded.roundedDistanceM, 320);
assert.strictEqual(m1Rounded.sectionsPerLine, 16);

// 6. Mode 1: dH > 0 exceeding available pressure
const m1NoMargin = calc.calculateMode1MaxFlow({
  hoseLayout: 'W75',
  distanceM: 300,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 7,
  elevationDiffM: 55,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1NoMargin.valid, false);
assert.ok(m1NoMargin.error.includes('Brak zapasu ciśnienia'));

// 7. Mode 1: Empty/zero pump flow validation
const m1NoPump = calc.calculateMode1MaxFlow({
  hoseLayout: 'W75',
  distanceM: 300,
  pumpMaxFlowLpm: null,
  pumpPressureBar: 7,
  elevationDiffM: 0,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1NoPump.valid, false);

// 8. Mode 1: dH < 0 causing static overpressure > 12 bar for W110
const m1Downhill = calc.calculateMode1MaxFlow({
  hoseLayout: 'W110',
  distanceM: 300,
  pumpMaxFlowLpm: 2400,
  pumpPressureBar: 8,
  elevationDiffM: -50,
  supplyMode: 'relay',
  terrainCorrection: true,
});
assert.strictEqual(m1Downhill.valid, true);
assert.ok(m1Downhill.warnings.some((w) => w.id === 'static_overpressure' && w.severity === 'danger'));

// 9. Mode 2: Rounding up to 20 m, double line 2xW110, elevation slope
const m2 = calc.calculateMode2RelayPlan({
  hoseLayout: '2xW110',
  flowLpm: 2000,
  pumpPressureBar: 7,
  elevationDiffM: 25,
  supplyMode: 'relay',
  terrainCorrection: true,
  totalDistanceM: 1005,
});
assert.strictEqual(m2.valid, true);
assert.strictEqual(m2.roundedDistanceM, 1020);
assert.strictEqual(m2.sectionsPerLine, 51);
assert.strictEqual(m2.totalSections, 102);
assert.strictEqual(m2.pumpsCount, 2);
assert.strictEqual(m2.intermediatePumps, 1);
assert.strictEqual(m2.avgSpacingM, 500);
assert.strictEqual(m2.avgSpacingSections, 25);
assert.strictEqual(m2.hasElevationSlope, true);

console.log('ALL PUMP-LIMITED & RELAY CALCULATOR TESTS PASSED!');
