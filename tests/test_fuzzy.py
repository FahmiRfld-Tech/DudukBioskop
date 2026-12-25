import unittest, math
from fuzzy import HALLS, PROFILES, trap, fuzzy_score, consequences, seat_coordinates, geometry_metrics, evaluate_hall, evaluate_seat
from fastapi.testclient import TestClient
from main import app

class FuzzyTests(unittest.TestCase):
    def test_membership(self):
        self.assertEqual(trap(0,0,0,9,22),1)
        self.assertEqual(trap(9,0,0,9,22),1)
        self.assertAlmostEqual(trap(15.5,0,0,9,22),.5)
        self.assertEqual(trap(22,0,0,9,22),0)
        self.assertEqual(trap(90,30,46,90,90),1)
    def test_rulebase(self):
        rules=[consequences(s,h,v) for s in ['kecil','ideal','besar'] for h in ['tengah','miring','ekstrem'] for v in ['rendah','sedang','tinggi']]
        self.assertEqual(len(rules),27)
        self.assertEqual(consequences('ideal','tengah','rendah'),'sangat_baik')
        self.assertEqual(consequences('besar','ekstrem','tinggi'),'rendah')
    def test_expected_order_each_profile(self):
        for p in PROFILES.values():
            t=p['target']
            with self.subTest(p=p['label']):
                good=fuzzy_score(t,0,0,t)['score']
                for metrics in [(t+27,0,0),(t,60,0),(t,0,60),(t+27,60,60)]:
                    self.assertGreater(good,fuzzy_score(*metrics,t)['score'])
    def test_centroid(self):
        d=fuzzy_score(40,0,0,40)
        self.assertAlmostEqual(d['score'],sum(i*v for i,v in enumerate(d['aggregate']))/sum(d['aggregate']),places=2)
        self.assertEqual(d['strengths']['sangat_baik'],1)
    def test_invalid(self):
        for args in [(-1,0,0,40),(40,100,0,40),(40,0,92,40),(40,0,0,100)]:
            with self.assertRaises(ValueError):fuzzy_score(*args)
    def test_geometry(self):
        for h in HALLS.values():
            for row in range(h['rows']):
                for c in range(h['cols']//2):
                    a=geometry_metrics(h,*seat_coordinates(h,row,c))
                    b=geometry_metrics(h,*seat_coordinates(h,row,h['cols']-1-c))
                    self.assertEqual(a,b)
            self.assertLess(seat_coordinates(h,0,0)[2],seat_coordinates(h,h['rows']-1,0)[2])
    def test_all_scenario_data(self):
        for h in HALLS:
            for p in PROFILES:
                d=evaluate_hall(h,p)
                self.assertEqual(len(d['seats']),d['hall']['rows']*d['hall']['cols'])
                self.assertEqual(len({s['id'] for s in d['seats']}),len(d['seats']))
                self.assertTrue(all(0<=s['score']<=100 for s in d['seats']))
                self.assertTrue(all(not s['occupied'] for s in d['recommendations']))
                scores=[s['score'] for s in d['recommendations']]
                self.assertEqual(scores,sorted(scores,reverse=True))
                self.assertAlmostEqual(max(s['score'] for s in d['seats'] if not s['occupied']),scores[0])
                for s in d['recommendations']:
                    self.assertEqual(s['score'],evaluate_seat(h,p,s['id'])['score'])
    def test_profiles_change_recommendations(self):
        for h in HALLS:
            self.assertNotEqual(evaluate_hall(h,'immersive')['recommendations'][0]['id'],evaluate_hall(h,'relaxed')['recommendations'][0]['id'])

    def test_occupancy_override_changes_only_availability(self):
        empty = evaluate_hall('regular', 'balanced', 0.0)
        full = evaluate_hall('regular', 'balanced', 100.0)
        self.assertEqual(empty['counts']['occupied'], 0)
        self.assertEqual(empty['counts']['available'], 160)
        self.assertEqual(len(empty['recommendations']), 5)
        self.assertEqual(full['counts']['occupied'], 160)
        self.assertEqual(full['counts']['available'], 0)
        self.assertEqual(full['recommendations'], [])
        # The Fuzzy score itself is independent of the occupancy scenario.
        seat_empty = next(s for s in empty['seats'] if s['id'] == 'J8')
        seat_full = next(s for s in full['seats'] if s['id'] == 'J8')
        self.assertEqual(seat_empty['score'], seat_full['score'])
    def test_api(self):
        c=TestClient(app)
        self.assertEqual(c.get('/api/health').status_code,200)
        self.assertEqual(c.get('/').status_code,200)
        self.assertIn('DudukBioskop',c.get('/').text)
        self.assertEqual(c.get('/api/recommend?hall=wrong').status_code,422)
        self.assertEqual(c.get('/api/recommend?occupancy_scenario=unknown').status_code,422)
        self.assertEqual(c.get('/api/seat/Z99').status_code,404)
        d=c.get('/api/recommend?hall=grand&profile=relaxed').json()
        self.assertEqual(d['counts']['total'],300)
        detail=c.get('/api/seat/'+d['recommendations'][0]['id']+'?hall=grand&profile=relaxed').json()
        self.assertEqual(detail['score'],d['recommendations'][0]['score'])
        self.assertEqual(len(detail['aggregate']),101)
if __name__ == '__main__': unittest.main()
