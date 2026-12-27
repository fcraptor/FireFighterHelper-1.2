/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const srcDir = path.resolve(__dirname, '..', 'src');

function loadTsModule(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
  return mod.exports;
}

const helpers = loadTsModule(path.join(srcDir, 'utils', 'kdrSyncHelpers.ts'));

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 27, 12, 0, 0);

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running KDR sync helper tests...');

test('analyzeSkConfigChange returns none when SK and KDR unchanged (ignoring case/trim)', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: '  skkp-433-10 ', kdrName: ' 433-21 ' },
    [{ incidentId: 'INC-1', skCode: 'SKKP-433-10', kdrDisplayName: '433-21', createdAt: NOW, updatedAt: NOW }],
  );
  assert.strictEqual(res.kind, 'none');
  assert.strictEqual(res.requiresConfirmation, false);
});

test('analyzeSkConfigChange returns initial when old SK was empty', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: '', kdrName: '' },
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    [{ incidentId: 'INC-1', createdAt: NOW, updatedAt: NOW }],
  );
  assert.strictEqual(res.kind, 'initial');
  assert.strictEqual(res.requiresConfirmation, false);
});

test('analyzeSkConfigChange detects kdr_changed with confirmation when matching notes exist', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: 'SKKP-433-10', kdrName: '433-25' },
    [
      { incidentId: 'INC-1', skCode: 'SKKP-433-10', kdrDisplayName: '433-21', createdAt: NOW, updatedAt: NOW },
      { incidentId: 'INC-2', skCode: 'SKKP-433-10', kdrDisplayName: '433-21', createdAt: NOW, updatedAt: NOW },
    ],
  );
  assert.strictEqual(res.kind, 'kdr_changed');
  assert.strictEqual(res.affectedIncidentsCount, 2);
  assert.strictEqual(res.requiresConfirmation, true);
});

test('analyzeSkConfigChange always requires confirmation when changing existing KDR callsign', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: 'SKKP-433-10', kdrName: '433-25' },
    [],
    false,
  );
  assert.strictEqual(res.kind, 'kdr_changed');
  assert.strictEqual(res.requiresConfirmation, true);
});

test('analyzeSkConfigChange always requires confirmation when changing existing SK code even with 0 local notes', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: 'SKKP-431-10', kdrName: '433-21' },
    [],
    false,
  );
  assert.strictEqual(res.kind, 'sk_changed');
  assert.strictEqual(res.requiresConfirmation, true);
});

test('analyzeSkConfigChange detects sk_changed when SK code changes and notes exist', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: 'SKKP-431-10', kdrName: '433-21' },
    [{ incidentId: 'INC-1', skCode: 'SKKP-433-10', kdrDisplayName: '433-21', createdAt: NOW, updatedAt: NOW }],
  );
  assert.strictEqual(res.kind, 'sk_changed');
  assert.strictEqual(res.totalLocalIncidentsCount, 1);
  assert.strictEqual(res.requiresConfirmation, true);
});

test('analyzeSkConfigChange detects sk_changed even when both SK and KDR change', () => {
  const res = helpers.analyzeSkConfigChange(
    { skCode: 'SKKP-433-10', kdrName: '433-21' },
    { skCode: 'SKKP-999-10', kdrName: '999-21' },
    [{ incidentId: 'INC-1', skCode: 'SKKP-433-10', kdrDisplayName: '433-21', createdAt: NOW, updatedAt: NOW }],
  );
  assert.strictEqual(res.kind, 'sk_changed');
  assert.strictEqual(res.requiresConfirmation, true);
});

test('isIncidentExpiredForServer checks 180-day threshold accurately', () => {
  assert.strictEqual(
    helpers.isIncidentExpiredForServer({ createdAt: NOW - 179 * DAY_MS, updatedAt: NOW - 179 * DAY_MS }, NOW),
    false,
  );
  assert.strictEqual(
    helpers.isIncidentExpiredForServer({ createdAt: NOW - 180 * DAY_MS, updatedAt: NOW - 180 * DAY_MS }, NOW),
    false,
  );
  assert.strictEqual(
    helpers.isIncidentExpiredForServer({ createdAt: NOW - 181 * DAY_MS, updatedAt: NOW - 181 * DAY_MS }, NOW),
    true,
  );
  // Newer updatedAt keeps old createdAt alive
  assert.strictEqual(
    helpers.isIncidentExpiredForServer({ createdAt: NOW - 300 * DAY_MS, updatedAt: NOW - 10 * DAY_MS }, NOW),
    false,
  );
  // Missing timestamps are never treated as expired
  assert.strictEqual(
    helpers.isIncidentExpiredForServer({ createdAt: 0, updatedAt: 0 }, NOW),
    false,
  );
});

test('mergePendingFirebaseDeletes deduplicates and lets unconditional delete override conditional', () => {
  const merged = helpers.mergePendingFirebaseDeletes(
    [{ path: 'incidents/SK1/433-21/INC-1', waitForIncidentId: 'INC-1', queuedAt: 100 }],
    [
      { path: 'incidents/SK1/433-21/INC-1', queuedAt: 200 },
      { path: 'incidents/SK1/433-21/INC-2', waitForIncidentId: 'INC-2', queuedAt: 250 },
    ],
  );
  assert.strictEqual(merged.length, 2);
  const first = merged.find((item) => item.path === 'incidents/SK1/433-21/INC-1');
  assert.strictEqual(first.waitForIncidentId, undefined);
  assert.strictEqual(first.queuedAt, 100);
  const second = merged.find((item) => item.path === 'incidents/SK1/433-21/INC-2');
  assert.strictEqual(second.waitForIncidentId, 'INC-2');
});

test('collectIncidentFirebasePaths collects primary and legacy paths with fallback', () => {
  const paths = helpers.collectIncidentFirebasePaths(
    { incidentId: 'INC-1', kdrId: 'legacy-kdr', createdAt: NOW, updatedAt: NOW },
    { skCode: 'skkp-433-10', kdrName: '433-21' },
  );
  assert.deepStrictEqual(paths, [
    'incidents/SKKP-433-10/433-21/INC-1',
    'incidents/legacy-kdr/INC-1',
  ]);
});

test('sanitizeFirebasePayload removes forbidden key chars from nested SWD maps while keeping array values', () => {
  const payload = helpers.sanitizeFirebasePayload({
    pozostalePodmioty: {
      'Pog. ratunkowe': '1',
      'Pog. energ.': '1',
      'Pog. gazowe': '2',
      '': 'ignored',
    },
    zrodlaWody: ['Hydr. zew.', 'Zb. sztucznych'],
    zrodlaWodyIlosc: {
      'Hydr. zew.': '1,000',
      'Zb. naturalnych': '2,000',
      'A/B[1]$#': '3',
    },
    prowadzonoDzialania: ['1. Podawanie środków gaśniczych w natarciu'],
    undefField: undefined,
  });

  assert.deepStrictEqual(payload.pozostalePodmioty, {
    'Pog ratunkowe': '1',
    'Pog energ': '1',
    'Pog gazowe': '2',
  });
  assert.deepStrictEqual(payload.zrodlaWody, ['Hydr. zew.', 'Zb. sztucznych']);
  assert.deepStrictEqual(payload.zrodlaWodyIlosc, {
    'Hydr zew': '1,000',
    'Zb naturalnych': '2,000',
    'A_B_1___': '3',
  });
  assert.deepStrictEqual(payload.prowadzonoDzialania, ['1. Podawanie środków gaśniczych w natarciu']);
  assert.strictEqual('undefField' in payload, false);
});

test('buildPresenceFirebasePath builds sanitized presence path or returns null when incomplete', () => {
  assert.strictEqual(
    helpers.buildPresenceFirebasePath(' skkp-433-10 ', '433-21 - asp. Kowalski'),
    'presence/SKKP-433-10/433-21 - asp_ Kowalski',
  );
  assert.strictEqual(helpers.buildPresenceFirebasePath('', '433-21'), null);
  assert.strictEqual(helpers.buildPresenceFirebasePath('SKKP-433-10', '   '), null);
});

console.log(`All ${passed} KDR sync helper tests passed!`);
