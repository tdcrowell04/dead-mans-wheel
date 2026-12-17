// Rule checks for the roulette builder. Run: node test.js
const E = require('./engine.js'), assert = require('assert'), fs = require('fs');
const C = E.CFG;
let n = 0;
const t = (name, f) => { E.setRandom(Math.random); try { f(); } catch (e) { console.error('FAILED: ' + name); throw e; } n++; };
const idx = (R, num) => R.wheel.findIndex((p) => p.num === num);
const FULL = () => E.fullProfile();
// a run sat down at round 1 whose hand is exactly these chip types (ids 900, 901...). opts go to newRun
const withHand = (types, opts = {}) => {
  const R = E.newRun({ profile: FULL(), char: 'sharpshooter', ...opts }); // the Sharpshooter adds nothing to a score
  E.enter(R);
  R.hand = types.map((type, i) => ({ id: 900 + i, type, ability: null, paid: null }));
  R.draw = []; R.discard = []; R.placed = [];
  return R;
};
// put the run in the boss round of floor 1 under one boss rule
const underBoss = (R, boss) => { R.round = C.house.rounds + 1; R.bosses[0] = boss; return R; };
const mod = (R, s, id, k = 1) => R.chamber[s].mods.push({ id, n: k });
const shelf = (R, ...offers) => { R.phase = 'shop'; R.cash = 50; R.offers = offers.map((o) => ({ sold: false, tier: 'common', ...o })); };
// every chip of the pouch is in exactly one place
const conserved = (R, ids) => assert.deepEqual([...R.draw, ...R.discard, ...R.hand, ...R.back, ...R.held.map((h) => h.chip)].map((c) => c.id).sort(), ids.slice().sort());

/* ---------- the wheel and the bets ---------- */
t('the wheel has 38 pockets: 1 to 36 once each, plus the house\'s 0 and 00', () => {
  const R = E.newRun();
  assert.equal(R.wheel.length, 38);
  const nums = R.wheel.map((p) => p.num);
  for (let k = 1; k <= 36; k++) assert.equal(nums.filter((x) => x === k).length, 1);
  assert.deepEqual(nums.filter(E.isZero).sort(), ['0', '00']);
  assert(!R.wheel.some((p) => E.isZero(p.num) && p.red));
});
t('you start with 4 Color and 2 Dozen chips, draw 5 and may place at most 3', () => {
  const R = E.newRun();
  assert.deepEqual(R.pouch.map((c) => c.type), ['evens', 'evens', 'evens', 'evens', 'dozen', 'dozen']);
  assert.equal(R.phase, 'floor');
  assert(E.enter(R));
  assert.equal(R.hand.length, C.hand);
  const [a, b, c, d] = R.hand;
  assert(E.place(R, a.id, E.spots(a.type)[0])); assert(E.place(R, b.id, E.spots(b.type)[0])); assert(E.place(R, c.id, E.spots(c.type)[0]));
  assert(!E.place(R, d.id, E.spots(d.type)[0]), 'a fourth chip is refused');
  assert(!E.place(R, a.id, E.spots(a.type)[1]), 'a chip already down is refused');
});
t('real roulette odds: even money 1 to 1, Dozen 2, Line 5, Street 11, Straight 35, and every bet is fair on 36 numbers', () => {
  const T = C.types;
  assert.deepEqual([T.evens.odds, T.dozen.odds, T.line.odds, T.street.odds, T.straight.odds], [1, 2, 5, 11, 35]);
  for (const k in T) assert.equal((T[k].odds + 1) * T[k].covers, E.NUMS.length, k + ' is not real roulette odds');
});
t('coverage: 17 is black and odd, in dozen 2, line 3 (13 to 18), street 6 (16 to 18)', () => {
  assert(E.covers('evens', 'black', 17)); assert(!E.covers('evens', 'red', 17));
  assert(E.covers('evens', 'odd', 17)); assert(!E.covers('evens', 'even', 17)); assert(E.covers('evens', 'even', 18));
  assert(E.covers('dozen', 2, 17)); assert(E.covers('line', 3, 17)); assert(E.covers('street', 6, 17)); assert(E.covers('straight', 17, 17));
  assert.equal(E.spotName('line', 3), '13 to 18'); assert.equal(E.betName('dozen', 1), 'Dozen 1 to 12'); assert.equal(E.betName('evens', 'red'), 'Red'); assert.equal(E.betName('evens', 'even'), 'Even');
  assert.deepEqual(E.spots('evens'), ['red', 'black', 'odd', 'even']);
});
t('each chip is a bet: a hit wins the bet at its odds, a miss loses the bet, and a lone miss scores 0', () => {
  for (const [type, where, num, win] of [['evens', 'red', 16, 10], ['evens', 'even', 16, 10], ['dozen', 2, 16, 20], ['line', 3, 16, 50], ['street', 6, 16, 110], ['straight', 16, 16, 350]]) {
    const R = withHand([type]); E.place(R, 900, where);
    const s = E.scoreAt(R, idx(R, 16));
    assert.equal(s.won, win); assert.equal(s.total, win * C.chamber.baseMult); assert.deepEqual(E.stakes(R, R.hand[0]), { bet: C.bet, win, lose: C.bet });
    const m = E.scoreAt(R, idx(R, 1));
    if (type !== 'evens') { assert.equal(m.hits.length, 0); assert.equal(m.lost, C.bet); assert.equal(m.net, -C.bet); assert.equal(m.total, 0); }
  }
});
t('chips stack: three chips on one bet are three bets on it', () => {
  const R = withHand(['evens', 'evens', 'evens']);
  assert(E.place(R, 900, 'red')); assert(E.place(R, 901, 'red')); assert(E.place(R, 902, 'red'));
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.won, 30); assert.equal(s.hits.length, 3);
  assert.equal(E.scoreAt(R, idx(R, 17)).lost, 30);
});
t('Mult applies to the net of every chip, and a losing net scores 0 (the worked examples)', () => {
  // 10 Red + 10 Black, Red hits, x2: (10 - 10) x 2 = 0
  let R = withHand(['evens', 'evens']); E.place(R, 900, 'red'); E.place(R, 901, 'black'); mod(R, 0, 'mult'); // +2 Mult on a x1 slot is x3; the point is the net
  let s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.net, 0); assert.equal(s.total, 0);
  // 20 Black + 10 Red, Red hits: net -10, scores 0
  R = withHand(['evens', 'evens', 'evens']); E.place(R, 900, 'black'); E.place(R, 901, 'black'); E.place(R, 902, 'red');
  s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.net, -10); assert.equal(s.chips, 0); assert.equal(s.total, 0);
  // two Dozens, one hits, x3: (20 - 10) x 3 = +30
  R = withHand(['dozen', 'dozen']); E.place(R, 900, 1); E.place(R, 901, 2); mod(R, 0, 'mult');
  assert.equal(E.slotMult(R, 0), 3);
  s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.net, 10); assert.equal(s.mult, 3); assert.equal(s.total, 30);
});
t('a spin never lowers your score, whatever is down and wherever the ball stops', () => {
  E.setRandom(E.seeded(4));
  for (let g = 0; g < 60; g++) {
    const R = withHand(['evens', 'evens', 'dozen', 'line', 'straight']);
    for (const c of R.hand.slice(g % 3, (g % 3) + 3)) { const sp = E.spots(c.type); E.place(R, c.id, sp[(g * 7) % sp.length]); }
    R.wheel.forEach((p, i) => assert(E.scoreAt(R, i).total >= 0));
    const was = R.score = 40; E.spin(R); assert(R.score >= was);
  }
});
t('zeros: every bet loses there except a Straight on that zero, which pays at its odds; nothing is locked in a normal round', () => {
  for (const k in C.types) if (!C.types[k].zeros) for (const w of E.spots(k)) for (const z of ['0', '00']) assert(!E.covers(k, w, z));
  assert(E.spots('straight').includes('0') && E.spots('straight').includes('00'));
  assert.equal(E.spots('dozen').length, 3); assert.equal(E.spots('street').length, 12);
  const R = withHand(['straight', 'evens']); E.place(R, 900, '00'); E.place(R, 901, 'red');
  const s = E.scoreAt(R, idx(R, '00'));
  assert.equal(s.won, 350); assert.equal(s.lost, 10); assert.equal(s.total, 340);
  const R2 = withHand(['evens']); E.place(R2, 900, 'red'); const r = E.spin(R2, idx(R2, '0'));
  assert.equal(r.total, 0); assert.equal(r.locked, 0); assert.equal(R2.held.length, 0);
});

/* ---------- rounds, floors and bosses ---------- */
t('clear the target to reach the shop; run out of spins and the run ends', () => {
  let R = withHand(['evens']); E.place(R, 900, 'red'); R.score = 9999; E.spin(R, idx(R, 16)); E.next(R);
  assert.equal(R.phase, 'shop'); assert.equal(R.cash, C.cash.start + C.cash.perRound + (C.spins - 1) * C.cash.perSpare); assert.equal(R.cleared.spare, C.spins - 1);
  R = withHand(['evens']); R.spinsLeft = 1; E.place(R, 900, 'red'); E.spin(R, idx(R, 17)); E.next(R);
  assert.equal(R.over, 'lost'); assert.equal(R.phase, 'over');
});
t('the house: 3 floors of 3 rounds and a boss, 12 rounds; a menu before each floor shows the rounds and the boss rule', () => {
  assert.equal(E.roundsInRun(), 12); assert.equal(C.targets.length, C.house.floors); for (const f of C.targets) assert.equal(f.length, C.house.rounds + 1);
  assert.deepEqual([4, 8, 12].map(E.isBossRound), [true, true, true]); assert(![1, 2, 3, 5, 9].some(E.isBossRound));
  const R = E.newRun();
  assert.equal(R.bosses.length, 3); assert.equal(new Set(R.bosses).size, 3); for (const b of R.bosses) assert(E.BOSSES[b]);
  assert.equal(R.phase, 'floor'); assert(!E.spin(R), 'no spin from the menu');
  const plan = E.floorPlan(R);
  assert.deepEqual(plan.map((p) => p.round), [1, 2, 3, 4]); assert.deepEqual(plan.map((p) => p.target), C.targets[0]); assert.deepEqual(plan.map((p) => p.boss), [null, null, null, R.bosses[0]]);
  // play through floor 1 on a huge score: after the boss the next floor's menu comes up
  let menus = 0;
  for (let g = 0; g < 200 && R.round <= 5 && !R.over; g++) {
    if (R.phase === 'floor') { menus++; if (R.round === 5) break; E.enter(R); }
    else if (R.phase === 'place') { assert.equal(E.bossNow(R) !== null, R.round === 4 && R.char !== 'sheriff' ? true : E.bossNow(R) !== null); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); R.score = 99999; E.spin(R); E.next(R); }
    else if (R.phase === 'shop') E.nextRound(R);
  }
  assert.equal(menus, 2); assert.equal(R.round, 5); assert.equal(R.phase, 'floor'); assert.equal(E.floorPlan(R)[3].boss, R.bosses[1]);
  assert.equal(R.stats.sum.bossesBeaten, 1); assert.equal(R.stats.sum.roundsCleared, 4);
});
t('targets rise through the run, and a boss raises the target', () => {
  const all = Array.from({ length: E.roundsInRun() }, (_, k) => E.targetOf(k + 1));
  for (let k = 1; k < all.length; k++) assert(all[k] > all[k - 1]);
  for (const f of C.targets) assert(f[3] - f[2] > f[2] - f[1], 'the boss step is the biggest on its floor');
});
t('boss rules only apply in the boss round', () => {
  const R = withHand(['evens']); R.bosses[0] = 'outside'; E.place(R, 900, 'red');
  assert.equal(E.bossNow(R), null); assert.equal(E.scoreAt(R, idx(R, 16)).won, 10);
  R.round = 4; R.char = 'desperado';
  assert.equal(E.bossNow(R), 'outside');
});
t('boss 1 and 2: outside bets (Red, Black, Odd, Even) pay half; Dozens pay half', () => {
  let R = underBoss(withHand(['evens', 'evens', 'dozen']), 'outside');
  E.place(R, 900, 'red'); E.place(R, 901, 'even'); E.place(R, 902, 2);
  let s = E.scoreAt(R, idx(R, 16));
  assert.deepEqual(s.hits.map((h) => h.chips), [5, 5, 20]); assert.equal(E.stakes(R, R.hand[0]).lose, 10);
  R = underBoss(withHand(['evens', 'dozen']), 'dozens');
  E.place(R, 900, 'red'); E.place(R, 901, 2);
  s = E.scoreAt(R, idx(R, 16));
  assert.deepEqual(s.hits.map((h) => h.chips), [10, 10]);
});
t('boss 3: a missed Straight or Street eats double from that spin\'s winnings, and still never below 0', () => {
  const R = underBoss(withHand(['straight', 'street', 'dozen']), 'hungry');
  E.place(R, 900, 5); E.place(R, 901, 1); E.place(R, 902, 2);
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.won, 20); assert.equal(s.lost, 40); assert.equal(s.total, 0);
  const R2 = underBoss(withHand(['straight', 'line']), 'hungry'); E.place(R2, 900, 5); E.place(R2, 901, 3);
  assert.equal(E.scoreAt(R2, idx(R2, 16)).net, 50 - 20);
  const R3 = underBoss(withHand(['dozen', 'line']), 'hungry'); E.place(R3, 900, 1); E.place(R3, 901, 3);
  assert.equal(E.scoreAt(R3, idx(R3, 16)).lost, 10, 'other bets lose the plain bet');
});
t('boss 4: chips on 3 or more bets cap the whole spin\'s Mult at 2; three chips on one bet are one bet', () => {
  const R = underBoss(withHand(['evens', 'dozen', 'line']), 'crowd');
  E.place(R, 900, 'red'); E.place(R, 901, 2); E.place(R, 902, 3); mod(R, 0, 'mult', 3);
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.mult, C.bosses.crowd.cap); assert.equal(s.cap, 2); assert.equal(s.total, (10 + 20 + 50) * 2, 'the cap is on the whole spin, not one bet');
  E.unplace(R, 902);
  assert(E.scoreAt(R, idx(R, 16)).mult > 2, 'two bets are not capped');
  const R2 = underBoss(withHand(['evens', 'evens', 'evens']), 'crowd'); E.place(R2, 900, 'red'); E.place(R2, 901, 'red'); E.place(R2, 902, 'red');
  assert.equal(E.scoreAt(R2, idx(R2, 16)).mult, 1 + C.combos.stack.mult); assert.equal(E.scoreAt(R2, idx(R2, 16)).cap, null);
});
t('boss 5: chamber slots fire at x1: Mult and Lucky modifiers do nothing, the others still work', () => {
  const R = underBoss(withHand(['evens']), 'flat');
  E.place(R, 900, 'red'); mod(R, 0, 'mult'); mod(R, 0, 'lucky'); mod(R, 0, 'chips');
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.mult, C.chamber.baseMult); assert.equal(s.slotChips, C.mods.chips.add); assert.equal(s.total, 10 + C.mods.chips.add);
  R.round = 3;
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, (1 + C.mods.mult.add) * C.mods.lucky.times);
});
t('boss 6: a zero you have no chip on locks your chips for one spin: they take a spot and score nothing', () => {
  const R = underBoss(withHand(['evens', 'dozen']), 'lock'); R.pouch = R.hand.slice();
  E.place(R, 900, 'red'); E.place(R, 901, 2);
  const r = E.spin(R, idx(R, '0'));
  assert.equal(r.total, 0); assert.equal(r.locked, 2); assert.deepEqual(R.held.map((h) => [h.chip.id, h.where, h.locked]), [[900, 'red', true], [901, 2, true]]);
  E.next(R); conserved(R, [900, 901]);
  assert.equal(R.hand.length, 0); assert.equal(E.room(R), C.place - 2);
  const r2 = E.spin(R, idx(R, 16)); // locked chips alone can be spun, and a spot they would cover scores nothing
  assert(r2); assert.equal(r2.total, 0); assert.equal(R.held.length, 0);
  E.next(R); conserved(R, [900, 901]); assert.equal(R.hand.length, 2);
  // a chip on the zero wins, and nothing is locked
  const R2 = underBoss(withHand(['straight', 'evens']), 'lock'); E.place(R2, 900, '0'); E.place(R2, 901, 'red');
  const w = E.spin(R2, idx(R2, '0')); assert.equal(w.total, 340); assert.equal(w.locked, 0);
  // clearing the round frees locked chips
  const R3 = underBoss(withHand(['evens']), 'lock'); E.place(R3, 900, 'red'); R3.score = 99999; E.spin(R3, idx(R3, '00')); assert.equal(R3.held.length, 1); E.next(R3); assert.equal(R3.phase, 'shop'); assert.equal(R3.held.length, 0);
});
t('every boss has a rule in the table and text built from its numbers', () => {
  assert.equal(Object.keys(E.BOSSES).length, 6);
  for (const b in E.BOSSES) { assert(C.bosses[b]); assert(E.bossText(b).length > 10); }
  assert.equal(E.bossText('outside'), 'Red, Black, Odd and Even bets pay half.');
  assert.equal(E.bossText('dozens'), 'Dozen and Column bets pay half.');
  const was = [C.bosses.crowd.cap, C.bosses.crowd.bets, C.bosses.hungry.loses];
  try { C.bosses.crowd.cap = 4; C.bosses.crowd.bets = 2; C.bosses.hungry.loses = 3; assert.match(E.bossText('crowd'), /2 or more different bets.*over 4/); assert.match(E.bossText('hungry'), /triple/); } finally { [C.bosses.crowd.cap, C.bosses.crowd.bets, C.bosses.hungry.loses] = was; }
});
t('clearing the last boss wins the run', () => {
  const R = withHand(['evens']); R.round = E.roundsInRun(); E.place(R, 900, 'red'); R.score = 1e6; E.spin(R, idx(R, 16)); E.next(R);
  assert.equal(R.over, 'won'); assert.equal(R.phase, 'over'); assert.equal(R.stats.sum.bossesBeaten, 1);
});

/* ---------- the chamber ---------- */
t('the chamber fires in order and keeps turning across rounds', () => {
  const R = E.newRun(); E.enter(R);
  R.chamber.forEach((s, i) => { for (let k = 0; k < i; k++) if (s.mods.length < 3) s.mods.push({ id: 'mult', n: i }); });
  const fired = [];
  for (let g = 0; g < 9; g++) { E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); const r = E.spin(R); fired.push(r.slot); R.score = g === 6 ? 99999 : 0; E.next(R); if (R.phase === 'shop') E.nextRound(R); }
  assert.deepEqual(fired, [0, 1, 2, 3, 4, 5, 0, 1, 2]);
  assert.equal(R.round, 2);
});
t('a slot holds up to 3 modifiers, any of them stack, and a rare one counts double', () => {
  const R = E.newRun(); shelf(R, { cat: 'mod', mod: 'mult', n: 1, cost: 3 }, { cat: 'mod', mod: 'mult', n: 1, cost: 3 }, { cat: 'mod', mod: 'mult', n: 2, tier: 'rare', cost: 6 }, { cat: 'mod', mod: 'chips', n: 1, cost: 2 });
  assert(!E.buy(R, 0, {}), 'you pick the slot'); assert(!E.buy(R, 0, { s: 9 })); assert.equal(R.cash, 50);
  assert(E.buy(R, 0, { s: 2 })); assert(E.buy(R, 1, { s: 2 })); assert(E.buy(R, 2, { s: 2 }));
  assert.equal(R.chamber[2].mods.length, C.chamber.maxMods); assert.deepEqual(E.slotCount(R, 2), { mult: 4 }); assert.equal(E.slotMult(R, 2), 1 + 4 * C.mods.mult.add);
  assert(!E.buy(R, 3, { s: 2 }), 'a full slot is refused'); assert.equal(R.cash, 50 - 3 - 3 - 6);
  assert(E.buy(R, 3, { s: 0 })); assert.equal(E.slotRoom(R, 0), 2);
});
t('Mult, Chips and Cash modifiers: Mult always, Chips and Cash only if a chip hits', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'mult'); mod(R, 0, 'chips'); mod(R, 0, 'cash');
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.slotMult, 1 + C.mods.mult.add); assert.equal(s.chips, 10 + C.mods.chips.add); assert.equal(s.cash, C.mods.cash.add); assert.equal(s.total, (10 + C.mods.chips.add) * (1 + C.mods.mult.add));
  const m = E.scoreAt(R, idx(R, 17));
  assert.equal(m.total, 0); assert.equal(m.cash, 0); assert.equal(m.slotChips, 0);
  const cash = R.cash; E.spin(R, idx(R, 16)); assert.equal(R.cash, cash + C.mods.cash.add);
  // the modifiers belong to the slot: the next slot fires plain
  R.score = 0; E.next(R); R.hand = [{ id: 950, type: 'evens', ability: null, paid: null }]; E.place(R, 950, 'red');
  assert.equal(E.scoreAt(R, idx(R, 16)).total, 10);
});
t('Bounce: if nothing hits, the ball rolls once more per Bounce; a hit stops it, and the pocket it bounced off pays nothing', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'bounce'); R.wheel[idx(R, 17)].cash = 5;
  const cash = R.cash, r = E.spin(R, [idx(R, 17), idx(R, 16), idx(R, 18)]);
  assert.deepEqual(r.balls[0].missed, [17]); assert.equal(r.balls[0].pocket.num, 16); assert.equal(r.total, 10); assert.equal(R.cash, cash);
  const R2 = withHand(['evens']); E.place(R2, 900, 'red'); mod(R2, 0, 'bounce', 2);
  const r2 = E.spin(R2, [idx(R2, 17), idx(R2, 15), idx(R2, 13), idx(R2, 16)]);
  assert.deepEqual(r2.balls[0].missed, [17, 15]); assert.equal(r2.balls[0].pocket.num, 13); assert.equal(r2.total, 0);
  const R3 = withHand(['evens']); E.place(R3, 900, 'red'); mod(R3, 0, 'bounce');
  assert.deepEqual(E.spin(R3, [idx(R3, 16), idx(R3, 17)]).balls[0].missed, [], 'a hit does not bounce');
});
t('Split Shot: one extra ball per copy; each ball scores on its own, a miss counts for nothing, hits add up', () => {
  const R = withHand(['dozen', 'evens']); E.place(R, 900, 2); E.place(R, 901, 'black'); mod(R, 0, 'split');
  assert.equal(E.ballsOf(R, 0), 2);
  const r = E.spin(R, [idx(R, 16), idx(R, 1)]); // ball 1: Dozen hits, Black misses: 20 - 10. ball 2: both miss: nothing
  assert.equal(r.balls.length, 2); assert.deepEqual(r.balls.map((b) => b.total), [10, 0]); assert.equal(r.total, 10);
  const R2 = withHand(['dozen']); E.place(R2, 900, 2); mod(R2, 0, 'split', 2); mod(R2, 0, 'mult');
  const r2 = E.spin(R2, [idx(R2, 16), idx(R2, 17), idx(R2, 1)]);
  assert.equal(r2.balls.length, 3); assert.equal(r2.total, 20 * 3 + 20 * 3 + 0); assert.equal(R2.score, 120);
});
t('Split Shot with Bounce re-rolls each ball that missed; a zero\'s lock needs every ball on a zero', () => {
  const R = withHand(['dozen']); E.place(R, 900, 2); mod(R, 0, 'split'); mod(R, 0, 'bounce');
  const r = E.spin(R, [idx(R, 16), idx(R, 1), idx(R, 17)]); // ball 1 hits at once (no bounce). ball 2 misses on 1, bounces, hits 17
  assert.deepEqual(r.balls.map((b) => b.missed), [[], [1]]); assert.equal(r.total, 40);
  const L = underBoss(withHand(['evens']), 'lock'); E.place(L, 900, 'red'); mod(L, 0, 'split');
  assert.equal(E.spin(L, [idx(L, '0'), idx(L, 17)]).locked, 0, 'one ball off the zeros: no lock');
  const L2 = underBoss(withHand(['evens']), 'lock'); E.place(L2, 900, 'red'); mod(L2, 0, 'split');
  assert.equal(E.spin(L2, [idx(L2, '0'), idx(L2, '00')]).locked, 1);
  const L3 = underBoss(withHand(['evens']), 'lock'); E.place(L3, 900, 'red'); mod(L3, 0, 'split');
  assert.equal(E.spin(L3, [idx(L3, '0'), idx(L3, 16)]).locked, 0, 'a hit on the other ball: no lock');
});
t('Lucky modifier: on a hit, Mult doubles, and copies add (x2, x3), never multiply', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'mult'); mod(R, 0, 'lucky');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, (1 + C.mods.mult.add) * 2); assert.equal(E.scoreAt(R, idx(R, 16)).total, 10 * 6);
  mod(R, 0, 'lucky');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, (1 + C.mods.mult.add) * 3);
  R.chamber[0].mods = [{ id: 'lucky', n: 2 }, { id: 'lucky', n: 2 }, { id: 'lucky', n: 2 }]; // three rare ones: x7, not x64
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 * 7);
});
t('moving a modifier costs its price, needs room, and only happens in the shop', () => {
  const R = E.newRun(); mod(R, 0, 'mult'); mod(R, 0, 'chips'); for (let k = 0; k < 3; k++) mod(R, 1, 'cash');
  assert(!E.moveMod(R, 0, 0, 2), 'not outside the shop');
  R.phase = 'shop'; R.cash = C.shop.move * 2 + 1;
  assert(!E.moveMod(R, 0, 0, 1), 'no room'); assert(!E.moveMod(R, 0, 0, 0)); assert(!E.moveMod(R, 0, 5, 2)); assert.equal(R.cash, C.shop.move * 2 + 1);
  assert(E.moveMod(R, 0, 0, 2)); assert.deepEqual(R.chamber[2].mods, [{ id: 'mult', n: 1 }]); assert.deepEqual(R.chamber[0].mods, [{ id: 'chips', n: 1 }]); assert.equal(R.cash, C.shop.move + 1);
  assert(E.moveMod(R, 0, 0, 2)); assert(!E.moveMod(R, 2, 0, 0), 'not enough cash'); assert.equal(R.cash, 1);
});

/* ---------- the pouch: combos, abilities, selling ---------- */
t('combos: Pair, Nest, Bullseye and Stack add Mult only when every bet in them hits', () => {
  // Pair: a Color and a Dozen
  let R = withHand(['evens', 'dozen']); E.place(R, 900, 'red'); E.place(R, 901, 2);
  let s = E.scoreAt(R, idx(R, 16));
  assert.deepEqual(s.combos, [{ id: 'pair', mult: C.combos.pair.mult }]); assert.equal(s.total, 30 * (1 + C.combos.pair.mult));
  assert.equal(E.scoreAt(R, idx(R, 17)).comboMult, 0, 'only the Dozen hit'); assert.equal(E.scoreAt(R, idx(R, 1)).comboMult, 0, 'only the Color hit');
  // Nest: a Straight inside a Street
  R = withHand(['straight', 'street']); E.place(R, 900, 16); E.place(R, 901, 6);
  s = E.scoreAt(R, idx(R, 16)); assert.deepEqual(s.combos.map((c) => c.id), ['nest']); assert.equal(s.total, (350 + 110) * (1 + C.combos.nest.mult));
  assert.equal(E.scoreAt(R, idx(R, 17)).comboMult, 0);
  // Bullseye: a Straight inside a Street inside a Line; it is one combo, not a Nest as well
  R = withHand(['straight', 'street', 'line']); E.place(R, 900, 16); E.place(R, 901, 6); E.place(R, 902, 3);
  s = E.scoreAt(R, idx(R, 16)); assert.deepEqual(s.combos.map((c) => c.id), ['bullseye']); assert.equal(s.mult, 1 + C.combos.bullseye.mult); assert.equal(s.total, (350 + 110 + 50) * 7);
  // Stack: 3 chips on one bet
  R = withHand(['evens', 'evens', 'evens']); E.place(R, 900, 'red'); E.place(R, 901, 'red'); E.place(R, 902, 'red');
  s = E.scoreAt(R, idx(R, 16)); assert.deepEqual(s.combos.map((c) => c.id), ['stack']); assert.equal(s.total, 30 * (1 + C.combos.stack.mult));
  assert.equal(E.scoreAt(R, idx(R, 17)).total, 0);
  E.unplace(R, 902); E.place(R, 902, 'black');
  assert.equal(E.scoreAt(R, idx(R, 16)).comboMult, 0, 'two on a bet is not a Stack');
  assert.deepEqual(E.bestCombo(R), []);
});
t('combo words come from the shapes and the numbers', () => {
  assert.equal(E.say.comboRule('pair'), '+1 Mult when an Even Money chip and a Dozen chip both hit.');
  assert.equal(E.say.comboRule('bullseye'), '+6 Mult when a Straight chip, a Street chip and a Line chip all hit.');
  assert.equal(E.say.comboRule('stack'), '+2 Mult when a bet with 3 chips on it hits.');
  const was = C.combos.nest.mult; try { C.combos.nest.mult = 9; assert.match(E.say.comboRule('nest'), /\+9 Mult/); } finally { C.combos.nest.mult = was; }
});
t('chip abilities: Lucky adds Mult, Heavy doubles the bet, Golden pays cash, each only for its own chip', () => {
  let R = withHand(['evens', 'dozen']); R.hand[0].ability = 'charm'; E.place(R, 900, 'red'); E.place(R, 901, 1);
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 + C.abilities.charm.mult); assert.equal(E.scoreAt(R, idx(R, 2)).abilityMult, 0, 'the Charm chip missed');
  R = withHand(['dozen']); R.hand[0].ability = 'heavy'; E.place(R, 900, 2);
  assert.deepEqual(E.stakes(R, R.hand[0]), { bet: 20, win: 40, lose: 20 }); assert.equal(E.scoreAt(R, idx(R, 16)).total, 40); assert.equal(E.scoreAt(R, idx(R, 1)).lost, 20);
  R = withHand(['evens']); R.hand[0].ability = 'golden'; E.place(R, 900, 'red');
  const cash = R.cash; E.spin(R, idx(R, 16)); assert.equal(R.cash, cash + C.abilities.golden.cash);
  R = withHand(['evens']); R.hand[0].ability = 'golden'; E.place(R, 900, 'red'); E.spin(R, idx(R, 17)); assert.equal(R.cash, cash);
});
t('Sticky: a chip that misses stays on the table for the next spin, bets again, and takes no spot', () => {
  const R = withHand(['dozen', 'evens', 'evens', 'evens']); R.pouch = R.hand.slice(); R.hand[0].ability = 'sticky';
  E.place(R, 900, 2); E.place(R, 901, 'red');
  const r = E.spin(R, idx(R, 1)); assert.equal(r.kept, 1); assert.deepEqual(R.held.map((h) => [h.chip.id, h.where, h.locked]), [[900, 2, false]]);
  E.next(R); conserved(R, [900, 901, 902, 903]);
  assert.equal(E.room(R), C.place); assert(!R.hand.some((c) => c.id === 900));
  assert.equal(E.scoreAt(R, idx(R, 16)).won, 20, 'it bets again with nothing new placed');
  const r2 = E.spin(R, idx(R, 16)); assert.equal(r2.total, 20); assert.equal(R.held.length, 0, 'a hit takes it off the table');
  E.next(R); conserved(R, [900, 901, 902, 903]);
});
t('Homing: a chip that hits comes back to your hand next spin', () => {
  const R = withHand(['dozen', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens']); R.pouch = R.hand.slice(); R.draw = R.hand.splice(5); R.hand[0].ability = 'homing';
  E.place(R, 900, 2); E.spin(R, idx(R, 16)); assert.equal(R.back.length, 1);
  E.next(R); assert(R.hand.some((c) => c.id === 900)); assert.equal(R.hand.length, C.hand); conserved(R, R.pouch.map((c) => c.id));
  E.place(R, 900, 2); E.spin(R, idx(R, 1)); assert.equal(R.back.length, 0, 'a miss does not come back');
});
t('an ability goes on a chip with none: one per chip', () => {
  const R = E.newRun(); shelf(R, { cat: 'ability', ability: 'charm', cost: 3 }, { cat: 'ability', ability: 'golden', cost: 2 });
  const c = R.pouch[0];
  assert(!E.buy(R, 0, {})); assert(E.buy(R, 0, { id: c.id })); assert.equal(c.ability, 'charm');
  assert(!E.buy(R, 1, { id: c.id }), 'a chip holds one ability'); assert.equal(R.cash, 47);
  assert(E.buy(R, 1, { id: R.pouch[1].id }));
  for (const a in E.ABILITIES) { assert(C.abilities[a]); assert(E.abilityText(a).length > 10); }
});
t('selling: half what the chip cost, rounded down; a starting chip sells for $1; never below 5 chips', () => {
  const R = E.newRun({ char: 'sheriff' }); shelf(R, { cat: 'chip', type: 'street', ability: null, cost: 5 });
  assert(E.buy(R, 0)); const c = R.pouch[R.pouch.length - 1];
  assert.equal(E.sellPrice(c), 2); assert.equal(E.sellPrice(R.pouch[0]), C.sell.starting);
  const cash = R.cash; assert(E.sell(R, c.id)); assert.equal(R.cash, cash + 2); assert.equal(R.pouch.length, 6);
  assert(E.sell(R, R.pouch[0].id)); assert.equal(R.cash, cash + 3); assert.equal(R.pouch.length, C.shop.minPouch);
  assert(!E.sell(R, R.pouch[0].id), 'the pouch minimum holds'); assert(!E.canSell(R)); assert(!E.sell(R, 12345));
  R.phase = 'place'; R.pouch.push({ id: 77, type: 'evens', ability: null, paid: 2 }); assert(!E.sell(R, 77), 'only in the shop');
});

/* ---------- the shop ---------- */
t('a fresh shop: 3 on the main shelf, 2 on the chamber shelf, 2 bundles; every offer has a cost, text and the picks it needs', () => {
  E.setRandom(E.seeded(8));
  const R = E.newRun({ profile: FULL() }); R.phase = 'result'; R.score = 1e6; E.next(R);
  for (let g = 0; g < 80; g++) {
    R.cash = 5;
    assert.deepEqual(Object.keys(C.shelves).map((s) => R.offers.filter((o) => o.shelf === s).length), [3, 2, 2]);
    for (const o of R.offers) { assert(o.cost > 0); const x = E.offerText(o); assert(x.name && x.line && !/undefined|NaN/.test(x.name + x.kind + x.line)); assert(Array.isArray(E.asks(o))); assert(C.offers[o.cat].shelf === o.shelf); }
    assert(R.offers.filter((o) => o.shelf === 'chamber').every((o) => o.cat === 'mod')); assert(R.offers.filter((o) => o.shelf === 'bundles').every((o) => o.cat === 'bundle'));
    const keep = JSON.stringify(R.offers.filter((o) => o.shelf !== 'main'));
    assert(E.reroll(R)); assert.equal(R.cash, 5 - C.shop.reroll); assert.equal(JSON.stringify(R.offers.filter((o) => o.shelf !== 'main')), keep, 'New offers refreshes the main shelf only');
  }
});
t('new offers costs its price and is refused without the cash', () => {
  const R = E.newRun(); R.phase = 'shop'; R.cash = C.shop.reroll; R.offers = [];
  assert(E.reroll(R)); assert.equal(R.cash, 0); assert(!E.reroll(R));
});
t('buying: a pocket replaces one on the wheel and never a zero, a chip goes in the pouch, a bad pick charges nothing', () => {
  const R = E.newRun(); shelf(R, { cat: 'pocket', num: 11, kind: 'mult', amount: 2, cost: 3 }, { cat: 'pocket', num: 7, kind: null, amount: 0, cost: 2 }, { cat: 'chip', type: 'evens', ability: null, cost: 2 }, { cat: 'chip', type: 'line', ability: 'heavy', tier: 'rare', cost: 6 });
  const at = idx(R, 32);
  assert(E.buy(R, 0, { at })); assert.equal(R.wheel[at].num, 11); assert.equal(R.wheel[at].red, false); assert.equal(R.wheel[at].mult, 2); assert.equal(R.wheel.filter((p) => p.num === 11).length, 2); assert.equal(R.cash, 47);
  assert(!E.buy(R, 0, { at }), 'sold'); assert(!E.buy(R, 1, { at: idx(R, '0') }), 'a zero cannot be replaced'); assert(!E.buy(R, 1, { at: 99 })); assert(!E.buy(R, 1, {})); assert.equal(R.cash, 47);
  assert(E.buy(R, 1, { at: 2 })); assert.equal(R.wheel[2].num, 7); assert.equal(R.wheel[2].mult + R.wheel[2].chips + R.wheel[2].cash, 0);
  assert(E.buy(R, 2)); assert(E.buy(R, 3)); assert.deepEqual(R.pouch.slice(-2).map((c) => [c.type, c.ability, c.paid]), [['evens', null, 2], ['line', 'heavy', 6]]);
  assert.equal(R.wheel.length, 38); assert.equal(R.cash, 50 - 3 - 2 - 2 - 6);
  R.cash = 1; R.offers.push({ cat: 'chip', type: 'dozen', ability: null, cost: 3, sold: false, tier: 'common' }); assert(!E.buy(R, 4), 'not enough cash'); assert.equal(R.cash, 1);
});
t('pocket bonuses: Mult adds to the spin, Chips and Cash pay only on a hit', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red');
  R.wheel[idx(R, 16)].mult = 2; R.wheel[idx(R, 16)].chips = 30; R.wheel[idx(R, 16)].cash = 2; R.wheel[idx(R, 17)].chips = 30; R.wheel[idx(R, 17)].cash = 2;
  const s = E.scoreAt(R, idx(R, 16)); assert.equal(s.total, (10 + 30) * 3); assert.equal(s.cash, 2);
  const m = E.scoreAt(R, idx(R, 17)); assert.equal(m.total, 0); assert.equal(m.cash, 0);
});
t('rarity is strength: a rare pocket carries double, a rare modifier counts double, a rare chip comes with an ability', () => {
  E.setRandom(E.seeded(21));
  const R = E.newRun({ profile: FULL() }); R.phase = 'shop'; R.round = 12; const seen = {};
  for (let g = 0; g < 400; g++) { R.offers = null; R.cash = 99; E.reroll(R); R.phase = 'result'; R.score = 1e6; R.round = 11; E.next(R); for (const o of R.offers) (seen[o.cat + ':' + o.tier] = seen[o.cat + ':' + o.tier] || []).push(o); }
  for (const o of seen['pocket:rare']) { assert(o.kind); assert.equal(o.amount, C.kinds[o.kind].add * C.tiers.strength); assert.equal(o.cost, C.offers.pocket.cost.rare); assert(E.offerText(o).kind.includes(String(o.amount))); }
  for (const o of seen['pocket:common']) assert.equal(o.amount, o.kind ? C.kinds[o.kind].add : 0);
  for (const o of seen['mod:rare']) { assert.equal(o.n, C.tiers.strength); assert.equal(o.cost, C.mods[o.mod].cost * C.offers.mod.rareCost); }
  for (const o of seen['mod:common']) { assert.equal(o.n, 1); assert.equal(o.cost, C.mods[o.mod].cost); }
  for (const o of seen['chip:rare']) { assert(E.ABILITIES[o.ability]); assert.equal(o.cost, C.types[o.type].cost + C.offers.chip.rareExtra); }
  for (const o of seen['chip:common']) { assert.equal(o.ability, null); assert.equal(o.cost, C.types[o.type].cost); }
  assert(seen['chip:common'].some((o) => o.type === 'evens'), 'Odd/Even chips are sold');
  assert.equal(E.modText('mult', 2), '+' + C.mods.mult.add * 2 + ' Mult on this slot\'s spins.');
});
t('rarity odds: rare starts at its base and grows each round', () => {
  const T = C.tiers, N = 40000;
  for (const round of [1, 12]) {
    E.setRandom(E.seeded(11)); const R = E.newRun(); R.round = round; let rare = 0;
    for (let g = 0; g < N; g++) { const o = { cat: 'mod' }; E.OFFERS.mod.roll(R, o); if (o.tier === 'rare') rare++; }
    const want = T.rareBase + T.rarePerRound * (round - 1);
    assert(Math.abs(rare / N - want) < 0.01, 'round ' + round + ': rare ' + rare / N + ' want ' + want);
  }
});
t('bundles: hidden until you pay to open; a bundle is pick 1 of 3, a rare bundle pick 2 of 5, one kind of item each', () => {
  E.setRandom(E.seeded(31));
  const R = E.newRun({ profile: FULL() }), kinds = new Set();
  for (let g = 0; g < 300; g++) {
    const o = { cat: 'bundle', shelf: 'bundles', sold: false }; E.OFFERS.bundle.roll(R, o); kinds.add(o.of);
    const B = C.offers.bundle[o.tier];
    assert.equal(o.items.length, B.choices); assert.equal(o.picks, B.pick); assert.equal(o.cost, B.cost); assert(o.items.every((it) => it.cat === o.of));
    const x = E.offerText(o); assert(!o.items.some((it) => x.name.includes(E.offerText(it).name) || x.line.includes(E.offerText(it).name)), 'the shelf text gives nothing away');
  }
  assert.deepEqual([...kinds].sort(), ['ability', 'chip', 'mod', 'pocket']);
  assert.deepEqual([C.offers.bundle.common.choices, C.offers.bundle.common.pick, C.offers.bundle.rare.choices, C.offers.bundle.rare.pick], [3, 1, 5, 2]);
});
t('bundles: opening pays, then you must take your picks before the round starts; a rare bundle gives two', () => {
  const item = (mod) => ({ cat: 'mod', tier: 'common', mod, n: 1, cost: 3 });
  const R = E.newRun(); shelf(R, { cat: 'bundle', shelf: 'bundles', of: 'mod', tier: 'rare', cost: 8, picks: 2, taken: [], items: [item('mult'), item('chips'), item('cash'), item('bounce'), item('split')] }, { cat: 'bundle', shelf: 'bundles', of: 'chip', tier: 'common', cost: 4, picks: 1, taken: [], items: [{ cat: 'chip', type: 'line', ability: null, cost: 4 }, { cat: 'chip', type: 'dozen', ability: null, cost: 3 }, { cat: 'chip', type: 'evens', ability: null, cost: 2 }] });
  assert.deepEqual(E.asks(R.offers[0]), ['item']); assert.deepEqual(E.asks(R.offers[0], { item: 1 }), ['item', 'slot']); assert.deepEqual(E.asks(R.offers[1], { item: 0 }), ['item']);
  assert.equal(E.opened(R), -1); assert(E.open(R, 0)); assert.equal(R.cash, 42); assert(!E.open(R, 0), 'already open'); assert.equal(E.opened(R), 0);
  assert(!E.nextRound(R), 'an opened bundle must be used first');
  assert(!E.buy(R, 0, { item: 9, s: 0 })); assert(!E.buy(R, 0, { item: 1 }), 'the item still needs its slot');
  assert(E.buy(R, 0, { item: 1, s: 3 })); assert.equal(R.cash, 42, 'paid once, on opening'); assert(!R.offers[0].sold); assert(!E.nextRound(R));
  assert(!E.buy(R, 0, { item: 1, s: 3 }), 'the same item twice');
  assert(E.buy(R, 0, { item: 4, s: 3 })); assert(R.offers[0].sold); assert.deepEqual(R.chamber[3].mods.map((m) => m.id), ['chips', 'split']); assert.equal(E.opened(R), -1);
  assert(E.buy(R, 1, { item: 0 }), 'buy opens and picks in one step for bots'); assert.equal(R.cash, 38); assert(R.offers[1].sold); assert.equal(R.pouch[R.pouch.length - 1].type, 'line');
  assert(E.nextRound(R));
});
t('a bundle cannot be opened when there is no room for its picks', () => {
  const R = E.newRun(); const item = { cat: 'mod', tier: 'common', mod: 'mult', n: 1, cost: 3 };
  shelf(R, { cat: 'bundle', shelf: 'bundles', of: 'mod', tier: 'rare', cost: 8, picks: 2, taken: [], items: [item, item, item, item, item] }, { cat: 'mod', mod: 'mult', n: 1, cost: 3 });
  R.chamber.forEach((s) => { while (s.mods.length < 3) s.mods.push({ id: 'cash', n: 1 }); });
  assert(!E.usable(R, R.offers[0])); assert(!E.usable(R, R.offers[1])); assert(!E.open(R, 0)); assert.equal(R.cash, 50);
  R.chamber[0].mods.pop(); assert(!E.usable(R, R.offers[0]), 'room for one, the bundle gives two'); assert(E.usable(R, R.offers[1]));
  R.chamber[1].mods.pop(); assert(E.usable(R, R.offers[0])); assert(E.open(R, 0));
});
t('shop actions are refused outside the shop, and spins outside the table', () => {
  const R = withHand(['evens']); R.offers = [{ cat: 'chip', type: 'evens', ability: null, cost: 2, sold: false, tier: 'common' }]; R.cash = 50; mod(R, 0, 'mult');
  assert(!E.buy(R, 0)); assert(!E.reroll(R)); assert(!E.sell(R, R.pouch[0].id)); assert(!E.moveMod(R, 0, 0, 1)); assert(!E.nextRound(R)); assert(!E.open(R, 0)); assert.equal(R.cash, 50);
  assert(!E.spin(R), 'no chip down'); assert(!E.next(R));
  R.phase = 'shop'; assert(!E.spin(R)); assert(!E.place(R, 900, 'red')); assert(!E.enter(R)); assert(!E.act(R, { s: 2 }));
});

/* ---------- characters ---------- */
t('a run starts as the Sheriff or the Desperado; the Sharpshooter and the Quick Hand are locked until unlocked', () => {
  assert.deepEqual(Object.keys(E.CHARS), ['sheriff', 'desperado', 'sharpshooter', 'quickhand']);
  const P = E.newProfile();
  assert.deepEqual(Object.keys(E.CHARS).filter((c) => E.openWith(P.unlocked, 'char', c)), ['sheriff', 'desperado']);
  assert.equal(E.newRun({ char: 'desperado', profile: P }).char, 'desperado');
  assert.equal(E.newRun({ char: 'sharpshooter', profile: P }).char, 'sheriff', 'a locked character falls back');
  assert.equal(E.newRun({ char: 'quickhand', profile: FULL() }).char, 'quickhand');
  assert.equal(C.unlocks.sharpshooter.stat, 'wins'); assert.equal(C.unlocks.quickhand.stat, 'wins');
  for (const c in E.CHARS) { assert(C.chars[c].name); assert(E.charText(c).length > 10); }
});
t('the Sheriff: the first spin of every round gets +3 Mult, and the boss rule never touches it', () => {
  const R = withHand(['evens'], { char: 'sheriff' }); E.place(R, 900, 'red');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 + C.chars.sheriff.mult); assert.equal(E.scoreAt(R, idx(R, 16)).heroMult, 3);
  E.spin(R, idx(R, 16)); assert.equal(R.score, 40); E.next(R);
  R.hand = [{ id: 950, type: 'evens', ability: null, paid: null }]; E.place(R, 950, 'red');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1, 'only the first spin');
  const B = underBoss(withHand(['evens'], { char: 'sheriff' }), 'outside'); E.place(B, 900, 'red');
  assert.equal(E.bossNow(B), null); assert.equal(E.scoreAt(B, idx(B, 16)).total, 10 * 4);
  E.spin(B, idx(B, 17)); E.next(B); B.hand = [{ id: 950, type: 'evens', ability: null, paid: null }]; E.place(B, 950, 'red');
  assert.equal(E.bossNow(B), 'outside'); assert.equal(E.scoreAt(B, idx(B, 16)).total, 5);
});
t('the Desperado: can sell down to 3 chips, and every chip under 6 in the pouch gives +1 Mult', () => {
  const R = E.newRun({ char: 'desperado' }); R.phase = 'shop';
  assert.equal(E.minPouch(R), 3); assert.equal(E.minPouch(E.newRun({ char: 'sheriff' })), C.shop.minPouch);
  for (let k = 0; k < 3; k++) assert(E.sell(R, R.pouch[R.pouch.length - 1].id));
  assert(!E.sell(R, R.pouch[0].id)); assert.equal(R.pouch.length, 3);
  E.nextRound(R); for (const c of R.hand) E.place(R, c.id, 'red');
  const s = E.scoreAt(R, idx(R, 16)); assert.equal(s.heroMult, 3); assert.equal(s.mult, 1 + 3 + C.combos.stack.mult);
  const R6 = withHand(['evens'], { char: 'desperado' }); E.place(R6, 900, 'red'); assert.equal(E.scoreAt(R6, idx(R6, 16)).heroMult, 0, '6 chips: nothing');
  R6.pouch.pop(); assert.equal(E.scoreAt(R6, idx(R6, 16)).heroMult, 1);
});
t('the Sharpshooter: once a round, pick which slot fires next', () => {
  const R = withHand(['evens'], { char: 'sharpshooter' }); R.pouch = R.hand.slice(); mod(R, 4, 'mult');
  assert.equal(E.canAct(R), 'slot'); assert(!E.act(R, { s: 0 }), 'the slot that is up anyway'); assert(!E.act(R, { s: 9 })); assert(!E.act(R));
  assert(E.act(R, { s: 4 })); assert.equal(R.slot, 4); assert.equal(E.canAct(R), null); assert(!E.act(R, { s: 2 }), 'once a round');
  E.place(R, 900, 'red'); const r = E.spin(R, idx(R, 16)); assert.equal(r.slot, 4); assert.equal(r.total, 30); assert.equal(R.slot, 5, 'the chamber carries on from there');
  R.score = 99999; E.next(R); E.nextRound(R); assert.equal(E.canAct(R), 'slot', 'again next round');
  assert.equal(E.canAct(withHand(['evens'], { char: 'sheriff' })), null);
});
t('the Quick Hand: draws one extra chip each spin', () => {
  const R = E.newRun({ char: 'quickhand', profile: FULL() }); E.enter(R);
  assert.equal(E.handSize(R), C.hand + C.chars.quickhand.extra); assert.equal(R.hand.length, 6); assert.equal(E.room(R), C.place);
  const S = E.newRun({ char: 'sheriff' }); E.enter(S); assert.equal(S.hand.length, C.hand);
});

/* ---------- unlocks between runs ---------- */
t('a first run\'s shop only holds what is unlocked; unlocks add items to the pool', () => {
  const locked = Object.values(C.unlocks).filter((u) => ['type', 'mod', 'ability'].includes(u.kind));
  assert(locked.length >= 5);
  for (const prof of [E.newProfile(), FULL()]) {
    E.setRandom(E.seeded(17)); const R = E.newRun({ profile: prof }), seen = new Set();
    for (let g = 0; g < 600; g++) { R.offers = null; R.phase = 'result'; R.score = 1e6; R.round = 3; E.next(R); const walk = (o) => { if (o.type) seen.add('type:' + o.type); if (o.mod) seen.add('mod:' + o.mod); if (o.ability) seen.add('ability:' + o.ability); (o.items || []).forEach(walk); }; R.offers.forEach(walk); }
    for (const u of locked) assert.equal(seen.has(u.kind + ':' + u.id), prof.unlocked.length > 0, u.kind + ' ' + u.id);
    for (const k of ['type:evens', 'type:dozen', 'mod:mult', 'ability:charm']) assert(seen.has(k), k + ' is there from the first run');
  }
});
t('progress is banked once per run: sums add up across runs, an acute goal needs one big moment', () => {
  const P = E.newProfile(), R = E.newRun();
  assert.deepEqual(E.bank(P, R, 'a'), [], 'a run in progress banks nothing'); assert.equal(P.banked, null);
  R.over = 'lost'; R.stats.sum.roundsCleared = 3; R.stats.max.bestSpin = C.unlocks.luckyMod.at - 1;
  assert.deepEqual(E.bank(P, R, 'a'), ['bounce', 'street'], 'a first run opens something'); assert.deepEqual(E.bank(P, R, 'a'), [], 'the same run twice'); assert.equal(P.sum.roundsCleared, 3); assert.equal(P.sum.runs, 1);
  assert.deepEqual(E.progress(P, 'quad'), { have: 3, need: C.unlocks.quad.at });
  const R2 = E.newRun(); R2.over = 'lost'; R2.stats.sum.roundsCleared = 2; R2.stats.max.bestSpin = C.unlocks.luckyMod.at - 1;
  const got = E.bank(P, R2, 'b');
  assert(got.includes('quad'), 'cumulative: 3 + 2 rounds'); assert(!got.includes('luckyMod'), 'acute: two near misses do not add up');
  const R3 = E.newRun({ profile: P }); assert(E.has(R3, 'type', 'quad')); assert(!E.has(R3, 'type', 'straight')); assert(E.has(R3, 'type', 'evens')); assert(E.has(R3, 'type', 'column'), 'Column is there from the first run');
  R3.over = 'lost'; R3.stats.max.bestSpin = C.unlocks.luckyMod.at;
  assert.deepEqual(E.bank(P, R3, 'c'), ['luckyMod']); assert.deepEqual(E.bank(P, E.newRun(), 'd'), []);
  assert(E.canLoadProfile(JSON.parse(JSON.stringify(P)))); assert(!E.canLoadProfile({ v: 0, unlocked: [] })); assert(!E.canLoadProfile(null));
});
t('winning unlocks the Sharpshooter, then the Quick Hand, and a harder challenge each time you win the hardest you have', () => {
  const P = E.newProfile(), win = (ch) => { const R = E.newRun({ profile: P, challenge: ch }); R.over = 'won'; return E.bank(P, R, 'w' + Math.random()); };
  assert.equal(E.newRun({ profile: P, challenge: 1 }).challenge, 0, 'a locked challenge falls back');
  let got = win(0); assert(got.includes('sharpshooter') && got.includes('hard') && !got.includes('quickhand') && !got.includes('harder'));
  assert.equal(E.newRun({ profile: P, challenge: 1 }).challenge, 1);
  got = win(0); assert.deepEqual(got, ['quickhand'], 'the second win');
  got = win(1); assert.deepEqual(got, ['harder']);
  got = win(2); assert.deepEqual(got, ['hardest']);
  const R = E.newRun({ profile: P, challenge: 3 }); assert.equal(E.target(R), Math.round((C.targets[0][0] * C.challenges[3].targets) / C.targetStep) * C.targetStep); assert(E.targetOf(12, 1) > E.targetOf(12, 0));
});
t('every unlock names something real, has a goal it can count, and reads from its numbers', () => {
  const R = E.newRun();
  for (const u in C.unlocks) {
    const U = C.unlocks[u], tbl = { type: C.types, mod: C.mods, ability: C.abilities, char: C.chars, challenge: C.challenges }[U.kind];
    assert(tbl && tbl[U.id], u + ' gives nothing'); assert(C.stats[U.stat], u + ' has no stat text');
    assert(U.stat in R.stats.sum || U.stat in R.stats.max || ['runs', 'wins', 'bestWin'].includes(U.stat), u + ' counts something no run records');
    const x = E.say.unlock(u); assert(x.name && x.what && x.how && !/undefined|NaN/.test(x.name + x.what + x.how));
  }
  const was = C.unlocks.street.at; try { C.unlocks.street.at = 9; assert.equal(E.say.unlock('street').how, 'Clear 9 rounds in total'); } finally { C.unlocks.street.at = was; }
  assert.equal(E.say.unlock('sharpshooter').how, 'Win a run'); assert.equal(E.say.unlock('hard').name, 'Hard challenge');
});
t('a run counts what unlocks need: spins won, combos, best spin', () => {
  const R = withHand(['evens', 'dozen']); R.pouch = R.hand.slice(); E.place(R, 900, 'red'); E.place(R, 901, 2);
  E.spin(R, idx(R, 16)); assert.deepEqual(R.stats, { sum: { spinsWon: 1, roundsCleared: 0, bossesBeaten: 0, combos: 1 }, max: { bestSpin: 60 } });
  R.score = 0; E.next(R); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); E.spin(R, idx(R, '0')); assert.equal(R.stats.sum.spinsWon, 1); assert.equal(R.stats.max.bestSpin, 60);
});

/* ---------- one place for each kind of thing ---------- */
t('one place: a made-up offer added as a single entry rolls, shows, and buys through the shop', () => {
  E.OFFERS.test = { roll(R, o) { o.cost = 1; }, asks: () => [], ok: () => true, apply(R) { R.cash += 100; }, text: () => ({ name: 'Test', kind: '', line: 'x' }) };
  C.offers.test = { shelf: 'main', weight: 1e9 };
  try { const R = E.newRun(); R.phase = 'result'; R.score = 1e6; E.next(R); const i = R.offers.findIndex((o) => o.cat === 'test'); assert(i >= 0); assert.equal(E.offerText(R.offers[i]).name, 'Test'); const cash = R.cash; assert(E.buy(R, i)); assert.equal(R.cash, cash + 99); } finally { delete E.OFFERS.test; delete C.offers.test; }
});
t('Column, Duo and Quad: real roulette odds; a Column covers every third number; a Dozen and a Column make a Cross', () => {
  assert.deepEqual([C.types.column.odds, C.types.duo.odds, C.types.quad.odds], [2, 17, 8]);
  assert(E.covers('column', 1, 34)); assert(E.covers('column', 3, 36)); assert(!E.covers('column', 1, 35)); assert(!E.covers('column', 1, '0'));
  assert.equal(E.betName('column', 2), 'Column 2'); assert.equal(E.betName('duo', 1), 'Duo 1 and 2'); assert.equal(E.betName('quad', 2), 'Quad 5 to 8');
  const R = withHand(['dozen', 'column']); E.place(R, 900, 1); E.place(R, 901, 1);
  const s = E.scoreAt(R, idx(R, 7)); assert.deepEqual(s.combos, [{ id: 'cross', mult: C.combos.cross.mult }]); assert.equal(s.total, 40 * (1 + C.combos.cross.mult));
});
t('combo previews: a spot shows the combo a chip there adds, and the box says what one more chip could make', () => {
  const R = withHand(['evens', 'evens', 'evens', 'dozen']);
  assert.deepEqual(E.comboHints(R), [], 'no chip down, nothing to build on');
  E.place(R, 900, 'red'); assert.deepEqual(E.comboGain(R, 903, 1), ['pair']); assert.deepEqual(E.comboGain(R, 901, 'red'), [], 'two on Red is not yet a Stack');
  assert.deepEqual(E.comboHints(R).map((h) => E.say.comboHint(h)), ['A Dozen chip makes a Pair if both hit: +1 Mult.']);
  E.place(R, 901, 'red'); assert.deepEqual(E.comboGain(R, 902, 'red'), ['stack']); assert.equal(E.say.comboTag('stack'), 'Stack +2 Mult');
  assert.deepEqual(E.comboHints(R).map((h) => E.say.comboHint(h)), ['1 more chip on Red makes a Stack if it hits: +2 Mult.', 'A Dozen chip makes a Pair if both hit: +1 Mult.']);
  E.place(R, 903, 1); assert.deepEqual(E.comboHints(R), [], 'no room left');
});
t('one place: a made-up bet type added as one CFG entry can be placed, named, scored and bought', () => {
  C.types.sixer = { name: 'Sixer', covers: 4, odds: 8, cost: 4 };
  try {
    assert.equal(E.spots('sixer').length, 9); assert.equal(E.spotName('sixer', 2), '5 to 8'); assert(E.covers('sixer', 2, 7)); assert(!E.covers('sixer', 2, 9));
    const R = withHand(['sixer']); assert(E.place(R, 900, 2)); assert.equal(E.scoreAt(R, idx(R, 7)).total, 80); assert.equal(E.odds(R, 'sixer', 2).n, 4);
    assert.match(E.say.typeLine('sixer'), /Covers 4 numbers. Pays 8 to 1: bet 10, win 80\./);
    const o = { cat: 'chip', type: 'sixer', ability: null, cost: 4, sold: false, tier: 'common' }; assert.equal(E.offerText(o).name, 'Sixer chip');
  } finally { delete C.types.sixer; }
});
t('one place: a made-up modifier, ability, boss, character and combo each work as one entry plus its numbers', () => {
  E.MODS.test = { mult: (k) => 5 * k, text: (k) => 'test ' + k }; C.mods.test = { name: 'Test', color: '#fff', cost: 1 };
  E.ABILITIES.test = { hit: () => ({ mult: 7 }), text: () => 'test' }; C.abilities.test = { name: 'Test', cost: 1 };
  E.BOSSES.test = { pays: () => 3, text: () => 'test' }; C.bosses.test = {};
  E.CHARS.test = { mult: () => 100, text: () => 'test' }; C.chars.test = { name: 'Test' };
  C.combos.test = { name: 'Test', mult: 50, needs: ['dozen', 'dozen'] };
  try {
    let R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'test', 2); assert.equal(E.scoreAt(R, idx(R, 16)).mult, 11); assert.equal(E.modText('test', 2), 'test 2');
    E.setRandom(E.seeded(2)); let seen = false; for (let g = 0; g < 200 && !seen; g++) { const o = { cat: 'mod' }; E.OFFERS.mod.roll(R, o); seen = o.mod === 'test'; } assert(seen, 'it rolls on the chamber shelf');
    R = withHand(['evens']); R.hand[0].ability = 'test'; E.place(R, 900, 'red'); assert.equal(E.scoreAt(R, idx(R, 16)).mult, 8);
    R = underBoss(withHand(['evens']), 'test'); E.place(R, 900, 'red'); assert.equal(E.scoreAt(R, idx(R, 16)).won, 30);
    let got = false; E.setRandom(E.seeded(3)); for (let g = 0; g < 100 && !got; g++) got = E.newRun().bosses.includes('test'); assert(got, 'it is drawn for a floor');
    R = withHand(['evens'], { char: 'test' }); assert.equal(R.char, 'test'); E.place(R, 900, 'red'); assert.equal(E.scoreAt(R, idx(R, 16)).heroMult, 100);
    R = withHand(['dozen', 'dozen']); E.place(R, 900, 2); E.place(R, 901, 2); assert.deepEqual(E.scoreAt(R, idx(R, 16)).combos, [{ id: 'test', mult: 50 }]); assert.equal(E.say.comboRule('test'), '+50 Mult when a Dozen chip and a Dozen chip both hit.');
  } finally { delete E.MODS.test; delete C.mods.test; delete E.ABILITIES.test; delete C.abilities.test; delete E.BOSSES.test; delete C.bosses.test; delete E.CHARS.test; delete C.chars.test; delete C.combos.test; }
});
t('one place: a made-up unlock locks its item out of a first run and opens it when its goal is met', () => {
  C.unlocks.test = { kind: 'type', id: 'dozen', stat: 'runs', at: 1 };
  try {
    const P = E.newProfile(), R = E.newRun({ profile: P }); assert(!E.has(R, 'type', 'dozen'));
    R.over = 'lost'; assert(E.bank(P, R, 'x').includes('test')); assert(E.has(E.newRun({ profile: P }), 'type', 'dozen'));
    assert.equal(E.say.unlock('test').name, 'Dozen chip');
  } finally { delete C.unlocks.test; }
});

/* ---------- one route, text, saves ---------- */
t('one route: odds, stakes and a trial placement go through the same functions as the spin, and change nothing', () => {
  const R = withHand(['evens', 'dozen', 'line']); E.place(R, 900, 'red'); mod(R, 0, 'split'); mod(R, 0, 'bounce'); R.hand[1].ability = 'sticky';
  const before = JSON.stringify(R);
  const trial = [{ id: 900, where: 'red' }, { id: 901, where: 2 }];
  const s = E.scoreAt(R, idx(R, 16), trial); E.expect(R, trial); E.outcomes(R, trial); E.odds(R, 'dozen', 2); E.stakes(R, R.hand[1]); E.bestCombo(R, trial); E.table(R, trial); E.floorPlan(R); E.usable(R, { cat: 'mod' }); E.canAct(R);
  assert.equal(JSON.stringify(R), before, 'previews changed the run');
  assert.equal(s.total, (10 + 20) * (1 + C.combos.pair.mult));
  E.place(R, 901, 2); const r = E.spin(R, [idx(R, 16), idx(R, 16)]);
  assert.equal(r.balls[0].total, s.total, 'the spin scores what the preview said'); assert.equal(r.total, s.total * 2);
  // odds: one figure for the page and the bots
  assert.deepEqual(E.odds(R, 'evens', 'red'), { n: 18, pct: 47, top: {} }); R.wheel[idx(R, 16)].mult = 2; assert.deepEqual(E.odds(R, 'evens', 'red').top, { mult: 2 });
  // expect is the average of scoreAt over the wheel, times the balls the slot fires
  const X = withHand(['evens']); const tr = [{ id: 900, where: 'red' }];
  assert.equal(E.expect(X, tr), X.wheel.reduce((a, p, i) => a + E.scoreAt(X, i, tr).total, 0) / 38); mod(X, 0, 'split'); assert.equal(E.expect(X, tr), 2 * X.wheel.reduce((a, p, i) => a + E.scoreAt(X, i, tr).total, 0) / 38);
});
t('the outcome box: every pocket counted once, rows match scoreAt, rows say what hits, nothing-scores rows come last', () => {
  const R = withHand(['evens', 'dozen', 'line']); E.place(R, 900, 'red'); E.place(R, 901, 1); E.place(R, 902, 1);
  const rows = E.outcomes(R);
  assert.equal(rows.reduce((a, o) => a + o.n, 0), 38); assert.equal(rows.reduce((a, o) => a + o.pockets.length, 0), 38); assert(rows[rows.length - 1].none); assert(rows.filter((o) => !o.none).length <= 4);
  assert.equal(rows[0].say, 'Red, Dozen 1 to 12 and Line 1 to 6 all hit: Pair'); assert.equal(rows[rows.length - 1].say, 'Nothing hits');
  for (const o of rows) for (const i of o.pockets) assert.equal(E.scoreAt(R, i).total === 0, !!o.none, 'a row\'s pockets score as the row says');
  // Red and a Dozen: Red alone wins 10 and loses 10, so it cancels out and is its own row
  const C2 = withHand(['evens', 'dozen']); E.place(C2, 900, 'red'); E.place(C2, 901, 3);
  const r2 = E.outcomes(C2), cx = r2.find((o) => o.cancel);
  assert.equal(cx.say, 'Red hits, but a miss cancels it out'); assert(cx.pockets.every((i) => C2.wheel[i].red && C2.wheel[i].num < 25));
  assert.deepEqual(r2.map((o) => o.say), ['Red and Dozen 25 to 36 both hit: Pair', 'Dozen 25 to 36 hits', 'Red hits, but a miss cancels it out', 'Nothing hits']);
  // red in 1 to 6 (1, 3, 5): 10 + 20 + 50 with a Pair
  assert.deepEqual([rows[0].n, rows[0].chips, rows[0].mult], [3, [80, 80], [1 + C.combos.pair.mult, 1 + C.combos.pair.mult]]);
  for (let k = 1; k < rows.length - 1; k++) assert(rows[k].total[1] <= rows[k - 1].total[1], 'best first');
  const all = R.wheel.map((p, i) => E.scoreAt(R, i).total); assert.equal(rows.filter((o) => o.none).reduce((a, o) => a + o.n, 0), all.filter((x) => x === 0).length); assert.equal(rows[0].total[1], Math.max(...all));
  const two = E.outcomes(R, R.placed, 2).filter((o) => !o.none); assert.equal(two.length, 2, 'past the limit the smallest scoring rows merge into a range'); assert.equal(two[1].say, 'Smaller wins');
});
t('text comes from the numbers: change a number and the words change with it', () => {
  const follows = (obj, key, val, text, re) => { const was = obj[key]; try { obj[key] = val; assert.match(text(), re); } finally { obj[key] = was; } };
  follows(C, 'bet', 25, () => E.say.betRule(), /bets 25.*lose the 25/);
  follows(C, 'bet', 25, () => E.say.typeLine('dozen'), /bet 25, win 50/);
  follows(C, 'place', 4, () => E.say.betRule(), /place up to 4/);
  follows(C.chamber, 'slots', 8, () => E.say.chamberRule(), /has 8 slots/);
  follows(C.chamber, 'maxMods', 4, () => E.say.chamberRule(), /up to 4 modifiers/);
  follows(C.house, 'rounds', 5, () => E.say.runRule(), /5 rounds, then a boss/);
  follows(C.shop, 'move', 3, () => E.say.moveRule(), /\$3/);
  follows(C.sell, 'starting', 2, () => E.say.sellRule(E.newRun()), /sells for \$2/);
  follows(C.mods.mult, 'add', 5, () => E.modText('mult'), /\+5 Mult/);
  follows(C.mods.chips, 'add', 15, () => E.modText('chips'), /\+15 Chips/);
  follows(C.mods.cash, 'add', 4, () => E.modText('cash'), /\+\$4/);
  follows(C.mods.lucky, 'times', 3, () => E.modText('lucky'), /x3/);
  follows(C.abilities.charm, 'mult', 2, () => E.abilityText('charm'), /\+2 Mult/);
  follows(C.abilities.heavy, 'times', 3, () => E.abilityText('heavy'), /bets 30 instead of 10/);
  follows(C.abilities.golden, 'cash', 3, () => E.abilityText('golden'), /\+\$3/);
  follows(C.chars.sheriff, 'mult', 5, () => E.charText('sheriff'), /\+5 Mult/);
  follows(C.chars.desperado, 'minPouch', 2, () => E.charText('desperado'), /down to 2 chips/);
  follows(C.chars.quickhand, 'extra', 2, () => E.charText('quickhand'), /2 extra chips/);
  follows(C.kinds.mult, 'add', 5, () => E.kindLine('mult'), /\+5 Mult/);
  follows(C.offers.bundle.common, 'choices', 4, () => E.offerText({ cat: 'bundle', of: 'chip', tier: 'common' }).line, /^Holds 4 hidden chips/);
  follows(C.cash, 'perSpare', 2, () => E.say.clearedPay({ pay: 18, spare: 6 }), /\$6, plus \$12 for the 6 spins left/);
  assert.equal(E.say.clearedPay({ pay: 6, spare: 0 }), 'You get $6.');
  assert.equal(E.say.winLose({ win: 20, lose: 10 }), 'win 20 / lose 10');
  assert.match(E.say.zeroRule(), /0 and a 00.*unless you have a Straight chip on that exact number/);
  assert.equal(E.say.sellRule(E.newRun({ char: 'desperado' })).includes('below 3 chips'), true);
});
t('the text check can fail: a typed number does not follow a change in CFG', () => {
  const follows = (text, re) => { const was = C.mods.mult.add; try { C.mods.mult.add = 5; return re.test(text()); } finally { C.mods.mult.add = was; } };
  assert(follows(() => E.modText('mult'), /\+5 Mult/)); assert(!follows(() => '+2 Mult on this slot\'s spins.', /\+5 Mult/), 'a typed sentence must fail the check');
});
t('no em dashes or en dashes in anything the game says', () => {
  const R = E.newRun({ profile: FULL() }), all = [];
  for (const k in E.say) { try { const v = E.say[k](k === 'sellRule' ? R : k === 'comboRule' ? 'pair' : k === 'unlock' ? 'street' : k === 'typeLine' ? 'dozen' : k === 'winLose' ? { win: 1, lose: 1 } : k === 'clearedPay' ? { pay: 7, spare: 1 } : k === 'outcome' ? { hits: ['Red'], kinds: ['mult'], combos: ['pair'], sets: [] } : k === 'comboHint' ? { id: 'pair', type: 'dozen', where: null } : k === 'comboTag' || k === 'comboShape' ? 'cross' : 2); all.push(typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { throw new Error('say.' + k + ': ' + e.message); } }
  for (const m in E.MODS) all.push(E.modText(m), E.modText(m, 2)); for (const a in E.ABILITIES) all.push(E.abilityText(a)); for (const b in E.BOSSES) all.push(E.bossText(b)); for (const c in E.CHARS) all.push(E.charText(c)); for (const u in C.unlocks) all.push(JSON.stringify(E.say.unlock(u))); for (const k in C.combos) all.push(E.say.comboRule(k));
  for (const s of all) assert(!/[\u2013\u2014]|undefined|NaN/.test(s), s);
  for (const f of ['engine.js', 'page.html']) assert(!/[\u2013\u2014]/.test(fs.readFileSync(__dirname + '/' + f, 'utf8')), f + ' has a dash');
});
// a bot-ish player for the structural tests: enters floors, places the first chip, buys what it can
const autoplay = (R, steps, rich) => {
  for (let g = 0; g < steps && !R.over; g++) {
    if (R.phase === 'floor') E.enter(R);
    else if (R.phase === 'place') { if (E.canAct(R)) E.act(R, { s: (R.slot + 1) % 6 }); for (const c of R.hand.slice(0, E.room(R))) E.place(R, c.id, E.spots(c.type)[0]); E.spin(R); E.next(R); }
    else if (R.phase === 'result') E.next(R);
    else if (R.phase === 'shop') {
      if (rich) R.cash += 30;
      for (let k = 0; k < 4; k++) for (let i = 0; i < R.offers.length; i++) { const bareChip = R.pouch.find((c) => !c.ability) || R.pouch[0]; const s = R.chamber.findIndex((x, j) => E.slotRoom(R, j) > 0); const o = R.offers[i]; E.buy(R, i, { at: 1, s, id: bareChip.id, item: o.items ? o.items.findIndex((x, j) => !o.taken.includes(j)) : 0 }); }
      E.reroll(R); if (E.canSell(R)) E.sell(R, R.pouch[0].id); E.moveMod(R, R.chamber.findIndex((x) => x.mods.length), 0, R.chamber.findIndex((x, j) => E.slotRoom(R, j) === 3));
      E.nextRound(R);
    }
  }
};
t('a new run declares every field a run ever gets', () => {
  const was = C.targets; C.targets = was.map((f) => f.map(() => 0));
  try {
    for (const char of Object.keys(E.CHARS)) {
      E.setRandom(E.seeded(40)); const R = E.newRun({ char, profile: FULL() }), keys = new Set(Object.keys(R)), sk = JSON.stringify([Object.keys(R.stats.sum), Object.keys(R.stats.max)]);
      autoplay(R, 3000, true);
      assert.equal(R.over, 'won');
      for (const k of Object.keys(R)) assert(keys.has(k), 'undeclared run field: ' + k);
      assert.equal(JSON.stringify([Object.keys(R.stats.sum), Object.keys(R.stats.max)]), sk, 'undeclared stat');
    }
  } finally { C.targets = was; }
});
t('every chip stays in exactly one place through a whole run with every ability in play', () => {
  E.setRandom(E.seeded(41)); const R = E.newRun({ profile: FULL(), char: 'quickhand' }); let checks = 0;
  R.pouch.forEach((c, i) => { c.ability = ['sticky', 'homing', 'charm', 'sticky', 'homing', 'heavy'][i]; });
  R.bosses[0] = 'lock';
  for (let g = 0; g < 400 && !R.over; g++) {
    if (R.phase === 'floor') E.enter(R);
    else if (R.phase === 'place') { conserved(R, R.pouch.map((c) => c.id)); checks++; for (const c of R.hand.slice(0, E.room(R))) E.place(R, c.id, E.spots(c.type)[g % E.spots(c.type).length]); assert(E.spin(R, g % 5 === 0 ? idx(R, '0') : undefined)); if (R.round < 6) R.score = 1e6 * (R.spinsLeft < 2); E.next(R); }
    else if (R.phase === 'shop') E.nextRound(R);
  }
  assert(checks > 20);
});
t('a saved run plays on exactly like one never saved', () => {
  const play = (R, rng, steps) => { E.setRandom(rng); autoplay(R, steps, false); return R; };
  const was = C.targets; C.targets = was.map((f) => f.map((x) => Math.round(x / 20)));
  try {
    const a = play(E.newRun({ profile: FULL(), char: 'quickhand' }), E.seeded(77), 25), rngState = E.seeded(78);
    const b = JSON.parse(JSON.stringify(a));
    play(a, E.seeded(78), 200); play(b, rngState, 200);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert(a.log.length > 20);
  } finally { C.targets = was; }
});
t('the run log keeps its shape: the artifact database and the end screen read these fields', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'mult', 2); E.spin(R, idx(R, 16));
  assert.deepEqual(Object.keys(R.log[0]), ['round', 'spin', 'placed', 'landed', 'bounced', 'slot', 'mods', 'boss', 'combos', 'net', 'chips', 'mult', 'cash', 'total', 'score', 'target', 'locked']);
  assert.equal(R.log[0].placed, 'Red'); assert.equal(R.log[0].landed, '16'); assert.equal(R.log[0].mods, 'multx2'); assert.equal(R.log[0].total, R.score); assert.equal(R.log[0].target, C.targets[0][0]);
});
t('bots only act through player actions: bots.js and probe.js never write to the run', () => {
  for (const f of ['bots.js', 'probe.js']) {
    const src = fs.readFileSync(__dirname + '/' + f, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    assert(!/\bR\.[a-zA-Z.[\]]+\s*(=(?!=)|\+=|-=|\+\+|--)/.test(src), f + ' assigns to the run');
    assert(!/\bR\.[a-zA-Z.[\]]+\.(push|splice|pop|shift|unshift|sort|reverse)\(/.test(src), f + ' changes a list on the run');
  }
});
t('saves: a run saved now can be continued, one from another save version cannot', () => {
  const R = E.newRun();
  assert(E.canLoad(JSON.parse(JSON.stringify(R)))); assert(!E.canLoad({ ...R, v: E.SAVE_V - 1 })); assert(!E.canLoad(null)); assert(!E.canLoad('x'));
});
t('save fixtures: the current save version has one and it plays on; every older one is refused, not crashed', () => {
  const dir = __dirname + '/saves', files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert(files.includes('v' + E.SAVE_V + '.json'), 'SAVE_V is ' + E.SAVE_V + ' but saves/v' + E.SAVE_V + '.json is missing: run node saves/make.js');
  assert(files.length >= 4);
  for (const f of files) {
    const R = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'));
    if (f !== 'v' + E.SAVE_V + '.json') { assert(!E.canLoad(R), f + ' should be refused'); continue; }
    assert(E.canLoad(R)); assert(!R.over, 'the fixture must be a run in progress'); assert(R.chamber.some((s) => s.mods.length), 'the fixture carries modifiers');
    E.setRandom(E.seeded(1)); const spins = R.log.length; autoplay(R, 40, false); assert(R.log.length > spins);
  }
});
t('index.html is the build of the current source, and its script compiles', () => {
  const b = require('./build.js'), html = fs.readFileSync(b.OUT, 'utf8');
  assert(b.make().html === html, 'index.html is stale: run node build.js');
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  new (require('vm').Script)(js);
});
t('the golden run is unchanged: seeded bots, every spin and every shop', () => {
  const now = require('./bots.js').golden().split('\n'), ref = fs.readFileSync(__dirname + '/golden.txt', 'utf8').split('\n');
  const i = now.findIndex((l, k) => l !== ref[k]);
  assert(i < 0 && now.length === ref.length, 'golden run changed at line ' + (i + 1) + '\n  was: ' + String(ref[i]).slice(0, 300) + '\n  now: ' + String(now[i]).slice(0, 300) + '\nIf the change is meant: node bots.js --save-golden, then log why in GOLDEN.md');
});
console.log(n + ' checks passed');
