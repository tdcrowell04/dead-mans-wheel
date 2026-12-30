// Rule checks for the roulette builder. Run: node test.js
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import engine from './engine.js';
import * as bots from './bots.js';
import * as build from './build.js';
const CFG = engine.CFG;
// the source of the rules: engine.js (the front door) and every file in engine/
const ENGINE_FILES = [
  'engine.js',
  ...fs
    .readdirSync(import.meta.dirname + '/engine')
    .filter((file) => file.endsWith('.js'))
    .sort()
    .map((file) => 'engine/' + file),
];
// the source of the screen code: page.js (what runs when the page opens) and every file in screen/
const SCREEN_FILES = [
  'page.js',
  ...fs
    .readdirSync(import.meta.dirname + '/screen')
    .filter((file) => file.endsWith('.js'))
    .sort()
    .map((file) => 'screen/' + file),
];
// all of the screen code as one text, for the checks that look for a piece of it
const screenSource = () =>
  SCREEN_FILES.map((file) => fs.readFileSync(import.meta.dirname + '/' + file, 'utf8')).join('\n');
let passed = 0;
const test = (name, body) => {
  engine.setRandom(Math.random);
  try {
    body();
  } catch (error) {
    console.error('FAILED: ' + name);
    throw error;
  }
  passed++;
};
const idx = (run, num) => run.wheel.findIndex((pocket) => pocket.num === num);
const FULL = () => engine.fullProfile();
// a run sat down at round 1 whose hand is exactly these chip types (ids 900, 901...). opts go to newRun
const withHand = (types, opts = {}) => {
  const run = engine.newRun({ profile: FULL(), char: 'sharpshooter', ...opts }); // the Sharpshooter adds nothing to a score
  engine.enter(run);
  run.hand = types.map((type, i) => ({ id: 900 + i, type, ability: null }));
  run.draw = [];
  run.discard = [];
  run.placed = [];
  return run;
};
// put the run in the boss round of floor 1 under one boss rule
const underBoss = (run, boss) => {
  run.round = CFG.house.rounds + 1;
  run.bosses[0] = boss;
  return run;
};
const mod = (run, slotIndex, id, copies = 1) => {
  for (let guard = 0; guard < copies; guard++) run.chamber[slotIndex].mods.push({ id });
}; // `copies` copies of a modifier on slot `slotIndex`
const one = (type, id = 950) => ({ id, type, ability: null });
// a Posseman as a run holds it
const man = (id, value) => ({
  id,
  v: value == null ? (engine.POSSE[id].start ? engine.POSSE[id].start() : 0) : value,
  cost: CFG.rarity[CFG.posse[id].rarity].cost,
});
// a run with these Possemen and this hand, chips placed in order: with(['drifter'], [['evens', 'red'], ['dozen', 2]])
const posse = (ids, bets, opts = {}) => {
  const run = withHand(
    bets.map((bet) => bet[0]),
    { posse: ids, ...opts },
  );
  bets.forEach((bet, i) => assert(engine.place(run, 900 + i, bet[1])));
  return run;
};
const at = (run, num) => engine.scoreAt(run, idx(run, num));
const shelf = (run, ...offers) => {
  run.phase = 'shop';
  run.cash = 50;
  run.offers = offers.map((offer) => ({ sold: false, tier: 'common', ...offer }));
};
// every chip of the pouch is in exactly one place
const conserved = (run, ids) =>
  assert.deepEqual(
    [
      ...run.draw,
      ...run.discard,
      ...run.hand,
      ...run.back,
      ...run.held.map((heldBet) => heldBet.chip),
    ]
      .map((chip) => chip.id)
      .sort(),
    ids.slice().sort(),
  );

/* ---------- the wheel and the bets ---------- */
test("the wheel has 38 pockets: 1 to 36 once each, plus the house's 0 and 00", () => {
  const run = engine.newRun();
  assert.equal(run.wheel.length, 38);
  const nums = run.wheel.map((pocket) => pocket.num);
  for (let num = 1; num <= 36; num++) assert.equal(nums.filter((drawn) => drawn === num).length, 1);
  assert.deepEqual(nums.filter(engine.isZero).sort(), ['0', '00']);
  assert(!run.wheel.some((pocket) => engine.isZero(pocket.num) && pocket.red));
});
test('you start with 12 chips, 6 Even Money and 6 Dozen, draw 5 and may place at most 3', () => {
  const run = engine.newRun();
  assert.deepEqual(
    run.pouch.map((chip) => chip.type),
    [
      'evens',
      'evens',
      'evens',
      'evens',
      'evens',
      'evens',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
    ],
  );
  assert.equal(run.pouch.length, 12);
  assert.deepEqual(run.posse, []);
  assert.equal(run.phase, 'floor');
  assert(engine.enter(run));
  assert.equal(run.hand.length, CFG.hand);
  const [chipA, chipB, chipC, chipD] = run.hand;
  assert(engine.place(run, chipA.id, engine.spots(chipA.type)[0]));
  assert(engine.place(run, chipB.id, engine.spots(chipB.type)[0]));
  assert(engine.place(run, chipC.id, engine.spots(chipC.type)[0]));
  assert(!engine.place(run, chipD.id, engine.spots(chipD.type)[0]), 'a fourth chip is refused');
  assert(
    !engine.place(run, chipA.id, engine.spots(chipA.type)[1]),
    'a chip already down is refused',
  );
});
test('real roulette odds: even money 1 to 1, Dozen 2, Line 5, Street 11, Straight 35, and every bet is fair on 36 numbers', () => {
  const types = CFG.types;
  assert.deepEqual(
    [types.evens.odds, types.dozen.odds, types.line.odds, types.street.odds, types.straight.odds],
    [1, 2, 5, 11, 35],
  );
  for (const type in types)
    assert.equal(
      (types[type].odds + 1) * types[type].covers,
      engine.NUMS.length,
      type + ' is not real roulette odds',
    );
});
test('coverage: 17 is black and odd, in dozen 2, line 3 (13 to 18), street 6 (16 to 18)', () => {
  assert(engine.covers('evens', 'black', 17));
  assert(!engine.covers('evens', 'red', 17));
  assert(engine.covers('evens', 'odd', 17));
  assert(!engine.covers('evens', 'even', 17));
  assert(engine.covers('evens', 'even', 18));
  assert(engine.covers('dozen', 2, 17));
  assert(engine.covers('line', 3, 17));
  assert(engine.covers('street', 6, 17));
  assert(engine.covers('straight', 17, 17));
  assert.equal(engine.spotName('line', 3), '13 to 18');
  assert.equal(engine.betName('dozen', 1), 'Dozen 1 to 12');
  assert.equal(engine.betName('evens', 'red'), 'Red');
  assert.equal(engine.betName('evens', 'even'), 'Even');
  assert.deepEqual(engine.spots('evens'), ['red', 'black', 'odd', 'even']);
});
test('each chip is a bet: a hit wins the bet at its odds, a miss loses the bet, and a lone miss scores 0', () => {
  for (const [type, where, num, win] of [
    ['evens', 'red', 16, 10],
    ['evens', 'even', 16, 10],
    ['dozen', 2, 16, 20],
    ['line', 3, 16, 50],
    ['street', 6, 16, 110],
    ['straight', 16, 16, 350],
  ]) {
    const run = withHand([type]);
    engine.place(run, 900, where);
    const scored = engine.scoreAt(run, idx(run, 16));
    assert.equal(scored.won, win);
    assert.equal(scored.total, win * CFG.chamber.baseMult);
    assert.deepEqual(engine.stakes(run, run.hand[0]), { bet: CFG.bet, win, lose: CFG.bet });
    const scored2 = engine.scoreAt(run, idx(run, 1));
    if (type !== 'evens') {
      assert.equal(scored2.hits.length, 0);
      assert.equal(scored2.lost, CFG.bet);
      assert.equal(scored2.net, -CFG.bet);
      assert.equal(scored2.total, 0);
    }
  }
});
test('chips stack: three chips on one bet are three bets on it', () => {
  const run = withHand(['evens', 'evens', 'evens']);
  assert(engine.place(run, 900, 'red'));
  assert(engine.place(run, 901, 'red'));
  assert(engine.place(run, 902, 'red'));
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.won, 30);
  assert.equal(scored.hits.length, 3);
  assert.equal(engine.scoreAt(run, idx(run, 17)).lost, 30);
});
test('Mult applies to the net of every chip, and a losing net scores 0 (the worked examples)', () => {
  // 10 Red + 10 Black, Red hits, x2: (10 - 10) x 2 = 0
  let run = withHand(['evens', 'evens']);
  engine.place(run, 900, 'red');
  engine.place(run, 901, 'black');
  mod(run, 0, 'mult'); // +2 Mult on a x1 slot is x3; the point is the net
  let scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.net, 0);
  assert.equal(scored.total, 0);
  // 20 Black + 10 Red, Red hits: net -10, scores 0
  run = withHand(['evens', 'evens', 'evens']);
  engine.place(run, 900, 'black');
  engine.place(run, 901, 'black');
  engine.place(run, 902, 'red');
  scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.net, -10);
  assert.equal(scored.chips, 0);
  assert.equal(scored.total, 0);
  // two Dozens, one hits, x3: (20 - 10) x 3 = +30
  run = withHand(['dozen', 'dozen']);
  engine.place(run, 900, 1);
  engine.place(run, 901, 2);
  mod(run, 0, 'mult');
  assert.equal(engine.slotMult(run, 0), 3);
  scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.net, 10);
  assert.equal(scored.mult, 3);
  assert.equal(scored.total, 30);
});
test('a spin never lowers your score, whatever is down and wherever the ball stops', () => {
  engine.setRandom(engine.seeded(4));
  for (let guard = 0; guard < 60; guard++) {
    const run = withHand(['evens', 'evens', 'dozen', 'line', 'straight']);
    for (const chip of run.hand.slice(guard % 3, (guard % 3) + 3)) {
      const spots = engine.spots(chip.type);
      engine.place(run, chip.id, spots[(guard * 7) % spots.length]);
    }
    run.wheel.forEach((pocket, i) => assert(engine.scoreAt(run, i).total >= 0));
    const was = (run.score = 40);
    engine.spin(run);
    assert(run.score >= was);
  }
});
test('zeros: every bet loses there except a Straight on that zero, which pays at its odds; nothing is locked in a normal round', () => {
  for (const type in CFG.types)
    if (!CFG.types[type].zeros)
      for (const where of engine.spots(type))
        for (const zero of ['0', '00']) assert(!engine.covers(type, where, zero));
  assert(engine.spots('straight').includes('0') && engine.spots('straight').includes('00'));
  assert.equal(engine.spots('dozen').length, 3);
  assert.equal(engine.spots('street').length, 12);
  const run = withHand(['straight', 'evens']);
  engine.place(run, 900, '00');
  engine.place(run, 901, 'red');
  const scored = engine.scoreAt(run, idx(run, '00'));
  assert.equal(scored.won, 350);
  assert.equal(scored.lost, 10);
  assert.equal(scored.total, 340);
  const run2 = withHand(['evens']);
  engine.place(run2, 900, 'red');
  const result = engine.spin(run2, idx(run2, '0'));
  assert.equal(result.total, 0);
  assert.equal(result.locked, 0);
  assert.equal(run2.held.length, 0);
});

/* ---------- rounds, floors and bosses ---------- */
test('clear the target to reach the shop; run out of spins and the run ends', () => {
  let run = withHand(['evens']);
  engine.place(run, 900, 'red');
  run.score = 9999;
  engine.spin(run, idx(run, 16));
  engine.next(run);
  assert.equal(run.phase, 'shop');
  assert.equal(run.cash, CFG.cash.start + CFG.cash.perRound + (CFG.spins - 1) * CFG.cash.perSpare);
  assert.equal(run.cleared.spare, CFG.spins - 1);
  run = withHand(['evens']);
  run.spinsLeft = 1;
  engine.place(run, 900, 'red');
  engine.spin(run, idx(run, 17));
  engine.next(run);
  assert.equal(run.over, 'lost');
  assert.equal(run.phase, 'over');
});
test('the house: 8 floors of 2 rounds and a boss, 24 rounds; a run meets every boss rule once and then the final boss; a menu before each floor shows the rounds and the boss rule', () => {
  const bossRound = CFG.house.rounds + 1,
    pool = Object.keys(engine.BOSSES).filter(
      (boss) => CFG.bosses[boss] && !engine.BOSSES[boss].final,
    ),
    fin = Object.keys(engine.BOSSES).filter(
      (boss) => CFG.bosses[boss] && engine.BOSSES[boss].final,
    );
  assert.equal(engine.roundsInRun(), 24);
  assert.equal(bossRound, 3);
  assert.equal(CFG.targets.length, CFG.house.floors);
  for (const floorTargets of CFG.targets) assert.equal(floorTargets.length, bossRound);
  assert.equal(fin.length, 1, 'one final boss');
  assert.equal(
    CFG.house.floors,
    pool.length + 1,
    'a floor for every boss rule, and one for the final boss',
  );
  assert.deepEqual([3, 6, 24].map(engine.isBossRound), [true, true, true]);
  assert(![1, 2, 4, 5, 7, 23].some(engine.isBossRound));
  const orders = new Set();
  for (let attempt = 0; attempt < 20; attempt++) {
    const bosses = engine.newRun().bosses;
    assert.equal(bosses.length, CFG.house.floors);
    assert.equal(bosses[bosses.length - 1], fin[0], 'the final boss is always last');
    assert.deepEqual(bosses.slice(0, -1).sort(), pool.slice().sort(), 'every boss rule, once');
    orders.add(bosses.join(' '));
  }
  assert(orders.size > 1, 'the order changes from run to run');
  const run = engine.newRun();
  assert.equal(run.phase, 'floor');
  assert(!engine.spin(run), 'no spin from the menu');
  const plan = engine.floorPlan(run);
  assert.deepEqual(
    plan.map((placement) => placement.round),
    [1, 2, 3],
  );
  assert.deepEqual(
    plan.map((placement) => placement.target),
    CFG.targets[0],
  );
  assert.deepEqual(
    plan.map((placement) => placement.boss),
    [null, null, run.bosses[0]],
  );
  // play through floor 1 on a huge score: after the boss the next floor's menu comes up
  let menus = 0;
  for (let guard = 0; guard < 200 && run.round <= bossRound + 1 && !run.over; guard++) {
    if (run.phase === 'floor') {
      menus++;
      if (run.round === bossRound + 1) break;
      engine.enter(run);
    } else if (run.phase === 'place') {
      engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
      run.score = 99999;
      engine.spin(run);
      engine.next(run);
    } else if (run.phase === 'shop') engine.nextRound(run);
  }
  assert.equal(menus, 2);
  assert.equal(run.round, bossRound + 1);
  assert.equal(run.phase, 'floor');
  assert.equal(engine.floorPlan(run)[bossRound - 1].boss, run.bosses[1]);
  assert.equal(run.stats.sum.bossesBeaten, 1);
  assert.equal(run.stats.sum.roundsCleared, bossRound);
});
test('targets rise through the run, and a boss raises the target', () => {
  const all = Array.from({ length: engine.roundsInRun() }, (_, index) =>
      engine.targetOf(index + 1),
    ),
    rounds = CFG.house.rounds;
  for (let index = 1; index < all.length; index++) assert(all[index] > all[index - 1]);
  for (const floorTargets of CFG.targets)
    assert(
      floorTargets[rounds] - floorTargets[rounds - 1] >
        floorTargets[rounds - 1] - floorTargets[rounds - 2],
      'the boss step is the biggest on its floor',
    );
});
test('boss: a chip on a spot that had a chip last spin wins half; the first spin of the round is free; the round after starts clean', () => {
  const run = underBoss(withHand(['evens', 'dozen', 'evens', 'dozen']), 'repeat'),
    ids = run.hand.map((chip) => chip.id),
    full = engine.stakes(run, run.hand[0]).win;
  assert.deepEqual(run.prev, []);
  assert.equal(
    engine.stakes(run, run.hand[0], undefined, undefined, 'red').win,
    full,
    'nothing was bet last spin',
  );
  engine.place(run, ids[0], 'red');
  engine.place(run, ids[1], engine.spots('dozen')[0]);
  const result = engine.spin(run, idx(run, 16));
  assert.equal(
    result.balls[0].hits.find((hit) => hit.id === ids[0]).chips,
    full,
    'first spin: full pay',
  );
  assert.deepEqual(run.prev, ['evens:red', 'dozen:' + engine.spots('dozen')[0]]);
  engine.next(run);
  run.hand = [{ id: ids[2], type: 'evens', ability: null }];
  run.placed = [];
  assert.equal(
    engine.stakes(run, run.hand[0], undefined, undefined, 'red').win,
    full / 2,
    'red again: half',
  );
  assert.equal(
    engine.stakes(run, run.hand[0], undefined, undefined, 'black').win,
    full,
    'another spot: full',
  );
  assert.equal(
    engine.stakes(run, run.hand[0]).win,
    full,
    'a chip not yet on a spot shows its full pay',
  );
  assert(engine.betLast(run, 'evens', 'red'));
  assert(!engine.betLast(run, 'evens', 'black'));
  assert(!engine.betLast(run, 'dozen', 'red'));
  engine.place(run, ids[2], 'red');
  const result2 = engine.spin(run, idx(run, 16));
  assert.equal(result2.balls[0].hits[0].chips, full / 2);
  assert.equal(result2.boss, 'repeat');
  run.score = 1e6;
  engine.next(run);
  assert.equal(run.phase, 'shop');
  engine.nextRound(run);
  assert.deepEqual(run.prev, [], 'a new round starts clean');
  assert.match(
    engine.bossText('repeat'),
    /^Chips on a spot you bet on last spin win half when they hit\.$/,
  );
  // not a boss round: the same spot twice pays in full
  const run2 = withHand(['evens', 'evens']);
  engine.place(run2, run2.hand[0].id, 'red');
  engine.spin(run2, idx(run2, 16));
  assert.deepEqual(run2.prev, ['evens:red']);
  assert(!engine.betLast(run2, 'evens', 'red'));
  assert.equal(
    engine.stakes(run2, { id: 901, type: 'evens', ability: null }, undefined, undefined, 'red').win,
    full,
  );
});
test("the final boss: each spin one of the run's boss rules is in force, in the order the run met them", () => {
  const run = withHand(['evens']);
  run.char = null;
  run.round = engine.roundsInRun();
  const pool = run.bosses.slice(0, -1);
  assert(engine.BOSSES[engine.bossOf(run, CFG.house.floors)].final);
  assert.equal(pool.length, CFG.spins, 'a spin for every rule');
  for (let turn = 0; turn < CFG.spins; turn++) {
    run.spinsLeft = CFG.spins - turn;
    assert.deepEqual(engine.bossTurn(run), { n: turn + 1, of: CFG.spins, id: pool[turn] });
    assert.equal(engine.bossNow(run), pool[turn]);
  }
  assert.equal(engine.say.finalTurn({ n: 3, of: 7 }), 'Final boss · spin 3 of 7');
  assert.equal(engine.say.bossName('final'), 'Final boss');
  assert.equal(engine.say.bossName('lock'), 'Boss');
  // the rule in force is the one the spin is scored under and logged with
  run.spinsLeft = CFG.spins - pool.indexOf('outside');
  engine.place(run, run.hand[0].id, 'red');
  const res = engine.spin(run, idx(run, 16));
  assert.equal(res.boss, 'outside');
  assert.equal(
    res.balls[0].hits[0].chips,
    CFG.bet * CFG.types.evens.odds * CFG.bosses.outside.pays,
  );
  assert.equal(run.log[run.log.length - 1].boss, 'outside');
  // no other round has turns; the Sheriff's first spin is still free of the rule
  const run2 = withHand(['evens']);
  run2.round = CFG.house.rounds + 1;
  assert.equal(engine.bossTurn(run2), null);
  run2.round = 1;
  assert.equal(engine.bossTurn(run2), null);
  const run3 = engine.newRun({ char: 'sheriff' });
  run3.round = engine.roundsInRun();
  run3.phase = 'place';
  assert.equal(engine.bossNow(run3), null);
  assert.equal(engine.bossTurn(run3).n, 1);
  run3.spinsLeft--;
  assert.equal(engine.bossNow(run3), run3.bosses[1]);
  // beating it wins the run
  const run4 = withHand(['evens']);
  run4.round = engine.roundsInRun();
  engine.place(run4, run4.hand[0].id, 'red');
  run4.score = 1e9;
  engine.spin(run4, idx(run4, 16));
  engine.next(run4);
  assert.equal(run4.over, 'won');
});
test('boss rules only apply in the boss round', () => {
  const run = withHand(['evens']);
  run.bosses[0] = 'outside';
  engine.place(run, 900, 'red');
  assert.equal(engine.bossNow(run), null);
  assert.equal(engine.scoreAt(run, idx(run, 16)).won, 10);
  run.round = CFG.house.rounds + 1;
  run.char = 'desperado';
  assert.equal(engine.bossNow(run), 'outside');
});
test('boss 1 and 2: outside bets (Red, Black, Odd, Even) pay half; Dozens pay half', () => {
  let run = underBoss(withHand(['evens', 'evens', 'dozen']), 'outside');
  engine.place(run, 900, 'red');
  engine.place(run, 901, 'even');
  engine.place(run, 902, 2);
  let scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(
    scored.hits.map((hit) => hit.chips),
    [5, 5, 20],
  );
  assert.equal(engine.stakes(run, run.hand[0]).lose, 10);
  run = underBoss(withHand(['evens', 'dozen']), 'dozens');
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(
    scored.hits.map((hit) => hit.chips),
    [10, 10],
  );
});
test("boss 3: a missed Straight or Street eats double from that spin's winnings, and still never below 0", () => {
  const run = underBoss(withHand(['straight', 'street', 'dozen']), 'hungry');
  engine.place(run, 900, 5);
  engine.place(run, 901, 1);
  engine.place(run, 902, 2);
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.won, 20);
  assert.equal(scored.lost, 40);
  assert.equal(scored.total, 0);
  const run2 = underBoss(withHand(['straight', 'line']), 'hungry');
  engine.place(run2, 900, 5);
  engine.place(run2, 901, 3);
  assert.equal(engine.scoreAt(run2, idx(run2, 16)).net, 50 - 20);
  const run3 = underBoss(withHand(['dozen', 'line']), 'hungry');
  engine.place(run3, 900, 1);
  engine.place(run3, 901, 3);
  assert.equal(engine.scoreAt(run3, idx(run3, 16)).lost, 10, 'other bets lose the plain bet');
});
test("boss 4: chips on 3 or more bets cap the whole spin's Mult at 2; three chips on one bet are one bet", () => {
  const run = underBoss(withHand(['evens', 'dozen', 'line']), 'crowd');
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  engine.place(run, 902, 3);
  mod(run, 0, 'mult', 3);
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.mult, CFG.bosses.crowd.cap);
  assert.equal(scored.cap, 2);
  assert.equal(scored.total, (10 + 20 + 50) * 2, 'the cap is on the whole spin, not one bet');
  engine.unplace(run, 902);
  assert(engine.scoreAt(run, idx(run, 16)).mult > 2, 'two bets are not capped');
  const run2 = underBoss(withHand(['evens', 'evens', 'evens']), 'crowd');
  engine.place(run2, 900, 'red');
  engine.place(run2, 901, 'red');
  engine.place(run2, 902, 'red');
  assert.equal(engine.scoreAt(run2, idx(run2, 16)).mult, 1 + CFG.combos.stack.mult);
  assert.equal(engine.scoreAt(run2, idx(run2, 16)).cap, null);
});
test('boss 5: chamber slots fire at x1: Mult modifiers do nothing, the others still work', () => {
  const run = underBoss(withHand(['evens']), 'flat');
  engine.place(run, 900, 'red');
  mod(run, 0, 'mult');
  mod(run, 0, 'chips');
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.mult, CFG.chamber.baseMult);
  assert.equal(scored.slotChips, CFG.mods.chips.add);
  assert.equal(scored.total, 10 + CFG.mods.chips.add);
  run.round = CFG.house.rounds; // not a boss round
  assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 1 + CFG.mods.mult.add);
});
test('boss 6: a zero you have no chip on locks your chips for one spin: they take a spot and score nothing', () => {
  const run = underBoss(withHand(['evens', 'dozen']), 'lock');
  run.pouch = run.hand.slice();
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  const result = engine.spin(run, idx(run, '0'));
  assert.equal(result.total, 0);
  assert.equal(result.locked, 2);
  assert.deepEqual(
    run.held.map((heldBet) => [heldBet.chip.id, heldBet.where, heldBet.locked]),
    [
      [900, 'red', true],
      [901, 2, true],
    ],
  );
  engine.next(run);
  conserved(run, [900, 901]);
  assert.equal(run.hand.length, 0);
  assert.equal(engine.room(run), CFG.place - 2);
  const result2 = engine.spin(run, idx(run, 16)); // locked chips alone can be spun, and a spot they would cover scores nothing
  assert(result2);
  assert.equal(result2.total, 0);
  assert.equal(run.held.length, 0);
  engine.next(run);
  conserved(run, [900, 901]);
  assert.equal(run.hand.length, 2);
  // a chip on the zero wins, and nothing is locked
  const run2 = underBoss(withHand(['straight', 'evens']), 'lock');
  engine.place(run2, 900, '0');
  engine.place(run2, 901, 'red');
  const result3 = engine.spin(run2, idx(run2, '0'));
  assert.equal(result3.total, 340);
  assert.equal(result3.locked, 0);
  // clearing the round frees locked chips
  const run3 = underBoss(withHand(['evens']), 'lock');
  engine.place(run3, 900, 'red');
  run3.score = 99999;
  engine.spin(run3, idx(run3, '00'));
  assert.equal(run3.held.length, 1);
  engine.next(run3);
  assert.equal(run3.phase, 'shop');
  assert.equal(run3.held.length, 0);
});
test('every boss has a rule in the table and text built from its numbers', () => {
  assert.equal(Object.keys(engine.BOSSES).length, 8);
  for (const boss in engine.BOSSES) {
    assert(CFG.bosses[boss]);
    assert(engine.bossText(boss).length > 10);
  }
  assert.equal(
    engine.bossText('outside'),
    'Red, Black, Odd and Even chips win half when they hit.',
  );
  assert.equal(engine.bossText('dozens'), 'Dozen and Column chips win half when they hit.');
  assert.equal(engine.bossText('flat'), 'Chamber Mult modifiers do nothing.');
  const was = [CFG.bosses.crowd.cap, CFG.bosses.crowd.bets, CFG.bosses.hungry.loses];
  try {
    CFG.bosses.crowd.cap = 4;
    CFG.bosses.crowd.bets = 2;
    CFG.bosses.hungry.loses = 3;
    assert.match(engine.bossText('crowd'), /2 or more different bets.*over 4/);
    assert.match(engine.bossText('hungry'), /triple/);
  } finally {
    [CFG.bosses.crowd.cap, CFG.bosses.crowd.bets, CFG.bosses.hungry.loses] = was;
  }
});
test('clearing the last boss wins the run', () => {
  const run = withHand(['evens']);
  run.round = engine.roundsInRun();
  engine.place(run, 900, 'red');
  run.score = 1e6;
  engine.spin(run, idx(run, 16));
  engine.next(run);
  assert.equal(run.over, 'won');
  assert.equal(run.phase, 'over');
  assert.equal(run.stats.sum.bossesBeaten, 1);
});

/* ---------- the chamber ---------- */
test('the chamber fires in order and keeps turning across rounds', () => {
  const run = engine.newRun();
  engine.enter(run);
  run.chamber.forEach((slot, i) => {
    for (let copy = 0; copy < i; copy++) if (slot.mods.length < 3) slot.mods.push({ id: 'mult' });
  });
  const fired = [];
  for (let guard = 0; guard < 9; guard++) {
    engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
    const result = engine.spin(run);
    fired.push(result.slot);
    run.score = guard === 6 ? 99999 : 0;
    engine.next(run);
    if (run.phase === 'shop') engine.nextRound(run);
  }
  assert.deepEqual(fired, [0, 1, 2, 3, 4, 5, 0, 1, 2]);
  assert.equal(run.round, 2);
});
test('a slot holds up to 3 modifiers, and any of them stack', () => {
  const modOffer = (id) => ({ cat: 'mod', mod: id, cost: CFG.mods[id].cost });
  const run = engine.newRun();
  shelf(run, modOffer('mult'), modOffer('mult'), modOffer('mult'), modOffer('chips'));
  assert(!engine.buy(run, 0, {}), 'you pick the slot');
  assert(!engine.buy(run, 0, { s: 9 }));
  assert.equal(run.cash, 50);
  assert(engine.buy(run, 0, { s: 2 }));
  assert(engine.buy(run, 1, { s: 2 }));
  assert(engine.buy(run, 2, { s: 2 }));
  assert.equal(run.chamber[2].mods.length, CFG.chamber.maxMods);
  assert.deepEqual(engine.slotCount(run, 2), { mult: 3 });
  assert.equal(engine.slotMult(run, 2), 1 + 3 * CFG.mods.mult.add);
  assert.deepEqual(
    run.chamber[2].mods[0],
    { id: 'mult' },
    'a modifier is just its id: no stronger rare copies',
  );
  assert(!engine.buy(run, 3, { s: 2 }), 'a full slot is refused');
  assert.equal(run.cash, 50 - 3 * CFG.mods.mult.cost);
  assert(engine.buy(run, 3, { s: 0 }));
  assert.equal(engine.slotRoom(run, 0), 2);
  assert.deepEqual(Object.keys(engine.MODS), ['mult', 'chips', 'cash', 'bounce', 'magnet']);
  assert.equal(CFG.mods.chips.name, 'Score');
});
test('Mult, Chips and Cash modifiers: Mult always, Chips and Cash only if a chip hits', () => {
  const run = withHand(['evens']);
  engine.place(run, 900, 'red');
  mod(run, 0, 'mult');
  mod(run, 0, 'chips');
  mod(run, 0, 'cash');
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.slotMult, 1 + CFG.mods.mult.add);
  assert.equal(scored.chips, 10 + CFG.mods.chips.add);
  assert.equal(scored.cash, CFG.mods.cash.add);
  assert.equal(scored.total, (10 + CFG.mods.chips.add) * (1 + CFG.mods.mult.add));
  const scored2 = engine.scoreAt(run, idx(run, 17));
  assert.equal(scored2.total, 0);
  assert.equal(scored2.cash, 0);
  assert.equal(scored2.slotChips, 0);
  const cash = run.cash;
  engine.spin(run, idx(run, 16));
  assert.equal(run.cash, cash + CFG.mods.cash.add);
  // the modifiers belong to the slot: the next slot fires plain
  run.score = 0;
  engine.next(run);
  run.hand = [one('evens')];
  engine.place(run, 950, 'red');
  assert.equal(engine.scoreAt(run, idx(run, 16)).total, 10);
});
test('Bounce: if nothing hits, the ball rolls once more per Bounce; a hit stops it, and the pocket it bounced off pays nothing', () => {
  const run = withHand(['evens']);
  engine.place(run, 900, 'red');
  mod(run, 0, 'bounce');
  run.wheel[idx(run, 17)].cash = 5;
  const cash = run.cash,
    result = engine.spin(run, [idx(run, 17), idx(run, 16), idx(run, 18)]);
  assert.deepEqual(result.balls[0].missed, [17]);
  assert.equal(result.balls[0].pocket.num, 16);
  assert.equal(result.total, 10);
  assert.equal(run.cash, cash);
  const run2 = withHand(['evens']);
  engine.place(run2, 900, 'red');
  mod(run2, 0, 'bounce', 2);
  const result2 = engine.spin(run2, [idx(run2, 17), idx(run2, 15), idx(run2, 13), idx(run2, 16)]);
  assert.deepEqual(result2.balls[0].missed, [17, 15]);
  assert.equal(result2.balls[0].pocket.num, 13);
  assert.equal(result2.total, 0);
  const run3 = withHand(['evens']);
  engine.place(run3, 900, 'red');
  mod(run3, 0, 'bounce');
  assert.deepEqual(
    engine.spin(run3, [idx(run3, 16), idx(run3, 17)]).balls[0].missed,
    [],
    'a hit does not bounce',
  );
});
test('Twin Guns: 2 balls a spin; each ball scores on its own, a miss counts for nothing, hits add up', () => {
  const run = posse(
    ['twinguns'],
    [
      ['dozen', 2],
      ['evens', 'black'],
    ],
  );
  assert.equal(engine.ballsOf(run, 0), 2);
  const result = engine.spin(run, [idx(run, 16), idx(run, 1)]); // ball 1: Dozen hits, Black misses: 20 - 10. ball 2: both miss: nothing
  assert.equal(result.balls.length, 2);
  assert.deepEqual(
    result.balls.map((ball) => ball.total),
    [10, 0],
  );
  assert.equal(result.total, 10);
  const run2 = posse(['twinguns', 'copycat'], [['dozen', 2]]);
  mod(run2, 0, 'mult'); // a Copycat to its right fires a third
  const result2 = engine.spin(run2, [idx(run2, 16), idx(run2, 17), idx(run2, 1)]);
  assert.equal(result2.balls.length, 3);
  assert.equal(result2.total, 20 * 3 + 20 * 3 + 0);
  assert.equal(run2.score, 120);
});
test("Twin Guns with Bounce re-rolls each ball that missed; a zero's lock needs every ball on a zero", () => {
  const run = posse(['twinguns'], [['dozen', 2]]);
  mod(run, 0, 'bounce');
  const result = engine.spin(run, [idx(run, 16), idx(run, 1), idx(run, 17)]); // ball 1 hits at once (no bounce). ball 2 misses on 1, bounces, hits 17
  assert.deepEqual(
    result.balls.map((ball) => ball.missed),
    [[], [1]],
  );
  assert.equal(result.total, 40);
  const run2 = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(
    engine.spin(run2, [idx(run2, '0'), idx(run2, 17)]).locked,
    0,
    'one ball off the zeros: no lock',
  );
  const run3 = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(engine.spin(run3, [idx(run3, '0'), idx(run3, '00')]).locked, 1);
  const run4 = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(
    engine.spin(run4, [idx(run4, '0'), idx(run4, 16)]).locked,
    0,
    'a hit on the other ball: no lock',
  );
});
test('Magnet: each pocket you have a chip on counts double when the ball picks where to land, a second copy triple; odds, the outcome box, expect and the spin all use it', () => {
  const run = withHand(['evens', 'straight']);
  engine.place(run, 900, 'red');
  mod(run, 0, 'magnet');
  const weightList = engine.weights(run);
  run.wheel.forEach((pocket, i) => assert.equal(weightList[i], pocket.red ? 2 : 1));
  const pocketChances = engine.chances(run);
  assert(Math.abs(pocketChances.reduce((total, chance) => total + chance, 0) - 1) < 1e-9);
  const red = (18 * 2) / (18 * 2 + 20); // 36 of 56
  assert(
    Math.abs(
      run.wheel.reduce((total, pocket, i) => total + (pocket.red ? pocketChances[i] : 0), 0) - red,
    ) < 1e-9,
  );
  assert.equal(engine.outcomes(run)[0].pct, Math.round(100 * red));
  assert.equal(engine.outcomes(run)[0].pct, 64);
  assert.equal(
    engine.outcomes(run).reduce((total, row) => total + row.pct, 0),
    100,
  );
  assert.equal(engine.odds(run, 'evens', 'red').pct, 64, 'a second chip on Red: the same pockets');
  assert.equal(
    engine.odds(run, 'evens', 'black').pct,
    Math.round((100 * 18 * 2) / 74),
    'a chip on Black would be pulled too: 36 of 74',
  );
  assert.equal(engine.odds(run, 'straight', 17).pct, Math.round((100 * 2) / 57));
  assert(Math.abs(engine.expect(run) - 10 * red) < 1e-9, 'the bots plan on the boosted chance');
  mod(run, 0, 'magnet');
  assert.deepEqual([...new Set(engine.weights(run))].sort(), [1, 3]);
  assert.equal(engine.outcomes(run)[0].pct, Math.round((100 * 54) / 74));
  // the spin really lands that way
  engine.setRandom(engine.seeded(5));
  let hit = 0;
  const tries = 4000;
  for (let guard = 0; guard < tries; guard++) {
    const run4 = withHand(['evens']);
    engine.place(run4, 900, 'red');
    mod(run4, 0, 'magnet');
    if (engine.spin(run4).balls[0].hits.length) hit++;
  }
  assert(Math.abs(hit / tries - red) < 0.025, 'Red hit ' + hit / tries + ', want ' + red);
  // no Magnet: every pocket counts the same, and the modifier belongs to its slot
  const run2 = withHand(['evens']);
  engine.place(run2, 900, 'red');
  mod(run2, 1, 'magnet');
  assert.deepEqual([...new Set(engine.weights(run2))], [1]);
  assert.equal(engine.odds(run2, 'evens', 'red').pct, 47);
  // a locked chip scores nothing and pulls nothing
  const run3 = withHand([]);
  run3.held = [{ chip: one('evens'), where: 'red', locked: true }];
  mod(run3, 0, 'magnet');
  assert.deepEqual([...new Set(engine.weights(run3))], [1]);
  assert.match(
    engine.modText('magnet'),
    /twice as likely.*With 2 Magnets on one slot, three times as likely/,
  );
  assert.equal(CFG.mods.magnet.rarity, 'uncommon');
});
test('moving a modifier costs its price, needs room, and only happens in the shop', () => {
  const run = engine.newRun();
  mod(run, 0, 'mult');
  mod(run, 0, 'chips');
  for (let copy = 0; copy < 3; copy++) mod(run, 1, 'cash');
  assert(!engine.moveMod(run, 0, 0, 2), 'not outside the shop');
  run.phase = 'shop';
  run.cash = CFG.shop.move * 2 + 1;
  assert(!engine.moveMod(run, 0, 0, 1), 'no room');
  assert(!engine.moveMod(run, 0, 0, 0));
  assert(!engine.moveMod(run, 0, 5, 2));
  assert.equal(run.cash, CFG.shop.move * 2 + 1);
  assert(engine.moveMod(run, 0, 0, 2));
  assert.deepEqual(run.chamber[2].mods, [{ id: 'mult' }]);
  assert.deepEqual(run.chamber[0].mods, [{ id: 'chips' }]);
  assert.equal(run.cash, CFG.shop.move + 1);
  assert(engine.moveMod(run, 0, 0, 2));
  assert(!engine.moveMod(run, 2, 0, 0), 'not enough cash');
  assert.equal(run.cash, 1);
});

/* ---------- the pouch: combos, abilities, selling ---------- */
test('combos: Pair, Nest, Bullseye and Stack add Mult only when every bet in them hits', () => {
  // Pair: a Color and a Dozen
  let run = withHand(['evens', 'dozen']);
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  let scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(scored.combos, [{ id: 'pair', mult: CFG.combos.pair.mult }]);
  assert.equal(scored.total, 30 * (1 + CFG.combos.pair.mult));
  assert.equal(engine.scoreAt(run, idx(run, 17)).comboMult, 0, 'only the Dozen hit');
  assert.equal(engine.scoreAt(run, idx(run, 1)).comboMult, 0, 'only the Color hit');
  // Nest: a Straight inside a Street
  run = withHand(['straight', 'street']);
  engine.place(run, 900, 16);
  engine.place(run, 901, 6);
  scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(
    scored.combos.map((combo) => combo.id),
    ['nest'],
  );
  assert.equal(scored.total, (350 + 110) * (1 + CFG.combos.nest.mult));
  assert.equal(engine.scoreAt(run, idx(run, 17)).comboMult, 0);
  // Bullseye: a Straight inside a Street inside a Line; it is one combo, not a Nest as well
  run = withHand(['straight', 'street', 'line']);
  engine.place(run, 900, 16);
  engine.place(run, 901, 6);
  engine.place(run, 902, 3);
  scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(
    scored.combos.map((combo) => combo.id),
    ['bullseye'],
  );
  assert.equal(scored.mult, 1 + CFG.combos.bullseye.mult);
  assert.equal(scored.total, (350 + 110 + 50) * 7);
  // Stack: 3 chips on one bet
  run = withHand(['evens', 'evens', 'evens']);
  engine.place(run, 900, 'red');
  engine.place(run, 901, 'red');
  engine.place(run, 902, 'red');
  scored = engine.scoreAt(run, idx(run, 16));
  assert.deepEqual(
    scored.combos.map((combo) => combo.id),
    ['stack'],
  );
  assert.equal(scored.total, 30 * (1 + CFG.combos.stack.mult));
  assert.equal(engine.scoreAt(run, idx(run, 17)).total, 0);
  engine.unplace(run, 902);
  engine.place(run, 902, 'black');
  assert.equal(engine.scoreAt(run, idx(run, 16)).comboMult, 0, 'two on a bet is not a Stack');
  assert.deepEqual(engine.bestCombo(run), []);
});
test('combo words come from the shapes and the numbers', () => {
  assert.equal(
    engine.say.comboRule('pair'),
    '+1 Mult when an Even Money chip and a Dozen chip both hit.',
  );
  assert.equal(
    engine.say.comboRule('bullseye'),
    '+6 Mult when a Straight chip, a Street chip and a Line chip all hit.',
  );
  assert.equal(engine.say.comboRule('stack'), '+2 Mult when a bet with 3 chips on it hits.');
  const was = CFG.combos.nest.mult;
  try {
    CFG.combos.nest.mult = 9;
    assert.match(engine.say.comboRule('nest'), /\+9 Mult/);
  } finally {
    CFG.combos.nest.mult = was;
  }
});
test('chip abilities: Charm adds Mult, Golden pays cash, each only for its own chip; there are three', () => {
  assert.deepEqual(Object.keys(engine.ABILITIES), ['charm', 'golden', 'wild']);
  let run = withHand(['evens', 'dozen']);
  run.hand[0].ability = 'charm';
  engine.place(run, 900, 'red');
  engine.place(run, 901, 1);
  assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 1 + CFG.abilities.charm.mult);
  assert.equal(engine.scoreAt(run, idx(run, 2)).abilityMult, 0, 'the Charm chip missed');
  run = withHand(['evens']);
  run.hand[0].ability = 'golden';
  engine.place(run, 900, 'red');
  const cash = run.cash;
  engine.spin(run, idx(run, 16));
  assert.equal(run.cash, cash + CFG.abilities.golden.cash);
  run = withHand(['evens']);
  run.hand[0].ability = 'golden';
  engine.place(run, 900, 'red');
  engine.spin(run, idx(run, 17));
  assert.equal(run.cash, cash);
  for (const ability in engine.ABILITIES) {
    assert(CFG.abilities[ability].name && CFG.abilities[ability].rarity);
    assert(engine.abilityText(ability).length > 10);
  }
});
test('Wild: when its chip hits, it counts as any bet type a combo needs; a chip of the right type is used first; a Stack still needs its chips on one bet', () => {
  // a Wild Even Money chip and a Dozen: it could be the Even Money of a Pair or the Column of a Cross. The bigger one counts
  let run = withHand(['evens', 'dozen']);
  run.hand[0].ability = 'wild';
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  assert.deepEqual(
    at(run, 16).combos.map((combo) => combo.id),
    ['cross'],
  );
  assert.equal(at(run, 16).mult, 1 + CFG.combos.cross.mult);
  assert.equal(at(run, 17).comboMult, 0, 'the Wild chip missed: no combo');
  assert.equal(at(run, 1).comboMult, 0, 'a Wild chip alone makes nothing');
  // a Wild Dozen with a Straight and a Street: it stands in for the Line of a Bullseye
  run = withHand(['dozen', 'straight', 'street']);
  run.hand[0].ability = 'wild';
  engine.place(run, 900, 2);
  engine.place(run, 901, 16);
  engine.place(run, 902, 6);
  assert.deepEqual(
    at(run, 16).combos.map((combo) => combo.id),
    ['bullseye'],
  );
  // with a real Even Money and a real Dozen the Wild is not spent on the Pair
  run = withHand(['evens', 'dozen', 'column']);
  run.hand[2].ability = 'wild';
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  engine.place(run, 902, 1);
  assert.deepEqual(
    at(run, 16)
      .combos.map((combo) => combo.id)
      .sort(),
    ['cross'],
  ); // 16 is in column 1: Dozen + Column is the Cross, the Even Money is left over
  // it does not count as "on the same bet" for a Stack, and it adds nothing to a per-type Posseman
  run = withHand(['evens', 'evens', 'dozen']);
  run.hand[2].ability = 'wild';
  engine.place(run, 900, 'red');
  engine.place(run, 901, 'red');
  engine.place(run, 902, 2);
  assert.deepEqual(
    at(run, 16).combos.map((combo) => combo.id),
    ['pair'],
  );
  assert.deepEqual(
    engine.combosAt(run)[idx(run, 16)],
    ['pair'],
    'the preview sees the Wild chip too',
  );
  assert.equal(CFG.abilities.wild.rarity, 'rare');
  assert.match(engine.abilityText('wild'), /any chip type a combo needs/);
  run = withHand(['evens']);
  run.pouch = [{ id: 1, type: 'evens', ability: 'wild' }];
  run.hand = run.pouch.slice();
  assert(engine.combosOwned(run).includes('pair'), 'the combo strip counts a Wild chip');
});
test('Squatter: each spin the first chips you placed that miss stay for the next spin as free extra chips, then go', () => {
  const kept = CFG.posse.squatter.chips; // how many stay
  const run = withHand(['dozen', 'evens', 'evens', 'evens'], { posse: ['squatter'] });
  run.pouch = run.hand.slice();
  engine.place(run, 901, 'red');
  engine.place(run, 900, 2);
  engine.place(run, 902, 'red');
  const result = engine.spin(run, idx(run, 2)); // black 2: all three miss, the first ones placed stay (901 on Red, then 900 on 13 to 24)
  assert.equal(result.kept, kept);
  assert.deepEqual(
    run.held.map((heldBet) => [heldBet.chip.id, heldBet.where, heldBet.locked]),
    [
      [901, 'red', false],
      [900, 2, false],
    ].slice(0, kept),
  );
  engine.next(run);
  conserved(run, [900, 901, 902, 903]);
  assert.equal(engine.room(run), CFG.place, 'it is free: three more chips can go down');
  assert(!run.hand.some((chip) => chip.id === 901));
  assert.equal(
    engine.scoreAt(run, idx(run, 16)).won,
    kept > 1 ? 30 : 10,
    'they bet again with nothing new placed',
  );
  assert.equal(engine.table(run).length, kept);
  const result2 = engine.spin(run, idx(run, 17));
  assert.equal(result2.kept, 0, 'a chip kept once is not kept again');
  assert.equal(run.held.length, 0);
  engine.next(run);
  conserved(run, [900, 901, 902, 903]);
  // a hit is not kept, and with a copy two chips stay
  const run2 = posse(['squatter'], [['evens', 'red']]);
  assert.equal(engine.spin(run2, idx(run2, 16)).kept, 0);
  const run3 = posse(
    ['squatter', 'copycat'],
    [
      ['evens', 'red'],
      ['evens', 'red'],
      ['dozen', 3],
    ],
  );
  assert.equal(engine.spin(run3, idx(run3, 2)).kept, Math.min(3, 2 * kept));
  assert.deepEqual(
    run3.held.map((heldBet) => heldBet.chip.id),
    [900, 901, 902].slice(0, 2 * kept),
  );
});
test('Scout: chips that hit come back to your hand next spin', () => {
  const run = withHand(['dozen', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens'], {
    posse: ['scout'],
  });
  run.pouch = run.hand.slice();
  run.draw = run.hand.splice(5);
  engine.place(run, 900, 2);
  engine.place(run, 901, 'red');
  engine.place(run, 902, 'black');
  assert.equal(engine.spin(run, idx(run, 16)).back, 2, 'the Dozen and Red hit, Black missed');
  engine.next(run);
  assert(
    run.hand.some((chip) => chip.id === 900) &&
      run.hand.some((chip) => chip.id === 901) &&
      !run.hand.some((chip) => chip.id === 902),
  );
  assert.equal(run.hand.length, CFG.hand);
  conserved(
    run,
    run.pouch.map((chip) => chip.id),
  );
  engine.place(run, 900, 2);
  engine.spin(run, idx(run, 1));
  assert.equal(run.back.length, 0, 'a miss does not come back');
});
test('an ability chip is its own chip: it comes in a chip bundle and goes in the pouch; nothing puts an ability on a chip you have', () => {
  assert(!engine.OFFERS.ability, 'there is no ability offer any more');
  const run = engine.newRun();
  shelf(run, {
    cat: 'bundle',
    shelf: 'bundles',
    of: 'chip',
    tier: 'common',
    cost: 4,
    picks: 1,
    taken: [],
    items: [
      { cat: 'chip', tier: 'uncommon', type: 'dozen', ability: 'charm' },
      { cat: 'chip', tier: 'common', type: 'evens', ability: null },
    ],
  });
  assert.equal(engine.offerText(run.offers[0].items[0]).name, 'Dozen chip with Charm');
  assert.match(
    engine.offerText(run.offers[0].items[0]).line,
    /Charm: When this chip hits, \+1 Mult\. Goes in your pouch\./,
  );
  const pouchSize = run.pouch.length;
  assert(engine.buy(run, 0, { item: 0 }));
  assert.equal(run.pouch.length, pouchSize + 1);
  assert.deepEqual(run.pouch[pouchSize], { id: pouchSize + 1, type: 'dozen', ability: 'charm' });
  assert(run.pouch.slice(0, pouchSize).every((chip) => !chip.ability));
});
test('the pouch: removing a chip costs $1, only in the shop, never below 5 chips; Trader makes it free', () => {
  const run = engine.newRun({ char: 'sheriff' });
  run.phase = 'shop';
  run.cash = 20;
  assert.equal(engine.cutCost(run), CFG.shop.cut);
  assert.equal(CFG.shop.cut, 1);
  assert.equal(CFG.shop.minPouch, 5);
  for (let attempt = 0; attempt < 7; attempt++) assert(engine.cut(run, run.pouch[0].id));
  assert.equal(run.cash, 13);
  assert.equal(run.pouch.length, CFG.shop.minPouch);
  assert(!engine.cut(run, run.pouch[0].id), 'the pouch minimum holds');
  assert(!engine.canCut(run));
  assert.equal(run.cash, 13);
  const run2 = engine.newRun();
  run2.phase = 'shop';
  run2.cash = 0;
  assert(!engine.cut(run2, run2.pouch[0].id), 'no cash, no cut');
  assert(!engine.cut(run2, 12345));
  run2.cash = 5;
  run2.phase = 'place';
  assert(!engine.cut(run2, run2.pouch[0].id), 'only in the shop');
  const run3 = engine.newRun({ posse: ['trader'] });
  run3.phase = 'shop';
  run3.cash = 0;
  assert.equal(engine.cutCost(run3), 0);
  assert(engine.cut(run3, run3.pouch[0].id));
  assert.equal(run3.cash, 0);
  assert.equal(run3.pouch.length, 11);
  assert.match(engine.say.cutRule(run), /costs \$1\..*below 5 chips/);
  assert.match(engine.say.cutRule(run3), /^Removing a chip is free\./);
  // a chip that is cut is gone from the next round's draw
  const run4 = engine.newRun();
  run4.phase = 'shop';
  run4.cash = 5;
  const gone = run4.pouch[3].id;
  engine.cut(run4, gone);
  run4.offers = [];
  engine.nextRound(run4);
  assert(![...run4.draw, ...run4.hand].some((chip) => chip.id === gone));
  assert.equal(run4.draw.length + run4.hand.length, 11);
});

/* ---------- the shop ---------- */
test('a fresh shop: 3 on the main shelf (Possemen, now and then a bundle), 2 on the chamber shelf, 2 bundles; every offer has a cost, text and the picks it needs', () => {
  engine.setRandom(engine.seeded(8));
  const run = engine.newRun({ profile: FULL() });
  run.phase = 'result';
  run.score = 1e6;
  engine.next(run);
  let men = 0,
    bundles = 0;
  for (let guard = 0; guard < 400; guard++) {
    run.cash = 5;
    assert.deepEqual(
      Object.keys(CFG.shelves).map(
        (shelfName) => run.offers.filter((offer) => offer.shelf === shelfName).length,
      ),
      [3, 2, 2],
    );
    for (const offer of run.offers) {
      assert(offer.cost > 0);
      const text = engine.offerText(offer);
      assert(text.name && text.line && !/undefined|NaN/.test(text.name + text.kind + text.line));
      assert(Array.isArray(engine.asks(offer)));
      assert(CFG.offers[offer.cat].on[offer.shelf] > 0);
    }
    const main = run.offers.filter((offer) => offer.shelf === 'main');
    assert(main.every((offer) => offer.cat === 'posse' || offer.cat === 'bundle'));
    men += main.filter((offer) => offer.cat === 'posse').length;
    bundles += main.filter((offer) => offer.cat === 'bundle').length;
    assert.equal(
      new Set(main.filter((offer) => offer.posse).map((offer) => offer.posse)).size,
      main.filter((offer) => offer.posse).length,
      'no Posseman twice on a shelf',
    );
    for (const offer of main.filter((candidate) => candidate.posse))
      assert.equal(offer.cost, CFG.rarity[CFG.posse[offer.posse].rarity].cost);
    assert(
      run.offers.filter((offer) => offer.shelf === 'chamber').every((offer) => offer.cat === 'mod'),
    );
    assert(
      run.offers
        .filter((offer) => offer.shelf === 'bundles')
        .every((offer) => offer.cat === 'bundle'),
    );
    const keep = JSON.stringify(run.offers.filter((offer) => offer.shelf !== 'main'));
    assert(engine.reroll(run));
    assert.equal(run.cash, 5 - CFG.shop.reroll);
    assert.equal(
      JSON.stringify(run.offers.filter((offer) => offer.shelf !== 'main')),
      keep,
      'New offers refreshes the main shelf only',
    );
  }
  assert(
    Math.abs(bundles / (men + bundles) - 1 / 6) < 0.03,
    'a main shelf offer is a bundle 1 time in 6: ' + bundles / (men + bundles),
  );
  assert.deepEqual(
    [
      CFG.rarity.common.cost,
      CFG.rarity.uncommon.cost,
      CFG.rarity.rare.cost,
      CFG.rarity.legendary.cost,
    ],
    [4, 6, 8, 12],
  );
});
test('new offers costs its price and is refused without the cash', () => {
  const run = engine.newRun();
  run.phase = 'shop';
  run.cash = CFG.shop.reroll;
  run.offers = [];
  assert(engine.reroll(run));
  assert.equal(run.cash, 0);
  assert(!engine.reroll(run));
});
test('buying: a pocket replaces one on the wheel and never a zero, a chip goes in the pouch, a bad pick charges nothing', () => {
  const run = engine.newRun();
  shelf(
    run,
    { cat: 'pocket', num: 11, kind: 'mult', amount: 2, cost: 3 },
    { cat: 'pocket', num: 7, kind: null, amount: 0, cost: 2 },
    { cat: 'chip', type: 'evens', ability: null, cost: 2 },
    { cat: 'chip', type: 'line', ability: 'charm', tier: 'uncommon', cost: 6 },
  );
  const at = idx(run, 32);
  assert(engine.buy(run, 0, { at }));
  assert.equal(run.wheel[at].num, 11);
  assert.equal(run.wheel[at].red, false);
  assert.equal(run.wheel[at].mult, 2);
  assert.equal(run.wheel.filter((pocket) => pocket.num === 11).length, 2);
  assert.equal(run.cash, 47);
  assert(!engine.buy(run, 0, { at }), 'sold');
  assert(!engine.buy(run, 1, { at: idx(run, '0') }), 'a zero cannot be replaced');
  assert(!engine.buy(run, 1, { at: 99 }));
  assert(!engine.buy(run, 1, {}));
  assert.equal(run.cash, 47);
  assert(engine.buy(run, 1, { at: 2 }));
  assert.equal(run.wheel[2].num, 7);
  assert.equal(run.wheel[2].mult + run.wheel[2].chips + run.wheel[2].cash, 0);
  assert(engine.buy(run, 2));
  assert(engine.buy(run, 3));
  assert.deepEqual(
    run.pouch.slice(-2).map((chip) => [chip.type, chip.ability]),
    [
      ['evens', null],
      ['line', 'charm'],
    ],
  );
  assert.equal(run.wheel.length, 38);
  assert.equal(run.cash, 50 - 3 - 2 - 2 - 6);
  run.cash = 1;
  run.offers.push({
    cat: 'chip',
    type: 'dozen',
    ability: null,
    cost: 3,
    sold: false,
    tier: 'common',
  });
  assert(!engine.buy(run, 4), 'not enough cash');
  assert.equal(run.cash, 1);
});
test('pocket bonuses: Mult adds to the spin, Chips and Cash pay only on a hit', () => {
  const run = withHand(['evens']);
  engine.place(run, 900, 'red');
  run.wheel[idx(run, 16)].mult = 2;
  run.wheel[idx(run, 16)].chips = 30;
  run.wheel[idx(run, 16)].cash = 2;
  run.wheel[idx(run, 17)].chips = 30;
  run.wheel[idx(run, 17)].cash = 2;
  const scored = engine.scoreAt(run, idx(run, 16));
  assert.equal(scored.total, (10 + 30) * 3);
  assert.equal(scored.cash, 2);
  const scored2 = engine.scoreAt(run, idx(run, 17));
  assert.equal(scored2.total, 0);
  assert.equal(scored2.cash, 0);
});
test('every item has one fixed rarity: chips, ability chips, pockets and modifiers as the posse page lists them; legendary is for Possemen only', () => {
  const rar = (tbl) =>
    Object.keys(tbl)
      .map((id) => tbl[id].rarity[0])
      .join('');
  assert.equal(rar(CFG.types), 'cccuurrr'); // Even Money, Dozen, Column common; Line, Quad uncommon; Street, Duo, Straight rare
  assert.equal(rar(CFG.abilities), 'uur');
  assert.equal(rar(CFG.mods), 'cccuu');
  assert.deepEqual(
    CFG.offers.pocket.bonus,
    { common: 0, uncommon: 1, rare: 2 },
    'a plain number, a bonus, a double bonus',
  );
  assert.deepEqual(Object.keys(CFG.rarity), ['common', 'uncommon', 'rare', 'legendary']);
  for (const tbl of [CFG.types, CFG.abilities, CFG.mods])
    for (const id in tbl) assert(CFG.rarity[tbl[id].rarity] && tbl[id].rarity !== 'legendary', id);
  engine.setRandom(engine.seeded(21));
  const run = engine.newRun({ profile: FULL() });
  for (let guard = 0; guard < 3000; guard++) {
    const pocketOffer = { cat: 'pocket' };
    engine.OFFERS.pocket.roll(run, pocketOffer, CFG.odds.rareItem);
    assert.equal(
      pocketOffer.amount,
      pocketOffer.kind
        ? CFG.kinds[pocketOffer.kind].add * CFG.offers.pocket.bonus[pocketOffer.tier]
        : 0,
    );
    assert.equal(!!pocketOffer.kind, pocketOffer.tier !== 'common');
    assert(pocketOffer.tier !== 'legendary');
    if (pocketOffer.tier === 'rare')
      assert(
        engine.offerText(pocketOffer).kind.includes(String(CFG.kinds[pocketOffer.kind].add * 2)),
      );
    const chipOffer = { cat: 'chip' };
    engine.OFFERS.chip.roll(run, chipOffer, CFG.odds.rareItem);
    assert.equal(
      chipOffer.tier,
      chipOffer.ability
        ? CFG.abilities[chipOffer.ability].rarity
        : CFG.types[chipOffer.type].rarity,
      "a plain chip has its bet type's rarity, an ability chip its ability's",
    );
    assert(
      Object.keys(CFG.rarity).indexOf(CFG.types[chipOffer.type].rarity) <=
        Object.keys(CFG.rarity).indexOf(chipOffer.tier),
      "an ability chip's bet type is no rarer than the ability",
    );
    const modOffer = { cat: 'mod' };
    engine.OFFERS.mod.roll(run, modOffer, CFG.odds.rareItem);
    assert.equal(modOffer.tier, CFG.mods[modOffer.mod].rarity);
    assert.equal(modOffer.cost, CFG.mods[modOffer.mod].cost);
  }
});
test('rarity odds: a Posseman on the shelf 70/23/6/1, an item in a bundle 70/25/5, in a rare bundle 40/35/20/5; a rarity with nothing gives the next one down', () => {
  assert.deepEqual(CFG.odds, {
    posse: { common: 0.7, uncommon: 0.23, rare: 0.06, legendary: 0.01 },
    item: { common: 0.7, uncommon: 0.25, rare: 0.05 },
    rareItem: { common: 0.4, uncommon: 0.35, rare: 0.2, legendary: 0.05 },
  });
  const tries = 40000,
    share = (roll) => {
      const counts = {};
      for (let guard = 0; guard < tries; guard++) {
        const rolled = roll();
        counts[rolled] = (counts[rolled] || 0) + 1;
      }
      return (value) => (counts[value] || 0) / tries;
    };
  const near = (got, want, what) =>
    assert(Math.abs(got - want) < 0.012, what + ': ' + got + ', want ' + want);
  engine.setRandom(engine.seeded(11));
  const run = engine.newRun({ profile: FULL() });
  let shareOf = share(() => {
    const offer = { cat: 'posse' };
    engine.OFFERS.posse.roll(run, offer, CFG.odds.posse);
    assert.equal(offer.tier, CFG.posse[offer.posse].rarity);
    return offer.tier;
  });
  near(shareOf('common'), 0.7, 'common Possemen');
  near(shareOf('uncommon'), 0.23, 'uncommon');
  near(shareOf('rare'), 0.06, 'rare');
  near(shareOf('legendary'), 0.01, 'legendary');
  shareOf = share(() => {
    const offer = { cat: 'chip' };
    engine.OFFERS.chip.roll(run, offer, CFG.odds.item);
    return offer.tier;
  });
  near(shareOf('common'), 0.7, 'common chips in a bundle');
  near(shareOf('uncommon'), 0.25, 'uncommon');
  near(shareOf('rare'), 0.05, 'rare');
  assert.equal(shareOf('legendary'), 0);
  shareOf = share(() => {
    const offer = { cat: 'chip' };
    engine.OFFERS.chip.roll(run, offer, CFG.odds.rareItem);
    return offer.tier;
  });
  near(shareOf('common'), 0.4, 'common chips in a rare bundle');
  near(shareOf('uncommon'), 0.35, 'uncommon');
  near(shareOf('rare'), 0.25, 'rare, with the legendary share: there are no legendary chips');
  assert.equal(shareOf('legendary'), 0);
  shareOf = share(() => {
    const offer = { cat: 'mod' };
    engine.OFFERS.mod.roll(run, offer, CFG.odds.item);
    return offer.tier;
  });
  near(shareOf('common'), 0.7, 'common modifiers');
  near(shareOf('uncommon'), 0.3, 'uncommon, with the rare share: there are no rare modifiers');
  // a first run: no legendary or locked Possemen, so those rolls come down
  const run2 = engine.newRun({ profile: engine.newProfile() });
  shareOf = share(() => {
    const offer = { cat: 'posse' };
    engine.OFFERS.posse.roll(run2, offer, CFG.odds.posse);
    assert(engine.has(run2, 'posse', offer.posse));
    return offer.tier;
  });
  near(shareOf('rare'), 0.07, 'rare on a first run, with the legendary share');
  assert.equal(shareOf('legendary'), 0);
  // the shop rolls Possemen from the posse row, and never one you have
  const run3 = engine.newRun({ profile: FULL(), posse: ['undertaker', 'drifter'] });
  for (let guard = 0; guard < 2000; guard++) {
    const offer = { cat: 'posse' };
    engine.OFFERS.posse.roll(run3, offer, CFG.odds.posse);
    assert(offer.posse !== 'undertaker' && offer.posse !== 'drifter');
  }
  assert.equal(CFG.offers.posse.odds, 'posse');
  assert.equal(CFG.offers.bundle.common.odds, 'item');
  assert.equal(CFG.offers.bundle.rare.odds, 'rareItem');
});
test('bundles: hidden until you pay to open; a bundle is pick 1 of 3, a rare bundle pick 2 of 5, one kind of item each', () => {
  engine.setRandom(engine.seeded(31));
  const run = engine.newRun({ profile: FULL() }),
    kinds = new Set();
  for (let guard = 0; guard < 300; guard++) {
    const offer = { cat: 'bundle', shelf: 'bundles', sold: false };
    engine.OFFERS.bundle.roll(run, offer);
    kinds.add(offer.of);
    const bundleNumbers = CFG.offers.bundle[offer.tier];
    assert.equal(offer.items.length, bundleNumbers.choices);
    assert.equal(offer.picks, bundleNumbers.pick);
    assert.equal(offer.cost, bundleNumbers.cost);
    assert(offer.items.every((item) => item.cat === offer.of));
    const text = engine.offerText(offer);
    assert(
      !offer.items.some(
        (item) =>
          text.name.includes(engine.offerText(item).name) ||
          text.line.includes(engine.offerText(item).name),
      ),
      'the shelf text gives nothing away',
    );
  }
  assert.deepEqual([...kinds].sort(), ['chip', 'mod', 'pocket']);
  assert.deepEqual(
    [
      CFG.offers.bundle.common.choices,
      CFG.offers.bundle.common.pick,
      CFG.offers.bundle.rare.choices,
      CFG.offers.bundle.rare.pick,
    ],
    [3, 1, 5, 2],
  );
});
test('bundles: opening pays, then you must take your picks before the round starts; a rare bundle gives two', () => {
  const item = (mod) => ({ cat: 'mod', tier: 'common', mod, cost: 3 });
  const run = engine.newRun();
  shelf(
    run,
    {
      cat: 'bundle',
      shelf: 'bundles',
      of: 'mod',
      tier: 'rare',
      cost: 8,
      picks: 2,
      taken: [],
      items: [item('mult'), item('chips'), item('cash'), item('bounce'), item('magnet')],
    },
    {
      cat: 'bundle',
      shelf: 'bundles',
      of: 'chip',
      tier: 'common',
      cost: 4,
      picks: 1,
      taken: [],
      items: [
        { cat: 'chip', type: 'line', ability: null, cost: 4 },
        { cat: 'chip', type: 'dozen', ability: null, cost: 3 },
        { cat: 'chip', type: 'evens', ability: null, cost: 2 },
      ],
    },
  );
  assert.deepEqual(engine.asks(run.offers[0]), ['item']);
  assert.deepEqual(engine.asks(run.offers[0], { item: 1 }), ['item', 'slot']);
  assert.deepEqual(engine.asks(run.offers[1], { item: 0 }), ['item']);
  assert.equal(engine.opened(run), -1);
  assert(engine.open(run, 0));
  assert.equal(run.cash, 42);
  assert(!engine.open(run, 0), 'already open');
  assert.equal(engine.opened(run), 0);
  assert(!engine.nextRound(run), 'an opened bundle must be used first');
  assert(!engine.buy(run, 0, { item: 9, s: 0 }));
  assert(!engine.buy(run, 0, { item: 1 }), 'the item still needs its slot');
  assert(engine.buy(run, 0, { item: 1, s: 3 }));
  assert.equal(run.cash, 42, 'paid once, on opening');
  assert(!run.offers[0].sold);
  assert(!engine.nextRound(run));
  assert(!engine.buy(run, 0, { item: 1, s: 3 }), 'the same item twice');
  assert(engine.buy(run, 0, { item: 4, s: 3 }));
  assert(run.offers[0].sold);
  assert.deepEqual(
    run.chamber[3].mods.map((mod) => mod.id),
    ['chips', 'magnet'],
  );
  assert.equal(engine.opened(run), -1);
  assert(engine.buy(run, 1, { item: 0 }), 'buy opens and picks in one step for bots');
  assert.equal(run.cash, 38);
  assert(run.offers[1].sold);
  assert.equal(run.pouch[run.pouch.length - 1].type, 'line');
  assert(engine.nextRound(run));
});
test('a bundle cannot be opened when there is no room for its picks', () => {
  const run = engine.newRun();
  const item = { cat: 'mod', tier: 'common', mod: 'mult', cost: 3 };
  shelf(
    run,
    {
      cat: 'bundle',
      shelf: 'bundles',
      of: 'mod',
      tier: 'rare',
      cost: 8,
      picks: 2,
      taken: [],
      items: [item, item, item, item, item],
    },
    { cat: 'mod', mod: 'mult', cost: 3 },
  );
  run.chamber.forEach((slot) => {
    while (slot.mods.length < 3) slot.mods.push({ id: 'cash' });
  });
  assert(!engine.usable(run, run.offers[0]));
  assert(!engine.usable(run, run.offers[1]));
  assert(!engine.open(run, 0));
  assert.equal(run.cash, 50);
  run.chamber[0].mods.pop();
  assert(!engine.usable(run, run.offers[0]), 'room for one, the bundle gives two');
  assert(engine.usable(run, run.offers[1]));
  run.chamber[1].mods.pop();
  assert(engine.usable(run, run.offers[0]));
  assert(engine.open(run, 0));
});
test('shop actions are refused outside the shop, and spins outside the table', () => {
  const run = withHand(['evens'], { posse: ['cook', 'deputy'] });
  run.offers = [
    { cat: 'chip', type: 'evens', ability: null, cost: 2, sold: false, tier: 'common' },
  ];
  run.cash = 50;
  mod(run, 0, 'mult');
  assert(!engine.buy(run, 0));
  assert(!engine.reroll(run));
  assert(!engine.cut(run, run.pouch[0].id));
  assert(!engine.sell(run, 0));
  assert(!engine.moveMod(run, 0, 0, 1));
  assert(!engine.nextRound(run));
  assert(!engine.open(run, 0));
  assert.equal(run.cash, 50);
  assert(!engine.spin(run), 'no chip down');
  assert(!engine.next(run));
  run.phase = 'shop';
  assert(!engine.spin(run));
  assert(!engine.place(run, 900, 'red'));
  assert(!engine.enter(run));
  assert(!engine.act(run, { s: 2 }));
  run.phase = 'result';
  assert(!engine.movePosse(run, 0, 1), 'Possemen move in the shop or while placing');
  run.phase = 'floor';
  assert(!engine.movePosse(run, 0, 1));
});

/* ---------- Possemen ---------- */
// one ball's score with these Possemen and bets, where the ball stops on num. setUp(run) sets the run up first
const scoreWith = (ids, bets, num, setUp) => {
  const run = posse(ids, bets);
  if (setUp) setUp(run);
  return at(run, num);
};
const RED = [['evens', 'red']],
  BLACK = [['evens', 'black']];
test('Possemen: 56 of them, 26 common, 17 uncommon, 9 rare, 4 legendary; a Posseman costs what its rarity costs: $4, $6, $8, $12', () => {
  const ids = Object.keys(engine.POSSE);
  assert.deepEqual(
    ids.slice().sort(),
    Object.keys(CFG.posse).sort(),
    'every Posseman has its rule and its numbers',
  );
  assert.equal(ids.length, 56);
  assert.deepEqual(
    Object.keys(CFG.rarity).map(
      (rarity) => ids.filter((id) => CFG.posse[id].rarity === rarity).length,
    ),
    [26, 17, 9, 4],
  );
  assert.deepEqual(
    Object.keys(CFG.rarity).map((rarity) => CFG.rarity[rarity].cost),
    [4, 6, 8, 12],
  );
  assert.equal(new Set(ids.map((id) => CFG.posse[id].name)).size, 56, 'no two share a name');
  assert.equal(new Set(ids.map((id) => engine.posseText(id))).size, 56, 'no two read the same');
  assert.equal(CFG.posseMax, 5);
});
test("hiring: a Posseman comes from the main shelf at its rarity's price, up to 5; never one you have or one already on the shelf; it stays all run and sells for half", () => {
  engine.setRandom(engine.seeded(3));
  const run = engine.newRun({ profile: FULL() });
  run.phase = 'result';
  run.score = 1e6;
  engine.next(run);
  for (let guard = 0; guard < 300; guard++) {
    run.cash = 99;
    const offerIndex = run.offers.findIndex((offer) => offer.cat === 'posse' && !offer.sold);
    if (offerIndex >= 0 && run.posse.length < CFG.posseMax) {
      const offer = run.offers[offerIndex],
        was = run.cash;
      assert.equal(offer.cost, CFG.rarity[CFG.posse[offer.posse].rarity].cost);
      assert.equal(offer.tier, CFG.posse[offer.posse].rarity);
      assert(engine.buy(run, offerIndex));
      assert.equal(run.cash, was - offer.cost);
      assert.equal(run.posse[run.posse.length - 1].id, offer.posse);
      assert(offer.sold);
    }
    engine.reroll(run);
    const on = run.offers.filter((offer) => offer.cat === 'posse').map((offer) => offer.posse);
    assert.equal(new Set(on).size, on.length, 'the same Posseman twice on one shelf');
    for (const id of on)
      assert(!run.posse.some((posseman) => posseman.id === id), 'offered one you have');
  }
  assert.equal(run.posse.length, 5);
  const full = run.offers.findIndex((offer) => offer.cat === 'posse');
  assert(!engine.usable(run, run.offers[full]));
  const cash = run.cash;
  assert(!engine.buy(run, full), 'a sixth is refused');
  assert.equal(run.cash, cash);
  const ids = run.posse.map((posseman) => posseman.id);
  engine.nextRound(run);
  if (run.phase === 'floor') engine.enter(run);
  assert.deepEqual(
    run.posse.map((posseman) => posseman.id),
    ids,
    'they stay',
  );
  assert(!engine.sell(run, 0), 'no selling at the table');
  run.phase = 'shop';
  const price = run.posse[1].cost;
  run.cash = 0;
  assert.equal(engine.sellPrice(run.posse[1]), Math.floor(price / 2));
  assert(engine.sell(run, 1));
  assert.equal(run.cash, Math.floor(price / 2));
  assert.deepEqual(
    run.posse.map((posseman) => posseman.id),
    ids.filter((each, index) => index !== 1),
  );
  assert(!engine.sell(run, 9));
  assert.deepEqual(
    [4, 6, 8, 12].map((cost) => engine.sellPrice({ cost })),
    [2, 3, 4, 6],
  );
});
test('order: Possemen can be moved in the shop and while placing; it only matters to the Copycat, which does what the one on its left does', () => {
  const run = posse(['copycat', 'redbandana', 'copycat', 'copycat', 'cook'], RED);
  assert.equal(
    at(run, 16).posseMult,
    3 * CFG.posse.redbandana.mult,
    'the first has nobody to copy; a Copycat next to a Copycat copies what that one copies',
  );
  assert.deepEqual(
    at(run, 16).posseBy.map((entry) => [entry.k, entry.id, entry.copy]),
    [
      [1, 'redbandana', false],
      [2, 'redbandana', true],
      [3, 'redbandana', true],
    ],
  );
  assert.deepEqual(
    run.posse.map((posseman, index) => engine.copyOf(run, index)),
    [-1, null, 1, 1, null],
  );
  assert.equal(engine.posseValue(run, 0), engine.say.copying(null));
  assert.equal(engine.posseValue(run, 2), engine.say.copying('redbandana'));
  assert.match(engine.posseValue(run, 2), /Red Bandana/);
  assert(engine.movePosse(run, 0, 4));
  assert.deepEqual(
    run.posse.map((posseman) => posseman.id),
    ['redbandana', 'copycat', 'copycat', 'cook', 'copycat'],
  );
  assert.equal(at(run, 16).posseMult, 3 * CFG.posse.redbandana.mult);
  assert.equal(engine.copyOf(run, 4), 3, 'now it copies the Cook');
  assert(!engine.movePosse(run, 0, 0));
  assert(!engine.movePosse(run, 0, 5));
  assert(!engine.movePosse(run, 7, 0));
  engine.spin(run, idx(run, 16));
  assert(!engine.movePosse(run, 0, 1), 'not on the result screen');
  run.phase = 'shop';
  assert(engine.movePosse(run, 0, 1));
  // order changes nothing else: every +Mult is added first, then every xMult
  const first = scoreWith(['horseshoe', 'redbandana', 'preacher'], RED, 16),
    second = scoreWith(['redbandana', 'preacher', 'horseshoe'], RED, 16);
  assert.equal(first.mult, (1 + 3) * CFG.posse.horseshoe.times * 2);
  assert.equal(second.mult, first.mult);
  assert.equal(first.total, 10 * first.mult);
  // a copy uses the numbers and the saved value of the one it copies, and saved values move on once, not once per copy
  const run2 = posse(['drifter', 'copycat'], BLACK);
  engine.spin(run2, idx(run2, 16));
  assert.deepEqual(
    run2.posse.map((posseman) => posseman.v),
    [1, 0],
  );
  const run3 = posse(['powder', 'copycat'], RED);
  assert.equal(at(run3, 16).mult, 100);
  engine.spin(run3, idx(run3, 16));
  assert.equal(run3.posse[0].v, 9);
  const run4 = posse(['cook', 'copycat', 'prospector', 'copycat'], RED);
  engine.spin(run4, idx(run4, 16));
  run4.score = 1e6;
  const left = run4.spinsLeft;
  engine.next(run4);
  assert.equal(
    run4.cleared.pay,
    CFG.cash.perRound +
      (CFG.cash.perSpare + 2 * CFG.posse.prospector.spare) * left +
      2 * CFG.posse.cook.cash,
  );
});
test('Undertaker: +10 for each chip that misses, added after Mult, so Mult never touches it', () => {
  let scored = scoreWith(['undertaker'], BLACK, 16);
  assert.equal(scored.chips, 0);
  assert.equal(scored.after, 10);
  assert.equal(scored.total, 10, 'a lone miss still scores');
  scored = scoreWith(
    ['undertaker'],
    [
      ['evens', 'red'],
      ['evens', 'red'],
      ['evens', 'black'],
    ],
    16,
    (run2) => mod(run2, 0, 'mult', 2),
  );
  const mult = 1 + 2 * CFG.mods.mult.add;
  assert.equal(scored.mult, mult);
  assert.equal(scored.chips, 10);
  assert.equal(scored.total, 10 * mult + 10);
  assert.notEqual(scored.total, (10 + 10) * mult);
  scored = scoreWith(
    ['undertaker', 'powder'],
    [
      ['evens', 'black'],
      ['dozen', 1],
    ],
    16,
  );
  assert.equal(scored.mult, 10);
  assert.equal(scored.total, 20, 'x10 Mult and still +10 a chip');
  assert.equal(scoreWith(['undertaker'], RED, 16).after, 0);
  const run = posse(
    ['undertaker'],
    [
      ['evens', 'black'],
      ['evens', 'black'],
    ],
  );
  const result = engine.spin(run, idx(run, 16));
  assert.equal(result.total, 20);
  assert.equal(run.score, 20);
  assert.equal(run.log[0].after, 20);
  const run2 = underBoss(
    posse(
      ['undertaker'],
      [
        ['evens', 'red'],
        ['dozen', 1],
        ['column', 2],
      ],
    ),
    'crowd',
  );
  mod(run2, 0, 'mult', 3);
  const scored2 = at(run2, 16);
  assert.equal(scored2.mult, CFG.bosses.crowd.cap);
  assert.equal(scored2.total, scored2.chips * scored2.mult + 20, 'added after the boss cap too');
});
test('the score: wins, less losses, plus bonus Score, never below 0, times Mult; losses come off bonus Score too', () => {
  const run = posse(
    [],
    [
      ['evens', 'red'],
      ['evens', 'black'],
      ['evens', 'black'],
    ],
  );
  mod(run, 0, 'chips');
  let scored = at(run, 16);
  assert.equal(scored.net, 10 - 20 + CFG.mods.chips.add);
  assert.equal(scored.chips, Math.max(0, scored.net));
  scored = scoreWith(
    ['gravedigger'],
    [
      ['evens', 'red'],
      ['evens', 'black'],
      ['dozen', 1],
    ],
    '0',
  );
  assert.equal(scored.net, -30 + CFG.posse.gravedigger.score);
  assert.equal(scored.chips, 20);
  assert.equal(scored.total, 20);
  scored = scoreWith(
    ['cardsharp'],
    [
      ['evens', 'red'],
      ['dozen', 1],
      ['dozen', 3],
    ],
    16,
  );
  assert.equal(scored.net, 10 - 20 + CFG.posse.cardsharp.score);
  assert.equal(scored.total, 10);
});
test('commons that add on a kind of spin: Barkeep, Grave Digger, Deputy, Night Watchman, Hermit, Rustler, Surveyor, Blacksmith, Mapmaker, Mule Skinner', () => {
  const numbers = CFG.posse;
  let run = posse(['barkeep'], BLACK);
  assert.equal(at(run, 16).mult, 1);
  assert.equal(engine.posseValue(run, 0), '');
  engine.spin(run, idx(run, 16));
  assert.equal(run.posse[0].v, 1);
  run = posse(['barkeep'], RED);
  run.posse[0].v = 1;
  assert.equal(at(run, 16).mult, 1 + numbers.barkeep.mult);
  assert.equal(at(run, 17).mult, 1 + numbers.barkeep.mult, 'the next spin, hit or miss');
  assert.match(engine.posseValue(run, 0), /\+2 Mult/);
  engine.spin(run, idx(run, 16));
  assert.equal(run.posse[0].v, 0);
  assert.equal(scoreWith(['gravedigger'], RED, '0').total, numbers.gravedigger.score - 10);
  assert.equal(scoreWith(['gravedigger'], RED, '00').posseScore, numbers.gravedigger.score);
  assert.equal(scoreWith(['gravedigger'], RED, 16).total, 10);
  assert.equal(scoreWith(['deputy'], RED, 16).mult, 1 + numbers.deputy.mult);
  assert.equal(
    scoreWith(['deputy'], RED, 16, (run2) => {
      run2.spinsLeft--;
    }).mult,
    1,
  );
  assert.equal(scoreWith(['nightwatch'], RED, 16).mult, 1);
  assert.equal(
    scoreWith(['nightwatch'], RED, 16, (run2) => {
      run2.spinsLeft = 1;
    }).mult,
    1 + numbers.nightwatch.mult,
  );
  assert.equal(scoreWith(['hermit'], RED, 16).mult, 1 + numbers.hermit.mult);
  assert.equal(scoreWith(['hermit'], RED, 17).posseMult, numbers.hermit.mult, 'hit or miss');
  assert.equal(
    scoreWith(
      ['hermit'],
      [
        ['evens', 'red'],
        ['evens', 'red'],
      ],
      16,
    ).mult,
    1,
  );
  assert.equal(
    scoreWith(
      ['rustler'],
      [
        ['evens', 'red'],
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
    ).posseScore,
    2 * numbers.rustler.score,
  );
  assert.equal(
    scoreWith(
      ['rustler'],
      [
        ['evens', 'red'],
        ['evens', 'black'],
        ['dozen', 2],
      ],
      16,
    ).posseScore,
    0,
  );
  assert.equal(
    scoreWith(
      ['surveyor'],
      [
        ['evens', 'red'],
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
    ).posseScore,
    2 * numbers.surveyor.score,
  );
  assert.equal(
    scoreWith(
      ['surveyor'],
      [
        ['evens', 'red'],
        ['evens', 'black'],
        ['dozen', 2],
      ],
      17,
    ).posseScore,
    3 * numbers.surveyor.score,
  );
  assert.equal(scoreWith(['blacksmith'], RED, 16).mult, 1);
  assert.equal(
    scoreWith(['blacksmith'], RED, 16, (run2) => mod(run2, 0, 'cash', 2)).mult,
    1 + 2 * numbers.blacksmith.mult,
  );
  assert.equal(
    scoreWith(['blacksmith'], RED, 16, (run2) => mod(run2, 1, 'cash', 3)).mult,
    1,
    'only the slot that fires',
  );
  run = posse(['mapmaker'], RED);
  run.wheel.forEach((pocket) => {
    pocket.mult = 0;
    pocket.chips = 0;
    pocket.cash = 0;
  });
  assert.equal(at(run, 16).posseScore, 0);
  run.wheel[3].mult = 2;
  run.wheel[9].cash = 2;
  run.wheel[9].chips = 30;
  run.wheel[20].chips = 30;
  assert.equal(
    at(run, 16).posseScore,
    3 * numbers.mapmaker.score,
    'a pocket with two bonuses is one bonus pocket',
  );
  assert.equal(at(run, 17).posseScore, 3 * numbers.mapmaker.score, 'every spin');
  assert.equal(engine.posseValue(run, 0), '+15 Score');
  run = posse(['mule'], RED);
  assert.equal(run.pouch.length, 12);
  assert.equal(at(run, 16).mult, 1 + 4 * numbers.mule.mult);
  run.pouch.pop();
  assert.equal(at(run, 16).mult, 1 + 3 * numbers.mule.mult);
  assert.equal(engine.posseValue(run, 0), '+3 Mult');
});
test('commons that pay per chip that hits: on red, black, odd, even, low or high; and per bet type', () => {
  const numbers = CFG.posse,
    three = [
      ['evens', 'red'],
      ['dozen', 2],
      ['evens', 'black'],
    ];
  // 16 is red, even, low. 35 is black, odd, high.
  for (const [id, yes, no] of [
    ['redbandana', 16, 35],
    ['blackhat', 35, 16],
    ['oddball', 35, 16],
    ['evenkeel', 16, 35],
    ['lowrider', 16, 35],
    ['highroller', 35, 16],
  ]) {
    assert.equal(
      scoreWith([id], three, yes).posseMult,
      numbers[id].mult * at(posse([], three), yes).hits.length,
      id,
    );
    assert.equal(scoreWith([id], three, no).posseMult, 0, id);
    assert.equal(scoreWith([id], three, '0').posseMult, 0, id + ' on a zero');
  }
  assert.equal(scoreWith(['redbandana'], three, 16).mult, 1 + CFG.combos.pair.mult + 2 * 3);
  assert.equal(
    scoreWith(
      ['cardsharp'],
      [
        ['evens', 'red'],
        ['evens', 'even'],
        ['evens', 'black'],
      ],
      16,
    ).posseScore,
    2 * numbers.cardsharp.score,
  );
  assert.equal(
    scoreWith(
      ['ranchhand'],
      [
        ['dozen', 2],
        ['dozen', 2],
        ['evens', 'red'],
      ],
      16,
    ).posseScore,
    2 * numbers.ranchhand.score,
  );
  assert.equal(scoreWith(['ranchhand'], [['dozen', 1]], 16).posseScore, 0);
  assert.equal(
    scoreWith(
      ['farmhand'],
      [
        ['column', 1],
        ['dozen', 2],
      ],
      16,
    ).posseScore,
    numbers.farmhand.score,
  );
  assert.equal(
    scoreWith(
      ['lineman'],
      [
        ['line', 3],
        ['line', 3],
      ],
      16,
    ).posseMult,
    2 * numbers.lineman.mult,
  );
  const quad = engine.spots('quad').find((where) => engine.covers('quad', where, 16)),
    street = engine.spots('street').find((where) => engine.covers('street', where, 16));
  assert.equal(scoreWith(['fiddler'], [['quad', quad]], 16).posseMult, numbers.fiddler.mult);
  assert.equal(
    scoreWith(
      ['brakeman'],
      [
        ['street', street],
        ['evens', 'red'],
      ],
      16,
    ).posseMult,
    numbers.brakeman.mult,
  );
  for (const id of ['cardsharp', 'ranchhand', 'farmhand', 'lineman', 'fiddler', 'brakeman'])
    assert(CFG.types[numbers[id].type], id);
});
test('commons about cash and the pouch: Cook, Prospector, Tax Man pay when a round is cleared; Trader is in the pouch test', () => {
  const clear = (ids, over, left) => {
    const run = posse(ids, RED);
    engine.spin(run, idx(run, 17));
    run.score = engine.target(run) + over;
    run.spinsLeft = left;
    const was = run.cash;
    engine.next(run);
    assert.equal(run.cash - was, run.cleared.pay);
    return run.cleared;
  };
  const base = CFG.cash.perRound;
  assert.equal(clear([], 0, 2).pay, base + 2 * CFG.cash.perSpare);
  let cleared = clear(['cook'], 0, 0);
  assert.equal(cleared.pay, base + CFG.posse.cook.cash);
  assert.deepEqual(cleared.extra, [{ k: 0, id: 'cook', cash: 3 }]);
  cleared = clear(['prospector'], 0, 3);
  assert.equal(cleared.pay, base + 3 * (CFG.cash.perSpare + CFG.posse.prospector.spare));
  assert.equal(cleared.perSpare, 2);
  assert.equal(clear(['prospector'], 0, 0).pay, base);
  cleared = clear(['taxman'], 149, 0);
  assert.equal(cleared.pay, base + 2 * CFG.posse.taxman.cash);
  assert.equal(clear(['taxman'], 49, 0).pay, base);
  assert.deepEqual(clear(['taxman'], 49, 0).extra, []);
  assert.match(
    engine.say.clearedPay(clear(['cook', 'taxman'], 100, 1)),
    /^You get \$10: \$4 for clearing, plus \$1 for the 1 spin left, \$3 from Cook and \$2 from Tax Man\.$/,
  );
});
test('uncommons that save up: Drifter, Banker, Doc, Collector, Bounty Hunter', () => {
  const numbers = CFG.posse,
    spun = (id, bets, num, value) => {
      const run2 = posse([id], bets);
      if (value != null) run2.posse[0].v = value;
      engine.spin(run2, idx(run2, num));
      return run2.posse[0].v;
    };
  // Drifter: +1 Mult saved each spin with no hit; the next hit gets it all
  assert.equal(spun('drifter', BLACK, 16, 2), 3);
  assert.equal(spun('drifter', RED, 16, 3), 0);
  let run = posse(['drifter'], RED);
  run.posse[0].v = 3;
  assert.equal(at(run, 16).mult, 1 + 3 * numbers.drifter.mult);
  assert.equal(at(run, 17).posseMult, 0, 'nothing on a miss');
  assert.equal(engine.posseValue(run, 0), '+3 Mult saved');
  // Banker: 5 Score saved for each chip that misses; the next hit scores it all, and that spin's misses start the next pile
  assert.equal(
    spun(
      'banker',
      [
        ['evens', 'black'],
        ['dozen', 1],
      ],
      16,
      5,
    ),
    15,
  );
  assert.equal(
    spun(
      'banker',
      [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      16,
      20,
    ),
    5,
  );
  assert.equal(spun('banker', RED, 16, 20), 0);
  run = posse(
    ['banker'],
    [
      ['evens', 'red'],
      ['dozen', 1],
    ],
  );
  run.posse[0].v = 20;
  assert.equal(at(run, 16).posseScore, 20);
  assert.equal(at(run, 16).net, 10 - 10 + 20);
  assert.equal(at(run, 35).posseScore, 0);
  assert.equal(engine.posseValue(run, 0), '+20 Score saved');
  // Doc: Score saved each spin a chip hits (any hit keeps the run going); the next spin with no hit scores it all
  assert.equal(
    spun(
      'doc',
      [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      16,
      20,
    ),
    20 + CFG.posse.doc.score,
    'one hit among misses still counts',
  );
  assert.equal(spun('doc', BLACK, 16, 30), 0);
  run = posse(['doc'], BLACK);
  run.posse[0].v = 30;
  assert.equal(at(run, 16).total, 30 - 10, 'the miss still costs its bet');
  assert.equal(at(run, 17).posseScore, 0, 'nothing while you keep hitting');
  const result = engine.spin(run, idx(run, 16));
  assert.equal(result.total, 20);
  assert.equal(run.posse[0].v, 0);
  // Collector: +1 Mult for good each combo made. Bounty Hunter: +1 Mult for good each round cleared
  assert.equal(
    spun(
      'collector',
      [
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
      2,
    ),
    3,
  );
  assert.equal(
    spun(
      'collector',
      [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      16,
      2,
    ),
    2,
  );
  assert.equal(
    spun(
      'collector',
      [
        ['evens', 'red'],
        ['dozen', 2],
        ['column', 1],
      ],
      16,
      0,
    ),
    1,
    'a chip counts toward one combo, so this is one Cross',
  );
  run = posse(['collector'], RED);
  run.posse[0].v = 4;
  assert.equal(at(run, 16).mult, 5);
  assert.equal(at(run, 17).posseMult, 4);
  assert.equal(engine.posseValue(run, 0), '+4 Mult');
  run = posse(['bounty'], RED);
  assert.equal(at(run, 16).mult, 1);
  engine.spin(run, idx(run, 16));
  run.score = 1e6;
  engine.next(run);
  assert.equal(run.posse[0].v, 1);
  engine.nextRound(run);
  assert.equal(engine.scoreAt(run, 0).posseMult, numbers.bounty.mult);
  engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
  engine.spin(run);
  engine.next(run);
  assert.equal(run.posse[0].v, 1, 'only when a round is cleared');
});
test('uncommons that change the bet: Gambler, Gunsmith, Marksman, Wrangler, Moneylender, Horseshoe', () => {
  const numbers = CFG.posse;
  let run = posse(
    ['gambler'],
    [
      ['evens', 'red'],
      ['evens', 'black'],
    ],
  );
  assert.deepEqual(engine.stakes(run, run.placed.length ? { type: 'evens' } : null), {
    bet: 10,
    win: 10,
    lose: 5,
  });
  assert.equal(at(run, 16).net, 5);
  assert.equal(at(run, '0').net, -10);
  run = posse(
    ['gunsmith'],
    [
      ['straight', 16],
      ['evens', 'red'],
    ],
  );
  for (const type of Object.keys(CFG.types)) {
    const stake = engine.stakes(run, { type: type }),
      factor = numbers.gunsmith.types.includes(type) ? 2 : 1;
    assert.deepEqual(
      stake,
      { bet: 10 * factor, win: 10 * factor * CFG.types[type].odds, lose: 10 * factor },
      type,
    );
  }
  assert.equal(at(run, 16).won, 700 + 10);
  assert.equal(at(run, 35).lost, 20 + 10);
  run = posse(['marksman'], [['straight', 16]]);
  assert.deepEqual(engine.stakes(run, { type: 'straight' }), { bet: 10, win: 700, lose: 10 });
  assert.deepEqual(engine.stakes(run, { type: 'duo' }), { bet: 10, win: 170, lose: 10 });
  assert.equal(at(run, 16).total, 700);
  run = posse(['gunsmith', 'marksman'], [['straight', 16]]);
  assert.deepEqual(engine.stakes(run, { type: 'straight' }), { bet: 20, win: 1400, lose: 20 });
  run = posse(
    ['wrangler'],
    [
      ['dozen', 2],
      ['column', 1],
      ['evens', 'red'],
    ],
  );
  assert.equal(engine.stakes(run, { type: 'dozen' }).win, 10 * CFG.posse.wrangler.odds);
  assert.equal(engine.stakes(run, { type: 'column' }).win, 10 * CFG.posse.wrangler.odds);
  assert.equal(engine.stakes(run, { type: 'evens' }).win, 10);
  assert.equal(at(run, 16).won, 20 * CFG.posse.wrangler.odds + 10);
  assert.equal(
    engine.stakes(underBoss(posse(['wrangler'], [['dozen', 2]]), 'dozens'), { type: 'dozen' }).win,
    5 * CFG.posse.wrangler.odds,
    'the boss still halves it',
  );
  run = posse(['moneylender'], RED);
  run.cash = 14;
  assert.equal(at(run, 16).mult, 1 + 2 * numbers.moneylender.mult);
  run.cash = 4;
  assert.equal(at(run, 16).mult, 1);
  run.cash = 25;
  assert.equal(engine.posseValue(run, 0), '+5 Mult');
  assert.equal(
    scoreWith(['horseshoe'], RED, 16, (run2) => mod(run2, 0, 'mult')).mult,
    (1 + CFG.mods.mult.add) * numbers.horseshoe.times,
  );
  assert.equal(scoreWith(['horseshoe'], RED, 17).mult, 1);
  assert.equal(scoreWith(['horseshoe'], RED, 16).total, 10 * numbers.horseshoe.times);
});
test('uncommons that change combos: Matchmaker and Cartographer add Mult to one; Hoarder makes a Stack need 2 chips', () => {
  const numbers = CFG.posse;
  assert.equal(
    scoreWith(
      ['matchmaker'],
      [
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
    ).mult,
    1 + CFG.combos.pair.mult + numbers.matchmaker.mult,
  );
  assert.equal(
    scoreWith(
      ['matchmaker'],
      [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      16,
    ).mult,
    1,
  );
  assert.equal(
    scoreWith(
      ['cartographer'],
      [
        ['dozen', 2],
        ['column', 1],
      ],
      16,
    ).mult,
    1 + CFG.combos.cross.mult + numbers.cartographer.mult,
  );
  assert.equal(
    scoreWith(
      ['cartographer'],
      [
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
    ).posseMult,
    0,
  );
  let run = posse(
    ['hoarder'],
    [
      ['evens', 'red'],
      ['evens', 'red'],
    ],
  );
  assert.deepEqual(
    at(run, 16).combos.map((combo) => combo.id),
    ['stack'],
  );
  assert.equal(at(run, 16).mult, 1 + CFG.combos.stack.mult);
  assert.deepEqual(
    at(
      posse(
        [],
        [
          ['evens', 'red'],
          ['evens', 'red'],
        ],
      ),
      16,
    ).combos,
    [],
  );
  assert.equal(CFG.combos.stack.same, 3, 'the table itself is untouched');
  assert.match(engine.say.comboRule('stack', run), /2 chips/);
  assert.match(engine.say.comboRule('stack'), /3 chips/);
  assert.equal(engine.comboDef(run, 'stack').same, 2);
  run = posse(
    ['hoarder'],
    [
      ['evens', 'red'],
      ['evens', 'red'],
      ['evens', 'red'],
    ],
  );
  assert.equal(at(run, 16).combos.length, 1, 'three chips are still one Stack');
});
test('rares: Outlaw, Preacher, Bandleader, Pit Boss, Rainmaker', () => {
  const numbers = CFG.posse;
  let scored = scoreWith(['outlaw'], BLACK, 16, (run2) => mod(run2, 0, 'mult'));
  assert.equal(scored.chips, numbers.outlaw.score);
  assert.equal(
    scored.total,
    numbers.outlaw.score * (1 + CFG.mods.mult.add),
    'the least Score, then Mult',
  );
  assert.equal(scored.floorBy, 'outlaw');
  scored = scoreWith(['outlaw'], RED, 16);
  assert.equal(scored.chips, 20);
  assert.equal(scored.floorBy, 'outlaw');
  scored = scoreWith(['outlaw'], [['dozen', 2]], 16);
  assert.equal(scored.chips, 20);
  assert.equal(scored.floorBy, null, 'a spin that scores more is left alone');
  assert.equal(
    scoreWith(
      ['outlaw'],
      [
        ['dozen', 2],
        ['evens', 'red'],
      ],
      16,
    ).chips,
    30,
  );
  assert.equal(
    scoreWith(
      ['preacher'],
      [
        ['evens', 'red'],
        ['dozen', 2],
      ],
      16,
    ).mult,
    (1 + CFG.combos.pair.mult) * numbers.preacher.times,
  );
  assert.equal(
    scoreWith(
      ['preacher'],
      [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      16,
    ).mult,
    1,
  );
  assert.equal(scoreWith(['preacher'], RED, 17).mult, 1);
  assert.equal(
    scoreWith(['bandleader', 'cook', 'drifter', 'outlaw', 'judge'], RED, 16).posseMult,
    3 * numbers.bandleader.mult,
    'uncommon, rare and legendary count; a common and itself do not',
  );
  assert.equal(scoreWith(['bandleader'], RED, 16).mult, 1);
  let run = posse(['cook', 'bandleader', 'gambler'], RED);
  assert.equal(engine.posseValue(run, 1), '+2 Mult');
  run = posse(
    ['pitboss'],
    [
      ['evens', 'red'],
      ['dozen', 3],
      ['line', 1],
    ],
  );
  for (const zero of ['0', '00']) {
    scored = at(run, zero);
    assert.equal(scored.hits.length, 3);
    assert.equal(scored.won, 10 + 20 + 50);
    assert.equal(scored.misses.length, 0);
  }
  assert.equal(at(run, 16).hits.length, 1);
  assert.equal(
    scoreWith(['pitboss', 'preacher', 'redbandana'], RED, '0').mult,
    2,
    'every chip hit, but a zero is not red',
  );
  run = posse(['rainmaker'], RED);
  const pocket = run.wheel[idx(run, 16)];
  pocket.chips = 30;
  pocket.mult = 2;
  pocket.cash = 2;
  scored = at(run, 16);
  assert.equal(scored.pocketChips, 60);
  assert.equal(scored.pocketMult, 2);
  assert.equal(scored.pocketCash, 2);
  assert.equal(scored.cash, 2);
  mod(run, 0, 'chips');
  assert.equal(
    at(run, 16).slotChips,
    CFG.mods.chips.add,
    "only the pocket's bonus, not a Score modifier",
  );
  run = posse(['rainmaker', 'copycat'], RED);
  run.wheel[idx(run, 16)].chips = 30;
  assert.equal(at(run, 16).pocketChips, 120);
});
test('Powder Monkey: Mult x10, one less each spin whatever the spin does, and it leaves at x1', () => {
  const run = posse(['cook', 'powder'], RED);
  assert.equal(run.posse[1].v, 10);
  assert.equal(at(run, 16).mult, 10);
  assert.equal(at(run, 16).total, 100);
  assert.equal(engine.posseValue(run, 1), 'x10 Mult');
  const result = engine.spin(run, idx(run, 17));
  assert.equal(run.posse[1].v, 9);
  assert.deepEqual(result.left, []);
  const run2 = posse(['powder', 'twinguns'], RED);
  engine.spin(run2, idx(run2, 16));
  assert.equal(run2.posse[0].v, 9, 'two balls are one spin');
  const run3 = posse(['cook', 'powder', 'copycat'], RED);
  run3.posse[1].v = 2;
  assert.equal(at(run3, 16).mult, 4);
  const result2 = engine.spin(run3, idx(run3, 16));
  assert.equal(result2.total, 40);
  assert.deepEqual(result2.left, [{ k: 1, id: 'powder' }]);
  assert.deepEqual(
    run3.posse.map((posseman) => posseman.id),
    ['cook', 'copycat'],
  );
  assert.equal(
    engine.say.left(result2.left.map((entry) => entry.id)),
    'Powder Monkey has left your posse.',
  );
  assert.equal(run3.log[0].posse, 'cook powder:2 copycat');
});
test('Snake Oil Salesman: starts at x1 and gains x0.2 each time you buy something after he is hired; an opened bundle is one buy; new offers and removing a chip are not', () => {
  const run = posse(['snakeoil'], RED);
  assert.equal(at(run, 16).mult, 1);
  assert.equal(engine.posseValue(run, 0), 'x1 Mult');
  shelf(
    run,
    { cat: 'posse', posse: 'cook', cost: 4 },
    { cat: 'mod', mod: 'mult', cost: 3 },
    {
      cat: 'bundle',
      of: 'chip',
      tier: 'rare',
      cost: 8,
      picks: 2,
      taken: [],
      items: [0, 1, 2, 3, 4].map(() => ({ cat: 'chip', type: 'evens', ability: null })),
    },
    { cat: 'posse', posse: 'snakeoil', cost: 8 },
  );
  assert(engine.buy(run, 0));
  assert.equal(run.posse[0].v, 1);
  assert(engine.buy(run, 1, { s: 2 }));
  assert.equal(run.posse[0].v, 2);
  assert(engine.open(run, 2));
  assert.equal(run.posse[0].v, 3);
  assert(engine.buy(run, 2, { item: 0 }));
  assert(engine.buy(run, 2, { item: 1 }));
  assert.equal(run.posse[0].v, 3, 'the picks are part of the one buy');
  assert(!engine.buy(run, 1, { s: 2 }));
  engine.reroll(run);
  engine.cut(run, run.pouch[0].id);
  assert.equal(run.posse[0].v, 3);
  run.phase = 'place';
  assert.equal(at(run, 16).mult, 1.6);
  assert.equal(at(run, 16).total, 16);
  assert.equal(engine.posseValue(run, 0), 'x1.6 Mult');
  run.posse[0].v = 500;
  assert.equal(at(run, 16).mult, CFG.posse.snakeoil.max, 'capped');
  assert.equal(engine.posseValue(run, 0), 'x' + CFG.posse.snakeoil.max + ' Mult');
  assert(engine.posseText('snakeoil').endsWith(', up to x' + CFG.posse.snakeoil.max + '.'));
  const run2 = engine.newRun({ profile: FULL() });
  shelf(run2, { cat: 'posse', posse: 'snakeoil', cost: 8 });
  engine.buy(run2, 0);
  assert.equal(run2.posse[0].v, 0, 'hiring him is not a buy he counts');
});
test('Gold Rush: Mult x2 with $10, x3 with $20, x4 with $30', () => {
  const run = posse(['goldrush'], RED);
  for (const [cash, want] of [
    [0, 1],
    [9, 1],
    [10, 2],
    [19, 2],
    [20, 3],
    [30, 4],
    [57, 6],
  ]) {
    run.cash = cash;
    assert.equal(at(run, 16).mult, want, '$' + cash);
    assert.equal(engine.posseValue(run, 0), 'x' + want + ' Mult');
  }
  run.cash = 20;
  mod(run, 0, 'mult');
  assert.equal(at(run, 16).mult, (1 + CFG.mods.mult.add) * 3);
  assert.equal(at(run, 17).mult, (1 + CFG.mods.mult.add) * 3);
});
test("Judge: boss rules don't apply; the boss round's target still stands, and so does your character", () => {
  for (const boss of Object.keys(engine.BOSSES)) {
    const run = underBoss(posse(['judge'], RED), boss);
    assert.equal(engine.scoreAt(run, idx(run, 16)).boss, null, boss);
    assert.equal(engine.target(run), CFG.targets[0][CFG.house.rounds]);
  }
  assert.equal(at(underBoss(posse(['judge'], RED), 'outside'), 16).won, 10);
  assert.equal(at(underBoss(posse([], RED), 'outside'), 16).won, 5);
  const run = underBoss(posse(['judge'], RED), 'lock');
  const result = engine.spin(run, idx(run, '0'));
  assert.equal(result.locked, 0);
  assert.deepEqual(run.held, []);
  const run2 = underBoss(posse(['judge'], RED), 'flat');
  mod(run2, 0, 'mult');
  assert.equal(at(run2, 16).mult, 1 + CFG.mods.mult.add);
  const plan = engine.floorPlan(posse(['judge'], RED));
  assert(plan[plan.length - 1].boss, 'the menu still shows the boss you would have faced');
});
test("Accountant: what you score over a round's target comes off this floor's boss target, never below 0, and starts over each floor", () => {
  const run = posse(['accountant'], RED),
    boss = CFG.house.rounds + 1,
    full = CFG.targets[0][CFG.house.rounds];
  assert.equal(engine.targetFor(run, boss), full);
  engine.spin(run, idx(run, 16));
  run.score = engine.target(run) + 70;
  engine.next(run);
  assert.equal(run.cleared.off, 70);
  assert.equal(run.off, 70);
  assert.equal(engine.targetFor(run, boss), full - 70);
  assert.equal(engine.targetFor(run, 2), CFG.targets[0][1], 'only the boss round');
  assert.equal(engine.floorPlan(run)[CFG.house.rounds].target, full - 70);
  assert.equal(
    engine.targetFor(run, 2 * boss),
    CFG.targets[1][CFG.house.rounds],
    "only this floor's boss",
  );
  assert.match(engine.say.bossOff(70), /70/);
  engine.nextRound(run);
  engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
  engine.spin(run);
  run.score = engine.target(run) + 1e5;
  run.phase = 'result';
  engine.next(run);
  assert.equal(engine.targetFor(run, boss), 0);
  while (run.round < boss) {
    run.phase = 'shop';
    engine.nextRound(run);
  }
  assert.equal(engine.target(run), 0);
  engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
  engine.spin(run);
  const off = run.off;
  run.score += 500;
  run.phase = 'result';
  engine.next(run);
  assert.equal(run.cleared.off, 0, 'the boss round itself banks nothing');
  assert.equal(run.off, off);
  run.phase = 'shop';
  engine.nextRound(run);
  assert.equal(run.phase, 'floor');
  assert.equal(run.off, 0);
  assert.equal(engine.targetFor(run, 2 * boss), CFG.targets[1][CFG.house.rounds]);
  const run2 = posse([], RED);
  engine.spin(run2, idx(run2, 16));
  run2.score = 1e4;
  engine.next(run2);
  assert.equal(run2.off, 0);
  assert.equal(run2.cleared.off, 0);
  const run3 = posse(['accountant', 'copycat'], RED);
  engine.spin(run3, idx(run3, 16));
  run3.score = engine.target(run3) + 30;
  engine.next(run3);
  assert.equal(run3.off, 60);
});
test('Stranger: the third of the wheel each ball lands in is decided and shown before you bet, and the ball really lands there, with Bounce, Magnet and Twin Guns too', () => {
  const run0 = posse([], RED);
  assert.deepEqual(run0.fate, []);
  assert(engine.chances(run0).every((chance) => Math.abs(chance - 1 / 38) < 1e-12));
  assert.deepEqual(
    [0, 1, 2].map((arc) => run0.wheel.filter((pocket, i) => engine.arcOf(run0, i) === arc).length),
    [13, 13, 12],
    'three arcs in wheel order',
  );
  assert.deepEqual(
    run0.wheel.map((pocket, i) => engine.arcOf(run0, i)),
    run0.wheel.map((pocket, i) => (i < 13 ? 0 : i < 26 ? 1 : 2)),
  );
  const seen = [0, 0, 0];
  let spins = 0,
    bounced = 0;
  for (let guard = 0; guard < 600; guard++) {
    engine.setRandom(engine.seeded(1000 + guard));
    const ids = ['stranger'].concat(
        guard % 2 ? ['twinguns'] : [],
        guard % 5 === 0 ? ['copycat'] : [],
      ),
      run2 = withHand(['evens', 'dozen', 'straight'], { posse: ids });
    if (guard % 3 === 0) mod(run2, 0, 'bounce', 2);
    if (guard % 4 === 0) mod(run2, 0, 'magnet', 3);
    const ballCount = guard % 2 ? (guard % 5 === 0 ? 3 : 2) : 1,
      fate = run2.fate.slice();
    assert.equal(fate.length, ballCount, 'decided when the chips are dealt, one part per ball');
    fate.forEach((arc) => {
      assert(arc >= 0 && arc < 3);
      seen[arc]++;
    });
    engine.place(run2, 900, guard % 2 ? 'red' : 'black');
    engine.place(run2, 901, 1 + (guard % 3));
    engine.place(run2, 902, run2.wheel[guard % 38].num);
    engine.movePosse(run2, 0, run2.posse.length - 1);
    assert.deepEqual(run2.fate, fate, 'placing chips and moving Possemen never changes it');
    for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
      const pocketChances = engine.chances(run2, run2.placed, ballIndex);
      assert(Math.abs(pocketChances.reduce((total, chance) => total + chance, 0) - 1) < 1e-9);
      pocketChances.forEach((chance, i) =>
        assert.equal(
          chance > 0,
          engine.arcOf(run2, i) === fate[ballIndex],
          'the odds shown are for that part only',
        ),
      );
      const rows = engine.outcomes(run2, run2.placed, 4, ballIndex);
      assert.equal(
        rows.reduce((total, row) => total + row.n, 0),
        run2.wheel.filter((pocket, i) => engine.arcOf(run2, i) === fate[ballIndex]).length,
      );
    }
    const result = engine.spin(run2);
    assert.deepEqual(result.fate, fate);
    assert.equal(result.balls.length, ballCount);
    result.balls.forEach((ball, ballIndex) => {
      assert.equal(
        engine.arcOf(run2, ball.index),
        fate[ballIndex],
        'ball ' + ballIndex + ' landed outside its part',
      );
      for (const num of ball.missed) {
        bounced++;
        assert.equal(engine.arcOf(run2, idx(run2, num)), fate[ballIndex], 'a bounce left its part');
      }
    });
    spins++;
    engine.next(run2);
    if (run2.phase === 'place')
      assert.equal(run2.fate.length, ballCount, 'a new part for the next spin');
  }
  assert(bounced > 30);
  for (const [arc, share] of [
    [0, 13 / 38],
    [1, 13 / 38],
    [2, 12 / 38],
  ])
    assert(
      Math.abs(seen[arc] / (seen[0] + seen[1] + seen[2]) - share) < 0.05,
      'part ' + arc + ' comes up as often as its share of the wheel',
    );
  // a bet outside the part cannot hit, and the page's odds say so
  const run = posse(['stranger'], []);
  const arc = run.fate[0],
    inside = run.wheel.find(
      (pocket, i) => engine.arcOf(run, i) === arc && pocket.num !== '0' && pocket.num !== '00',
    ).num,
    outside = run.wheel.find(
      (pocket, i) => engine.arcOf(run, i) !== arc && pocket.num !== '0' && pocket.num !== '00',
    ).num;
  assert.equal(engine.odds(run, 'straight', outside).pct, 0);
  assert.equal(engine.odds(run, 'straight', inside).pct, Math.round(100 / (arc === 2 ? 12 : 13)));
  // a Magnet pulls inside the part only
  const run2 = posse(['stranger'], RED);
  mod(run2, 0, 'magnet');
  const weightList = engine.weights(run2);
  run2.wheel.forEach((pocket, i) =>
    assert.equal(
      weightList[i],
      engine.arcOf(run2, i) !== run2.fate[0]
        ? 0
        : engine.covers('evens', 'red', pocket.num)
          ? 1 + CFG.mods.magnet.pull
          : 1,
    ),
  );
  // without the Stranger nothing is decided ahead, and selling him clears it
  run2.phase = 'shop';
  engine.sell(run2, 0);
  engine.nextRound(run2);
  assert.deepEqual(run2.fate, []);
  assert.match(engine.posseText('stranger'), /lights up a third/);
});
test('Twin Guns with Possemen: each ball is settled in full before the next, so what a Posseman saves from ball 1 is there for ball 2', () => {
  const run = posse(['twinguns', 'drifter', 'banker'], BLACK);
  const result = engine.spin(run, [idx(run, 16), idx(run, 17)]);
  assert.equal(result.balls[0].total, 0);
  assert.equal(result.balls[1].mult, 1 + CFG.posse.drifter.mult);
  assert.equal(result.balls[1].chips, 10 + CFG.posse.banker.score);
  assert.equal(result.total, 30);
  assert.deepEqual(
    run.posse.map((posseman) => posseman.v),
    [0, 0, 0],
  );
  assert.equal(result.balls.length, 2);
});
/* ---------- characters ---------- */
test('a run starts as the Sheriff or the Desperado; the Sharpshooter and the Quick Hand are locked until unlocked', () => {
  assert.deepEqual(Object.keys(engine.CHARS), [
    'sheriff',
    'desperado',
    'sharpshooter',
    'quickhand',
  ]);
  const profile = engine.newProfile();
  assert.deepEqual(
    Object.keys(engine.CHARS).filter((char) => engine.openWith(profile.unlocked, 'char', char)),
    ['sheriff', 'desperado'],
  );
  assert.equal(engine.newRun({ char: 'desperado', profile: profile }).char, 'desperado');
  assert.equal(
    engine.newRun({ char: 'sharpshooter', profile: profile }).char,
    'sheriff',
    'a locked character falls back',
  );
  assert.equal(engine.newRun({ char: 'quickhand', profile: FULL() }).char, 'quickhand');
  assert.equal(CFG.unlocks.sharpshooter.stat, 'wins');
  assert.equal(CFG.unlocks.quickhand.stat, 'bestWin');
  for (const char in engine.CHARS) {
    assert(CFG.chars[char].name);
    assert(engine.charText(char).length > 10);
  }
});
test('the Sheriff: the first spin of every round gets +3 Mult, and the boss rule never touches it', () => {
  const run = withHand(['evens'], { char: 'sheriff' });
  engine.place(run, 900, 'red');
  assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 1 + CFG.chars.sheriff.mult);
  assert.equal(engine.scoreAt(run, idx(run, 16)).heroMult, 3);
  engine.spin(run, idx(run, 16));
  assert.equal(run.score, 40);
  engine.next(run);
  run.hand = [one('evens')];
  engine.place(run, 950, 'red');
  assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 1, 'only the first spin');
  const run2 = underBoss(withHand(['evens'], { char: 'sheriff' }), 'outside');
  engine.place(run2, 900, 'red');
  assert.equal(engine.bossNow(run2), null);
  assert.equal(engine.scoreAt(run2, idx(run2, 16)).total, 10 * 4);
  engine.spin(run2, idx(run2, 17));
  engine.next(run2);
  run2.hand = [one('evens')];
  engine.place(run2, 950, 'red');
  assert.equal(engine.bossNow(run2), 'outside');
  assert.equal(engine.scoreAt(run2, idx(run2, 16)).total, 5);
});
test('the Desperado: the same 12-chip pouch and minimum of 5 as everyone, and +1 Mult for each chip under 12, up to +7', () => {
  const run = engine.newRun({ char: 'desperado' });
  run.phase = 'shop';
  run.cash = 20;
  assert.equal(run.pouch.length, 12);
  assert(!engine.CHARS.desperado.minPouch, 'his own lower minimum is gone');
  const hero = (pouchSize) => {
    const run2 = withHand(['evens'], { char: 'desperado' });
    run2.pouch = run2.pouch.slice(0, pouchSize);
    engine.place(run2, 900, 'red');
    return at(run2, 16).heroMult;
  };
  assert.deepEqual([12, 11, 9, 6, 5].map(hero), [0, 1, 3, 6, 7]);
  assert.equal(hero(14), 0, 'a bigger pouch: nothing');
  assert.equal(hero(3), 7, 'never more than at the minimum');
  for (let attempt = 0; attempt < 7; attempt++)
    assert(engine.cut(run, run.pouch[run.pouch.length - 1].id));
  assert(!engine.cut(run, run.pouch[0].id));
  assert.equal(run.pouch.length, 5);
  assert.equal(run.cash, 13, 'he pays to cut like everyone');
  run.offers = [];
  engine.nextRound(run);
  for (const chip of run.hand.slice(0, 3)) engine.place(run, chip.id, 'red');
  const scored = at(run, 16);
  assert.equal(scored.heroMult, 7);
  assert.equal(scored.mult, 1 + 7 + CFG.combos.stack.mult);
  assert.equal(
    engine.charText('desperado'),
    "+1 Mult for each chip your pouch is short of 12. At 5 chips, the fewest you can have, that's +7 Mult.",
  );
});
test('the Sharpshooter: once a round, pick which slot fires next', () => {
  const run = withHand(['evens'], { char: 'sharpshooter' });
  run.pouch = run.hand.slice();
  mod(run, 4, 'mult');
  assert.equal(engine.canAct(run), 'slot');
  assert(!engine.act(run, { s: 0 }), 'the slot that is up anyway');
  assert(!engine.act(run, { s: 9 }));
  assert(!engine.act(run));
  assert(engine.act(run, { s: 4 }));
  assert.equal(run.slot, 4);
  assert.equal(engine.canAct(run), null);
  assert(!engine.act(run, { s: 2 }), 'once a round');
  engine.place(run, 900, 'red');
  const result = engine.spin(run, idx(run, 16));
  assert.equal(result.slot, 4);
  assert.equal(result.total, 30);
  assert.equal(run.slot, 5, 'the chamber carries on from there');
  run.score = 99999;
  engine.next(run);
  engine.nextRound(run);
  assert.equal(engine.canAct(run), 'slot', 'again next round');
  assert.equal(engine.canAct(withHand(['evens'], { char: 'sheriff' })), null);
});
test('the Quick Hand: draws one extra chip each spin', () => {
  const run = engine.newRun({ char: 'quickhand', profile: FULL() });
  engine.enter(run);
  assert.equal(engine.handSize(run), CFG.hand + CFG.chars.quickhand.extra);
  assert.equal(run.hand.length, 6);
  assert.equal(engine.room(run), CFG.place);
  const run2 = engine.newRun({ char: 'sheriff' });
  engine.enter(run2);
  assert.equal(run2.hand.length, CFG.hand);
});

/* ---------- unlocks between runs ---------- */
test("a first run's shop only holds what is unlocked; unlocks add items to the pool; a fresh profile has enough Possemen to fill the shelf", () => {
  const locked = Object.values(CFG.unlocks).filter((unlockEntry) =>
    ['type', 'mod', 'ability', 'posse'].includes(unlockEntry.kind),
  );
  assert(locked.length >= 30);
  for (const prof of [engine.newProfile(), FULL()]) {
    engine.setRandom(engine.seeded(17));
    const run = engine.newRun({ profile: prof }),
      seen = new Set();
    for (let guard = 0; guard < 2500; guard++) {
      run.offers = null;
      run.phase = 'result';
      run.score = 1e6;
      run.round = 3;
      engine.next(run);
      const walk = (entry) => {
        if (entry.type) seen.add('type:' + entry.type);
        if (entry.mod) seen.add('mod:' + entry.mod);
        if (entry.ability) seen.add('ability:' + entry.ability);
        if (entry.posse) seen.add('posse:' + entry.posse);
        (entry.items || []).forEach(walk);
      };
      run.offers.forEach(walk);
    }
    for (const unlockEntry of locked)
      assert.equal(
        seen.has(unlockEntry.kind + ':' + unlockEntry.id),
        prof.unlocked.length > 0,
        unlockEntry.kind + ' ' + unlockEntry.id,
      );
    for (const key of [
      'type:evens',
      'type:dozen',
      'type:column',
      'mod:mult',
      'mod:magnet',
      'ability:charm',
      'posse:undertaker',
      'posse:drifter',
      'posse:outlaw',
    ])
      assert(seen.has(key), key + ' is there from the first run');
  }
  const open = (rarity) =>
    Object.keys(engine.POSSE).filter(
      (id) => CFG.posse[id].rarity === rarity && engine.openWith([], 'posse', id),
    );
  assert(open('common').length >= 12, 'enough commons to fill a shop many times over');
  assert(open('uncommon').length >= 5);
  assert(open('rare').length >= 2);
  assert.equal(open('legendary').length, 0, 'legendaries wait for a win');
  // the ladder: every legendary sits in a harder challenge's batch
  for (const unlockEntry of Object.values(CFG.unlocks))
    if (unlockEntry.kind === 'posse' && CFG.posse[unlockEntry.id].rarity === 'legendary')
      assert(unlockEntry.on >= 1, unlockEntry.id);
});
test('progress is banked once per run: sums add up across runs, an acute goal needs one big moment', () => {
  const profile = engine.newProfile(),
    run = engine.newRun();
  assert.deepEqual(engine.bank(profile, run, 'a'), [], 'a run in progress banks nothing');
  assert.equal(profile.banked, null);
  const unlocks = CFG.unlocks,
    has = (got, yes, no) => {
      for (const unlock of yes) assert(got.includes(unlock), unlock + ' opens');
      for (const unlock of no) assert(!got.includes(unlock), unlock + ' stays locked');
    };
  run.over = 'lost';
  run.stats.sum.roundsCleared = unlocks.street.at;
  run.stats.max.bestSpin = unlocks.taxman.at - 1;
  has(
    engine.bank(profile, run, 'a'),
    ['bounce', 'lowrider', 'street'],
    ['highroller', 'quad', 'taxman'],
  );
  assert.deepEqual(engine.bank(profile, run, 'a'), [], 'the same run twice');
  assert.equal(profile.sum.roundsCleared, unlocks.street.at);
  assert.equal(profile.sum.runs, 1);
  assert.deepEqual(engine.progress(profile, 'quad'), {
    have: unlocks.street.at,
    need: unlocks.quad.at,
  });
  const run2 = engine.newRun();
  run2.over = 'lost';
  run2.stats.sum.roundsCleared = unlocks.quad.at - unlocks.street.at;
  run2.stats.max.bestSpin = unlocks.taxman.at - 1;
  has(engine.bank(profile, run2, 'b'), ['quad', 'highroller', 'farmhand'], ['taxman', 'rainmaker']); // cumulative: the rounds of two runs add up. Acute: two near misses do not
  const run3 = engine.newRun({ profile: profile });
  assert(engine.has(run3, 'type', 'quad'));
  assert(!engine.has(run3, 'type', 'straight'));
  assert(engine.has(run3, 'type', 'evens'));
  assert(engine.has(run3, 'type', 'column'), 'Column is there from the first run');
  assert(engine.has(run3, 'posse', 'lowrider'));
  assert(!engine.has(run3, 'posse', 'judge'));
  assert(engine.has(run3, 'posse', 'undertaker'));
  run3.over = 'lost';
  run3.stats.max.bestSpin = unlocks.taxman.at;
  assert.deepEqual(
    engine.bank(profile, run3, 'c').sort(),
    ['rainmaker', 'taxman'],
    'the big spin, and a third run',
  );
  assert.deepEqual(engine.bank(profile, engine.newRun(), 'd'), []);
  assert(engine.canLoadProfile(JSON.parse(JSON.stringify(profile))));
  assert(!engine.canLoadProfile({ v: 0, unlocked: [] }));
  assert(!engine.canLoadProfile(null));
});
test('a profile from an older build: unlocks that no longer exist are dropped, and goals its counts already meet open at once', () => {
  const profile = {
    v: engine.PROFILE_V,
    sum: { runs: 2, roundsCleared: CFG.unlocks.lineman.at, combos: 1 },
    max: { bestSpin: CFG.unlocks.taxman.at },
    unlocked: ['bounce', 'street', 'heavy', 'luckyMod', 'sticky'],
    banked: 'run1',
  };
  assert(engine.canLoadProfile(profile), 'the profile keeps its shape, so it is kept');
  const got = engine.settle(profile);
  assert(
    !profile.unlocked.includes('heavy') &&
      !profile.unlocked.includes('luckyMod') &&
      !profile.unlocked.includes('sticky'),
  );
  for (const unlock of ['lowrider', 'highroller', 'rustler', 'farmhand', 'lineman', 'taxman'])
    assert(got.includes(unlock) && profile.unlocked.includes(unlock), unlock);
  assert(!got.includes('bounce') && !got.includes('snakeoil') && !got.includes('judge'));
  assert.deepEqual(engine.settle(profile), [], 'settling twice opens nothing more');
});
test('winning opens the next challenge; each harder challenge has a batch of its own that only runs on it, or on a higher one, count toward', () => {
  const profile = engine.newProfile(),
    unlocks = CFG.unlocks,
    play = (challenge, over, sum = {}) => {
      const run2 = engine.newRun({ profile: profile, challenge: challenge });
      assert.equal(run2.challenge, challenge);
      run2.over = over;
      Object.assign(run2.stats.sum, sum);
      return engine.bank(profile, run2, 'w' + Math.random());
    };
  assert.equal(
    engine.newRun({ profile: profile, challenge: 1 }).challenge,
    0,
    'a locked challenge falls back',
  );
  const legends = Object.keys(engine.POSSE).filter((id) => CFG.posse[id].rarity === 'legendary');
  let got = play(0, 'won', { roundsCleared: 500, bossesBeaten: 500 });
  assert(
    got.includes('sharpshooter') &&
      got.includes('hard') &&
      !got.includes('quickhand') &&
      !got.includes('harder'),
  );
  for (const id of legends)
    assert(!got.includes(id), id + ' does not open on Normal, however much is played there');
  assert.equal(engine.progress(profile, 'stranger').have, 0);
  assert.deepEqual(
    play(0, 'won'),
    ['highroller'],
    'a second win on Normal opens only what a second run does',
  );
  got = play(1, 'lost', { roundsCleared: unlocks.stranger.at, bossesBeaten: unlocks.goldrush.at });
  assert(
    got.includes('goldrush') &&
      got.includes('stranger') &&
      !got.includes('judge') &&
      !got.includes('accountant'),
    "Hard's batch, by playing Hard",
  );
  got = play(1, 'won');
  assert(got.includes('harder') && got.includes('quickhand') && !got.includes('hardest'));
  got = play(2, 'lost', { bossesBeaten: unlocks.judge.at });
  assert(got.includes('judge') && !got.includes('accountant'));
  got = play(2, 'lost', { roundsCleared: unlocks.accountant.at });
  assert(got.includes('accountant'));
  assert.equal(profile.sum['bossesBeaten@2'], unlocks.judge.at);
  assert.equal(
    profile.sum['bossesBeaten@1'],
    unlocks.goldrush.at + unlocks.judge.at,
    "a run on Harder counts for Hard's goals too",
  );
  assert.equal(profile.sum['bossesBeaten@3'], undefined);
  assert.deepEqual(
    play(2, 'won').filter((unlock) => unlocks[unlock].kind === 'challenge'),
    [],
    'Harder is the top level',
  );
  assert.equal(CFG.challenges.length, 3);
  assert(
    !engine.canLoad({ ...engine.newRun(), challenge: 3 }),
    'a run saved on a level that is gone is refused',
  );
  // which level a goal belongs to, so the page can keep a later level's goals out of sight
  assert.equal(engine.needsLevel('street'), 0);
  assert.equal(engine.needsLevel('hard'), 0);
  assert.equal(engine.needsLevel('stranger'), 1);
  assert.equal(engine.needsLevel('harder'), 1);
  assert.equal(engine.needsLevel('quickhand'), 1);
  assert.equal(engine.needsLevel('accountant'), 2);
  assert.equal(
    engine.say.unlock('stranger').how,
    'Clear ' + unlocks.stranger.at + ' rounds in total on Hard or higher',
  );
  assert.equal(
    engine.say.unlock('accountant').how,
    'Clear ' + unlocks.accountant.at + ' rounds in total on Harder',
  );
  assert.equal(engine.say.unlock('quickhand').how, 'Win a run on Hard');
  assert.equal(
    engine.say.unlock('hard').how,
    engine.say.unlock('sharpshooter').how,
    'one line on the start screen for the first win',
  );
  // the playtest tool: everything locked again, every count forgotten. Whether the tutorial was offered is kept
  profile.tut.offered = true;
  engine.resetProgress(profile);
  assert.deepEqual(
    [profile.sum, profile.max, profile.unlocked, profile.banked],
    [{}, {}, [], null],
  );
  assert.deepEqual(profile.tut, { offered: true });
  assert.deepEqual(play(0, 'lost').includes('bounce'), true);
  const run = engine.newRun({ profile: engine.fullProfile(), challenge: 2 });
  assert.equal(
    engine.target(run),
    Math.round((CFG.targets[0][0] * CFG.challenges[2].targets) / CFG.targetStep) * CFG.targetStep,
  );
  assert(engine.targetOf(12, 1) > engine.targetOf(12, 0));
});
test('every unlock names something real, has a goal it can count, and reads from its numbers', () => {
  const run = engine.newRun();
  for (const unlock in CFG.unlocks) {
    const unlockEntry = CFG.unlocks[unlock],
      tbl = {
        type: CFG.types,
        mod: CFG.mods,
        ability: CFG.abilities,
        posse: CFG.posse,
        char: CFG.chars,
        challenge: CFG.challenges,
      }[unlockEntry.kind];
    assert(tbl && tbl[unlockEntry.id], unlock + ' gives nothing');
    assert(CFG.stats[unlockEntry.stat], unlock + ' has no stat text');
    assert(
      unlockEntry.stat in run.stats.sum ||
        unlockEntry.stat in run.stats.max ||
        ['runs', 'wins', 'bestWin'].includes(unlockEntry.stat),
      unlock + ' counts something no run records',
    );
    const text = engine.say.unlock(unlock);
    assert(
      text.name && text.what && text.how && !/undefined|NaN/.test(text.name + text.what + text.how),
    );
  }
  const was = CFG.unlocks.street.at;
  try {
    CFG.unlocks.street.at = 9;
    assert.equal(engine.say.unlock('street').how, 'Clear 9 rounds in total');
  } finally {
    CFG.unlocks.street.at = was;
  }
  assert.equal(engine.say.unlock('sharpshooter').how, 'Win a run');
  assert.deepEqual(engine.say.unlock('judge'), {
    name: 'Judge',
    what: "Boss rules don't apply to you.",
    how: 'Beat ' + CFG.unlocks.judge.at + ' bosses in total on Harder',
  });
  assert.equal(engine.say.unlock('hard').name, 'Hard challenge');
});
test('a run counts what unlocks need: spins won, combos, best spin', () => {
  const run = withHand(['evens', 'dozen']);
  run.pouch = run.hand.slice();
  engine.place(run, 900, 'red');
  engine.place(run, 901, 2);
  engine.spin(run, idx(run, 16));
  assert.deepEqual(run.stats, {
    sum: { spinsWon: 1, roundsCleared: 0, bossesBeaten: 0, combos: 1 },
    max: { bestSpin: 60 },
  });
  run.score = 0;
  engine.next(run);
  engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
  engine.spin(run, idx(run, '0'));
  assert.equal(run.stats.sum.spinsWon, 1);
  assert.equal(run.stats.max.bestSpin, 60);
});

/* ---------- one place for each kind of thing ---------- */
test('one place: a made-up offer added as a single entry rolls, shows, and buys through the shop', () => {
  engine.OFFERS.test = {
    roll(run, offer) {
      offer.cost = 1;
    },
    asks: () => [],
    ok: () => true,
    apply(run) {
      run.cash += 100;
    },
    text: () => ({ name: 'Test', kind: '', line: 'x' }),
  };
  CFG.offers.test = { on: { main: 1e9 } };
  try {
    const run = engine.newRun();
    run.phase = 'result';
    run.score = 1e6;
    engine.next(run);
    const offerIndex = run.offers.findIndex((offer) => offer.cat === 'test');
    assert(offerIndex >= 0);
    assert.equal(engine.offerText(run.offers[offerIndex]).name, 'Test');
    const cash = run.cash;
    assert(engine.buy(run, offerIndex));
    assert.equal(run.cash, cash + 99);
  } finally {
    delete engine.OFFERS.test;
    delete CFG.offers.test;
  }
});
test('Column, Duo and Quad: real roulette odds; a Column covers every third number; a Dozen and a Column make a Cross', () => {
  assert.deepEqual([CFG.types.column.odds, CFG.types.duo.odds, CFG.types.quad.odds], [2, 17, 8]);
  assert(engine.covers('column', 1, 34));
  assert(engine.covers('column', 3, 36));
  assert(!engine.covers('column', 1, 35));
  assert(!engine.covers('column', 1, '0'));
  assert.equal(engine.betName('column', 2), 'Column 2');
  assert.equal(engine.betName('duo', 1), 'Duo 1 and 2');
  assert.equal(engine.betName('quad', 2), 'Quad 5 to 8');
  const run = withHand(['dozen', 'column']);
  engine.place(run, 900, 1);
  engine.place(run, 901, 1);
  const scored = engine.scoreAt(run, idx(run, 7));
  assert.deepEqual(scored.combos, [{ id: 'cross', mult: CFG.combos.cross.mult }]);
  assert.equal(scored.total, 40 * (1 + CFG.combos.cross.mult));
});
test('combo previews: a spot shows the combo a chip there adds, and the box says what one more chip could make', () => {
  const run = withHand(['evens', 'evens', 'evens', 'dozen']);
  assert.deepEqual(engine.comboHints(run), [], 'no chip down, nothing to build on');
  engine.place(run, 900, 'red');
  assert.deepEqual(engine.comboGain(run, 903, 1), ['pair']);
  assert.deepEqual(engine.comboGain(run, 901, 'red'), [], 'two on Red is not yet a Stack');
  assert.deepEqual(
    engine.comboHints(run).map((hint) => engine.say.comboHint(hint)),
    ['A Dozen chip makes a Pair if both hit: +1 Mult.'],
  );
  engine.place(run, 901, 'red');
  assert.deepEqual(engine.comboGain(run, 902, 'red'), ['stack']);
  assert.equal(engine.say.comboTag('stack'), 'Stack +2 Mult');
  assert.deepEqual(
    engine.comboHints(run).map((hint) => engine.say.comboHint(hint)),
    [
      '1 more chip on Red makes a Stack if it hits: +2 Mult.',
      'A Dozen chip makes a Pair if both hit: +1 Mult.',
    ],
  );
  engine.place(run, 903, 1);
  assert.deepEqual(engine.comboHints(run), [], 'no room left');
});
test('one place: a made-up bet type added as one CFG entry can be placed, named, scored and bought', () => {
  CFG.types.sixer = { name: 'Sixer', covers: 4, odds: 8, rarity: 'common' };
  try {
    assert.equal(engine.spots('sixer').length, 9);
    assert.equal(engine.spotName('sixer', 2), '5 to 8');
    assert(engine.covers('sixer', 2, 7));
    assert(!engine.covers('sixer', 2, 9));
    const run = withHand(['sixer']);
    assert(engine.place(run, 900, 2));
    assert.equal(engine.scoreAt(run, idx(run, 7)).total, 80);
    assert.equal(engine.odds(run, 'sixer', 2).n, 4);
    assert.match(engine.say.typeLine('sixer'), /Covers 4 numbers. Pays 8:1\.$/);
    const offer = {
      cat: 'chip',
      type: 'sixer',
      ability: null,
      cost: 4,
      sold: false,
      tier: 'common',
    };
    assert.equal(engine.offerText(offer).name, 'Sixer chip');
  } finally {
    delete CFG.types.sixer;
  }
});
test('one place: a made-up modifier, ability, boss, character and combo each work as one entry plus its numbers', () => {
  engine.MODS.test = { mult: (count) => 5 * count, text: (id) => 'test ' + id };
  CFG.mods.test = { name: 'Test', color: '#fff', rarity: 'common', cost: 1 };
  engine.ABILITIES.test = { hit: () => ({ mult: 7 }), text: () => 'test' };
  CFG.abilities.test = { name: 'Test', rarity: 'uncommon' };
  engine.BOSSES.test = { pays: () => 3, text: () => 'test' };
  CFG.bosses.test = {};
  engine.CHARS.test = { mult: () => 100, text: () => 'test' };
  CFG.chars.test = { name: 'Test' };
  CFG.combos.test = { name: 'Test', mult: 50, needs: ['dozen', 'dozen'] };
  try {
    let run = withHand(['evens']);
    engine.place(run, 900, 'red');
    mod(run, 0, 'test', 2);
    assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 11);
    assert.equal(engine.modText('test', 2), 'test 2');
    engine.setRandom(engine.seeded(2));
    let seen = false;
    for (let guard = 0; guard < 200 && !seen; guard++) {
      const offer = { cat: 'mod' };
      engine.OFFERS.mod.roll(run, offer, CFG.odds.item);
      seen = offer.mod === 'test';
    }
    assert(seen, 'it rolls on the chamber shelf');
    run = withHand(['evens']);
    run.hand[0].ability = 'test';
    engine.place(run, 900, 'red');
    assert.equal(engine.scoreAt(run, idx(run, 16)).mult, 8);
    seen = false;
    for (let guard = 0; guard < 300 && !seen; guard++) {
      const offer = { cat: 'chip' };
      engine.OFFERS.chip.roll(run, offer, CFG.odds.item);
      seen = offer.ability === 'test';
    }
    assert(seen, 'it comes on a chip in a chip bundle');
    run = underBoss(withHand(['evens']), 'test');
    engine.place(run, 900, 'red');
    assert.equal(engine.scoreAt(run, idx(run, 16)).won, 30);
    let got = false;
    engine.setRandom(engine.seeded(3));
    for (let guard = 0; guard < 100 && !got; guard++) got = engine.newRun().bosses.includes('test');
    assert(got, 'it is drawn for a floor');
    run = withHand(['evens'], { char: 'test' });
    assert.equal(run.char, 'test');
    engine.place(run, 900, 'red');
    assert.equal(engine.scoreAt(run, idx(run, 16)).heroMult, 100);
    run = withHand(['dozen', 'dozen']);
    engine.place(run, 900, 2);
    engine.place(run, 901, 2);
    assert.deepEqual(engine.scoreAt(run, idx(run, 16)).combos, [{ id: 'test', mult: 50 }]);
    assert.equal(
      engine.say.comboRule('test'),
      '+50 Mult when a Dozen chip and a Dozen chip both hit.',
    );
  } finally {
    delete engine.MODS.test;
    delete CFG.mods.test;
    delete engine.ABILITIES.test;
    delete CFG.abilities.test;
    delete engine.BOSSES.test;
    delete CFG.bosses.test;
    delete engine.CHARS.test;
    delete CFG.chars.test;
    delete CFG.combos.test;
  }
});
test('one place: a made-up unlock locks its item out of a first run and opens it when its goal is met', () => {
  CFG.unlocks.test = { kind: 'type', id: 'dozen', stat: 'runs', at: 1 };
  try {
    const profile = engine.newProfile(),
      run = engine.newRun({ profile: profile });
    assert(!engine.has(run, 'type', 'dozen'));
    run.over = 'lost';
    assert(engine.bank(profile, run, 'x').includes('test'));
    assert(engine.has(engine.newRun({ profile: profile }), 'type', 'dozen'));
    assert.equal(engine.say.unlock('test').name, 'Dozen chip');
  } finally {
    delete CFG.unlocks.test;
  }
});
test('one place: a made-up Posseman added as one entry plus its numbers rolls on the main shelf, is hired, scores, shows its value, and sells', () => {
  engine.POSSE.test = {
    mult: (ball, actor) => actor.N.add + actor.me.v,
    land: (posseman) => {
      posseman.v++;
    },
    value: (posseman) => 'at ' + posseman.v,
    text: () => 'test ' + CFG.posse.test.add,
  };
  CFG.posse.test = { name: 'Test', rarity: 'legendary', add: 9 };
  const was = CFG.odds.posse;
  CFG.odds.posse = { legendary: 1 };
  try {
    engine.setRandom(engine.seeded(2));
    const run = engine.newRun();
    run.phase = 'result';
    run.score = 1e6;
    engine.next(run);
    run.cash = 50;
    const offerIndex = run.offers.findIndex((offer) => offer.posse === 'test');
    assert(offerIndex >= 0, 'a first run has no other legendary, so the shelf must offer it');
    assert.deepEqual(engine.offerText(run.offers[offerIndex]), {
      name: 'Test',
      kind: '',
      line: 'test 9',
    });
    assert.equal(run.offers[offerIndex].cost, CFG.rarity.legendary.cost);
    assert(engine.buy(run, offerIndex));
    assert.deepEqual(run.posse, [{ id: 'test', v: 0, cost: 12 }]);
    assert.equal(run.cash, 38);
    run.offers = [];
    engine.nextRound(run);
    engine.place(run, run.hand[0].id, engine.spots(run.hand[0].type)[0]);
    assert.equal(engine.scoreAt(run, 0).posseMult, 9);
    assert.deepEqual(engine.scoreAt(run, 0).posseBy, [
      { k: 0, id: 'test', copy: false, score: 0, mult: 9, times: 1, after: 0 },
    ]);
    engine.spin(run, 0);
    assert.equal(engine.posseValue(run, 0), 'at 1');
    run.phase = 'shop';
    assert.equal(engine.sellPrice(run.posse[0]), 6);
    assert(engine.sell(run, 0));
    assert.deepEqual(run.posse, []);
  } finally {
    delete engine.POSSE.test;
    delete CFG.posse.test;
    CFG.odds.posse = was;
  }
});

/* ---------- one route, text, saves ---------- */
test('one route: odds, stakes and a trial placement go through the same functions as the spin, and change nothing', () => {
  const run = withHand(['evens', 'dozen', 'line'], {
    posse: ['drifter', 'copycat', 'stranger', 'twinguns', 'banker'],
  });
  engine.place(run, 900, 'red');
  mod(run, 0, 'magnet');
  mod(run, 0, 'bounce');
  run.hand[1].ability = 'wild';
  const before = JSON.stringify(run);
  const trial = [
    { id: 900, where: 'red' },
    { id: 901, where: 2 },
  ];
  const scored = engine.scoreAt(run, idx(run, 16), trial);
  engine.expect(run, trial);
  engine.outcomes(run, trial);
  engine.outcomes(run, trial, 4, 1);
  engine.odds(run, 'dozen', 2);
  engine.stakes(run, run.hand[1]);
  engine.bestCombo(run, trial);
  engine.table(run, trial);
  engine.floorPlan(run);
  engine.usable(run, { cat: 'mod' });
  engine.canAct(run);
  engine.weights(run, trial);
  engine.chances(run, trial, 1);
  engine.actors(run);
  engine.posseValue(run, 1);
  engine.copyOf(run, 1);
  engine.combosAt(run, trial);
  engine.comboHints(run);
  engine.cutCost(run);
  engine.canCut(run);
  engine.targetFor(run, 4);
  assert.equal(JSON.stringify(run), before, 'previews changed the run');
  const run3 = withHand(['evens', 'dozen', 'line']);
  const scored2 = engine.scoreAt(run3, idx(run3, 16), trial);
  assert.equal(scored2.total, (10 + 20) * (1 + CFG.combos.pair.mult));
  engine.place(run3, 900, 'red');
  engine.place(run3, 901, 2);
  const result = engine.spin(run3, idx(run3, 16));
  assert.equal(result.balls[0].total, scored2.total, 'the spin scores what the preview said');
  assert.equal(result.total, scored2.total);
  // odds: one figure for the page and the bots
  assert.deepEqual(engine.odds(run3, 'evens', 'red'), { n: 18, pct: 47, top: {} });
  run3.wheel[idx(run3, 16)].mult = 2;
  assert.deepEqual(engine.odds(run3, 'evens', 'red').top, { mult: 2 });
  // expect is the average of scoreAt over the wheel, times the balls the spin fires
  const run2 = withHand(['evens']);
  const bets = [{ id: 900, where: 'red' }],
    avg = (anyRun) =>
      anyRun.wheel.reduce((total, pocket, i) => total + engine.scoreAt(anyRun, i, bets).total, 0) /
      38;
  assert(Math.abs(engine.expect(run2, bets) - avg(run2)) < 1e-9);
  const run4 = withHand(['evens'], { posse: ['twinguns'] });
  assert(Math.abs(engine.expect(run4, bets) - 2 * avg(run4)) < 1e-9);
});
test('the outcome box: every pocket counted once, rows match scoreAt, rows say what hits, nothing-scores rows come last', () => {
  const run = withHand(['evens', 'dozen', 'line']);
  engine.place(run, 900, 'red');
  engine.place(run, 901, 1);
  engine.place(run, 902, 1);
  const rows = engine.outcomes(run);
  assert.equal(
    rows.reduce((total, row) => total + row.n, 0),
    38,
  );
  assert.equal(
    rows.reduce((total, row) => total + row.pct, 0),
    100,
  );
  assert.equal(
    rows.reduce((total, row) => total + row.pockets.length, 0),
    38,
  );
  assert(rows[rows.length - 1].none);
  assert(rows.filter((row) => !row.none).length <= 4);
  assert.equal(rows[0].say, 'Red, Dozen 1 to 12 and Line 1 to 6 all hit: Pair');
  assert.equal(rows[rows.length - 1].say, 'Nothing hits');
  for (const row of rows)
    for (const i of row.pockets)
      assert.equal(
        engine.scoreAt(run, i).total === 0,
        !!row.none,
        "a row's pockets score as the row says",
      );
  // Red and a Dozen: Red alone wins 10 and loses 10, so it cancels out and is its own row
  const run2 = withHand(['evens', 'dozen']);
  engine.place(run2, 900, 'red');
  engine.place(run2, 901, 3);
  const rows2 = engine.outcomes(run2),
    cancelRow = rows2.find((row) => row.cancel);
  assert.equal(cancelRow.say, 'Red hits, but a miss cancels it out');
  assert(cancelRow.pockets.every((i) => run2.wheel[i].red && run2.wheel[i].num < 25));
  assert.deepEqual(
    rows2.map((row) => row.say),
    [
      'Red and Dozen 25 to 36 both hit: Pair',
      'Dozen 25 to 36 hits',
      'Red hits, but a miss cancels it out',
      'Nothing hits',
    ],
  );
  // red in 1 to 6 (1, 3, 5): 10 + 20 + 50 with a Pair
  assert.deepEqual(
    [rows[0].n, rows[0].chips, rows[0].mult],
    [3, [80, 80], [1 + CFG.combos.pair.mult, 1 + CFG.combos.pair.mult]],
  );
  for (let index = 1; index < rows.length - 1; index++)
    assert(rows[index].total[1] <= rows[index - 1].total[1], 'best first');
  const all = run.wheel.map((pocket, i) => engine.scoreAt(run, i).total);
  assert.equal(
    rows.filter((row) => row.none).reduce((total, row) => total + row.n, 0),
    all.filter((count) => count === 0).length,
  );
  assert.equal(rows[0].total[1], Math.max(...all));
  const two = engine.outcomes(run, run.placed, 2).filter((row) => !row.none);
  assert.equal(two.length, 2, 'past the limit the smallest scoring rows merge into a range');
  assert.equal(two[1].say, 'Smaller wins');
});
test('text comes from the numbers: change a number and the words change with it', () => {
  const follows = (obj, key, val, text, pattern) => {
    const was = obj[key];
    try {
      obj[key] = val;
      assert.match(text(), pattern);
    } finally {
      obj[key] = was;
    }
  };
  follows(CFG, 'bet', 25, () => engine.say.betRule(), /bets 25.*lose the 25/);
  follows(CFG.types.dozen, 'odds', 3, () => engine.say.typeLine('dozen'), /Pays 3:1\./);
  follows(CFG, 'place', 4, () => engine.say.betRule(), /place up to 4/);
  follows(CFG.chamber, 'slots', 8, () => engine.say.chamberRule(), /has 8 slots/);
  follows(CFG.chamber, 'maxMods', 4, () => engine.say.chamberRule(), /up to 4 modifiers/);
  follows(CFG.house, 'rounds', 5, () => engine.say.runRule(), /5 rounds, then a boss/);
  follows(CFG.shop, 'move', 3, () => engine.say.moveRule(), /\$3/);
  follows(CFG.shop, 'cut', 2, () => engine.say.cutRule(engine.newRun()), /costs \$2/);
  follows(CFG.shop, 'minPouch', 4, () => engine.say.cutRule(engine.newRun()), /below 4 chips/);
  follows(CFG, 'posseMax', 6, () => engine.say.posseRule(), /up to 6 Possemen/);
  follows(
    CFG,
    'posseMax',
    6,
    () => engine.say.posseTitle(engine.newRun({ posse: ['cook'] })),
    /1 of 6/,
  );
  follows(CFG.mods.mult, 'add', 5, () => engine.modText('mult'), /\+5 Mult/);
  follows(CFG.mods.chips, 'add', 15, () => engine.modText('chips'), /\+15 Score/);
  follows(CFG.mods.cash, 'add', 4, () => engine.modText('cash'), /\+\$4/);
  follows(
    CFG.mods.magnet,
    'pull',
    2,
    () => engine.modText('magnet'),
    /three times as likely.*With 2 Magnets on one slot, 5 times as likely/,
  );
  follows(CFG.abilities.charm, 'mult', 2, () => engine.abilityText('charm'), /\+2 Mult/);
  follows(CFG.abilities.golden, 'cash', 3, () => engine.abilityText('golden'), /\+\$3/);
  follows(CFG.chars.sheriff, 'mult', 5, () => engine.charText('sheriff'), /\+5 Mult/);
  follows(
    CFG.chars.desperado,
    'mult',
    2,
    () => engine.charText('desperado'),
    /^\+2 Mult for each chip.*that's \+14 Mult/,
  );
  follows(CFG.shop, 'minPouch', 6, () => engine.charText('desperado'), /At 6 chips.*\+6 Mult/);
  follows(CFG.chars.quickhand, 'extra', 2, () => engine.charText('quickhand'), /2 extra chips/);
  follows(CFG.kinds.mult, 'add', 5, () => engine.kindLine('mult'), /\+5 Mult/);
  follows(
    CFG.offers.bundle.common,
    'choices',
    4,
    () => engine.offerText({ cat: 'bundle', of: 'chip', tier: 'common' }).line,
    /^Holds 4 hidden chips/,
  );
  follows(
    CFG.cash,
    'perSpare',
    2,
    () => engine.say.clearedPay({ pay: 16, spare: 6 }),
    /\$4 for clearing, plus \$12 for the 6 spins left/,
  );
  assert.equal(engine.say.clearedPay({ pay: 6, spare: 0 }), 'You get $6.');
  assert.equal(
    engine.say.clearedPay({
      pay: 12,
      spare: 2,
      perSpare: 2,
      extra: [
        { id: 'cook', cash: 3 },
        { id: 'taxman', cash: 1 },
      ],
    }),
    'You get $12: $4 for clearing, plus $4 for the 2 spins left, $3 from Cook and $1 from Tax Man.',
  );
  assert.equal(engine.say.winLose({ win: 20, lose: 10 }), 'win 20 / lose 10');
  assert.match(
    engine.say.zeroRule(),
    /0 and a 00.*except a Straight chip \(a bet on one number\) on that zero\./,
  );
  assert.match(engine.say.scoreRule(), /bonus Score/);
  assert.equal(engine.kindSay('chips'), '+30 Score');
  assert.equal(
    engine.kindLine('chips'),
    'Score pocket: +30 Score when the ball lands there, if any of your chips hit',
  );
});
test("every Posseman's words come from its numbers: change any number in its entry and its text changes", () => {
  for (const id in engine.POSSE) {
    const numbers = CFG.posse[id],
      text = engine.posseText(id);
    assert(text.length > 10 && !/undefined|NaN/.test(text), id);
    for (const key in numbers) {
      if (key === 'name' || key === 'rarity') continue;
      const was = numbers[key];
      try {
        numbers[key] =
          typeof was === 'number'
            ? was + 7
            : key === 'types'
              ? ['line']
              : key === 'on'
                ? was === 'red'
                  ? 'black'
                  : 'red'
                : key === 'type'
                  ? was === 'line'
                    ? 'quad'
                    : 'line'
                  : key === 'combo'
                    ? was === 'pair'
                      ? 'nest'
                      : 'pair'
                    : key === 'kind'
                      ? 'mult'
                      : key === 'from'
                        ? 'rare'
                        : was;
        if (
          numbers[key] !== was &&
          !(id === 'stranger' && key === 'arcs') &&
          !(id === 'hermit' && key === 'chips')
        )
          assert.notEqual(engine.posseText(id), text, id + '.' + key + ' is typed, not built');
      } finally {
        numbers[key] = was;
      }
    }
  }
  const was = CFG.posse.stranger.arcs;
  try {
    CFG.posse.stranger.arcs = 2;
    assert.match(engine.posseText('stranger'), /lights up a half/);
  } finally {
    CFG.posse.stranger.arcs = was;
  }
  const kept = CFG.posse.hermit.chips;
  try {
    CFG.posse.hermit.chips = 2;
    assert.match(engine.posseText('hermit'), /only 2 chips down/);
  } finally {
    CFG.posse.hermit.chips = kept;
  }
  assert.equal(
    engine.posseText('prospector'),
    'When you clear a round, each spin left pays $2, not $1.',
  );
  assert.equal(
    engine.posseText('gunsmith'),
    'Straight, Duo, Street and Quad chips bet 20, not 10.',
  );
  assert.equal(engine.posseText('goldrush'), 'Mult x2 at $10, x3 at $20, x4 at $30, and so on.');
});
test('the text check can fail: a typed number does not follow a change in CFG', () => {
  const follows = (text, pattern) => {
    const was = CFG.mods.mult.add;
    try {
      CFG.mods.mult.add = 5;
      return pattern.test(text());
    } finally {
      CFG.mods.mult.add = was;
    }
  };
  assert(follows(() => engine.modText('mult'), /\+5 Mult/));
  assert(
    !follows(() => "+2 Mult on this slot's spins.", /\+5 Mult/),
    'a typed sentence must fail the check',
  );
});
test("the button on an offer's card says what it does, and why the offer can't be taken", () => {
  const run = engine.newRun({ profile: FULL() });
  run.phase = 'shop';
  run.cash = 3;
  const hire = {
    cat: 'posse',
    shelf: 'main',
    tier: 'common',
    sold: false,
    posse: 'redbandana',
    cost: 4,
  };
  assert.deepEqual(engine.buyLine(run, hire), {
    label: 'Hire · $4',
    word: 'Hire',
    why: 'You need $1 more.',
    ok: false,
  });
  run.cash = 4;
  assert.deepEqual(engine.buyLine(run, hire), {
    label: 'Hire · $4',
    word: 'Hire',
    why: '',
    ok: true,
  });
  run.posse = Object.keys(CFG.posse)
    .slice(0, CFG.posseMax)
    .map((id) => ({ id, v: 0, cost: 4 }));
  assert.equal(engine.buyLine(run, hire).why, engine.say.posseFull());
  run.cash = 0;
  assert.equal(
    engine.buyLine(run, hire).why,
    engine.say.posseFull(),
    'no room is said before no cash',
  );
  const mod = {
    cat: 'mod',
    shelf: 'chamber',
    tier: 'common',
    sold: false,
    mod: 'mult',
    cost: CFG.mods.mult.cost,
  };
  run.cash = 99;
  assert.deepEqual(engine.buyLine(run, mod), {
    label: 'Buy · $' + CFG.mods.mult.cost,
    word: 'Buy',
    why: '',
    ok: true,
  });
  const bun = {
    cat: 'bundle',
    shelf: 'bundles',
    tier: 'rare',
    of: 'mod',
    cost: 8,
    picks: 2,
    taken: [],
    items: [],
    sold: false,
  };
  assert.deepEqual(engine.buyLine(run, bun), {
    label: 'Open · $8',
    word: 'Open',
    why: '',
    ok: true,
  });
  run.chamber.forEach((slot, i) => {
    while (slot.mods.length < CFG.chamber.maxMods - (i ? 0 : 1)) slot.mods.push({ id: 'mult' });
  });
  assert.equal(engine.buyLine(run, mod).why, '');
  assert.equal(
    engine.buyLine(run, bun).why,
    'You pick 2 from this bundle, but your chamber only has room for 1 more.',
  );
  run.chamber[0].mods.push({ id: 'mult' });
  assert.equal(engine.buyLine(run, mod).why, 'Every slot in your chamber is full.');
  assert.equal(engine.buyLine(run, bun).why, 'Every slot in your chamber is full.');
  const chips = {
    cat: 'bundle',
    shelf: 'bundles',
    tier: 'common',
    of: 'chip',
    cost: 4,
    picks: 1,
    taken: [],
    items: [],
    sold: false,
  };
  assert.equal(engine.buyLine(run, chips).why, '', 'chips always have room');
  assert.equal(engine.buyLine(run, mod).ok, false);
  assert.equal(engine.buyLine(run, bun).ok, false);
  assert.equal(engine.buyLine(run, chips).ok, true);
  hire.sold = true;
  assert.equal(engine.buyLine(run, hire).why, '');
  assert.equal(engine.buyLine(run, hire).ok, false);
});
test('no say entry is written twice (a second one silently replaces the first)', () => {
  const lines = fs.readFileSync(import.meta.dirname + '/engine/words.js', 'utf8').split('\n'),
    start = lines.findIndex((line) => /^export const say = \{/.test(line)),
    end = lines.findIndex((line, index) => index > start && /^\};/.test(line));
  assert(start > 0 && end > start + 50, 'the say block was found');
  const seen = {};
  for (const line of lines.slice(start + 1, end)) {
    const match = /^  (\w+): /.exec(line);
    if (match) {
      assert(!seen[match[1]], 'say.' + match[1] + ' is written twice');
      seen[match[1]] = 1;
    }
  }
  assert(Object.keys(seen).length > 50 && seen.copyDone && seen.copied, 'the entries were read');
  assert.equal(engine.say.copied('copycat'), 'Copying ' + CFG.posse.copycat.name);
});
test('no em dashes or en dashes in anything the game says', () => {
  const run = engine.newRun({ profile: FULL(), posse: ['copycat', 'drifter', 'copycat'] }),
    all = [];
  const ARG = {
    cutRule: [run],
    posseTitle: [run],
    savedRun: [run],
    finalTurn: [{ n: 3, of: 7 }],
    bossName: ['final'],
    ruleAll: [7],
    comboRule: ['pair', run],
    unlock: ['street'],
    typeLine: ['dozen'],
    winLose: [{ win: 1, lose: 1 }],
    clearedPay: [{ pay: 7, spare: 1, extra: [{ id: 'cook', cash: 3 }] }],
    outcome: [{ hits: ['Red'], kinds: ['mult'], combos: ['pair'], sets: [] }],
    comboHint: [{ id: 'pair', type: 'dozen', where: null }, run],
    comboTag: ['cross'],
    comboShape: ['cross', run],
    left: [['powder', 'cook']],
    copying: ['drifter'],
    copied: ['drifter'],
    gave: [{ score: 5, mult: 2, times: 1.5, after: 10 }],
    afterMult: [[10, 30]],
    chamberFull: [1, 2],
  };
  for (const name in engine.say) {
    try {
      const text = engine.say[name](...(ARG[name] || [2]));
      all.push(typeof text === 'string' ? text : JSON.stringify(text));
    } catch (error) {
      throw new Error('say.' + name + ': ' + error.message);
    }
  }
  all.push(engine.say.chamberFull(0, 1));
  for (const offer of run.offers || [])
    all.push(engine.buyLine(run, offer).label, engine.buyLine(run, offer).why);
  all.push(
    engine.say.noNet(false),
    engine.say.copying(null),
    engine.say.outcome({ hits: [], kinds: [], combos: [], sets: [], zero: true }),
    engine.say.left(['powder']),
    engine.say.fate(1),
    engine.say.kept(1),
    engine.say.back(1),
  );
  for (const modId in engine.MODS) all.push(engine.modText(modId), engine.modText(modId, 2));
  for (const modId in engine.MODS)
    if (engine.MODS[modId].now) all.push(engine.MODS[modId].now(1), engine.MODS[modId].now(3));
  for (const ability in engine.ABILITIES) all.push(engine.abilityText(ability));
  for (const boss in engine.BOSSES) all.push(engine.bossText(boss));
  for (const char in engine.CHARS) all.push(engine.charText(char));
  for (const unlock in CFG.unlocks) all.push(JSON.stringify(engine.say.unlock(unlock)));
  for (const comboId in CFG.combos) all.push(engine.say.comboRule(comboId));
  for (const id in engine.POSSE) all.push(engine.posseText(id), CFG.posse[id].name);
  run.posse.forEach((posseman, index) => all.push(engine.posseValue(run, index)));
  for (const id in engine.POSSE)
    if (engine.POSSE[id].value) all.push(engine.POSSE[id].value({ id, v: 3, cost: 4 }, run));
  for (const text of all) assert(!/[\u2013\u2014]|undefined|NaN/.test(text), text);
  for (const file of [...ENGINE_FILES, 'page.html', 'page.css', ...SCREEN_FILES])
    assert(
      !/[\u2013\u2014]/.test(fs.readFileSync(import.meta.dirname + '/' + file, 'utf8')),
      file + ' has a dash',
    );
  assert.equal(
    engine.say.gave({ score: 5, mult: 2, times: 1.5, after: 10 }),
    '+5 Score · +2 Mult · x1.5 Mult · +10 after Mult',
  );
  assert.equal(engine.say.left(['powder']), 'Powder Monkey has left your posse.');
});
test('the line by the chamber: which slot fires on this spin, its Mult and what each kind of modifier on it does, from one place', () => {
  const run = engine.newRun({ profile: FULL() });
  engine.enter(run);
  const mods = (slotIndex, ids) => {
    run.chamber[slotIndex].mods = ids.map((id) => ({ id }));
  };
  assert.deepEqual(engine.slotNow(run, 2), {
    slot: 3,
    mult: CFG.chamber.baseMult,
    flat: false,
    bare: true,
    mods: [],
  });
  mods(0, ['mult', 'chips', 'chips']);
  let now = engine.slotNow(run, 0);
  assert.equal(now.slot, 1);
  assert.equal(now.mult, engine.slotMult(run, 0));
  assert.equal(now.mult, CFG.chamber.baseMult + CFG.mods.mult.add);
  assert.equal(now.bare, false);
  assert.equal(now.flat, false);
  assert.deepEqual(
    now.mods,
    [
      { id: 'mult', n: 1, text: null },
      { id: 'chips', n: 2, text: '+' + 2 * CFG.mods.chips.add + ' Score if any chip hits' },
    ],
    'a modifier that only adds Mult is told by the Mult; two alike are told as one',
  );
  now = engine.slotNow(run, 0, true);
  assert.equal(now.mult, CFG.chamber.baseMult);
  assert.equal(now.flat, true, "a boss rule is holding this slot's Mult down");
  assert.equal(engine.slotNow(run, 2, true).flat, false, 'nothing to hold down on an empty slot');
  mods(1, ['bounce', 'magnet', 'cash']);
  now = engine.slotNow(run, 1);
  assert.equal(now.mult, CFG.chamber.baseMult);
  assert.deepEqual(
    now.mods.map((mod) => mod.text),
    [
      'the ball rolls again if no chip hits',
      'the ball is twice as likely to land on your chips',
      '+$' + CFG.mods.cash.add + ' if any chip hits',
    ],
  );
  mods(1, ['bounce', 'bounce', 'magnet', 'magnet']);
  assert.deepEqual(
    engine.slotNow(run, 1).mods.map((mod) => mod.text),
    [
      'the ball rolls again if no chip hits, up to ' + 2 * CFG.mods.bounce.rolls + ' times',
      'the ball is three times as likely to land on your chips',
    ],
  );
  const was = CFG.mods.chips.add;
  try {
    CFG.mods.chips.add = 25;
    mods(3, ['chips']);
    assert.equal(engine.slotNow(run, 3).mods[0].text, '+25 Score if any chip hits');
  } finally {
    CFG.mods.chips.add = was;
  }
  for (const modId in engine.MODS)
    assert(
      engine.MODS[modId].now || engine.MODS[modId].mult,
      modId + ' says what it does on the spin its slot fires, or only adds Mult',
    );
  engine.MODS.test = { rolls: (count) => count, text: () => 'test' };
  CFG.mods.test = { name: 'Test', color: '#fff', rarity: 'common', cost: 1 };
  try {
    mods(4, ['test']);
    assert.deepEqual(
      engine.slotNow(run, 4).mods,
      [{ id: 'test', n: 1, text: 'Test' }],
      'a modifier with no short line is told by its name',
    );
  } finally {
    delete engine.MODS.test;
    delete CFG.mods.test;
  }
  assert.equal(engine.say.slotHead(3), 'This spin: slot 3');
  assert.equal(engine.say.slotMult(3), 'x3 Mult');
  assert.equal(engine.say.slotMultFlat(1), 'x1 Mult (boss rule)');
  assert.equal(engine.say.slotBare(), 'no modifiers');
  assert.equal(engine.say.ruleMore(), 'more');
  assert.equal(engine.say.slotTag(true), 'this spin');
  assert.equal(engine.say.slotTag(false), 'next');
  assert(
    engine.LINES.chamber(run).includes('The slot marked "' + engine.say.slotTag(true) + '" fires'),
    'the tutorial names the tag the cylinder wears at the table',
  );
});
/* ---------- the tutorial ---------- */
// The tutorial run, played the way the page plays it. The guiding only says which taps may happen (engine.walk.can), where a guided ball lands (engine.walk.land)
// and what the coming beats need (engine.walk.after); every tap is done through the same actions as in any run.
// ui: what is open on the screen (the chip picked up, the card on the counter, the offer whose slot is being picked, the chip whose Remove was tapped once, what of yours is open in the shop)
const guide = (profile = engine.newProfile(), run = engine.walk.start(profile)) => {
  const ui = { sel: null, card: null, buying: null, selling: null, own: null };
  const guided = {
    R: run,
    ui,
    beat: () => engine.walk.beat(run, ui),
    tap(tap) {
      if (!engine.walk.can(run, tap, ui)) return false;
      const action = tap.a;
      let out = true;
      if (action !== 'own' && action !== 'cut') ui.own = null; // what of yours is open closes on any tap but its own, as on the page
      if (action === 'own') ui.own = ui.own === tap.v ? null : tap.v;
      else if (action === 'chip') ui.sel = tap.id;
      else if (action === 'spot') {
        const chip = run.hand.find((candidate) => candidate.id === ui.sel);
        assert(
          engine.place(
            run,
            chip.id,
            engine.spots(chip.type).find((spot) => String(spot) === String(tap.w)),
          ),
        );
        ui.sel = null;
      } else if (action === 'spin') {
        out = engine.spin(run, engine.walk.land(run));
        assert(out);
      } else if (action === 'next') assert(engine.next(run));
      else if (action === 'round') assert(engine.nextRound(run));
      else if (action === 'offer') ui.card = tap.i;
      else if (action === 'buy') {
        const offer = run.offers[tap.i];
        ui.card = null;
        if (engine.OFFERS[offer.cat].opens) assert(engine.open(run, tap.i));
        else if (engine.asks(offer).length) ui.buying = tap.i;
        else assert(engine.buy(run, tap.i));
      } else if (action === 'pick') {
        assert(
          engine.buy(
            run,
            ui.buying != null ? ui.buying : engine.opened(run),
            tap.k === 's' ? { s: +tap.v } : { item: +tap.v },
          ),
        );
        ui.buying = null;
      } else if (action === 'cut') {
        if (ui.selling !== tap.id) ui.selling = tap.id;
        else {
          assert(engine.cut(run, tap.id));
          ui.selling = null;
        }
      }
      engine.walk.after(run, tap);
      return out;
    },
    // every tap a screen could offer right now
    taps() {
      const offers = run.offers || [],
        chip = run.hand.find((candidate) => candidate.id === ui.sel),
        opened = offers[engine.opened(run)];
      return [
        { a: 'ok' },
        { a: 'real' },
        { a: 'next' },
        { a: 'round' },
        { a: 'spin' },
        { a: 'shopback' },
        { a: 'own', v: 'chamber' },
        { a: 'own', v: 'pouch' },
        { a: 'own', v: 'wheel' },
      ].concat(
        run.hand.map((candidate) => ({ a: 'chip', id: candidate.id })),
        chip ? engine.spots(chip.type).map((where) => ({ a: 'spot', w: String(where) })) : [],
        offers.map((offer, i) => ({ a: 'offer', i })),
        offers.map((offer, i) => ({ a: 'buy', i })),
        run.chamber.map((slot, i) => ({ a: 'pick', k: 's', v: String(i) })),
        opened
          ? opened.items
              .map((item, index) => index)
              .filter((index) => !opened.taken.includes(index))
              .map((index) => ({ a: 'pick', k: 'item', v: String(index) }))
          : [],
        run.pouch.map((candidate) => ({ a: 'cut', id: candidate.id })),
      );
    },
    // play on to the end of the guiding, taking at each step one of the taps the beat allows (pick chooses among them)
    finish(pick = (options) => options[0], each = () => {}) {
      for (let guard = 0; guard < 400 && engine.walk.on(run); guard++) {
        each(guided);
        const ok = guided.taps().filter((candidate) => engine.walk.can(run, candidate, ui));
        assert(ok.length, 'stuck at beat ' + run.tutorial.at);
        assert(guided.tap(pick(ok)), 'beat ' + run.tutorial.at);
      }
      assert(!engine.walk.on(run));
      return guided;
    },
  };
  return guided;
};
const plainOf = (run, type) =>
  run.pouch.filter((chip) => chip.type === type && !chip.ability).length;
test('the tutorial is the guided first floor of a real run: each beat shows its case, and only its tap does anything', () => {
  for (const seed of [1, 2, 3]) {
    engine.setRandom(engine.seeded(seed));
    const profile = engine.newProfile(),
      guided = guide(profile),
      run = guided.R,
      ui = guided.ui,
      steps = [],
      lessons = [];
    const beat = () => {
      const beatNow = guided.beat();
      if (steps[steps.length - 1] !== beatNow.step) steps.push(beatNow.step);
      if (beatNow.lesson && !lessons.includes(beatNow.lesson)) lessons.push(beatNow.lesson);
      return beatNow;
    };
    const refused = (...taps) => {
      for (const each of taps) {
        const was = JSON.stringify([run, ui]);
        assert.equal(
          guided.tap(each),
          false,
          'should refuse ' + JSON.stringify(each) + ' at beat ' + run.tutorial.at,
        );
        assert.equal(JSON.stringify([run, ui]), was);
      }
    };
    const tap = (tapped) => {
      const done = guided.tap(tapped);
      assert(done, 'should take ' + JSON.stringify(tapped) + ' at beat ' + run.tutorial.at);
      return done;
    };
    const chipOf = (type) =>
      run.hand.find(
        (chip) => chip.type === type && !run.placed.some((placement) => placement.id === chip.id),
      );
    const bet = (type, where) => {
      tap({ a: 'chip', id: chipOf(type).id });
      tap({ a: 'spot', w: String(where) });
    };
    const on = (shelf) =>
      run.offers.map((offer, i) => i).filter((i) => run.offers[i].shelf === shelf);
    const base = CFG.chamber.baseMult,
      evensWin = CFG.bet * CFG.types.evens.odds,
      dozenWin = CFG.bet * CFG.types.dozen.odds,
      hero = CFG.chars.sheriff.mult,
      band = CFG.posse.redbandana.mult;
    // a real run: the Sheriff on Normal, sat down at round 1, with one Even Money chip more than the usual pouch
    assert.equal(run.char, 'sheriff');
    assert.equal(run.challenge, 0);
    assert.equal(run.v, engine.SAVE_V);
    assert.equal(run.phase, 'place');
    assert.equal(run.round, 1);
    assert.equal(run.cash, CFG.cash.start);
    assert.deepEqual(run.tutorial, { at: 0, done: false, extra: engine.WALK_RUN.extra });
    assert(engine.walk.on(run));
    assert.deepEqual(engine.WALK_RUN.extra, ['evens']);
    assert.deepEqual(
      run.pouch.map((chip) => chip.type).sort(),
      CFG.pouch.concat(engine.WALK_RUN.extra).sort(),
    );
    assert.equal(new Set(run.pouch.map((chip) => chip.id)).size, run.pouch.length);
    assert(run.pouch.every((chip) => !chip.ability));
    assert.deepEqual(
      run.hand.map((chip) => chip.type),
      ['evens', 'dozen', 'evens', 'dozen', 'evens'],
    );
    conserved(
      run,
      run.pouch.map((chip) => chip.id),
    );
    // beat 1: nothing to do but read; the Score bar and the spins are lit
    let beatNow = beat();
    assert.equal(beatNow.step, 1);
    assert.equal(beatNow.lesson, 'bar');
    assert(beatNow.lit.includes('bar') && beatNow.lit.includes('spins'));
    assert(
      beatNow.plain.includes(String(engine.target(run))) &&
        beatNow.plain.includes(CFG.spins + ' spins'),
    );
    assert.equal(beatNow.button, 'Next');
    assert.equal(beatNow.silas, engine.SILAS.bar);
    refused({ a: 'chip', id: run.hand[0].id }, { a: 'spin' }, { a: 'next' }, { a: 'real' });
    tap({ a: 'ok' });
    // beat 2: only an Even Money chip, then only Red. The spot's % and the chip's win and lose each get their line as they come up
    beatNow = beat();
    assert.equal(beatNow.step, 2);
    assert.equal(beatNow.lesson, 'chip');
    assert.equal(beatNow.cue, 'Tap an Even Money chip, then Red.');
    assert.equal(beatNow.plain, engine.LINES.chip(run));
    assert(beatNow.plain.includes('bets ' + CFG.bet + ' Score, never cash'));
    refused({ a: 'chip', id: chipOf('dozen').id }, { a: 'spin' }, { a: 'ok' });
    const secondChip = chipOf('evens');
    tap({ a: 'chip', id: secondChip.id });
    beatNow = beat();
    assert.equal(beatNow.cue, 'Now tap Red.');
    assert.equal(beatNow.plain, '', 'the spot says its own chance');
    assert.equal(beatNow.silas, engine.SILAS.chip);
    refused({ a: 'spot', w: 'black' });
    tap({ a: 'spot', w: 'red' });
    beatNow = beat();
    assert.equal(beatNow.cue, 'Now tap Spin.');
    assert.equal(beatNow.plain, engine.LINES.stakes(run));
    assert(beatNow.lit.includes('down'));
    assert.equal(
      engine.say.winLose(engine.stakes(run, secondChip)),
      'win ' + evensWin + ' / lose ' + CFG.bet,
    );
    refused({ a: 'chip', id: chipOf('evens').id }, { a: 'chip', id: secondChip.id });
    // beats 3 and 4: it lands on red. The win went into the bar, the cash did not move, and the Sheriff's Mult multiplied it
    let res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.step, 3);
    assert.equal(beatNow.lesson, 'hit');
    assert(beatNow.lit.includes('cash') && beatNow.lit.includes('bar'));
    assert.equal(beatNow.button, 'Next');
    assert.equal(res.balls.length, 1);
    assert(res.balls[0].pocket.red);
    assert.equal(res.balls[0].chips, evensWin);
    assert.equal(res.balls[0].mult, base + hero);
    assert.equal(res.total, evensWin * (base + hero));
    assert.equal(run.score, res.total);
    assert.equal(run.cash, CFG.cash.start, 'cash unchanged');
    refused({ a: 'spin' }, { a: 'next' });
    tap({ a: 'ok' });
    beatNow = beat();
    assert.equal(beatNow.step, 4);
    assert.equal(beatNow.lesson, 'mult');
    assert(
      beatNow.plain.endsWith(
        CFG.chars.sheriff.name + ': the first spin of every round gets +' + hero + ' Mult.',
      ),
    );
    assert(!/boss/.test(beatNow.plain), 'the boss half of his text is for the boss round');
    assert.equal(beatNow.cue, 'Tap Next spin.');
    refused({ a: 'ok' });
    tap({ a: 'next' });
    assert.deepEqual(
      run.hand.map((chip) => chip.type),
      ['evens', 'dozen', 'evens', 'dozen', 'evens'],
      'a guided spin has a set hand',
    );
    // beat 5: any chip, anywhere, and it misses: the spin scores 0 and takes nothing out of the bar
    beatNow = beat();
    assert.equal(beatNow.step, 5);
    assert.equal(beatNow.lesson, null);
    assert.equal(beatNow.cue, 'Tap any chip, then pick where it goes.');
    let scoreWas = run.score;
    const any = run.hand[seed % run.hand.length],
      spots = engine.spots(any.type);
    tap({ a: 'chip', id: any.id });
    assert.equal(beat().cue, 'Now pick where it goes.');
    tap({ a: 'spot', w: String(spots[seed % spots.length]) });
    refused({ a: 'chip', id: run.hand.find((chip) => chip.id !== any.id).id });
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'miss');
    assert.equal(res.total, 0);
    assert.equal(res.balls[0].hits.length, 0);
    assert(!engine.isZero(res.balls[0].pocket.num));
    assert.equal(run.score, scoreWas);
    assert.equal(run.cash, CFG.cash.start);
    tap({ a: 'next' });
    // beat 6: two chips, one hits and one misses: the miss comes off the win
    beatNow = beat();
    assert.equal(beatNow.step, 6);
    assert.equal(
      beatNow.cue,
      'Tap a Dozen chip, then 1 to 12. Then tap an Even Money chip, then Red.',
    );
    assert.equal(beatNow.lesson, 'hand');
    assert.equal(beatNow.plain, engine.say.drawRule());
    assert(
      engine.say.betRule().startsWith(beatNow.plain),
      'the start screen says it with the same words',
    );
    bet('dozen', 1);
    refused({ a: 'chip', id: chipOf('dozen').id }, { a: 'spin' });
    assert.equal(beat().cue, 'Tap an Even Money chip, then Red.');
    bet('evens', 'red');
    scoreWas = run.score;
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'cancel');
    assert(beatNow.plain.includes('loses ' + CFG.bet));
    assert.deepEqual(
      res.balls[0].hits.map((hit) => hit.type),
      ['dozen'],
    );
    assert.deepEqual(
      res.balls[0].misses.map((miss) => miss.type),
      ['evens'],
    );
    assert(!res.balls[0].pocket.red && res.balls[0].pocket.num <= 12);
    assert.equal(res.balls[0].combos.length, 0);
    assert.equal(res.balls[0].chips, dozenWin - CFG.bet);
    assert.equal(res.total, (dozenWin - CFG.bet) * base);
    assert.equal(run.score, scoreWas + res.total);
    assert(run.score < engine.target(run), 'the round is still open for the combo');
    tap({ a: 'next' });
    // beat 7: the same two chips both hit: a Pair. With both down, the box that says what the spin can score gets its line
    beatNow = beat();
    assert.equal(beatNow.step, 7);
    assert.equal(
      beatNow.cue,
      'Tap an Even Money chip, then Red. Then tap a Dozen chip, then 1 to 12.',
    );
    assert.equal(beatNow.lesson, null);
    bet('evens', 'red');
    refused({ a: 'spin' });
    bet('dozen', 1);
    beatNow = beat();
    assert.equal(beatNow.lesson, 'box');
    assert.equal(beatNow.plain, engine.LINES.box(run));
    assert(beatNow.lit.includes('box'));
    assert.equal(beatNow.cue, 'Now tap Spin.');
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'combo');
    assert(beatNow.plain.includes(CFG.combos.pair.name + ': ' + engine.say.comboRule('pair')));
    assert.deepEqual(
      res.balls[0].combos.map((combo) => combo.id),
      ['pair'],
    );
    assert.equal(res.balls[0].hits.length, 2);
    assert.equal(res.balls[0].mult, base + CFG.combos.pair.mult);
    assert.equal(res.total, (evensWin + dozenWin) * (base + CFG.combos.pair.mult));
    assert(res.balls[0].pocket.red && res.balls[0].pocket.num <= 12);
    assert(run.score >= engine.target(run), 'round 1 is cleared by its guided spins');
    assert(run.spinsLeft > 0, 'with spins left');
    assert.equal(beatNow.cue, 'Tap Go to the shop.');
    // beat 8: the shop. The pay line counts the spins left, and cash is only for the shop. The guided shelves are set, full, and priced within the cash
    tap({ a: 'next' });
    beatNow = beat();
    assert.equal(beatNow.step, 8);
    assert.equal(beatNow.lesson, 'pay');
    assert.equal(run.phase, 'shop');
    assert(beatNow.lit.includes('pay') && beatNow.lit.includes('cash'));
    assert(beatNow.plain.endsWith('Cash is only for the shop.'));
    assert.equal(run.cleared.pay, CFG.cash.perRound + CFG.cash.perSpare * run.cleared.spare);
    assert(run.cleared.spare > 0);
    assert.equal(run.cash, CFG.cash.start + run.cleared.pay);
    for (const shelfName of Object.keys(CFG.shelves))
      assert.equal(
        on(shelfName).length,
        CFG.shelves[shelfName],
        'the ' + shelfName + ' shelf is full',
      );
    const him = run.offers.findIndex((offer) => offer.posse === 'redbandana'),
      part = run.offers.findIndex((offer) => offer.mod === 'cash');
    assert.equal(him, on('main')[0]);
    assert.equal(part, on('chamber')[0]);
    assert.equal(run.offers.filter((offer) => offer.posse === 'redbandana').length, 1);
    assert.equal(engine.offerText(run.offers[him]).name, 'Red Bandana');
    assert.equal(
      run.offers[him].cost,
      CFG.rarity[CFG.posse.redbandana.rarity].cost,
      'the usual price, since the cash covers it',
    );
    assert.equal(run.offers[part].cost, CFG.mods.cash.cost);
    assert(run.offers[him].cost + run.offers[part].cost <= run.cash);
    refused({ a: 'offer', i: him }, { a: 'round' });
    tap({ a: 'ok' });
    // beat 9: hire Red Bandana, and nothing else: his tile, then the card's button
    beatNow = beat();
    assert.equal(beatNow.step, 9);
    assert.equal(beatNow.lesson, 'hire');
    assert(
      beatNow.plain.startsWith('You hire Possemen from the main shelf.') &&
        beatNow.plain.endsWith('You can have up to ' + CFG.posseMax + '.'),
    );
    assert.equal(beatNow.cue, 'Tap Red Bandana on the main shelf.');
    refused(
      { a: 'offer', i: on('main')[1] },
      { a: 'offer', i: part },
      { a: 'round' },
      { a: 'buy', i: him },
    );
    let cashWas = run.cash;
    tap({ a: 'offer', i: him });
    assert.equal(run.cash, cashWas, 'opening his card buys nothing');
    assert.equal(run.posse.length, 0);
    beatNow = beat();
    assert.equal(beatNow.step, 9);
    assert.equal(beatNow.cue, 'Now tap Hire.');
    assert(beatNow.lit.includes('card'));
    assert.equal(engine.buyLine(run, run.offers[him]).label, 'Hire · $' + run.offers[him].cost);
    assert.equal(engine.buyLine(run, run.offers[him]).why, '');
    refused({ a: 'offer', i: him }, { a: 'buy', i: part }, { a: 'round' });
    tap({ a: 'buy', i: him });
    assert.deepEqual(
      run.posse.map((posseman) => posseman.id),
      ['redbandana'],
    );
    assert.equal(run.cash, cashWas - run.offers[him].cost);
    // beat 10: the chamber shelf: the modifier's tile, Buy, then the slot that fires next
    beatNow = beat();
    assert.equal(beatNow.step, 10);
    assert.equal(beatNow.lesson, 'modshelf');
    assert.equal(beatNow.cue, 'Tap the Cash modifier on the chamber shelf.');
    assert(
      beatNow.plain.startsWith(
        'The chamber has ' + CFG.chamber.slots + ' slots. One fires each spin, in order.',
      ),
    );
    refused({ a: 'offer', i: on('chamber')[1] }, { a: 'buy', i: part }, { a: 'round' });
    tap({ a: 'offer', i: part });
    assert.equal(beat().cue, 'Now tap Buy.');
    cashWas = run.cash;
    tap({ a: 'buy', i: part });
    assert.equal(run.cash, cashWas, 'nothing is paid before the slot is picked');
    beatNow = beat();
    assert.equal(beatNow.cue, 'Now tap slot ' + (run.slot + 1) + ', the one that fires next.');
    refused(
      { a: 'pick', k: 's', v: String((run.slot + 1) % CFG.chamber.slots) },
      { a: 'cancel' },
      { a: 'round' },
    );
    tap({ a: 'pick', k: 's', v: String(run.slot) });
    assert.deepEqual(run.chamber[run.slot].mods, [{ id: 'cash' }]);
    assert.equal(run.cash, cashWas - CFG.mods.cash.cost);
    assert.equal(run.chamber.filter((slot) => slot.mods.length).length, 1);
    beatNow = beat();
    assert.equal(beatNow.cue, 'Tap Start round 2.');
    refused({ a: 'offer', i: on('main')[1] }, { a: 'offer', i: on('bundles')[0] });
    cashWas = run.cash;
    tap({ a: 'round' });
    assert.equal(run.round, 2);
    assert.equal(run.phase, 'place');
    // beat 11: the chamber, with the cylinder shown. Beat 12: a chip on Red hits, the slot's modifier pays, and Red Bandana lights up
    beatNow = beat();
    assert.equal(beatNow.step, 11);
    assert.equal(beatNow.lesson, 'chamber');
    assert(beatNow.lit.includes('gun') && beatNow.lit.includes('cham'));
    assert(
      beatNow.plain.startsWith('The slot marked "' + engine.say.slotTag(true) + '" fires now'),
    );
    assert.equal(beatNow.silas, 'Every slot gets its turn.');
    refused({ a: 'chip', id: run.hand[0].id });
    tap({ a: 'ok' });
    beatNow = beat();
    assert.equal(beatNow.step, 12);
    assert.equal(beatNow.cue, 'Tap an Even Money chip, then Red.');
    assert(
      beatNow.show.includes('gun'),
      'the cylinder stays in view for the spin after the chamber beat',
    );
    const fired = run.slot;
    bet('evens', 'red');
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'posse');
    assert(beatNow.lit.includes('posse'));
    assert.equal(beatNow.plain, 'When a Posseman adds to a spin, it lights up and shows how much.');
    assert.deepEqual(
      res.balls[0].posseBy.map((entry) => [entry.id, entry.mult]),
      [['redbandana', band]],
    );
    assert.equal(res.balls[0].mult, base + hero + band);
    assert.equal(res.total, evensWin * (base + hero + band));
    assert.equal(res.slot, fired);
    assert.deepEqual(
      res.balls[0].slotBy.map((entry) => [entry.mod, entry.cash]),
      [['cash', CFG.mods.cash.add]],
    );
    assert.equal(run.cash, cashWas + CFG.mods.cash.add);
    assert(run.score < engine.target(run));
    tap({ a: 'next' });
    // beat 13: a zero: every chip loses there
    beatNow = beat();
    assert.equal(beatNow.step, 13);
    assert.equal(beatNow.cue, 'Tap any chip, then pick where it goes.');
    scoreWas = run.score;
    const nextChip = run.hand[(seed + 1) % run.hand.length];
    tap({ a: 'chip', id: nextChip.id });
    tap({
      a: 'spot',
      w: String(engine.spots(nextChip.type)[seed % engine.spots(nextChip.type).length]),
    });
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'zero');
    assert.equal(beatNow.plain, engine.say.zeroRule());
    assert(engine.isZero(res.balls[0].pocket.num));
    assert.equal(res.total, 0);
    assert.equal(run.score, scoreWas);
    tap({ a: 'next' });
    // beat 14: three Even Money chips on Red: a Stack, and the round is cleared
    beatNow = beat();
    assert.equal(beatNow.step, 14);
    assert.equal(beatNow.lesson, 'stack');
    assert(beatNow.plain.includes(CFG.combos.stack.name + ': +' + CFG.combos.stack.mult + ' Mult'));
    assert.equal(
      beatNow.cue,
      'Tap an Even Money chip, then Red. ' + CFG.combos.stack.same + ' chips to place.',
    );
    assert(run.hand.filter((chip) => chip.type === 'evens').length >= CFG.combos.stack.same);
    bet('evens', 'red');
    assert.equal(
      beat().cue,
      'Tap an Even Money chip, then Red. ' + (CFG.combos.stack.same - 1) + ' chips to place.',
    );
    refused({ a: 'spin' }, { a: 'chip', id: chipOf('dozen').id });
    for (let count = 1; count < CFG.combos.stack.same; count++) bet('evens', 'red');
    assert.equal(beat().cue, 'Now tap Spin.');
    res = tap({ a: 'spin' });
    beatNow = beat();
    assert.equal(beatNow.step, 14);
    assert.equal(beatNow.lesson, null);
    assert.equal(beatNow.cue, 'Tap Go to the shop.');
    assert.deepEqual(
      res.balls[0].combos.map((combo) => combo.id),
      ['stack'],
    );
    assert.equal(res.balls[0].hits.length, CFG.combos.stack.same);
    assert.equal(res.balls[0].mult, base + CFG.combos.stack.mult + band * CFG.combos.stack.same);
    assert(run.score >= engine.target(run), 'round 2 is cleared by its guided spins');
    assert(run.spinsLeft > 0);
    // the second shop: two chip bundles on the bundles shelf, priced so the cash also covers removing a chip
    tap({ a: 'next' });
    assert.equal(run.phase, 'shop');
    const [bundle1, bundle2] = on('bundles'),
      bundleNumbers = CFG.offers.bundle.common;
    for (const i of [bundle1, bundle2]) {
      const offer = run.offers[i];
      assert.equal(offer.cat, 'bundle');
      assert.equal(offer.of, 'chip');
      assert.equal(offer.items.length, bundleNumbers.choices);
      assert.equal(offer.picks, bundleNumbers.pick);
      assert.equal(offer.cost, bundleNumbers.cost);
      assert.equal(engine.offerText(offer).name, 'Chip bundle');
      assert(offer.items.every((item) => engine.has(run, 'type', item.type)));
      assert.equal(
        new Set(offer.items.map((item) => engine.offerText(item).name)).size,
        offer.items.length,
        'no two the same',
      );
    }
    assert(run.offers[bundle1].items.every((item) => !item.ability));
    assert(
      run.offers[bundle1].items.some((item) => !CFG.pouch.includes(item.type)),
      'the first holds a kind of chip you do not have',
    );
    assert(run.offers[bundle1].items.every((item) => !engine.WALK_RUN.extra.includes(item.type)));
    assert(
      run.offers[bundle2].items.every(
        (item) => item.ability && engine.has(run, 'ability', item.ability),
      ),
      'the second holds ability chips',
    );
    assert(run.offers[bundle1].cost + run.offers[bundle2].cost + engine.cutCost(run) <= run.cash);
    // beat 15: open the first bundle: its tile, then Open
    beatNow = beat();
    assert.equal(beatNow.step, 15);
    assert.equal(beatNow.lesson, 'bundle');
    assert.equal(beatNow.cue, 'Tap the first Chip bundle on the bundles shelf.');
    refused({ a: 'offer', i: bundle2 }, { a: 'round' }, { a: 'buy', i: bundle1 });
    tap({ a: 'offer', i: bundle1 });
    assert.equal(beat().cue, 'Now tap Open.');
    cashWas = run.cash;
    tap({ a: 'buy', i: bundle1 });
    assert(run.offers[bundle1].open);
    assert.equal(run.cash, cashWas - bundleNumbers.cost);
    assert.equal(engine.opened(run), bundle1);
    // beat 16: the card of every chip type, then pick any one chip
    beatNow = beat();
    assert.equal(beatNow.step, 16);
    assert.equal(beatNow.lesson, 'types');
    assert.equal(beatNow.card, 'types');
    assert.equal(beatNow.button, 'Next');
    assert(beatNow.plain.includes(String(Object.keys(CFG.types).length)));
    refused({ a: 'pick', k: 'item', v: '0' }, { a: 'round' });
    tap({ a: 'ok' });
    beatNow = beat();
    assert.equal(beatNow.step, 16);
    assert.equal(beatNow.card, null);
    assert.equal(beatNow.cue, 'Tap Pick on the chip you want.');
    let size = run.pouch.length;
    const choice1 = seed % bundleNumbers.choices,
      got1 = run.offers[bundle1].items[choice1];
    refused({ a: 'round' }, { a: 'offer', i: bundle2 });
    tap({ a: 'pick', k: 'item', v: String(choice1) });
    assert.equal(run.pouch.length, size + 1);
    assert.deepEqual([run.pouch[size].type, run.pouch[size].ability], [got1.type, null]);
    assert(run.offers[bundle1].sold);
    assert.equal(engine.opened(run), -1);
    // beat 17: the other bundle, the card of every chip ability, then pick any one ability chip
    beatNow = beat();
    assert.equal(beatNow.step, 17);
    assert.equal(beatNow.cue, 'Now tap the other Chip bundle.');
    refused({ a: 'offer', i: bundle1 }, { a: 'round' });
    tap({ a: 'offer', i: bundle2 });
    tap({ a: 'buy', i: bundle2 });
    beatNow = beat();
    assert.equal(beatNow.lesson, 'abilities');
    assert.equal(beatNow.card, 'abilities');
    tap({ a: 'ok' });
    beatNow = beat();
    assert.equal(beatNow.cue, 'Tap Pick on the chip you want.');
    size = run.pouch.length;
    const choice2 = (seed + 1) % bundleNumbers.choices,
      got2 = run.offers[bundle2].items[choice2];
    tap({ a: 'pick', k: 'item', v: String(choice2) });
    assert.equal(run.pouch.length, size + 1);
    assert.deepEqual([run.pouch[size].type, run.pouch[size].ability], [got2.type, got2.ability]);
    assert(got2.ability);
    // beat 18: the player opens the pouch, then removes the extra Even Money chip there, at the usual price. Only the plain Even Money row works
    beatNow = beat();
    assert.equal(beatNow.step, 18);
    assert.equal(beatNow.lesson, 'cut');
    assert.equal(beatNow.plain, '');
    assert.equal(beatNow.cue, 'Tap Your pouch.');
    assert.equal(beatNow.silas, engine.SILAS.cut);
    const extra = run.pouch.find((chip) => chip.type === 'evens' && !chip.ability),
      other = run.pouch.find((chip) => chip.type === 'dozen'),
      abil = run.pouch.find((chip) => chip.ability);
    assert.equal(plainOf(run, 'evens'), CFG.pouch.filter((type) => type === 'evens').length + 1);
    assert(engine.canCut(run));
    assert.equal(engine.cutCost(run), CFG.shop.cut);
    assert.deepEqual(run.tutorial.extra, ['evens']);
    refused(
      { a: 'cut', id: extra.id },
      { a: 'own', v: 'wheel' },
      { a: 'own', v: 'chamber' },
      { a: 'round' },
      { a: 'ok' },
    );
    tap({ a: 'own', v: 'pouch' });
    assert.equal(ui.own, 'pouch');
    beatNow = beat();
    assert.equal(beatNow.step, 18);
    assert.equal(
      beatNow.plain,
      'Your pouch holds all your chips, and you draw ' +
        engine.handSize(run) +
        ' each spin. ' +
        engine.say.cutRule(run),
    );
    assert.equal(
      beatNow.cue,
      'Tap Remove 1 next to Even Money x' + plainOf(run, 'evens') + '.',
      'the row as the pouch names it: the plain chips, counted',
    );
    refused(
      { a: 'cut', id: other.id },
      { a: 'cut', id: abil.id },
      { a: 'own', v: 'pouch' },
      { a: 'shopback' },
      { a: 'round' },
      { a: 'ok' },
    );
    size = run.pouch.length;
    cashWas = run.cash;
    tap({ a: 'cut', id: extra.id });
    assert.equal(run.pouch.length, size, 'the first tap only asks');
    assert.equal(beat().cue, 'Now tap Sure? to remove it.');
    assert.equal(ui.own, 'pouch');
    tap({ a: 'cut', id: extra.id });
    assert.equal(run.pouch.length, size - 1);
    assert.equal(run.cash, cashWas - CFG.shop.cut, 'removing costs what it always costs');
    assert(run.cash >= 0);
    assert.deepEqual(run.tutorial.extra, []);
    assert.equal(plainOf(run, 'evens'), CFG.pouch.filter((type) => type === 'evens').length);
    assert.equal(run.pouch.length, CFG.pouch.length + 2, 'the usual pouch plus the two picks');
    beatNow = beat();
    assert.equal(beatNow.step, 18);
    assert.equal(beatNow.cue, 'Tap Start round 3.');
    refused({ a: 'cut', id: run.pouch[0].id });
    tap({ a: 'round' });
    // beat 19: the boss round. Bosses in general, then Silas's last line, and the run is the player's
    assert.equal(run.round, 3);
    assert(engine.isBossRound(run.round));
    assert.equal(run.phase, 'place');
    assert.equal(run.hand.length, CFG.hand);
    assert.equal(run.spinsLeft, CFG.spins);
    assert.equal(run.score, 0);
    beatNow = beat();
    assert.equal(beatNow.step, 19);
    assert.equal(beatNow.lesson, 'boss');
    assert(beatNow.lit.includes('boss'));
    assert(
      beatNow.plain.startsWith(
        'A floor is ' + CFG.targets[0].length + ' rounds, and the last is a boss round.',
      ),
    );
    assert.equal(beatNow.plain.split('. ').length, 3);
    refused({ a: 'chip', id: run.hand[0].id }, { a: 'boss' });
    tap({ a: 'ok' });
    beatNow = beat();
    assert.equal(beatNow.step, 19);
    assert.equal(beatNow.lesson, 'end');
    assert.equal(beatNow.plain, '');
    assert.equal(beatNow.button, 'Got it');
    assert(beatNow.real);
    refused({ a: 'ok' }, { a: 'spin' }, { a: 'chip', id: run.hand[0].id });
    tap({ a: 'real' });
    assert(!engine.walk.on(run));
    assert.equal(run.tutorial.done, true, 'the run stays marked as a tutorial run');
    refused({ a: 'real' }, { a: 'ok' });
    assert.deepEqual(
      steps,
      Array.from({ length: 19 }, (x, index) => index + 1),
    );
    assert.deepEqual(lessons, [
      'bar',
      'chip',
      'stakes',
      'hit',
      'mult',
      'miss',
      'hand',
      'cancel',
      'box',
      'combo',
      'pay',
      'hire',
      'modshelf',
      'chamber',
      'posse',
      'zero',
      'stack',
      'bundle',
      'types',
      'abilities',
      'cut',
      'boss',
      'end',
    ]);
    // the same run carries on: its Score, cash, chips, posse and chamber are what the guided floor left, and it plays like any run from here
    assert.deepEqual(
      run.posse.map((posseman) => posseman.id),
      ['redbandana'],
    );
    assert.equal(run.chamber.filter((slot) => slot.mods.length).length, 1);
    assert.deepEqual(
      run.log.map((line) => line.round),
      [1, 1, 1, 1, 2, 2, 2],
    );
    conserved(
      run,
      run.pouch.map((chip) => chip.id),
    );
    const handWas = JSON.stringify(run.hand);
    engine.walk.after(run, { a: 'spin' });
    assert.equal(JSON.stringify(run.hand), handWas, 'nothing is set once the guiding is over');
    const firstChip = run.hand[0];
    assert(engine.place(run, firstChip.id, engine.spots(firstChip.type)[0]));
    assert(engine.spin(run));
    assert(engine.next(run));
    // and it banks like any run: its counts go toward the unlocks
    run.over = 'lost';
    run.phase = 'over';
    const opened = engine.bank(profile, run, 'tut' + seed);
    assert.equal(profile.sum.runs, 1);
    assert.equal(profile.sum.roundsCleared, 2);
    assert(profile.sum.combos >= 2);
    assert(opened.includes('bounce'), 'a first run always opens something');
  }
});
test('the tutorial run under any taps its beats allow: rounds 1 and 2 are always cleared, the cash always covers, and the pouch ends as the usual one plus the two picks', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = engine.seeded(seed * 7);
    engine.setRandom(engine.seeded(seed));
    const guided = guide(seed % 2 ? engine.newProfile() : FULL()),
      run = guided.R;
    guided.finish(
      (options) => options[Math.floor(rng() * options.length)],
      () => {
        assert(run.cash >= 0);
        assert.equal(run.over, null);
        assert(run.round <= CFG.house.rounds + 1);
      },
    );
    assert.equal(run.over, null);
    assert.equal(run.round, CFG.house.rounds + 1);
    assert.equal(run.phase, 'place');
    assert.equal(run.spinsLeft, CFG.spins, "the boss round is all the player's own");
    assert.equal(run.stats.sum.roundsCleared, CFG.house.rounds);
    assert.deepEqual(
      run.posse.map((posseman) => posseman.id),
      ['redbandana'],
    );
    assert.equal(run.pouch.length, CFG.pouch.length + 2);
    assert(run.cash >= 0);
    for (const type of new Set(CFG.pouch))
      assert(plainOf(run, type) >= CFG.pouch.filter((chipType) => chipType === type).length);
    assert.equal(run.tutorial.done, true);
    assert.equal(run.log.length, run.log.filter((line) => line.round <= CFG.house.rounds).length);
  }
});
test('Skip the rest at any point leaves a normal run: the tutorial takes back its extra chip, free, unless the player already removed it', () => {
  engine.setRandom(engine.seeded(9));
  const guided = guide(),
    run = guided.R,
    base = (type) => CFG.pouch.filter((chipType) => chipType === type).length;
  let before = 0,
    after = 0;
  guided.finish(undefined, () => {
    const run3 = JSON.parse(JSON.stringify(run)),
      owed = run3.tutorial.extra.length,
      size = run3.pouch.length,
      cash = run3.cash,
      hand = run3.hand.map((chip) => chip.id),
      placed = run3.placed.map((placement) => placement.id);
    engine.walk.skip(run3);
    assert(!engine.walk.on(run3));
    assert.deepEqual(run3.tutorial, { at: run.tutorial.at, done: true, extra: [] });
    assert.equal(run3.pouch.length, size - owed);
    assert.equal(run3.cash, cash, 'taking it back costs nothing');
    assert(
      plainOf(run3, 'dozen') >= base('dozen') && plainOf(run3, 'dozen') <= base('dozen') + 1,
      'the usual Dozen chips, and one more if it was picked from the bundle',
    );
    assert.equal(
      plainOf(run3, 'evens'),
      plainOf(run, 'evens') - owed,
      'the chip taken back is a plain Even Money chip',
    );
    assert.equal(plainOf(run3, 'evens'), base('evens'));
    if (owed) before++;
    else after++;
    // the chips on the table and in the hand are left as they were, and the run plays on like any other
    if (run3.phase === 'place' || run3.phase === 'result') {
      conserved(
        run3,
        run3.pouch.map((chip) => chip.id),
      );
      assert.deepEqual(
        run3.hand.map((chip) => chip.id),
        hand,
      );
      assert.deepEqual(
        run3.placed.map((placement) => placement.id),
        placed,
      );
    }
    if (run3.phase === 'result') assert(engine.next(run3));
    if (run3.phase === 'shop') {
      assert(engine.opened(run3) < 0 || engine.buy(run3, engine.opened(run3), { item: 0 }));
      assert(engine.nextRound(run3));
    }
    assert.equal(run3.phase, 'place');
    conserved(
      run3,
      run3.pouch.map((chip) => chip.id),
    );
    assert.equal(run3.hand.length, engine.handSize(run3));
    if (!run3.placed.length) {
      const chip = run3.hand[0];
      assert(engine.place(run3, chip.id, engine.spots(chip.type)[0]));
    }
    assert(engine.spin(run3));
    engine.walk.after(run3, { a: 'spin' });
    assert.equal(run3.tutorial.done, true);
  });
  assert(before > 40 && after >= 2, 'skipped both before and after the extra chip was removed');
  // a run that ends while it is still guided hands its extra chip back the same way
  const run2 = guide().R;
  run2.over = 'lost';
  run2.phase = 'over';
  engine.walk.after(run2, { a: 'ok' });
  assert.equal(run2.tutorial.done, true);
  assert.equal(run2.pouch.length, CFG.pouch.length);
});
test('a tutorial run is saved like any run: at every beat it comes back from a save with its guiding and plays on to the same end', () => {
  engine.setRandom(engine.seeded(5));
  const guided = guide(),
    run = guided.R;
  let count = 0;
  guided.finish(undefined, () => {
    const back = JSON.parse(JSON.stringify(run));
    assert(engine.canLoad(back));
    assert.deepEqual(back.tutorial, run.tutorial);
    assert(engine.walk.on(back));
    // what was open on the screen is not saved: the beat's first tap is asked for again, and nothing is lost
    const guided3 = guide(null, back);
    assert.equal(guided3.beat().step, guided.beat().step);
    guided3.finish();
    assert.equal(back.round, CFG.house.rounds + 1);
    assert.deepEqual(
      back.posse.map((posseman) => posseman.id),
      ['redbandana'],
    );
    assert.equal(back.pouch.length, CFG.pouch.length + 2);
    count++;
  });
  assert(count >= engine.WALK.length);
  // a run that is not a tutorial run carries the field, empty
  const run2 = engine.newRun();
  assert.equal(run2.tutorial, null);
  assert('tutorial' in run2);
  assert(!engine.walk.on(run2));
  assert(!engine.walk.on(null));
  // Skip the rest: the guiding ends where it stands, and the run goes on as it is
  const guided2 = guide();
  guided2.tap({ a: 'ok' });
  engine.walk.skip(guided2.R);
  assert(!engine.walk.on(guided2.R));
  assert.equal(guided2.R.tutorial.done, true);
  assert.equal(guided2.R.pouch.length, CFG.pouch.length);
  assert.equal(guided2.R.phase, 'place');
  assert.equal(guided2.R.over, null);
});
test('a tutorial state with a part missing or broken never locks the run: no extra list means no chip is owed, a beat that is not in the script ends the guiding, and Skip the rest always works', () => {
  engine.setRandom(engine.seeded(11));
  const guided = guide(),
    run = guided.R,
    copy = (value) => JSON.parse(JSON.stringify(value));
  let count = 0,
    cuts = 0;
  // every part of the guiding, asked the way the page asks it, and every tap a screen could send
  const poke = (run2) => {
    if (!engine.walk.on(run2)) return;
    const guided2 = guide(null, run2),
      may = [];
    for (const ui of [
      {},
      { sel: run2.hand[0] && run2.hand[0].id },
      { card: 0 },
      { buying: 0 },
      { selling: run2.pouch[0].id, own: 'pouch' },
      { own: 'pouch' },
    ]) {
      const beatNow = engine.walk.beat(run2, ui);
      assert.equal(typeof beatNow.cue, 'string');
      assert.equal(typeof beatNow.plain, 'string');
      for (const candidate of guided2.taps())
        if (engine.walk.can(run2, candidate, ui)) may.push(candidate);
    }
    engine.walk.needs(run2);
    engine.walk.offer(run2);
    if (engine.WALK[run2.tutorial.at].bets) engine.walk.land(run2);
    // the page tells the guiding of every tap it let through, whether or not the tap then did anything
    for (const candidate of may) {
      const run3 = copy(run2);
      engine.walk.after(run3, candidate);
      if (engine.walk.on(run3)) engine.walk.beat(run3, {});
    }
  };
  const skips = (run2) => {
    const run3 = copy(run2);
    engine.walk.skip(run3);
    assert(!engine.walk.on(run3));
    assert(!engine.walk.can(run3, { a: 'spin' }, {}));
    return run3;
  };
  guided.finish(undefined, () => {
    const at = run.tutorial.at;
    count++;
    // no list of extra chips, as a save from before the extra chip has it: nothing is owed, nothing is taken back, and the run plays on to the end of the guiding
    {
      const run2 = copy(run);
      delete run2.tutorial.extra;
      assert(engine.canLoad(run2));
      assert(engine.walk.on(run2));
      poke(run2);
      const skipped = skips(run2);
      assert.equal(skipped.pouch.length, run2.pouch.length, 'nothing owed, nothing taken back');
      assert.equal(skipped.cash, run2.cash);
      const size = run2.pouch.length,
        picks = engine.WALK.slice(at).filter((beat) => beat.take).length;
      if (engine.WALK[at].cut) cuts++;
      guide(null, run2).finish(undefined, (guided2) =>
        assert(
          !engine.WALK[run2.tutorial.at].cut,
          'a beat that asks for a chip to be removed is passed over when none is owed',
        ),
      );
      assert.equal(run2.tutorial.done, true);
      assert.equal(run2.round, CFG.house.rounds + 1);
      assert.equal(run2.pouch.length, size + picks);
    }
    // an extra list that is not a list of bet types: whatever in it is not one is not owed
    for (const bad of [null, 'evens', {}, 5, true, [null], ['nope'], [['evens']], [7]]) {
      const run2 = copy(run);
      run2.tutorial.extra = bad;
      assert(engine.walk.on(run2));
      poke(run2);
      const skipped = skips(run2);
      assert.equal(skipped.pouch.length, run2.pouch.length);
      assert.deepEqual(skipped.tutorial.extra, []);
    }
    {
      const run2 = copy(run);
      run2.tutorial.extra = ['nope'].concat(run.tutorial.extra);
      poke(run2);
      assert.equal(
        skips(run2).pouch.length,
        run2.pouch.length - run.tutorial.extra.length,
        'a real one among them is still owed',
      );
    }
    // a beat that is not one of the script's: the guiding is over, what was owed is taken back, and the run is a normal run
    for (const bad of [undefined, null, -1, 2.5, '3', engine.WALK.length, 1e9, {}, [], true]) {
      const run2 = copy(run);
      if (bad === undefined) delete run2.tutorial.at;
      else run2.tutorial.at = bad;
      assert(!engine.walk.on(run2));
      assert.equal(run2.tutorial.done, true);
      assert.equal(run2.pouch.length, run.pouch.length - run.tutorial.extra.length);
      assert(!engine.walk.can(run2, { a: 'ok' }, {}));
      engine.walk.after(run2, { a: 'ok' });
      engine.walk.skip(run2);
    }
    // a state that is not a state at all: the run is not guided
    for (const bad of [true, 'x', 7, [], {}]) {
      const run2 = copy(run);
      run2.tutorial = bad;
      assert(!engine.walk.on(run2));
      assert(!engine.walk.can(run2, { a: 'ok' }, {}));
      engine.walk.after(run2, { a: 'ok' });
      engine.walk.skip(run2);
      assert(!engine.walk.on(run2));
      assert.equal(run2.pouch.length, run.pouch.length);
    }
    // a beat of the script that is not the one this run is at: nothing throws, and Skip the rest still ends the guiding
    for (let index = 0; index < engine.WALK.length; index++) {
      const run2 = copy(run);
      run2.tutorial.at = index;
      poke(run2);
      skips(run2);
      const run3 = copy(run);
      run3.tutorial.at = index;
      delete run3.tutorial.extra;
      poke(run3);
      skips(run3);
    }
  });
  assert(count >= engine.WALK.length);
  assert(cuts > 0, 'a save taken at the remove beat was among them');
});
test("the tutorial's script: every beat has one kind of target, steps run 1 to 19, every lesson has its plain line, and Silas's lines are short and carry no number", () => {
  const kinds = ['ok', 'next', 'round', 'real', 'buy', 'open', 'take', 'cut', 'bets'];
  let step = 1;
  const used = new Set();
  for (const beat of engine.WALK) {
    assert.equal(kinds.filter((kind) => beat[kind]).length, 1, JSON.stringify(beat));
    assert(beat.step === step || beat.step === step + 1, JSON.stringify(beat));
    step = beat.step;
    for (const id of [beat.lesson, beat.picking, beat.down].filter(Boolean)) {
      used.add(id);
      assert.equal(typeof engine.LINES[id], 'function', id + ' has no plain line in LINES');
    }
    if (beat.lesson) assert(engine.SILAS[beat.lesson], beat.lesson + ' has no line in SILAS');
    if (beat.shop) for (const shelfName in beat.shop) assert(CFG.shelves[shelfName], shelfName);
  }
  assert.equal(step, 19);
  assert(engine.WALK[engine.WALK.length - 1].real);
  assert.equal(engine.WALK.filter((beat) => beat.real).length, 1);
  for (const lesson in engine.SILAS)
    assert(used.has(lesson), 'SILAS.' + lesson + ' belongs to no beat');
  for (const lesson in engine.LINES)
    assert(used.has(lesson), 'LINES.' + lesson + ' belongs to no beat');
  for (const lesson in engine.SILAS) {
    assert(
      engine.SILAS[lesson].split(/\s+/).length <= 15,
      lesson + ' is too long: ' + engine.SILAS[lesson],
    );
    assert(!/\d|\$|[\u2013\u2014]/.test(engine.SILAS[lesson]), lesson + ' carries a number');
  }
  assert.equal(engine.SILAS.bar, "Evenin', stranger. Sit. I'll show you how this table works.");
  // every item the script names is real
  for (const beat of engine.WALK) {
    if (beat.buy && beat.buy.posse)
      assert(CFG.posse[beat.buy.posse] && !engine.lockOf('posse', beat.buy.posse));
    if (beat.buy && beat.buy.mod)
      assert(CFG.mods[beat.buy.mod] && !engine.lockOf('mod', beat.buy.mod));
    if (Array.isArray(beat.bets))
      for (const [type, where] of beat.bets) assert(engine.spots(type).includes(where));
  }
  assert(CFG.chars[engine.WALK_RUN.char] && !engine.lockOf('char', engine.WALK_RUN.char));
  for (const type of engine.WALK_RUN.extra)
    assert(CFG.pouch.includes(type), 'the extra chip is one more of a starting kind');
});
test('the profile only keeps whether the tutorial was offered: older profiles keep working and keep their progress', () => {
  const fresh = engine.newProfile();
  assert.deepEqual(fresh.tut, { offered: false });
  assert.equal(engine.PROFILE_V, 1, 'the profile version did not change');
  const old = {
    v: engine.PROFILE_V,
    sum: { runs: 3, roundsCleared: 4 },
    max: { bestSpin: 90 },
    unlocked: ['bounce'],
    banked: 'run1',
  }; // as saved before the tutorial
  assert(engine.canLoadProfile(old));
  engine.settle(old);
  assert.deepEqual(old.tut, { offered: false }, 'it is offered the tutorial');
  assert(old.unlocked.includes('bounce') && old.sum.runs === 3, 'and keeps its progress');
  const hinted = {
    v: engine.PROFILE_V,
    sum: { runs: 2 },
    max: {},
    unlocked: [],
    banked: 'r',
    tut: { v: 1, offered: true, seen: ['w1', 'chamber'] },
  }; // as saved while the game had hints
  assert(engine.canLoadProfile(hinted));
  engine.settle(hinted);
  assert.deepEqual(
    hinted.tut,
    { offered: true },
    'the offer is not made twice, and the list of seen hints is gone',
  );
  assert.equal(hinted.sum.runs, 2);
  engine.settle(hinted);
  assert.deepEqual(hinted.tut, { offered: true }, 'settling again changes nothing');
  const back = JSON.parse(JSON.stringify(hinted));
  assert(engine.canLoadProfile(back));
  engine.settle(back);
  assert.deepEqual(back, hinted);
  // a finished run still banks as before, and a tutorial run starts from a profile like any run
  const run = engine.newRun({ profile: hinted });
  run.over = 'lost';
  engine.bank(hinted, run, 'r9');
  assert.equal(hinted.sum.runs, 3);
  assert.deepEqual(hinted.tut, { offered: true });
  const run2 = engine.walk.start(FULL());
  assert.deepEqual(run2.unlocked, Object.keys(CFG.unlocks));
  assert.equal(run2.char, engine.WALK_RUN.char);
});
test("tutorial text comes from the numbers and the game's own text, with no dashes: change a number and the plain line changes", () => {
  const run = engine.walk.start(engine.newProfile());
  const run2 = withHand(['evens', 'dozen']);
  engine.place(run2, 900, 'red');
  engine.place(run2, 901, 1);
  engine.spin(run2, idx(run2, 9));
  const follows = (id, obj, key, val, pattern, run3 = run) => {
    const was = obj[key];
    try {
      obj[key] = val;
      assert(pattern.test(engine.LINES[id](run3)), id + ': ' + engine.LINES[id](run3));
    } finally {
      obj[key] = was;
    }
  };
  follows('bar', CFG, 'spins', 9, /within 9 spins/);
  follows('chip', CFG, 'bet', 20, /bets 20 Score/);
  follows('cancel', CFG, 'bet', 20, /loses 20,/);
  follows('pay', CFG.cash, 'perRound', 8, /pays \$8,/);
  follows('pay', CFG.cash, 'perSpare', 2, /plus \$2 for each/);
  follows('hire', CFG, 'posseMax', 4, /up to 4\.$/);
  follows('hand', CFG, 'place', 2, /place up to 2\.$/);
  follows('bundle', CFG.offers.bundle.common, 'pick', 2, /pick 2 from it/);
  follows('cut', CFG, 'hand', 6, /you draw 6 each spin/);
  follows('mult', CFG.chars.sheriff, 'mult', 4, /gets \+4 Mult/);
  follows('modshelf', CFG.chamber, 'slots', 8, /The chamber has 8 slots\./);
  follows('stack', CFG.combos.stack, 'mult', 5, /Stack: \+5 Mult/);
  follows('combo', CFG.combos.pair, 'mult', 4, /Pair: \+4 Mult/, run2);
  follows('cut', CFG.shop, 'cut', 3, /costs \$3\./);
  follows('cut', CFG.shop, 'minPouch', 6, /below 6 chips/);
  follows('zero', CFG.types.straight, 'name', 'Single', /a Single chip/);
  assert.equal(
    engine.LINES.bar(run),
    "This round's target is " +
      CFG.targets[0][0] +
      ' Score. Fill the bar within ' +
      CFG.spins +
      ' spins to clear the round.',
  );
  assert.equal(
    engine.teach.offer(),
    'New here? Play the first ' + CFG.targets[0].length + ' rounds of a real run with a guide.',
  );
  assert.equal(
    engine.charText('sheriff'),
    engine.CHARS.sheriff.brief() + ", and the boss rule doesn't apply to it.",
    "the Sheriff's short line is the first half of his text, not a second copy",
  );
  assert.equal(
    engine.LINES.cut(run),
    'Your pouch holds all your chips, and you draw ' +
      engine.handSize(run) +
      ' each spin. ' +
      engine.say.cutRule(run),
  );
  assert.equal(engine.LINES.zero(run), engine.say.zeroRule());
  assert.equal(engine.LINES.end(run), '');
  // the more numbers a chip covers, the less it pays: the chip types line says so, so the table must keep it true
  const types = Object.keys(CFG.types).map((type) => CFG.types[type]);
  for (const wide of types)
    for (const narrow of types)
      if (wide.covers > narrow.covers)
        assert(wide.odds < narrow.odds, wide.name + ' and ' + narrow.name);
  assert(engine.LINES.types(run).includes('There are ' + types.length + ' chip types.'));
  // every word the tutorial shows, on a new profile and on a full one
  const all = Object.values(engine.SILAS).concat(
    Object.keys(engine.teach).map((name) => engine.teach[name](2, 9)),
  );
  for (const profile of [engine.newProfile(), FULL()]) {
    const guided = guide(profile);
    guided.finish(undefined, () => {
      const beatNow = guided.beat();
      all.push(beatNow.cue, beatNow.button, beatNow.plain, beatNow.silas);
    });
    for (const kind of Object.keys(engine.cards)) {
      const card = engine.cards[kind](guided.R);
      all.push(card.title, card.lockedTag);
      for (const row of card.rows) all.push(row.name, row.line);
      for (const combo of card.combos || []) all.push(combo.tag, combo.shape);
    }
  }
  all.push(engine.abilityText('wild'));
  for (const text of all)
    assert(
      typeof text === 'string' && !/[\u2013\u2014]|undefined|NaN|kinds? of chip/.test(text),
      text,
    ); // and a chip type is always called a chip type
});
test('everything explains itself where it lives, now that no hint does: every offer type, modifier, ability, combo, boss, character and bet type has its own text, and the page shows it', () => {
  const run = engine.newRun({ profile: FULL() });
  engine.enter(run);
  const page = screenSource(),
    eng = ENGINE_FILES.map((file) =>
      fs.readFileSync(import.meta.dirname + '/' + file, 'utf8'),
    ).join('\n');
  const rolled = (cat) => {
    const offer = { cat: cat, shelf: 'main', tier: 'common', sold: false };
    for (let guard = 0; guard < 50; guard++)
      if (
        engine.OFFERS[cat].roll(run, offer, CFG.odds[CFG.offers[cat].odds] || CFG.odds.item) !==
        false
      )
        break;
    return offer;
  };
  const card = (offer) => {
    const text = engine.offerText(offer);
    return text.name + '. ' + text.kind + ' ' + text.line;
  };
  // kind: the table it lives in, its own text from the game's builder, and where a player reads that text: the builder's call in the page, or the offer card that carries it
  const explains = {
    offer: {
      table: engine.OFFERS,
      text: (id) => card(rolled(id)),
      shown: () =>
        page.includes('engine.offerText(offer)') &&
        /function counterHTML\(\)[\s\S]{0,400}engine\.offerText\(offer\)/.test(page),
    },
    mod: {
      table: engine.MODS,
      text: (id) => engine.modText(id),
      shown: (id) =>
        page.includes('engine.modText(mod.id)') &&
        card({ cat: 'mod', tier: 'common', mod: id, cost: 1 }).includes(engine.modText(id)),
    },
    ability: {
      table: engine.ABILITIES,
      text: (id) => engine.abilityText(id),
      shown: (id) =>
        page.includes('engine.abilityText(chip.ability)') &&
        card({ cat: 'chip', tier: 'common', type: 'evens', ability: id }).includes(
          engine.abilityText(id),
        ) &&
        engine.cards
          .abilities(run)
          .rows.some((row) => row.id === id && row.line === engine.abilityText(id)),
    },
    combo: {
      table: CFG.combos,
      text: (id) => engine.say.comboRule(id),
      shown: (id) =>
        page.includes('engine.say.comboRule(comboId)') &&
        page.includes('engine.say.comboTag(comboId)') &&
        engine.cards.types(run).combos.some((combo) => combo.id === id),
    },
    boss: {
      table: engine.BOSSES,
      text: (id) => engine.bossText(id),
      shown: () =>
        /function bossLine\([\s\S]{0,1500}engine\.bossText\(/.test(page) &&
        /function floorScreen\(\)[\s\S]{0,600}engine\.bossText\(/.test(page),
    },
    char: {
      table: engine.CHARS,
      text: (id) => engine.charText(id),
      shown: () =>
        /function startScreen\(\)[\s\S]{0,2000}engine\.charText\(char\)/.test(page) &&
        page.includes('engine.charText(state.run.char)'),
    },
    type: {
      table: CFG.types,
      text: (id) => engine.say.typeLine(id),
      shown: (id) =>
        card({ cat: 'chip', tier: 'common', type: id, ability: null }).includes(
          engine.say.typeLine(id),
        ) &&
        page.includes('engine.say.odds(CFG.types[chip.type].odds)') &&
        engine.cards
          .types(run)
          .rows.some((row) => row.id === id && row.line === engine.say.typeLine(id)),
    },
  };
  const told = (kind, id) => {
    try {
      const text = explains[kind].text(id);
      return (
        typeof text === 'string' &&
        text.length > 10 &&
        !/undefined|NaN/.test(text) &&
        explains[kind].shown(id) === true
      );
    } catch (error) {
      return false;
    }
  };
  for (const kind in explains)
    for (const id of Object.keys(explains[kind].table))
      assert(
        told(kind, id),
        'nothing explains ' +
          kind +
          ':' +
          id +
          ': give it its text in its table (a file in engine/), shown on its card',
      );
  // and it can fail: something made up, with no text of its own, explains nothing
  engine.MODS.madeup = {};
  CFG.mods.madeup = { name: 'Made up', color: '#fff', rarity: 'common', cost: 1 };
  try {
    assert(!told('mod', 'madeup'));
  } finally {
    delete engine.MODS.madeup;
    delete CFG.mods.madeup;
  }
  CFG.types.madeup = { name: 'Made up', covers: 5, odds: 6, rarity: 'common' };
  try {
    assert(
      engine.cards.types(run).rows.some((row) => row.id === 'madeup'),
      'a new bet type is on the chip types card with no more work',
    );
  } finally {
    delete CFG.types.madeup;
  }
  // the tutorial's two cards: every bet type and every ability, from the tables, with the ones this profile has not unlocked marked
  for (const profile of [engine.newProfile(), FULL()]) {
    const run2 = engine.newRun({ profile: profile }),
      typeCard = engine.cards.types(run2),
      abilityCard = engine.cards.abilities(run2);
    assert.deepEqual(
      typeCard.rows.map((row) => row.id),
      Object.keys(CFG.types),
    );
    assert.deepEqual(
      abilityCard.rows.map((row) => row.id),
      Object.keys(engine.ABILITIES),
    );
    assert(typeCard.title && abilityCard.title && typeCard.title !== abilityCard.title);
    assert.equal(typeCard.lockedTag, engine.teach.locked());
    assert.equal(abilityCard.lockedTag, engine.teach.locked());
    for (const row of typeCard.rows) {
      assert.equal(row.name, CFG.types[row.id].name);
      assert.equal(row.line, engine.say.typeLine(row.id));
      assert.equal(row.locked, !engine.has(run2, 'type', row.id));
      assert.deepEqual(
        row.combos,
        Object.keys(CFG.combos).filter((comboId) =>
          (CFG.combos[comboId].needs || []).includes(row.id),
        ),
      );
    }
    for (const row of abilityCard.rows) {
      assert.equal(row.name, CFG.abilities[row.id].name);
      assert.equal(row.line, engine.abilityText(row.id));
      assert.equal(row.locked, !engine.has(run2, 'ability', row.id));
    }
    assert.deepEqual(
      typeCard.combos.map((combo) => [combo.id, combo.tag, combo.shape]),
      Object.keys(CFG.combos).map((comboId) => [
        comboId,
        engine.say.comboTag(comboId),
        engine.say.comboShape(comboId, run2),
      ]),
    );
    const locked = typeCard.rows
      .concat(abilityCard.rows)
      .filter((row) => row.locked)
      .map((row) => row.id);
    if (profile.unlocked.length) assert.deepEqual(locked, []);
    else
      assert.deepEqual(
        locked.sort(),
        Object.keys(CFG.unlocks)
          .filter((unlock) => ['type', 'ability'].includes(CFG.unlocks[unlock].kind))
          .map((unlock) => CFG.unlocks[unlock].id)
          .sort(),
      );
  }
  assert(
    page.includes('engine.cards[') && !/engine\.cards\.(types|abilities)/.test(page),
    'the page draws whichever card the beat names',
  );
  assert(eng.includes('teach.locked()'));
});
test('no hints: a run that is not being guided has no tutorial panel, and nothing in it is gated', () => {
  const run = engine.newRun({ profile: FULL() });
  engine.enter(run);
  assert.equal(run.tutorial, null);
  assert(!engine.walk.on(run));
  assert(!engine.walk.can(run, { a: 'spin' }, {}));
  const was = JSON.stringify(run);
  engine.walk.after(run, { a: 'next' });
  assert.equal(JSON.stringify(run), was);
  for (const name of [
    'moments',
    'LESSONS',
    'LESSON_V',
    'lessonNow',
    'lessonSeen',
    'lessonsReset',
    'lessonText',
  ])
    assert(!(name in engine), name + ' is back in the engine');
  const page = screenSource();
  for (const word of ['hintPanel', 'hintNow', 'gotit', 'lessonNow', 'lessonSeen', 'engine.moments'])
    assert(!page.includes(word), 'the screen code still has ' + word);
  assert(
    /tutorial:\s*!!state\.run\.tutorial/.test(page),
    'the run row says whether it is a tutorial run',
  );
  assert(
    /guiding\(\)\s*\?\s*walkPanel\(\)\s*:\s*''/.test(page),
    "Silas's panel shows only while a run is being guided",
  );
});
test('the screen code keeps everything that changes in one object: no file of it has a top-level let, and every field of state it uses is declared, once', () => {
  // the formatter starts a top-level statement at the start of a line and indents everything inside a function
  for (const file of SCREEN_FILES)
    assert(
      !/^(export )?(let|var) /m.test(fs.readFileSync(import.meta.dirname + '/' + file, 'utf8')),
      file +
        ' has a top-level let or var: make it a field of state, or a const if it never changes',
    );
  const page = screenSource();
  assert.equal(
    page.split(/^(?:export )?const state = \{$/m).length - 1,
    1,
    'the screen code must declare the state object once (screen/state.js)',
  );
  const from = page.search(/^(?:export )?const state = \{$/m),
    block = page.slice(from, page.indexOf('\n};\n', from));
  const declared = [...block.matchAll(/^  ([A-Za-z_$][\w$]*):/gm)].map((match) => match[1]),
    // (state.js is the file's name, not a field)
    used = new Set(
      [...page.matchAll(/\bstate\.(?!js\b)([A-Za-z_$][\w$]*)/g)].map((match) => match[1]),
    );
  assert(declared.length > 0, 'the state object lists no field');
  assert.equal(new Set(declared).size, declared.length, 'a field of state is declared twice');
  for (const field of used)
    assert(
      declared.includes(field),
      'the screen code uses state.' + field + ', which the state object does not declare',
    );
  for (const field of declared)
    assert(used.has(field), 'state.' + field + ' is declared and never used');
});
// a bot-ish player for the structural tests: enters floors, places the first chip, buys what it can
const autoplay = (run, steps, rich) => {
  for (let guard = 0; guard < steps && !run.over; guard++) {
    if (run.phase === 'floor') engine.enter(run);
    else if (run.phase === 'place') {
      if (engine.canAct(run)) engine.act(run, { s: (run.slot + 1) % 6 });
      for (const chip of run.hand.slice(0, engine.room(run)))
        engine.place(run, chip.id, engine.spots(chip.type)[0]);
      engine.spin(run);
      engine.next(run);
    } else if (run.phase === 'result') engine.next(run);
    else if (run.phase === 'shop') {
      if (rich) run.cash += 30;
      for (let attempt = 0; attempt < 4; attempt++)
        for (let offerIndex = 0; offerIndex < run.offers.length; offerIndex++) {
          const bareChip = run.pouch.find((chip) => !chip.ability) || run.pouch[0];
          const slotIndex = run.chamber.findIndex((slot, j) => engine.slotRoom(run, j) > 0);
          const offer = run.offers[offerIndex];
          engine.buy(run, offerIndex, {
            at: 1,
            s: slotIndex,
            id: bareChip.id,
            item: offer.items ? offer.items.findIndex((item, j) => !offer.taken.includes(j)) : 0,
          });
        }
      engine.reroll(run);
      if (engine.canCut(run) && guard % 3 === 0) engine.cut(run, run.pouch[0].id);
      if (run.posse.length === CFG.posseMax && guard % 2) engine.sell(run, 0);
      engine.movePosse(run, 0, run.posse.length - 1);
      engine.moveMod(
        run,
        run.chamber.findIndex((slot) => slot.mods.length),
        0,
        run.chamber.findIndex((slot, j) => engine.slotRoom(run, j) === 3),
      );
      engine.nextRound(run);
    }
  }
};
test('a new run declares every field a run ever gets', () => {
  const was = CFG.targets;
  CFG.targets = was.map((floorTargets) => floorTargets.map(() => 0));
  try {
    for (const char of Object.keys(engine.CHARS)) {
      engine.setRandom(engine.seeded(40));
      const run = engine.newRun({ char, profile: FULL() }),
        keys = new Set(Object.keys(run)),
        statKeys = JSON.stringify([Object.keys(run.stats.sum), Object.keys(run.stats.max)]);
      autoplay(run, 3000, true);
      assert.equal(run.over, 'won');
      for (const key of Object.keys(run)) assert(keys.has(key), 'undeclared run field: ' + key);
      assert.equal(
        JSON.stringify([Object.keys(run.stats.sum), Object.keys(run.stats.max)]),
        statKeys,
        'undeclared stat',
      );
    }
  } finally {
    CFG.targets = was;
  }
});
test('every chip stays in exactly one place through a whole run with every ability in play', () => {
  engine.setRandom(engine.seeded(41));
  const run = engine.newRun({
    profile: FULL(),
    char: 'quickhand',
    posse: ['squatter', 'scout', 'copycat', 'twinguns'],
  });
  let checks = 0;
  run.pouch.forEach((chip, i) => {
    chip.ability = ['charm', 'golden', 'wild', null][i % 4];
    if (i < 3) chip.type = 'straight';
  });
  run.bosses[0] = 'lock';
  for (let guard = 0; guard < 400 && !run.over; guard++) {
    if (run.phase === 'floor') engine.enter(run);
    else if (run.phase === 'place') {
      conserved(
        run,
        run.pouch.map((chip) => chip.id),
      );
      checks++;
      for (const chip of run.hand.slice(0, engine.room(run)))
        engine.place(run, chip.id, engine.spots(chip.type)[guard % engine.spots(chip.type).length]);
      assert(engine.spin(run, guard % 5 === 0 ? idx(run, '0') : undefined));
      if (run.round < 6) run.score = 1e6 * (run.spinsLeft < 2);
      engine.next(run);
    } else if (run.phase === 'shop') engine.nextRound(run);
  }
  assert(checks > 20);
});
test('a saved run plays on exactly like one never saved', () => {
  const play = (run, rng, steps) => {
    engine.setRandom(rng);
    autoplay(run, steps, false);
    return run;
  };
  const was = CFG.targets;
  CFG.targets = was.map((floorTargets) => floorTargets.map((target) => Math.round(target / 60)));
  try {
    engine.setRandom(engine.seeded(77));
    const first = play(
        engine.newRun({ profile: FULL(), char: 'quickhand' }),
        engine.seeded(77),
        25,
      ),
      rngState = engine.seeded(78);
    const second = JSON.parse(JSON.stringify(first));
    play(first, engine.seeded(78), 200);
    play(second, rngState, 200);
    assert.equal(JSON.stringify(first), JSON.stringify(second));
    assert(
      first.log.length >= 12 && first.posse.length && first.round > 6,
      [first.log.length, first.posse.length, first.round, first.over].join(),
    );
  } finally {
    CFG.targets = was;
  }
});
test('the run log keeps its shape: the artifact database and the end screen read these fields', () => {
  const run = withHand(['evens'], { posse: ['undertaker', 'copycat'] });
  engine.place(run, 900, 'black');
  mod(run, 0, 'mult', 2);
  engine.spin(run, idx(run, 16));
  assert.deepEqual(Object.keys(run.log[0]), [
    'round',
    'spin',
    'placed',
    'landed',
    'bounced',
    'slot',
    'mods',
    'posse',
    'boss',
    'combos',
    'net',
    'chips',
    'mult',
    'after',
    'cash',
    'total',
    'score',
    'target',
    'locked',
  ]);
  assert.equal(run.log[0].placed, 'Black');
  assert.equal(run.log[0].landed, '16');
  assert.equal(run.log[0].mods, 'mult+mult');
  assert.equal(run.log[0].posse, 'undertaker copycat');
  assert.equal(run.log[0].after, 2 * CFG.posse.undertaker.after);
  assert.equal(run.log[0].chips, 0);
  assert.equal(run.log[0].total, run.score);
  assert.equal(run.log[0].target, CFG.targets[0][0]);
});
test('bots only act through player actions: bots.js and probe.js never write to the run', () => {
  for (const file of ['bots.js', 'probe.js']) {
    const src = fs
      .readFileSync(import.meta.dirname + '/' + file, 'utf8')
      .split('\n')
      .filter((line) => !/^\s*\/\//.test(line))
      .join('\n');
    assert(
      !/\brun\.[a-zA-Z.[\]]+\s*(=(?!=)|\+=|-=|\+\+|--)/.test(src),
      file + ' assigns to the run',
    );
    assert(
      !/\brun\.[a-zA-Z.[\]]+\.(push|splice|pop|shift|unshift|sort|reverse)\(/.test(src),
      file + ' changes a list on the run',
    );
  }
});
test('saves: a run saved now can be continued, one from another save version cannot', () => {
  const run = engine.newRun();
  assert(engine.canLoad(JSON.parse(JSON.stringify(run))));
  assert(!engine.canLoad({ ...run, v: engine.SAVE_V - 1 }));
  assert(!engine.canLoad(null));
  assert(!engine.canLoad('x'));
});
test('save fixtures: the current save version has one and it plays on; every older one is refused, not crashed', () => {
  const dir = import.meta.dirname + '/saves',
    files = fs.readdirSync(dir).filter((file) => file.endsWith('.json'));
  assert(
    files.includes('v' + engine.SAVE_V + '.json'),
    'SAVE_V is ' +
      engine.SAVE_V +
      ' but saves/v' +
      engine.SAVE_V +
      '.json is missing: run node saves/make.js',
  );
  assert(files.length >= 4);
  for (const file of files) {
    const run = JSON.parse(fs.readFileSync(dir + '/' + file, 'utf8'));
    if (file !== 'v' + engine.SAVE_V + '.json') {
      assert(!engine.canLoad(run), file + ' should be refused');
      continue;
    }
    assert(engine.canLoad(run));
    assert(!run.over, 'the fixture must be a run in progress');
    assert(
      run.chamber.some((slot) => slot.mods.length),
      'the fixture carries modifiers',
    );
    assert(run.posse.length, 'the fixture carries a Posseman');
    engine.setRandom(engine.seeded(1));
    const spins = run.log.length;
    autoplay(run, 40, false);
    assert(run.log.length > spins);
  }
});
test('the golden run is unchanged: seeded bots, every spin and every shop', () => {
  const now = bots.golden().split('\n'),
    ref = fs.readFileSync(import.meta.dirname + '/golden.txt', 'utf8').split('\n');
  const firstDiff = now.findIndex((line, index) => line !== ref[index]);
  assert(
    firstDiff < 0 && now.length === ref.length,
    'golden run changed at line ' +
      (firstDiff + 1) +
      '\n  was: ' +
      String(ref[firstDiff]).slice(0, 300) +
      '\n  now: ' +
      String(now[firstDiff]).slice(0, 300) +
      '\nIf the change is meant: node bots.js --save-golden, then log why in GOLDEN.md',
  );
});
// Last, the two checks that each need a tool installed (`npm ci` in wheel/): without the install every check above still runs.
// ESLint reads all of the code, these scripts included, for a name that is used but never declared or imported, and for an import nothing uses (its settings: ../eslint.config.js).
// No other check sees a forgotten import: the page builds all the same, and it only throws when the line is reached.
const LINT_CHECK = 'every name the code uses is declared or imported, and every import is used';
const eslint = await import('eslint').catch((error) => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') return null;
  throw error;
});
if (eslint) {
  const root = path.dirname(import.meta.dirname);
  const faults = (await new eslint.ESLint({ cwd: root }).lintFiles(['.'])).flatMap((file) =>
    file.messages.map(
      (fault) =>
        '  ' +
        path.relative(root, file.filePath) +
        ':' +
        fault.line +
        ':' +
        fault.column +
        '  ' +
        fault.message,
    ),
  );
  test(LINT_CHECK, () => {
    assert(
      !faults.length,
      'ESLint found ' +
        faults.length +
        ':\n' +
        faults.join('\n') +
        '\nA name that is not defined is a forgotten import or a mistyped name.' +
        ' If the browser or Node gives it, add it to its list in wheel/eslint.config.js.',
    );
  });
}
// A check that could not run has not passed. Say which in one line under the count, and still fail.
const FIX = ' In wheel/, run: npm ci';
const blocked = [
  [LINT_CHECK, eslint ? '' : 'ESLint is not installed.' + FIX],
  ['index.html is the build of the current source', build.missing()],
].filter(([, why]) => why);
if (blocked.length) {
  console.log(passed + ' checks passed');
  console.error(
    (blocked.length > 1 ? blocked.length + ' checks' : '1 check') +
      ' could not run: ' +
      blocked.map(([name]) => '"' + name + '"').join(' and ') +
      '. ' +
      blocked.map(([, why]) => why.replace(FIX, '')).join(' ') +
      FIX,
  );
  process.exit(1);
}
test('index.html is the build of the current source, and its script compiles', () => {
  const html = fs.readFileSync(build.OUT, 'utf8');
  assert(build.make().html === html, 'index.html is stale: run node build.js');
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  new vm.Script(script);
});
console.log(passed + ' checks passed');
