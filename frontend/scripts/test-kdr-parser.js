/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const srcDir = path.resolve(__dirname, '..', 'src');
const moduleCache = new Map();

function loadTsModule(filePath) {
  const resolved = filePath.endsWith('.ts') ? filePath : `${filePath}.ts`;
  if (moduleCache.has(resolved)) {
    return moduleCache.get(resolved).exports;
  }

  const code = fs.readFileSync(resolved, 'utf8');
  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;

  const mod = { exports: {} };
  moduleCache.set(resolved, mod);

  const dir = path.dirname(resolved);
  const customRequire = (req) => {
    if (req.startsWith('.')) {
      return loadTsModule(path.resolve(dir, req));
    }
    return require(req);
  };

  new Function('exports', 'require', 'module', transpiled)(mod.exports, customRequire, mod);
  return mod.exports;
}

const { createEmptyKdrNote } = loadTsModule(path.join(srcDir, 'types', 'kdr.ts'));
const { parseKdrDictation } = loadTsModule(path.join(srcDir, 'utils', 'kdrParser.ts'));

const runParse = (text, overrides = {}) => {
  const base = { ...createEmptyKdrNote(), ...overrides };
  return parseKdrDictation(text, base).note;
};

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
}

// --- 1. Podstawowy meldunek pożarowy (brak regresji) ---
test('Pożar domu jednorodzinnego z pełnymi parametrami', () => {
  const note = runParse(
    'Pożar mały domu jednorodzinnego, ul. Polna 14, obiekt budynek mieszkalny, właściciel Jan Kowalski, ' +
      'powierzchnia zdarzenia 34 m2, kubatura 110 m3, wymiary obiektu 10 x 8 x 6, 2 kondygnacje, ' +
      'podano 2 prądy wody w natarciu, zużycie wody 3 m3, środek pianotwórczy 20 l, ' +
      'straty 50 tys., w tym w budynkach 30 tys., uratowane mienie 400 tys., ' +
      'Policja pojazdy 1 osoby 3, pogotowie 1 karetka 2 ratowników.',
  );
  assert.strictEqual(note.incidentType, 'POŻAR');
  assert.strictEqual(note.wielkoscPozaru, 'Mały');
  assert.strictEqual(note.rodzajObiektuPozar, 'Dom jednorodzinny');
  assert.strictEqual(note.adres, 'Polna 14');
  assert.strictEqual(note.obiekt, 'budynek mieszkalny');
  assert.strictEqual(note.wlasciciel, 'Jan Kowalski');
  assert.strictEqual(note.wielkoscZdarzeniaPowierzchnia, '34 m²');
  assert.strictEqual(note.wielkoscZdarzeniaKubatura, '110 m³');
  assert.deepStrictEqual(note.wymiaryObiektu, { dl: '10', szer: '8', wys: '6' });
  assert.strictEqual(note.liczbaKondygnacji, '2');
  assert.strictEqual(note.liczbaPradow, '2');
  assert.strictEqual(note.zuzycieWody, '3');
  assert.strictEqual(note.zuzyciePiany, '20');
  assert.strictEqual(note.straty, '50');
  assert.strictEqual(note.stratyBudynki, '30');
  assert.strictEqual(note.uratowaneMienie, '400');
  assert.strictEqual(note.pozostalePodmioty['Policja'], '1');
  assert.strictEqual(note.pozostalePodmiotyOsoby['Policja'], '3');
  assert.strictEqual(note.pozostalePodmioty['ZRM'], '1');
  assert.strictEqual(note.pozostalePodmiotyOsoby['ZRM'], '2');
});

// --- 2. Zaprzeczenia: AF vs POŻAR ---
test('Nie stwierdzono pożaru, alarm fałszywy -> AF', () => {
  const note = runParse('Zgłoszenie pożaru, na miejscu nie stwierdzono pożaru, alarm fałszywy.');
  assert.strictEqual(note.incidentType, 'AF');
});

test('Brak pożaru, zalało piwnicę -> MZ + opady deszczu + piwnice', () => {
  const note = runParse('Brak pożaru, zalało piwnicę w domu jednorodzinnym.');
  assert.strictEqual(note.incidentType, 'MZ');
  assert.ok(note.podrodzajeMz.includes('opady deszczu'));
  assert.ok(note.miejscaDzialan.includes('Wewnątrz obiektów w piwnicach'));
});

test('Pożaru nie stwierdzono, wyciekł olej z samochodu -> MZ + ekologiczne', () => {
  const note = runParse('Pożaru nie stwierdzono, wyciekł olej z samochodu.');
  assert.strictEqual(note.incidentType, 'MZ');
  assert.ok(note.podrodzajeMz.includes('ekologiczne'));
});

// --- 3. Zaprzeczenia: sprzęt, środki gaśnicze, poszkodowani ---
test('Nie używano kamery termowizyjnej ani narzędzi hydraulicznych, użyto gaśnicy', () => {
  const note = runParse('Nie używano kamery termowizyjnej ani narzędzi hydraulicznych, użyto gaśnicy.');
  assert.ok(!note.uzytySprzet.includes('Urządzenia pomiarowe'));
  assert.ok(!note.uzytySprzet.includes('Narzędzia hydrauliczne'));
  assert.ok(note.uzytySprzet.includes('Podręczny sprzęt gaśniczy'));
});

test('Brak osób poszkodowanych, podano 2 prądy wody', () => {
  const note = runParse('Brak osób poszkodowanych, podano 2 prądy wody.');
  assert.strictEqual(note.medyczneRazem, '');
  assert.strictEqual(note.liczbaPradow, '2');
});

test('Bez użycia piany i sorbentu, zużycie wody 1,5 m3', () => {
  const note = runParse('Bez użycia piany i sorbentu, zużycie wody 1,5 m3.');
  assert.strictEqual(note.zuzyciePiany, '');
  assert.strictEqual(note.zuzycieSorbentu, '');
  assert.strictEqual(note.zuzycieWody, '1.5');
  assert.ok(!note.prowadzonoDzialania.includes('Neutralizacja, sorpcja'));
});

test('Poszkodowanych 0, ewakuowano 4 osoby', () => {
  const note = runParse('Poszkodowanych 0, ewakuowano 4 osoby.');
  assert.strictEqual(note.medyczneRazem, '');
  assert.strictEqual(note.medyczneEwakuowano, '4');
});

// --- 4. Zaprzeczenia: służby i instalacje ochronne ---
test('Policja nie dojechała, ZRM 1 karetka 2 ratowników', () => {
  const note = runParse('Policja nie dojechała, na miejscu 1 karetka ZRM 2 ratowników.');
  assert.strictEqual(note.pozostalePodmioty['Policja'], undefined);
  assert.strictEqual(note.pozostalePodmioty['ZRM'], '1');
  assert.strictEqual(note.pozostalePodmiotyOsoby['ZRM'], '2');
});

test('ZRM odwołany, na miejscu 1 radiowóz policji 2 policjantów', () => {
  const note = runParse('ZRM odwołany, na miejscu 1 radiowóz policji 2 policjantów.');
  assert.strictEqual(note.pozostalePodmioty['ZRM'], undefined);
  assert.strictEqual(note.pozostalePodmioty['Policja'], '1');
  assert.strictEqual(note.pozostalePodmiotyOsoby['Policja'], '2');
});

test('Instalacja istniejąca, sprawna, ale nie zadziałała', () => {
  const note = runParse('Instalacja ochronna istniejąca, instalacja sprawna, ale instalacja nie zadziałała.');
  assert.ok(note.instalacjeOchronne.includes('Istniejąca'));
  assert.ok(note.instalacjeOchronne.includes('Sprawna'));
  assert.ok(!note.instalacjeOchronne.includes('Zadziałała'));
});

test('Instalacja niesprawna -> nie zaznacza Sprawna', () => {
  const note = runParse('Instalacja niesprawna, z instalacji nie korzystano.');
  assert.ok(!note.instalacjeOchronne.includes('Sprawna'));
  assert.ok(!note.instalacjeOchronne.includes('Korzystano'));
});

// --- 5. Lematyzacja domenowa (naturalna mowa KDR) ---
test('Zalanie piwnicy + wypompowaliśmy wodę motopompą szlamową', () => {
  const note = runParse('Zalało piwnicę, wypompowaliśmy wodę motopompą szlamową.');
  assert.strictEqual(note.incidentType, 'MZ');
  assert.ok(note.podrodzajeMz.includes('opady deszczu'));
  assert.ok(note.prowadzonoDzialania.includes('Wypompowywanie wody'));
  assert.ok(note.uzytySprzet.includes('Pompy szlamowe / pożarnicze'));
  assert.ok(note.miejscaDzialan.includes('Wewnątrz obiektów w piwnicach'));
});

test('Spaliło się poddasze, ugasiliśmy, podaliśmy 3 prądy, pracowaliśmy w aparatach', () => {
  const note = runParse('Spaliło się poddasze, ugasiliśmy ogień, podaliśmy 3 prądy wody, pracowaliśmy w aparatach.');
  assert.strictEqual(note.incidentType, 'POŻAR');
  assert.strictEqual(note.liczbaPradow, '3');
  assert.ok(note.prowadzonoDzialania.includes('Podawanie środków gaśniczych w natarciu'));
  assert.ok(note.miejscaDzialan.includes('Na dachach, poddaszach'));
  assert.ok(note.uzytySprzet.includes('Aparaty ochrony układu oddechowego'));
});

test('Powaliło drzewo na drogę, pocięliśmy drzewo pilarką spalinową', () => {
  const note = runParse('Powaliło drzewo na drogę, pocięliśmy drzewo pilarką spalinową.');
  assert.strictEqual(note.incidentType, 'MZ');
  assert.ok(note.podrodzajeMz.includes('silne wiatry'));
  assert.ok(note.prowadzonoDzialania.includes('Wycinanie, usuwanie drzew'));
  assert.ok(note.uzytySprzet.includes('Mechaniczne piły do drewna'));
});

test('Samochód wjechał do rowu, odłączyliśmy akumulator, wycięliśmy drzwi nożycami', () => {
  const note = runParse('Samochód wjechał do rowu, odłączyliśmy akumulator, wycięliśmy drzwi nożycami hydraulicznymi.');
  assert.strictEqual(note.incidentType, 'MZ');
  assert.ok(note.podrodzajeMz.includes('komunikacja drogowa'));
  assert.ok(note.prowadzonoDzialania.includes('Zabezpieczenie miejsca zdarzenia'));
  assert.ok(note.prowadzonoDzialania.includes('Wykonanie dostępu do osób'));
  assert.ok(note.prowadzonoDzialania.includes('Rozcinanie, rozginanie konstrukcji'));
  assert.ok(note.uzytySprzet.includes('Narzędzia hydrauliczne'));
});

test('Zasypaliśmy plamę oleju sorbentem 20 kg, oddymiliśmy budynek, sprawdzono kamerą', () => {
  const note = runParse('Zasypaliśmy plamę oleju sorbentem 20 kg, oddymiliśmy budynek, sprawdzono kamerą.');
  assert.ok(note.prowadzonoDzialania.includes('Neutralizacja, sorpcja'));
  assert.strictEqual(note.zuzycieSorbentu, '20 kg');
  assert.ok(note.prowadzonoDzialania.includes('Oddymianie, przewietrzanie'));
  assert.ok(note.uzytySprzet.includes('Urządzenia pomiarowe'));
});

test('Wyważyliśmy drzwi, prowadziliśmy RKO, założono opatrunek', () => {
  const note = runParse('Wyważyliśmy drzwi do mieszkania, prowadziliśmy RKO, założono opatrunek.');
  assert.ok(note.prowadzonoDzialania.includes('Otwieranie pomieszczeń'));
  assert.ok(note.prowadzonoDzialania.includes('KPP – RKO / masaż serca'));
  assert.ok(note.prowadzonoDzialania.includes('KPP – tamowanie krwotoków / opatrunki'));
});

// --- 6. Brak polskich znaków (pisanie na szybko) ---
test('Brak polskich znaków w słowach kluczowych z zachowaniem polskich znaków w wartościach', () => {
  const note = runParse(
    'Pozar domu jednorodzinnego, wlasciciel Łukasz Żółć, obiekt budynek mieszkalny, ' +
      'zuzycie wody 2 m3, powierzchnia 45 m2, straz miejska 1 pojazd 2 osoby.',
  );
  assert.strictEqual(note.incidentType, 'POŻAR');
  assert.strictEqual(note.rodzajObiektuPozar, 'Dom jednorodzinny');
  assert.strictEqual(note.wlasciciel, 'Łukasz Żółć');
  assert.strictEqual(note.obiekt, 'budynek mieszkalny');
  assert.strictEqual(note.zuzycieWody, '2');
  assert.strictEqual(note.wielkoscZdarzeniaPowierzchnia, '45 m²');
  assert.strictEqual(note.pozostalePodmioty['Straż Gminna/Miejska'], '1');
  assert.strictEqual(note.pozostalePodmiotyOsoby['Straż Gminna/Miejska'], '2');
});

// --- 7. Fuzzy matching długich słów + pomyłki fonetyczne STT ---
test('Literówki w długich słowach (fuzzy) oraz typowe przekręcenia STT', () => {
  const note = runParse(
    'Powieszchnia zdarzenia 60 m2, kubatrua 180 m3, uzyto kamery termowizynej, ' +
      'sorbet 15 kg, netralizator 10 l, na miejscu zerem i wiosc.',
  );
  assert.strictEqual(note.wielkoscZdarzeniaPowierzchnia, '60 m²');
  assert.strictEqual(note.wielkoscZdarzeniaKubatura, '180 m³');
  assert.ok(note.uzytySprzet.includes('Urządzenia pomiarowe'));
  assert.strictEqual(note.zuzycieSorbentu, '15 kg');
  assert.strictEqual(note.zuzycieNeutralizatorow, '10 l');
  assert.strictEqual(note.pozostalePodmioty['ZRM'], '1');
  assert.strictEqual(note.pozostalePodmioty['WIOŚ'], '1');
});

// --- 8. Ochrona przed fałszywymi trafieniami (nazwiska i krótkie słowa) ---
test('Nazwisko Policka i krótkie słowa (czas, pas, bok) nie powodują fałszywych trafień', () => {
  const note = runParse('Właściciel Marek Policka, ul. Paskowa 5, obiekt garaż, czas działań 30 min, bok budynku.');
  assert.strictEqual(note.wlasciciel, 'Marek Policka');
  assert.strictEqual(note.pozostalePodmioty['Policja'], undefined);
  assert.strictEqual(note.pozostalePodmioty['Inne służby pomocnicze'], undefined);
  assert.strictEqual(note.rodzajObiektuPozar, '');
});

// --- 9. Słowa z przedrostkami nie-/bez- NIE są traktowane jako zaprzeczenia ---
test('Nieużytki i substancja niebezpieczna nie wywołują fałszywej negacji', () => {
  const note = runParse('Pożar nieużytków, powierzchnia 2 ha, kod UN 1203.');
  assert.strictEqual(note.incidentType, 'POŻAR');
  assert.strictEqual(note.rodzajObiektuPozar, 'Pole / łąka');
  assert.strictEqual(note.wielkoscZdarzeniaPowierzchnia, '2 ha');
  assert.strictEqual(note.nrOnz, '1203');
});

// --- 10. Ochrona ręcznie edytowanych pól ---
test('Ręcznie edytowane pola nie są nadpisywane', () => {
  const note = runParse('Pożar domu jednorodzinnego, zużycie wody 5 m3.', {
    incidentType: 'MZ',
    zuzycieWody: '10',
    manuallyEdited: { incidentType: true, zuzycieWody: true },
  });
  assert.strictEqual(note.incidentType, 'MZ');
  assert.strictEqual(note.zuzycieWody, '10');
});

// --- 11. Liczebniki słowne bez polskich znaków ---
test('Liczebniki słowne (np. piec, szesc, dwa) działają bez diakrytyków', () => {
  const note = runParse('Ewakuowano piec osob, policja dwa radiowozy szesc policjantow.');
  assert.strictEqual(note.medyczneEwakuowano, '5');
  assert.strictEqual(note.pozostalePodmioty['Policja'], '2');
  assert.strictEqual(note.pozostalePodmiotyOsoby['Policja'], '6');
});

console.log(`ALL ${passed} KDR PARSER TESTS PASSED!`);
