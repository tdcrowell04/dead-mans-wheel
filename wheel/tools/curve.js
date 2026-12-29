// node curve.js <bot> [runs] ; env T='[[..],[..]]' sets targets, TS scales them. Bots: build (plans, builds), posse (Possemen only), lazy (Dozens on 1 to 12 every spin, builds)
const E = require('../src/engine.js'),
  B = require('../src/bots.js'),
  C = E.CFG;
if (process.env.U) C.unlocks = JSON.parse(require('fs').readFileSync(process.env.U, 'utf8'));
if (process.env.T) C.targets = JSON.parse(process.env.T);
if (process.env.TS)
  C.targets = C.targets.map((f) =>
    f.map((t) => Math.max(5, Math.round((t * +process.env.TS) / 5) * 5)),
  );
const kind = process.argv[2] || 'build',
  runs = +process.argv[3] || 40,
  tier = process.env.TIER,
  rk = (u) => {
    const U = C.unlocks[u];
    return U.kind === 'posse' ? C.posse[U.id].rarity : U.kind;
  },
  prof = process.env.UL
    ? () => ({
        ...E.newProfile(),
        unlocked:
          process.env.UL[0] === '-'
            ? Object.keys(C.unlocks).filter((u) => !process.env.UL.slice(1).split(',').includes(u))
            : process.env.UL.split(','),
      })
    : tier
      ? () => ({
          ...E.newProfile(),
          unlocked: Object.keys(C.unlocks).filter((u) => tier.split(',').includes(rk(u))),
        })
      : process.env.FIRST
        ? () => E.newProfile()
        : () => E.fullProfile(),
  chal = +process.env.CH || 0,
  N = E.roundsInRun();
const q = (a, p) => {
  const s = a.slice().sort((x, y) => x - y);
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0;
};
const shopPosse = (R) => {
  for (let g = 0; g < 20; g++) {
    const i = R.offers.findIndex(
      (o) => o.cat === 'posse' && !o.sold && o.cost <= R.cash && E.usable(R, o),
    );
    if (i < 0) break;
    if (!E.buy(R, i, {})) break;
  }
};
const placeLazy = (R, k) => {
  const cs = R.hand.filter((c) => c.type === 'dozen').slice(0, k);
  if (cs.length) for (const c of cs) E.place(R, c.id, E.spots('dozen')[0]);
  else B.placeBest(R, k);
};
const bot = {
  build: { shop: B.builder, place: B.placeBest },
  posse: { shop: shopPosse, place: B.placeBest },
  lazy: { shop: B.builder, place: placeLazy },
}[kind];
E.setRandom(E.seeded(+process.env.SEED || 77));
const rows = Array.from({ length: N }, () => ({
  n: 0,
  clr: 0,
  pow: [],
  rare: [],
  pk: [],
  left: [],
  ratio: [],
  pay: [],
  posse: [],
  mods: [],
  spins: [],
}));
let won = 0,
  r1 = 0,
  acc = [];
for (let k = 0; k < runs; k++) {
  const R = E.newRun({ char: 'sheriff', profile: prof(), challenge: chal });
  let g = 0;
  while (!R.over && g++ < 9000) {
    if (R.phase === 'floor') E.enter(R);
    else if (R.phase === 'place') {
      const first = R.spinsLeft === C.spins && !R.held.length;
      bot.place(R, Math.min(3, E.room(R)));
      if (first) {
        const r = rows[R.round - 1];
        r.n++;
        acc = [];
        r.posse.push(R.posse.length);
        r.mods.push(R.chamber.reduce((s, x) => s + x.mods.length, 0));
        r.rare.push(
          R.posse.filter((m) => ['rare', 'legendary'].includes(C.posse[m.id].rarity)).length,
        );
        r.pk.push(R.wheel.filter((p) => Object.keys(C.kinds).some((k) => p[k])).length);
      }
      acc.push(E.expect(R, R.placed));
      const rr = R.round;
      E.spin(R);
      E.next(R);
      if (R.phase !== 'place' || R.round !== rr) {
        rows[rr - 1].pow.push((C.spins * acc.reduce((a, b) => a + b, 0)) / acc.length);
      }
    } else if (R.phase === 'shop') {
      const r = rows[R.cleared.round - 1];
      r.clr++;
      r.ratio.push(R.cleared.score / R.cleared.target);
      r.pay.push(R.cleared.pay);
      r.spins.push(C.spins - R.cleared.spare);
      bot.shop(R);
      B.finish(R, false);
      r.left.push(R.cash);
      E.nextRound(R);
    }
  }
  if (R.over === 'won') {
    won++;
    rows[N - 1].clr++;
  }
  if (R.round === 1) r1++;
}
console.log(
  '== ' +
    kind +
    (process.env.FIRST ? ' first-run' : ' unlocked') +
    ' ' +
    C.challenges[chal].name +
    ': won ' +
    Math.round((100 * won) / runs) +
    '% of ' +
    runs +
    ' | died in round 1: ' +
    Math.round((100 * r1) / runs) +
    '%',
);
console.log('targets ' + JSON.stringify(C.targets));
console.log(
  'round target reach% clear%  7-spin power p25 p50 p75  p50/target  spins pay left$ posse rare mods pockets',
);
const av = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-');
rows.forEach((r, i) => {
  if (r.n)
    console.log(
      String(i + 1).padStart(4) +
        (E.isBossRound(i + 1) ? 'B' : ' ') +
        String(E.targetOf(i + 1, chal)).padStart(7) +
        String(Math.round((100 * r.n) / runs)).padStart(6) +
        String(Math.round((100 * r.clr) / r.n)).padStart(7) +
        '   ' +
        [0.25, 0.5, 0.75]
          .map((p) => Math.round(q(r.pow, p)))
          .join(' ')
          .padStart(20) +
        (q(r.pow, 0.5) / E.targetOf(i + 1, chal)).toFixed(1).padStart(8) +
        String(q(r.spins, 0.5)).padStart(7) +
        String(q(r.pay, 0.5)).padStart(4) +
        String(q(r.left, 0.5)).padStart(6) +
        av(r.posse).padStart(6) +
        av(r.rare).padStart(5) +
        av(r.mods).padStart(6) +
        av(r.pk).padStart(6),
    );
});
