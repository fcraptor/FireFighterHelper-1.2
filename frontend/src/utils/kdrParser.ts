import { kdrParserConfig } from '../config/kdrParserConfig';
import { KdrNote } from '../types/kdr';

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
      return full;
    },
  );
  return normalized;
};

const parseNumericToken = (raw: string): number => Number(raw.replace(/\s+/g, '').replace(',', '.'));

const PL_CHAR = 'A-Za-z0-9_ĄąĆćĘęŁłŃńÓóŚśŹźŻż';
const PL_END = `(?=$|[^${PL_CHAR}])`;

const VEHICLE_UNITS = '(?:pojazd[a-ząćęłńóśźż]*|samoch[óo]d[a-ząćęłńóśźż]*|aut(?:o|a|em|ach)?|w(?:óz|ozu|ozy|ozów|ozem)|radiow(?:óz|ozu|ozy|ozów|ozem)|karetk[a-ząćęłńóśźż]*|ambulans[a-ząćęłńóśźż]*|zesp(?:ół|ołu|oły|ołów)|zastęp[a-ząćęłńóśźż]*|patrol[a-ząćęłńóśźż]*|śmigłow(?:iec|ca|ce|ców)|helikopter[a-ząćęłńóśźż]*|lawet[a-ząćęłńóśźż]*|jednostk[a-ząćęłńóśźż]*|szt(?:uk[a-ząćęłńóśźż]*|\\.)?)';
const PERSON_UNITS = '(?:os[óo]b[a-ząćęłńóśźż]*|osob[a-ząćęłńóśźż]*|os\\.|ratownik[a-ząćęłńóśźż]*|policjant[a-ząćęłńóśźż]*|funkcjonariusz[a-ząćęłńóśźż]*|pracownik[a-ząćęłńóśźż]*|energetyk[a-ząćęłńóśźż]*|energetycy|gazownik[a-ząćęłńóśźż]*|żołnierz[a-ząćęłńóśźż]*|strażnik[a-ząćęłńóśźż]*|strażnicy|leśnik[a-ząćęłńóśźż]*|inspektor[a-ząćęłńóśźż]*|medyk[a-ząćęłńóśźż]*|lekarz[a-ząćęłńóśźż]*|ludzi[a-ząćęłńóśźż]*)';

// Jednoprzebiegowy skaner par (liczba + jednostka lub jednostka + liczba),
// który zapobiega przechwyceniu liczby z "pojazdy 1" przez kolejne słowo "osoby 3".
const COUNT_PAIR_REGEX = new RegExp(
  `(?:^|[^${PL_CHAR}])(?:` +
    `(\\d+)\\s*${VEHICLE_UNITS}${PL_END}` +
    `|${VEHICLE_UNITS}\\s*[:\\-]?\\s*(\\d+)${PL_END}` +
    `|(\\d+)\\s*${PERSON_UNITS}${PL_END}` +
    `|${PERSON_UNITS}\\s*[:\\-]?\\s*(\\d+)${PL_END}` +
  `)`,
  'gi',
);

interface ServiceHit {
  label: string;
  start: number;
  end: number;
}

const extractPodmiotyCounts = (
  text: string,
  podmiotyPatterns: Record<string, RegExp>,
): { vehicles: Record<string, string>; persons: Record<string, string> } => {
  const hits: ServiceHit[] = [];

  for (const [label, pattern] of Object.entries(podmiotyPatterns)) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    const globalRegex = new RegExp(pattern.source, flags);
    let m: RegExpExecArray | null;
    while ((m = globalRegex.exec(text)) !== null) {
      if (m[0].length === 0) {
        globalRegex.lastIndex += 1;
        continue;
      }
      hits.push({ label, start: m.index, end: m.index + m[0].length });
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

  // Merge adjacent hits belonging to the same service (e.g. "karetki ZRM" or "radiowóz policji")
  const merged: ServiceHit[] = [];
  for (const hit of deduped) {
    const prev = merged[merged.length - 1];
    if (prev && prev.label === hit.label && hit.start - prev.end <= 24) {
      const gap = text.slice(prev.end, hit.start);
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
    const nextStart = i + 1 < merged.length ? merged[i + 1].start : text.length;

    // Look back up to 24 chars (stopping at previous service, consumed counts, punctuation, or conjunctions)
    let lookbackStart = Math.max(prevBound, cur.start - 24);
    const beforeSlice = text.slice(lookbackStart, cur.start);
    const boundaryMatches = beforeSlice.match(/.*(?:[.;,\n]|\s+(?:oraz|i|plus)\s+)/i);
    if (boundaryMatches) {
      lookbackStart += boundaryMatches[0].length;
    }

    // Look ahead up to 60 chars (stopping at next service or sentence boundary)
    let lookaheadEnd = Math.min(nextStart, cur.end + 60);
    const afterSlice = text.slice(cur.end, lookaheadEnd);
    const nextSentenceMatch = afterSlice.match(/[.;\n]/);
    if (nextSentenceMatch && typeof nextSentenceMatch.index === 'number') {
      lookaheadEnd = cur.end + nextSentenceMatch.index;
    }

    const segment = text.slice(lookbackStart, lookaheadEnd);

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

const firstMatch = (pattern: RegExp, text: string): RegExpMatchArray | null => text.match(pattern);

const mergeParsed = (note: KdrNote, field: keyof KdrNote, value: unknown, touched: string[]): void => {
  if (note.manuallyEdited[field as string]) return;
  if (value === undefined || value === null || value === '') return;
  (note as any)[field] = value;
  touched.push(field as string);
};

export interface ParseResult { note: KdrNote; touched: string[] }

export const parseKdrDictation = (originalText: string, base: KdrNote): ParseResult => {
  const note: KdrNote = JSON.parse(JSON.stringify(base));
  const touched: string[] = [];
  const text = normalizeText(originalText);

  if (!note.manuallyEdited.incidentType) {
    if (kdrParserConfig.incidentTypes.AF_EXPLICIT.test(text)) {
      note.incidentType = 'AF'; touched.push('incidentType');
    } else if (kdrParserConfig.incidentTypes.MZ_EXPLICIT.test(text)) {
      note.incidentType = 'MZ'; touched.push('incidentType');
    } else if (kdrParserConfig.incidentTypes.POŻAR.test(text)) {
      note.incidentType = 'POŻAR'; touched.push('incidentType');
    } else if (kdrParserConfig.incidentTypes.MZ.test(text)) {
      note.incidentType = 'MZ'; touched.push('incidentType');
    }
  }

  const p = kdrParserConfig.textAndNumberPatterns as Record<string, RegExp>;

  const nrOnz = firstMatch(p.nrOnz, text);
  if (nrOnz) mergeParsed(note, 'nrOnz', nrOnz[1], touched);

  const straty = firstMatch(p.straty, text);
  if (straty) {
    let value = parseNumericToken(straty[1]);
    const unit = (straty[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zł') || unit === 'pln') value /= 1000;
    mergeParsed(note, 'straty', String(Math.round(value * 10) / 10), touched);
  }

  const stratyBudynki = firstMatch(p.stratyBudynki, text);
  if (stratyBudynki) {
    let value = parseNumericToken(stratyBudynki[1]);
    const unit = (stratyBudynki[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zł') || unit === 'pln') value /= 1000;
    mergeParsed(note, 'stratyBudynki', String(Math.round(value * 10) / 10), touched);
  }

  const uratowane = firstMatch(p.uratowaneMienie, text);
  if (uratowane) {
    let value = parseNumericToken(uratowane[1]);
    const unit = (uratowane[2] || '').toLowerCase();
    if (unit.includes('mln') || unit.includes('milion')) value *= 1000;
    if (unit.startsWith('zł') || unit === 'pln') value /= 1000;
    mergeParsed(note, 'uratowaneMienie', String(Math.round(value * 10) / 10), touched);
  }

  const powierzchnia = firstMatch(p.wielkoscZdarzeniaPowierzchnia, text);
  if (powierzchnia) {
    const amountRaw = powierzchnia[1] || powierzchnia[3];
    const unit = (powierzchnia[2] || powierzchnia[4] || '').toLowerCase();
    if (amountRaw) {
      const amount = amountRaw.replace(',', '.');
      const hasHa = /ha|hektar/.test(unit);
      const hasAr = /^ar(?:a|y|ów)?$/.test(unit);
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

  const kubatura = firstMatch(p.wielkoscZdarzeniaKubatura, text);
  if (kubatura) mergeParsed(note, 'wielkoscZdarzeniaKubatura', `${kubatura[1].replace(',', '.')} m³`, touched);

  const wymiary = firstMatch(p.wielkoscObiektu, text);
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
    const dlMatch = firstMatch(p.wymiarDl, text);
    const szerMatch = firstMatch(p.wymiarSzer, text);
    const wysMatch = firstMatch(p.wymiarWys, text);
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

  const kondygnacje = firstMatch(p.liczbaKondygnacji, text);
  if (kondygnacje) {
    const val = kondygnacje[1] || kondygnacje[2];
    if (val) mergeParsed(note, 'liczbaKondygnacji', val, touched);
  }

  const prady = firstMatch(p.liczbaPradow, text);
  if (prady) {
    const val = prady[1] || prady[2];
    if (val) mergeParsed(note, 'liczbaPradow', val, touched);
  }

  const woda = firstMatch(p.zuzycieWody, text);
  if (woda) {
    const amount = woda[1] || woda[3] || woda[5];
    const unit = woda[2] || woda[4] || woda[6] || '';
    if (amount) {
      let value = Number(amount.replace(',', '.'));
      if (/^l$|litr/i.test(unit)) value /= 1000;
      mergeParsed(note, 'zuzycieWody', String(Math.round(value * 100) / 100), touched);
    }
  }

  const pian = firstMatch(p.zuzyciePiany, text);
  if (pian) {
    let value = parseNumericToken(pian[1]);
    const unit = (pian[2] || '').toLowerCase();
    if (unit === 'm3' || unit === 'm³') value *= 1000;
    mergeParsed(note, 'zuzyciePiany', String(Math.round(value * 100) / 100), touched);
  }

  const neutralizator = firstMatch(p.zuzycieNeutralizatorow, text);
  if (neutralizator) {
    mergeParsed(note, 'zuzycieNeutralizatorow', `${neutralizator[1].replace(',', '.')}${neutralizator[2] ? ` ${neutralizator[2]}` : ''}`, touched);
  }

  const sorbent = firstMatch(p.zuzycieSorbentu, text);
  if (sorbent) mergeParsed(note, 'zuzycieSorbentu', `${sorbent[1].replace(',', '.')}${sorbent[2] ? ` ${sorbent[2]}` : ''}`, touched);

  const medicalFields: [string, keyof KdrNote][] = [
    ['medyczneRazem', 'medyczneRazem'], ['medyczneKpp', 'medyczneKpp'],
    ['medycznePrzekazanoZrm', 'medycznePrzekazanoZrm'], ['medyczneEwakuowano', 'medyczneEwakuowano'],
  ];
  medicalFields.forEach(([configKey, field]) => {
    const match = firstMatch(p[configKey], text);
    if (match) {
      const value = match[1] || match[2] || match[3] || match[4];
      if (value) mergeParsed(note, field, value, touched);
    }
  });

  const koordynator = firstMatch(p.koordynatorMedyczny, text);
  if (koordynator) mergeParsed(note, 'koordynatorMedyczny', koordynator[1], touched);

  if (!note.manuallyEdited.adres) {
    const adres = firstMatch(p.adres, text);
    const val = adres?.[1] || adres?.[2];
    if (val) mergeParsed(note, 'adres', val.trim(), touched);
  }

  if (!note.manuallyEdited.pogoda) {
    const pogoda = firstMatch(p.pogoda, text);
    if (pogoda) mergeParsed(note, 'pogoda', pogoda[1].trim(), touched);
  }

  if (!note.manuallyEdited.obiekt) {
    const obiekt = firstMatch(p.obiekt, text);
    if (obiekt) mergeParsed(note, 'obiekt', obiekt[1].trim(), touched);
  }

  if (!note.manuallyEdited.wlasciciel) {
    const wlasciciel = firstMatch(p.wlasciciel, text);
    if (wlasciciel) mergeParsed(note, 'wlasciciel', wlasciciel[1].trim(), touched);
  }

  if (!note.manuallyEdited.przyczynaOpis) {
    const przyczyna = firstMatch(p.przyczynaOpis, text);
    if (przyczyna) mergeParsed(note, 'przyczynaOpis', przyczyna[1].trim(), touched);
  }

  const maps = kdrParserConfig.keywordMaps;

  if (!note.manuallyEdited.wielkoscPozaru) {
    const found = Object.entries(maps.wielkoscPozaru).find(([, pattern]) => (pattern as RegExp).test(text));
    if (found) mergeParsed(note, 'wielkoscPozaru', found[0], touched);
  }

  if (!note.manuallyEdited.wielkoscMz) {
    const found = Object.entries(maps.wielkoscMz).find(([, pattern]) => (pattern as RegExp).test(text));
    if (found) mergeParsed(note, 'wielkoscMz', found[0], touched);
  }

  if (!note.manuallyEdited.rodzajObiektuPozar) {
    const found = Object.entries(maps.rodzajObiektuPozar).find(([, pattern]) => (pattern as RegExp).test(text));
    if (found) mergeParsed(note, 'rodzajObiektuPozar', found[0], touched);
  }

  if (!note.manuallyEdited.instalacjeOchronne) {
    const found = Object.entries(maps.instalacjeOchronne).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'instalacjeOchronne', Array.from(new Set([...note.instalacjeOchronne, ...found])), touched);
  }
  if (!note.manuallyEdited.podrodzajeMz) {
    const found = Object.entries(maps.podrodzajeMz).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'podrodzajeMz', Array.from(new Set([...note.podrodzajeMz, ...found])), touched);
  }

  if (!note.manuallyEdited.prowadzonoDzialania) {
    const found = Object.entries(maps.dzialania).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'prowadzonoDzialania', Array.from(new Set([...note.prowadzonoDzialania, ...found])), touched);
  }

  if (!note.manuallyEdited.uzytySprzet) {
    const found = Object.entries(maps.sprzet).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'uzytySprzet', Array.from(new Set([...note.uzytySprzet, ...found])), touched);
  }

  if (!note.manuallyEdited.miejscaDzialan) {
    const found = Object.entries(maps.miejsca).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'miejscaDzialan', Array.from(new Set([...note.miejscaDzialan, ...found])), touched);
  }

  if (!note.manuallyEdited.zrodlaWody) {
    const found = Object.entries(maps.zrodlaWody).filter(([, pattern]) => (pattern as RegExp).test(text)).map(([label]) => label);
    if (found.length) mergeParsed(note, 'zrodlaWody', Array.from(new Set([...note.zrodlaWody, ...found])), touched);
  }

  const parsedPodmioty = extractPodmiotyCounts(text, maps.podmioty as Record<string, RegExp>);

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
