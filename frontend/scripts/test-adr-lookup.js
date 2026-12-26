/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const lookupPath = path.resolve(__dirname, '..', 'src', 'utils', 'adrLookup.ts');
const lookupDir = path.dirname(lookupPath);
const src = fs.readFileSync(lookupPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
    resolveJsonModule: true,
  },
}).outputText;

const mod = { exports: {} };
const customRequire = (request) => {
  if (request.startsWith('.')) {
    return require(path.resolve(lookupDir, request));
  }
  return require(request);
};
new Function('exports', 'require', 'module', transpiled)(mod.exports, customRequire, mod);
const adr = mod.exports;

// 1. Validation tests
assert.strictEqual(adr.searchAdrByUn('').status, 'invalid');
assert.strictEqual(adr.searchAdrByUn('   ').status, 'invalid');
assert.strictEqual(adr.searchAdrByUn('120').status, 'invalid');
assert.strictEqual(adr.searchAdrByUn('12034').status, 'invalid');
assert.strictEqual(adr.searchAdrByUn('abcd').status, 'invalid');
assert.strictEqual(adr.searchAdrByUn('--').status, 'invalid');

// 2. Not found test
const notFound = adr.searchAdrByUn('9999');
assert.strictEqual(notFound.status, 'not_found');
assert.strictEqual(notFound.query, '9999');
assert.strictEqual(notFound.groups.length, 0);

// 3. Single procedure with multiple synonyms (UN 1203 -> proc 128: Benzyna, Gazohol, Paliwo silnikowe)
const r1203 = adr.searchAdrByUn(' 1203 ');
assert.strictEqual(r1203.status, 'found');
assert.strictEqual(r1203.query, '1203');
assert.strictEqual(r1203.groups.length, 1);
assert.strictEqual(r1203.groups[0].procNumber, '128');
assert.strictEqual(r1203.groups[0].hasPolymerizationRisk, false);
assert.strictEqual(r1203.groups[0].materials.length, 3);
assert.ok(r1203.groups[0].procedure && r1203.groups[0].procedure.sections.length === 3);

// 4. Deduplication of identical entries (UN 1993 had duplicate "Materiał zapalny ciekły, i.n.o.")
const r1993 = adr.searchAdrByUn('1993');
assert.strictEqual(r1993.status, 'found');
assert.strictEqual(r1993.groups.length, 1);
const names1993 = r1993.groups[0].materials.map((m) => m.name);
assert.strictEqual(names1993.length, new Set(names1993).size, 'Duplicate names should be removed');

// 5. Multiple procedures for one UN (UN 3171 -> 138, 147, 154; UN 3536 -> 138, 147; UN 1057 -> 115, 128)
const r3171 = adr.searchAdrByUn('3171');
assert.strictEqual(r3171.status, 'found');
assert.deepStrictEqual(
  r3171.groups.map((g) => g.procNumber),
  ['138', '147', '154'],
);
assert.ok(r3171.groups.every((g) => g.procedure !== null));

const r3536 = adr.searchAdrByUn('3536');
assert.deepStrictEqual(
  r3536.groups.map((g) => g.procNumber),
  ['138', '147'],
);

const r1057 = adr.searchAdrByUn('1057');
assert.deepStrictEqual(
  r1057.groups.map((g) => g.procNumber),
  ['115', '128'],
);

// 6. Polymerization risk flag (UN 1010 -> proc 116, poly: true)
const r1010 = adr.searchAdrByUn('1010');
assert.strictEqual(r1010.status, 'found');
assert.strictEqual(r1010.groups[0].procNumber, '116');
assert.strictEqual(r1010.groups[0].hasPolymerizationRisk, true);

// 7. Split procedure 169 & 170 integrity (UN 9260 -> 169, UN 1308 -> 170)
const r9260 = adr.searchAdrByUn('9260');
assert.strictEqual(r9260.groups[0].procNumber, '169');
assert.strictEqual(r9260.groups[0].procedure.sections.length, 3);

const r1308 = adr.searchAdrByUn('1308');
assert.strictEqual(r1308.groups[0].procNumber, '170');
assert.ok(r1308.groups[0].procedure !== null);
assert.strictEqual(r1308.groups[0].procedure.sections.length, 3);

// 8. 100% database coverage check: every material's proc exists in ADR_PROCEDURES_DB
for (const mat of adr.ADR_MATERIALS) {
  assert.ok(
    adr.ADR_PROCEDURES_DB.procedures[mat.proc],
    `Missing procedure ${mat.proc} for UN ${mat.un} (${mat.name})`,
  );
}
assert.ok(adr.ADR_PROCEDURES_DB._generalFirstAid.length >= 10);

// 9. Inline label & warning classification
assert.strictEqual(adr.classifyProcedureItem('Mały pożar').kind, 'label');
assert.strictEqual(adr.classifyProcedureItem('Duży wyciek').kind, 'label');
assert.strictEqual(adr.classifyProcedureItem('Pożar cystern').kind, 'label');
assert.strictEqual(adr.classifyProcedureItem('Natychmiastowe środki ostrożności').kind, 'label');
assert.strictEqual(adr.classifyProcedureItem('Specjalistyczna pierwsza pomoc:').kind, 'label');
assert.strictEqual(adr.classifyProcedureItem('UWAGA: Testowe ostrzeżenie.').kind, 'warning');
assert.strictEqual(
  adr.classifyProcedureItem('Skorzystaj z sekcji „Ogólna pierwsza pomoc”').kind,
  'general_first_aid_ref',
);
assert.strictEqual(adr.classifyProcedureItem('- NIE wykonuj sztucznego oddychania').kind, 'sub_bullet');
assert.strictEqual(adr.classifyProcedureItem('·W PRZYPADKU CHLOROSILANÓW...').text, 'W PRZYPADKU CHLOROSILANÓW...');

// 10. Polish pluralization for multi-procedure banner
assert.strictEqual(
  adr.formatProceduresFoundBanner(2, '1057'),
  'Znaleziono 2 procedury dla UN 1057 — wybierz wariant odpowiadający substancji',
);
assert.strictEqual(
  adr.formatProceduresFoundBanner(3, '3171'),
  'Znaleziono 3 procedury dla UN 3171 — wybierz wariant odpowiadający substancji',
);
assert.strictEqual(
  adr.formatProceduresFoundBanner(5, '0000'),
  'Znaleziono 5 procedur dla UN 0000 — wybierz wariant odpowiadający substancji',
);

console.log('ALL ADR UN LOOKUP TESTS PASSED!');
