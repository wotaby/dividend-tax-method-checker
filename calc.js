(function (root) {
  'use strict';
  var IT_BRACKETS = [
    [1950000, 5, 0], [3300000, 10, 97500], [6950000, 20, 427500], [9000000, 23, 636000],
    [18000000, 33, 1536000], [40000000, 40, 2796000], [Infinity, 45, 4796000]
  ];
  function fl(x) { return Math.floor(x); }
  function pos(x) { return x > 0 ? x : 0; }
  function floor1000(x) { return fl(x / 1000) * 1000; }
  function salaryDeductionR8(g) {
    if (g <= 0) return 0;
    if (g < 741000) return g;
    if (g < 2191000) return 740000;
    if (g < 2193000) return g - 1451000;
    if (g < 2196000) return g - 1453000;
    if (g < 2200000) return g - 1456000;
    if (g <= 3600000) return fl(g * 30 / 100) + 80000;
    if (g <= 6600000) return fl(g * 20 / 100) + 440000;
    if (g <= 8500000) return fl(g * 10 / 100) + 1100000;
    return 1950000;
  }
  function basicIT(y) {
    if (y <= 4890000) return 1040000;
    if (y <= 6550000) return 670000;
    if (y <= 23500000) return 620000;
    if (y <= 24000000) return 480000;
    if (y <= 24500000) return 320000;
    if (y <= 25000000) return 160000;
    return 0;
  }
  function basicRT(y) {
    if (y <= 24000000) return 430000;
    if (y <= 24500000) return 290000;
    if (y <= 25000000) return 150000;
    return 0;
  }
  function itTax(taxable) {
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      var b = IT_BRACKETS[i];
      if (taxable <= b[0]) return fl(taxable * b[1] / 100) - b[2];
    }
    return 0;
  }
  function recon(t) { return fl(t * 21 / 1000); }
  function itTaxable(income, ded) { return floor1000(pos(income - ded - basicIT(income))); }
  function rtTaxable(income, ded) { return floor1000(pos(income - ded - basicRT(income))); }
  // 配当控除。rates は千分率 [上限内株, 上限内投信, 超過株, 超過投信]
  function dividendCredit(taxable, stock, fund, r) {
    var over = pos(taxable - 10000000);
    var stockOver = Math.min(stock, over);
    var fundOver = Math.min(fund, pos(over - stockOver));
    var stockIn = stock - stockOver, fundIn = fund - fundOver;
    return fl(stockIn * r[0] / 1000) + fl(fundIn * r[1] / 1000) + fl(stockOver * r[2] / 1000) + fl(fundOver * r[3] / 1000);
  }
  var IT_DC = [100, 50, 50, 25], RT_DC = [28, 14, 14, 7];
  // 外国税額控除: 所得税→復興税→住民税(所得税限度額の30%枠)の順
  function foreignCredit(paid, foreignAdj, totalIncome, itTotal, reconTotal, resTax) {
    if (paid <= 0 || foreignAdj <= 0 || totalIncome <= 0) return { it: 0, rec: 0, rt: 0, total: 0 };
    var lim = fl(itTotal * foreignAdj / totalIncome);
    if (lim > itTotal) lim = itTotal;
    var c1 = Math.min(paid, lim, itTotal);
    var r1 = paid - c1;
    var c2 = Math.min(r1, fl(lim * 21 / 1000), reconTotal);
    var r2 = r1 - c2;
    var c3 = Math.min(r2, fl(lim * 3 / 10), resTax);
    return { it: c1, rec: c2, rt: c3, total: c1 + c2 + c3 };
  }
  function nhiAdd(div, p) {
    if (!p.nhiOn || div <= 0) return 0;
    var v = fl((div * p.nhiRateX10 + 500) / 1000);
    return Math.min(v, pos(p.nhiCap));
  }
  function calc(p) {
    var gross = pos(p.gross), other = p.otherIncome || 0, ded = pos(p.deductions);
    var stock = pos(p.stockDiv), fund = pos(p.fundDiv), foreign = pos(p.foreignDiv);
    var totalDiv = stock + fund + foreign;
    var salInc = gross - salaryDeductionR8(gross);
    var baseInc = salInc + other;
    var baseIt = itTax(itTaxable(baseInc, ded));
    var baseRec = recon(baseIt);
    var baseRt = fl(rtTaxable(baseInc, ded) / 10);
    // A 申告不要
    var whtIt = fl(totalDiv * 15315 / 100000), whtRt = fl(totalDiv * 5 / 100);
    var A = { total: whtIt + whtRt, it: whtIt, rt: whtRt, nhi: 0, dep: 0, foreignCredit: 0, totalIncome: baseInc };
    // B 総合課税
    var incB = baseInc + totalDiv;
    var txIt = itTaxable(incB, ded), txRt = rtTaxable(incB, ded);
    var itB = itTax(txIt), rtB = fl(txRt / 10);
    var dcIt = Math.min(itB, dividendCredit(txIt, stock, fund, IT_DC));
    var dcRt = Math.min(rtB, dividendCredit(txRt, stock, fund, RT_DC));
    var itBa = itB - dcIt, recB = recon(itBa), rtBa = rtB - dcRt;
    var fcB = foreignCredit(p.foreignTax || 0, foreign, incB, itBa, recB, rtBa);
    var itDiffB = (itBa + recB - fcB.it - fcB.rec) - (baseIt + baseRec);
    var rtDiffB = (rtBa - fcB.rt) - baseRt;
    var nhiB = nhiAdd(totalDiv, p);
    var depB = (p.depOn && totalDiv > 0) ? pos(p.depLoss) : 0;
    var B = { total: itDiffB + rtDiffB + nhiB + depB, it: itDiffB, rt: rtDiffB, nhi: nhiB, dep: depB,
      dividendCredit: dcIt + dcRt, foreignCredit: fcB.total, totalIncome: incB };
    // C 申告分離
    var lossUsed = Math.min(totalDiv, pos(p.loss));
    var netC = totalDiv - lossUsed;
    var sepIt = fl(netC * 15 / 100), sepRt = fl(netC * 5 / 100);
    var itCt = baseIt + sepIt, recC = recon(itCt);
    var foreignAdj = totalDiv > 0 ? fl(foreign * netC / totalDiv) : 0;
    var fcC = foreignCredit(p.foreignTax || 0, foreignAdj, baseInc + netC, itCt, recC, baseRt + sepRt);
    var itDiffC = (itCt + recC - fcC.it - fcC.rec) - (baseIt + baseRec);
    var rtDiffC = (sepRt - fcC.rt);
    var nhiC = nhiAdd(netC, p);
    var depC = (p.depOn && netC > 0) ? pos(p.depLoss) : 0;
    var C = { total: itDiffC + rtDiffC + nhiC + depC, it: itDiffC, rt: rtDiffC, nhi: nhiC, dep: depC,
      foreignCredit: fcC.total, lossUsed: lossUsed, totalIncome: baseInc + netC };
    var best = 'A', bv = A.total;
    if (B.total < bv) { best = 'B'; bv = B.total; }
    if (C.total < bv) { best = 'C'; bv = C.total; }
    return { A: A, B: B, C: C, best: best, gain: A.total - bv, totalDiv: totalDiv, baseIncome: baseInc,
      salaryIncome: salInc,
      reversal: (best === 'A' && Math.min(B.total, C.total) < Infinity && (B.it + B.rt) < A.total && B.total > A.total) };
  }
  var api = { calc: calc, salaryDeductionR8: salaryDeductionR8, basicIT: basicIT, basicRT: basicRT, itTax: itTax };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DivCalc = api;
})(typeof window !== 'undefined' ? window : this);
