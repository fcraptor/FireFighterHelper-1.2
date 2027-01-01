#!/usr/bin/env python3
"""
Builds county-partitioned (380 Polish powiaty) GeoJSON files for fire hydrants
directly from Geofabrik daily Poland voivodeship OSM extracts (.osm.pbf).

Uses osmium-tool (C++) pre-filtering + pyosmium + shapely STRtree so all 16
voivodeships and 380 counties build in ~2-4 minutes without Overpass limits.
Outputs files matching frontend/assets/powiat_index.json `fileNameGeoJSON` 1:1.
"""

import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import tempfile
import urllib.request
from typing import Dict, Iterable, List, Optional, Tuple

GEOFABRIK_BASE_URL = "https://download.geofabrik.de/europe/poland"
REQUEST_TIMEOUT_SECONDS = 120

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DEFAULT_POWIAT_INDEX_PATH = os.path.join(REPO_ROOT, "frontend", "assets", "powiat_index.json")

# Maps 2-digit TERYT voivodeship prefix -> Geofabrik Poland sub-region slug
TERYT_PREFIX_TO_VOIVODESHIP: Dict[str, Tuple[str, str]] = {
    "02": ("dolnoslaskie", "Województwo dolnośląskie"),
    "04": ("kujawsko-pomorskie", "Województwo kujawsko-pomorskie"),
    "06": ("lubelskie", "Województwo lubelskie"),
    "08": ("lubuskie", "Województwo lubuskie"),
    "10": ("lodzkie", "Województwo łódzkie"),
    "12": ("malopolskie", "Województwo małopolskie"),
    "14": ("mazowieckie", "Województwo mazowieckie"),
    "16": ("opolskie", "Województwo opolskie"),
    "18": ("podkarpackie", "Województwo podkarpackie"),
    "20": ("podlaskie", "Województwo podlaskie"),
    "22": ("pomorskie", "Województwo pomorskie"),
    "24": ("slaskie", "Województwo śląskie"),
    "26": ("swietokrzyskie", "Województwo świętokrzyskie"),
    "28": ("warminsko-mazurskie", "Województwo warmińsko-mazurskie"),
    "30": ("wielkopolskie", "Województwo wielkopolskie"),
    "32": ("zachodniopomorskie", "Województwo zachodniopomorskie"),
}

HYDRANT_TAG_KEYS = (
    "ref",
    "name",
    "fire_hydrant:ref",
    "ref:hydrant",
    "fire_hydrant:type",
    "fire_hydrant:position",
    "fire_hydrant:diameter",
    "diameter",
    "fire_hydrant:pressure",
    "pressure",
    "fire_hydrant:coupling_type",
    "fire_hydrant:water_source",
    "emergency",
)


def strip_polish_diacritics(value: str) -> str:
    replacements = {
        "ą": "a",
        "ć": "c",
        "ę": "e",
        "ł": "l",
        "ń": "n",
        "ó": "o",
        "ś": "s",
        "ź": "z",
        "ż": "z",
    }
    text = str(value or "").lower()
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return re.sub(r"\s+", " ", text).strip()


def normalize_teryt4(raw_terc: Optional[str]) -> Optional[str]:
    if not raw_terc:
        return None
    digits = re.sub(r"\D", "", str(raw_terc))
    if len(digits) >= 4:
        return digits[:4]
    return None


def prune_hydrant_tags(raw_tags: Dict[str, str]) -> Dict[str, str]:
    pruned: Dict[str, str] = {}
    for key in HYDRANT_TAG_KEYS:
        val = raw_tags.get(key)
        if isinstance(val, str):
            cleaned = val.strip()
            if cleaned:
                pruned[key] = cleaned
    return pruned


def load_powiat_index(index_path: str = DEFAULT_POWIAT_INDEX_PATH) -> List[dict]:
    with open(index_path, "r", encoding="utf-8") as handle:
        data = json.load(handle)
    items = data.get("items", [])
    return [item for item in items if isinstance(item, dict) and item.get("teryt")]


def group_powiats_by_voivodeship(powiats: Iterable[dict]) -> Dict[str, List[dict]]:
    grouped: Dict[str, List[dict]] = {}
    for item in powiats:
        teryt = str(item.get("teryt", "")).strip()
        if len(teryt) < 2:
            continue
        prefix = teryt[:2]
        if prefix not in TERYT_PREFIX_TO_VOIVODESHIP:
            continue
        grouped.setdefault(prefix, []).append(item)
    return grouped


def match_boundary_to_powiat(
    raw_terc: Optional[str],
    raw_name: Optional[str],
    voivodeship_powiats: List[dict],
) -> Optional[str]:
    """
    Matches an OSM admin_level=6 boundary to a 4-digit TERYT code from powiat_index.json.
    Prefers exact TERYT match, then falls back to normalized name/alias match.
    """
    teryt_by_code = {str(p["teryt"]): p for p in voivodeship_powiats}

    teryt4 = normalize_teryt4(raw_terc)
    if teryt4 and teryt4 in teryt_by_code:
        return teryt4

    if not raw_name:
        return None

    norm_full = strip_polish_diacritics(raw_name)
    norm_short = re.sub(r"^(powiat|miasto na prawach powiatu|miasto)\s+", "", norm_full).strip()

    for powiat in voivodeship_powiats:
        p_norm = strip_polish_diacritics(powiat.get("normalizedName", ""))
        p_name = strip_polish_diacritics(powiat.get("powiatName", ""))
        aliases = [strip_polish_diacritics(a) for a in (powiat.get("aliases") or [])]

        if norm_full == p_norm or norm_short == p_name or norm_full in aliases or norm_short in aliases:
            return str(powiat["teryt"])

    return None


def build_hydrant_feature(osm_id: int, lat: float, lng: float, tags: Dict[str, str]) -> dict:
    return {
        "type": "Feature",
        "id": f"osm-{osm_id}",
        "geometry": {
            "type": "Point",
            "coordinates": [round(lng, 6), round(lat, 6)],
        },
        "properties": prune_hydrant_tags(tags),
    }


def build_powiat_geojson(powiat: dict, features: List[dict], generated_at: str) -> dict:
    return {
        "type": "FeatureCollection",
        "teryt": str(powiat["teryt"]),
        "displayName": powiat.get("displayName", ""),
        "generatedAt": generated_at,
        "count": len(features),
        "features": features,
    }


def get_geofabrik_pbf_url(slug: str) -> str:
    return f"{GEOFABRIK_BASE_URL}/{slug}-latest.osm.pbf"


def download_file(url: str, dest_path: str) -> None:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "FireFighterHelper-HydrantBuilder/1.0 (+https://github.com/fcraptor/FireFighterHelper-1.2)"
        },
    )
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
        if resp.status != 200:
            raise RuntimeError(f"HTTP {resp.status} for {url}")
        with open(dest_path, "wb") as out:
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                out.write(chunk)


def prefilter_pbf_with_osmium(
    input_pbf: str,
    output_pbf: str,
    filter_expressions: List[str],
) -> str:
    osmium_bin = shutil.which("osmium")
    if not osmium_bin:
        return input_pbf

    subprocess.run(
        [osmium_bin, "tags-filter", "--overwrite", "-o", output_pbf, input_pbf, *filter_expressions],
        check=True,
    )
    return output_pbf


def extract_county_polygons(
    boundaries_pbf: str,
    voivodeship_powiats: List[dict],
) -> Tuple[List[object], List[str]]:
    import osmium
    from shapely import wkb as shapely_wkb

    wkbfab = osmium.geom.WKBFactory()
    polygons: List[object] = []
    teryts: List[str] = []

    class BoundaryHandler(osmium.SimpleHandler):
        def area(self, a) -> None:
            tags = a.tags
            if not tags:
                return
            if tags.get("boundary") != "administrative" or tags.get("admin_level") != "6":
                return

            teryt = match_boundary_to_powiat(
                tags.get("teryt:terc") or tags.get("ref:teryt"),
                tags.get("name"),
                voivodeship_powiats,
            )
            if not teryt:
                return

            try:
                wkb_bytes = wkbfab.create_multipolygon(a)
                geom = shapely_wkb.loads(wkb_bytes, hex=True)
                if not geom.is_valid:
                    geom = geom.buffer(0)
                if not geom.is_empty:
                    polygons.append(geom)
                    teryts.append(teryt)
            except Exception:
                return

    handler = BoundaryHandler()
    handler.apply_file(boundaries_pbf, locations=True, idx="flex_mem")
    return polygons, teryts


def extract_hydrants_by_powiat(
    hydrants_pbf: str,
    polygons: List[object],
    teryts: List[str],
) -> Dict[str, List[dict]]:
    import osmium
    from shapely.geometry import Point
    from shapely.strtree import STRtree

    hydrants_by_teryt: Dict[str, List[dict]] = {}
    if not polygons:
        return hydrants_by_teryt

    tree = STRtree(polygons)

    class HydrantHandler(osmium.SimpleHandler):
        def node(self, n) -> None:
            if not n.location.valid():
                return
            tags = n.tags
            if not tags:
                return
            if tags.get("emergency") != "fire_hydrant" and tags.get("amenity") != "fire_hydrant":
                return

            lat = n.location.lat
            lng = n.location.lon
            matches = tree.query(Point(lng, lat), predicate="covers")
            if len(matches) == 0:
                return

            raw = {k: tags[k] for k in HYDRANT_TAG_KEYS if k in tags}
            feature = build_hydrant_feature(n.id, lat, lng, raw)

            # Assign to matched county (or counties if right on a shared border)
            seen_teryts = set()
            for poly_idx in matches:
                teryt = teryts[int(poly_idx)]
                if teryt in seen_teryts:
                    continue
                seen_teryts.add(teryt)
                hydrants_by_teryt.setdefault(teryt, []).append(feature)

    handler = HydrantHandler()
    handler.apply_file(hydrants_pbf, locations=False)
    return hydrants_by_teryt


def write_compact_json(path: str, payload: dict) -> None:
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))


def process_hydrants_by_powiat(
    output_dir: str,
    powiat_index_path: str = DEFAULT_POWIAT_INDEX_PATH,
    selected_voivodeships: Optional[List[str]] = None,
) -> dict:
    os.makedirs(output_dir, exist_ok=True)
    generated_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    all_powiats = load_powiat_index(powiat_index_path)
    grouped = group_powiats_by_voivodeship(all_powiats)

    manifest_items: List[dict] = []
    total_hydrants = 0
    missing_boundaries: List[str] = []

    with tempfile.TemporaryDirectory(prefix="ffh_hydrants_") as tmp_dir:
        for prefix, (slug, voiv_name) in sorted(TERYT_PREFIX_TO_VOIVODESHIP.items()):
            if selected_voivodeships and slug not in selected_voivodeships:
                continue

            voiv_powiats = grouped.get(prefix, [])
            if not voiv_powiats:
                continue

            url = get_geofabrik_pbf_url(slug)
            raw_pbf = os.path.join(tmp_dir, f"{slug}.osm.pbf")
            boundaries_pbf = os.path.join(tmp_dir, f"{slug}_boundaries.osm.pbf")
            hydrants_pbf = os.path.join(tmp_dir, f"{slug}_hydrants.osm.pbf")

            print(f"[INFO] Downloading {slug} ({len(voiv_powiats)} powiatów)...", flush=True)
            download_file(url, raw_pbf)

            print(f"[INFO] Pre-filtering boundaries & hydrants for {slug}...", flush=True)
            b_target = prefilter_pbf_with_osmium(raw_pbf, boundaries_pbf, ["r/admin_level=6"])
            h_target = prefilter_pbf_with_osmium(
                raw_pbf,
                hydrants_pbf,
                ["n/emergency=fire_hydrant", "n/amenity=fire_hydrant"],
            )

            if b_target != raw_pbf and h_target != raw_pbf:
                try:
                    os.remove(raw_pbf)
                except OSError:
                    pass

            polygons, teryts = extract_county_polygons(b_target, voiv_powiats)
            matched_teryts = set(teryts)
            for p in voiv_powiats:
                if str(p["teryt"]) not in matched_teryts:
                    missing_boundaries.append(f"{p['teryt']}:{p.get('displayName', '')}")

            hydrants_by_teryt = extract_hydrants_by_powiat(h_target, polygons, teryts)

            voiv_total = 0
            for powiat in voiv_powiats:
                teryt = str(powiat["teryt"])
                file_name = str(powiat["fileNameGeoJSON"])
                features = hydrants_by_teryt.get(teryt, [])
                voiv_total += len(features)

                write_compact_json(
                    os.path.join(output_dir, file_name),
                    build_powiat_geojson(powiat, features, generated_at),
                )
                manifest_items.append(
                    {
                        "teryt": teryt,
                        "displayName": powiat.get("displayName", ""),
                        "fileNameGeoJSON": file_name,
                        "hydrantsCount": len(features),
                    }
                )

            total_hydrants += voiv_total
            print(
                f"[OK] {slug} ({voiv_name}): matched_counties={len(matched_teryts)}/{len(voiv_powiats)}, "
                f"hydrants={voiv_total}",
                flush=True,
            )

            for temp_file in (raw_pbf, boundaries_pbf, hydrants_pbf):
                try:
                    if os.path.exists(temp_file):
                        os.remove(temp_file)
                except OSError:
                    pass

    manifest = {
        "generatedAt": generated_at,
        "countiesCount": len(manifest_items),
        "totalHydrants": total_hydrants,
        "missingBoundaries": missing_boundaries,
        "items": manifest_items,
    }
    with open(os.path.join(output_dir, "manifest.json"), "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    print(
        f"[DONE] Built {len(manifest_items)} county GeoJSON files, total hydrants={total_hydrants}, "
        f"missing_boundaries={len(missing_boundaries)}",
        flush=True,
    )
    if missing_boundaries:
        print(f"[WARN] Missing boundaries: {missing_boundaries[:15]}", flush=True)
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build 380 Polish county GeoJSON hydrant files from Geofabrik OSM."
    )
    parser.add_argument(
        "--output-dir",
        default="build_hydrants",
        help="Directory where county .geojson files and manifest.json will be written.",
    )
    parser.add_argument(
        "--powiat-index",
        default=DEFAULT_POWIAT_INDEX_PATH,
        help="Path to powiat_index.json.",
    )
    parser.add_argument(
        "--voivodeships",
        nargs="*",
        default=None,
        help="Optional subset of voivodeship slugs to build (e.g. slaskie mazowieckie).",
    )
    args = parser.parse_args()
    process_hydrants_by_powiat(args.output_dir, args.powiat_index, args.voivodeships)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
