// Bots for the roulette builder. Run: node bots.js [runs] [--seed N]   env TARGETS=40,70,...
// Rough balance reads only: "is anything broken or absurd". Never tune to bots alone.
// Bots only act through the functions a tap uses (E.place, E.spin, E.next, E.buy, E.reroll, E.swapBalls, E.nextRound). They never write to the run.
// The golden run (golden.txt) is these bots on fixed seeds, one line per spin and per shop. test.js checks it is unchanged.
// After a change that is meant to change play or bot choices: node bots.js --save-golden, and add a line to GOLDEN.md saying why.
const E = require('./engine.js'), C = E.CFG;
let brnd = Math.random; // the bots' own choices (the random bot). Seeded with the game in golden runs
const KNOBS = { rerollAt: 6 }; // the focus bot rerolls the shelf while it has at least this much cash
const NUMBERS = E.NUMS.length; // numbers on the wheel, 1 to this (the zeros are the house's)
const plain = (p) => !Object.keys(C.kinds).some((k) => p[k]);
// up to k chips, one at a time: each time the chip and open spot that raise the average score most with what is already down (E.expect, so the split and the stake are counted).
// A chip goes down only if it raises the average, except the first. A chip of the same type cannot share a bet
function placeBest(R, k) {
  for (let n = 0; n < k; n++) {
    let b = null;
    for (const c of R.hand) { if (R.placed.some((p) => p.id === c.id)) continue; for (const w of E.spots(c.type)) { if (E.sameBet(R, c.type, w)) continue; const v = E.expect(R, [...R.placed, { id: c.id, where: w }]); if (!b || v > b.v) b = { c, where: w, v }; } }
    if (!b || (R.placed.length && b.v <= E.expect(R))) return;
    E.place(R, b.c.id, b.where);
  }
}
// the pocket to replace: a plain number that is not the one we are building on (a zero cannot be replaced)
const spare = (R, N) => { const ok = (p) => !E.isZero(p.num) && p.num !== N; let k = R.wheel.findIndex((p) => plain(p) && ok(p)); if (k < 0) k = R.wheel.findIndex(ok); return k < 0 ? 0 : k; };
const mults = (R) => R.chamber.map((s, i) => E.slotMult(R, i));
const low = (R) => mults(R).indexOf(Math.min(...mults(R)));
// the finish to take from a pack: the one that adds the most, Mult first, then Chips, then cash (read from what it does, not its name)
function bestFinish(R, list) { const worth = (f) => { const p = { mult: 0, chips: 0, cash: 0 }; if (E.FINISHES[f].land) E.FINISHES[f].land(R, p, 1); if (E.FINISHES[f].now) { const g = E.FINISHES[f].now(R, 1); for (const k in p) p[k] += g[k] || 0; } return p.mult * 1000 + p.chips * 10 + p.cash * 10; }; return list.reduce((a, f) => (worth(f) > worth(a) ? f : a)); }
// fill in every pick an offer asks for, preferring number N and kind K
function picks(R, o, N, K) { const a = {}; for (const q of E.asks(o)) { if (q === 'num') a.num = o.nums.includes(N) ? N : o.nums[0]; if (q === 'kind') a.kind = K; if (q === 'at') a.at = spare(R, a.num || (o.nums && o.nums[0]) || N); if (q === 'slot') a.s = low(R); if (q === 'chip') a.id = R.pouch[0].id; if (q === 'finish') a.finish = bestFinish(R, o.finishes); if (q === 'ball') { let k = -1; R.balls.forEach((x, i) => { if (x.finishes.length < E.CFG.balls.maxFinishes && (k < 0 || E.slotMult(R, i) > E.slotMult(R, k))) k = i; }); a.ball = k; } } return a; }
// focus: build on one number. Take pockets that are, or can be, that number; chamber slots; narrow chips. Reroll if nothing fits
function focus(R) {
  const N = 1 + (R.round * 7 + R.pouch.length) % NUMBERS; // a number to build on, kept for the run below
  const T = (R.wheel.find((p) => p.mult) || {}).num || N; // or the number already carrying Mult
  for (let g = 0; g < 20; g++) {
    let did = false;
    R.offers.forEach((o, i) => { if (did || o.sold || R.cash < o.cost) return;
      const fits = o.cat === 'slot' || o.cat === 'pack' || (o.cat === 'pocket' && o.nums.includes(T) && o.kind !== 'cash') || (o.cat === 'chip' && E.CFG.types[o.type].covers <= E.CFG.offers.chip.uncommonCovers);
      if (fits) did = E.buy(R, i, picks(R, o, T, 'mult'));
    });
    if (!did) { if (R.cash >= KNOBS.rerollAt && E.reroll(R)) continue; break; }
  }
}
// random: buys whatever it can afford, picks at random (number, kind and finish)
const any = (a) => a[Math.floor(brnd() * a.length)];
function random(R) { for (let g = 0; g < 20; g++) { const open = R.offers.map((o, i) => i).filter((i) => !R.offers[i].sold && R.cash >= R.offers[i].cost); if (!open.length) break; const i = any(open), o = R.offers[i], a = picks(R, o, 1 + Math.floor(brnd() * NUMBERS), any(Object.keys(C.kinds))); if (o.finishes) a.finish = any(o.finishes); if (!E.buy(R, i, a)) break; } }
// up to k chips from the hand, each on a random open spot. Plays badly on purpose, so the golden run covers the split, the stake and locks
function placeRandom(R, k) { for (const c of R.hand.slice(0, k)) { const open = E.spots(c.type).filter((w) => !E.sameBet(R, c.type, w)); if (open.length) E.place(R, c.id, any(open)); } }
const BOTS = {
  'No shop, best chip': { k: 1, shop: () => {} },
  'Random buys, best chip': { k: 1, shop: random },
  'Builds on one number, best chip': { k: 1, shop: focus },
  'Builds on one number, best two chips': { k: 2, shop: focus },
  'Random buys, random chips': { k: 3, shop: random, place: placeRandom },
};
/* one run of bot B. trace: optional array that gets one line per spin and per shop */
function playRun(B, trace) {
  const R = E.newRun(); let g = 0, top = 0;
  while (!R.over && g++ < 5000) {
    if (R.phase === 'place') { (B.place || placeBest)(R, Math.min(B.k, E.room(R))); const r = E.spin(R); top = Math.max(top, r.total); if (trace) trace.push('spin ' + JSON.stringify(R.log[R.log.length - 1])); E.next(R); }
    else if (R.phase === 'shop') { B.shop(R); if (trace) trace.push('shop R' + R.round + ' cash ' + R.cash + ' | bought ' + R.offers.filter((o) => o.sold).map((o) => E.offerText(o).name).join(', ') + ' | chamber ' + JSON.stringify(mults(R)) + ' | balls ' + JSON.stringify(R.balls) + ' | pouch ' + R.pouch.map((c) => c.type + c.level).join(' ') + ' | wheel ' + R.wheel.map((p) => p.num + (p.mult ? 'm' + p.mult : '') + (p.chips ? 'c' + p.chips : '') + (p.cash ? '$' + p.cash : '')).join(' ')); E.nextRound(R); }
  }
  return { R, top };
}
/* the golden run: every bot, a few runs each, on fixed seeds. Returns the trace as text */
function golden(runs = 8) {
  const out = [];
  try {
    for (const [name, B] of Object.entries(BOTS)) for (let k = 0; k < runs; k++) {
      E.setRandom(E.seeded(1000 + k)); brnd = E.seeded(5000 + k);
      out.push('== ' + name + ' run ' + (k + 1));
      const { R } = playRun(B, out);
      out.push('end ' + R.over + ' round ' + R.round + ' score ' + R.score + ' cash ' + R.cash);
    }
    // easy targets, so the golden run also reaches the end of a won run
    const was = C.targets; C.targets = was.map((t) => Math.round(t / 10));
    try { for (let k = 0; k < 3; k++) { E.setRandom(E.seeded(9000 + k)); brnd = E.seeded(9500 + k); out.push('== easy targets, random buys run ' + (k + 1)); const { R } = playRun(BOTS['Random buys, best chip'], out); out.push('end ' + R.over + ' round ' + R.round + ' score ' + R.score + ' cash ' + R.cash); } } finally { C.targets = was; }
  } finally { E.setRandom(Math.random); brnd = Math.random; }
  return out.join('\n') + '\n';
}
module.exports = { BOTS, golden };
if (require.main === module) {
  const fs = require('fs'), args = process.argv.slice(2);
  if (args.includes('--save-golden')) { fs.writeFileSync(__dirname + '/golden.txt', golden()); console.log('golden.txt saved. Add a line to GOLDEN.md saying why it changed.'); process.exit(0); }
  const si = args.indexOf('--seed'), seed = si >= 0 ? +args[si + 1] : null;
  const runs = +args.find((a, i) => /^\d+$/.test(a) && i !== si + 1) || 2000;
  if (process.env.TARGETS) C.targets = process.env.TARGETS.split(',').map(Number);
  if (seed != null) { E.setRandom(E.seeded(seed)); brnd = E.seeded(seed + 1); }
  for (const [name, B] of Object.entries(BOTS)) {
    const cleared = C.targets.map(() => 0); let won = 0, top = 0;
    for (let k = 0; k < runs; k++) {
      const { R, top: t } = playRun(B);
      top = Math.max(top, t);
      for (let r = 1; r < R.round; r++) cleared[r - 1]++;
      if (R.over === 'won') { won++; cleared[C.targets.length - 1]++; }
    }
    console.log(name.padEnd(34), 'won', (100 * won / runs).toFixed(1).padStart(5) + '%', '| cleared', cleared.map((c, i) => 'R' + (i + 1) + ' ' + Math.round(100 * c / runs)).join(' '), '| best', top);
  }
}
