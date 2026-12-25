"""Transparent Mamdani inference for cinema seat recommendations.

All thresholds are project design assumptions, not medical/cinema standards.
No training, external AI service, or viewer data is required.
"""
from __future__ import annotations
from math import atan2, degrees, hypot
from functools import lru_cache

PROFILES = {
    "balanced": {"label": "Seimbang", "target": 40, "description": "Ukuran layar dan posisi pandang seimbang"},
    "immersive": {"label": "Imersif", "target": 52, "description": "Memprioritaskan layar yang memenuhi pandangan"},
    "relaxed": {"label": "Santai", "target": 31, "description": "Memprioritaskan tampilan layar yang lebih kecil"},
}
HALLS = {
    "intimate": {"id":"intimate","name":"Studio 01","label":"Intimate", "rows":8,"cols":10,
        "screen_w":8.8,"screen_h":3.8,"screen_bottom":1.9,"first_distance":4.2,"pitch":1.05,"seat_pitch":.72,"aisle":1.05,"riser":.25,"eye_height":1.17,"occupied_rate":.15},
    "regular": {"id":"regular","name":"Studio 02","label":"Regular", "rows":10,"cols":16,
        "screen_w":12.0,"screen_h":5.1,"screen_bottom":2.1,"first_distance":5.4,"pitch":1.12,"seat_pitch":.73,"aisle":1.2,"riser":.29,"eye_height":1.17,"occupied_rate":.17},
    "grand": {"id":"grand","name":"Studio 03","label":"Grand", "rows":15,"cols":20,
        "screen_w":17.0,"screen_h":7.2,"screen_bottom":2.4,"first_distance":7.4,"pitch":1.15,"seat_pitch":.74,"aisle":1.35,"riser":.32,"eye_height":1.17,"occupied_rate":.16},
}
OUTPUTS = ("rendah", "cukup", "baik", "sangat_baik")
# Consequents defined on the universe 0..100.
OUTPUT_SETS = {
    "rendah": (0, 0, 18, 40),
    "cukup": (24, 45, 45, 65),
    "baik": (50, 70, 70, 87),
    "sangat_baik": (73, 91, 100, 100),
}
UNIVERSE = tuple(range(101))

def trap(x: float, a: float, b: float, c: float, d: float) -> float:
    """Trapezoidal membership, including left/right shoulder or triangle."""
    if a <= x <= d:
        if b <= x <= c:
            return 1.0
        if x < b:
            return (x-a)/(b-a) if b > a else 1.0
        if x > c:
            return (d-x)/(d-c) if d > c else 1.0
    return 0.0

def input_memberships(span: float, horizontal: float, vertical: float, target: float) -> dict:
    return {
        "layar": {
            "kecil": trap(span,0,0,target-16,target-4),
            "ideal": trap(span,target-16,target-3,target+3,target+16),
            "besar": trap(span,target+4,target+16,180,180),
        },
        "horizontal": {
            "tengah": trap(horizontal,0,0,9,22),
            "miring": trap(horizontal,10,23,30,44),
            "ekstrem": trap(horizontal,30,46,90,90),
        },
        "vertikal": {
            "rendah": trap(vertical,0,0,9,20),
            "sedang": trap(vertical,10,21,26,39),
            "tinggi": trap(vertical,27,40,90,90),
        }
    }

def consequences(size: str, horizontal: str, vertical: str) -> str:
    # Complete 3×3×3 base. Penalties encode heuristic expert rules.
    penalty = (0 if size == "ideal" else 1) + {"tengah":0,"miring":1,"ekstrem":2}[horizontal] + {"rendah":0,"sedang":1,"tinggi":2}[vertical]
    return "sangat_baik" if penalty==0 else "baik" if penalty==1 else "cukup" if penalty==2 else "rendah"

def fuzzy_score(span: float, horizontal: float, vertical: float, target: float=40) -> dict:
    if not (0 <= span <= 180 and 0 <= horizontal <= 90 and 0 <= vertical <= 90 and 25 <= target <= 70):
        raise ValueError("Parameter di luar semesta fuzzy")
    memberships = input_memberships(span,horizontal,vertical,target)
    strengths={key:0.0 for key in OUTPUTS}
    rules=[]
    for s,sv in memberships["layar"].items():
        for h,hv in memberships["horizontal"].items():
            for v,vv in memberships["vertikal"].items():
                firing=min(sv,hv,vv)
                output=consequences(s,h,v)
                strengths[output]=max(strengths[output],firing)
                if firing>0:
                    rules.append({"layar":s,"horizontal":h,"vertikal":v,"output":output,"strength":round(firing,4)})
    # Mamdani clipping (min), max aggregation, discrete centroid.
    aggregate=[max(min(strengths[k],trap(z,*OUTPUT_SETS[k])) for k in OUTPUTS) for z in UNIVERSE]
    denominator=sum(aggregate)
    if denominator<=0: raise ValueError("Tidak ada aturan aktif")
    score=sum(z*m for z,m in zip(UNIVERSE,aggregate))/denominator
    rules.sort(key=lambda x:x["strength"],reverse=True)
    return {"score":round(score,2), "memberships":{k:{n:round(val,4) for n,val in v.items()} for k,v in memberships.items()},
        "strengths":{k:round(v,4) for k,v in strengths.items()},"rules":rules,
        "aggregate":[round(v,4) for v in aggregate],
        "category":"Sangat direkomendasikan" if score>=80 else "Direkomendasikan" if score>=65 else "Cukup" if score>=43 else "Kurang direkomendasikan"}

def seat_coordinates(hall:dict, row:int, col:int) -> tuple[float,float,float]:
    # Symmetric aisle between seat blocks; metres and row 0 nearest screen.
    offset=(col-(hall["cols"]-1)/2)*hall["seat_pitch"]
    offset+=hall["aisle"]/2 * (-1 if col<hall["cols"]/2 else 1)
    return (offset, hall["eye_height"]+row*hall["riser"], hall["first_distance"]+row*hall["pitch"])

def geometry_metrics(hall:dict, x:float, y:float, z:float) -> dict:
    half=hall["screen_w"]/2
    span=degrees(atan2(half-x,z)-atan2(-half-x,z))
    off_axis=degrees(atan2(abs(x),z))
    center_y=hall["screen_bottom"]+hall["screen_h"]/2
    gaze=degrees(atan2(abs(center_y-y),hypot(x,z)))
    return {"distance":round(hypot(x,z),3),"span":round(span,3),"horizontal":round(off_axis,3),"vertical":round(gaze,3)}

def occupied(hall_id:str,row:int,col:int, occupancy_percent:float|None=None) -> bool:
    """Reproducible simulated availability; never a real booking status.

    When occupancy_percent is supplied, the Kaggle-derived scenario sets the
    simulated occupied fraction. When omitted, the original project defaults
    from HALLS are preserved for backward compatibility.
    """
    import random
    rate = HALLS[hall_id]["occupied_rate"] if occupancy_percent is None else occupancy_percent / 100
    return random.Random(f"dudukbioskop-v1-{hall_id}-{row}-{col}").random()<rate

@lru_cache(maxsize=36)
def evaluate_hall(hall_id:str,profile:str,occupancy_percent:float|None=None) -> dict:
    if occupancy_percent is not None and not 0 <= occupancy_percent <= 100:
        raise ValueError("Persentase okupansi harus berada pada rentang 0 sampai 100")
    hall=HALLS[hall_id]
    target=PROFILES[profile]["target"]
    seats=[]
    for r in range(hall["rows"]):
        for c in range(hall["cols"]):
            x,y,z=seat_coordinates(hall,r,c)
            metrics=geometry_metrics(hall,x,y,z)
            result=fuzzy_score(metrics["span"],metrics["horizontal"],metrics["vertical"],target)
            seats.append({"id":f"{chr(65+r)}{c+1}","row":r,"col":c,"x":round(x,3),"y":round(y,3),"z":round(z,3),
                **metrics,"score":result["score"],"category":result["category"],"occupied":occupied(hall_id,r,c,occupancy_percent)})
    available=sorted((s for s in seats if not s["occupied"]),key=lambda s:(-s["score"],s["horizontal"],s["id"]))
    return {"hall":hall,"profile":PROFILES[profile],"profile_id":profile,"seats":seats,"recommendations":available[:5],
        "counts":{"total":len(seats),"available":len(available),"occupied":len(seats)-len(available)},
        "occupancy_percent_requested":occupancy_percent,
        "occupancy_percent_simulated":round(100*(len(seats)-len(available))/len(seats),2) if seats else 0,
        "disclaimer":"Simulasi auditorium dan ketersediaan fiktif; okupansi dari Kaggle hanya mengatur simulasi ketersediaan, bukan status kursi bioskop nyata."}

def evaluate_seat(hall_id:str, profile:str, seat_id:str, occupancy_percent:float|None=None) -> dict:
    data=evaluate_hall(hall_id,profile,occupancy_percent)
    seat=next((s for s in data["seats"] if s["id"]==seat_id.upper()),None)
    if seat is None: raise KeyError(seat_id)
    return {"seat":seat,**fuzzy_score(seat["span"],seat["horizontal"],seat["vertical"],PROFILES[profile]["target"]),
        "output_sets":OUTPUT_SETS, "universe":UNIVERSE, "rule_count":27, "inference":"Mamdani: MIN / MAX / centroid"}
