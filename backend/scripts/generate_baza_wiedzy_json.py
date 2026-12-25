#!/usr/bin/env python3
"""
Updates frontend/assets/knowledge_snapshot.json with fresh Baza Wiedzy KG data.

Strategy:
1. First fetches from the Render FastAPI backend (/api/baza-wiedzy?force=true),
   because Polish gov.pl frequently drops/times out requests from GitHub Actions
   (Azure US) IP ranges while allowing requests from Render.
2. If Render is unreachable or returns invalid data, falls back to scraping
   gov.pl/web/kgpsp/baza-wiedzy directly.
3. If both fail or return too few nodes, keeps the previous valid snapshot untouched.
"""

import asyncio
import json
import os
import sys
from typing import Any, Dict, Optional

import aiohttp

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BACKEND_DIR = os.path.join(REPO_ROOT, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from routes.baza_wiedzy import scrape_baza_wiedzy  # noqa: E402

OUTPUT_PATH = os.path.join(REPO_ROOT, "frontend", "assets", "knowledge_snapshot.json")
DEFAULT_BACKEND_URL = "https://firefighter-helper-backend.onrender.com/api/baza-wiedzy?force=true"
MIN_VALID_NODES = 5
BACKEND_TIMEOUT_SECONDS = 180


def load_existing(path: str):
    try:
        with open(path, "r", encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, json.JSONDecodeError):
        return None


def is_valid_dataset(data: Any) -> bool:
    if not isinstance(data, dict):
        return False
    nodes = data.get("nodes")
    if not isinstance(nodes, list) or len(nodes) < MIN_VALID_NODES:
        return False
    if data.get("version") == "snapshot-1":
        return False
    return True


async def fetch_from_render_backend(url: str) -> Optional[Dict[str, Any]]:
    timeout = aiohttp.ClientTimeout(total=BACKEND_TIMEOUT_SECONDS)
    headers = {"Accept": "application/json", "Cache-Control": "no-cache"}

    for attempt in range(1, 3):
        try:
            print(f"[INFO] Fetching Baza Wiedzy via backend (attempt {attempt}/2): {url}")
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.get(url, headers=headers) as response:
                    if response.status != 200:
                        body = await response.text()
                        print(
                            f"[WARN] Backend returned HTTP {response.status}: {body[:200]}",
                            file=sys.stderr,
                        )
                    else:
                        payload = await response.json()
                        if is_valid_dataset(payload):
                            print(f"[INFO] Backend returned {len(payload['nodes'])} nodes.")
                            return payload
                        print("[WARN] Backend returned invalid or too small dataset.", file=sys.stderr)
        except Exception as exc:
            print(f"[WARN] Backend fetch attempt {attempt} failed: {exc}", file=sys.stderr)

        if attempt < 2:
            await asyncio.sleep(5)

    return None


async def fetch_dataset() -> Optional[Dict[str, Any]]:
    backend_url = os.getenv("BACKEND_BAZA_URL", DEFAULT_BACKEND_URL).strip()
    if backend_url:
        via_backend = await fetch_from_render_backend(backend_url)
        if via_backend:
            return via_backend

    print("[INFO] Falling back to direct gov.pl scrape...")
    try:
        direct = await scrape_baza_wiedzy()
        if is_valid_dataset(direct):
            return direct
    except Exception as exc:
        print(f"[WARN] Direct gov.pl scrape failed: {exc}", file=sys.stderr)

    return None


def write_step_summary(text: str) -> None:
    summary_path = os.getenv("GITHUB_STEP_SUMMARY", "").strip()
    if not summary_path:
        return
    try:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(text + "\n")
    except OSError:
        pass


async def main() -> int:
    existing = load_existing(OUTPUT_PATH)
    has_valid_existing = is_valid_dataset(existing)
    allow_stale = os.getenv("ALLOW_STALE_ON_FAILURE", "false").strip().lower() == "true"

    data = await fetch_dataset()
    if not is_valid_dataset(data):
        if allow_stale and has_valid_existing:
            existing_count = len(existing["nodes"])
            existing_updated = existing.get("updated_at", "nieznana data")
            msg = (
                f"[WARN] Źródło gov.pl/Render chwilowo niedostępne (timeout/503). "
                f"Zachowano poprzedni poprawny snapshot ({existing_count} węzłów z {existing_updated})."
            )
            print(msg)
            write_step_summary(f"⚠️ **Baza Wiedzy KG:** {msg}")
            return 0

        print(
            f"[ERROR] Failed to obtain valid Baza Wiedzy dataset (minimum required: {MIN_VALID_NODES} nodes). "
            "Keeping previous snapshot untouched.",
            file=sys.stderr,
        )
        return 1

    assert data is not None
    nodes = data["nodes"]

    existing_nodes = existing.get("nodes") if isinstance(existing, dict) else None
    is_placeholder = isinstance(existing, dict) and existing.get("version") == "snapshot-1"

    if not is_placeholder and existing_nodes == nodes:
        print(f"[INFO] Baza Wiedzy unchanged ({len(nodes)} nodes). Skipping file write.")
        write_step_summary(f"✅ **Baza Wiedzy KG:** brak zmian ({len(nodes)} węzłów).")
        return 0

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    tmp_path = f"{OUTPUT_PATH}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.replace(tmp_path, OUTPUT_PATH)

    stats = data.get("stats", {})
    summary_msg = (
        f"[OK] Updated {OUTPUT_PATH}: {stats.get('total', len(nodes))} nodes "
        f"(folders={stats.get('folders', '?')}, files={stats.get('files', '?')}, links={stats.get('links', '?')})"
    )
    print(summary_msg)
    write_step_summary(f"✅ **Baza Wiedzy KG zaktualizowana:** {stats.get('total', len(nodes))} węzłów.")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
