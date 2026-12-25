from pathlib import Path
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from fuzzy import HALLS, PROFILES, evaluate_hall, evaluate_seat
from evaluation_results import RESULTS
from occupancy_reference import load_occupancy_reference

app=FastAPI(title="DudukBioskop API", version="1.0.0", description="Simulasi rekomendasi kursi bioskop menggunakan Sistem Fuzzy Mamdani.")
ROOT=Path(__file__).resolve().parent
@app.get("/api/health")
def health():
    return {"status":"ok","algorithm":"Mamdani","version":"1.0.0"}
@app.get("/api/halls")
def halls():
    return {"halls":list(HALLS.values()),"profiles":PROFILES}
def occupancy_scenario_value(scenario: str | None):
    if scenario is None:
        return None, None
    if scenario not in ("low", "medium", "high"):
        raise HTTPException(422, "Skenario okupansi harus low, medium, atau high")
    try:
        reference = load_occupancy_reference()
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(503, str(exc))
    item = reference["scenarios"][scenario]
    return float(item["occupancy_percent"]), {
        "scenario": scenario,
        "label": item["label"],
        "occupancy_percent": item["occupancy_percent"],
        "source": reference["source"],
        "source_url": reference["source_url"],
        "valid_rows": reference["valid_rows"],
    }

@app.get("/api/occupancy-reference")
def occupancy_reference():
    try:
        return load_occupancy_reference()
    except (FileNotFoundError, ValueError) as exc:
        raise HTTPException(503, str(exc))

@app.get("/api/recommend")
def recommend(
    hall:str=Query("regular"),
    profile:str=Query("balanced"),
    occupancy_scenario:str|None=Query(None, description="low, medium, or high; derived from Kaggle occu_perc quartiles"),
):
    if hall not in HALLS or profile not in PROFILES:
        raise HTTPException(422,"Studio atau profil tidak valid")
    occupancy_percent, benchmark = occupancy_scenario_value(occupancy_scenario)
    result = evaluate_hall(hall,profile,occupancy_percent)
    return {**result, **({"occupancy_benchmark": benchmark} if benchmark else {})}

@app.get("/api/seat/{seat_id}")
def seat_detail(
    seat_id:str,
    hall:str=Query("regular"),
    profile:str=Query("balanced"),
    occupancy_scenario:str|None=Query(None),
):
    if hall not in HALLS or profile not in PROFILES:
        raise HTTPException(422,"Studio atau profil tidak valid")
    occupancy_percent, benchmark = occupancy_scenario_value(occupancy_scenario)
    try:
        result = evaluate_seat(hall,profile,seat_id,occupancy_percent)
        return {**result, **({"occupancy_benchmark": benchmark} if benchmark else {})}
    except KeyError:
        raise HTTPException(404,"Kursi tidak ditemukan")
@app.get("/api/experiments")
def experiments():
    return RESULTS

# Vercel serves public/ from CDN and may omit it from the function bundle.
# The local application still serves the same static assets.
if (ROOT / "public").is_dir():
    app.mount("/", StaticFiles(directory=str(ROOT / "public"), html=True), name="frontend")
