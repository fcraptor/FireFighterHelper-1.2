/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// 1. Verify all 36 IGO images referenced in igoImages.ts exist on disk
const igoImagesTsPath = path.resolve(
  __dirname,
  '..',
  'assets',
  'images',
  'igo_images',
  'igoImages.ts',
);
const igoImagesSource = fs.readFileSync(igoImagesTsPath, 'utf8');
const requireEntries = [
  ...igoImagesSource.matchAll(/['"]([a-zA-Z0-9_]+)['"]\s*:\s*require\(['"]\.\/([^'"]+)['"]\)/g),
];
assert.ok(
  requireEntries.length >= 36,
  `Expected >=36 images in igoImages.ts, got ${requireEntries.length}`,
);

const imageKeysInMap = new Set();
for (const entry of requireEntries) {
  const key = entry[1];
  const relFile = entry[2];
  imageKeysInMap.add(key);
  const absFile = path.resolve(path.dirname(igoImagesTsPath), relFile);
  assert.ok(fs.existsSync(absFile), `Missing IGO image file: ${absFile}`);
}

// 2. Verify full igoQuestions.json dataset
const datasetPath = path.resolve(__dirname, '..', 'src', 'data', 'igoQuestions.json');
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));

assert.strictEqual(dataset.sections.length, 16, `Expected 16 sections, got ${dataset.sections.length}`);
assert.strictEqual(
  dataset.questions.length,
  1496,
  `Expected 1496 questions, got ${dataset.questions.length}`,
);
assert.strictEqual(dataset.totalQuestions, 1496);

const sectionCounts = new Map();
const optionCountsDist = {};
let imageQuestionsCount = 0;
let found738a = false;

for (const q of dataset.questions) {
  assert.ok(Number.isInteger(q.id) && q.id >= 1 && q.id <= 1496, `Invalid question id: ${q.id}`);
  assert.ok(typeof q.pdfNumber === 'string' && q.pdfNumber.trim().length > 0, `Missing pdfNumber on ${q.id}`);
  if (q.pdfNumber === '738a') found738a = true;

  sectionCounts.set(q.sectionId, (sectionCounts.get(q.sectionId) || 0) + 1);

  const availableKeys = ['A', 'B', 'C', 'D', 'E'].filter(
    (k) => typeof q.options?.[k] === 'string' && q.options[k].trim().length > 0,
  );
  assert.ok(
    availableKeys.length >= 2 && availableKeys.length <= 5,
    `Unexpected option count (${availableKeys.length}) on question ${q.id}`,
  );
  optionCountsDist[availableKeys.length] = (optionCountsDist[availableKeys.length] || 0) + 1;

  assert.ok(
    availableKeys.includes(q.correct),
    `Question ${q.id} (pdf ${q.pdfNumber}) correct="${q.correct}" missing from options ${availableKeys.join(',')}`,
  );

  if (q.imageKey) {
    imageQuestionsCount += 1;
    assert.ok(
      imageKeysInMap.has(q.imageKey),
      `Question ${q.id} references unknown imageKey "${q.imageKey}"`,
    );
  }
}

assert.ok(found738a, 'Expected pdfNumber "738a" in dataset');

for (const sec of dataset.sections) {
  const actual = sectionCounts.get(sec.id) || 0;
  assert.strictEqual(
    actual,
    sec.count,
    `Section ${sec.id} (${sec.roman}) count mismatch: header=${sec.count}, actual=${actual}`,
  );
}

console.log(
  `OK: Baza IGO zweryfikowana (${dataset.questions.length} pytań, ${dataset.sections.length} działów, ${imageQuestionsCount} pytań z obrazkami, rozkład opcji: ${JSON.stringify(optionCountsDist)}).`,
);
