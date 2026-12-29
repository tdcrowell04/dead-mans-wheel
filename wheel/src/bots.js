// Bots for the roulette builder. Run: node bots.js [runs] [--seed N]
// Rough balance reads only: "is anything broken or absurd". Never tune to bots alone.
// Bots only act through the functions a tap uses (E.enter, E.place, E.spin, E.next, E.act, E.buy, E.reroll, E.cut, E.sell, E.movePosse, E.moveMod, E.nextRound). They never write to the run.
// The golden run (golden.txt) is these bots on fixed seeds, one line per spin and per shop. test.js checks it is unchanged.
// After a change that is meant to change play or bot choices: node bots.js --save-golden, and add a line to GOLDEN.md saying why.
const E = require('./engine.js'),
  C = E.CFG;
let brnd = Math.random; // the bots' own choices (the random bot). Seeded with the game in golden runs
const KNOBS = { rerollAt: 8, shelves: ['chamber', 'main', 'bundles'] }; // shelves: the order the builder shops in. // the builder rerolls the main shelf while it has at least this much cash
const any = (a) => a[Math.floor(brnd() * a.length)];
const plain = (p) => !Object.keys(C.kinds).some((k) => p[k]);
// a placement of up to k chips built one chip at a time from `start`: each time the chip and spot that raise the average score most
// (E.expect, so wins, losses, combos and the boss rule are all counted). A chip is added only if it raises the average, except the first. Places nothing
function grow(R, k, start) {
  const pl = start.slice();
  while (pl.length < k) {
    let b = null;
    for (const c of R.hand) {
      if (pl.some((p) => p.id === c.id)) continue;
      for (const w of E.spots(c.type)) {
        const v = E.expect(R, [...pl, { id: c.id, where: w }]);
        if (!b || v > b.v) b = { id: c.id, where: w, v };
      }
    }
    if (!b || (pl.length && b.v <= E.expect(R, pl))) break;
    pl.push({ id: b.id, where: b.where });
  }
  return pl;
}
// the best of a few plans: chips one at a time, or every chip of one bet type piled on its best spot and then filled up one at a time
function placeBest(R, k) {
  const plans = [grow(R, k, [])];
  for (const t of new Set(R.hand.map((c) => c.type))) {
    const cs = R.hand.filter((c) => c.type === t).slice(0, k);
    if (cs.length < 2) continue;
    let best = null;
    for (const w of E.spots(t)) {
      const pl = cs.map((c) => ({ id: c.id, where: w })),
        v = E.expect(R, pl);
      if (!best || v > best.v) best = { pl, v };
    }
    plans.push(grow(R, k, best.pl));
  }
  const pl = plans.reduce((a, p) => (E.expect(R, p) > E.expect(R, a) ? p : a));
  for (const p of pl) E.place(R, p.id, p.where);
}
// chips one at a time only: a careful player who has not found piling chips on one bet
function placeGreedy(R, k) {
  for (const p of grow(R, k, [])) E.place(R, p.id, p.where);
}
// up to k chips from the hand, each on a random spot. Plays badly on purpose, so the golden run covers losing nets and hedges
function placeRandom(R, k) {
  for (const c of R.hand.slice(0, k)) E.place(R, c.id, any(E.spots(c.type)));
}
// the pocket to replace: a plain number that is not the one coming in (a zero cannot be replaced)
const spare = (R, N) => {
  const ok = (p) => !E.isZero(p.num) && p.num !== N;
  let k = R.wheel.findIndex((p) => plain(p) && ok(p));
  if (k < 0) k = R.wheel.findIndex(ok);
  return k < 0 ? 1 : k;
};
const KEY = { at: 'at', chip: 'id', slot: 's', item: 'item' };
// fill in every pick an offer asks for. rand: pick at random where there is a choice, else take the first that works
function picks(R, o, rand) {
  const a = {},
    take = (list) => (rand ? any(list) : list[0]);
  for (let g = 0; g < 8; g++) {
    const q = E.asks(o, a).find((x) => !(KEY[x] in a));
    if (!q) break;
    if (q === 'item') a.item = take(o.items.map((it, i) => i).filter((i) => !o.taken.includes(i)));
    else if (q === 'at') a.at = spare(R, (o.items ? o.items[a.item] : o).num);
    else if (q === 'slot')
      a.s = take(R.chamber.map((s, i) => i).filter((i) => E.slotRoom(R, i) > 0));
    else if (q === 'chip') a.id = (take(R.pouch.filter((c) => !c.ability)) || R.pouch[0]).id;
    else break;
  }
  return a;
}
// an opened bundle must be used up before the round can start
function finish(R, rand) {
  for (let g = 0; g < 10 && E.opened(R) >= 0; g++) {
    const i = E.opened(R);
    if (!E.buy(R, i, picks(R, R.offers[i], rand))) break;
  }
}
const rare = (id) => Object.keys(C.rarity).indexOf(C.posse[id].rarity);
// a full posse: when the shelf holds a rarer Posseman than the least rare one it has, and selling that one makes it affordable, sell it to make room
function makeRoom(R) {
  if (R.posse.length < C.posseMax) return false;
  const low = R.posse
    .map((me, k) => k)
    .sort(
      (a, b) =>
        rare(R.posse[a].id) - rare(R.posse[b].id) ||
        E.sellPrice(R.posse[a]) - E.sellPrice(R.posse[b]),
    )[0];
  const want = R.offers.some(
    (o) =>
      o.cat === 'posse' &&
      !o.sold &&
      rare(o.posse) > rare(R.posse[low].id) &&
      o.cost <= R.cash + E.sellPrice(R.posse[low]),
  );
  return want && E.sell(R, low);
}
// a Posseman that copies its left neighbour is no use first in line: send it to the end
function lineUp(R) {
  for (let g = 0; g < C.posseMax; g++) {
    const k = R.posse.findIndex((me, i) => E.copyOf(R, i) === -1);
    if (k < 0 || !E.movePosse(R, k, R.posse.length - 1)) break;
  }
}
// builder: buys whatever it can use, chamber shelf first, then the main shelf (Possemen), then bundles. New offers while it has spare cash
function builder(R) {
  for (let g = 0; g < 30; g++) {
    let did = makeRoom(R);
    const order = R.offers
      .map((o, i) => i)
      .sort(
        (a, b) =>
          KNOBS.shelves.indexOf(R.offers[a].shelf) - KNOBS.shelves.indexOf(R.offers[b].shelf),
      );
    for (const i of order) {
      const o = R.offers[i];
      if (did || o.sold || R.cash < o.cost || !E.usable(R, o)) continue;
      did = E.buy(R, i, picks(R, o, false));
      finish(R, false);
    }
    if (!did) {
      if (R.cash >= KNOBS.rerollAt && E.reroll(R)) continue;
      break;
    }
  }
  lineUp(R);
}
// random: buys whatever it can afford, picks at random, sometimes removes a chip, sells or moves a Posseman, or moves a modifier
function random(R) {
  for (let g = 0; g < 20; g++) {
    const open = R.offers
      .map((o, i) => i)
      .filter((i) => !R.offers[i].sold && R.cash >= R.offers[i].cost && E.usable(R, R.offers[i]));
    if (!open.length) break;
    const i = any(open);
    if (!E.buy(R, i, picks(R, R.offers[i], true))) break;
    finish(R, true);
  }
  if (brnd() < 0.3 && E.canCut(R)) E.cut(R, any(R.pouch).id);
  if (brnd() < 0.15 && R.posse.length) E.sell(R, Math.floor(brnd() * R.posse.length));
  if (brnd() < 0.3 && R.posse.length > 1)
    E.movePosse(R, Math.floor(brnd() * R.posse.length), Math.floor(brnd() * R.posse.length));
  if (brnd() < 0.3) {
    const from = R.chamber.map((s, i) => i).filter((i) => R.chamber[i].mods.length),
      to = R.chamber.map((s, i) => i).filter((i) => E.slotRoom(R, i) > 0);
    if (from.length && to.length) E.moveMod(R, any(from), 0, any(to));
  }
}
// thin: pays to remove chips down to the smallest pouch allowed, as far as its cash goes, keeping the bet type it has most of, then builds
function thin(R) {
  for (let g = 0; g < 10 && E.canCut(R); g++) {
    const count = (t) => R.pouch.filter((c) => c.type === t).length;
    const c = R.pouch.slice().sort((a, b) => count(a.type) - count(b.type))[0];
    if (!E.cut(R, c.id)) break;
  }
  builder(R);
}
// the character's once-a-round action: asked for a slot, take the one that fires with the most Mult
function useAction(R) {
  if (E.canAct(R) !== 'slot') return;
  const m = R.chamber.map((s, i) => E.slotMult(R, i) * E.ballsOf(R, i)),
    best = m.indexOf(Math.max(...m));
  if (best !== R.slot) E.act(R, { s: best });
}
const FULL = () => E.fullProfile();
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
const modsOf = (R) => R.chamber.map((s) => s.mods.map((m) => m.id).join('+') || '-').join(' ');
/* one run of bot B. trace: optional array that gets one line per spin and per shop */
function playRun(B, trace) {
  const R = E.newRun({
    char: B.char,
    profile: B.profile ? B.profile() : E.newProfile(),
    challenge: B.challenge || 0,
    posse: B.posse,
  });
  let g = 0,
    top = 0;
  if (trace) trace.push('bosses ' + R.bosses.join(' '));
  while (!R.over && g++ < 5000) {
    if (R.phase === 'floor') E.enter(R);
    else if (R.phase === 'place') {
      useAction(R);
      (B.place || placeBest)(R, Math.min(B.k, E.room(R)));
      const r = E.spin(R);
      top = Math.max(top, r.total);
      if (trace) trace.push('spin ' + JSON.stringify(R.log[R.log.length - 1]));
      E.next(R);
    } else if (R.phase === 'shop') {
      B.shop(R);
      finish(R, false);
      if (trace)
        trace.push(
          'shop R' +
            R.round +
            ' cash ' +
            R.cash +
            ' | bought ' +
            R.offers
              .filter((o) => o.sold)
              .map((o) => E.offerText(o).name)
              .join(', ') +
            ' | posse ' +
            (R.posse.map((me) => me.id).join(' ') || '-') +
            ' | chamber ' +
            modsOf(R) +
            ' | pouch ' +
            R.pouch.map((c) => c.type + (c.ability ? ':' + c.ability : '')).join(' ') +
            ' | wheel ' +
            R.wheel
              .map(
                (p) =>
                  p.num +
                  (p.mult ? 'm' + p.mult : '') +
                  (p.chips ? 'c' + p.chips : '') +
                  (p.cash ? '$' + p.cash : ''),
              )
              .join(' '),
        );
      E.nextRound(R);
    }
  }
  return { R, top };
}
/* the golden run: every bot, a few runs each, on fixed seeds. Returns the trace as text */
function golden(runs = 6) {
  const out = [];
  try {
    for (const [name, B] of Object.entries(BOTS))
      for (let k = 0; k < runs; k++) {
        E.setRandom(E.seeded(1000 + k));
        brnd = E.seeded(5000 + k);
        out.push('== ' + name + ' run ' + (k + 1));
        const { R } = playRun(B, out);
        out.push(
          'end ' +
            R.over +
            ' round ' +
            R.round +
            ' score ' +
            R.score +
            ' cash ' +
            R.cash +
            ' stats ' +
            JSON.stringify(R.stats),
        );
      }
    // easy targets, so the golden run also reaches the end of a won run
    const was = C.targets;
    C.targets = was.map((f) => f.map((t) => Math.round(t / 20)));
    try {
      for (let k = 0; k < 3; k++) {
        E.setRandom(E.seeded(9000 + k));
        brnd = E.seeded(9500 + k);
        out.push('== easy targets, unlocked, random buys run ' + (k + 1));
        const { R } = playRun(
          { ...BOTS['Unlocked, Quick Hand, plans, builds'], shop: random },
          out,
        );
        out.push(
          'end ' +
            R.over +
            ' round ' +
            R.round +
            ' score ' +
            R.score +
            ' cash ' +
            R.cash +
            ' stats ' +
            JSON.stringify(R.stats),
        );
      }
    } finally {
      C.targets = was;
    }
  } finally {
    E.setRandom(Math.random);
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
  const si = args.indexOf('--seed'),
    seed = si >= 0 ? +args[si + 1] : null;
  const runs = +args.find((a, i) => /^\d+$/.test(a) && i !== si + 1) || 2000;
  if (seed != null) {
    E.setRandom(E.seeded(seed));
    brnd = E.seeded(seed + 1);
  }
  const N = E.roundsInRun();
  for (const [name, B] of Object.entries(BOTS)) {
    const cleared = Array(N).fill(0);
    let won = 0,
      top = 0;
    for (let k = 0; k < runs; k++) {
      const { R, top: t } = playRun(B);
      top = Math.max(top, t);
      for (let r = 1; r < R.round; r++) cleared[r - 1]++;
      if (R.over === 'won') {
        won++;
        cleared[N - 1]++;
      }
    }
    console.log(
      name.padEnd(46),
      'won',
      ((100 * won) / runs).toFixed(1).padStart(5) + '%',
      '| cleared',
      cleared
        .map(
          (c, i) =>
            (E.isBossRound(i + 1) ? 'B' : 'R') + (i + 1) + ' ' + Math.round((100 * c) / runs),
        )
        .join(' '),
      '| best',
      top,
    );
  }
}
