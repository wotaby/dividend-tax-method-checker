#!/usr/bin/env python3
"""Python(ref_calc) と JS(calc.js) の突合。実行: python -I tests/verify_mvp.py"""
import json, os, random, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ref_calc

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = dict(gross=0, otherIncome=0, deductions=0, stockDiv=0, fundDiv=0, foreignDiv=0, foreignTax=0, loss=0,
            nhiOn=False, nhiRateX10=100, nhiCap=1090000, depOn=False, depLoss=0)

# 設計書 T01〜T06 の期待値 (A, B, C, best, gain)
T = {
    'T01': (dict(gross=4000000, deductions=576000, stockDiv=300000), (60945, 6285, 60945, 'B', 54660)),
    'T02': (dict(otherIncome=5500000, deductions=800000, nhiOn=True, stockDiv=300000), (60945, 82230, 90945, 'A', 0)),
    'T03': (dict(gross=13500000, deductions=1944000, stockDiv=500000), (101575, 151985, 101575, 'A', 0)),
    'T04': (dict(gross=6000000, deductions=864000, stockDiv=400000, loss=500000), (81260, 28800, 0, 'C', 81260)),
    'T05': (dict(gross=6000000, deductions=864000, foreignDiv=300000, foreignTax=30000), (60945, 45486, 44524, 'C', 16421)),
    'T06': (dict(gross=1000000, deductions=0, stockDiv=400000, depOn=True, depLoss=120000), (81260, 131800, 201260, 'A', 0)),
    'T06z': (dict(), (0, 0, 0, 'A', 0)),
}


def case(**kw):
    d = dict(BASE); d.update(kw); return d


def run_js(cases):
    out = subprocess.run(['node', os.path.join(HERE, 'run_cases.js')], input=json.dumps(cases), capture_output=True,
                         text=True, check=True, cwd=HERE).stdout
    return json.loads(out)


def main():
    cases, labels = [], []
    for k, (kw, _) in T.items(): cases.append(case(**kw)); labels.append(k)
    rnd = random.Random(106)
    boundaries = [0, 1, 740999, 741000, 2190999, 2191000, 2192999, 2193000, 2195999, 2196000, 2199999, 2200000,
                  3600000, 3600001, 6600000, 6600001, 8500000, 8500001, 4890000, 6550000, 23500000, 25000001]
    for g in boundaries:
        for dv in (0, 1, 300000, 2000000):
            cases.append(case(gross=g, deductions=int(g * 0.144), stockDiv=dv, fundDiv=dv // 2)); labels.append('b%d' % g)
    for _ in range(400):
        cases.append(case(
            gross=rnd.choice([0, rnd.randint(0, 30000000)]), otherIncome=rnd.choice([0, rnd.randint(-500000, 15000000)]),
            deductions=rnd.randint(0, 3000000), stockDiv=rnd.choice([0, rnd.randint(0, 8000000)]),
            fundDiv=rnd.choice([0, rnd.randint(0, 4000000)]), foreignDiv=rnd.choice([0, rnd.randint(0, 5000000)]),
            foreignTax=rnd.choice([0, rnd.randint(0, 600000)]), loss=rnd.choice([0, rnd.randint(0, 6000000)]),
            nhiOn=rnd.random() < .5, nhiRateX10=rnd.choice([60, 100, 123, 155]), nhiCap=rnd.choice([1090000, 50000, 0]),
            depOn=rnd.random() < .3, depLoss=rnd.choice([0, 120000, 380000])))
        labels.append('rand')
    js = run_js(cases)
    mism = fail = ok = 0
    for lab, c, j in zip(labels, cases, js):
        p = ref_calc.calc(c)
        same = all(p[k] == j[k] for k in ('A', 'B', 'C', 'best', 'gain'))
        if same: ok += 1
        else:
            mism += 1; print('MISMATCH', lab, c, p, j)
    for k, (_, exp) in T.items():
        r = ref_calc.calc(case(**T[k][0])); got = (r['A'], r['B'], r['C'], r['best'], r['gain'])
        j = js[labels.index(k)]; gj = (j['A'], j['B'], j['C'], j['best'], j['gain'])
        for name, g in (('py', got), ('js', gj)):
            if g == exp: ok += 1
            else: fail += 1; print('FAIL', k, name, g, 'expected', exp)
    print('cases=%d, mismatches=%d, PASS=%d, FAIL=%d' % (len(cases), mism, ok, fail))
    sys.exit(0 if mism == 0 and fail == 0 else 1)


if __name__ == '__main__':
    main()
