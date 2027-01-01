/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const helperPath = path.resolve(__dirname, '..', 'src', 'utils', 'kdrCrewHelpers.ts');
const transpiled = ts.transpileModule(fs.readFileSync(helperPath, 'utf8'), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
}).outputText;

const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, require, mod);
const helpers = mod.exports;

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running KDR Crew Database helpers tests...');

test('formatCrewMemberDisplay combines optional rank/dh. and fullName cleanly', () => {
  assert.strictEqual(
    helpers.formatCrewMemberDisplay({ rank: 'mł. asp.', fullName: 'Jan Kowalski' }),
    'mł. asp. Jan Kowalski',
  );
  assert.strictEqual(
    helpers.formatCrewMemberDisplay({ rank: 'dh.', fullName: 'Piotr Nowak' }),
    'dh. Piotr Nowak',
  );
  assert.strictEqual(
    helpers.formatCrewMemberDisplay({ rank: '  ', fullName: 'Anna  Wiśniewska ' }),
    'Anna Wiśniewska',
  );
});

test('normalizeCrewRoles keeps valid unique roles in canonical order', () => {
  assert.deepStrictEqual(
    helpers.normalizeCrewRoles(['ratownik', 'dowodca', 'ratownik', 'invalid']),
    ['dowodca', 'ratownik'],
  );
  assert.deepStrictEqual(helpers.normalizeCrewRoles([]), []);
  assert.deepStrictEqual(helpers.normalizeCrewRoles(null), []);
});

test('filterCrewMembersByRole filters multi-role members and sorts Polish alphabetically', () => {
  const members = [
    { id: '1', rank: 'dh.', fullName: 'Żaneta Zielińska', roles: ['ratownik'], createdAt: 1, updatedAt: 1 },
    { id: '2', rank: 'mł. asp.', fullName: 'Adam Kowalski', roles: ['dowodca', 'ratownik'], createdAt: 2, updatedAt: 2 },
    { id: '3', rank: 'st. ogn.', fullName: 'Łukasz Nowak', roles: ['kierowca', 'ratownik'], createdAt: 3, updatedAt: 3 },
  ];

  const commanders = helpers.filterCrewMembersByRole(members, 'dowodca');
  assert.deepStrictEqual(commanders.map((m) => m.id), ['2']);

  const drivers = helpers.filterCrewMembersByRole(members, 'kierowca');
  assert.deepStrictEqual(drivers.map((m) => m.id), ['3']);

  const rescuers = helpers.filterCrewMembersByRole(members, 'ratownik');
  assert.deepStrictEqual(rescuers.map((m) => m.id), ['2', '3', '1']);
});

test('appendRescuersCommaSeparated appends without duplicates', () => {
  assert.strictEqual(
    helpers.appendRescuersCommaSeparated('', ['dh. Jan Kowalski', 'dh. Piotr Nowak']),
    'dh. Jan Kowalski, dh. Piotr Nowak',
  );
  assert.strictEqual(
    helpers.appendRescuersCommaSeparated('dh. Jan Kowalski', [
      'dh. Jan Kowalski',
      'st. str. Marek Bąk',
    ]),
    'dh. Jan Kowalski, st. str. Marek Bąk',
  );
  assert.strictEqual(
    helpers.appendRescuersCommaSeparated('dh. Jan Kowalski, ', ['DH. JAN KOWALSKI']),
    'dh. Jan Kowalski',
  );
});

test('toggleCrewRoleSelection auto-checks ratownik when dowodca or kierowca is checked', () => {
  assert.deepStrictEqual(
    helpers.toggleCrewRoleSelection([], 'dowodca'),
    ['dowodca', 'ratownik'],
  );
  assert.deepStrictEqual(
    helpers.toggleCrewRoleSelection([], 'kierowca'),
    ['kierowca', 'ratownik'],
  );
  assert.deepStrictEqual(
    helpers.toggleCrewRoleSelection(['dowodca', 'ratownik'], 'dowodca'),
    ['ratownik'],
  );
  assert.deepStrictEqual(
    helpers.getInitialCrewRoles('dowodca'),
    ['dowodca', 'ratownik'],
  );
  assert.deepStrictEqual(
    helpers.getInitialCrewRoles('kierowca'),
    ['kierowca', 'ratownik'],
  );
  assert.deepStrictEqual(
    helpers.getInitialCrewRoles('ratownik'),
    ['ratownik'],
  );
});

test('getMemberConflictRoleInCrew blocks assigning same person to two different crew fields', () => {
  const jan = { rank: 'mł. asp.', fullName: 'Jan Kowalski' };
  const piotr = { rank: 'dh.', fullName: 'Piotr Nowak' };
  const marek = { rank: 'dh.', fullName: 'Marek Bąk' };

  const crew = {
    dowodca: 'mł. asp. Jan Kowalski',
    kierowca: 'dh. Piotr Nowak',
    ratownicy: 'dh. Marek Bąk, dh. Anna Kot',
  };

  // Jan is Dowódca -> blocked in Kierowca and Ratownicy, allowed in Dowódca
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(jan, 'dowodca', crew), null);
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(jan, 'kierowca', crew), 'dowodca');
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(jan, 'ratownik', crew), 'dowodca');

  // Piotr is Kierowca -> blocked in Dowódca and Ratownicy
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(piotr, 'dowodca', crew), 'kierowca');
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(piotr, 'kierowca', crew), null);
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(piotr, 'ratownik', crew), 'kierowca');

  // Marek is in Ratownicy -> blocked in Dowódca and Kierowca
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(marek, 'dowodca', crew), 'ratownik');
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(marek, 'kierowca', crew), 'ratownik');
  assert.strictEqual(helpers.getMemberConflictRoleInCrew(marek, 'ratownik', crew), null);
});

console.log(`All ${passed} KDR Crew Database helper tests passed!`);
