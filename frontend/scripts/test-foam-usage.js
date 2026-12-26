/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const calcPath = path.resolve(__dirname, '..', 'src', 'utils', 'foamUsageCalculator.ts');
const src = fs.readFileSync(calcPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const foam = mod.exports;

// 1. Stałe domyślne i presety objętości
assert.strictEqual(foam.FOAM_DEFAULT_VOLUME_L, 250);
assert.deepStrictEqual(foam.FOAM_VOLUME_PRESETS, [100, 200, 250, 300, 350, 500]);

// 2. Domyślne parametry: 250 l, 3%, 200 l/min -> 6 l/min, 41 min 40 s (2500 s)
const def = foam.calculateFoamUsage({
  concentrateVolumeL: foam.FOAM_DEFAULT_VOLUME_L,
  concentrationPercent: foam.FOAM_DEFAULT_CONCENTRATION,
  flowRateLpm: foam.FOAM_DEFAULT_FLOW_LPM,
});
assert.strictEqual(def.valid, true);
assert.strictEqual(def.concentrateRateLpm, 6);
assert.strictEqual(def.waterRateLpm, 194);
assert.strictEqual(def.durationSeconds, 2500);
assert.strictEqual(foam.formatTimerClock(def.durationSeconds), '41:40');
assert.strictEqual(foam.formatDurationHuman(def.durationSeconds), '41 min 40 s');
assert.strictEqual(def.canisters20L, 12.5);

// 2. Min stężenie 0,5%, 200 l/min, 60 l -> 1 l/min -> 60 min (01:00:00)
const minConc = foam.calculateFoamUsage({
  concentrateVolumeL: 60,
  concentrationPercent: 0.5,
  flowRateLpm: 200,
});
assert.strictEqual(minConc.valid, true);
assert.strictEqual(minConc.concentrateRateLpm, 1);
assert.strictEqual(minConc.durationSeconds, 3600);
assert.strictEqual(foam.formatTimerClock(minConc.durationSeconds), '01:00:00');
assert.strictEqual(foam.formatDurationHuman(minConc.durationSeconds), '1 h 00 min');

// 3. Max stężenie 6%, 400 l/min, 120 l -> 24 l/min -> 5 min (05:00)
const maxConc = foam.calculateFoamUsage({
  concentrateVolumeL: 120,
  concentrationPercent: 6,
  flowRateLpm: 400,
});
assert.strictEqual(maxConc.valid, true);
assert.strictEqual(maxConc.concentrateRateLpm, 24);
assert.strictEqual(maxConc.durationSeconds, 300);
assert.strictEqual(foam.formatTimerClock(maxConc.durationSeconds), '05:00');

// 4. Walidacje brzegowe (stężenie poza 0,5-6%, puste/zerowe wartości)
assert.strictEqual(
  foam.calculateFoamUsage({ concentrateVolumeL: 200, concentrationPercent: 0.4, flowRateLpm: 200 }).valid,
  false,
);
assert.strictEqual(
  foam.calculateFoamUsage({ concentrateVolumeL: 200, concentrationPercent: 6.5, flowRateLpm: 200 }).valid,
  false,
);
assert.strictEqual(
  foam.calculateFoamUsage({ concentrateVolumeL: 0, concentrationPercent: 3, flowRateLpm: 200 }).valid,
  false,
);
assert.strictEqual(
  foam.calculateFoamUsage({ concentrateVolumeL: 200, concentrationPercent: 3, flowRateLpm: 0 }).valid,
  false,
);

// 5. Bezpieczne parsowanie i clampowanie stężenia
assert.strictEqual(foam.parseSafePositiveNumber(''), null);
assert.strictEqual(foam.parseSafePositiveNumber('1,5'), 1.5);
assert.strictEqual(foam.clampConcentration(0.1), 0.5);
assert.strictEqual(foam.clampConcentration(9), 6);

console.log('ALL FOAM USAGE CALCULATOR TESTS PASSED');
