/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const dataPath = path.resolve(__dirname, '..', 'src', 'data', 'acetyleneProcedure.ts');
const src = fs.readFileSync(dataPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const proc = mod.exports;

// 1. Wszystkie 8 scenariuszy z tabeli rozpoznania KG PSP (SZP nr 1, str. 2)
const scenarios = [
  // [location, thermalState, tightness, expectedCard]
  ['inside', 'exposed', 'tight', 'Z1'],
  ['inside', 'exposed', 'leaking', 'Z1'],
  ['inside', 'not_exposed', 'tight', 'Z4'],
  ['inside', 'not_exposed', 'leaking', 'Z2'],
  ['outside', 'exposed', 'tight', 'Z1'],
  ['outside', 'exposed', 'leaking', 'Z1'],
  ['outside', 'not_exposed', 'tight', 'Z4'],
  ['outside', 'not_exposed', 'leaking', 'Z3'],
];

assert.strictEqual(scenarios.length, 8);
for (const [loc, thermal, tight, expected] of scenarios) {
  const actual = proc.resolveAcetyleneCard(loc, thermal, tight);
  assert.strictEqual(
    actual,
    expected,
    `Scenario (${loc}, ${thermal}, ${tight}): expected ${expected}, got ${actual}`,
  );
}

// 2. Rozpoznanie pkt 1.1–1.7
assert.strictEqual(proc.ACETYLENE_RECON_STEPS.length, 7);
assert.strictEqual(proc.ACETYLENE_RECON_STEPS[0].code, '1.1.');
assert.strictEqual(proc.ACETYLENE_RECON_STEPS[6].code, '1.7.');

// 3. Kompletność kart Z1–Z4
const cardIds = ['Z1', 'Z2', 'Z3', 'Z4'];
for (const id of cardIds) {
  const card = proc.ACETYLENE_CARDS[id];
  assert.ok(card, `Missing card ${id}`);
  assert.strictEqual(card.id, id);
  assert.ok(card.subtitle.length > 10, `Card ${id} subtitle too short`);
  assert.ok(card.sections.length >= 1, `Card ${id} missing sections`);
  for (const section of card.sections) {
    assert.ok(section.steps.length >= 1, `Card ${id} section "${section.title}" has no steps`);
  }
  assert.ok(card.handover.length >= 1, `Card ${id} missing handover instructions`);
}

// Zalecane promienie strefy dla poszczególnych kart
assert.strictEqual(proc.ACETYLENE_CARDS.Z1.recommendedRadiusMeters, 200);
assert.strictEqual(proc.ACETYLENE_CARDS.Z2.recommendedRadiusMeters, 200);
assert.strictEqual(proc.ACETYLENE_CARDS.Z3.recommendedRadiusMeters, 30);
assert.strictEqual(proc.ACETYLENE_CARDS.Z4.recommendedRadiusMeters, null);

// 4. Lista producentów (4 firmy z procedury KG PSP)
assert.strictEqual(proc.ACETYLENE_SUPPLIERS.length, 4);
for (const s of proc.ACETYLENE_SUPPLIERS) {
  assert.ok(s.name.length > 0);
  assert.ok(s.phones.length >= 1);
}

console.log('ALL ACETYLENE PROCEDURE TESTS PASSED (8/8 scenarios + Z1-Z4 + recon + suppliers)');
