// Bots for the roulette builder. Run: node bots.js [runs]   env TARGETS=40,70,...
const E = require('./engine.js'), C = E.CFG;
const runs = +process.argv[2] || 2000;
if (process.env.TARGETS) C.targets = process.env.TARGETS.split(',').map(Number);
// a chip's best spot and what it is worth there on average, with the slot that is up
function best(R, c) { const m = R.chamber[R.slot]; let b = null; for (const w of E.spots(c.type)) { let v = 0; for (const p of E.covered(R, c.type, w)) v += (E.worth(c) + E.bonus(p, 'chips')) * (m + E.bonus(p, 'mult')); v /= R.wheel.length; if (!b || v > b.v) b = { where: w, v }; } return b; }
function placeBest(R, k) { R.hand.map((c) => ({ c, b: best(R, c) })).sort((x, y) => y.b.v - x.b.v).slice(0, k).forEach((x) => E.place(R, x.c.id, x.b.where)); }
// Bots only act through the functions a tap uses (E.place, E.spin, E.next, E.buy, E.reroll, E.nextRound). They never write to the run.
// the pocket to replace: a plain one that is not the number we are building on
const spare = (R, N) => { let k = R.wheel.findIndex((p) => !p.kind && p.num !== N); if (k < 0) k = R.wheel.findIndex((p) => p.num !== N); return k < 0 ? 0 : k; };
const low = (R) => R.chamber.indexOf(Math.min(...R.chamber));
// fill in every pick an offer asks for, preferring number N and kind K
function picks(R, o, N, K) { const a = {}; for (const q of E.asks(o)) { if (q === 'num') a.num = o.nums.includes(N) ? N : o.nums[0]; if (q === 'kind') a.kind = K; if (q === 'at') a.at = spare(R, a.num || (o.nums && o.nums[0]) || N); if (q === 'slot') a.s = low(R); if (q === 'chip') a.id = R.pouch[0].id; if (q === 'finish') a.finish = ['carved', 'silver', 'gold', 'bounce'].find((f) => o.finishes.includes(f)); if (q === 'ball') { let k = -1; R.balls.forEach((x, i) => { if (x.finishes.length < E.CFG.balls.maxFinishes && (k < 0 || R.chamber[i] > R.chamber[k])) k = i; }); a.ball = k; } } return a; }
// focus: build on one number. Take pockets that are, or can be, that number; chamber slots; narrow chips. Reroll if nothing fits
function focus(R) {
  const N = 1 + (R.round * 7 + R.pouch.length) % 36; // a number to build on, kept for the run below
  const T = (R.wheel.find((p) => p.kind === 'mult') || {}).num || N;
  for (let g = 0; g < 20; g++) {
    let did = false;
    R.offers.forEach((o, i) => { if (did || o.sold || R.cash < o.cost) return;
      const fits = o.cat === 'slot' || o.cat === 'pack' || (o.cat === 'pocket' && o.nums.includes(T) && o.kind !== 'cash') || (o.cat === 'chip' && E.CFG.types[o.type].covers <= 3);
      if (fits) did = E.buy(R, i, picks(R, o, T, 'mult'));
    });
    if (!did) { if (R.cash >= 6 && E.reroll(R)) continue; break; }
  }
}
// random: buys whatever it can afford, picks at random
function random(R) { for (let g = 0; g < 20; g++) { const open = R.offers.map((o, i) => i).filter((i) => !R.offers[i].sold && R.cash >= R.offers[i].cost); if (!open.length) break; const i = open[Math.floor(Math.random() * open.length)], o = R.offers[i]; if (!E.buy(R, i, picks(R, o, 1 + Math.floor(Math.random() * 36), 'mult'))) break; } }
const BOTS = {
  'No shop, best chip': { k: 1, shop: () => {} },
  'Random buys, best chip': { k: 1, shop: random },
  'Builds on one number, best chip': { k: 1, shop: focus },
  'Builds on one number, best two chips': { k: 2, shop: focus },
};
for (const [name, B] of Object.entries(BOTS)) {
  const cleared = C.targets.map(() => 0); let won = 0, top = 0;
  for (let k = 0; k < runs; k++) {
    const R = E.newRun(); let g = 0;
    while (!R.over && g++ < 5000) {
      if (R.phase === 'place') { placeBest(R, B.k); const r = E.spin(R); top = Math.max(top, r.total); E.next(R); }
      else if (R.phase === 'shop') { cleared[R.round - 1]++; B.shop(R); E.nextRound(R); }
    }
    if (R.over === 'won') { won++; cleared[C.targets.length - 1]++; }
  }
  console.log(name.padEnd(34), 'won', (100 * won / runs).toFixed(1).padStart(5) + '%', '| cleared', cleared.map((c, i) => 'R' + (i + 1) + ' ' + Math.round(100 * c / runs)).join(' '), '| best', top);
}
