"""Create data/occupancy_reference.json from the downloaded Kaggle CSV."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from occupancy_reference import (  # noqa: E402
    DEFAULT_CSV_PATH,
    DEFAULT_REFERENCE_PATH,
    save_occupancy_reference,
)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Menghitung Q1, median, dan Q3 dari kolom occu_perc."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_CSV_PATH,
        help="Lokasi file cinemaTicket_Ref.csv",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_REFERENCE_PATH,
        help="Lokasi file JSON hasil ringkasan",
    )
    args = parser.parse_args()

    result = save_occupancy_reference(args.input, args.output)
    summary = {
        "file_output": str(args.output),
        "rows_read": result["rows_read"],
        "valid_rows": result["valid_rows"],
        "excluded_missing": result["excluded_missing"],
        "excluded_invalid": result["excluded_invalid"],
        "scenarios": result["scenarios"],
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
