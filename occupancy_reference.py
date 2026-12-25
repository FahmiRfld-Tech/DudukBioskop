"""Build a compact occupancy benchmark from the Kaggle Cinema Tickets CSV.

The source dataset describes screening-level ticket sales and occupancy. It does
not contain seat IDs or seat coordinates. Occupancy percentiles are therefore
used only to set simulated seat availability, not as labels for seat comfort.
"""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
DEFAULT_CSV_PATH = ROOT / "data" / "cinemaTicket_Ref.csv"
DEFAULT_REFERENCE_PATH = ROOT / "data" / "occupancy_reference.json"
SOURCE_URL = "https://www.kaggle.com/datasets/arashnic/cinema-ticket"


def _number(value: Any) -> float | None:
    if value is None or str(value).strip() == "":
        return None
    try:
        result = float(str(value).strip())
    except (TypeError, ValueError):
        return None
    return result if math.isfinite(result) else None


def _quantile(sorted_values: list[float], probability: float) -> float:
    """Linear-interpolated quantile, equivalent to the common Type-7 method."""
    if not sorted_values:
        raise ValueError("Daftar nilai kuantil kosong")
    if not 0 <= probability <= 1:
        raise ValueError("Probabilitas kuantil harus berada pada 0 sampai 1")
    position = (len(sorted_values) - 1) * probability
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return sorted_values[lower]
    fraction = position - lower
    return sorted_values[lower] * (1 - fraction) + sorted_values[upper] * fraction


def build_occupancy_reference(csv_path: str | Path = DEFAULT_CSV_PATH) -> dict[str, Any]:
    """Clean capacity/occu_perc and calculate Q1, median, and Q3 occupancy."""
    source_path = Path(csv_path)
    if not source_path.is_file():
        raise FileNotFoundError(
            f"File dataset tidak ditemukan: {source_path}. "
            "Letakkan cinemaTicket_Ref.csv di folder data/."
        )

    occupancies: list[float] = []
    capacities: list[float] = []
    rows_read = 0
    excluded_missing = 0
    excluded_invalid = 0

    with source_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames:
            raise ValueError("CSV tidak memiliki header")
        available_columns = {name.strip().lower() for name in reader.fieldnames}
        required = {"capacity", "occu_perc"}
        missing_columns = required - available_columns
        if missing_columns:
            raise ValueError(
                "Kolom wajib tidak ditemukan: " + ", ".join(sorted(missing_columns))
            )

        for raw_row in reader:
            rows_read += 1
            row = {
                str(key).strip().lower(): value
                for key, value in raw_row.items()
                if key is not None
            }
            capacity = _number(row.get("capacity"))
            occupancy = _number(row.get("occu_perc"))

            if capacity is None or occupancy is None:
                excluded_missing += 1
                continue
            if capacity <= 0 or not 0 <= occupancy <= 100:
                excluded_invalid += 1
                continue

            capacities.append(capacity)
            occupancies.append(occupancy)

    if not occupancies:
        raise ValueError(
            "Tidak ada baris valid. Pastikan capacity > 0 dan occu_perc berada "
            "pada rentang 0 sampai 100."
        )

    occupancies.sort()
    capacities.sort()
    q1 = _quantile(occupancies, 0.25)
    median = _quantile(occupancies, 0.50)
    q3 = _quantile(occupancies, 0.75)

    return {
        "source": "Kaggle - Cinema Tickets (arashnic)",
        "source_url": SOURCE_URL,
        "source_file": source_path.name,
        "rows_read": rows_read,
        "valid_rows": len(occupancies),
        "excluded_missing": excluded_missing,
        "excluded_invalid": excluded_invalid,
        "capacity_median": round(_quantile(capacities, 0.50), 4),
        "occupancy_min": round(occupancies[0], 4),
        "occupancy_max": round(occupancies[-1], 4),
        "scenarios": {
            "low": {
                "label": "Rendah (Q1)",
                "quantile": 0.25,
                "occupancy_percent": round(q1, 4),
            },
            "medium": {
                "label": "Sedang (Median)",
                "quantile": 0.50,
                "occupancy_percent": round(median, 4),
            },
            "high": {
                "label": "Tinggi (Q3)",
                "quantile": 0.75,
                "occupancy_percent": round(q3, 4),
            },
        },
        "note": (
            "Persentil occu_perc dipakai sebagai tingkat okupansi untuk "
            "simulasi ketersediaan kursi. Dataset tidak memuat nomor kursi, "
            "koordinat kursi, atau label kenyamanan."
        ),
    }


def save_occupancy_reference(
    csv_path: str | Path = DEFAULT_CSV_PATH,
    output_path: str | Path = DEFAULT_REFERENCE_PATH,
) -> dict[str, Any]:
    result = build_occupancy_reference(csv_path)
    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return result


def load_occupancy_reference(
    path: str | Path = DEFAULT_REFERENCE_PATH,
) -> dict[str, Any]:
    reference_path = Path(path)
    if not reference_path.is_file():
        raise FileNotFoundError(
            "Referensi okupansi belum dibuat. Jalankan "
            "python scripts/build_occupancy_reference.py terlebih dahulu."
        )
    data = json.loads(reference_path.read_text(encoding="utf-8"))
    if not isinstance(data.get("scenarios"), dict):
        raise ValueError("Format occupancy_reference.json tidak valid")
    for scenario in ("low", "medium", "high"):
        value = data["scenarios"].get(scenario, {}).get("occupancy_percent")
        if not isinstance(value, (int, float)) or not 0 <= value <= 100:
            raise ValueError(f"Nilai okupansi skenario {scenario} tidak valid")
    return data
