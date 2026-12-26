import adrMaterialsRaw from '../data/adr_materials.json';
import adrProceduresRaw from '../data/adr_procedures.json';
import {
  AdrMaterial,
  AdrProcedureGroup,
  AdrProceduresDb,
  AdrSearchResult,
  ClassifiedProcedureItem,
} from '../types/adr';

export const ADR_MATERIALS: AdrMaterial[] = adrMaterialsRaw as AdrMaterial[];
export const ADR_PROCEDURES_DB: AdrProceduresDb = adrProceduresRaw as AdrProceduresDb;

const EXACT_INLINE_LABELS = new Set<string>([
  'mały pożar',
  'duży pożar',
  'mały wyciek',
  'duży wyciek',
  'mały suchy wyciek',
  'mały, suchy wyciek',
  'mały ciekły wyciek',
  'wyciek',
  'pożar',
  'pożar cystern',
  'pożar cystern samochodowych/przyczep',
  'pożar ładunku',
  'pożar opon lub pojazdu',
  'pożar klasa 1.4s',
  'pożar pojazdu',
  'natychmiastowy środek ostrożności',
  'natychmiastowe środki ostrożności',
  'uwolnienie pyłów',
  'specjalistyczna pierwsza pomoc:',
  'specjalistyczna pierwsza pomoc',
]);

const INLINE_LABEL_PATTERNS: RegExp[] = [
  /^pożar obejmujący\b/i,
  /^pożar z udziałem\b/i,
  /^mały pożar lub pożar\b/i,
  /^duży pożar lub pożar\b/i,
  /^specjalistyczna pierwsza pomoc:?$/i,
];

const GENERAL_FIRST_AID_REF_RE = /ogólna pierwsza pomoc/i;
const WARNING_PREFIX_RE = /^(UWAGA:)\s*(.*)$/i;
const SUB_BULLET_RE = /^[-–—]\s+(.*)$/;

export function normalizeUnQuery(raw: string): string {
  return (raw || '').trim();
}

export function validateUnQuery(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeUnQuery(raw);
  if (!normalized || !/^\d{4}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Wpisz 4-cyfrowy numer UN',
    };
  }
  return { valid: true, normalized };
}

export function searchAdrByUn(
  rawQuery: string,
  materials: readonly AdrMaterial[] = ADR_MATERIALS,
  proceduresDb: AdrProceduresDb = ADR_PROCEDURES_DB,
): AdrSearchResult {
  const validation = validateUnQuery(rawQuery);
  if (!validation.valid) {
    return {
      status: 'invalid',
      query: validation.normalized,
      validationError: validation.error,
      groups: [],
      totalMaterials: 0,
    };
  }

  const query = validation.normalized;
  const seenKeys = new Set<string>();
  const groupMap = new Map<string, AdrProcedureGroup>();

  for (const item of materials) {
    if ((item.un || '').trim() !== query) continue;

    const procNumber = (item.proc || '').trim();
    const poly = Boolean(item.poly);
    const name = (item.name || '').trim();
    const dedupKey = `${query}|${procNumber}|${poly ? '1' : '0'}|${name}`;

    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    let group = groupMap.get(procNumber);
    if (!group) {
      group = {
        procNumber,
        hasPolymerizationRisk: false,
        materials: [],
        procedure: proceduresDb.procedures[procNumber] ?? null,
      };
      groupMap.set(procNumber, group);
    }

    if (poly) {
      group.hasPolymerizationRisk = true;
    }

    group.materials.push({ name, poly });
  }

  const groups = Array.from(groupMap.values()).sort(
    (a, b) => Number(a.procNumber) - Number(b.procNumber),
  );

  const totalMaterials = groups.reduce((acc, g) => acc + g.materials.length, 0);

  if (groups.length === 0) {
    return {
      status: 'not_found',
      query,
      groups: [],
      totalMaterials: 0,
    };
  }

  return {
    status: 'found',
    query,
    groups,
    totalMaterials,
  };
}

export function classifyProcedureItem(rawItem: string): ClassifiedProcedureItem {
  const cleaned = (rawItem || '').replace(/^[·•]\s*/, '').trim();
  if (!cleaned) {
    return { kind: 'bullet', text: '' };
  }

  const warningMatch = cleaned.match(WARNING_PREFIX_RE);
  if (warningMatch) {
    return {
      kind: 'warning',
      prefix: warningMatch[1].toUpperCase(),
      text: warningMatch[2].trim(),
    };
  }

  if (GENERAL_FIRST_AID_REF_RE.test(cleaned) && cleaned.length <= 70) {
    return {
      kind: 'general_first_aid_ref',
      text: cleaned,
    };
  }

  const lower = cleaned.toLowerCase();
  if (
    EXACT_INLINE_LABELS.has(lower) ||
    (!cleaned.endsWith('.') && INLINE_LABEL_PATTERNS.some((re) => re.test(cleaned)))
  ) {
    return {
      kind: 'label',
      text: cleaned,
    };
  }

  const subBulletMatch = cleaned.match(SUB_BULLET_RE);
  if (subBulletMatch) {
    return {
      kind: 'sub_bullet',
      text: subBulletMatch[1].trim(),
    };
  }

  return {
    kind: 'bullet',
    text: cleaned,
  };
}

export function formatProceduresFoundBanner(count: number, unNumber: string): string {
  if (count === 1) {
    return `Znaleziono 1 procedurę dla UN ${unNumber}`;
  }
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word =
    mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
      ? 'procedury'
      : 'procedur';
  return `Znaleziono ${count} ${word} dla UN ${unNumber} — wybierz wariant odpowiadający substancji`;
}
