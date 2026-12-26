/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const calcPath = path.resolve(__dirname, '..', 'src', 'utils', 'explosiveGasCalculator.ts');
const src = fs.readFileSync(calcPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const gas = mod.exports;

// 1. All 16 gases present with both Metan and Pentan factors
assert.strictEqual(gas.EXPLOSIVE_GASES.length, 16);
const expectedTable = {
  aceton: [1.7, 0.9],
  acetylen: [1.3, 0.7],
  benzen: [1.9, 1.0],
  butan: [1.7, 0.9],
  etan: [1.3, 0.7],
  etanol: [1.5, 0.8],
  etylen: [1.3, 0.7],
  heksan: [2.3, 1.3],
  ksylen: [2.5, 1.3],
  metan: [1.0, 0.5],
  metanol: [1.1, 0.6],
  pentan: [1.9, 1.0],
  propan: [1.6, 0.8],
  styren: [2.2, 1.1],
  toluen: [2.1, 1.1],
  wodor: [1.0, 0.5],
};
for (const [key, [mFactor, pFactor]] of Object.entries(expectedTable)) {
  assert.strictEqual(gas.getGasFactor(key, 'metan'), mFactor, `metan factor mismatch for ${key}`);
  assert.strictEqual(gas.getGasFactor(key, 'pentan'), pFactor, `pentan factor mismatch for ${key}`);
}

// 2. Safe input parsing & sanitization
assert.strictEqual(gas.parseSafeGasLel(''), null);
assert.strictEqual(gas.parseSafeGasLel('.'), null);
assert.strictEqual(gas.parseSafeGasLel('12,5'), 12.5);
assert.strictEqual(gas.sanitizeGasLelInput('12,56abc'), '12.5');
assert.strictEqual(gas.clampGasLel(-5), 0);
assert.strictEqual(gas.clampGasLel(105), 100);
assert.strictEqual(gas.clampGasLel(10.2), 10.2);

// 3. Validation bounds (0..100 %LEL)
assert.strictEqual(
  gas.calculateExplosiveGasLel({ inputLel: null, calibrationGas: 'metan', measuredGas: 'metan' }).valid,
  false,
);
assert.strictEqual(
  gas.calculateExplosiveGasLel({ inputLel: -1, calibrationGas: 'metan', measuredGas: 'metan' }).valid,
  false,
);
assert.strictEqual(
  gas.calculateExplosiveGasLel({ inputLel: 101, calibrationGas: 'metan', measuredGas: 'metan' }).valid,
  false,
);

// 4. Calculations & alert thresholds
const safe = gas.calculateExplosiveGasLel({
  inputLel: 5,
  calibrationGas: 'metan',
  measuredGas: 'metan',
});
assert.strictEqual(safe.valid, true);
assert.strictEqual(safe.convertedLel, 5);
assert.strictEqual(safe.alertLevel, 'safe');

const warn = gas.calculateExplosiveGasLel({
  inputLel: 10,
  calibrationGas: 'metan',
  measuredGas: 'propan',
});
assert.strictEqual(warn.convertedLel, 16);
assert.strictEqual(warn.alertLevel, 'warning');

const danger = gas.calculateExplosiveGasLel({
  inputLel: 50,
  calibrationGas: 'metan',
  measuredGas: 'propan',
});
assert.strictEqual(danger.convertedLel, 80);
assert.strictEqual(danger.alertLevel, 'danger');

const explosive = gas.calculateExplosiveGasLel({
  inputLel: 50,
  calibrationGas: 'metan',
  measuredGas: 'ksylen',
});
assert.strictEqual(explosive.convertedLel, 125);
assert.strictEqual(explosive.alertLevel, 'explosive');

const pentanCal = gas.calculateExplosiveGasLel({
  inputLel: 20,
  calibrationGas: 'pentan',
  measuredGas: 'metan',
});
assert.strictEqual(pentanCal.factor, 0.5);
assert.strictEqual(pentanCal.convertedLel, 10);
assert.strictEqual(pentanCal.alertLevel, 'warning');

console.log('ALL EXPLOSIVE GAS CALCULATOR TESTS PASSED!');
