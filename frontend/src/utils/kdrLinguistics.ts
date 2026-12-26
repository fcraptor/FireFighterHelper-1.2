/**
 * Lekki silnik lingwistyczny 100% offline dla parsera Notatki KDR.
 * Zawiera:
 * 1. Izomorficzną normalizację diakrytyków (1:1 długość znaków — zachowuje indeksy oryginału).
 * 2. Korektę typowych pomyłek rozpoznawania mowy (STT) + bezpieczny fuzzy matching
 *    (Damerau-Levenshtein) wyłącznie dla długich słów domenowych (>= 6 znaków).
 * 3. Lekką lematyzację domenową (sprowadzanie odmian i form potocznych z akcji do form kanonicznych).
 * 4. Podział na klauzule zdaniowe i detekcję zaprzeczeń (przed i po dopasowaniu).
 */

const PL_DIACRITIC_MAP: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
  Ą: 'A',
  Ć: 'C',
  Ę: 'E',
  Ł: 'L',
  Ń: 'N',
  Ó: 'O',
  Ś: 'S',
  Ź: 'Z',
  Ż: 'Z',
};

/**
 * Usuwa polskie znaki diakrytyczne z zachowaniem dokładnej długości tekstu (1 znak -> 1 znak).
 */
export const stripPolishDiacritics = (text: string): string =>
  text.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => PL_DIACRITIC_MAP[ch] ?? ch);

/**
 * Konwertuje wyrażenie regularne z polskimi znakami na wariant dopasowujący tekst bez diakrytyków.
 */
const diacriticRegexCache = new WeakMap<RegExp, RegExp>();

export const toPlainRegex = (pattern: RegExp): RegExp => {
  const cached = diacriticRegexCache.get(pattern);
  if (cached) return cached;

  const plainSource = stripPolishDiacritics(pattern.source);
  const compiled = new RegExp(plainSource, pattern.flags);
  diacriticRegexCache.set(pattern, compiled);
  return compiled;
};

/**
 * Typowe fonetyczne przekręcenia z Google/iOS Speech-to-Text w warunkach akcji.
 * Dopasowywane na tekście po usunięciu diakrytyków (case-insensitive).
 */
const STT_CORRECTIONS: [RegExp, string][] = [
  [/\bsorbet(?:u|em|y|ow|ach)?\b/gi, 'sorbent'],
  [/\bserpent(?:u|em|y|ow)?\b/gi, 'sorbent'],
  [/\bwiosc(?:iu|iem|ia|i)?\b/gi, 'wios'],
  [/\bwiosz\b/gi, 'wios'],
  [/\bzerem\b/gi, 'zrm'],
  [/\bzrn\b/gi, 'zrm'],
  [/\bzet\s+er\s+em\b/gi, 'zrm'],
  [/\bel\s+pe\s+er\b/gi, 'lpr'],
  [/\bka\s+pe\s+pe\b/gi, 'kpp'],
  [/\bkpb\b/gi, 'kpp'],
  [/\bhydrand(?:y|ow|em|u)?\b/gi, 'hydrant'],
  [/\bhydrany\b/gi, 'hydranty'],
  [/\btermowizyna\b/gi, 'termowizyjna'],
  [/\bnetralizator(?:y|ow|a|em)?\b/gi, 'neutralizator'],
  [/\bpowieszchni[aeu]?\b/gi, 'powierzchnia'],
  [/\bwlascicel(?:a|em|u)?\b/gi, 'wlasciciel'],
  [/\beksplozymetr(?:em|u|y)?\b/gi, 'explosimetr'],
];

/**
 * Słownik kanonicznych słów domenowych (>= 6 znaków) używanych w bezpiecznym fuzzy matchingu.
 * Wszystkie wpisy bez polskich znaków i małymi literami.
 */
const CANONICAL_DOMAIN_WORDS: readonly string[] = [
  // Nagłówki i pola liczbowe
  'powierzchnia',
  'powierzchni',
  'kubatura',
  'kubatury',
  'kondygnacja',
  'kondygnacji',
  'kondygnacje',
  'wlasciciel',
  'wlascicielem',
  'uzytkownik',
  'zarzadca',
  'przyczyna',
  'przypuszczalna',
  'neutralizator',
  'neutralizatory',
  'neutralizatorow',
  'sorbent',
  'sorbenty',
  'sorbentu',
  'pianotworczy',
  'pianotworczego',
  'koordynator',
  'koordynacja',
  'ewakuowano',
  'ewakuacja',
  'przekazano',
  'poszkodowanych',
  'poszkodowani',
  'poszkodowana',
  'poszkodowany',
  'uratowane',
  'uratowano',
  'zuzycie',
  'dlugosc',
  'szerokosc',
  'wysokosc',
  'wymiary',
  'wymiarach',
  // Rodzaje zdarzeń i obiekty
  'falszywy',
  'miejscowe',
  'zagrozenie',
  'podtopienie',
  'podtopienia',
  'zalanie',
  'zalania',
  'wypadek',
  'wypadku',
  'kolizja',
  'dachowanie',
  'potracenie',
  'wiatrolom',
  'wichura',
  'sniezyca',
  'jednorodzinny',
  'wielorodzinny',
  'gospodarcze',
  'gospodarczy',
  'przemyslowy',
  'publiczny',
  'produkcyjna',
  'magazyn',
  'biurowiec',
  'szpital',
  'kamienica',
  'skladowisko',
  'wysypisko',
  'ciezarowka',
  'instalacja',
  'instalacje',
  'instalacji',
  'istniejaca',
  'sprawna',
  'zadzialala',
  'korzystano',
  // Służby
  'policja',
  'policji',
  'policjanci',
  'policjantow',
  'radiowoz',
  'pogotowie',
  'pogotowia',
  'karetka',
  'karetki',
  'ambulans',
  'ratownictwa',
  'energetyczne',
  'energetycy',
  'energetyka',
  'gazowe',
  'gazownia',
  'gazownicy',
  'nadlesnictwo',
  'lesnicy',
  'wojsko',
  'zolnierze',
  'zandarmeria',
  'prokurator',
  'weterynarz',
  // Działania i sprzęt
  'natarciu',
  'obronie',
  'zabezpieczenie',
  'oddymianie',
  'przewietrzanie',
  'wentylacja',
  'neutralizacja',
  'sorpcja',
  'wypompowywanie',
  'odpompowanie',
  'wycinanie',
  'rozcinanie',
  'rozginanie',
  'rozpieranie',
  'rozbiorka',
  'resuscytacja',
  'tlenoterapia',
  'unieruchomienie',
  'termoizolacja',
  'termowizyjna',
  'termowizja',
  'hydrauliczne',
  'hydraulika',
  'rozpierak',
  'detektor',
  'miernik',
  'pirometr',
  'explosimetr',
  'gasnica',
  'hydronetka',
  'hooligan',
  'pilarka',
  'przecinarka',
  'tarczowka',
  'motopompa',
  'szlamowa',
  'drabina',
  'podnosnik',
  'agregat',
  'pradotworczy',
  'oswietleniowy',
  'najasnice',
  'defibrylator',
  'ortopedyczna',
  'hydrant',
  'hydranty',
  'zbiornik',
  'piwnica',
  'piwnicy',
  'parter',
  'parterze',
  'poddasze',
  'poddaszu',
  'strych',
  'komina',
  'kominie',
  'osuwisko',
  'wykopie',
];

// Indeksowanie słownika po pierwszej literze — przyspiesza dopasowanie ~15x
const DOMAIN_WORDS_BY_FIRST_CHAR: Record<string, string[]> = {};
const DOMAIN_WORD_SET = new Set<string>();

for (const w of CANONICAL_DOMAIN_WORDS) {
  DOMAIN_WORD_SET.add(w);
  const first = w[0];
  if (!DOMAIN_WORDS_BY_FIRST_CHAR[first]) {
    DOMAIN_WORDS_BY_FIRST_CHAR[first] = [];
  }
  DOMAIN_WORDS_BY_FIRST_CHAR[first].push(w);
}

/**
 * Odległość Damerau-Levenshteina (obsługuje wstawienie, usunięcie, zamianę i przestawienie sąsiednich liter)
 * z wczesnym przerwaniem przy przekroczeniu maxDist.
 */
export const damerauLevenshtein = (a: string, b: string, maxDist = 2): number => {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () => new Array(lenB + 1).fill(0));
  for (let i = 0; i <= lenA; i += 1) dp[i][0] = i;
  for (let j = 0; j <= lenB; j += 1) dp[0][j] = j;

  for (let i = 1; i <= lenA; i += 1) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lenB; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }

  return dp[lenA][lenB];
};

/**
 * Zwraca najbliższe słowo domenowe dla literówki (wyłącznie dla słów >= 6 znaków,
 * z zachowaniem pierwszej litery i bezpiecznym progiem 1 dla 6-8 znaków, 2 dla >= 9 znaków).
 */
export const findFuzzyDomainCorrection = (plainLowerWord: string): string | null => {
  if (plainLowerWord.length < 6) return null;
  if (DOMAIN_WORD_SET.has(plainLowerWord)) return null;

  const candidates = DOMAIN_WORDS_BY_FIRST_CHAR[plainLowerWord[0]];
  if (!candidates || candidates.length === 0) return null;

  const maxDist = plainLowerWord.length >= 9 ? 2 : 1;
  let bestWord: string | null = null;
  let bestDist = maxDist + 1;

  for (const candidate of candidates) {
    if (Math.abs(candidate.length - plainLowerWord.length) > maxDist) continue;
    const dist = damerauLevenshtein(plainLowerWord, candidate, maxDist);
    if (dist < bestDist) {
      bestDist = dist;
      bestWord = candidate;
      if (dist === 1 && maxDist === 1) break;
    }
  }

  return bestDist <= maxDist ? bestWord : null;
};

/**
 * Lekka lematyzacja domenowa (strażackie formy czasownikowe i potoczne wyrażenia z akcji).
 * Zwraca tekst po usunięciu diakrytyków, korekcie STT, bezpiecznym fuzzy i sprowadzeniu
 * naturalnych zwrotów do form bazowych rozumianych przez wzorce kdrParserConfig.
 */
const DOMAIN_LEMMA_RULES: [RegExp, string][] = [
  // Zalania / podtopienia (oboczności czasownika zalać / podtopić)
  [/\b(?:zalalo|zalal|zalala|zalany|zalana|zalane|zalanych|zalewa|podtopilo|podtopil|podtopiona|podtopiony|podtopione|podtapia)\b/gi, 'zalanie podtopienie'],
  [/\b(?:wypompowalismy|wypompowali|wypompowac|wypompujemy|odpompowalismy|odpompowali|odpompowac|pompowalismy\s+wode|pompowali\s+wode|pompuje(?:my)?\s+wode)\b/gi, 'wypompowywanie wody'],

  // Pożary (odmiany czasowników palić / płonąć / zapalić / gasić)
  [/\b(?:palil(?:o|a|y)?\s+sie|spalil(?:o|a|y)?(?:\s+sie)?|plonal|plonela|plonelo|plona|zapalil(?:o|a|y)?\s+sie|objety\s+ogniem|objeta\s+ogniem|objete\s+ogniem)\b/gi, 'pozar'],
  [/\b(?:ugasilismy|ugasili|dogaszono|dogaszalismy|dogaszanie|przelano\s+pogorzelisko|przelewanie\s+pogorzeliska|tlumiono\s+ogien)\b/gi, 'ugaszono'],
  [/\bpodalismy\s+(\d+)\s+prad(?:y|ow)?\b/gi, 'podano $1 pradow'],
  [/\bpodalismy\s+prad(?:y|ow)?\b/gi, 'podano prady'],

  // Wiatry / drzewa (powalić, przewrócić, złamać, pociąć, usunąć)
  [/\b(?:powalilo|przewrocilo|zlamalo|zwalilo|przewrocone|zlamane|zwisajacy|zwisajace)\s+(?:drzew[a-z]*|konar[a-z]*|galaz[a-z]*|galezi[a-z]*)\b/gi, 'powalone drzewo'],
  [/\b(?:pocielismy|wycielismy|usunelismy|pocieto|wycieto|pociac|usunac|usuwanie)\s+(?:drzew[a-z]*|konar[a-z]*|galaz[a-z]*|galezi[a-z]*|wiatrolom[a-z]*)\b/gi, 'wycinanie drzew'],

  // Komunikacja drogowa / techniczne
  [/\b(?:zderzyly\s+sie|zderzyl\s+sie|zderzyla\s+sie|uderzyl\s+w|wjechal\s+(?:w|do)\s+row[a-z]*|wpadl\s+do\s+row[a-z]*|dachowal[ao]?|potracil[ao]?|potracono)\b/gi, 'wypadek drogowy kolizja'],
  [/\b(?:zabezpieczylismy|zabezpieczono|odlaczono\s+akumulator[a-z]*|odlaczylismy\s+akumulator[a-z]*|odpieto\s+akumulator[a-z]*|kierowalismy\s+ruchem)\b/gi, 'zabezpieczenie miejsca zdarzenia'],
  [/\b(?:wycielismy\s+drzwi|wycieto\s+drzwi|odgieto\s+dach|odgielismy\s+dach|uwolniono\s+poszkodowan[a-z]*|uwolnilismy\s+poszkodowan[a-z]*|wydobyto\s+poszkodowan[a-z]*|wykonano\s+dostep)\b/gi, 'wykonanie dostepu do osob rozcinanie'],
  [/\b(?:wywazylismy\s+drzwi|wywazono\s+drzwi|otworzylismy\s+(?:mieszkanie|drzwi|lokal)|otworzono\s+(?:mieszkanie|drzwi|lokal)|wejscie\s+silowe)\b/gi, 'otwarcie mieszkania'],
  [/\b(?:rozebralismy|rozebrano|prowadzono\s+rozbiorke)\s+(?:dach[a-z]*|scian[a-z]*|konstrukcj[a-z]*|pokryci[a-z]*|sufit[a-z]*|strop[a-z]*)\b/gi, 'prace rozbiorkowe'],
  [/\b(?:rozcial|rozcielismy|rozcieto|rozgieto|rozgielismy|rozparto|rozpieralismy)\b/gi, 'rozcinanie rozginanie'],

  // Chemia / oddymianie / sorpcja
  [/\b(?:zasypalismy|zasypano|posypano|zebralismy|zebrano|zneutralizowano|zneutralizowalismy)\s+(?:plam[a-z]*|olej[a-z]*|paliw[a-z]*|wyciek[a-z]*|sorbent[a-z]*)\b/gi, 'neutralizacja sorpcja'],
  [/\b(?:oddymilismy|oddymiono|przewietrzono|przewietrzylismy|wentylowano)\b/gi, 'oddymianie przewietrzanie'],
  [/\b(?:ulatnial\s+sie\s+gaz|czuc\s+gaz|wyciekal\s+gaz|rozszczelnienie\s+gazu)\b/gi, 'wyciek gazu'],
  [/\b(?:wyciekl(?:o|a)?\s+(?:olej|paliwo|ropa|benzyna)|rozlal(?:o|a)?\s+sie\s+(?:olej|paliwo|ropa|benzyna))\b/gi, 'wyciek paliwa plama oleju'],

  // KPP / medyczne
  [/\b(?:prowadzilismy\s+rko|prowadzono\s+rko|reanimowano|reanimowalismy|uciskano\s+klatke)\b/gi, 'rko'],
  [/\b(?:zatamowano\s+krwotok[a-z]*|zatamowalismy\s+krwotok[a-z]*|zalozono\s+opatrunek|opatrzono\s+ran[a-z]*|zalozono\s+staze)\b/gi, 'tamowanie krwotokow'],
  [/\b(?:zalozono\s+kolnierz|unieruchomiono|ulozono\s+na\s+desce|zabezpieczono\s+zlamanie)\b/gi, 'unieruchomienie'],
  [/\b(?:okryto\s+folia|okryto\s+kocem|zabezpieczono\s+termicznie)\b/gi, 'termoizolacja'],
  [/\b(?:udzielono\s+wsparcia\s+psychicznego|wspierano\s+psychicznie)\b/gi, 'wsparcie psychiczne'],

  // Sprzęt
  [/\b(?:w\s+aparatach(?:\s+odo|\s+powietrznych)?|pracowalismy\s+w\s+aparatach|zalozono\s+aparaty|sprzet\s+odo)\b/gi, 'aparaty odo'],
  [/\b(?:sprawdzono\s+kamera|uzyto\s+kamery|uzylismy\s+kamery|kamera\s+termo)\b/gi, 'kamera termowizyjna'],
  [/\b(?:sprawdzono\s+miernikiem|sprawdzono\s+detektorem|wykrywacz(?:em|a)?\s+gazu|pomiary\s+miernikiem)\b/gi, 'detektor miernik'],
  [/\b(?:oswietlono\s+teren|oswietlilismy\s+(?:teren|miejsce)|rozstawiono\s+maszt)\b/gi, 'maszt oswietleniowy'],
];

/**
 * Buduje znormalizowaną lingwistycznie wersję tekstu do dopasowywania wzorców:
 * - usuwa diakrytyki
 * - koryguje typowe pomyłki STT
 * - stosuje bezpieczny fuzzy matching (tylko długie słowa >= 6 znaków, nie-nazwy własne w środku zdania)
 * - sprowadza formy domenowe (lematyzacja strażacka)
 */
export const buildLinguisticText = (normalizedText: string): string => {
  let plain = stripPolishDiacritics(normalizedText);

  for (const [pattern, replacement] of STT_CORRECTIONS) {
    plain = plain.replace(pattern, replacement);
  }

  // Bezpieczny fuzzy matching na pojedynczych tokenach (pomijamy nazwy własne pisane wielką literą w środku zdania)
  plain = plain.replace(/(^|[.!?\n]\s*|[^A-Za-z0-9_])([A-Za-z]{6,})(?=$|[^A-Za-z0-9_])/g, (full, prefix: string, word: string) => {
    const isSentenceStart = prefix === '' || /[.!?\n]/.test(prefix);
    const startsUpper = word[0] >= 'A' && word[0] <= 'Z';
    const isAllUpper = word === word.toUpperCase();
    // Chroń nazwiska / nazwy własne w środku zdania (np. "Kowalski", "Policka")
    if (startsUpper && !isSentenceStart && !isAllUpper) {
      return full;
    }
    const lower = word.toLowerCase();
    const corrected = findFuzzyDomainCorrection(lower);
    if (!corrected) return full;
    return `${prefix}${corrected}`;
  });

  // Lematyzacja domenowa (strażackie czasowniki i zwroty)
  for (const [pattern, replacement] of DOMAIN_LEMMA_RULES) {
    plain = plain.replace(pattern, replacement);
  }

  return plain;
};

export interface TextClause {
  text: string;
  start: number;
  end: number;
}

/**
 * Dzieli tekst na klauzule/zdania po znakach interpunkcyjnych (., ;, !, ?, \n, przecinek)
 * oraz spójnikach przeciwstawnych (ale, lecz, jednak, natomiast, aczkolwiek),
 * nie rozcinając liczb dziesiętnych (np. 2.5) ani skrótów (ul., al., os., pl., ok., dł., szer., wys., tys., os., szt.).
 */
const ABBREV_BEFORE_DOT_RE = /(?:^|[^a-z0-9_])(?:ul|al|os|pl|ok|dl|szer|wys|tys|szt|nr|np|itp|m\.in)$/i;

export const splitIntoClauses = (text: string): TextClause[] => {
  const clauses: TextClause[] = [];
  // Bez lookbehind (100% kompatybilne z Hermes i starszymi silnikami JS)
  const splitter = /\.|[;!?\n,]+|\b(?:ale|lecz|jednak|jednakze|natomiast|aczkolwiek)\b/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = splitter.exec(text)) !== null) {
    // Nie tnij kropki dziesiętnej (np. 2.5) ani znanych skrótów (ul., ok., os., tys., dł. itp.)
    if (match[0] === '.') {
      const prevChar = match.index > 0 ? text[match.index - 1] : '';
      const nextChar = match.index + 1 < text.length ? text[match.index + 1] : '';
      if (/\d/.test(prevChar) && /\d/.test(nextChar)) {
        continue;
      }
      const beforeDot = text.slice(Math.max(0, match.index - 12), match.index);
      if (ABBREV_BEFORE_DOT_RE.test(beforeDot)) {
        continue;
      }
    }

    const slice = text.slice(lastIndex, match.index);
    if (slice.trim().length > 0) {
      clauses.push({ text: slice, start: lastIndex, end: match.index });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    if (tail.trim().length > 0) {
      clauses.push({ text: tail, start: lastIndex, end: text.length });
    }
  }

  return clauses;
};

// Wyrażenia zaprzeczające PRZED trafieniem w obrębie tej samej klauzuli
const PRE_NEGATION_RE =
  /(?:^|[^a-z0-9_])(?:nie\s+(?:stwierdzono|wykryto|ujawniono|odnotowano|uzyto|uzywano|uzywalismy|korzystano|podano|podawano|prowadzono|wymaga[a-z]*|dojechal[ao]?|przybyl[ao]?|byl[ao]?|ma|zadzialal[ao]?|dziala[a-z]*|odnaleziono|wykonano|odlaczono|otwierano)|nie|brak|bez|zaden|zadna|zadne|zadnych|zadnego|ani|zero|odwolano|odwolana|odwolany|wykluczono|zrezygnowano\s+z)(?=$|[^a-z0-9_])/gi;

// Pozytywne czasowniki akcji, które resetują wcześniejsze zaprzeczenie w tej samej klauzuli
// (np. "brak poszkodowanych podano 2 prady wody" — "podano" kończy zasięg "brak")
const POSITIVE_RESET_RE =
  /(?:^|[^a-z0-9_])(?:podano|uzyto|uzywano|wykonano|stwierdzono|na\s+miejscu|prowadzono|przekazano|ewakuowano|rozstawiono|zadzialal[ao]?|przybyl[ao]?|dojechal[ao]?|obecna|obecny|obecni|sprawna|sprawny)(?=$|[^a-z0-9_])/gi;

// Wyrażenia zaprzeczające ZARAZ PO trafieniu w tej samej klauzuli
// (np. "policja nie dojechala", "instalacja niesprawna", "poszkodowanych brak", "piany 0")
const POST_NEGATION_RE =
  /^\s*(?:[:\-]\s*)?(?:(?:0(?![.,]\d)|zero)\b|brak\b|nie\s+(?:stwierdzono|wykryto|ujawniono|uzyto|uzywano|podano|korzystano|zadzialal[ao]?|dojechal[ao]?|przybyl[ao]?|byl[ao]?|wymaga[a-z]*|dziala[a-z]*|dotarl[ao]?|wystapil[ao]?|odnotowano)\b|niesprawn[a-z]*\b|nieczynn[a-z]*\b|niedzialajac[a-z]*\b|odwolan[a-z]*\b|wykluczon[a-z]*\b)/i;

// Wyrażenia zaprzeczające WEWNĄTRZ dłuższego dopasowania (np. "instalacja nie zadzialala", "instalacja niesprawna")
const INSIDE_NEGATION_RE =
  /(?:^|[^a-z0-9_])(?:nie|brak|bez|niesprawn[a-z]*|nieczynn[a-z]*|niedzialajac[a-z]*|odwolan[a-z]*|wykluczon[a-z]*)(?=$|[^a-z0-9_])/i;

/**
 * Sprawdza, czy konkretne dopasowanie [matchStart, matchEnd] w obrębie pojedynczej klauzuli
 * (bez diakrytyków) jest zaprzeczone przed, wewnątrz lub zaraz po frazie.
 */
export const isMatchNegatedInClause = (
  plainClause: string,
  matchStart: number,
  matchEnd: number,
): boolean => {
  const before = plainClause.slice(Math.max(0, matchStart - 55), matchStart);
  const inside = plainClause.slice(matchStart, matchEnd);
  const after = plainClause.slice(matchEnd, Math.min(plainClause.length, matchEnd + 36));

  // 0. Zaprzeczenie wewnątrz samego dopasowania (np. "instalacja ochronna nie zadzialala", "instalacja nie jest sprawna")
  if (INSIDE_NEGATION_RE.test(inside)) {
    return true;
  }

  // 1. Zaprzeczenie zaraz po frazie (np. "policja nie dojechala", "instalacja niesprawna", "poszkodowanych 0")
  if (POST_NEGATION_RE.test(after)) {
    return true;
  }

  // 2. Zaprzeczenie przed frazą — sprawdzamy ostatnie zaprzeczenie i czy nie zostało zresetowane
  // przez pozytywny czasownik po nim (z wyjątkiem czasownika będącego częścią samego "nie <czasownik>")
  let lastNegStart = -1;
  let lastNegEnd = -1;
  PRE_NEGATION_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = PRE_NEGATION_RE.exec(before)) !== null) {
    lastNegStart = m.index;
    lastNegEnd = m.index + m[0].length;
  }

  if (lastNegStart === -1) {
    return false;
  }

  const between = before.slice(lastNegEnd);
  POSITIVE_RESET_RE.lastIndex = 0;
  if (POSITIVE_RESET_RE.test(between)) {
    return false;
  }

  return true;
};

/**
 * Zwraca pierwsze NIEZAPRZECZONE dopasowanie wzorca w tekście podzielonym na klauzule.
 * Obsługuje zarówno wzorce z polskimi znakami (automatycznie konwertowane do wersji bezdiakrytycznej),
 * jak i opcjonalne ignorowanie zaprzeczeń (np. dla AF_EXPLICIT).
 */
export const findFirstAffirmativeMatch = (
  pattern: RegExp,
  clauses: readonly TextClause[],
  options?: { ignoreNegation?: boolean },
): RegExpMatchArray | null => {
  const plainPattern = toPlainRegex(pattern);
  const flags = plainPattern.flags.includes('g') ? plainPattern.flags : `${plainPattern.flags}g`;

  for (const clause of clauses) {
    const globalRegex = new RegExp(plainPattern.source, flags);
    let m: RegExpExecArray | null;
    while ((m = globalRegex.exec(clause.text)) !== null) {
      if (m[0].length === 0) {
        globalRegex.lastIndex += 1;
        continue;
      }
      if (
        options?.ignoreNegation ||
        !isMatchNegatedInClause(clause.text, m.index, m.index + m[0].length)
      ) {
        return m;
      }
    }
  }

  return null;
};

export const hasAffirmativeMatch = (
  pattern: RegExp,
  clauses: readonly TextClause[],
  options?: { ignoreNegation?: boolean },
): boolean => findFirstAffirmativeMatch(pattern, clauses, options) !== null;

/**
 * Wyszukuje dopasowanie w oryginalnym tekście, ale pozwalając na brak diakrytyków
 * w słowach kluczowych (wykorzystując izomorfizm 1:1 długości stripPolishDiacritics).
 * Dzięki temu dla pól wolnotekstowych ("wlasciciel Łukasz Żółć") zwraca wartość z zachowanymi
 * polskimi znakami i oryginalną wielkością liter.
 */
export const matchPreservingOriginal = (
  pattern: RegExp,
  originalText: string,
): RegExpMatchArray | null => {
  const direct = originalText.match(pattern);
  if (direct) return direct;

  const plainText = stripPolishDiacritics(originalText);
  const plainPattern = toPlainRegex(pattern);
  const plainMatch = plainText.match(plainPattern);
  if (!plainMatch || typeof plainMatch.index !== 'number') return null;

  // Odtwórz grupy z oryginalnego tekstu po dokładnych pozycjach
  const result = [...plainMatch] as RegExpMatchArray;
  result.index = plainMatch.index;
  result.input = originalText;

  const fullStart = plainMatch.index;
  const fullPlain = plainMatch[0];
  result[0] = originalText.slice(fullStart, fullStart + fullPlain.length);

  let searchCursor = 0;
  for (let i = 1; i < plainMatch.length; i += 1) {
    const groupPlain = plainMatch[i];
    if (typeof groupPlain === 'string') {
      const relIdx = fullPlain.indexOf(groupPlain, searchCursor);
      if (relIdx >= 0) {
        result[i] = originalText.slice(fullStart + relIdx, fullStart + relIdx + groupPlain.length);
        searchCursor = relIdx + groupPlain.length;
      }
    }
  }

  return result;
};
