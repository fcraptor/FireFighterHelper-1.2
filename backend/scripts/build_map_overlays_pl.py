#!/usr/bin/env python3
"""
Builds lightweight voivodeship-partitioned JSON datasets for:
  - AED defibrillators (emergency=defibrillator: nodes + ways with centroid)
  - Road milestones / pikietaż dróg (highway=milestone: nodes)

Data source: Geofabrik daily Poland voivodeship extracts (.osm.pbf), free & unlimited.
Outputs 32 voivodeship files (16 AED + 16 milestones) + manifest.json for GitHub Release.
"""

import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from typing import Dict, Iterable, List, Optional, Tuple

GEOFABRIK_BASE_URL = "https://download.geofabrik.de/europe/poland"
REQUEST_TIMEOUT_SECONDS = 120

VOIVODESHIPS: Tuple[Tuple[str, str], ...] = (
    ("dolnoslaskie", "Województwo dolnośląskie"),
    ("kujawsko-pomorskie", "Województwo kujawsko-pomorskie"),
    ("lubelskie", "Województwo lubelskie"),
    ("lubuskie", "Województwo lubuskie"),
    ("lodzkie", "Województwo łódzkie"),
    ("malopolskie", "Województwo małopolskie"),
    ("mazowieckie", "Województwo mazowieckie"),
    ("opolskie", "Województwo opolskie"),
    ("podkarpackie", "Województwo podkarpackie"),
    ("podlaskie", "Województwo podlaskie"),
    ("pomorskie", "Województwo pomorskie"),
    ("slaskie", "Województwo śląskie"),
    ("swietokrzyskie", "Województwo świętokrzyskie"),
    ("warminsko-mazurskie", "Województwo warmińsko-mazurskie"),
    ("wielkopolskie", "Województwo wielkopolskie"),
    ("zachodniopomorskie", "Województwo zachodniopomorskie"),
)

AED_TAG_KEYS = (
    "defibrillator:location:pl",
    "defibrillator:location",
    "name:pl",
    "name",
    "description:pl",
    "description",
    "access",
    "indoor",
    "level",
    "opening_hours",
    "operator",
    "phone",
    "contact:phone",
    "emergency:phone",
    "note:pl",
    "note",
)

MILESTONE_TAG_KEYS = (
    "ref",
    "road_ref",
    "highway:ref",
    "addr:street",
    "name",
    "distance",
    "pk",
    "kp",
    "milestone",
    "direction",
    "note",
)


def get_geofabrik_pbf_url(slug: str) -> str:
    return f"{GEOFABRIK_BASE_URL}/{slug}-latest.osm.pbf"


def prune_tags(raw_tags: Dict[str, str], allowed_keys: Iterable[str]) -> Dict[str, str]:
    pruned: Dict[str, str] = {}
    for key in allowed_keys:
        val = raw_tags.get(key)
        if isinstance(val, str):
            cleaned = val.strip()
            if cleaned:
                pruned[key] = cleaned
    return pruned


def compute_centroid(points: Iterable[Tuple[float, float]]) -> Optional[Tuple[float, float]]:
    lat_sum = 0.0
    lng_sum = 0.0
    count = 0
    for lat, lng in points:
        lat_sum += lat
        lng_sum += lng
        count += 1
    if count == 0:
        return None
    return (round(lat_sum / count, 6), round(lng_sum / count, 6))


def build_overlay_document(
    slug: str,
    display_name: str,
    kind: str,
    items: List[dict],
    generated_at: str,
) -> dict:
    return {
        "voivodeship": slug,
        "displayName": display_name,
        "kind": kind,
        "generatedAt": generated_at,
        "count": len(items),
        "items": items,
    }


def prefilter_pbf_with_osmium(
    input_pbf: str,
    output_pbf: str,
    filter_expressions: List[str],
) -> str:
    """
    Uses osmium-tool (C++) when available to strip a ~200 MB voivodeship PBF down to
    only matching tags (~1 MB) in ~1-2 seconds before pyosmium processes it.
    Falls back to input_pbf if osmium-tool is not installed.
    """
    osmium_bin = shutil.which("osmium")
    if not osmium_bin:
        return input_pbf

    subprocess.run(
        [osmium_bin, "tags-filter", "--overwrite", "-o", output_pbf, input_pbf, *filter_expressions],
        check=True,
    )
    return output_pbf


def extract_overlays_from_pbf(pbf_path: str) -> Tuple[List[dict], List[dict]]:
    import osmium  # Imported lazily so unit tests run without pyosmium installed

    class OverlayHandler(osmium.SimpleHandler):
        def __init__(self) -> None:
            super().__init__()
            self.aeds: List[dict] = []
            self.milestones: List[dict] = []

        def node(self, n) -> None:
            if not n.location.valid():
                return
            tags = n.tags
            if not tags:
                return

            if tags.get("emergency") == "defibrillator":
                raw = {k: tags[k] for k in AED_TAG_KEYS if k in tags}
                self.aeds.append(
                    {
                        "id": f"aed-node-{n.id}",
                        "lat": round(n.location.lat, 6),
                        "lng": round(n.location.lon, 6),
                        "tags": prune_tags(raw, AED_TAG_KEYS),
                    }
                )

            if tags.get("highway") == "milestone":
                raw = {k: tags[k] for k in MILESTONE_TAG_KEYS if k in tags}
                self.milestones.append(
                    {
                        "id": f"ms-node-{n.id}",
                        "lat": round(n.location.lat, 6),
                        "lng": round(n.location.lon, 6),
                        "tags": prune_tags(raw, MILESTONE_TAG_KEYS),
                    }
                )

        def way(self, w) -> None:
            tags = w.tags
            if not tags or tags.get("emergency") != "defibrillator":
                return

            coords = [
                (node.location.lat, node.location.lon)
                for node in w.nodes
                if node.location.valid()
            ]
            centroid = compute_centroid(coords)
            if not centroid:
                return

            raw = {k: tags[k] for k in AED_TAG_KEYS if k in tags}
            self.aeds.append(
                {
                    "id": f"aed-way-{w.id}",
                    "lat": centroid[0],
                    "lng": centroid[1],
                    "tags": prune_tags(raw, AED_TAG_KEYS),
                }
            )

    handler = OverlayHandler()
    handler.apply_file(pbf_path, locations=True, idx="flex_mem")
    return handler.aeds, handler.milestones


def download_file(url: str, dest_path: str) -> None:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "FireFighterHelper-MapOverlayBuilder/1.0 (+https://github.com/fcraptor/FireFighterHelper-1.2)"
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


def write_compact_json(path: str, payload: dict) -> None:
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(",", ":"))


def process_voivodeships(
    output_dir: str,
    selected_slugs: Optional[List[str]] = None,
) -> dict:
    os.makedirs(output_dir, exist_ok=True)
    generated_at = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    targets = [
        (slug, name)
        for slug, name in VOIVODESHIPS
        if not selected_slugs or slug in selected_slugs
    ]

    manifest_entries: List[dict] = []
    total_aed = 0
    total_milestones = 0

    with tempfile.TemporaryDirectory(prefix="ffh_overlays_") as tmp_dir:
        for slug, display_name in targets:
            url = get_geofabrik_pbf_url(slug)
            pbf_path = os.path.join(tmp_dir, f"{slug}.osm.pbf")
            filtered_path = os.path.join(tmp_dir, f"{slug}_filtered.osm.pbf")
            print(f"[INFO] Downloading {slug} from {url}...", flush=True)
            download_file(url, pbf_path)

            print(f"[INFO] Filtering & extracting AED & milestones for {slug}...", flush=True)
            parse_target = prefilter_pbf_with_osmium(
                pbf_path,
                filtered_path,
                ["nw/emergency=defibrillator", "n/highway=milestone"],
            )
            # Remove raw PBF immediately after filtering to keep disk usage minimal
            if parse_target != pbf_path:
                try:
                    os.remove(pbf_path)
                except OSError:
                    pass

            aeds, milestones = extract_overlays_from_pbf(parse_target)

            for temp_file in (pbf_path, filtered_path):
                try:
                    if os.path.exists(temp_file):
                        os.remove(temp_file)
                except OSError:
                    pass

            aed_file = f"aed_{slug}.json"
            ms_file = f"milestones_{slug}.json"

            write_compact_json(
                os.path.join(output_dir, aed_file),
                build_overlay_document(slug, display_name, "aed", aeds, generated_at),
            )
            write_compact_json(
                os.path.join(output_dir, ms_file),
                build_overlay_document(slug, display_name, "milestones", milestones, generated_at),
            )

            total_aed += len(aeds)
            total_milestones += len(milestones)
            manifest_entries.append(
                {
                    "slug": slug,
                    "displayName": display_name,
                    "aedFile": aed_file,
                    "aedCount": len(aeds),
                    "milestonesFile": ms_file,
                    "milestonesCount": len(milestones),
                }
            )
            print(
                f"[OK] {slug}: AED={len(aeds)}, milestones={len(milestones)}",
                flush=True,
            )

    manifest = {
        "generatedAt": generated_at,
        "totalAed": total_aed,
        "totalMilestones": total_milestones,
        "voivodeships": manifest_entries,
    }
    with open(os.path.join(output_dir, "manifest.json"), "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    print(
        f"[DONE] Generated {len(manifest_entries)} voivodeships: "
        f"total AED={total_aed}, total milestones={total_milestones}",
        flush=True,
    )
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Build Polish voivodeship AED & road milestone JSON overlays from Geofabrik OSM."
    )
    parser.add_argument(
        "--output-dir",
        default="build_overlays",
        help="Directory where voivodeship JSON files and manifest.json will be written.",
    )
    parser.add_argument(
        "--voivodeships",
        nargs="*",
        default=None,
        help="Optional subset of voivodeship slugs to build (e.g. slaskie mazowieckie).",
    )
    args = parser.parse_args()
    process_voivodeships(args.output_dir, args.voivodeships)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
