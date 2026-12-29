// writes a mid-run save: round 3, after hiring a Posseman and buying a chamber modifier each shop, phase 'place'. Refuses to write a finished run.
// Run: node saves/make.js   (writes saves/v<SAVE_V>.json from the current engine)
import fs from 'node:fs';
import engine from '../engine.js';
const out = import.meta.dirname + '/v' + engine.SAVE_V + '.json';
engine.setRandom(engine.seeded(99));
const was = engine.CFG.targets;
engine.CFG.targets = was.map((floorTargets) => floorTargets.map(() => 1));
const run = engine.newRun({ profile: engine.fullProfile() });
for (let guard = 0; guard < 400 && (run.round < 3 || run.phase !== 'place'); guard++) {
  if (run.phase === 'floor') engine.enter(run);
  else if (run.phase === 'place') {
    for (const chip of run.hand.slice(0, 3)) engine.place(run, chip.id, engine.spots(chip.type)[0]);
    engine.spin(run);
    engine.next(run);
  } else if (run.phase === 'shop') {
    const posseIndex = run.offers.findIndex(
      (offer) => offer.cat === 'posse' && offer.cost <= run.cash,
    );
    if (posseIndex >= 0) engine.buy(run, posseIndex);
    const i = run.offers.findIndex((offer) => offer.cat === 'mod' && offer.cost <= run.cash);
    if (i >= 0) engine.buy(run, i, { s: 1 });
    engine.nextRound(run);
  }
}
engine.CFG.targets = was;
if (
  run.over ||
  run.round < 3 ||
  run.phase !== 'place' ||
  !run.chamber.some((slot) => slot.mods.length) ||
  !run.posse.length
) {
  console.error(
    'not a mid-run save with a modifier and a Posseman:',
    run.round,
    run.phase,
    run.over,
  );
  process.exit(1);
}
fs.writeFileSync(out, JSON.stringify(run));
console.log(
  out,
  'v',
  run.v,
  'round',
  run.round,
  'phase',
  run.phase,
  'chamber',
  JSON.stringify(run.chamber),
  'posse',
  JSON.stringify(run.posse),
);
