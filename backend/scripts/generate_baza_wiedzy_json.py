#!/usr/bin/env python3
"""
Scrapes Baza Wiedzy KG (gov.pl/web/kgpsp/baza-wiedzy) and writes
a static JSON file to frontend/assets/knowledge_snapshot.json.

Intended to be executed automatically once per 24h by GitHub Actions
(or manually on demand). If gov.pl is unreachable or returns too few
nodes, the previous valid JSON file is kept untouched.
"""

import asyncio
import json
import os
import sys

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from routes.baza_wiedzy import scrape_baza_wiedzy  # noqa: E402

OUTPUT_PATH = os.path.join(REPO_ROOT, "frontend", "assets", "knowledge_snapshot.json")
MIN_VALID_NODES = 5


def load_existing(path: str):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError):
        return None


async def main() -> int:
    data = await scrape_baza_wiedzy()
    nodes = data.get("nodes") if isinstance(data, dict) else None
    if not isinstance(nodes, list) or len(nodes) < MIN_VALID_NODES:
        print(
            f"[ERROR] Scraped only {len(nodes) if isinstance(nodes, list) else 0} nodes "
            f"(minimum required: {MIN_VALID_NODES}). Keeping previous snapshot untouched.",
            file=sys.stderr,
        )
        return 1

    existing = load_existing(OUTPUT_PATH)
    existing_nodes = existing.get("nodes") if isinstance(existing, dict) else None
    is_placeholder = isinstance(existing, dict) and existing.get("version") == "snapshot-1"

    if not is_placeholder and existing_nodes == nodes:
        print(f"[INFO] Baza Wiedzy unchanged ({len(nodes)} nodes). Skipping file write.")
        return 0

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    tmp_path = f"{OUTPUT_PATH}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.replace(tmp_path, OUTPUT_PATH)

    stats = data.get("stats", {})
    print(
        f"[OK] Updated {OUTPUT_PATH}: {stats.get('total', len(nodes))} nodes "
        f"(folders={stats.get('folders', '?')}, files={stats.get('files', '?')}, links={stats.get('links', '?')})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
