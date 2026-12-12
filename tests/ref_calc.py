"""独立Python実装（整数演算 / floor / ROUND_HALF_UP）。calc.js と1円単位で一致すること。"""
from decimal import Decimal, ROUND_HALF_UP

INF = 10 ** 18
BR = [(1950000, 5, 0), (3300000, 10, 97500), (6950000, 20, 427500), (9000000, 23, 636000),
      (18000000, 33, 1536000), (40000000, 40, 2796000), (INF, 45, 4796000)]


def pos(x): return x if x > 0 else 0
def f1000(x): return (x // 1000) * 1000


def sal_ded(g):
    if g <= 0: return 0
    if g < 741000: return g
    if g < 2191000: return 740000
    if g < 2193000: return g - 1451000
    if g < 2196000: return g - 1453000
    if g < 2200000: return g - 1456000
    if g <= 3600000: return g * 30 // 100 + 80000
    if g <= 6600000: return g * 20 // 100 + 440000
    if g <= 8500000: return g * 10 // 100 + 1100000
    return 1950000


def basic_it(y):
    for lim, v in ((4890000, 1040000), (6550000, 670000), (23500000, 620000), (24000000, 480000),
                   (24500000, 320000), (25000000, 160000)):
        if y <= lim: return v
    return 0


def basic_rt(y):
    for lim, v in ((24000000, 430000), (24500000, 290000), (25000000, 150000)):
        if y <= lim: return v
    return 0


def it_tax(t):
    for lim, r, d in BR:
        if t <= lim: return t * r // 100 - d


def recon(t): return t * 21 // 1000
def it_tx(inc, ded): return f1000(pos(inc - ded - basic_it(inc)))
def rt_tx(inc, ded): return f1000(pos(inc - ded - basic_rt(inc)))


def div_credit(taxable, stock, fund, r):
    over = pos(taxable - 10000000)
    so = min(stock, over)
    fo = min(fund, pos(over - so))
    return (stock - so) * r[0] // 1000 + (fund - fo) * r[1] // 1000 + so * r[2] // 1000 + fo * r[3] // 1000


def fcredit(paid, fadj, total_inc, it_total, rec_total, res_tax):
    if paid <= 0 or fadj <= 0 or total_inc <= 0: return (0, 0, 0)
    lim = min(it_total * fadj // total_inc, it_total)
    c1 = min(paid, lim, it_total)
    r1 = paid - c1
    c2 = min(r1, lim * 21 // 1000, rec_total)
    r2 = r1 - c2
    c3 = min(r2, lim * 3 // 10, res_tax)
    return (c1, c2, c3)


def nhi(div, p):
    if not p['nhiOn'] or div <= 0: return 0
    v = int((Decimal(div * p['nhiRateX10']) / Decimal(1000)).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    return min(v, pos(p['nhiCap']))


def calc(p):
    gross = pos(p['gross']); ded = pos(p['deductions'])
    st, fu, fo = pos(p['stockDiv']), pos(p['fundDiv']), pos(p['foreignDiv'])
    td = st + fu + fo
    base = gross - sal_ded(gross) + p['otherIncome']
    bit = it_tax(it_tx(base, ded)); brec = recon(bit); brt = rt_tx(base, ded) // 10
    A = td * 15315 // 100000 + td * 5 // 100
    incB = base + td
    txi, txr = it_tx(incB, ded), rt_tx(incB, ded)
    itB, rtB = it_tax(txi), txr // 10
    itBa = itB - min(itB, div_credit(txi, st, fu, (100, 50, 50, 25)))
    rtBa = rtB - min(rtB, div_credit(txr, st, fu, (28, 14, 14, 7)))
    recB = recon(itBa)
    c = fcredit(p['foreignTax'], fo, incB, itBa, recB, rtBa)
    B = (itBa + recB - c[0] - c[1] - bit - brec) + (rtBa - c[2] - brt) + nhi(td, p) + \
        (pos(p['depLoss']) if p['depOn'] and td > 0 else 0)
    lu = min(td, pos(p['loss'])); net = td - lu
    sit, srt = net * 15 // 100, net * 5 // 100
    itC = bit + sit; recC = recon(itC)
    fadj = fo * net // td if td > 0 else 0
    c = fcredit(p['foreignTax'], fadj, base + net, itC, recC, brt + srt)
    C = (itC + recC - c[0] - c[1] - bit - brec) + (srt - c[2]) + nhi(net, p) + \
        (pos(p['depLoss']) if p['depOn'] and net > 0 else 0)
    best, bv = 'A', A
    if B < bv: best, bv = 'B', B
    if C < bv: best, bv = 'C', C
    return {'A': A, 'B': B, 'C': C, 'best': best, 'gain': A - bv}
