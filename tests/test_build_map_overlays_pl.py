import unittest

from backend.scripts import build_map_overlays_pl as builder


class BuildMapOverlaysPlTests(unittest.TestCase):
    def test_all_16_voivodeships_defined_with_unique_slugs(self):
        self.assertEqual(len(builder.VOIVODESHIPS), 16)
        slugs = [slug for slug, _ in builder.VOIVODESHIPS]
        self.assertEqual(len(set(slugs)), 16)
        self.assertIn("slaskie", slugs)
        self.assertIn("mazowieckie", slugs)
        self.assertIn("zachodniopomorskie", slugs)

    def test_geofabrik_url_format(self):
        self.assertEqual(
            builder.get_geofabrik_pbf_url("slaskie"),
            "https://download.geofabrik.de/europe/poland/slaskie-latest.osm.pbf",
        )

    def test_prune_tags_keeps_only_allowed_non_empty_strings(self):
        raw = {
            "defibrillator:location:pl": "  Przy wejściu  ",
            "access": "yes",
            "opening_hours": "   ",
            "irrelevant_tag": "drop me",
        }
        pruned = builder.prune_tags(raw, builder.AED_TAG_KEYS)
        self.assertEqual(
            pruned,
            {
                "defibrillator:location:pl": "Przy wejściu",
                "access": "yes",
            },
        )

    def test_compute_centroid(self):
        self.assertIsNone(builder.compute_centroid([]))
        self.assertEqual(
            builder.compute_centroid([(50.0, 19.0), (50.2, 19.4)]),
            (50.1, 19.2),
        )

    def test_build_overlay_document_structure(self):
        doc = builder.build_overlay_document(
            slug="slaskie",
            display_name="Województwo śląskie",
            kind="aed",
            items=[{"id": "aed-node-1", "lat": 50.25, "lng": 19.02, "tags": {}}],
            generated_at="2027-01-01T00:00:00Z",
        )
        self.assertEqual(doc["voivodeship"], "slaskie")
        self.assertEqual(doc["kind"], "aed")
        self.assertEqual(doc["count"], 1)
        self.assertEqual(len(doc["items"]), 1)


if __name__ == "__main__":
    unittest.main()
