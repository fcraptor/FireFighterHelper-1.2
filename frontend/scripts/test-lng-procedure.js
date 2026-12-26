/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const dataPath = path.resolve(__dirname, '..', 'src', 'data', 'lngProcedure.ts');
const src = fs.readFileSync(dataPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const lng = mod.exports;

// 1. Wszystkie 5 scenariuszy LNG (SZP nr 7, grudzień 2025)
const scenarios = [
  ['external_fire', 'Z1', 300],
  ['jet_fire', 'Z2', 300],
  ['pool_fire', 'Z3', 300],
  ['leak_no_fire', 'Z4', 150],
  ['relief_valve_emission', 'Z5', 150],
];

for (const [scenario, expectedId, expectedRadius] of scenarios) {
  const actual = lng.resolveLngCard(scenario);
  assert.strictEqual(actual, expectedId, `Scenario ${scenario}: expected ${expectedId}, got ${actual}`);
  const card = lng.LNG_CARDS[actual];
  assert.ok(card, `Missing card ${actual}`);
  assert.strictEqual(card.responderZoneMeters, expectedRadius, `Zone mismatch for ${actual}`);
  assert.ok(card.blocks.length >= 1, `No blocks for ${actual}`);
  assert.ok(card.handoverPoints.length >= 6, `Incomplete handover for ${actual}`);
}

// 2. Spójność grupowania po pożarze / braku pożaru (3 + 2 = 5 kart)
assert.strictEqual(lng.LNG_SCENARIOS_BY_FIRE.fire.length, 3);
assert.strictEqual(lng.LNG_SCENARIOS_BY_FIRE.no_fire.length, 2);

// 3. Rozpoznanie pkt 1.1–1.11
assert.strictEqual(lng.LNG_RECON_STEPS.length, 11);
assert.strictEqual(lng.LNG_RECON_STEPS[0].code, '1.1.');
assert.strictEqual(lng.LNG_RECON_STEPS[10].code, '1.11.');

// 4. Przekazanie miejsca zdarzenia (Z1–Z3: 6 pkt, Z4–Z5: 8 pkt)
assert.strictEqual(lng.LNG_CARDS.Z1.handoverPoints.length, 6);
assert.strictEqual(lng.LNG_CARDS.Z2.handoverPoints.length, 6);
assert.strictEqual(lng.LNG_CARDS.Z3.handoverPoints.length, 6);
assert.strictEqual(lng.LNG_CARDS.Z4.handoverPoints.length, 8);
assert.strictEqual(lng.LNG_CARDS.Z5.handoverPoints.length, 8);

// 5. Dystrybutorzy LNG (3 firmy ze str. 15 SZP nr 7)
assert.strictEqual(lng.LNG_DISTRIBUTORS.length, 3);

console.log('ALL LNG PROCEDURE TESTS PASSED (5/5 scenarios Z1-Z5 + recon 1.1-1.11 + handover + distributors)');
