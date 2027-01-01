/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const srcDir = path.resolve(__dirname, '..', 'src');

function transpileTs(filePath) {
  const code = fs.readFileSync(filePath, 'utf8');
  return ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;
}

function loadPspFitnessModules() {
  const tablesPath = path.join(srcDir, 'constants', 'pspFitnessTables.ts');
  const calcPath = path.join(srcDir, 'utils', 'pspFitnessCalculator.ts');

  const tablesMod = { exports: {} };
  new Function('exports', 'require', 'module', transpileTs(tablesPath))(
    tablesMod.exports,
    require,
    tablesMod,
  );

  const calcMod = { exports: {} };
  const customRequire = (spec) => {
    if (spec === '../constants/pspFitnessTables') {
      return tablesMod.exports;
    }
    return require(spec);
  };
  new Function('exports', 'require', 'module', transpileTs(calcPath))(
    calcMod.exports,
    customRequire,
    calcMod,
  );

  return { tables: tablesMod.exports, calc: calcMod.exports };
}

const { calc } = loadPspFitnessModules();

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running PSP Fitness Calculator (Dz. U. 2018 poz. 673) tests...');

test('Case 1: Official regulation example (male, 37y, pullups 11, envelope 22.75s, beep 9-4)', () => {
  const res = calc.calculatePspFitness({
    gender: 'male',
    serviceType: 'combat',
    age: 37,
    pullups: 11,
    medicineBallMeters: 0,
    envelopeRunSeconds: 22.75,
    beepTest: { level: 9, shuttle: 4 },
  });

  assert.strictEqual(res.firstTrialType, 'pullups');
  assert.strictEqual(res.ageGroup.roman, 'III');
  assert.strictEqual(res.preferencePoints, 20);
  assert.strictEqual(res.trial1Points, 50);
  assert.strictEqual(res.trial2Points, 60);
  assert.strictEqual(res.trial3Points, 40);
  assert.strictEqual(res.rawAverage, 50);
  assert.strictEqual(res.totalExact, 70);
  assert.strictEqual(res.totalRounded, 70);
  assert.strictEqual(res.grade, 6);
  assert.strictEqual(res.gradeLabel, 'wybitna');
  assert.strictEqual(res.passed, true);
  assert.strictEqual(res.nextGradeHint, null);
});

test('Case 2: Female non-combat, 28y, ball 7.55m, envelope 23.95s, beep 8-11 -> grade 1 NIEZALICZONY', () => {
  const res = calc.calculatePspFitness({
    gender: 'female',
    serviceType: 'other',
    age: 28,
    pullups: 0,
    medicineBallMeters: 7.55,
    envelopeRunSeconds: 23.95,
    beepTest: { level: 8, shuttle: 11 },
  });

  assert.strictEqual(res.firstTrialType, 'medicine_ball');
  assert.strictEqual(res.ageGroup.roman, 'I');
  assert.strictEqual(res.preferencePoints, 0);
  assert.strictEqual(res.trial1Points, 45);
  assert.strictEqual(res.trial2Points, 40);
  assert.strictEqual(res.trial3Points, 36);
  assert.ok(Math.abs(res.rawAverage - 40.333333) < 0.001);
  assert.strictEqual(res.totalRounded, 40);
  assert.strictEqual(res.grade, 1);
  assert.strictEqual(res.gradeLabel, 'niedostateczna');
  assert.strictEqual(res.passed, false);
  assert.strictEqual(res.nextGradeHint.isPassTarget, true);
  assert.strictEqual(res.nextGradeHint.missingRoundedPoints, 1);
});

test('Case 3: Female in combat service gets pullups instead of medicine ball', () => {
  const res = calc.calculatePspFitness({
    gender: 'female',
    serviceType: 'combat',
    age: 31,
    pullups: 12,
    medicineBallMeters: 10.0,
    envelopeRunSeconds: 23.0,
    beepTest: { level: 10, shuttle: 1 },
  });

  assert.strictEqual(res.firstTrialType, 'pullups');
  assert.strictEqual(res.trial1Points, 55);
  assert.strictEqual(res.trial2Points, 55);
  assert.strictEqual(res.trial3Points, 48);
  assert.strictEqual(res.preferencePoints, 10);
  assert.strictEqual(res.passed, true);
});

test('Case 4: Edge cases across pullups, medicine ball, envelope run and Beep test', () => {
  // Pullups
  assert.strictEqual(calc.calculatePullupsPoints(0), 0);
  assert.strictEqual(calc.calculatePullupsPoints(1), 1);
  assert.strictEqual(calc.calculatePullupsPoints(2), 5);
  assert.strictEqual(calc.calculatePullupsPoints(15), 63);
  assert.strictEqual(calc.calculatePullupsPoints(16), 65);
  assert.strictEqual(calc.calculatePullupsPoints(26), 75);
  assert.strictEqual(calc.calculatePullupsPoints(30), 75);

  // Medicine ball
  assert.strictEqual(calc.calculateMedicineBallPoints(4.99), 0);
  assert.strictEqual(calc.calculateMedicineBallPoints(5.0), 1);
  assert.strictEqual(calc.calculateMedicineBallPoints(5.5), 6);
  assert.strictEqual(calc.calculateMedicineBallPoints(5.6), 7);
  assert.strictEqual(calc.calculateMedicineBallPoints(7.99), 53);
  assert.strictEqual(calc.calculateMedicineBallPoints(8.0), 55);
  assert.strictEqual(calc.calculateMedicineBallPoints(10.0), 75);
  assert.strictEqual(calc.calculateMedicineBallPoints(11.5), 75);

  // Envelope run
  assert.strictEqual(calc.calculateEnvelopeRunPoints(21.5), 75);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(22.0), 75);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(22.05), 74);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(22.75), 60);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(22.76), 59);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(23.5), 45);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(23.51), 44);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(23.6), 44);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(27.9), 1);
  assert.strictEqual(calc.calculateEnvelopeRunPoints(27.91), 0);

  // Beep test
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 1, shuttle: 1 }), 0);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 5, shuttle: 4 }), 0);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 5, shuttle: 5 }), 1);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 5, shuttle: 9 }), 5);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 6, shuttle: 1 }), 6);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 9, shuttle: 4 }), 40);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 11, shuttle: 12 }), 70);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 12, shuttle: 1 }), 71);
  assert.strictEqual(calc.calculateBeepTestPoints({ level: 12, shuttle: 5 }), 75);
  assert.strictEqual(calc.getBeepTestDistanceMeters({ level: 12, shuttle: 5 }), 2220);
  assert.strictEqual(calc.getBeepTestMaxShuttle(9), 11);
  assert.strictEqual(calc.getBeepTestMaxShuttle(12), 5);
});

test('Voluntary notice (>55 & other) and disqualification forcing 0 pkt while still passing on >=41', () => {
  assert.strictEqual(calc.isTestVoluntary(55, 'other'), false);
  assert.strictEqual(calc.isTestVoluntary(56, 'other'), true);
  assert.strictEqual(calc.isTestVoluntary(56, 'combat'), false);

  // 0 pkt in pullups (disqualified), 60 in envelope, 60 in beep -> avg 40 + 10 pref = 50 -> grade 3 ZALICZONY
  const res = calc.calculatePspFitness({
    gender: 'male',
    serviceType: 'combat',
    age: 32,
    pullups: 20,
    pullupsFailed: true,
    medicineBallMeters: 0,
    envelopeRunSeconds: 22.75,
    beepTest: { level: 11, shuttle: 2 },
  });
  assert.strictEqual(res.trial1Points, 0);
  assert.strictEqual(res.trial2Points, 60);
  assert.strictEqual(res.trial3Points, 60);
  assert.strictEqual(res.totalRounded, 50);
  assert.strictEqual(res.grade, 3);
  assert.strictEqual(res.passed, true);
});

test('Decimal parser accepts both Polish comma and dot', () => {
  assert.strictEqual(calc.parseDecimalInput('22,75'), 22.75);
  assert.strictEqual(calc.parseDecimalInput('22.75'), 22.75);
  assert.strictEqual(calc.parseDecimalInput('23,'), 23);
  assert.strictEqual(calc.parseDecimalInput('  7,50 '), 7.5);
  assert.strictEqual(calc.parseDecimalInput(','), null);
  assert.strictEqual(calc.parseDecimalInput(''), null);
  assert.strictEqual(calc.parseDecimalInput('abc'), null);
});

test('Envelope time auto-comma formatter handles typing, backspace and paste', () => {
  assert.strictEqual(calc.formatEnvelopeTimeInput('2', ''), '2');
  assert.strictEqual(calc.formatEnvelopeTimeInput('22', '2'), '22,');
  assert.strictEqual(calc.formatEnvelopeTimeInput('22,7', '22,'), '22,7');
  assert.strictEqual(calc.formatEnvelopeTimeInput('22,75', '22,7'), '22,75');
  assert.strictEqual(calc.formatEnvelopeTimeInput('22,759', '22,75'), '22,75');
  // Backspace over comma does not get stuck
  assert.strictEqual(calc.formatEnvelopeTimeInput('22', '22,'), '22');
  assert.strictEqual(calc.formatEnvelopeTimeInput('2', '22'), '2');
  // Typing 3rd digit after removing comma re-inserts comma
  assert.strictEqual(calc.formatEnvelopeTimeInput('227', '22'), '22,7');
  // Paste with dot or pure digits
  assert.strictEqual(calc.formatEnvelopeTimeInput('23.50', ''), '23,50');
  assert.strictEqual(calc.formatEnvelopeTimeInput('2350', ''), '23,50');
});

console.log(`All ${passed} PSP Fitness Calculator tests passed!`);
