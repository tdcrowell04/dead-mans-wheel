// writes a mid-run save: round 3, after buying a chamber upgrade each shop, phase 'place'. Refuses to write a finished run.
// Run: node saves/make.js   (writes saves/v<SAVE_V>.json from the current engine)
const E = require(__dirname + '/../engine.js'), out = __dirname + '/v' + E.SAVE_V + '.json';
let s = 99; E.setRandom(() => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; });
const R = E.newRun(), was = E.CFG.targets; E.CFG.targets = was.map(() => 1);
for (let g = 0; g < 400 && R.round < 3; g++) {
  if (R.phase === 'place') { for (const c of R.hand.slice(0, 3)) E.place(R, c.id, E.spots(c.type)[0]); E.spin(R); E.next(R); }
  else if (R.phase === 'shop') { R.cash += 10; const i = R.offers.findIndex((o) => o.cat === 'slot'); E.buy(R, i, { s: 1 }); E.nextRound(R); }
}
if (R.over || R.round < 3 || R.phase !== 'place') { console.error('not a mid-run save:', R.round, R.phase, R.over); process.exit(1); }
require('fs').writeFileSync(out, JSON.stringify(R)); console.log(out, 'v', R.v, 'round', R.round, 'phase', R.phase, 'chamber', JSON.stringify(R.chamber));
