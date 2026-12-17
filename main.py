from pathlib import Path
from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from fuzzy import HALLS, PROFILES, evaluate_hall, evaluate_seat
import json

app=FastAPI(title="DudukBioskop API", version="1.0.0", description="Simulasi rekomendasi kursi bioskop menggunakan Sistem Fuzzy Mamdani.")
ROOT=Path(__file__).resolve().parent
@app.get("/api/health")
def health():
    return {"status":"ok","algorithm":"Mamdani","version":"1.0.0"}
@app.get("/api/halls")
def halls():
    return {"halls":list(HALLS.values()),"profiles":PROFILES}
@app.get("/api/recommend")
def recommend(hall:str=Query("regular"), profile:str=Query("balanced")):
    if hall not in HALLS or profile not in PROFILES:
        raise HTTPException(422,"Studio atau profil tidak valid")
    return evaluate_hall(hall,profile)
@app.get("/api/seat/{seat_id}")
def seat_detail(seat_id:str, hall:str=Query("regular"), profile:str=Query("balanced")):
    if hall not in HALLS or profile not in PROFILES:
        raise HTTPException(422,"Studio atau profil tidak valid")
    try: return evaluate_seat(hall,profile,seat_id)
    except KeyError: raise HTTPException(404,"Kursi tidak ditemukan")
@app.get("/api/experiments")
def experiments():
    path=ROOT/"experiments"/"results.json"
    if not path.exists(): raise HTTPException(404,"Hasil pengujian belum dijalankan")
    return json.loads(path.read_text(encoding="utf-8"))

app.mount("/", StaticFiles(directory="public", html=True), name="frontend")
