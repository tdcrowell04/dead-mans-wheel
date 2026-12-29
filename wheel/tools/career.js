// node career.js [careers] [runs] ; env U=<json file of unlocks>, T targets, SEED, STAY=1 (never leave Normal), CM='[1,1.5,2.25,3.5]' challenge multipliers
// A career is one profile played run after run by the careful bot, always on the hardest open difficulty. Prints, per run number, how far it got and what it had open.
const E = require('../src/engine.js'),
  B = require('../src/bots.js'),
  C = E.CFG,
  fs = require('fs');
if (process.env.U) C.unlocks = JSON.parse(fs.readFileSync(process.env.U, 'utf8'));
if (process.env.T) C.targets = JSON.parse(process.env.T);
if (process.env.CM) JSON.parse(process.env.CM).forEach((m, i) => (C.challenges[i].targets = m));
const M = +process.argv[2] || 8,
  K = +process.argv[3] || 14,
  N = E.roundsInRun(),
  stay = !!process.env.STAY;
E.setRandom(E.seeded(+process.env.SEED || 5));
const rows = Array.from({ length: K }, () => ({ ch: [], rd: [], won: 0, open: [], sum: {} })),
  first = {},
  out = [];
for (let m = 0; m < M; m++) {
  const P = E.newProfile();
  for (let k = 0; k < K; k++) {
    const ch = stay
      ? 0
      : Math.max(
          ...C.challenges.map((x, i) => i).filter((i) => E.openWith(P.unlocked, 'challenge', i)),
        );
    const R = E.newRun({ char: 'sheriff', profile: P, challenge: ch });
    let g = 0;
    while (!R.over && g++ < 9000) {
      if (R.phase === 'floor') E.enter(R);
      else if (R.phase === 'place') {
        B.placeBest(R, Math.min(3, E.room(R)));
        E.spin(R);
        E.next(R);
      } else if (R.phase === 'shop') {
        B.builder(R);
        B.finish(R, false);
        E.nextRound(R);
      }
    }
    const r = rows[k];
    r.ch.push(ch);
    r.rd.push(R.over === 'won' ? N : R.round - 1);
    if (R.over === 'won') {
      r.won++;
      const key = m + ':' + ch;
      if (first[key] == null) first[key] = k + 1;
    }
    E.bank(P, R, 'c' + m + 'r' + k);
    r.open.push(P.unlocked.length);
    for (const s in P.sum) if (!s.includes('@')) (r.sum[s] = r.sum[s] || []).push(P.sum[s]);
    (r.sum.bestSpin = r.sum.bestSpin || []).push(P.max.bestSpin || 0);
    out.push({
      m,
      k: k + 1,
      ch,
      cleared: R.over === 'won' ? N : R.round - 1,
      won: R.over === 'won',
      open: P.unlocked.length,
    });
  }
}
const av = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0),
  med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(
  'run  level(avg) rounds cleared min/med/max  won%  unlocks open(med of ' +
    Object.keys(C.unlocks).length +
    ')  totals so far (med): rounds bosses spinsWon combos bestSpin',
);
rows.forEach((r, k) =>
  console.log(
    String(k + 1).padStart(3) +
      av(r.ch).toFixed(1).padStart(8) +
      ('   ' + Math.min(...r.rd) + '/' + med(r.rd) + '/' + Math.max(...r.rd)).padEnd(26) +
      String(Math.round((100 * r.won) / M)).padStart(4) +
      String(med(r.open)).padStart(10) +
      '        ' +
      ['roundsCleared', 'bossesBeaten', 'spinsWon', 'combos', 'bestSpin']
        .map((s) => med(r.sum[s] || [0]))
        .join(' '),
  ),
);
for (let c = 0; c < C.challenges.length; c++) {
  const f = [];
  for (let m = 0; m < M; m++) f.push(first[m + ':' + c] || null);
  console.log(
    'first win on ' +
      C.challenges[c].name +
      ', by career (run number): ' +
      f.map((x) => x || '-').join(' '),
  );
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out));
