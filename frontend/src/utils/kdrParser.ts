import { kdrParserConfig } from '../config/kdrParserConfig';
import { KdrNote } from '../types/kdr';
import {
  buildLinguisticText,
  findFirstAffirmativeMatch,
  hasAffirmativeMatch,
  isMatchNegatedInClause,
  matchPreservingOriginal,
  splitIntoClauses,
  stripPolishDiacritics,
  TextClause,
  toPlainRegex,
} from './kdrLinguistics';

const normalizeText = (text: string): string => {
  let normalized = text
    .replace(/[\u2012-\u2015]/g, '-')
    .replace(/\b([0-9]+),([0-9]+)\b/g, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim();

  // Granice słów uwzględniające polskie znaki diakrytyczne (JS \b działa tylko dla ASCII)
  normalized = normalized.replace(
    /(^|[^A-Za-z0-9_ĄąĆćĘęŁłŃńÓóŚśŹźŻż])([A-Za-zĄąĆćĘęŁłŃńÓóŚśŹźŻż]+)(?=$|[^A-Za-z0-9_ĄąĆćĘęŁłŃńÓóŚśŹźŻż])/g,
    (full, prefix: string, word: string) => {
      const key = word.toLowerCase();
      if (key in kdrParserConfig.numberWords) {
        return `${prefix}${kdrParserConfig.numberWords[key]}`;
      }
      const plainKey = stripPolishDiacritics(key);
      if (plainKey in kdrParserConfig.numberWords) {
        return `${prefix}${kdrParserConfig.numberWords[plainKey]}`;
      }
      return full;
    },
  );
  return normalized;
};

const parseNumericToken = (raw: string): number => Number(raw.replace(/\s+/g, '').replace(',', '.'));

const PLAIN_CHAR = 'A-Za-z0-9_';
const PLAIN_END = `(?=$|[^${PLAIN_CHAR}])`;

const VEHICLE_UNITS_PLAIN =
  '(?:pojazd[a-z]*|samochod[a-z]*|aut(?:o|a|em|ach)?|w(?:oz|ozu|ozy|ozow|ozem)|radiow(?:oz|ozu|ozy|ozow|ozem)|karetk[a-z]*|ambulans[a-z]*|zesp(?:ol|olu|oly|olow)|zastep[a-z]*|patrol[a-z]*|smiglow(?:iec|ca|ce|cow)|helikopter[a-z]*|lawet[a-z]*|jednostk[a-z]*|szt(?:uk[a-z]*|\\.)?)';
const PERSON_UNITS_PLAIN =
  '(?:osob[a-z]*|os\\.|ratownik[a-z]*|policjant[a-z]*|funkcjonariusz[a-z]*|pracownik[a-z]*|energetyk[a-z]*|energetycy|gazownik[a-z]*|zolnierz[a-z]*|straznik[a-z]*|straznicy|lesnik[a-z]*|inspektor[a-z]*|medyk[a-z]*|lekarz[a-z]*|ludzi[a-z]*)';

// Jednoprzebiegowy skaner par (liczba + jednostka lub jednostka + liczba) na tekście bez diakrytyków,
// zapobiegający przechwyceniu liczby z "pojazdy 1" przez kolejne słowo "osoby 3".
const COUNT_PAIR_REGEX = new RegExp(
  `(?:^|[^${PLAIN_CHAR}])(?:` +
    `(\\d+)\\s*${VEHICLE_UNITS_PLAIN}${PLAIN_END}` +
    `|${VEHICLE_UNITS_PLAIN}\\s*[:\\-]?\\s*(\\d+)${PLAIN_END}` +
    `|(\\d+)\\s*${PERSON_UNITS_PLAIN}${PLAIN_END}` +
    `|${PERSON_UNITS_PLAIN}\\s*[:\\-]?\\s*(\\d+)${PLAIN_END}` +
  `)`,
  'gi',
);

interface ServiceHit {
  label: string;
  start: number;
  end: number;
}

const findClauseForOffset = (clauses: readonly TextClause[], offset: number): TextClause | null => {
  for (const c of clauses) {
    if (offset >= c.start && offset <= c.end) {
      return c;
    }
  }
  return null;
};

const extractPodmiotyCounts = (
  plainText: string,
  clauses: readonly TextClause[],
  podmiotyPatterns: Record<string, RegExp>,
): { vehicles: Record<string, string>; persons: Record<string, string> } => {
  const hits: ServiceHit[] = [];

  for (const [label, rawPattern] of Object.entries(podmiotyPatterns)) {
    const pattern = toPlainRegex(rawPattern);
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    const globalRegex = new RegExp(pattern.source, flags);
    let m: RegExpExecArray | null;
    while ((m = globalRegex.exec(plainText)) !== null) {
      if (m[0].length === 0) {
        globalRegex.lastIndex += 1;
        continue;
      }

      const hitStart = m.index;
      const hitEnd = m.index + m[0].length;
      const clause = findClauseForOffset(clauses, hitStart);
      if (clause) {
        const relStart = Math.max(0, hitStart - clause.start);
        const relEnd = Math.min(clause.text.length, hitEnd - clause.start);
        if (isMatchNegatedInClause(clause.text, relStart, relEnd)) {
          continue;
        }
      }

      hits.push({ label, start: hitStart, end: hitEnd });
    }
  }

  if (hits.length === 0) {
    return { vehicles: {}, persons: {} };
  }

  // Sort by start position (prefer longer match on tie)
  hits.sort((a, b) => (a.start !== b.start ? a.start - b.start : b.end - a.end));

  // Remove overlapping hits (e.g. if a sub-phrase matched inside a more specific one)
  const deduped: ServiceHit[] = [];
  for (const hit of hits) {
    const prev = deduped[deduped.length - 1];
    if (prev && hit.start < prev.end) {
      continue;
    }
    deduped.push(hit);
  }

  // Merge adjacent hits belonging to the same service (e.g. "karetki ZRM" or "radiowoz policji")
  const merged: ServiceHit[] = [];
  for (const hit of deduped) {
    const prev = merged[merged.length - 1];
    if (prev && prev.label === hit.label && hit.start - prev.end <= 24) {
      const gap = plainText.slice(prev.end, hit.start);
      if (!/[.;\n]/.test(gap)) {
        prev.end = Math.max(prev.end, hit.end);
        continue;
      }
    }
    merged.push({ ...hit });
  }

  const vehicles: Record<string, string> = {};
  const persons: Record<string, string> = {};
  let consumedEnd = 0;

  for (let i = 0; i < merged.length; i += 1) {
    const cur = merged[i];
    const prevBound = Math.max(consumedEnd, i > 0 ? merged[i - 1].end : 0);
    const nextStart = i + 1 < merged.length ? merged[i + 1].start : plainText.length;

    // Look back up to 24 chars (stopping at previous service, consumed counts, punctuation, or conjunctions)
    let lookbackStart = Math.max(prevBound, cur.start - 24);
    const beforeSlice = plainText.slice(lookbackStart, cur.start);
    const boundaryMatches = beforeSlice.match(/.*(?:[.;,\n]|\s+(?:oraz|i|plus)\s+)/i);
    if (boundaryMatches) {
      lookbackStart += boundaryMatches[0].length;
    }

    // Look ahead up to 60 chars (stopping at next service or sentence boundary)
    let lookaheadEnd = Math.min(nextStart, cur.end + 60);
    const afterSlice = plainText.slice(cur.end, lookaheadEnd);
    const nextSentenceMatch = afterSlice.match(/[.;\n]/);
    if (nextSentenceMatch && typeof nextSentenceMatch.index === 'number') {
      lookaheadEnd = cur.end + nextSentenceMatch.index;
    }

    const segment = plainText.slice(lookbackStart, lookaheadEnd);

    let parsedVehicles: number | null = null;
    let parsedPersons: number | null = null;
    let maxUsedOffset = cur.end;

    COUNT_PAIR_REGEX.lastIndex = 0;
    let pairMatch: RegExpExecArray | null;
    while ((pairMatch = COUNT_PAIR_REGEX.exec(segment)) !== null) {
      const vRaw = pairMatch[1] || pairMatch[2];
      const pRaw = pairMatch[3] || pairMatch[4];
      if (vRaw && parsedVehicles === null) {
        parsedVehicles = Number(vRaw);
        maxUsedOffset = Math.max(maxUsedOffset, lookbackStart + pairMatch.index + pairMatch[0].length);
      } else if (pRaw && parsedPersons === null) {
        parsedPersons = Number(pRaw);
        maxUsedOffset = Math.max(maxUsedOffset, lookbackStart + pairMatch.index + pairMatch[0].length);
      }
      if (parsedVehicles !== null && parsedPersons !== null) break;
    }
    consumedEnd = Math.max(consumedEnd, maxUsedOffset);

    if (parsedVehicles !== null && Number.isFinite(parsedVehicles) && parsedVehicles > 0) {
      const existing = Number(vehicles[cur.label] || 0);
      vehicles[cur.label] = String(Math.max(existing, parsedVehicles));
    } else if (!vehicles[cur.label]) {
      vehicles[cur.label] = '1';
    }

    if (parsedPersons !== null && Number.isFinite(parsedPersons) && parsedPersons > 0) {
      const existing = Number(persons[cur.label] || 0);
      persons[cur.label] = String(Math.max(existing, parsedPersons));
    }
  }

  return { vehicles, persons };
};

const mergeParsed = (note: KdrNote, field: keyof KdrNote, value: unknown, touched: string[]): void => {
  if (note.manuallyEdited[field as string]) return;
  if (value === undefined || value === null || value === '') return;
  (note as any)[field] = value;
  touched.push(field as string);
};

export interface ParseResult {
  note: KdrNote;
  touched: string[];
}

export const parseKdrDictation = (originalText: string, base: KdrNote): ParseResult => {
  const note: KdrNote = JSON.parse(JSON.stringify(base));
  const touched: string[] = [];
  const text = normalizeText(originalText);
  const linguisticText = buildLinguisticText(text);
  const clauses = splitIntoClauses(linguisticText);

  if (!note.manuallyEdited.incidentType) {
    if (hasAffirmativeMatch(kdrParserConfig.incidentTypes.AF_EXPLICIT, clauses, { ignoreNegation: true })) {
      note.incidentType = 'AF';
      touched.push('incidentType');
    } else if (hasAffirmativeMatch(kdrParserConfig.incidentTypes.MZ_EXPLICIT, clauses)) {
      note.incidentType = 'MZ';
      touched.push('incidentType');
    } else if (hasAffirmativeMatch(kdrParserConfig.incidentTypes.POŻAR, clauses)) {
      note.incidentType = 'POŻAR';
      touched.push('incidentType');
    } else if (hasAffirmativeMatch(kdrParserConfig.incidentTypes.MZ, clauses)) {
      note.incidentType = 'MZ';
      touched.push('incidentType');
    }
  }

  const p = kdrParserConfig.textAndNumberPatterns as Record<string, RegExp>;

  const nrOnz = findFirstAffirmativeMatch(p.nrOnz, clauses);
  if (nrOnz) mergeParsed(note, 'nrOnz', nrOnz[1], touched);

  const straty = findFirstAffirmativeMatch(p.straty, clauses);
  if (straty) {
    let value = parseNumericToken(straty[1]);
    const unit = (straty[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zl') || unit === 'pln') value /= 1000;
    if (Number.isFinite(value)) {
      mergeParsed(note, 'straty', String(Math.round(value * 10) / 10), touched);
    }
  }

  const stratyBudynki = findFirstAffirmativeMatch(p.stratyBudynki, clauses);
  if (stratyBudynki) {
    let value = parseNumericToken(stratyBudynki[1]);
    const unit = (stratyBudynki[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zl') || unit === 'pln') value /= 1000;
    if (Number.isFinite(value)) {
      mergeParsed(note, 'stratyBudynki', String(Math.round(value * 10) / 10), touched);
    }
  }

  const uratowane = findFirstAffirmativeMatch(p.uratowaneMienie, clauses);
  if (uratowane) {
    let value = parseNumericToken(uratowane[1]);
    const unit = (uratowane[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zl') || unit === 'pln') value /= 1000;
    if (Number.isFinite(value)) {
      mergeParsed(note, 'uratowaneMienie', String(Math.round(value * 10) / 10), touched);
    }
  }

  const powierzchnia = findFirstAffirmativeMatch(p.wielkoscZdarzeniaPowierzchnia, clauses);
  if (powierzchnia) {
    const amountRaw = powierzchnia[1] || powierzchnia[3];
    const unit = (powierzchnia[2] || powierzchnia[4] || '').toLowerCase();
    if (amountRaw) {
      const amount = amountRaw.replace(',', '.');
      const hasHa = /ha|hektar/.test(unit);
      const hasAr = /^ar(?:a|y|ow)?$/.test(unit);
      if (hasHa) {
        mergeParsed(note, 'wielkoscZdarzeniaPowierzchnia', `${amount} ha`, touched);
      } else if (hasAr) {
        const m2 = Math.round(Number(amount) * 100 * 100) / 100;
        mergeParsed(note, 'wielkoscZdarzeniaPowierzchnia', `${m2} m²`, touched);
      } else {
        mergeParsed(note, 'wielkoscZdarzeniaPowierzchnia', `${amount} m²`, touched);
      }
    }
  }

  const kubatura = findFirstAffirmativeMatch(p.wielkoscZdarzeniaKubatura, clauses);
  if (kubatura) {
    mergeParsed(note, 'wielkoscZdarzeniaKubatura', `${kubatura[1].replace(',', '.')} m³`, touched);
  }

  const wymiary = findFirstAffirmativeMatch(p.wielkoscObiektu, clauses);
  if (wymiary) {
    const dl = wymiary[1]?.replace(',', '.') || '';
    const szer = wymiary[2]?.replace(',', '.') || '';
    const wys = wymiary[3]?.replace(',', '.') || '';
    const dims = [dl, szer, wys].filter(Boolean).join(' × ');
    mergeParsed(note, 'wielkoscObiektu', `${dims} m`, touched);
    if (!note.manuallyEdited.wymiaryObiektu && !note.manuallyEdited.wielkoscObiektu) {
      mergeParsed(note, 'wymiaryObiektu', { dl, szer, wys }, touched);
    }
  } else {
    const dlMatch = findFirstAffirmativeMatch(p.wymiarDl, clauses);
    const szerMatch = findFirstAffirmativeMatch(p.wymiarSzer, clauses);
    const wysMatch = findFirstAffirmativeMatch(p.wymiarWys, clauses);
    if (dlMatch || szerMatch || wysMatch) {
      const dl = dlMatch?.[1]?.replace(',', '.') || note.wymiaryObiektu?.dl || '';
      const szer = szerMatch?.[1]?.replace(',', '.') || note.wymiaryObiektu?.szer || '';
      const wys = wysMatch?.[1]?.replace(',', '.') || note.wymiaryObiektu?.wys || '';
      const dims = [dl, szer, wys].filter(Boolean).join(' × ');
      if (dims) {
        mergeParsed(note, 'wielkoscObiektu', `${dims} m`, touched);
      }
      if (!note.manuallyEdited.wymiaryObiektu && !note.manuallyEdited.wielkoscObiektu) {
        mergeParsed(note, 'wymiaryObiektu', { dl, szer, wys }, touched);
      }
    }
  }

  const kondygnacje = findFirstAffirmativeMatch(p.liczbaKondygnacji, clauses);
  if (kondygnacje) {
    const val = kondygnacje[1] || kondygnacje[2];
    if (val) mergeParsed(note, 'liczbaKondygnacji', val, touched);
  }

  const pradyWodyMatch = findFirstAffirmativeMatch(p.pradyWody, clauses);
  if (pradyWodyMatch) {
    const val = pradyWodyMatch[1] || pradyWodyMatch[2];
    if (val && Number(val) > 0) mergeParsed(note, 'pradyWody', val, touched);
  }

  const pradyProszkuMatch = findFirstAffirmativeMatch(p.pradyProszku, clauses);
  if (pradyProszkuMatch) {
    const val = pradyProszkuMatch[1] || pradyProszkuMatch[2];
    if (val && Number(val) > 0) mergeParsed(note, 'pradyProszku', val, touched);
  }

  const pradyPianyMatch = findFirstAffirmativeMatch(p.pradyPiany, clauses);
  if (pradyPianyMatch) {
    const val = pradyPianyMatch[1] || pradyPianyMatch[2];
    if (val && Number(val) > 0) mergeParsed(note, 'pradyPiany', val, touched);
  }

  const prady = findFirstAffirmativeMatch(p.liczbaPradow, clauses);
  if (prady) {
    const val = prady[1] || prady[2];
    if (val && Number(val) > 0) {
      mergeParsed(note, 'liczbaPradow', val, touched);
      if (!note.pradyWody && !note.pradyProszku && !note.pradyPiany) {
        mergeParsed(note, 'pradyWody', val, touched);
      }
    }
  }

  const woda = findFirstAffirmativeMatch(p.zuzycieWody, clauses);
  if (woda) {
    const amount = woda[1] || woda[3] || woda[5];
    const unit = woda[2] || woda[4] || woda[6] || '';
    if (amount) {
      let value = Number(amount.replace(',', '.'));
      if (/^l$|litr/i.test(unit)) value /= 1000;
      if (Number.isFinite(value) && value > 0) {
        mergeParsed(note, 'zuzycieWody', String(Math.round(value * 100) / 100), touched);
      }
    }
  }

  const pian = findFirstAffirmativeMatch(p.zuzyciePiany, clauses);
  if (pian) {
    let value = parseNumericToken(pian[1]);
    const unit = (pian[2] || '').toLowerCase();
    if (unit === 'm3' || unit === 'm³') value *= 1000;
    if (Number.isFinite(value) && value > 0) {
      mergeParsed(note, 'zuzyciePiany', String(Math.round(value * 100) / 100), touched);
    }
  }

  const neutralizator = findFirstAffirmativeMatch(p.zuzycieNeutralizatorow, clauses);
  if (neutralizator && Number(neutralizator[1].replace(',', '.')) > 0) {
    mergeParsed(
      note,
      'zuzycieNeutralizatorow',
      `${neutralizator[1].replace(',', '.')}${neutralizator[2] ? ` ${neutralizator[2]}` : ''}`,
      touched,
    );
  }

  const sorbent = findFirstAffirmativeMatch(p.zuzycieSorbentu, clauses);
  if (sorbent && Number(sorbent[1].replace(',', '.')) > 0) {
    mergeParsed(
      note,
      'zuzycieSorbentu',
      `${sorbent[1].replace(',', '.')}${sorbent[2] ? ` ${sorbent[2]}` : ''}`,
      touched,
    );
  }

  const medicalFields: [string, keyof KdrNote][] = [
    ['medyczneRazem', 'medyczneRazem'],
    ['medyczneKpp', 'medyczneKpp'],
    ['medycznePrzekazanoZrm', 'medycznePrzekazanoZrm'],
    ['medyczneEwakuowano', 'medyczneEwakuowano'],
  ];
  medicalFields.forEach(([configKey, field]) => {
    const match = findFirstAffirmativeMatch(p[configKey], clauses);
    if (match) {
      const value = match[1] || match[2] || match[3] || match[4];
      if (value && Number(value) > 0) mergeParsed(note, field, value, touched);
    }
  });

  // Pola wolnotekstowe: zachowujemy polskie znaki i wielkość liter z oryginału,
  // jednocześnie pozwalając na brak diakrytyków w słowach kluczowych (np. "wlasciciel Łukasz Żółć").
  const koordynator = matchPreservingOriginal(p.koordynatorMedyczny, text);
  if (koordynator && koordynator[1]) mergeParsed(note, 'koordynatorMedyczny', koordynator[1], touched);

  if (!note.manuallyEdited.adres) {
    const adres = matchPreservingOriginal(p.adres, text);
    const val = adres?.[1] || adres?.[2];
    if (val) mergeParsed(note, 'adres', val.trim(), touched);
  }

  if (!note.manuallyEdited.pogoda) {
    const pogoda = matchPreservingOriginal(p.pogoda, text);
    if (pogoda && pogoda[1]) mergeParsed(note, 'pogoda', pogoda[1].trim(), touched);
  }

  if (!note.manuallyEdited.obiekt) {
    const obiekt = matchPreservingOriginal(p.obiekt, text);
    if (obiekt && obiekt[1]) mergeParsed(note, 'obiekt', obiekt[1].trim(), touched);
  }

  if (!note.manuallyEdited.wlasciciel) {
    const wlasciciel = matchPreservingOriginal(p.wlasciciel, text);
    if (wlasciciel && wlasciciel[1]) mergeParsed(note, 'wlasciciel', wlasciciel[1].trim(), touched);
  }

  if (!note.manuallyEdited.przyczynaOpis) {
    const przyczyna = matchPreservingOriginal(p.przyczynaOpis, text);
    if (przyczyna && przyczyna[1]) mergeParsed(note, 'przyczynaOpis', przyczyna[1].trim(), touched);
  }

  const maps = kdrParserConfig.keywordMaps;

  if (!note.manuallyEdited.wielkoscPozaru) {
    const found = Object.entries(maps.wielkoscPozaru).find(([, pattern]) =>
      hasAffirmativeMatch(pattern as RegExp, clauses),
    );
    if (found) mergeParsed(note, 'wielkoscPozaru', found[0], touched);
  }

  if (!note.manuallyEdited.wielkoscMz) {
    const found = Object.entries(maps.wielkoscMz).find(([, pattern]) =>
      hasAffirmativeMatch(pattern as RegExp, clauses),
    );
    if (found) mergeParsed(note, 'wielkoscMz', found[0], touched);
  }

  if (!note.manuallyEdited.rodzajObiektuPozar) {
    const found = Object.entries(maps.rodzajObiektuPozar).find(([, pattern]) =>
      hasAffirmativeMatch(pattern as RegExp, clauses),
    );
    if (found) mergeParsed(note, 'rodzajObiektuPozar', found[0], touched);
  }

  if (!note.manuallyEdited.instalacjeOchronne) {
    const found = Object.entries(maps.instalacjeOchronne)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'instalacjeOchronne', Array.from(new Set([...note.instalacjeOchronne, ...found])), touched);
    }
  }

  if (!note.manuallyEdited.podrodzajeMz) {
    const found = Object.entries(maps.podrodzajeMz)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'podrodzajeMz', Array.from(new Set([...note.podrodzajeMz, ...found])), touched);
    }
  }

  if (!note.manuallyEdited.prowadzonoDzialania) {
    const found = Object.entries(maps.dzialania)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'prowadzonoDzialania', Array.from(new Set([...note.prowadzonoDzialania, ...found])), touched);
    }
  }

  if (!note.manuallyEdited.uzytySprzet) {
    const found = Object.entries(maps.sprzet)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'uzytySprzet', Array.from(new Set([...note.uzytySprzet, ...found])), touched);
    }
  }

  if (!note.manuallyEdited.miejscaDzialan) {
    const found = Object.entries(maps.miejsca)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'miejscaDzialan', Array.from(new Set([...note.miejscaDzialan, ...found])), touched);
    }
  }

  if (!note.manuallyEdited.rodzajBudynku) {
    const found = Object.entries(maps.rodzajBudynku)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'rodzajBudynku', Array.from(new Set([...(note.rodzajBudynku || []), ...found])), touched);
    }
  }

  if (!note.manuallyEdited.zrodlaWody) {
    const found = Object.entries(maps.zrodlaWody)
      .filter(([, pattern]) => hasAffirmativeMatch(pattern as RegExp, clauses))
      .map(([label]) => label);
    if (found.length) {
      mergeParsed(note, 'zrodlaWody', Array.from(new Set([...note.zrodlaWody, ...found])), touched);
      if (!note.manuallyEdited.zrodlaWodyIlosc && note.zuzycieWody) {
        const nextIlosc = { ...(note.zrodlaWodyIlosc || {}) };
        for (const src of found) {
          if (!nextIlosc[src]) {
            nextIlosc[src] = note.zuzycieWody;
          }
        }
        mergeParsed(note, 'zrodlaWodyIlosc', nextIlosc, touched);
      }
    }
  }

  const parsedJop = extractPodmiotyCounts(
    linguisticText,
    clauses,
    maps.jop as Record<string, RegExp>,
  );

  if (!note.manuallyEdited.jopPojazdy && Object.keys(parsedJop.vehicles).length > 0) {
    const next = { ...(note.jopPojazdy || {}) };
    for (const [label, count] of Object.entries(parsedJop.vehicles)) {
      next[label] = count;
    }
    mergeParsed(note, 'jopPojazdy', next, touched);
  }

  if (!note.manuallyEdited.jopOsoby && Object.keys(parsedJop.persons).length > 0) {
    const next = { ...(note.jopOsoby || {}) };
    for (const [label, count] of Object.entries(parsedJop.persons)) {
      next[label] = count;
    }
    mergeParsed(note, 'jopOsoby', next, touched);
  }

  const parsedPodmioty = extractPodmiotyCounts(
    linguisticText,
    clauses,
    maps.podmioty as Record<string, RegExp>,
  );

  if (!note.manuallyEdited.pozostalePodmioty && Object.keys(parsedPodmioty.vehicles).length > 0) {
    const next = { ...note.pozostalePodmioty };
    for (const [label, count] of Object.entries(parsedPodmioty.vehicles)) {
      next[label] = count;
    }
    mergeParsed(note, 'pozostalePodmioty', next, touched);
  }

  if (!note.manuallyEdited.pozostalePodmiotyOsoby && Object.keys(parsedPodmioty.persons).length > 0) {
    const next = { ...(note.pozostalePodmiotyOsoby || {}) };
    for (const [label, count] of Object.entries(parsedPodmioty.persons)) {
      next[label] = count;
    }
    mergeParsed(note, 'pozostalePodmiotyOsoby', next, touched);
  }

  return { note, touched: Array.from(new Set(touched)) };
};

export { normalizeText };
