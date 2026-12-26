/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const cfgPath = path.resolve(__dirname, '..', 'src', 'utils', 'categoryConfig.ts');
const src = fs.readFileSync(cfgPath, 'utf8');
const transpiled = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText;

const mod = { exports: {} };
const fakeRequire = (id) => {
  if (id === '@expo/vector-icons') return { Ionicons: {} };
  return require(id);
};
new Function('exports', 'require', 'module', transpiled)(mod.exports, fakeRequire, mod);
const cfg = mod.exports;

// 1. Brak sieci / całkowicie pusty arkusz Google -> 7 wbudowanych kategorii offline zawsze obecnych
const offlineOnly = cfg.mergeWithBuiltInSzybkiPomocnik(null);
assert.deepStrictEqual(Object.keys(offlineOnly), [
  'woda',
  'piana',
  'chemia',
  'adr',
  'lpr',
  'kpp',
  'kdr',
]);
assert.strictEqual(offlineOnly.kdr._meta.title, 'KDR');
assert.strictEqual(offlineOnly.kdr._meta.ikona, 'people');
assert.strictEqual(offlineOnly.piana._meta.title, 'Piana');
assert.strictEqual(offlineOnly.piana._meta.ikona, 'cloud');

// 2. Arkusz zawiera wyłącznie zdjęcia/PDF-y (bez KDR, bez Piana, bez ikon) + nową kategorię "drony"
const trimmedSheet = {
  lpr: {
    _meta: { key: 'lpr', title: 'LPR', tabs: [{ key: 'Schemat', title: 'Schemat' }], ikona: '' },
    Schemat: { type: 'image', url: 'https://example.com/lpr.png' },
  },
  lacznosc: {
    _meta: { key: 'lacznosc', title: 'Łączność', tabs: [{ key: 'Kryptonimy', title: 'Kryptonimy' }], ikona: '' },
    Kryptonimy: { type: 'image', url: 'https://example.com/radio.png' },
  },
  promieniowanie: {
    _meta: { key: 'promieniowanie', title: 'Promieniowanie', tabs: [{ key: 'Substancja luźna', title: 'Substancja luźna' }], ikona: '' },
  },
  drony: {
    _meta: { key: 'drony', title: 'Drony', tabs: [{ key: 'BSL', title: 'BSL' }], ikona: 'hardware-chip' },
  },
};

const merged = cfg.mergeWithBuiltInSzybkiPomocnik(trimmedSheet);
assert.deepStrictEqual(Object.keys(merged), [
  'woda',
  'piana',
  'chemia',
  'adr',
  'lpr',
  'kpp',
  'lacznosc',
  'promieniowanie',
  'kdr',
  'drony',
]);
// Zachowane media z arkusza w LPR + stałe ikony z aplikacji dla znanych kategorii
assert.strictEqual(merged.lpr._meta.tabs.length, 1);
assert.strictEqual(merged.lpr.Schemat.url, 'https://example.com/lpr.png');
assert.strictEqual(cfg.categoryMetaToConfig(merged.lacznosc._meta).icon, 'radio');
assert.strictEqual(cfg.categoryMetaToConfig(merged.promieniowanie._meta).icon, 'nuclear');
assert.strictEqual(cfg.categoryMetaToConfig(merged.kdr._meta).icon, 'people');
// Nowa kategoria spoza listy wbudowanych bierze ikonę z arkusza
assert.strictEqual(cfg.categoryMetaToConfig(merged.drony._meta).icon, 'hardware-chip');

console.log('ALL OFFLINE-FIRST CATEGORY TESTS PASSED');
