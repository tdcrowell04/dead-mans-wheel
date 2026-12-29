// Bots for the roulette builder. Run: node bots.js [runs] [--seed N]
// Rough balance reads only: "is anything broken or absurd". Never tune to bots alone.
// Bots only act through the functions a tap uses (engine.enter, engine.place, engine.spin, engine.next, engine.act, engine.buy, engine.reroll, engine.cut, engine.sell, engine.movePosse, engine.moveMod, engine.nextRound). They never write to the run.
// The golden run (golden.txt) is these bots on fixed seeds, one line per spin and per shop. test.js checks it is unchanged.
// After a change that is meant to change play or bot choices: node bots.js --save-golden, and add a line to GOLDEN.md saying why.
const engine = require('./engine.js'),
  CFG = engine.CFG;
let brnd = Math.random; // the bots' own choices (the random bot). Seeded with the game in golden runs
const KNOBS = { rerollAt: 8, shelves: ['chamber', 'main', 'bundles'] }; // shelves: the order the builder shops in. // the builder rerolls the main shelf while it has at least this much cash
const any = (list) => list[Math.floor(brnd() * list.length)];
const plain = (pocket) => !Object.keys(CFG.kinds).some((kind) => pocket[kind]);
// a placement of up to `maxChips` chips built one chip at a time from `start`: each time the chip and spot that raise the average score most
// (engine.expect, so wins, losses, combos and the boss rule are all counted). A chip is added only if it raises the average, except the first. Places nothing
function grow(run, maxChips, start) {
  const plan = start.slice();
  while (plan.length < maxChips) {
    let best = null;
    for (const chip of run.hand) {
      if (plan.some((placement) => placement.id === chip.id)) continue;
      for (const where of engine.spots(chip.type)) {
        const value = engine.expect(run, [...plan, { id: chip.id, where: where }]);
        if (!best || value > best.v) best = { id: chip.id, where: where, v: value };
      }
    }
    if (!best || (plan.length && best.v <= engine.expect(run, plan))) break;
    plan.push({ id: best.id, where: best.where });
  }
  return plan;
}
// the best of a few plans: chips one at a time, or every chip of one bet type piled on its best spot and then filled up one at a time
function placeBest(run, maxChips) {
  const plans = [grow(run, maxChips, [])];
  for (const type of new Set(run.hand.map((chip) => chip.type))) {
    const chips = run.hand.filter((chip) => chip.type === type).slice(0, maxChips);
    if (chips.length < 2) continue;
    let best = null;
    for (const where of engine.spots(type)) {
      const plan = chips.map((chip) => ({ id: chip.id, where: where })),
        value = engine.expect(run, plan);
      if (!best || value > best.v) best = { pl: plan, v: value };
    }
    plans.push(grow(run, maxChips, best.pl));
  }
  const bestPlan = plans.reduce((best, plan) =>
    engine.expect(run, plan) > engine.expect(run, best) ? plan : best,
  );
  for (const placement of bestPlan) engine.place(run, placement.id, placement.where);
}
// chips one at a time only: a careful player who has not found piling chips on one bet
function placeGreedy(run, maxChips) {
  for (const placement of grow(run, maxChips, [])) engine.place(run, placement.id, placement.where);
}
// up to `maxChips` chips from the hand, each on a random spot. Plays badly on purpose, so the golden run covers losing nets and hedges
function placeRandom(run, maxChips) {
  for (const chip of run.hand.slice(0, maxChips))
    engine.place(run, chip.id, any(engine.spots(chip.type)));
}
// the pocket to replace: a plain number that is not the one coming in (a zero cannot be replaced)
const spare = (run, exceptNum) => {
  const ok = (pocket) => !engine.isZero(pocket.num) && pocket.num !== exceptNum;
  let index = run.wheel.findIndex((pocket) => plain(pocket) && ok(pocket));
  if (index < 0) index = run.wheel.findIndex(ok);
  return index < 0 ? 1 : index;
};
const KEY = { at: 'at', chip: 'id', slot: 's', item: 'item' };
// fill in every pick an offer asks for. rand: pick at random where there is a choice, else take the first that works
function picks(run, offer, rand) {
  const picked = {},
    take = (list) => (rand ? any(list) : list[0]);
  for (let guard = 0; guard < 8; guard++) {
    const ask = engine.asks(offer, picked).find((needed) => !(KEY[needed] in picked));
    if (!ask) break;
    if (ask === 'item')
      picked.item = take(offer.items.map((item, i) => i).filter((i) => !offer.taken.includes(i)));
    else if (ask === 'at')
      picked.at = spare(run, (offer.items ? offer.items[picked.item] : offer).num);
    else if (ask === 'slot')
      picked.s = take(run.chamber.map((slot, i) => i).filter((i) => engine.slotRoom(run, i) > 0));
    else if (ask === 'chip')
      picked.id = (take(run.pouch.filter((chip) => !chip.ability)) || run.pouch[0]).id;
    else break;
  }
  return picked;
}
// an opened bundle must be used up before the round can start
function finish(run, rand) {
  for (let guard = 0; guard < 10 && engine.opened(run) >= 0; guard++) {
    const i = engine.opened(run);
    if (!engine.buy(run, i, picks(run, run.offers[i], rand))) break;
  }
}
const rare = (id) => Object.keys(CFG.rarity).indexOf(CFG.posse[id].rarity);
// a full posse: when the shelf holds a rarer Posseman than the least rare one it has, and selling that one makes it affordable, sell it to make room
function makeRoom(run) {
  if (run.posse.length < CFG.posseMax) return false;
  const lowest = run.posse
    .map((posseman, position) => position)
    .sort(
      (a, b) =>
        rare(run.posse[a].id) - rare(run.posse[b].id) ||
        engine.sellPrice(run.posse[a]) - engine.sellPrice(run.posse[b]),
    )[0];
  const want = run.offers.some(
    (offer) =>
      offer.cat === 'posse' &&
      !offer.sold &&
      rare(offer.posse) > rare(run.posse[lowest].id) &&
      offer.cost <= run.cash + engine.sellPrice(run.posse[lowest]),
  );
  return want && engine.sell(run, lowest);
}
// a Posseman that copies its left neighbour is no use first in line: send it to the end
function lineUp(run) {
  for (let guard = 0; guard < CFG.posseMax; guard++) {
    const position = run.posse.findIndex((posseman, i) => engine.copyOf(run, i) === -1);
    if (position < 0 || !engine.movePosse(run, position, run.posse.length - 1)) break;
  }
}
// builder: buys whatever it can use, chamber shelf first, then the main shelf (Possemen), then bundles. New offers while it has spare cash
function builder(run) {
  for (let guard = 0; guard < 30; guard++) {
    let did = makeRoom(run);
    const order = run.offers
      .map((offer, i) => i)
      .sort(
        (a, b) =>
          KNOBS.shelves.indexOf(run.offers[a].shelf) - KNOBS.shelves.indexOf(run.offers[b].shelf),
      );
    for (const index of order) {
      const offer = run.offers[index];
      if (did || offer.sold || run.cash < offer.cost || !engine.usable(run, offer)) continue;
      did = engine.buy(run, index, picks(run, offer, false));
      finish(run, false);
    }
    if (!did) {
      if (run.cash >= KNOBS.rerollAt && engine.reroll(run)) continue;
      break;
    }
  }
  lineUp(run);
}
// random: buys whatever it can afford, picks at random, sometimes removes a chip, sells or moves a Posseman, or moves a modifier
function random(run) {
  for (let guard = 0; guard < 20; guard++) {
    const open = run.offers
      .map((offer, i) => i)
      .filter(
        (i) =>
          !run.offers[i].sold &&
          run.cash >= run.offers[i].cost &&
          engine.usable(run, run.offers[i]),
      );
    if (!open.length) break;
    const i = any(open);
    if (!engine.buy(run, i, picks(run, run.offers[i], true))) break;
    finish(run, true);
  }
  if (brnd() < 0.3 && engine.canCut(run)) engine.cut(run, any(run.pouch).id);
  if (brnd() < 0.15 && run.posse.length) engine.sell(run, Math.floor(brnd() * run.posse.length));
  if (brnd() < 0.3 && run.posse.length > 1)
    engine.movePosse(
      run,
      Math.floor(brnd() * run.posse.length),
      Math.floor(brnd() * run.posse.length),
    );
  if (brnd() < 0.3) {
    const from = run.chamber.map((slot, i) => i).filter((i) => run.chamber[i].mods.length),
      to = run.chamber.map((slot, i) => i).filter((i) => engine.slotRoom(run, i) > 0);
    if (from.length && to.length) engine.moveMod(run, any(from), 0, any(to));
  }
}
// thin: pays to remove chips down to the smallest pouch allowed, as far as its cash goes, keeping the bet type it has most of, then builds
function thin(run) {
  for (let guard = 0; guard < 10 && engine.canCut(run); guard++) {
    const count = (type) => run.pouch.filter((chip) => chip.type === type).length;
    const chip = run.pouch.slice().sort((a, b) => count(a.type) - count(b.type))[0];
    if (!engine.cut(run, chip.id)) break;
  }
  builder(run);
}
// the character's once-a-round action: asked for a slot, take the one that fires with the most Mult
function useAction(run) {
  if (engine.canAct(run) !== 'slot') return;
  const power = run.chamber.map((slot, i) => engine.slotMult(run, i) * engine.ballsOf(run, i)),
    best = power.indexOf(Math.max(...power));
  if (best !== run.slot) engine.act(run, { s: best });
}
const FULL = () => engine.fullProfile();
// profile: what is unlocked (none: a first run). char: who plays. k: chips placed at most. posse: Possemen the run starts with (probe.js only)
const BOTS = {
  'First run, Sheriff, one chip, no shop': { k: 1, char: 'sheriff', shop: () => {} },
  'First run, Sheriff, one chip at a time, builds': {
    k: 3,
    char: 'sheriff',
    shop: builder,
    place: placeGreedy,
  },
  'First run, Sheriff, plans, builds': { k: 3, char: 'sheriff', shop: builder },
  'First run, Desperado, thins the pouch, builds': { k: 3, char: 'desperado', shop: thin },
  'Unlocked, Sheriff, plans, builds': { k: 3, char: 'sheriff', shop: builder, profile: FULL },
  'Unlocked, Sharpshooter, plans, builds': {
    k: 3,
    char: 'sharpshooter',
    shop: builder,
    profile: FULL,
  },
  'Unlocked, Quick Hand, plans, builds': { k: 3, char: 'quickhand', shop: builder, profile: FULL },
  'Unlocked, Desperado, random buys, random chips': {
    k: 3,
    char: 'desperado',
    shop: random,
    place: placeRandom,
    profile: FULL,
  },
};
const modsOf = (run) =>
  run.chamber.map((slot) => slot.mods.map((mod) => mod.id).join('+') || '-').join(' ');
/* one run of a bot. trace: optional array that gets one line per spin and per shop */
function playRun(bot, trace) {
  const run = engine.newRun({
    char: bot.char,
    profile: bot.profile ? bot.profile() : engine.newProfile(),
    challenge: bot.challenge || 0,
    posse: bot.posse,
  });
  let guard = 0,
    top = 0;
  if (trace) trace.push('bosses ' + run.bosses.join(' '));
  while (!run.over && guard++ < 5000) {
    if (run.phase === 'floor') engine.enter(run);
    else if (run.phase === 'place') {
      useAction(run);
      (bot.place || placeBest)(run, Math.min(bot.k, engine.room(run)));
      const result = engine.spin(run);
      top = Math.max(top, result.total);
      if (trace) trace.push('spin ' + JSON.stringify(run.log[run.log.length - 1]));
      engine.next(run);
    } else if (run.phase === 'shop') {
      bot.shop(run);
      finish(run, false);
      if (trace)
        trace.push(
          'shop R' +
            run.round +
            ' cash ' +
            run.cash +
            ' | bought ' +
            run.offers
              .filter((offer) => offer.sold)
              .map((offer) => engine.offerText(offer).name)
              .join(', ') +
            ' | posse ' +
            (run.posse.map((posseman) => posseman.id).join(' ') || '-') +
            ' | chamber ' +
            modsOf(run) +
            ' | pouch ' +
            run.pouch
              .map((chip) => chip.type + (chip.ability ? ':' + chip.ability : ''))
              .join(' ') +
            ' | wheel ' +
            run.wheel
              .map(
                (pocket) =>
                  pocket.num +
                  (pocket.mult ? 'm' + pocket.mult : '') +
                  (pocket.chips ? 'c' + pocket.chips : '') +
                  (pocket.cash ? '$' + pocket.cash : ''),
              )
              .join(' '),
        );
      engine.nextRound(run);
    }
  }
  return { R: run, top };
}
/* the golden run: every bot, a few runs each, on fixed seeds. Returns the trace as text */
function golden(runs = 6) {
  const out = [];
  try {
    for (const [name, bot] of Object.entries(BOTS))
      for (let runNumber = 0; runNumber < runs; runNumber++) {
        engine.setRandom(engine.seeded(1000 + runNumber));
        brnd = engine.seeded(5000 + runNumber);
        out.push('== ' + name + ' run ' + (runNumber + 1));
        const { R: run } = playRun(bot, out);
        out.push(
          'end ' +
            run.over +
            ' round ' +
            run.round +
            ' score ' +
            run.score +
            ' cash ' +
            run.cash +
            ' stats ' +
            JSON.stringify(run.stats),
        );
      }
    // easy targets, so the golden run also reaches the end of a won run
    const was = CFG.targets;
    CFG.targets = was.map((floorTargets) => floorTargets.map((target) => Math.round(target / 20)));
    try {
      for (let runNumber = 0; runNumber < 3; runNumber++) {
        engine.setRandom(engine.seeded(9000 + runNumber));
        brnd = engine.seeded(9500 + runNumber);
        out.push('== easy targets, unlocked, random buys run ' + (runNumber + 1));
        const { R: run } = playRun(
          { ...BOTS['Unlocked, Quick Hand, plans, builds'], shop: random },
          out,
        );
        out.push(
          'end ' +
            run.over +
            ' round ' +
            run.round +
            ' score ' +
            run.score +
            ' cash ' +
            run.cash +
            ' stats ' +
            JSON.stringify(run.stats),
        );
      }
    } finally {
      CFG.targets = was;
    }
  } finally {
    engine.setRandom(Math.random);
    brnd = Math.random;
  }
  return out.join('\n') + '\n';
}
module.exports = {
  BOTS,
  golden,
  playRun,
  placeBest,
  placeGreedy,
  builder,
  random,
  thin,
  picks,
  finish,
};
if (require.main === module) {
  const fs = require('fs'),
    args = process.argv.slice(2);
  if (args.includes('--save-golden')) {
    fs.writeFileSync(__dirname + '/golden.txt', golden());
    console.log('golden.txt saved. Add a line to GOLDEN.md saying why it changed.');
    process.exit(0);
  }
  const seedIndex = args.indexOf('--seed'),
    seed = seedIndex >= 0 ? +args[seedIndex + 1] : null;
  const runs = +args.find((arg, i) => /^\d+$/.test(arg) && i !== seedIndex + 1) || 2000;
  if (seed != null) {
    engine.setRandom(engine.seeded(seed));
    brnd = engine.seeded(seed + 1);
  }
  const totalRounds = engine.roundsInRun();
  for (const [name, bot] of Object.entries(BOTS)) {
    const cleared = Array(totalRounds).fill(0);
    let won = 0,
      top = 0;
    for (let runNumber = 0; runNumber < runs; runNumber++) {
      const { R: run, top: runTop } = playRun(bot);
      top = Math.max(top, runTop);
      for (let round = 1; round < run.round; round++) cleared[round - 1]++;
      if (run.over === 'won') {
        won++;
        cleared[totalRounds - 1]++;
      }
    }
    console.log(
      name.padEnd(46),
      'won',
      ((100 * won) / runs).toFixed(1).padStart(5) + '%',
      '| cleared',
      cleared
        .map(
          (count, i) =>
            (engine.isBossRound(i + 1) ? 'B' : 'R') +
            (i + 1) +
            ' ' +
            Math.round((100 * count) / runs),
        )
        .join(' '),
      '| best',
      top,
    );
  }
}
