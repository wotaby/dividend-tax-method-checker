// stdin: JSON配列(cases) -> stdout: JSON配列 {A,B,C,best,gain}
const { calc } = require('../calc.js');
let s = '';
process.stdin.on('data', d => s += d).on('end', () => {
  const cases = JSON.parse(s);
  process.stdout.write(JSON.stringify(cases.map(p => { const r = calc(p); return { A: r.A.total, B: r.B.total, C: r.C.total, best: r.best, gain: r.gain }; })));
});
