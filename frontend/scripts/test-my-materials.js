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

const helpers = loadTsModule(path.join(srcDir, 'utils', 'myMaterialsHelpers.ts'));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running Moje materiały helper tests...');

test('createMyMaterialId generates unique MAT- prefixed IDs', () => {
  const id1 = helpers.createMyMaterialId();
  const id2 = helpers.createMyMaterialId();
  assert.ok(id1.startsWith('MAT-'));
  assert.notStrictEqual(id1, id2);
});

test('sanitizeFileSlug transliterates Polish letters and strips unsafe chars', () => {
  assert.strictEqual(helpers.sanitizeFileSlug('Plan zakładu – Żółć / 2026!'), 'plan-zakladu-zolc-2026');
  assert.strictEqual(helpers.sanitizeFileSlug('   !!!   '), 'material');
});

test('getAttachmentExtension detects pdf, png, webp, and defaults to jpg', () => {
  assert.strictEqual(helpers.getAttachmentExtension('pdf', 'doc.pdf'), 'pdf');
  assert.strictEqual(helpers.getAttachmentExtension('image', 'photo.PNG'), 'png');
  assert.strictEqual(helpers.getAttachmentExtension('image', 'photo.jpeg'), 'jpg');
  assert.strictEqual(helpers.getAttachmentExtension('image', undefined, 'image/webp'), 'webp');
  assert.strictEqual(helpers.getAttachmentExtension('image'), 'jpg');
});

test('parseMaterialsBackupPayload parses valid all and single backup payloads', () => {
  const raw = JSON.stringify({
    format: 'firefighter-helper-materials',
    version: 1,
    exportedAt: '2026-12-27T21:00:00.000Z',
    scope: 'single',
    items: [
      {
        id: 'MAT-1',
        title: 'Schemat autopompy',
        content: 'Ciśnienie robocze 8 bar',
        links: ['straz.gov.pl', 'https://www.gov.pl/web/kgpsp', 'javascript:alert(1)'],
        createdAt: 1000,
        updatedAt: 2000,
        attachment: {
          type: 'image',
          fileName: 'autopompa.jpg',
          mimeType: 'image/jpeg',
          dataBase64: 'AAAA',
        },
      },
      {
        id: 'MAT-EMPTY',
        title: '   ',
        content: 'should be skipped',
      },
    ],
  });

  const parsed = helpers.parseMaterialsBackupPayload(raw);
  assert.ok(parsed);
  assert.strictEqual(parsed.scope, 'single');
  assert.strictEqual(parsed.items.length, 1);
  assert.strictEqual(parsed.items[0].id, 'MAT-1');
  assert.deepStrictEqual(parsed.items[0].links, [
    'https://straz.gov.pl',
    'https://www.gov.pl/web/kgpsp',
  ]);
  assert.strictEqual(parsed.items[0].attachment.type, 'image');
  assert.strictEqual(parsed.items[0].attachment.dataBase64, 'AAAA');
});

test('normalizeMaterialUrl normalizes valid URLs and rejects unsafe or invalid inputs', () => {
  assert.strictEqual(helpers.normalizeMaterialUrl('straz.gov.pl'), 'https://straz.gov.pl');
  assert.strictEqual(
    helpers.normalizeMaterialUrl('  www.gov.pl/web/kgpsp  '),
    'https://www.gov.pl/web/kgpsp',
  );
  assert.strictEqual(
    helpers.normalizeMaterialUrl('HTTP://example.org/test?a=1'),
    'http://example.org/test?a=1',
  );
  assert.strictEqual(helpers.normalizeMaterialUrl('javascript:alert(1)'), null);
  assert.strictEqual(helpers.normalizeMaterialUrl('file:///etc/passwd'), null);
  assert.strictEqual(helpers.normalizeMaterialUrl('notatka bez domeny'), null);
  assert.strictEqual(helpers.normalizeMaterialUrl('tylko_slowo'), null);
  assert.strictEqual(helpers.normalizeMaterialUrl(''), null);
});

test('extractUrlsFromText and splitTextWithLinks handle inline links and trailing punctuation', () => {
  const text = 'Zobacz stronę https://straz.gov.pl/aktualnosci, oraz www.gov.pl/web/kgpsp.';
  assert.deepStrictEqual(helpers.extractUrlsFromText(text), [
    'https://straz.gov.pl/aktualnosci',
    'https://www.gov.pl/web/kgpsp',
  ]);

  const segments = helpers.splitTextWithLinks(text);
  assert.deepStrictEqual(segments, [
    { type: 'text', value: 'Zobacz stronę ' },
    {
      type: 'link',
      value: 'https://straz.gov.pl/aktualnosci',
      url: 'https://straz.gov.pl/aktualnosci',
    },
    { type: 'text', value: ', oraz ' },
    {
      type: 'link',
      value: 'www.gov.pl/web/kgpsp',
      url: 'https://www.gov.pl/web/kgpsp',
    },
    { type: 'text', value: '.' },
  ]);
});

test('getMaterialLinks and getPrimaryMaterialLink return first saved link first, then text links', () => {
  const item = {
    links: ['pierwsza.pl', 'https://druga.pl/info'],
    content: 'Dodatkowo zobacz https://trzecia.pl oraz https://druga.pl/info',
  };
  assert.deepStrictEqual(helpers.getMaterialLinks(item), [
    'https://pierwsza.pl',
    'https://druga.pl/info',
    'https://trzecia.pl',
  ]);
  assert.strictEqual(helpers.getPrimaryMaterialLink(item), 'https://pierwsza.pl');

  const contentOnly = {
    content: 'Link w tekście: www.psp.wlkp.pl/strona',
  };
  assert.strictEqual(helpers.getPrimaryMaterialLink(contentOnly), 'https://www.psp.wlkp.pl/strona');

  const noLinks = { content: 'Zwykła notatka bez adresu' };
  assert.strictEqual(helpers.getPrimaryMaterialLink(noLinks), null);
});

test('parseMaterialsBackupPayload rejects invalid JSON or wrong format', () => {
  assert.strictEqual(helpers.parseMaterialsBackupPayload('not json'), null);
  assert.strictEqual(helpers.parseMaterialsBackupPayload(JSON.stringify({ format: 'other', items: [] })), null);
});

test('mergeImportedMaterials deduplicates by ID and sorts newest first', () => {
  const existing = [
    { id: 'MAT-1', title: 'Existing 1', content: '', createdAt: 100, updatedAt: 200 },
    { id: 'MAT-2', title: 'Existing 2', content: '', createdAt: 100, updatedAt: 500 },
  ];
  const incoming = [
    { id: 'MAT-1', title: 'Duplicate 1', content: '', createdAt: 100, updatedAt: 999 },
    { id: 'MAT-3', title: 'New 3', content: '', createdAt: 300, updatedAt: 600 },
    { id: 'MAT-3', title: 'Duplicate in same batch', content: '', createdAt: 300, updatedAt: 700 },
  ];

  const result = helpers.mergeImportedMaterials(existing, incoming);
  assert.strictEqual(result.addedItems.length, 1);
  assert.strictEqual(result.addedItems[0].id, 'MAT-3');
  assert.strictEqual(result.skippedDuplicates, 2);
  assert.deepStrictEqual(
    result.merged.map((i) => i.id),
    ['MAT-3', 'MAT-2', 'MAT-1'],
  );
  // Existing item was not overwritten
  assert.strictEqual(result.merged.find((i) => i.id === 'MAT-1').title, 'Existing 1');
});

console.log(`All ${passed} Moje materiały helper tests passed!`);
