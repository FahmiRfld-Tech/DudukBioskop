"""Reproducible computational evaluation; no human comfort labels are claimed."""
from pathlib import Path
import sys, json, csv, statistics
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from fuzzy import HALLS, PROFILES, evaluate_hall, fuzzy_score, evaluate_seat, geometry_metrics, seat_coordinates

ROOT=Path(__file__).resolve().parent
scenarios=[];checks=[]; rows=[]
def record(name,passed,detail):
    checks.append({"name":name,"passed":bool(passed),"detail":detail})
for h in HALLS:
    for p in PROFILES:
        d=evaluate_hall(h,p)
        free=[s for s in d['seats'] if not s['occupied']]
        best=d['recommendations'][0]
        scenarios.append({"hall":h,"profile":p,"total":len(d['seats']),"available":len(free),"best_seat":best['id'],"best_score":best['score'],"mean_available":round(statistics.mean(s['score'] for s in free),4)})
        for s in d['seats']:rows.append({"hall":h,"profile":p,**s})
        record(f"Ranking {h}/{p}", all(not s['occupied'] for s in d['recommendations']) and best['score']==max(s['score'] for s in free) and all(0<=s['score']<=100 for s in d['seats']),f"{len(d['seats'])} kursi; kursi terisi dikecualikan, skor 0–100; TOP 1 benar")
for p,pr in PROFILES.items():
    t=pr['target']
    base=fuzzy_score(t,0,0,t)['score']
    for label,args in [('layar terlalu besar',(t+27,0,0)),('horizontal ekstrem',(t,60,0)),('vertikal ekstrem',(t,0,60)),('kombinasi buruk',(t+27,60,60))]:
        alternative=fuzzy_score(*args,t)['score']
        record(f"{p}: {label}",base>alternative,f"Ideal {base:.2f} > alternatif {alternative:.2f}")
for h in HALLS:
    hall=HALLS[h]
    total=0;failed=0
    for r in range(hall['rows']):
        for c in range(hall['cols']//2):
            total+=1
            a=geometry_metrics(hall,*seat_coordinates(hall,r,c));b=geometry_metrics(hall,*seat_coordinates(hall,r,hall['cols']-1-c))
            failed+=a!=b
    record(f"Simetri geometri {h}",failed==0,f"{total} pasang posisi simetris, {failed} perbedaan")
    a=evaluate_hall(h,'immersive')['recommendations'][0]['id'];b=evaluate_hall(h,'relaxed')['recommendations'][0]['id']
    record(f"Personalisasi {h}",a!=b,f"Imersif {a}; Santai {b}")
grid_count=0;all_finite=True
for p in PROFILES.values():
    for span in [0,12,28,40,52,80,120,180]:
        for horiz in [0,9,17,23,34,45,90]:
            for vert in [0,9,16,25,35,45,90]:
                grid_count+=1
                score=fuzzy_score(span,horiz,vert,p['target'])['score']
                all_finite &= 0<=score<=100
record("Cakupan semesta input",all_finite,f"{grid_count} kombinasi grid; skor terdefinisi dan berada dalam rentang")
out={"description":"Pengujian deterministik Fuzzy Mamdani pada 3 auditorium virtual dan 3 profil. Tidak menggunakan data survei atau klaim akurasi manusia. Skor merupakan keluaran inferensi; pemeriksaan menilai sifat logis dan implementasi.","scenarios":scenarios,"checks":checks,"checks_total":len(checks),"checks_passed":sum(c["passed"] for c in checks),"evaluated_seat_profile_pairs":len(rows)}
(ROOT/'results.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n")
with (ROOT/"seat_evaluations.csv").open("w",encoding="utf-8",newline="") as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]));writer.writeheader();writer.writerows(rows)
print(json.dumps({"checks":out["checks_total"],"passed":out["checks_passed"],"seat_profile_pairs":len(rows),"grid_combinations":grid_count},indent=2))
assert out["checks_passed"]==out["checks_total"]
