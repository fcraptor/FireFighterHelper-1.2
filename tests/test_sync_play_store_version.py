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


if __name__ == "__main__":
    unittest.main()
