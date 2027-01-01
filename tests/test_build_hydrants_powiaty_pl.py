import unittest

from backend.scripts import build_hydrants_powiaty_pl as builder


class BuildHydrantsPowiatyPlTests(unittest.TestCase):
    def test_powiat_index_maps_all_380_counties_to_16_voivodeships(self):
        powiats = builder.load_powiat_index()
        self.assertEqual(len(powiats), 380)
        grouped = builder.group_powiats_by_voivodeship(powiats)
        self.assertEqual(len(grouped), 16)
        self.assertEqual(sum(len(v) for v in grouped.values()), 380)

    def test_normalize_teryt4_handles_4_and_7_digit_codes(self):
        self.assertEqual(builder.normalize_teryt4("2461"), "2461")
        self.assertEqual(builder.normalize_teryt4("2461011"), "2461")
        self.assertEqual(builder.normalize_teryt4(" 0661 "), "0661")
        self.assertIsNone(builder.normalize_teryt4("12"))
        self.assertIsNone(builder.normalize_teryt4(None))

    def test_match_boundary_to_powiat_prefers_teryt_and_falls_back_to_name(self):
        slaskie = builder.group_powiats_by_voivodeship(builder.load_powiat_index())["24"]
        # Match by 4-digit and 7-digit TERYT
        self.assertEqual(builder.match_boundary_to_powiat("2461", "Bielsko-Biała", slaskie), "2461")
        self.assertEqual(builder.match_boundary_to_powiat("2461011", "Bielsko-Biała", slaskie), "2461")
        # Fallback match by Polish name without TERYT
        self.assertEqual(builder.match_boundary_to_powiat(None, "powiat żywiecki", slaskie), "2417")
        self.assertEqual(builder.match_boundary_to_powiat(None, "Bytom", slaskie), "2462")

    def test_build_hydrant_feature_and_geojson_format(self):
        feature = builder.build_hydrant_feature(
            osm_id=987654,
            lat=50.2512345,
            lng=19.0234567,
            tags={
                "fire_hydrant:type": "pillar",
                "fire_hydrant:diameter": "80",
                "unrelated": "drop",
            },
        )
        self.assertEqual(feature["type"], "Feature")
        self.assertEqual(feature["id"], "osm-987654")
        self.assertEqual(feature["geometry"]["type"], "Point")
        self.assertEqual(feature["geometry"]["coordinates"], [19.023457, 50.251235])
        self.assertEqual(
            feature["properties"],
            {"fire_hydrant:type": "pillar", "fire_hydrant:diameter": "80"},
        )

        fc = builder.build_powiat_geojson(
            {"teryt": "2461", "displayName": "powiat Bielsko-Biała"},
            [feature],
            "2027-01-01T03:00:00Z",
        )
        self.assertEqual(fc["type"], "FeatureCollection")
        self.assertEqual(fc["count"], 1)
        self.assertEqual(len(fc["features"]), 1)


if __name__ == "__main__":
    unittest.main()
