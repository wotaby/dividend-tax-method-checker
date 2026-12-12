(function () {
  'use strict';
  var KEY = 'dividend_tax_method_checker_v1';
  var NUM = ['gross', 'otherIncome', 'deductions', 'stockDiv', 'fundDiv', 'foreignDiv', 'foreignTax', 'loss', 'nhiRate', 'nhiCap', 'depLoss'];
  var CHK = ['nhiOn', 'depOn'];
  var DEFAULTS = { gross: '4000000', otherIncome: '0', deductions: '', stockDiv: '300000', fundDiv: '0', foreignDiv: '0', foreignTax: '0', loss: '0', nhiRate: '10.0', nhiCap: '1090000', depLoss: '0', nhiOn: false, depOn: false };
  var NAMES = { A: '申告不要', B: '総合課税', C: '申告分離課税' };
  var $ = function (id) { return document.getElementById(id); };
  var lastText = '';
  function yen(n) { return (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('ja-JP') + '円'; }
  function num(id) { var v = Math.round(Number($(id).value)); return isFinite(v) ? v : 0; }
  function save() {
    try { var o = {}; NUM.forEach(function (k) { o[k] = $(k).value; }); CHK.forEach(function (k) { o[k] = $(k).checked; }); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function load() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    apply(o && typeof o === 'object' ? o : DEFAULTS);
  }
  function apply(o) {
    NUM.forEach(function (k) { $(k).value = o[k] != null ? o[k] : DEFAULTS[k]; });
    CHK.forEach(function (k) { $(k).checked = !!o[k]; });
  }
  function params() {
    var gross = Math.max(0, num('gross'));
    var dedRaw = $('deductions').value.trim();
    return { gross: gross, otherIncome: num('otherIncome'), deductions: dedRaw === '' ? Math.round(gross * 0.144) : Math.max(0, num('deductions')),
      stockDiv: num('stockDiv'), fundDiv: num('fundDiv'), foreignDiv: num('foreignDiv'), foreignTax: num('foreignTax'), loss: num('loss'),
      nhiOn: $('nhiOn').checked, nhiRateX10: Math.round(Number($('nhiRate').value) * 10) || 0, nhiCap: num('nhiCap'),
      depOn: $('depOn').checked, depLoss: num('depLoss') };
  }
  function render() {
    var p = params(), r = window.DivCalc.calc(p);
    var tb = document.querySelector('#tbl tbody'); tb.innerHTML = '';
    ['A', 'B', 'C'].forEach(function (k) {
      var x = r[k], tr = document.createElement('tr'); if (k === r.best) tr.className = 'best';
      [NAMES[k] + (k === r.best ? '（最有利）' : ''), yen(x.total), yen(x.it), yen(x.rt), yen(x.nhi), yen(x.dep)].forEach(function (t) {
        var td = document.createElement('td'); td.textContent = t; tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    var v = $('verdict');
    if (r.totalDiv <= 0) v.textContent = '配当が0円のため、どの方式でも追加負担はありません。';
    else if (r.best === 'A') v.textContent = '「申告不要」が最も有利です（総合課税・申告分離にすると増える負担あり）。';
    else v.textContent = '「' + NAMES[r.best] + '」が最も有利です（申告不要より ' + yen(r.gain) + ' 少ない負担）。';
    var w = []; 
    if (r.totalDiv > 0) {
      w.push('所得税と住民税は同じ課税方式に揃える必要があります（令和6年度〜）。所得税だけ総合課税・住民税だけ申告不要の選択はできません。');
      if (r.B.total > r.A.total && r.B.it < 0) w.push('総合課税は所得税が軽くなっても、住民税・国保・扶養の影響で逆転し、トータルでは不利になる場合があります。');
      if (p.nhiOn && (r.B.nhi > 0 || r.C.nhi > 0)) w.push('国保加入者は確定申告（総合・分離）すると配当が国保料の算定に含まれ、保険料が約 ' + yen(r.B.nhi) + ' 増える概算です。');
      if (p.depOn && r.B.dep > 0) w.push('確定申告すると合計所得金額に配当が加算され、扶養・特定親族特別控除の判定から外れるリスクがあります。');
      if (p.loss > 0) w.push('申告分離課税なら譲渡損失と配当を損益通算できます（通算額 ' + yen(r.C.lossUsed) + '）。');
      if (p.foreignTax > 0) w.push('外国税額控除は簡易計算です（総合 ' + yen(r.B.foreignCredit) + '／分離 ' + yen(r.C.foreignCredit) + '）。NISA口座内の外国税は対象外です。');
      w.push('一度選んだ課税方式は、申告後に修正申告・更正の請求で変更できません。');
    }
    var ul = $('warn'); ul.innerHTML = '';
    w.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    lastText = '【配当所得 課税方式チェッカー 結果（参考目安）】\n' + v.textContent + '\n' +
      ['A', 'B', 'C'].map(function (k) { return NAMES[k] + ': ' + yen(r[k].total); }).join('\n') + '\n※概算。確定額ではありません。';
    save();
  }
  function init() {
    load(); render();
    $('f').addEventListener('input', render);
    $('f').addEventListener('change', render);
    $('reset').addEventListener('click', function () { apply(DEFAULTS); render(); });
    $('copy').addEventListener('click', function () {
      var done = function (ok) { $('copied').textContent = ok ? 'コピーしました' : 'コピーできませんでした'; setTimeout(function () { $('copied').textContent = ''; }, 2500); };
      try { navigator.clipboard.writeText(lastText).then(function () { done(true); }, function () { fallback(); }); } catch (e) { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea'); ta.value = lastText; document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done(ok);
      }
    });
  }
  init();
})();
