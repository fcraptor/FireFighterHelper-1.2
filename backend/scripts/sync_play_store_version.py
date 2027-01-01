#!/usr/bin/env python3
"""
Synchronizes frontend/assets/app-version.json with the version actually live in Google Play.

How it works:
1. Reads target build version from frontend/app.json and currently published version
   (plus last synced `playStoreUpdatedAt` Unix timestamp) from frontend/assets/app-version.json.
2. Fetches the public Google Play listing for com.firefighter.helper
   (checking Polish store gl=PL first, then global gl=US fallback).
3. If published_version >= target_version, keeps the baseline `playStoreUpdatedAt`
   up to date (if Google Play shows a newer release timestamp) and exits without changing version.
4. Otherwise checks:
   a) explicit live version string in HTML (strictly greater than published_version
      and not greater than target_version), OR
   b) fallback for AAB releases where Google Play's web HTML omits field "140" (version string):
      compares Google Play's release timestamp (field "146") against `playStoreUpdatedAt`.
      When Google Play reports a strictly newer release timestamp, promotes `version`
      to `target_version` and records the new `playStoreUpdatedAt`.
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

# Check Polish storefront first (app is primarily distributed in Poland, including Open Testing),
# then English UI on Polish storefront, then US storefront as a global fallback.
STORE_LOCALES: Tuple[Tuple[str, str], ...] = (
    ("pl", "PL"),
    ("en", "PL"),
    ("en", "US"),
)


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


def fetch_play_store_html(package_name: str, hl: str = "pl", gl: str = "PL") -> Optional[str]:
    url = f"https://play.google.com/store/apps/details?id={package_name}&hl={hl}&gl={gl}"
    accept_lang = "pl-PL,pl;q=0.9,en-US;q=0.8,en;q=0.7" if hl == "pl" else "en-US,en;q=0.9"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/131.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": accept_lang,
            # Bypass EU GDPR consent interstitial when querying gl=PL from CI runners
            "Cookie": "CONSENT=YES+cb",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
            if resp.status != 200:
                print(
                    f"[WARN] Google Play ({hl}-{gl}) returned HTTP {resp.status}",
                    file=sys.stderr,
                )
                return None
            return resp.read().decode("utf-8", errors="ignore")
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        print(
            f"[WARN] Could not fetch Google Play listing ({hl}-{gl}): {exc}",
            file=sys.stderr,
        )
        return None


def extract_play_store_version_candidates(
    html: str,
    package_name: str = DEFAULT_PACKAGE_NAME,
) -> List[str]:
    """
    Extracts candidate X.Y.Z version strings from Google Play HTML (JSON-LD and
    AF_initDataCallback blocks).
    """
    candidates: List[str] = []

    def add_candidate(ver: str) -> None:
        if ver and ver not in candidates:
            candidates.append(ver)

    # 1. JSON-LD softwareVersion field (if present)
    for match in re.finditer(r'"softwareVersion"\s*:\s*"(\d+\.\d+\.\d+)"', html):
        add_candidate(match.group(1))

    # 2. Primary nested array pattern used by Google Play for the app version field: [[["X.Y.Z"]]]
    for match in re.finditer(r'\[\["(\d+\.\d+\.\d+)"\]\]', html):
        add_candidate(match.group(1))

    # 3. AF_initDataCallback script blocks (with optional trailing semicolon)
    callback_blocks = [
        m.group(1)
        for m in re.finditer(r"AF_initDataCallback\((\{.*?\})\)\s*;?", html, re.DOTALL)
    ]

    for block in callback_blocks:
        for match in re.finditer(r'\["(\d+\.\d+\.\d+)"\]', block):
            add_candidate(match.group(1))

    # 4. Fallback inside the primary app-details ds:5 block (or block containing package_name)
    #    in case Google wraps the version in a multi-element tuple like [null, "1.0.20"].
    for block in callback_blocks:
        is_app_detail_block = (
            "'ds:5'" in block
            or '"ds:5"' in block
            or (package_name and f'"{package_name}"' in block)
        )
        if is_app_detail_block:
            for match in re.finditer(r'"(\d+\.\d+\.\d+)"', block):
                add_candidate(match.group(1))

    return candidates


def extract_play_store_updated_at(
    html: str,
    package_name: str = DEFAULT_PACKAGE_NAME,
) -> Optional[int]:
    """
    Extracts the release Unix timestamp (seconds) from Google Play's ds:5 field "146",
    e.g. `"146":[["Dec 30, 2026",[1798667212,86000000]]]`.
    Google Play's web storefront reliably publishes this timestamp even when it omits
    the explicit app version string for Android App Bundle (.aab) releases.
    """
    if not html:
        return None

    callback_blocks = [
        m.group(1)
        for m in re.finditer(r"AF_initDataCallback\((\{.*?\})\)\s*;?", html, re.DOTALL)
    ]

    prioritized_blocks = [
        block
        for block in callback_blocks
        if (
            "'ds:5'" in block
            or '"ds:5"' in block
            or (package_name and f'"{package_name}"' in block)
        )
    ]
    search_targets = prioritized_blocks if prioritized_blocks else [html]

    patterns = (
        r'"146"\s*:\s*\[\s*\[\s*"[^"]+"\s*,\s*\[\s*(\d{9,11})(?:\s*,\s*\d+)?\s*\]',
        r'"146"\s*:\s*\[[^\}]{0,120}\[\s*(\d{9,11})(?:\s*,\s*\d+)?\s*\]',
    )

    for target in search_targets:
        for pattern in patterns:
            match = re.search(pattern, target)
            if not match:
                continue
            try:
                ts = int(match.group(1))
            except ValueError:
                continue
            # Sanity bounds: between 2017 and 2049
            if 1_500_000_000 <= ts <= 2_500_000_000:
                return ts

    return None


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


def resolve_live_play_store_release(
    package_name: str,
    published_version: str,
    target_version: str,
    last_known_updated_at: Optional[int] = None,
    locales: Tuple[Tuple[str, str], ...] = STORE_LOCALES,
) -> Tuple[Optional[str], Optional[int], List[str], bool, Optional[str]]:
    """
    Checks configured Play Store locales in order and returns:
      (live_version, live_updated_at, all_seen_candidates, any_page_fetched, matched_by)
    where `matched_by` is 'version', 'updated_at', or None.
    """
    all_candidates: List[str] = []
    any_fetched = False
    best_updated_at: Optional[int] = None

    for hl, gl in locales:
        html = fetch_play_store_html(package_name, hl=hl, gl=gl)
        if not html:
            continue
        any_fetched = True

        updated_at = extract_play_store_updated_at(html, package_name=package_name)
        if updated_at is not None and (best_updated_at is None or updated_at > best_updated_at):
            best_updated_at = updated_at

        candidates = extract_play_store_version_candidates(html, package_name=package_name)
        for cand in candidates:
            if cand not in all_candidates:
                all_candidates.append(cand)

        live_version = select_live_release_version(candidates, published_version, target_version)
        if live_version:
            print(f"[INFO] Matched live version {live_version} on Google Play ({hl}-{gl}).")
            return live_version, best_updated_at, all_candidates, True, "version"

    if (
        best_updated_at is not None
        and isinstance(last_known_updated_at, int)
        and last_known_updated_at > 0
        and best_updated_at > last_known_updated_at
        and compare_versions(target_version, published_version) > 0
    ):
        print(
            f"[INFO] Detected newer Google Play release timestamp "
            f"({best_updated_at} > {last_known_updated_at}); promoting to {target_version}."
        )
        return target_version, best_updated_at, all_candidates, True, "updated_at"

    return None, best_updated_at, all_candidates, any_fetched, None


def resolve_live_play_store_version(
    package_name: str,
    published_version: str,
    target_version: str,
    locales: Tuple[Tuple[str, str], ...] = STORE_LOCALES,
) -> Tuple[Optional[str], List[str], bool]:
    """
    Backwards-compatible wrapper returning (live_version, all_seen_candidates, any_page_fetched).
    """
    live_version, _, all_candidates, any_fetched, _ = resolve_live_play_store_release(
        package_name=package_name,
        published_version=published_version,
        target_version=target_version,
        last_known_updated_at=None,
        locales=locales,
    )
    return live_version, all_candidates, any_fetched


def write_app_version_json(data: dict) -> None:
    tmp_path = f"{APP_VERSION_JSON_PATH}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    os.replace(tmp_path, APP_VERSION_JSON_PATH)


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
    raw_updated_at = app_version_data.get("playStoreUpdatedAt")
    last_known_updated_at = (
        int(raw_updated_at)
        if isinstance(raw_updated_at, (int, float)) and int(raw_updated_at) > 0
        else None
    )

    if compare_versions(published_version, target_version) >= 0:
        # Keep the Play Store release timestamp baseline synced even after manual publish.
        html = fetch_play_store_html(package_name, hl=STORE_LOCALES[0][0], gl=STORE_LOCALES[0][1])
        live_updated_at = extract_play_store_updated_at(html, package_name=package_name) if html else None
        if live_updated_at is not None and (
            last_known_updated_at is None or live_updated_at > last_known_updated_at
        ):
            app_version_data["playStoreUpdatedAt"] = live_updated_at
            write_app_version_json(app_version_data)
            msg = (
                f"Zaktualizowano bazowy znacznik czasu Google Play "
                f"(playStoreUpdatedAt={live_updated_at}) dla wersji {published_version}."
            )
            print(f"[INFO] {msg}")
            write_step_summary(f"ℹ️ **Google Play Version Sync:** {msg}")
            return 0

        msg = (
            f"Brak oczekującej wersji do publikacji "
            f"(app-version.json={published_version}, app.json={target_version})."
        )
        print(f"[INFO] {msg}")
        write_step_summary(f"ℹ️ **Google Play Version Sync:** {msg}")
        return 0

    print(
        f"[INFO] Pending release detected: published={published_version}, target={target_version}, "
        f"last_known_updated_at={last_known_updated_at}. "
        f"Checking Google Play for {package_name} across locales {STORE_LOCALES}..."
    )

    live_version, live_updated_at, all_candidates, any_fetched, matched_by = (
        resolve_live_play_store_release(
            package_name=package_name,
            published_version=published_version,
            target_version=target_version,
            last_known_updated_at=last_known_updated_at,
        )
    )

    if not any_fetched:
        msg = (
            f"Nie udało się teraz pobrać strony Google Play (sprawdzone regiony: {STORE_LOCALES}). "
            f"Zachowano app-version.json={published_version} (oczekuje {target_version})."
        )
        print(f"[WARN] {msg}")
        write_step_summary(f"⚠️ **Google Play Version Sync:** {msg}")
        return 0

    if not live_version:
        msg = (
            f"Wersja {target_version} nie jest jeszcze widoczna w Google Play "
            f"(kandydaty: {all_candidates[:8]}, playStoreUpdatedAt: {live_updated_at} "
            f"vs zapisany: {last_known_updated_at}). "
            f"Zachowano app-version.json={published_version}."
        )
        print(f"[INFO] {msg}")
        write_step_summary(f"⏳ **Google Play Version Sync:** {msg}")
        return 0

    app_version_data["version"] = live_version
    if live_updated_at is not None:
        app_version_data["playStoreUpdatedAt"] = live_updated_at
    write_app_version_json(app_version_data)

    source_note = "po dacie aktualizacji w Google Play" if matched_by == "updated_at" else "z numeru wersji w Google Play"
    msg = (
        f"Wykryto opublikowaną wersję {live_version} ({source_note})! "
        f"Zaktualizowano frontend/assets/app-version.json."
    )
    print(f"[OK] {msg}")
    write_step_summary(f"✅ **Google Play Version Sync:** {msg}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
