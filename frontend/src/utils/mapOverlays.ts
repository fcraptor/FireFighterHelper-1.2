import {
  BBox,
  OverpassError,
  calculateDistanceMeters,
  formatDistance,
} from './hydrants';
import { fetchWithTimeout } from './networkTimeout';

export interface AedPoint {
  id: string;
  lat: number;
  lng: number;
  tags: Record<string, string>;
}

export interface AedWithDistance extends AedPoint {
  distanceMeters: number;
  label: string;
}

export interface RoadMilestone {
  id: string;
  lat: number;
  lng: number;
  tags: Record<string, string>;
}

export interface RoadMilestoneWithDistance extends RoadMilestone {
  distanceMeters: number;
  label: string;
  badgeText: string;
}

export const MIN_ZOOM_FOR_AED = 12;
export const MIN_ZOOM_FOR_MILESTONES = 12;
export const OVERLAY_REGION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 dni
export const VOIVODESHIP_CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 dni

export const MAP_OVERLAYS_RELEASE_TAG = 'map-overlays-pl';
export const MAP_OVERLAYS_RELEASE_BASE_URL =
  `https://github.com/fcraptor/FireFighterHelper-1.2/releases/download/${MAP_OVERLAYS_RELEASE_TAG}/`;

export type MapOverlayKind = 'aed' | 'milestones';

export interface VoivodeshipEntry {
  slug: string;
  isoCode: string;
  displayName: string;
  center: { lat: number; lng: number };
  aliases: string[];
}

export const POLISH_VOIVODESHIPS: readonly VoivodeshipEntry[] = [
  {
    slug: 'dolnoslaskie',
    isoCode: 'PL-02',
    displayName: 'Województwo dolnośląskie',
    center: { lat: 51.1, lng: 16.4 },
    aliases: ['dolnoslaskie', 'lower silesian', 'lower silesia', 'pl-02', 'pl-ds'],
  },
  {
    slug: 'kujawsko-pomorskie',
    isoCode: 'PL-04',
    displayName: 'Województwo kujawsko-pomorskie',
    center: { lat: 53.05, lng: 18.45 },
    aliases: ['kujawsko-pomorskie', 'kuyavian-pomeranian', 'kuyavian pomeranian', 'pl-04', 'pl-kp'],
  },
  {
    slug: 'lubelskie',
    isoCode: 'PL-06',
    displayName: 'Województwo lubelskie',
    center: { lat: 51.25, lng: 22.9 },
    aliases: ['lubelskie', 'lublin', 'pl-06', 'pl-lu'],
  },
  {
    slug: 'lubuskie',
    isoCode: 'PL-08',
    displayName: 'Województwo lubuskie',
    center: { lat: 52.2, lng: 15.3 },
    aliases: ['lubuskie', 'lubusz', 'pl-08', 'pl-lb'],
  },
  {
    slug: 'lodzkie',
    isoCode: 'PL-10',
    displayName: 'Województwo łódzkie',
    center: { lat: 51.6, lng: 19.45 },
    aliases: ['lodzkie', 'lodz', 'pl-10', 'pl-ld'],
  },
  {
    slug: 'malopolskie',
    isoCode: 'PL-12',
    displayName: 'Województwo małopolskie',
    center: { lat: 49.85, lng: 20.25 },
    aliases: ['malopolskie', 'lesser poland', 'pl-12', 'pl-ma'],
  },
  {
    slug: 'mazowieckie',
    isoCode: 'PL-14',
    displayName: 'Województwo mazowieckie',
    center: { lat: 52.25, lng: 21.0 },
    aliases: ['mazowieckie', 'masovian', 'masovia', 'pl-14', 'pl-mz'],
  },
  {
    slug: 'opolskie',
    isoCode: 'PL-16',
    displayName: 'Województwo opolskie',
    center: { lat: 50.65, lng: 17.9 },
    aliases: ['opolskie', 'opole', 'pl-16', 'pl-op'],
  },
  {
    slug: 'podkarpackie',
    isoCode: 'PL-18',
    displayName: 'Województwo podkarpackie',
    center: { lat: 49.95, lng: 22.15 },
    aliases: ['podkarpackie', 'subcarpathian', 'pl-18', 'pl-pk'],
  },
  {
    slug: 'podlaskie',
    isoCode: 'PL-20',
    displayName: 'Województwo podlaskie',
    center: { lat: 53.25, lng: 23.0 },
    aliases: ['podlaskie', 'podlaskie voivodeship', 'pl-20', 'pl-pd'],
  },
  {
    slug: 'pomorskie',
    isoCode: 'PL-22',
    displayName: 'Województwo pomorskie',
    center: { lat: 54.15, lng: 18.1 },
    aliases: ['pomorskie', 'pomeranian', 'pl-22', 'pl-pm'],
  },
  {
    slug: 'slaskie',
    isoCode: 'PL-24',
    displayName: 'Województwo śląskie',
    center: { lat: 50.3, lng: 19.0 },
    aliases: ['slaskie', 'silesian', 'silesia', 'pl-24', 'pl-sl'],
  },
  {
    slug: 'swietokrzyskie',
    isoCode: 'PL-26',
    displayName: 'Województwo świętokrzyskie',
    center: { lat: 50.75, lng: 20.65 },
    aliases: ['swietokrzyskie', 'holy cross', 'pl-26', 'pl-sk'],
  },
  {
    slug: 'warminsko-mazurskie',
    isoCode: 'PL-28',
    displayName: 'Województwo warmińsko-mazurskie',
    center: { lat: 53.85, lng: 20.85 },
    aliases: ['warminsko-mazurskie', 'warmian-masurian', 'warmian masurian', 'pl-28', 'pl-wn'],
  },
  {
    slug: 'wielkopolskie',
    isoCode: 'PL-30',
    displayName: 'Województwo wielkopolskie',
    center: { lat: 52.35, lng: 17.25 },
    aliases: ['wielkopolskie', 'greater poland', 'pl-30', 'pl-wp'],
  },
  {
    slug: 'zachodniopomorskie',
    isoCode: 'PL-32',
    displayName: 'Województwo zachodniopomorskie',
    center: { lat: 53.6, lng: 15.55 },
    aliases: ['zachodniopomorskie', 'west pomeranian', 'pl-32', 'pl-zp'],
  },
];

const stripPolishDiacritics = (value: string): string =>
  value
    .toLowerCase()
    .replace(/ą/g, 'a')
    .replace(/ć/g, 'c')
    .replace(/ę/g, 'e')
    .replace(/ł/g, 'l')
    .replace(/ń/g, 'n')
    .replace(/ó/g, 'o')
    .replace(/ś/g, 's')
    .replace(/ź/g, 'z')
    .replace(/ż/g, 'z')
    .replace(/\s+/g, ' ')
    .trim();

export const findVoivodeshipEntry = (rawName: string): VoivodeshipEntry | null => {
  if (!rawName || typeof rawName !== 'string') return null;
  const cleaned = stripPolishDiacritics(rawName)
    .replace(/\bwojewodztwo\b/g, '')
    .replace(/\bvoivodeship\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  // Najpierw dokładne dopasowanie (żeby "pomorskie" nie trafiło w "zachodniopomorskie", a "slaskie" w "dolnoslaskie")
  for (const entry of POLISH_VOIVODESHIPS) {
    if (entry.slug === cleaned || entry.aliases.includes(cleaned)) {
      return entry;
    }
  }

  // Następnie dopasowanie częściowe od najdłuższych nazw
  const byLongest = [...POLISH_VOIVODESHIPS].sort((a, b) => b.slug.length - a.slug.length);
  for (const entry of byLongest) {
    if (cleaned.includes(entry.slug) || entry.aliases.some((alias) => cleaned.includes(alias))) {
      return entry;
    }
  }
  return null;
};

/**
 * Awaryjne rozpoznanie województwa w Polsce po współrzędnych GPS,
 * gdyby zarówno geokoder systemowy, jak i Nominatim były chwilowo niedostępne.
 */
export const guessVoivodeshipByCoords = (lat: number, lng: number): VoivodeshipEntry | null => {
  if (lat < 48.9 || lat > 55.0 || lng < 14.0 || lng > 24.3) {
    return null;
  }
  let best = POLISH_VOIVODESHIPS[0];
  let bestDist = calculateDistanceMeters({ lat, lng }, best.center);
  for (let i = 1; i < POLISH_VOIVODESHIPS.length; i += 1) {
    const cand = POLISH_VOIVODESHIPS[i];
    const dist = calculateDistanceMeters({ lat, lng }, cand.center);
    if (dist < bestDist) {
      bestDist = dist;
      best = cand;
    }
  }
  return best;
};

export const getVoivodeshipOverlayFileName = (kind: MapOverlayKind, slug: string): string =>
  `${kind}_${slug}.json`;

export const getVoivodeshipOverlayUrl = (kind: MapOverlayKind, slug: string): string =>
  `${MAP_OVERLAYS_RELEASE_BASE_URL}${getVoivodeshipOverlayFileName(kind, slug)}`;

export const parseVoivodeshipOverlayJson = <T extends AedPoint | RoadMilestone>(
  rawText: string,
  expectedKind: MapOverlayKind,
): T[] | null => {
  if (!rawText || typeof rawText !== 'string') return null;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.kind && parsed.kind !== expectedKind) return null;
    if (!Array.isArray(parsed.items)) return null;

    const valid: T[] = [];
    for (const item of parsed.items) {
      if (!item || typeof item !== 'object') continue;
      const lat = Number(item.lat);
      const lng = Number(item.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const id =
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id.trim()
          : `${expectedKind}-${lat.toFixed(5)}-${lng.toFixed(5)}`;
      const tags: Record<string, string> = {};
      if (item.tags && typeof item.tags === 'object') {
        for (const [k, v] of Object.entries(item.tags)) {
          if (typeof v === 'string' && v.trim().length > 0) {
            tags[k] = v.trim();
          }
        }
      }
      valid.push({ id, lat, lng, tags } as T);
    }
    return valid;
  } catch {
    return null;
  }
};

/**
 * Zwraca punkty widoczne w kadrze mapy (z zapasem 30%) z limitem liczby markerów DOM,
 * aby Leaflet działał płynnie nawet po załadowaniu całego województwa (np. 3000 słupków).
 */
export const filterOverlayPointsForViewport = <T extends { lat: number; lng: number }>(
  items: readonly T[],
  bbox: BBox | null,
  maxMarkers: number = 250,
): T[] => {
  if (items.length === 0) return [];
  if (!bbox) return items.slice(0, maxMarkers);

  const latPad = Math.max(0.004, (bbox.north - bbox.south) * 0.3);
  const lngPad = Math.max(0.006, (bbox.east - bbox.west) * 0.3);
  const south = bbox.south - latPad;
  const north = bbox.north + latPad;
  const west = bbox.west - lngPad;
  const east = bbox.east + lngPad;

  const inView = items.filter(
    (item) =>
      item.lat >= south && item.lat <= north && item.lng >= west && item.lng <= east,
  );
  if (inView.length <= maxMarkers) return inView;

  const center = {
    lat: (bbox.south + bbox.north) / 2,
    lng: (bbox.west + bbox.east) / 2,
  };
  return [...inView]
    .sort((a, b) => calculateDistanceMeters(center, a) - calculateDistanceMeters(center, b))
    .slice(0, maxMarkers);
};

export interface CachedOverlayRegion {
  bbox: BBox;
  fetchedAt: number;
}

export const isBboxCoveredByCachedRegions = (
  target: BBox,
  regions: readonly CachedOverlayRegion[],
  now: number = Date.now(),
  ttlMs: number = OVERLAY_REGION_TTL_MS,
): boolean =>
  regions.some(
    (region) =>
      now - region.fetchedAt <= ttlMs &&
      region.bbox.south <= target.south &&
      region.bbox.west <= target.west &&
      region.bbox.north >= target.north &&
      region.bbox.east >= target.east,
  );

export const addCachedOverlayRegion = (
  regions: readonly CachedOverlayRegion[],
  bbox: BBox,
  now: number = Date.now(),
  ttlMs: number = OVERLAY_REGION_TTL_MS,
  maxRegions: number = 60,
): CachedOverlayRegion[] => {
  const fresh = regions.filter((r) => now - r.fetchedAt <= ttlMs);
  const pruned = fresh.filter(
    (r) =>
      !(
        bbox.south <= r.bbox.south &&
        bbox.west <= r.bbox.west &&
        bbox.north >= r.bbox.north &&
        bbox.east >= r.bbox.east
      ),
  );
  return [{ bbox, fetchedAt: now }, ...pruned].slice(0, maxRegions);
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
];

const buildAedOverpassQuery = (bbox: BBox): string =>
  `[out:json][timeout:25];
(
  node["emergency"="defibrillator"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["emergency"="defibrillator"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
);
out center body;`;

const buildMilestonesOverpassQuery = (bbox: BBox): string =>
  `[out:json][timeout:25];
(
  node["highway"="milestone"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
);
out body;`;

const extractElementCoords = (el: any): { lat: number; lng: number } | null => {
  if (!el || typeof el !== 'object') return null;
  if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
    return { lat: el.lat, lng: el.lon };
  }
  if (
    (el.type === 'way' || el.type === 'relation') &&
    el.center &&
    typeof el.center.lat === 'number' &&
    typeof el.center.lon === 'number'
  ) {
    return { lat: el.center.lat, lng: el.center.lon };
  }
  return null;
};

export const parseOverpassAedPoints = (data: any): AedPoint[] => {
  if (!data || !Array.isArray(data.elements)) return [];
  const result: AedPoint[] = [];
  for (const el of data.elements) {
    const coords = extractElementCoords(el);
    if (!coords) continue;
    result.push({
      id: `aed-${el.type}-${el.id}`,
      lat: coords.lat,
      lng: coords.lng,
      tags: el.tags && typeof el.tags === 'object' ? el.tags : {},
    });
  }
  return result;
};

export const parseOverpassMilestones = (data: any): RoadMilestone[] => {
  if (!data || !Array.isArray(data.elements)) return [];
  const result: RoadMilestone[] = [];
  for (const el of data.elements) {
    const coords = extractElementCoords(el);
    if (!coords) continue;
    result.push({
      id: `ms-${el.type}-${el.id}`,
      lat: coords.lat,
      lng: coords.lng,
      tags: el.tags && typeof el.tags === 'object' ? el.tags : {},
    });
  }
  return result;
};

const queryOverpassJson = async (query: string): Promise<any> => {
  let lastError: OverpassError | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      let response: Response;
      try {
        response = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json, text/plain, */*',
            },
            body: `data=${encodeURIComponent(query)}`,
          },
          12000,
        );
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          throw new OverpassError('Request timeout', 'timeout', endpoint);
        }
        throw new OverpassError('Network error', 'network', endpoint);
      }

      if (!response.ok) {
        throw new OverpassError(`HTTP ${response.status}`, 'http', endpoint);
      }

      const text = (await response.text()).trim();
      if (!text.startsWith('{')) {
        if (/too busy|timeout|gateway|rate.?limit/i.test(text)) {
          throw new OverpassError('Server too busy', 'timeout', endpoint);
        }
        throw new OverpassError('Unexpected response format', 'parse', endpoint);
      }

      try {
        return JSON.parse(text);
      } catch {
        throw new OverpassError('JSON parse failed', 'parse', endpoint);
      }
    } catch (e) {
      lastError = e instanceof OverpassError ? e : new OverpassError(String(e));
    }
  }

  throw lastError || new OverpassError('Unknown error');
};

export const fetchAedForBounds = async (bbox: BBox): Promise<AedPoint[]> => {
  const payload = await queryOverpassJson(buildAedOverpassQuery(bbox));
  return parseOverpassAedPoints(payload);
};

export const fetchMilestonesForBounds = async (bbox: BBox): Promise<RoadMilestone[]> => {
  const payload = await queryOverpassJson(buildMilestonesOverpassQuery(bbox));
  return parseOverpassMilestones(payload);
};

// ============================================================================
// AED LABELS & DESCRIPTIONS
// ============================================================================

const ACCESS_LABELS_PL: Record<string, string> = {
  yes: 'Ogólnodostępny',
  public: 'Ogólnodostępny',
  permissive: 'Dostępny (za zgodą)',
  customers: 'Dla klientów / petentów',
  private: 'Prywatny / ograniczony',
  no: 'Niedostępny publicznie',
};

const pickFirstTag = (tags: Record<string, string>, keys: string[]): string => {
  for (const key of keys) {
    const val = tags[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
};

export const getAedLabel = (aed: AedPoint, index: number): string => {
  const tags = aed.tags || {};
  const primary = pickFirstTag(tags, [
    'defibrillator:location:pl',
    'defibrillator:location',
    'name:pl',
    'name',
    'description:pl',
    'description',
    'operator',
  ]);
  return primary || `AED ${index + 1}`;
};

export const getAedShortSummary = (aed: AedPoint): string => {
  const tags = aed.tags || {};
  const parts: string[] = [];

  const access = tags.access?.trim().toLowerCase();
  if (access) {
    parts.push(ACCESS_LABELS_PL[access] || `Dostęp: ${tags.access.trim()}`);
  }

  const openingHours = tags.opening_hours?.trim();
  if (openingHours) {
    parts.push(openingHours === '24/7' ? '24/7' : openingHours);
  }

  const indoor = tags.indoor?.trim().toLowerCase();
  if (indoor === 'no') parts.push('Na zewnątrz');
  else if (indoor === 'yes') parts.push('Wewnątrz');

  const location = pickFirstTag(tags, ['defibrillator:location:pl', 'defibrillator:location']);
  const name = pickFirstTag(tags, ['name:pl', 'name']);
  if (location && name && location.toLowerCase() !== name.toLowerCase()) {
    parts.push(name);
  }

  return parts.join(' · ');
};

export const getAedDetailLines = (aed: AedPoint): { label: string; value: string }[] => {
  const tags = aed.tags || {};
  const lines: { label: string; value: string }[] = [];

  const location = pickFirstTag(tags, ['defibrillator:location:pl', 'defibrillator:location']);
  if (location) {
    lines.push({ label: 'Lokalizacja', value: location });
  }

  const name = pickFirstTag(tags, ['name:pl', 'name']);
  if (name && name.toLowerCase() !== location.toLowerCase()) {
    lines.push({ label: 'Obiekt', value: name });
  }

  const description = pickFirstTag(tags, ['description:pl', 'description']);
  if (
    description &&
    description.toLowerCase() !== location.toLowerCase() &&
    description.toLowerCase() !== name.toLowerCase()
  ) {
    lines.push({ label: 'Opis', value: description });
  }

  const access = tags.access?.trim().toLowerCase();
  if (access) {
    lines.push({
      label: 'Dostępność',
      value: ACCESS_LABELS_PL[access] || tags.access.trim(),
    });
  }

  const indoor = tags.indoor?.trim().toLowerCase();
  if (indoor === 'no') {
    lines.push({ label: 'Umiejscowienie', value: 'Na zewnątrz budynku' });
  } else if (indoor === 'yes') {
    const level = tags.level?.trim();
    lines.push({
      label: 'Umiejscowienie',
      value: level ? `Wewnątrz (poziom ${level})` : 'Wewnątrz budynku',
    });
  } else if (tags.level?.trim()) {
    lines.push({ label: 'Poziom', value: tags.level.trim() });
  }

  const openingHours = tags.opening_hours?.trim();
  if (openingHours) {
    lines.push({
      label: 'Godziny',
      value: openingHours === '24/7' ? 'Całodobowo (24/7)' : openingHours,
    });
  }

  const operator = tags.operator?.trim();
  if (operator) {
    lines.push({ label: 'Operator', value: operator });
  }

  const phone = pickFirstTag(tags, ['phone', 'contact:phone', 'emergency:phone']);
  if (phone) {
    lines.push({ label: 'Telefon', value: phone });
  }

  const note = pickFirstTag(tags, ['note:pl', 'note']);
  if (note) {
    lines.push({ label: 'Uwagi', value: note });
  }

  return lines;
};

export const getNearestAeds = (
  aeds: AedPoint[],
  reference: { lat: number; lng: number },
  count: number = 5,
): AedWithDistance[] => {
  if (!aeds.length) return [];
  return aeds
    .map((aed, index) => ({
      ...aed,
      distanceMeters: calculateDistanceMeters(reference, aed),
      label: getAedLabel(aed, index),
    }))
    .sort((left, right) => left.distanceMeters - right.distanceMeters)
    .slice(0, count);
};

// ============================================================================
// ROAD MILESTONES (PIKIETAŻ DRÓG — OSM highway=milestone)
// ============================================================================

export const getMilestoneRoadRef = (milestone: RoadMilestone): string => {
  const tags = milestone.tags || {};
  return pickFirstTag(tags, ['ref', 'road_ref', 'highway:ref', 'addr:street', 'name']);
};

export const getMilestoneDistanceText = (milestone: RoadMilestone): string => {
  const tags = milestone.tags || {};
  const raw = pickFirstTag(tags, ['distance', 'pk', 'kp', 'milestone']);
  if (!raw) return '';

  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (/[a-zA-Z]/.test(normalized) || normalized.includes('+')) {
    return normalized;
  }
  return `${normalized.replace('.', ',')} km`;
};

export const getMilestoneBadgeText = (milestone: RoadMilestone): string => {
  const tags = milestone.tags || {};
  const rawDist = pickFirstTag(tags, ['distance', 'pk', 'kp', 'milestone']);
  const roadRef = getMilestoneRoadRef(milestone);

  if (rawDist) {
    const compact = rawDist.replace(/\s*km$/i, '').trim().replace('.', ',');
    return roadRef && roadRef.length <= 6 ? `${roadRef} ${compact}` : compact;
  }
  if (roadRef) return roadRef.slice(0, 8);
  return 'km';
};

export const getMilestoneLabel = (milestone: RoadMilestone, index: number): string => {
  const roadRef = getMilestoneRoadRef(milestone);
  const distText = getMilestoneDistanceText(milestone);

  if (roadRef && distText) return `${roadRef} · ${distText}`;
  if (distText) return `Słupek ${distText}`;
  if (roadRef) return `Słupek ${roadRef}`;
  return `Słupek pikietażowy ${index + 1}`;
};

export const getMilestoneDescription = (milestone: RoadMilestone): string => {
  const tags = milestone.tags || {};
  const parts: string[] = [];

  const roadRef = getMilestoneRoadRef(milestone);
  const distText = getMilestoneDistanceText(milestone);
  if (roadRef) parts.push(`Droga: ${roadRef}`);
  if (distText) parts.push(`Pikietaż: ${distText}`);
  if (tags.direction?.trim()) parts.push(`Kierunek: ${tags.direction.trim()}`);
  if (tags.note?.trim()) parts.push(tags.note.trim());

  return parts.join(' · ');
};

export const getNearestMilestones = (
  milestones: RoadMilestone[],
  reference: { lat: number; lng: number },
  count: number = 5,
): RoadMilestoneWithDistance[] => {
  if (!milestones.length) return [];
  return milestones
    .map((milestone, index) => ({
      ...milestone,
      distanceMeters: calculateDistanceMeters(reference, milestone),
      label: getMilestoneLabel(milestone, index),
      badgeText: getMilestoneBadgeText(milestone),
    }))
    .sort((left, right) => left.distanceMeters - right.distanceMeters)
    .slice(0, count);
};

export { formatDistance };
