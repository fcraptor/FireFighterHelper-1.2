import unittest
from unittest.mock import patch

from backend.scripts import sync_play_store_version as sync_mod


class SyncPlayStoreVersionTests(unittest.TestCase):
    def test_extracts_version_from_nested_af_init_array(self):
        html = """
        <script>AF_initDataCallback({key: 'ds:5', hash: '8', data: [[null, [[["1.0.20"]]]]], sideChannel: {}});</script>
        """
        candidates = sync_mod.extract_play_store_version_candidates(html)
        self.assertIn("1.0.20", candidates)

    def test_extracts_version_from_json_ld_and_tuple_fallback_without_semicolon(self):
        html_json_ld = '<script type="application/ld+json">{"@type":"MobileApplication","softwareVersion":"1.0.20"}</script>'
        self.assertEqual(
            sync_mod.extract_play_store_version_candidates(html_json_ld),
            ["1.0.20"],
        )

        html_tuple = (
            "<script>AF_initDataCallback({key: 'ds:5', data: "
            '["com.firefighter.helper", [null, "1.0.20"]]})</script>'
        )
        self.assertIn(
            "1.0.20",
            sync_mod.extract_play_store_version_candidates(html_tuple),
        )

    def test_resolve_live_play_store_version_checks_polish_store_first(self):
        calls = []

        def fake_fetch(package_name: str, hl: str = "pl", gl: str = "PL"):
            calls.append((hl, gl))
            if gl == "PL" and hl == "pl":
                return """
                <script>AF_initDataCallback({key: 'ds:5', data: [[["1.0.20"]]]});</script>
                """
            return None

        with patch.object(sync_mod, "fetch_play_store_html", side_effect=fake_fetch):
            live, candidates, fetched = sync_mod.resolve_live_play_store_version(
                package_name="com.firefighter.helper",
                published_version="1.0.17",
                target_version="1.0.20",
            )

        self.assertTrue(fetched)
        self.assertEqual(live, "1.0.20")
        self.assertIn("1.0.20", candidates)
        self.assertEqual(calls, [("pl", "PL")])

    def test_resolve_live_play_store_version_falls_back_across_locales(self):
        def fake_fetch(package_name: str, hl: str = "pl", gl: str = "PL"):
            if (hl, gl) == ("en", "PL"):
                return '<script>AF_initDataCallback({key: \'ds:5\', data: [[["1.0.19"]]]});</script>'
            return None

        with patch.object(sync_mod, "fetch_play_store_html", side_effect=fake_fetch):
            live, _, fetched = sync_mod.resolve_live_play_store_version(
                package_name="com.firefighter.helper",
                published_version="1.0.17",
                target_version="1.0.20",
            )

        self.assertTrue(fetched)
        self.assertEqual(live, "1.0.19")

    def test_extracts_updated_at_timestamp_from_ds5_field_146(self):
        html = (
            "<script>AF_initDataCallback({key: 'ds:5', data: "
            '{"145":[null,[null,"Nowosci"]],"146":[["30 gru 2026",[1798667212,86000000]]]}'
            "});</script>"
        )
        self.assertEqual(
            sync_mod.extract_play_store_updated_at(html),
            1798667212,
        )

    def test_resolve_live_release_promotes_when_timestamp_increases_and_version_omitted(self):
        html_new = (
            "<script>AF_initDataCallback({key: 'ds:5', data: "
            '{"146":[["Jan 5, 2027",[1799200000,12000000]]]}'
            "});</script>"
        )
        with patch.object(sync_mod, "fetch_play_store_html", return_value=html_new):
            live, updated_at, _, fetched, matched_by = sync_mod.resolve_live_play_store_release(
                package_name="com.firefighter.helper",
                published_version="1.0.21",
                target_version="1.0.22",
                last_known_updated_at=1798667212,
            )

        self.assertTrue(fetched)
        self.assertEqual(live, "1.0.22")
        self.assertEqual(updated_at, 1799200000)
        self.assertEqual(matched_by, "updated_at")

    def test_resolve_live_release_does_not_promote_when_timestamp_unchanged(self):
        html_same = (
            "<script>AF_initDataCallback({key: 'ds:5', data: "
            '{"146":[["Dec 30, 2026",[1798667212,86000000]]]}'
            "});</script>"
        )
        with patch.object(sync_mod, "fetch_play_store_html", return_value=html_same):
            live, updated_at, _, fetched, matched_by = sync_mod.resolve_live_play_store_release(
                package_name="com.firefighter.helper",
                published_version="1.0.21",
                target_version="1.0.22",
                last_known_updated_at=1798667212,
            )

        self.assertTrue(fetched)
        self.assertIsNone(live)
        self.assertEqual(updated_at, 1798667212)
        self.assertIsNone(matched_by)


if __name__ == "__main__":
    unittest.main()
