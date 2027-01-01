/* global __dirname */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const srcDir = path.resolve(__dirname, '..', 'src');

function calculateDistanceMeters(a, b) {
  const earthRadius = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

function loadMapOverlays() {
  const filePath = path.join(srcDir, 'utils', 'mapOverlays.ts');
  const code = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText;

  const mockRequire = (spec) => {
    if (spec === './hydrants') {
      return {
        OverpassError: class OverpassError extends Error {},
        calculateDistanceMeters,
        formatDistance: (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`),
      };
    }
    if (spec === './networkTimeout') {
      return {
        fetchWithTimeout: () => {
          throw new Error('Unexpected network call in unit test');
        },
      };
    }
    return require(spec);
  };

  const mod = { exports: {} };
  new Function('exports', 'require', 'module', transpiled)(mod.exports, mockRequire, mod);
  return mod.exports;
}

const overlays = loadMapOverlays();

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS: ${name}`);
}

console.log('Running Map Overlays (AED & Pikietaż) tests...');

test('parseOverpassAedPoints parses both node and way-with-center elements', () => {
  const raw = {
    elements: [
      {
        type: 'node',
        id: 101,
        lat: 50.25,
        lon: 19.02,
        tags: {
          emergency: 'defibrillator',
          'defibrillator:location:pl': 'Przy wejściu do remizy OSP',
          access: 'yes',
          opening_hours: '24/7',
          indoor: 'no',
        },
      },
      {
        type: 'way',
        id: 202,
        center: { lat: 50.26, lon: 19.03 },
        tags: {
          emergency: 'defibrillator',
          name: 'Urząd Miasta',
          indoor: 'yes',
          level: '0',
        },
      },
      {
        type: 'way',
        id: 303,
        tags: { emergency: 'defibrillator' },
      },
    ],
  };

  const parsed = overlays.parseOverpassAedPoints(raw);
  assert.strictEqual(parsed.length, 2);
  assert.strictEqual(parsed[0].id, 'aed-node-101');
  assert.strictEqual(parsed[1].id, 'aed-way-202');
  assert.strictEqual(parsed[1].lat, 50.26);
  assert.strictEqual(overlays.getAedLabel(parsed[0], 0), 'Przy wejściu do remizy OSP');
  assert.strictEqual(overlays.getAedShortSummary(parsed[0]), 'Ogólnodostępny · 24/7 · Na zewnątrz');

  const details = overlays.getAedDetailLines(parsed[1]);
  assert.ok(details.some((d) => d.label === 'Obiekt' && d.value === 'Urząd Miasta'));
  assert.ok(details.some((d) => d.label === 'Umiejscowienie' && d.value === 'Wewnątrz (poziom 0)'));
});

test('getNearestAeds sorts by ascending distance from reference point', () => {
  const ref = { lat: 50.25, lng: 19.02 };
  const points = [
    { id: 'far', lat: 50.28, lng: 19.05, tags: { name: 'Daleko' } },
    { id: 'near', lat: 50.2505, lng: 19.0205, tags: { name: 'Blisko' } },
  ];
  const nearest = overlays.getNearestAeds(points, ref, 5);
  assert.strictEqual(nearest[0].id, 'near');
  assert.strictEqual(nearest[1].id, 'far');
  assert.ok(nearest[0].distanceMeters < nearest[1].distanceMeters);
});

test('parseOverpassMilestones formats Polish road refs, kilometers and badges', () => {
  const raw = {
    elements: [
      {
        type: 'node',
        id: 501,
        lat: 50.25,
        lon: 19.02,
        tags: { highway: 'milestone', ref: 'S1', distance: '14.5', direction: 'Cieszyn' },
      },
      {
        type: 'node',
        id: 502,
        lat: 50.251,
        lon: 19.021,
        tags: { highway: 'milestone', distance: '312+400' },
      },
    ],
  };

  const parsed = overlays.parseOverpassMilestones(raw);
  assert.strictEqual(parsed.length, 2);
  assert.strictEqual(overlays.getMilestoneLabel(parsed[0], 0), 'S1 · 14,5 km');
  assert.strictEqual(overlays.getMilestoneBadgeText(parsed[0]), 'S1 14,5');
  assert.strictEqual(overlays.getMilestoneLabel(parsed[1], 1), 'Słupek 312+400');
  assert.strictEqual(overlays.getMilestoneBadgeText(parsed[1]), '312+400');
  assert.ok(overlays.getMilestoneDescription(parsed[0]).includes('Kierunek: Cieszyn'));
});

test('cached overlay region helpers detect covered bbox, expire old regions, and prune subsets', () => {
  const now = 1_700_000_000_000;
  const outer = { south: 50.0, west: 19.0, north: 50.5, east: 19.5 };
  const inner = { south: 50.1, west: 19.1, north: 50.3, east: 19.3 };
  const outside = { south: 51.0, west: 20.0, north: 51.2, east: 20.2 };

  let regions = overlays.addCachedOverlayRegion([], inner, now);
  assert.strictEqual(overlays.isBboxCoveredByCachedRegions(inner, regions, now + 1000), true);
  assert.strictEqual(overlays.isBboxCoveredByCachedRegions(outer, regions, now + 1000), false);
  assert.strictEqual(overlays.isBboxCoveredByCachedRegions(outside, regions, now + 1000), false);

  // Adding a larger region prunes the smaller subset
  regions = overlays.addCachedOverlayRegion(regions, outer, now + 5000);
  assert.strictEqual(regions.length, 1);
  assert.strictEqual(overlays.isBboxCoveredByCachedRegions(inner, regions, now + 6000), true);

  // Expired regions are no longer considered covered
  const afterExpiry = now + overlays.OVERLAY_REGION_TTL_MS + 10_000;
  assert.strictEqual(overlays.isBboxCoveredByCachedRegions(inner, regions, afterExpiry), false);
});

test('findVoivodeshipEntry distinguishes similar Polish and English voivodeship names accurately', () => {
  assert.strictEqual(overlays.POLISH_VOIVODESHIPS.length, 16);
  assert.strictEqual(overlays.findVoivodeshipEntry('województwo śląskie').slug, 'slaskie');
  assert.strictEqual(overlays.findVoivodeshipEntry('województwo dolnośląskie').slug, 'dolnoslaskie');
  assert.strictEqual(overlays.findVoivodeshipEntry('województwo pomorskie').slug, 'pomorskie');
  assert.strictEqual(
    overlays.findVoivodeshipEntry('województwo zachodniopomorskie').slug,
    'zachodniopomorskie',
  );
  assert.strictEqual(
    overlays.findVoivodeshipEntry('województwo kujawsko-pomorskie').slug,
    'kujawsko-pomorskie',
  );
  assert.strictEqual(overlays.findVoivodeshipEntry('Lower Silesian Voivodeship').slug, 'dolnoslaskie');
  assert.strictEqual(overlays.findVoivodeshipEntry('Silesian Voivodeship').slug, 'slaskie');
  assert.strictEqual(overlays.findVoivodeshipEntry('Greater Poland Voivodeship').slug, 'wielkopolskie');
  assert.strictEqual(overlays.findVoivodeshipEntry('województwo łódzkie').slug, 'lodzkie');
  assert.strictEqual(overlays.findVoivodeshipEntry('unknown region'), null);
});

test('parseVoivodeshipOverlayJson validates schema and extracts items', () => {
  const validJson = JSON.stringify({
    voivodeship: 'slaskie',
    kind: 'aed',
    count: 2,
    items: [
      { id: 'aed-node-1', lat: 50.25, lng: 19.02, tags: { access: 'yes', empty: '  ' } },
      { id: 'bad', lat: 'nan', lng: 19.02 },
    ],
  });
  const parsed = overlays.parseVoivodeshipOverlayJson(validJson, 'aed');
  assert.strictEqual(parsed.length, 1);
  assert.deepStrictEqual(parsed[0].tags, { access: 'yes' });
  assert.strictEqual(overlays.parseVoivodeshipOverlayJson(validJson, 'milestones'), null);
});

test('filterOverlayPointsForViewport limits markers smoothly to viewport with padding', () => {
  const bbox = { south: 50.2, west: 19.0, north: 50.3, east: 19.1 };
  const items = [
    { id: 'inside', lat: 50.25, lng: 19.05 },
    { id: 'far-outside', lat: 52.23, lng: 21.01 },
  ];
  const visible = overlays.filterOverlayPointsForViewport(items, bbox, 100);
  assert.deepStrictEqual(
    visible.map((i) => i.id),
    ['inside'],
  );
});

console.log(`All ${passed} Map Overlays tests passed!`);
