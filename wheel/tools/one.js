// node one.js <spec> [<spec> ...] : how far the careful bot gets when a run starts with one Posseman hired (Sheriff, Normal, seed 31).
// A spec is "label|id|key=value|profile|runs": id is the Posseman (empty for nobody), key=value overrides one of its CFG numbers for that line only (empty for none),
// profile is first (a new profile) or full (everything unlocked). Example: node one.js "nobody|||first|80" "horseshoe2|horseshoe|times=2|first|80"
// Prints: label, rounds cleared on average, % reaching round 12, % reaching round 18, % won.
const E = require('../src/engine.js'),
  B = require('../src/bots.js'),
  C = E.CFG,
  N = E.roundsInRun();
const SPECS = process.argv.slice(2);
if (!SPECS.length) {
  console.log('usage: node one.js "label|id|key=value|profile|runs" ...');
  process.exit(1);
}
for (const sp of SPECS) {
  const [label, id, set, prof, runs] = sp.split('|');
  let was, key;
  if (set) {
    const [k, v] = set.split('=');
    key = k;
    was = C.posse[id][k];
    C.posse[id][k] = +v;
  }
  E.setRandom(E.seeded(31));
  let sum = 0,
    r12 = 0,
    r18 = 0,
    won = 0;
  for (let k = 0; k < +runs; k++) {
    const R = E.newRun({
      char: 'sheriff',
      profile: prof === 'full' ? E.fullProfile() : E.newProfile(),
      posse: id ? [id] : [],
    });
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
    const c = R.over === 'won' ? N : R.round - 1;
    sum += c;
    if (c >= 12) r12++;
    if (c >= 18) r18++;
    if (R.over === 'won') won++;
  }
  console.log(
    [
      label,
      (sum / runs).toFixed(1),
      Math.round((100 * r12) / runs),
      Math.round((100 * r18) / runs),
      Math.round((100 * won) / runs),
    ].join('\t'),
  );
  if (set) C.posse[id][key] = was;
}
