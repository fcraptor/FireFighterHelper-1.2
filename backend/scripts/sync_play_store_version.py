#!/usr/bin/env python3
"""
Synchronizes frontend/assets/app-version.json with the version actually live in Google Play.

How it works:
1. Reads target build version from frontend/app.json and currently published version
   from frontend/assets/app-version.json.
2. If published_version >= target_version, exits immediately (no pending release).
3. Otherwise fetches the public Google Play listing for com.firefighter.helper and extracts
   the live version string.
4. Updates frontend/assets/app-version.json ONLY when Google Play already shows a version
   strictly greater than published_version and not greater than target_version.
5. Never fails scheduled runs if Google Play is still reviewing or temporarily unreachable.
"""

import json
import os
import re
import sys
import urllib.error
import urllib.request
from typing import List, Optional, Tuple

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
APP_JSON_PATH = os.path.join(REPO_ROOT, "frontend", "app.json")
APP_VERSION_JSON_PATH = os.path.join(REPO_ROOT, "frontend", "assets", "app-version.json")

DEFAULT_PACKAGE_NAME = "com.firefighter.helper"
DEFAULT_STORE_URL = f"https://play.google.com/store/apps/details?id={DEFAULT_PACKAGE_NAME}"
REQUEST_TIMEOUT_SECONDS = 25


def parse_semver(version: str) -> Tuple[int, ...]:
    cleaned = str(version or "").strip().lstrip("vV")
    core = cleaned.split("-", 1)[0]
    parts = []
    for segment in re.split(r"[._]", core):
        digits = re.sub(r"\D", "", segment)
        parts.append(int(digits) if digits else 0)
    return tuple(parts) if parts else (0,)


def compare_versions(a: str, b: str) -> int:
    pa = parse_semver(a)
    pb = parse_semver(b)
    max_len = max(len(pa), len(pb))
    pa += (0,) * (max_len - len(pa))
    pb += (0,) * (max_len - len(pb))
    if pa > pb:
        return 1
    if pa < pb:
        return -1
    return 0


def write_step_summary(text: str) -> None:
    summary_path = os.getenv("GITHUB_STEP_SUMMARY", "").strip()
    if not summary_path:
        return
    try:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(text + "\n")
    except OSError:
        pass


def fetch_play_store_html(package_name: str) -> Optional[str]:
    url = f"https://play.google.com/store/apps/details?id={package_name}&hl=en&gl=US"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
            if resp.status != 200:
                print(f"[WARN] Google Play returned HTTP {resp.status}", file=sys.stderr)
                return None
            return resp.read().decode("utf-8", errors="ignore")
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        print(f"[WARN] Could not fetch Google Play listing: {exc}", file=sys.stderr)
        return None


def extract_play_store_version_candidates(html: str) -> List[str]:
    """
    Extracts candidate X.Y.Z version strings from Google Play AF_initDataCallback blocks.
    Google Play embeds the live app version as [[["X.Y.Z"]]] or [["X.Y.Z"]] inside AF_initDataCallback.
    """
    candidates: List[str] = []

    # Primary pattern used by Google Play web listing for the app version field
    for match in re.finditer(r'\[\["(\d+\.\d+\.\d+)"\]\]', html):
        ver = match.group(1)
        if ver not in candidates:
            candidates.append(ver)

    # Secondary pattern inside AF_initDataCallback script blocks
    for script_match in re.finditer(r"AF_initDataCallback\((\{.*?\})\);", html, re.DOTALL):
        block = script_match.group(1)
        for match in re.finditer(r'\["(\d+\.\d+\.\d+)"\]', block):
            ver = match.group(1)
            if ver not in candidates:
                candidates.append(ver)

    return candidates


def select_live_release_version(
    candidates: List[str],
    published_version: str,
    target_version: str,
) -> Optional[str]:
    """
    Returns the highest candidate version strictly newer than published_version
    and not greater than target_version (from frontend/app.json).
    """
    valid = [
        ver
        for ver in candidates
        if compare_versions(ver, published_version) > 0
        and compare_versions(ver, target_version) <= 0
    ]
    if not valid:
        return None

    best = valid[0]
    for ver in valid[1:]:
        if compare_versions(ver, best) > 0:
            best = ver
    return best


def main() -> int:
    with open(APP_JSON_PATH, "r", encoding="utf-8") as handle:
        app_json = json.load(handle)

    expo_cfg = app_json.get("expo", {})
    target_version = str(expo_cfg.get("version") or "").strip()
    package_name = str(expo_cfg.get("android", {}).get("package") or DEFAULT_PACKAGE_NAME).strip()

    if not target_version:
        print("[ERROR] Missing expo.version in frontend/app.json", file=sys.stderr)
        return 1

    if os.path.exists(APP_VERSION_JSON_PATH):
        with open(APP_VERSION_JSON_PATH, "r", encoding="utf-8") as handle:
            app_version_data = json.load(handle)
    else:
        app_version_data = {
            "version": "0.0.0",
            "storeUrl": DEFAULT_STORE_URL,
            "message": (
                "Dostępna jest nowa wersja aplikacji FireFighter Helper. "
                "Zaktualizuj aplikację, aby korzystać z najnowszych funkcji i poprawek."
            ),
        }

    published_version = str(app_version_data.get("version") or "0.0.0").strip()

    if compare_versions(published_version, target_version) >= 0:
        msg = f"Brak oczekującej wersji do publikacji (app-version.json={published_version}, app.json={target_version})."
        print(f"[INFO] {msg}")
        write_step_summary(f"ℹ️ **Google Play Version Sync:** {msg}")
        return 0

    print(
        f"[INFO] Pending release detected: published={published_version}, target={target_version}. "
        f"Checking Google Play for {package_name}..."
    )

    html = fetch_play_store_html(package_name)
    if not html:
        msg = (
            f"Nie udało się teraz pobrać strony Google Play. "
            f"Zachowano app-version.json={published_version} (oczekuje {target_version})."
        )
        print(f"[WARN] {msg}")
        write_step_summary(f"⚠️ **Google Play Version Sync:** {msg}")
        return 0

    candidates = extract_play_store_version_candidates(html)
    live_version = select_live_release_version(candidates, published_version, target_version)

    if not live_version:
        msg = (
            f"Wersja {target_version} nie jest jeszcze widoczna w Google Play "
            f"(znalezione kandydaty: {candidates[:5]}). Zachowano app-version.json={published_version}."
        )
        print(f"[INFO] {msg}")
        write_step_summary(f"⏳ **Google Play Version Sync:** {msg}")
        return 0

    app_version_data["version"] = live_version
    tmp_path = f"{APP_VERSION_JSON_PATH}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(app_version_data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.replace(tmp_path, APP_VERSION_JSON_PATH)

    msg = f"Wykryto opublikowaną wersję {live_version} w Google Play! Zaktualizowano frontend/assets/app-version.json."
    print(f"[OK] {msg}")
    write_step_summary(f"✅ **Google Play Version Sync:** {msg}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
