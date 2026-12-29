// node one.js <spec> [<spec> ...] : how far the careful bot gets when a run starts with one Posseman hired (Sheriff, Normal, seed 31).
// A spec is "label|id|key=value|profile|runs": id is the Posseman (empty for nobody), key=value overrides one of its CFG numbers for that line only (empty for none),
// profile is first (a new profile) or full (everything unlocked). Example: node one.js "nobody|||first|80" "horseshoe2|horseshoe|times=2|first|80"
// Prints: label, rounds cleared on average, % reaching round 12, % reaching round 18, % won.
import engine from '../src/engine.js';
import * as bots from '../src/bots.js';
const CFG = engine.CFG,
  totalRounds = engine.roundsInRun();
const SPECS = process.argv.slice(2);
if (!SPECS.length) {
  console.log('usage: node one.js "label|id|key=value|profile|runs" ...');
  process.exit(1);
}
for (const spec of SPECS) {
  const [label, id, set, prof, runs] = spec.split('|');
  let was, key;
  if (set) {
    const [name, value] = set.split('=');
    key = name;
    was = CFG.posse[id][name];
    CFG.posse[id][name] = +value;
  }
  engine.setRandom(engine.seeded(31));
  let sum = 0,
    reached12 = 0,
    reached18 = 0,
    won = 0;
  for (let runNumber = 0; runNumber < +runs; runNumber++) {
    const run = engine.newRun({
      char: 'sheriff',
      profile: prof === 'full' ? engine.fullProfile() : engine.newProfile(),
      posse: id ? [id] : [],
    });
    let guard = 0;
    while (!run.over && guard++ < 9000) {
      if (run.phase === 'floor') engine.enter(run);
      else if (run.phase === 'place') {
        bots.placeBest(run, Math.min(3, engine.room(run)));
        engine.spin(run);
        engine.next(run);
      } else if (run.phase === 'shop') {
        bots.builder(run);
        bots.finish(run, false);
        engine.nextRound(run);
      }
    }
    const cleared = run.over === 'won' ? totalRounds : run.round - 1;
    sum += cleared;
    if (cleared >= 12) reached12++;
    if (cleared >= 18) reached18++;
    if (run.over === 'won') won++;
  }
  console.log(
    [
      label,
      (sum / runs).toFixed(1),
      Math.round((100 * reached12) / runs),
      Math.round((100 * reached18) / runs),
      Math.round((100 * won) / runs),
    ].join('\t'),
  );
  if (set) CFG.posse[id][key] = was;
}
