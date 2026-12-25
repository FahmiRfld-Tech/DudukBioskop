import csv
import tempfile
import unittest
from pathlib import Path

from occupancy_reference import build_occupancy_reference


class OccupancyReferenceTests(unittest.TestCase):
    def test_quartiles_are_calculated_from_valid_rows(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "sample.csv"
            with source.open("w", newline="", encoding="utf-8") as handle:
                writer = csv.DictWriter(handle, fieldnames=["capacity", "occu_perc"])
                writer.writeheader()
                for capacity, occupancy in [(100, 10), (100, 20), (100, 40), (100, 80)]:
                    writer.writerow({"capacity": capacity, "occu_perc": occupancy})

            result = build_occupancy_reference(source)

            self.assertEqual(result["valid_rows"], 4)
            self.assertEqual(result["scenarios"]["low"]["occupancy_percent"], 17.5)
            self.assertEqual(result["scenarios"]["medium"]["occupancy_percent"], 30.0)
            self.assertEqual(result["scenarios"]["high"]["occupancy_percent"], 50.0)

    def test_invalid_rows_are_excluded(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "sample.csv"
            source.write_text(
                "capacity,occu_perc\n100,25\n0,40\n100,120\n,50\n",
                encoding="utf-8",
            )
            result = build_occupancy_reference(source)
            self.assertEqual(result["valid_rows"], 1)
            self.assertEqual(result["excluded_invalid"], 2)
            self.assertEqual(result["excluded_missing"], 1)

    def test_missing_required_column_raises_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "sample.csv"
            source.write_text("capacity,tickets_sold\n100,50\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                build_occupancy_reference(source)


if __name__ == "__main__":
    unittest.main()
