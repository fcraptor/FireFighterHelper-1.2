import datetime
import os
import sys
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend", "scripts")))
import cleanup_old_kdr_incidents as cleanup  # noqa: E402


class TestCleanupOldKdrIncidents(unittest.TestCase):
    def setUp(self) -> None:
        self.now_dt = datetime.datetime(2026, 12, 27, 12, 0, 0, tzinfo=datetime.timezone.utc)
        self.now_ms = int(self.now_dt.timestamp() * 1000)

    def test_parse_timestamp_formats(self) -> None:
        self.assertEqual(cleanup.parse_timestamp_ms(self.now_ms), self.now_ms)
        self.assertEqual(cleanup.parse_timestamp_ms(self.now_ms // 1000), self.now_ms)
        self.assertEqual(cleanup.parse_timestamp_ms("2026-12-27T12:00:00.000Z"), self.now_ms)
        self.assertEqual(cleanup.parse_timestamp_ms("2026-12-27T12:00:00+00:00"), self.now_ms)
        self.assertIsNone(cleanup.parse_timestamp_ms(""))
        self.assertIsNone(cleanup.parse_timestamp_ms(None))
        self.assertIsNone(cleanup.parse_timestamp_ms("not-a-date"))

    def test_find_expired_incidents_handles_3_level_and_legacy_2_level(self) -> None:
        day_ms = 24 * 60 * 60 * 1000
        old_iso = (self.now_dt - datetime.timedelta(days=181)).isoformat().replace("+00:00", "Z")
        fresh_iso = (self.now_dt - datetime.timedelta(days=10)).isoformat().replace("+00:00", "Z")
        border_iso = (self.now_dt - datetime.timedelta(days=180)).isoformat().replace("+00:00", "Z")

        tree = {
            "SKKP-433-10": {
                "433-21": {
                    "INC-OLD": {"incidentId": "INC-OLD", "updatedAt": old_iso, "createdAt": self.now_ms - 200 * day_ms},
                    "INC-FRESH": {"incidentId": "INC-FRESH", "updatedAt": fresh_iso, "createdAt": self.now_ms - 200 * day_ms},
                    "INC-BORDER": {"incidentId": "INC-BORDER", "updatedAt": border_iso},
                    "INC-NODATE": {"incidentId": "INC-NODATE", "opis": "brak daty"},
                }
            },
            "legacy-kdr-id": {
                "INC-LEGACY-OLD": {"incidentId": "INC-LEGACY-OLD", "createdAt": self.now_ms - 220 * day_ms},
            },
        }

        expired, total, missing = cleanup.find_expired_incident_paths(
            tree, now_ms=self.now_ms, retention_days=180
        )
        self.assertEqual(total, 5)
        self.assertEqual(missing, 1)
        self.assertEqual(
            sorted(expired),
            sorted([
                "SKKP-433-10/433-21/INC-OLD",
                "legacy-kdr-id/INC-LEGACY-OLD",
            ]),
        )

    def test_empty_tree(self) -> None:
        expired, total, missing = cleanup.find_expired_incident_paths(None, now_ms=self.now_ms)
        self.assertEqual((expired, total, missing), ([], 0, 0))

    def test_find_expired_kdr_share_codes(self) -> None:
        shares = {
            "482915": {
                "incidentId": "INC-ACTIVE",
                "expiresAt": self.now_ms + 30 * 60 * 1000,
            },
            "111222": {
                "incidentId": "INC-EXPIRED",
                "expiresAt": self.now_ms - 1,
            },
            "333444": {
                "incidentId": "INC-EXACT-NOW",
                "expiresAt": self.now_ms,
            },
            "555666": {
                "incidentId": "INC-NO-EXPIRES-OLD",
                "updatedAt": self.now_ms - 25 * 60 * 60 * 1000,
            },
            "777888": {
                "incidentId": "INC-NO-EXPIRES-FRESH",
                "updatedAt": self.now_ms - 10 * 60 * 1000,
            },
        }
        expired_codes, total = cleanup.find_expired_kdr_share_codes(shares, now_ms=self.now_ms)
        self.assertEqual(total, 5)
        self.assertEqual(sorted(expired_codes), ["111222", "333444", "555666"])
        self.assertEqual(cleanup.find_expired_kdr_share_codes(None, now_ms=self.now_ms), ([], 0))


if __name__ == "__main__":
    unittest.main()
