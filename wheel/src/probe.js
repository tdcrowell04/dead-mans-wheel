// Playtest probes: what each kind of shop offer and each chamber modifier is worth to a bot that buys only that,
// what each Posseman is worth to a bot that starts with it and buys nothing, and how each character and opening play does. Run: node probe.js   (about 20 minutes; each line prints as it finishes)
// Reads only (rough, never tune to bots alone). The bots act through player actions, as in bots.js.
const E = require('./engine.js'),
  C = E.CFG,
  B = require('./bots.js');
// a shop policy that buys only offers passing `want` (a bundle is judged by the kind of item it holds), taking the first pick that works
const shopOnly = (want) => (R) => {
  for (let g = 0; g < 30; g++) {
    let did = false;
    R.offers.forEach((o, i) => {
      if (did || o.sold || R.cash < o.cost || !E.usable(R, o) || !want(o)) return;
      did = E.buy(R, i, B.picks(R, o, false));
      B.finish(R, false);
    });
    if (!did) {
      if (R.cash >= 4 && E.reroll(R)) continue;
      break;
    }
  }
};
/* n runs of one bot on one seed: the share of runs that cleared each round */
function run(bot, n = 300, seed = 3) {
  E.setRandom(E.seeded(seed));
  const clear = Array(E.roundsInRun()).fill(0);
  for (let r = 0; r < n; r++) {
    const { R } = B.playRun(bot);
    for (let x = 1; x < R.round; x++) clear[x - 1]++;
    if (R.over === 'won') clear[clear.length - 1]++;
  }
  return clear.map((c) => Math.round((100 * c) / n));
}
module.exports = { run, shopOnly };
if (require.main === module) {
  const FULL = () => E.fullProfile(),
    show = (name, r) => console.log(name.padEnd(30), r.map((c) => String(c).padStart(3)).join(' '));
  const base = { k: 3, char: 'sheriff', profile: FULL };
  console.log(
    ''.padEnd(30),
    Array.from({ length: E.roundsInRun() }, (_, i) =>
      ((E.isBossRound(i + 1) ? 'B' : 'R') + (i + 1)).padStart(3),
    ).join(' '),
  );
  show('buys nothing', run({ ...base, shop: () => {} }));
  show('buys everything', run({ ...base, shop: B.builder }));
  for (const cat of Object.keys(E.OFFERS).filter((k) => !E.OFFERS[k].opens))
    show(cat + ' only', run({ ...base, shop: shopOnly((o) => o.cat === cat || o.of === cat) }));
  for (const m of Object.keys(E.MODS))
    show('modifier: ' + C.mods[m].name, run({ ...base, shop: shopOnly((o) => o.mod === m) }));
  for (const c of Object.keys(E.CHARS))
    show(
      'as ' + C.chars[c].name,
      run({ ...base, char: c, shop: c === 'desperado' ? B.thin : B.builder }),
    );
  for (const k of [1, 2, 3])
    show(
      'first run, up to ' + k + ' chip' + (k > 1 ? 's' : ''),
      run({ k, char: 'sheriff', shop: B.builder }),
    );
  // each Posseman alone: the run starts with it and buys nothing. Compare with 'buys nothing'
  for (const id of Object.keys(E.POSSE))
    show(
      C.rarity[C.posse[id].rarity].name[0] + ' ' + C.posse[id].name,
      run({ ...base, shop: () => {}, posse: [id] }, 80),
    );
}
