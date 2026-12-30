#!/usr/bin/env python3
"""
Usuwa z Firebase Realtime Database notatki KDR starsze niż RETENTION_DAYS (domyślnie 180 dni / ~6 mies.).

Obsługiwane metody uwierzytelniania (w kolejności priorytetu):
1. FIREBASE_SERVICE_ACCOUNT (zalecane) — JSON klucza konta usługi Google/Firebase
   (Firebase Console -> Ustawienia projektu -> Konta usługi -> Generuj nowy klucz prywatny).
2. FIREBASE_DATABASE_SECRET — opcjonalny token/sekret RTDB (?auth=...).
3. Brak sekretu — tylko gdy reguły RTDB dopuszczają dostęp do /incidents.

Zmienne środowiskowe:
- FIREBASE_DATABASE_URL (domyślnie baza projektu FireFighter Helper)
- RETENTION_DAYS (domyślnie 180)
- DRY_RUN ("true" / "false", domyślnie "false")
"""

from __future__ import annotations

import datetime
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

DEFAULT_DATABASE_URL = (
    "https://firefighterhelper-52bae-default-rtdb.europe-west1.firebasedatabase.app"
)
DEFAULT_RETENTION_DAYS = 180
REQUEST_TIMEOUT_SECONDS = 30
PATCH_BATCH_SIZE = 100

INCIDENT_MARKER_KEYS = frozenset(
    {"incidentId", "updatedAt", "createdAt", "opis", "rodzajZdarzenia", "skCode"}
)


def parse_bool(value: Optional[str], default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "y", "on"}


def parse_timestamp_ms(value: Any) -> Optional[int]:
    """Konwertuje ISO-8601 lub znacznik epoki (ms/s) na milisekundy UTC."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        num = float(value)
        if num <= 0:
            return None
        # >= 1e11 to milisekundy (od roku 1973), mniejsze traktujemy jako sekundy
        return int(num) if num >= 1e11 else int(num * 1000)
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        if text.isdigit():
            return parse_timestamp_ms(int(text))
        iso = text[:-1] + "+00:00" if text.endswith("Z") else text
        try:
            dt = datetime.datetime.fromisoformat(iso)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=datetime.timezone.utc)
            return int(dt.timestamp() * 1000)
        except ValueError:
            return None
    return None


def is_incident_record(node: Any) -> bool:
    if not isinstance(node, dict):
        return False
    return any(key in node for key in INCIDENT_MARKER_KEYS)


def extract_incident_timestamp_ms(record: Dict[str, Any]) -> Optional[int]:
    updated_ms = parse_timestamp_ms(record.get("updatedAt"))
    created_ms = parse_timestamp_ms(record.get("createdAt"))
    candidates = [ts for ts in (updated_ms, created_ms) if ts is not None]
    return max(candidates) if candidates else None


def collect_incidents(
    tree: Any, prefix: str = ""
) -> List[Tuple[str, Dict[str, Any]]]:
    """
    Zwraca listę (względna_ścieżka_pod_incidents, obiekt_notatki).
    Obsługuje zarówno incidents/{skCode}/{kdrName}/{incidentId},
    jak i starszy format incidents/{kdrId}/{incidentId}.
    """
    if not isinstance(tree, dict):
        return []

    found: List[Tuple[str, Dict[str, Any]]] = []
    for key, value in tree.items():
        if not isinstance(value, dict):
            continue
        rel_path = f"{prefix}/{key}" if prefix else str(key)
        if is_incident_record(value):
            found.append((rel_path, value))
        else:
            found.extend(collect_incidents(value, rel_path))
    return found


def find_expired_incident_paths(
    incidents_tree: Any,
    now_ms: int,
    retention_days: int = DEFAULT_RETENTION_DAYS,
) -> Tuple[List[str], int, int]:
    """
    Zwraca: (lista_ścieżek_do_usunięcia, liczba_wszystkich_notatek, liczba_bez_daty).
    """
    cutoff_ms = now_ms - retention_days * 24 * 60 * 60 * 1000
    all_incidents = collect_incidents(incidents_tree)
    expired_paths: List[str] = []
    missing_ts_count = 0

    for rel_path, record in all_incidents:
        ts_ms = extract_incident_timestamp_ms(record)
        if ts_ms is None:
            missing_ts_count += 1
            continue
        if ts_ms < cutoff_ms:
            expired_paths.append(rel_path)

    return expired_paths, len(all_incidents), missing_ts_count


DEFAULT_SHARE_MAX_AGE_MS = 24 * 60 * 60 * 1000


def find_expired_kdr_share_codes(
    shares_tree: Any,
    now_ms: int,
) -> Tuple[List[str], int]:
    """
    Zwraca: (lista_wygasłych_kodów_do_usunięcia, liczba_wszystkich_kodów).
    Kod w /kdr_shares/{code} uznajemy za wygasły, gdy expiresAt <= now_ms
    (lub gdy brakuje expiresAt, a wpis jest starszy niż 24h albo nie ma żadnej daty).
    """
    if not isinstance(shares_tree, dict):
        return [], 0

    expired_codes: List[str] = []
    total = 0

    for share_code, record in shares_tree.items():
        if not isinstance(record, dict):
            continue
        total += 1
        expires_ms = parse_timestamp_ms(record.get("expiresAt"))
        if expires_ms is not None:
            if expires_ms <= now_ms:
                expired_codes.append(str(share_code))
            continue

        fallback_ts = extract_incident_timestamp_ms(record)
        if fallback_ts is None or fallback_ts <= now_ms - DEFAULT_SHARE_MAX_AGE_MS:
            expired_codes.append(str(share_code))

    return expired_codes, total


def get_auth_params() -> Tuple[Dict[str, str], Dict[str, str]]:
    """
    Zwraca (headers, query_params) do uwierzytelnienia z Firebase RTDB REST API.
    """
    service_account_raw = os.getenv("FIREBASE_SERVICE_ACCOUNT", "").strip()
    if service_account_raw:
        try:
            from google.auth.transport.requests import Request as GoogleAuthRequest
            from google.oauth2 import service_account
        except ImportError as exc:
            raise RuntimeError(
                "Brak pakietu google-auth wymaganego dla FIREBASE_SERVICE_ACCOUNT. "
                "Zainstaluj: pip install google-auth"
            ) from exc

        info = json.loads(service_account_raw)
        credentials = service_account.Credentials.from_service_account_info(
            info,
            scopes=[
                "https://www.googleapis.com/auth/firebase.database",
                "https://www.googleapis.com/auth/userinfo.email",
            ],
        )
        credentials.refresh(GoogleAuthRequest())
        if not credentials.token:
            raise RuntimeError("Nie udało się uzyskać tokenu OAuth2 dla konta usługi Firebase.")
        return {"Authorization": f"Bearer {credentials.token}"}, {}

    db_secret = os.getenv("FIREBASE_DATABASE_SECRET", "").strip()
    if db_secret:
        return {}, {"auth": db_secret}

    return {}, {}


def build_url(database_url: str, path: str, query_params: Dict[str, str]) -> str:
    base = database_url.rstrip("/")
    clean_path = path.lstrip("/")
    url = f"{base}/{clean_path}"
    if query_params:
        url = f"{url}?{urllib.parse.urlencode(query_params)}"
    return url


def http_json_request(
    method: str,
    url: str,
    headers: Dict[str, str],
    body: Optional[Dict[str, Any]] = None,
) -> Any:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req_headers = {"Accept": "application/json", **headers}
    if data is not None:
        req_headers["Content-Type"] = "application/json; charset=utf-8"

    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    with urllib.request.urlopen(req, timeout=REQUEST_TIMEOUT_SECONDS) as resp:
        raw = resp.read().decode("utf-8", errors="replace").strip()
        if not raw or raw == "null":
            return None
        return json.loads(raw)


def write_step_summary(lines: List[str]) -> None:
    summary_path = os.getenv("GITHUB_STEP_SUMMARY", "").strip()
    if not summary_path:
        return
    try:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write("\n".join(lines) + "\n")
    except OSError:
        pass


def main() -> int:
    database_url = os.getenv("FIREBASE_DATABASE_URL", DEFAULT_DATABASE_URL).strip()
    try:
        retention_days = int(os.getenv("RETENTION_DAYS", str(DEFAULT_RETENTION_DAYS)))
        if retention_days < 1:
            raise ValueError("RETENTION_DAYS musi być >= 1")
    except ValueError as exc:
        print(f"[ERROR] Nieprawidłowa wartość RETENTION_DAYS: {exc}", file=sys.stderr)
        return 1

    dry_run = parse_bool(os.getenv("DRY_RUN"), default=False)
    now_ms = int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)

    try:
        headers, query_params = get_auth_params()
    except Exception as exc:
        print(f"[ERROR] Błąd konfiguracji uwierzytelniania Firebase: {exc}", file=sys.stderr)
        return 1

    incidents_url = build_url(database_url, "incidents.json", query_params)
    try:
        incidents_tree = http_json_request("GET", incidents_url, headers)
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            print(
                f"[ERROR] Brak uprawnień do odczytu Firebase (HTTP {exc.code}). "
                "Dodaj sekret FIREBASE_SERVICE_ACCOUNT w ustawieniach GitHub Actions.",
                file=sys.stderr,
            )
            return 1
        print(f"[ERROR] Błąd HTTP podczas odczytu Firebase: {exc}", file=sys.stderr)
        return 1
    except Exception as exc:
        print(f"[ERROR] Nie udało się połączyć z Firebase: {exc}", file=sys.stderr)
        return 1

    expired_paths, total_count, missing_ts_count = find_expired_incident_paths(
        incidents_tree, now_ms=now_ms, retention_days=retention_days
    )

    print(
        f"[INFO] Przeskanowano notatek: {total_count} | "
        f"Starsze niż {retention_days} dni: {len(expired_paths)} | "
        f"Pominięte (brak daty): {missing_ts_count} | "
        f"Tryb testowy (DRY_RUN): {dry_run}"
    )

    deleted_count = 0
    if expired_paths and not dry_run:
        for i in range(0, len(expired_paths), PATCH_BATCH_SIZE):
            batch = expired_paths[i : i + PATCH_BATCH_SIZE]
            patch_payload = {path: None for path in batch}
            try:
                http_json_request("PATCH", incidents_url, headers, body=patch_payload)
                deleted_count += len(batch)
            except urllib.error.HTTPError as exc:
                print(
                    f"[ERROR] Błąd HTTP {exc.code} podczas usuwania paczki "
                    f"({i + 1}-{i + len(batch)}): {exc}",
                    file=sys.stderr,
                )
                return 1
            except Exception as exc:
                print(
                    f"[ERROR] Błąd sieci podczas usuwania paczki "
                    f"({i + 1}-{i + len(batch)}): {exc}",
                    file=sys.stderr,
                )
                return 1
        print(f"[OK] Usunięto z Firebase: {deleted_count} notatek.")
    elif expired_paths and dry_run:
        print(f"[DRY_RUN] Zostałoby usuniętych {len(expired_paths)} notatek.")

    # Czyszczenie wygasłych 2-godzinnych kodów udostępniania na PC (/kdr_shares)
    shares_url = build_url(database_url, "kdr_shares.json", query_params)
    total_shares = 0
    expired_share_codes: List[str] = []
    deleted_shares_count = 0

    try:
        shares_tree = http_json_request("GET", shares_url, headers)
        expired_share_codes, total_shares = find_expired_kdr_share_codes(
            shares_tree, now_ms=now_ms
        )
        print(
            f"[INFO] Przeskanowano kodów PC (kdr_shares): {total_shares} | "
            f"Wygasłe: {len(expired_share_codes)} | "
            f"Tryb testowy (DRY_RUN): {dry_run}"
        )
        if expired_share_codes and not dry_run:
            for i in range(0, len(expired_share_codes), PATCH_BATCH_SIZE):
                batch = expired_share_codes[i : i + PATCH_BATCH_SIZE]
                patch_payload = {code: None for code in batch}
                http_json_request("PATCH", shares_url, headers, body=patch_payload)
                deleted_shares_count += len(batch)
            print(f"[OK] Usunięto wygasłych kodów kdr_shares: {deleted_shares_count}.")
        elif expired_share_codes and dry_run:
            print(
                f"[DRY_RUN] Zostałoby usuniętych {len(expired_share_codes)} wygasłych kodów kdr_shares."
            )
    except Exception as exc:
        print(f"[ERROR] Błąd podczas czyszczenia kdr_shares: {exc}", file=sys.stderr)
        return 1

    write_step_summary(
        [
            "### Czyszczenie archiwalnych notatek KDR (Firebase)",
            f"- **Retencja:** {retention_days} dni (~6 miesięcy)",
            f"- **Tryb testowy (DRY_RUN):** {'TAK' if dry_run else 'NIE'}",
            f"- **Przeskanowanych notatek:** {total_count}",
            f"- **Przeterminowanych notatek:** {len(expired_paths)}",
            f"- **Usuniętych z Firebase:** {deleted_count}",
            f"- **Pominiętych (brak daty):** {missing_ts_count}",
            f"- **Przeskanowanych kodów PC (`kdr_shares`):** {total_shares}",
            f"- **Usuniętych wygasłych kodów PC (`kdr_shares`):** {deleted_shares_count}",
        ]
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
