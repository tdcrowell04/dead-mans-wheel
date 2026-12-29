// writes a mid-run save: round 3, after hiring a Posseman and buying a chamber modifier each shop, phase 'place'. Refuses to write a finished run.
// Run: node saves/make.js   (writes saves/v<SAVE_V>.json from the current engine)
const E = require(__dirname + '/../engine.js'),
  out = __dirname + '/v' + E.SAVE_V + '.json';
E.setRandom(E.seeded(99));
const was = E.CFG.targets;
E.CFG.targets = was.map((f) => f.map(() => 1));
const R = E.newRun({ profile: E.fullProfile() });
for (let g = 0; g < 400 && (R.round < 3 || R.phase !== 'place'); g++) {
  if (R.phase === 'floor') E.enter(R);
  else if (R.phase === 'place') {
    for (const c of R.hand.slice(0, 3)) E.place(R, c.id, E.spots(c.type)[0]);
    E.spin(R);
    E.next(R);
  } else if (R.phase === 'shop') {
    const p = R.offers.findIndex((o) => o.cat === 'posse' && o.cost <= R.cash);
    if (p >= 0) E.buy(R, p);
    const i = R.offers.findIndex((o) => o.cat === 'mod' && o.cost <= R.cash);
    if (i >= 0) E.buy(R, i, { s: 1 });
    E.nextRound(R);
  }
}
E.CFG.targets = was;
if (
  R.over ||
  R.round < 3 ||
  R.phase !== 'place' ||
  !R.chamber.some((s) => s.mods.length) ||
  !R.posse.length
) {
  console.error('not a mid-run save with a modifier and a Posseman:', R.round, R.phase, R.over);
  process.exit(1);
}
require('fs').writeFileSync(out, JSON.stringify(R));
console.log(
  out,
  'v',
  R.v,
  'round',
  R.round,
  'phase',
  R.phase,
  'chamber',
  JSON.stringify(R.chamber),
  'posse',
  JSON.stringify(R.posse),
);
