// Playtest probes: what each kind of shop offer and each chamber modifier is worth to a bot that buys only that,
// what each Posseman is worth to a bot that starts with it and buys nothing, and how each character and opening play does. Run: node probe.js   (about 20 minutes; each line prints as it finishes)
// Reads only (rough, never tune to bots alone). The bots act through player actions, as in bots.js.
const engine = require('./engine.js'),
  CFG = engine.CFG,
  bots = require('./bots.js');
// a shop policy that buys only offers passing `want` (a bundle is judged by the kind of item it holds), taking the first pick that works
const shopOnly = (want) => (run) => {
  for (let guard = 0; guard < 30; guard++) {
    let did = false;
    run.offers.forEach((offer, i) => {
      if (did || offer.sold || run.cash < offer.cost || !engine.usable(run, offer) || !want(offer))
        return;
      did = engine.buy(run, i, bots.picks(run, offer, false));
      bots.finish(run, false);
    });
    if (!did) {
      if (run.cash >= 4 && engine.reroll(run)) continue;
      break;
    }
  }
};
/* `runs` runs of one bot on one seed: the share of runs that cleared each round */
function playRuns(bot, runs = 300, seed = 3) {
  engine.setRandom(engine.seeded(seed));
  const clear = Array(engine.roundsInRun()).fill(0);
  for (let runNumber = 0; runNumber < runs; runNumber++) {
    const { R: run } = bots.playRun(bot);
    for (let round = 1; round < run.round; round++) clear[round - 1]++;
    if (run.over === 'won') clear[clear.length - 1]++;
  }
  return clear.map((count) => Math.round((100 * count) / runs));
}
module.exports = { run: playRuns, shopOnly };
if (require.main === module) {
  const FULL = () => engine.fullProfile(),
    show = (name, counts) =>
      console.log(name.padEnd(30), counts.map((count) => String(count).padStart(3)).join(' '));
  const base = { k: 3, char: 'sheriff', profile: FULL };
  console.log(
    ''.padEnd(30),
    Array.from({ length: engine.roundsInRun() }, (_, i) =>
      ((engine.isBossRound(i + 1) ? 'B' : 'R') + (i + 1)).padStart(3),
    ).join(' '),
  );
  show('buys nothing', playRuns({ ...base, shop: () => {} }));
  show('buys everything', playRuns({ ...base, shop: bots.builder }));
  for (const cat of Object.keys(engine.OFFERS).filter((id) => !engine.OFFERS[id].opens))
    show(
      cat + ' only',
      playRuns({ ...base, shop: shopOnly((offer) => offer.cat === cat || offer.of === cat) }),
    );
  for (const modId of Object.keys(engine.MODS))
    show(
      'modifier: ' + CFG.mods[modId].name,
      playRuns({ ...base, shop: shopOnly((offer) => offer.mod === modId) }),
    );
  for (const char of Object.keys(engine.CHARS))
    show(
      'as ' + CFG.chars[char].name,
      playRuns({ ...base, char: char, shop: char === 'desperado' ? bots.thin : bots.builder }),
    );
  for (const maxChips of [1, 2, 3])
    show(
      'first run, up to ' + maxChips + ' chip' + (maxChips > 1 ? 's' : ''),
      playRuns({ k: maxChips, char: 'sheriff', shop: bots.builder }),
    );
  // each Posseman alone: the run starts with it and buys nothing. Compare with 'buys nothing'
  for (const id of Object.keys(engine.POSSE))
    show(
      CFG.rarity[CFG.posse[id].rarity].name[0] + ' ' + CFG.posse[id].name,
      playRuns({ ...base, shop: () => {}, posse: [id] }, 80),
    );
}
