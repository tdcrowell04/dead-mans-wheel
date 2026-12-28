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
  R.hand = types.map((type, i) => ({ id: 900 + i, type, ability: null }));
  R.draw = []; R.discard = []; R.placed = [];
  return R;
};
// put the run in the boss round of floor 1 under one boss rule
const underBoss = (R, boss) => { R.round = C.house.rounds + 1; R.bosses[0] = boss; return R; };
const mod = (R, s, id, k = 1) => { for (let g = 0; g < k; g++) R.chamber[s].mods.push({ id }); }; // k copies of a modifier on slot s
const one = (type, id = 950) => ({ id, type, ability: null });
// a Posseman as a run holds it
const man = (id, v) => ({ id, v: v == null ? (E.POSSE[id].start ? E.POSSE[id].start() : 0) : v, cost: C.rarity[C.posse[id].rarity].cost });
// a run with these Possemen and this hand, chips placed in order: with(['drifter'], [['evens', 'red'], ['dozen', 2]])
const posse = (ids, bets, opts = {}) => { const R = withHand(bets.map((b) => b[0]), { posse: ids, ...opts }); bets.forEach((b, i) => assert(E.place(R, 900 + i, b[1]))); return R; };
const at = (R, num) => E.scoreAt(R, idx(R, num));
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
t('you start with 12 chips, 6 Even Money and 6 Dozen, draw 5 and may place at most 3', () => {
  const R = E.newRun();
  assert.deepEqual(R.pouch.map((c) => c.type), ['evens', 'evens', 'evens', 'evens', 'evens', 'evens', 'dozen', 'dozen', 'dozen', 'dozen', 'dozen', 'dozen']);
  assert.equal(R.pouch.length, 12); assert.deepEqual(R.posse, []);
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
t('the house: 8 floors of 2 rounds and a boss, 24 rounds; a run meets every boss rule once and then the final boss; a menu before each floor shows the rounds and the boss rule', () => {
  const PF = C.house.rounds + 1, pool = Object.keys(E.BOSSES).filter((b) => C.bosses[b] && !E.BOSSES[b].final), fin = Object.keys(E.BOSSES).filter((b) => C.bosses[b] && E.BOSSES[b].final);
  assert.equal(E.roundsInRun(), 24); assert.equal(PF, 3); assert.equal(C.targets.length, C.house.floors); for (const f of C.targets) assert.equal(f.length, PF);
  assert.equal(fin.length, 1, 'one final boss'); assert.equal(C.house.floors, pool.length + 1, 'a floor for every boss rule, and one for the final boss');
  assert.deepEqual([3, 6, 24].map(E.isBossRound), [true, true, true]); assert(![1, 2, 4, 5, 7, 23].some(E.isBossRound));
  const orders = new Set();
  for (let k = 0; k < 20; k++) { const B = E.newRun().bosses; assert.equal(B.length, C.house.floors); assert.equal(B[B.length - 1], fin[0], 'the final boss is always last'); assert.deepEqual(B.slice(0, -1).sort(), pool.slice().sort(), 'every boss rule, once'); orders.add(B.join(' ')); }
  assert(orders.size > 1, 'the order changes from run to run');
  const R = E.newRun();
  assert.equal(R.phase, 'floor'); assert(!E.spin(R), 'no spin from the menu');
  const plan = E.floorPlan(R);
  assert.deepEqual(plan.map((p) => p.round), [1, 2, 3]); assert.deepEqual(plan.map((p) => p.target), C.targets[0]); assert.deepEqual(plan.map((p) => p.boss), [null, null, R.bosses[0]]);
  // play through floor 1 on a huge score: after the boss the next floor's menu comes up
  let menus = 0;
  for (let g = 0; g < 200 && R.round <= PF + 1 && !R.over; g++) {
    if (R.phase === 'floor') { menus++; if (R.round === PF + 1) break; E.enter(R); }
    else if (R.phase === 'place') { E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); R.score = 99999; E.spin(R); E.next(R); }
    else if (R.phase === 'shop') E.nextRound(R);
  }
  assert.equal(menus, 2); assert.equal(R.round, PF + 1); assert.equal(R.phase, 'floor'); assert.equal(E.floorPlan(R)[PF - 1].boss, R.bosses[1]);
  assert.equal(R.stats.sum.bossesBeaten, 1); assert.equal(R.stats.sum.roundsCleared, PF);
});
t('targets rise through the run, and a boss raises the target', () => {
  const all = Array.from({ length: E.roundsInRun() }, (_, k) => E.targetOf(k + 1)), L = C.house.rounds;
  for (let k = 1; k < all.length; k++) assert(all[k] > all[k - 1]);
  for (const f of C.targets) assert(f[L] - f[L - 1] > f[L - 1] - f[L - 2], 'the boss step is the biggest on its floor');
});
t('boss: a chip on a spot that had a chip last spin wins half; the first spin of the round is free; the round after starts clean', () => {
  const R = underBoss(withHand(['evens', 'dozen', 'evens', 'dozen']), 'repeat'), ids = R.hand.map((c) => c.id), full = E.stakes(R, R.hand[0]).win;
  assert.deepEqual(R.prev, []); assert.equal(E.stakes(R, R.hand[0], undefined, undefined, 'red').win, full, 'nothing was bet last spin');
  E.place(R, ids[0], 'red'); E.place(R, ids[1], E.spots('dozen')[0]);
  const a = E.spin(R, idx(R, 16)); assert.equal(a.balls[0].hits.find((h) => h.id === ids[0]).chips, full, 'first spin: full pay');
  assert.deepEqual(R.prev, ['evens:red', 'dozen:' + E.spots('dozen')[0]]);
  E.next(R); R.hand = [{ id: ids[2], type: 'evens', ability: null }]; R.placed = [];
  assert.equal(E.stakes(R, R.hand[0], undefined, undefined, 'red').win, full / 2, 'red again: half'); assert.equal(E.stakes(R, R.hand[0], undefined, undefined, 'black').win, full, 'another spot: full');
  assert.equal(E.stakes(R, R.hand[0]).win, full, 'a chip not yet on a spot shows its full pay'); assert(E.betLast(R, 'evens', 'red')); assert(!E.betLast(R, 'evens', 'black')); assert(!E.betLast(R, 'dozen', 'red'));
  E.place(R, ids[2], 'red'); const b = E.spin(R, idx(R, 16)); assert.equal(b.balls[0].hits[0].chips, full / 2); assert.equal(b.boss, 'repeat');
  R.score = 1e6; E.next(R); assert.equal(R.phase, 'shop'); E.nextRound(R); assert.deepEqual(R.prev, [], 'a new round starts clean');
  assert.match(E.bossText('repeat'), /^Chips on a spot you bet on last spin win half when they hit\.$/);
  // not a boss round: the same spot twice pays in full
  const N = withHand(['evens', 'evens']); E.place(N, N.hand[0].id, 'red'); E.spin(N, idx(N, 16)); assert.deepEqual(N.prev, ['evens:red']); assert(!E.betLast(N, 'evens', 'red')); assert.equal(E.stakes(N, { id: 901, type: 'evens', ability: null }, undefined, undefined, 'red').win, full);
});
t('the final boss: each spin one of the run\'s boss rules is in force, in the order the run met them', () => {
  const R = withHand(['evens']); R.char = null; R.round = E.roundsInRun(); const pool = R.bosses.slice(0, -1);
  assert(E.BOSSES[E.bossOf(R, C.house.floors)].final); assert.equal(pool.length, C.spins, 'a spin for every rule');
  for (let k = 0; k < C.spins; k++) { R.spinsLeft = C.spins - k; assert.deepEqual(E.bossTurn(R), { n: k + 1, of: C.spins, id: pool[k] }); assert.equal(E.bossNow(R), pool[k]); }
  assert.equal(E.say.finalTurn({ n: 3, of: 7 }), 'Final boss · spin 3 of 7'); assert.equal(E.say.bossName('final'), 'Final boss'); assert.equal(E.say.bossName('lock'), 'Boss');
  // the rule in force is the one the spin is scored under and logged with
  R.spinsLeft = C.spins - pool.indexOf('outside'); E.place(R, R.hand[0].id, 'red'); const res = E.spin(R, idx(R, 16));
  assert.equal(res.boss, 'outside'); assert.equal(res.balls[0].hits[0].chips, C.bet * C.types.evens.odds * C.bosses.outside.pays); assert.equal(R.log[R.log.length - 1].boss, 'outside');
  // no other round has turns; the Sheriff's first spin is still free of the rule
  const P = withHand(['evens']); P.round = C.house.rounds + 1; assert.equal(E.bossTurn(P), null); P.round = 1; assert.equal(E.bossTurn(P), null);
  const S = E.newRun({ char: 'sheriff' }); S.round = E.roundsInRun(); S.phase = 'place'; assert.equal(E.bossNow(S), null); assert.equal(E.bossTurn(S).n, 1); S.spinsLeft--; assert.equal(E.bossNow(S), S.bosses[1]);
  // beating it wins the run
  const W = withHand(['evens']); W.round = E.roundsInRun(); E.place(W, W.hand[0].id, 'red'); W.score = 1e9; E.spin(W, idx(W, 16)); E.next(W); assert.equal(W.over, 'won');
});
t('boss rules only apply in the boss round', () => {
  const R = withHand(['evens']); R.bosses[0] = 'outside'; E.place(R, 900, 'red');
  assert.equal(E.bossNow(R), null); assert.equal(E.scoreAt(R, idx(R, 16)).won, 10);
  R.round = C.house.rounds + 1; R.char = 'desperado';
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
t('boss 5: chamber slots fire at x1: Mult modifiers do nothing, the others still work', () => {
  const R = underBoss(withHand(['evens']), 'flat');
  E.place(R, 900, 'red'); mod(R, 0, 'mult'); mod(R, 0, 'chips');
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.mult, C.chamber.baseMult); assert.equal(s.slotChips, C.mods.chips.add); assert.equal(s.total, 10 + C.mods.chips.add);
  R.round = C.house.rounds; // not a boss round
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 + C.mods.mult.add);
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
  assert.equal(Object.keys(E.BOSSES).length, 8);
  for (const b in E.BOSSES) { assert(C.bosses[b]); assert(E.bossText(b).length > 10); }
  assert.equal(E.bossText('outside'), 'Red, Black, Odd and Even chips win half when they hit.');
  assert.equal(E.bossText('dozens'), 'Dozen and Column chips win half when they hit.'); assert.equal(E.bossText('flat'), 'Chamber Mult modifiers do nothing.');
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
  R.chamber.forEach((s, i) => { for (let k = 0; k < i; k++) if (s.mods.length < 3) s.mods.push({ id: 'mult' }); });
  const fired = [];
  for (let g = 0; g < 9; g++) { E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); const r = E.spin(R); fired.push(r.slot); R.score = g === 6 ? 99999 : 0; E.next(R); if (R.phase === 'shop') E.nextRound(R); }
  assert.deepEqual(fired, [0, 1, 2, 3, 4, 5, 0, 1, 2]);
  assert.equal(R.round, 2);
});
t('a slot holds up to 3 modifiers, and any of them stack', () => {
  const m = (id) => ({ cat: 'mod', mod: id, cost: C.mods[id].cost });
  const R = E.newRun(); shelf(R, m('mult'), m('mult'), m('mult'), m('chips'));
  assert(!E.buy(R, 0, {}), 'you pick the slot'); assert(!E.buy(R, 0, { s: 9 })); assert.equal(R.cash, 50);
  assert(E.buy(R, 0, { s: 2 })); assert(E.buy(R, 1, { s: 2 })); assert(E.buy(R, 2, { s: 2 }));
  assert.equal(R.chamber[2].mods.length, C.chamber.maxMods); assert.deepEqual(E.slotCount(R, 2), { mult: 3 }); assert.equal(E.slotMult(R, 2), 1 + 3 * C.mods.mult.add);
  assert.deepEqual(R.chamber[2].mods[0], { id: 'mult' }, 'a modifier is just its id: no stronger rare copies');
  assert(!E.buy(R, 3, { s: 2 }), 'a full slot is refused'); assert.equal(R.cash, 50 - 3 * C.mods.mult.cost);
  assert(E.buy(R, 3, { s: 0 })); assert.equal(E.slotRoom(R, 0), 2);
  assert.deepEqual(Object.keys(E.MODS), ['mult', 'chips', 'cash', 'bounce', 'magnet']); assert.equal(C.mods.chips.name, 'Score');
});
t('Mult, Chips and Cash modifiers: Mult always, Chips and Cash only if a chip hits', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'mult'); mod(R, 0, 'chips'); mod(R, 0, 'cash');
  const s = E.scoreAt(R, idx(R, 16));
  assert.equal(s.slotMult, 1 + C.mods.mult.add); assert.equal(s.chips, 10 + C.mods.chips.add); assert.equal(s.cash, C.mods.cash.add); assert.equal(s.total, (10 + C.mods.chips.add) * (1 + C.mods.mult.add));
  const m = E.scoreAt(R, idx(R, 17));
  assert.equal(m.total, 0); assert.equal(m.cash, 0); assert.equal(m.slotChips, 0);
  const cash = R.cash; E.spin(R, idx(R, 16)); assert.equal(R.cash, cash + C.mods.cash.add);
  // the modifiers belong to the slot: the next slot fires plain
  R.score = 0; E.next(R); R.hand = [one('evens')]; E.place(R, 950, 'red');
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
t('Twin Guns: 2 balls a spin; each ball scores on its own, a miss counts for nothing, hits add up', () => {
  const R = posse(['twinguns'], [['dozen', 2], ['evens', 'black']]);
  assert.equal(E.ballsOf(R, 0), 2);
  const r = E.spin(R, [idx(R, 16), idx(R, 1)]); // ball 1: Dozen hits, Black misses: 20 - 10. ball 2: both miss: nothing
  assert.equal(r.balls.length, 2); assert.deepEqual(r.balls.map((b) => b.total), [10, 0]); assert.equal(r.total, 10);
  const R2 = posse(['twinguns', 'copycat'], [['dozen', 2]]); mod(R2, 0, 'mult'); // a Copycat to its right fires a third
  const r2 = E.spin(R2, [idx(R2, 16), idx(R2, 17), idx(R2, 1)]);
  assert.equal(r2.balls.length, 3); assert.equal(r2.total, 20 * 3 + 20 * 3 + 0); assert.equal(R2.score, 120);
});
t('Twin Guns with Bounce re-rolls each ball that missed; a zero\'s lock needs every ball on a zero', () => {
  const R = posse(['twinguns'], [['dozen', 2]]); mod(R, 0, 'bounce');
  const r = E.spin(R, [idx(R, 16), idx(R, 1), idx(R, 17)]); // ball 1 hits at once (no bounce). ball 2 misses on 1, bounces, hits 17
  assert.deepEqual(r.balls.map((b) => b.missed), [[], [1]]); assert.equal(r.total, 40);
  const L = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(E.spin(L, [idx(L, '0'), idx(L, 17)]).locked, 0, 'one ball off the zeros: no lock');
  const L2 = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(E.spin(L2, [idx(L2, '0'), idx(L2, '00')]).locked, 1);
  const L3 = underBoss(posse(['twinguns'], [['evens', 'red']]), 'lock');
  assert.equal(E.spin(L3, [idx(L3, '0'), idx(L3, 16)]).locked, 0, 'a hit on the other ball: no lock');
});
t('Magnet: each pocket you have a chip on counts double when the ball picks where to land, a second copy triple; odds, the outcome box, expect and the spin all use it', () => {
  const R = withHand(['evens', 'straight']); E.place(R, 900, 'red'); mod(R, 0, 'magnet');
  const w = E.weights(R);
  R.wheel.forEach((p, i) => assert.equal(w[i], p.red ? 2 : 1));
  const ch = E.chances(R); assert(Math.abs(ch.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const red = 18 * 2 / (18 * 2 + 20); // 36 of 56
  assert(Math.abs(R.wheel.reduce((a, p, i) => a + (p.red ? ch[i] : 0), 0) - red) < 1e-9);
  assert.equal(E.outcomes(R)[0].pct, Math.round(100 * red)); assert.equal(E.outcomes(R)[0].pct, 64); assert.equal(E.outcomes(R).reduce((a, o) => a + o.pct, 0), 100);
  assert.equal(E.odds(R, 'evens', 'red').pct, 64, 'a second chip on Red: the same pockets'); assert.equal(E.odds(R, 'evens', 'black').pct, Math.round(100 * 18 * 2 / 74), 'a chip on Black would be pulled too: 36 of 74');
  assert.equal(E.odds(R, 'straight', 17).pct, Math.round(100 * 2 / 57));
  assert(Math.abs(E.expect(R) - 10 * red) < 1e-9, 'the bots plan on the boosted chance');
  mod(R, 0, 'magnet'); assert.deepEqual([...new Set(E.weights(R))].sort(), [1, 3]); assert.equal(E.outcomes(R)[0].pct, Math.round(100 * 54 / 74));
  // the spin really lands that way
  E.setRandom(E.seeded(5)); let hit = 0; const N = 4000;
  for (let g = 0; g < N; g++) { const S = withHand(['evens']); E.place(S, 900, 'red'); mod(S, 0, 'magnet'); if (E.spin(S).balls[0].hits.length) hit++; }
  assert(Math.abs(hit / N - red) < 0.025, 'Red hit ' + hit / N + ', want ' + red);
  // no Magnet: every pocket counts the same, and the modifier belongs to its slot
  const P = withHand(['evens']); E.place(P, 900, 'red'); mod(P, 1, 'magnet'); assert.deepEqual([...new Set(E.weights(P))], [1]); assert.equal(E.odds(P, 'evens', 'red').pct, 47);
  // a locked chip scores nothing and pulls nothing
  const K = withHand([]); K.held = [{ chip: one('evens'), where: 'red', locked: true }]; mod(K, 0, 'magnet'); assert.deepEqual([...new Set(E.weights(K))], [1]);
  assert.match(E.modText('magnet'), /twice as likely.*With 2 Magnets on one slot, three times as likely/); assert.equal(C.mods.magnet.rarity, 'uncommon');
});
t('moving a modifier costs its price, needs room, and only happens in the shop', () => {
  const R = E.newRun(); mod(R, 0, 'mult'); mod(R, 0, 'chips'); for (let k = 0; k < 3; k++) mod(R, 1, 'cash');
  assert(!E.moveMod(R, 0, 0, 2), 'not outside the shop');
  R.phase = 'shop'; R.cash = C.shop.move * 2 + 1;
  assert(!E.moveMod(R, 0, 0, 1), 'no room'); assert(!E.moveMod(R, 0, 0, 0)); assert(!E.moveMod(R, 0, 5, 2)); assert.equal(R.cash, C.shop.move * 2 + 1);
  assert(E.moveMod(R, 0, 0, 2)); assert.deepEqual(R.chamber[2].mods, [{ id: 'mult' }]); assert.deepEqual(R.chamber[0].mods, [{ id: 'chips' }]); assert.equal(R.cash, C.shop.move + 1);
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
t('chip abilities: Charm adds Mult, Golden pays cash, each only for its own chip; there are three', () => {
  assert.deepEqual(Object.keys(E.ABILITIES), ['charm', 'golden', 'wild']);
  let R = withHand(['evens', 'dozen']); R.hand[0].ability = 'charm'; E.place(R, 900, 'red'); E.place(R, 901, 1);
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 + C.abilities.charm.mult); assert.equal(E.scoreAt(R, idx(R, 2)).abilityMult, 0, 'the Charm chip missed');
  R = withHand(['evens']); R.hand[0].ability = 'golden'; E.place(R, 900, 'red');
  const cash = R.cash; E.spin(R, idx(R, 16)); assert.equal(R.cash, cash + C.abilities.golden.cash);
  R = withHand(['evens']); R.hand[0].ability = 'golden'; E.place(R, 900, 'red'); E.spin(R, idx(R, 17)); assert.equal(R.cash, cash);
  for (const a in E.ABILITIES) { assert(C.abilities[a].name && C.abilities[a].rarity); assert(E.abilityText(a).length > 10); }
});
t('Wild: when its chip hits, it counts as any bet type a combo needs; a chip of the right type is used first; a Stack still needs its chips on one bet', () => {
  // a Wild Even Money chip and a Dozen: it could be the Even Money of a Pair or the Column of a Cross. The bigger one counts
  let R = withHand(['evens', 'dozen']); R.hand[0].ability = 'wild'; E.place(R, 900, 'red'); E.place(R, 901, 2);
  assert.deepEqual(at(R, 16).combos.map((c) => c.id), ['cross']); assert.equal(at(R, 16).mult, 1 + C.combos.cross.mult);
  assert.equal(at(R, 17).comboMult, 0, 'the Wild chip missed: no combo'); assert.equal(at(R, 1).comboMult, 0, 'a Wild chip alone makes nothing');
  // a Wild Dozen with a Straight and a Street: it stands in for the Line of a Bullseye
  R = withHand(['dozen', 'straight', 'street']); R.hand[0].ability = 'wild'; E.place(R, 900, 2); E.place(R, 901, 16); E.place(R, 902, 6);
  assert.deepEqual(at(R, 16).combos.map((c) => c.id), ['bullseye']);
  // with a real Even Money and a real Dozen the Wild is not spent on the Pair
  R = withHand(['evens', 'dozen', 'column']); R.hand[2].ability = 'wild'; E.place(R, 900, 'red'); E.place(R, 901, 2); E.place(R, 902, 1);
  assert.deepEqual(at(R, 16).combos.map((c) => c.id).sort(), ['cross']); // 16 is in column 1: Dozen + Column is the Cross, the Even Money is left over
  // it does not count as "on the same bet" for a Stack, and it adds nothing to a per-type Posseman
  R = withHand(['evens', 'evens', 'dozen']); R.hand[2].ability = 'wild'; E.place(R, 900, 'red'); E.place(R, 901, 'red'); E.place(R, 902, 2);
  assert.deepEqual(at(R, 16).combos.map((c) => c.id), ['pair']);
  assert.deepEqual(E.combosAt(R)[idx(R, 16)], ['pair'], 'the preview sees the Wild chip too');
  assert.equal(C.abilities.wild.rarity, 'rare'); assert.match(E.abilityText('wild'), /any kind of chip a combo needs/);
  R = withHand(['evens']); R.pouch = [{ id: 1, type: 'evens', ability: 'wild' }]; R.hand = R.pouch.slice(); assert(E.combosOwned(R).includes('pair'), 'the combo strip counts a Wild chip');
});
t('Squatter: each spin the first chips you placed that miss stay for the next spin as free extra chips, then go', () => {
  const n = C.posse.squatter.chips; // how many stay
  const R = withHand(['dozen', 'evens', 'evens', 'evens'], { posse: ['squatter'] }); R.pouch = R.hand.slice();
  E.place(R, 901, 'red'); E.place(R, 900, 2); E.place(R, 902, 'red');
  const r = E.spin(R, idx(R, 2)); // black 2: all three miss, the first ones placed stay (901 on Red, then 900 on 13 to 24)
  assert.equal(r.kept, n); assert.deepEqual(R.held.map((h) => [h.chip.id, h.where, h.locked]), [[901, 'red', false], [900, 2, false]].slice(0, n));
  E.next(R); conserved(R, [900, 901, 902, 903]);
  assert.equal(E.room(R), C.place, 'it is free: three more chips can go down'); assert(!R.hand.some((c) => c.id === 901));
  assert.equal(E.scoreAt(R, idx(R, 16)).won, n > 1 ? 30 : 10, 'they bet again with nothing new placed'); assert.equal(E.table(R).length, n);
  const r2 = E.spin(R, idx(R, 17)); assert.equal(r2.kept, 0, 'a chip kept once is not kept again'); assert.equal(R.held.length, 0);
  E.next(R); conserved(R, [900, 901, 902, 903]);
  // a hit is not kept, and with a copy two chips stay
  const H = posse(['squatter'], [['evens', 'red']]); assert.equal(E.spin(H, idx(H, 16)).kept, 0);
  const T = posse(['squatter', 'copycat'], [['evens', 'red'], ['evens', 'red'], ['dozen', 3]]); assert.equal(E.spin(T, idx(T, 2)).kept, Math.min(3, 2 * n)); assert.deepEqual(T.held.map((h) => h.chip.id), [900, 901, 902].slice(0, 2 * n));
});
t('Scout: chips that hit come back to your hand next spin', () => {
  const R = withHand(['dozen', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens', 'evens'], { posse: ['scout'] }); R.pouch = R.hand.slice(); R.draw = R.hand.splice(5);
  E.place(R, 900, 2); E.place(R, 901, 'red'); E.place(R, 902, 'black'); assert.equal(E.spin(R, idx(R, 16)).back, 2, 'the Dozen and Red hit, Black missed');
  E.next(R); assert(R.hand.some((c) => c.id === 900) && R.hand.some((c) => c.id === 901) && !R.hand.some((c) => c.id === 902)); assert.equal(R.hand.length, C.hand); conserved(R, R.pouch.map((c) => c.id));
  E.place(R, 900, 2); E.spin(R, idx(R, 1)); assert.equal(R.back.length, 0, 'a miss does not come back');
});
t('an ability chip is its own chip: it comes in a chip bundle and goes in the pouch; nothing puts an ability on a chip you have', () => {
  assert(!E.OFFERS.ability, 'there is no ability offer any more');
  const R = E.newRun(); shelf(R, { cat: 'bundle', shelf: 'bundles', of: 'chip', tier: 'common', cost: 4, picks: 1, taken: [], items: [{ cat: 'chip', tier: 'uncommon', type: 'dozen', ability: 'charm' }, { cat: 'chip', tier: 'common', type: 'evens', ability: null }] });
  assert.equal(E.offerText(R.offers[0].items[0]).name, 'Dozen chip with Charm'); assert.match(E.offerText(R.offers[0].items[0]).line, /Charm: When this chip hits, \+1 Mult\. Goes in your pouch\./);
  const n = R.pouch.length; assert(E.buy(R, 0, { item: 0 }));
  assert.equal(R.pouch.length, n + 1); assert.deepEqual(R.pouch[n], { id: n + 1, type: 'dozen', ability: 'charm' }); assert(R.pouch.slice(0, n).every((c) => !c.ability));
});
t('the pouch: removing a chip costs $1, only in the shop, never below 5 chips; Trader makes it free', () => {
  const R = E.newRun({ char: 'sheriff' }); R.phase = 'shop'; R.cash = 20;
  assert.equal(E.cutCost(R), C.shop.cut); assert.equal(C.shop.cut, 1); assert.equal(C.shop.minPouch, 5);
  for (let k = 0; k < 7; k++) assert(E.cut(R, R.pouch[0].id));
  assert.equal(R.cash, 13); assert.equal(R.pouch.length, C.shop.minPouch);
  assert(!E.cut(R, R.pouch[0].id), 'the pouch minimum holds'); assert(!E.canCut(R)); assert.equal(R.cash, 13);
  const S = E.newRun(); S.phase = 'shop'; S.cash = 0; assert(!E.cut(S, S.pouch[0].id), 'no cash, no cut'); assert(!E.cut(S, 12345));
  S.cash = 5; S.phase = 'place'; assert(!E.cut(S, S.pouch[0].id), 'only in the shop');
  const T = E.newRun({ posse: ['trader'] }); T.phase = 'shop'; T.cash = 0;
  assert.equal(E.cutCost(T), 0); assert(E.cut(T, T.pouch[0].id)); assert.equal(T.cash, 0); assert.equal(T.pouch.length, 11);
  assert.match(E.say.cutRule(R), /costs \$1\..*below 5 chips/); assert.match(E.say.cutRule(T), /^Removing a chip is free\./);
  // a chip that is cut is gone from the next round's draw
  const D = E.newRun(); D.phase = 'shop'; D.cash = 5; const gone = D.pouch[3].id; E.cut(D, gone); D.offers = []; E.nextRound(D); assert(![...D.draw, ...D.hand].some((c) => c.id === gone)); assert.equal(D.draw.length + D.hand.length, 11);
});

/* ---------- the shop ---------- */
t('a fresh shop: 3 on the main shelf (Possemen, now and then a bundle), 2 on the chamber shelf, 2 bundles; every offer has a cost, text and the picks it needs', () => {
  E.setRandom(E.seeded(8));
  const R = E.newRun({ profile: FULL() }); R.phase = 'result'; R.score = 1e6; E.next(R);
  let men = 0, bundles = 0;
  for (let g = 0; g < 400; g++) {
    R.cash = 5;
    assert.deepEqual(Object.keys(C.shelves).map((s) => R.offers.filter((o) => o.shelf === s).length), [3, 2, 2]);
    for (const o of R.offers) { assert(o.cost > 0); const x = E.offerText(o); assert(x.name && x.line && !/undefined|NaN/.test(x.name + x.kind + x.line)); assert(Array.isArray(E.asks(o))); assert(C.offers[o.cat].on[o.shelf] > 0); }
    const main = R.offers.filter((o) => o.shelf === 'main');
    assert(main.every((o) => o.cat === 'posse' || o.cat === 'bundle')); men += main.filter((o) => o.cat === 'posse').length; bundles += main.filter((o) => o.cat === 'bundle').length;
    assert.equal(new Set(main.filter((o) => o.posse).map((o) => o.posse)).size, main.filter((o) => o.posse).length, 'no Posseman twice on a shelf');
    for (const o of main.filter((x) => x.posse)) assert.equal(o.cost, C.rarity[C.posse[o.posse].rarity].cost);
    assert(R.offers.filter((o) => o.shelf === 'chamber').every((o) => o.cat === 'mod')); assert(R.offers.filter((o) => o.shelf === 'bundles').every((o) => o.cat === 'bundle'));
    const keep = JSON.stringify(R.offers.filter((o) => o.shelf !== 'main'));
    assert(E.reroll(R)); assert.equal(R.cash, 5 - C.shop.reroll); assert.equal(JSON.stringify(R.offers.filter((o) => o.shelf !== 'main')), keep, 'New offers refreshes the main shelf only');
  }
  assert(Math.abs(bundles / (men + bundles) - 1 / 6) < 0.03, 'a main shelf offer is a bundle 1 time in 6: ' + bundles / (men + bundles));
  assert.deepEqual([C.rarity.common.cost, C.rarity.uncommon.cost, C.rarity.rare.cost, C.rarity.legendary.cost], [4, 6, 8, 12]);
});
t('new offers costs its price and is refused without the cash', () => {
  const R = E.newRun(); R.phase = 'shop'; R.cash = C.shop.reroll; R.offers = [];
  assert(E.reroll(R)); assert.equal(R.cash, 0); assert(!E.reroll(R));
});
t('buying: a pocket replaces one on the wheel and never a zero, a chip goes in the pouch, a bad pick charges nothing', () => {
  const R = E.newRun(); shelf(R, { cat: 'pocket', num: 11, kind: 'mult', amount: 2, cost: 3 }, { cat: 'pocket', num: 7, kind: null, amount: 0, cost: 2 }, { cat: 'chip', type: 'evens', ability: null, cost: 2 }, { cat: 'chip', type: 'line', ability: 'charm', tier: 'uncommon', cost: 6 });
  const at = idx(R, 32);
  assert(E.buy(R, 0, { at })); assert.equal(R.wheel[at].num, 11); assert.equal(R.wheel[at].red, false); assert.equal(R.wheel[at].mult, 2); assert.equal(R.wheel.filter((p) => p.num === 11).length, 2); assert.equal(R.cash, 47);
  assert(!E.buy(R, 0, { at }), 'sold'); assert(!E.buy(R, 1, { at: idx(R, '0') }), 'a zero cannot be replaced'); assert(!E.buy(R, 1, { at: 99 })); assert(!E.buy(R, 1, {})); assert.equal(R.cash, 47);
  assert(E.buy(R, 1, { at: 2 })); assert.equal(R.wheel[2].num, 7); assert.equal(R.wheel[2].mult + R.wheel[2].chips + R.wheel[2].cash, 0);
  assert(E.buy(R, 2)); assert(E.buy(R, 3)); assert.deepEqual(R.pouch.slice(-2).map((c) => [c.type, c.ability]), [['evens', null], ['line', 'charm']]);
  assert.equal(R.wheel.length, 38); assert.equal(R.cash, 50 - 3 - 2 - 2 - 6);
  R.cash = 1; R.offers.push({ cat: 'chip', type: 'dozen', ability: null, cost: 3, sold: false, tier: 'common' }); assert(!E.buy(R, 4), 'not enough cash'); assert.equal(R.cash, 1);
});
t('pocket bonuses: Mult adds to the spin, Chips and Cash pay only on a hit', () => {
  const R = withHand(['evens']); E.place(R, 900, 'red');
  R.wheel[idx(R, 16)].mult = 2; R.wheel[idx(R, 16)].chips = 30; R.wheel[idx(R, 16)].cash = 2; R.wheel[idx(R, 17)].chips = 30; R.wheel[idx(R, 17)].cash = 2;
  const s = E.scoreAt(R, idx(R, 16)); assert.equal(s.total, (10 + 30) * 3); assert.equal(s.cash, 2);
  const m = E.scoreAt(R, idx(R, 17)); assert.equal(m.total, 0); assert.equal(m.cash, 0);
});
t('every item has one fixed rarity: chips, ability chips, pockets and modifiers as the posse page lists them; legendary is for Possemen only', () => {
  const rar = (tbl) => Object.keys(tbl).map((k) => tbl[k].rarity[0]).join('');
  assert.equal(rar(C.types), 'cccuurrr'); // Even Money, Dozen, Column common; Line, Quad uncommon; Street, Duo, Straight rare
  assert.equal(rar(C.abilities), 'uur'); assert.equal(rar(C.mods), 'cccuu');
  assert.deepEqual(C.offers.pocket.bonus, { common: 0, uncommon: 1, rare: 2 }, 'a plain number, a bonus, a double bonus');
  assert.deepEqual(Object.keys(C.rarity), ['common', 'uncommon', 'rare', 'legendary']);
  for (const tbl of [C.types, C.abilities, C.mods]) for (const k in tbl) assert(C.rarity[tbl[k].rarity] && tbl[k].rarity !== 'legendary', k);
  E.setRandom(E.seeded(21)); const R = E.newRun({ profile: FULL() });
  for (let g = 0; g < 3000; g++) {
    const p = { cat: 'pocket' }; E.OFFERS.pocket.roll(R, p, C.odds.rareItem);
    assert.equal(p.amount, p.kind ? C.kinds[p.kind].add * C.offers.pocket.bonus[p.tier] : 0); assert.equal(!!p.kind, p.tier !== 'common'); assert(p.tier !== 'legendary');
    if (p.tier === 'rare') assert(E.offerText(p).kind.includes(String(C.kinds[p.kind].add * 2)));
    const c = { cat: 'chip' }; E.OFFERS.chip.roll(R, c, C.odds.rareItem);
    assert.equal(c.tier, c.ability ? C.abilities[c.ability].rarity : C.types[c.type].rarity, 'a plain chip has its bet type\'s rarity, an ability chip its ability\'s');
    assert(Object.keys(C.rarity).indexOf(C.types[c.type].rarity) <= Object.keys(C.rarity).indexOf(c.tier), 'an ability chip\'s bet type is no rarer than the ability');
    const m = { cat: 'mod' }; E.OFFERS.mod.roll(R, m, C.odds.rareItem); assert.equal(m.tier, C.mods[m.mod].rarity); assert.equal(m.cost, C.mods[m.mod].cost);
  }
});
t('rarity odds: a Posseman on the shelf 70/23/6/1, an item in a bundle 70/25/5, in a rare bundle 40/35/20/5; a rarity with nothing gives the next one down', () => {
  assert.deepEqual(C.odds, { posse: { common: 0.7, uncommon: 0.23, rare: 0.06, legendary: 0.01 }, item: { common: 0.7, uncommon: 0.25, rare: 0.05 }, rareItem: { common: 0.4, uncommon: 0.35, rare: 0.2, legendary: 0.05 } });
  const N = 40000, share = (roll) => { const n = {}; for (let g = 0; g < N; g++) { const t = roll(); n[t] = (n[t] || 0) + 1; } return (r) => (n[r] || 0) / N; };
  const near = (got, want, what) => assert(Math.abs(got - want) < 0.012, what + ': ' + got + ', want ' + want);
  E.setRandom(E.seeded(11)); const R = E.newRun({ profile: FULL() });
  let s = share(() => { const o = { cat: 'posse' }; E.OFFERS.posse.roll(R, o, C.odds.posse); assert.equal(o.tier, C.posse[o.posse].rarity); return o.tier; });
  near(s('common'), 0.7, 'common Possemen'); near(s('uncommon'), 0.23, 'uncommon'); near(s('rare'), 0.06, 'rare'); near(s('legendary'), 0.01, 'legendary');
  s = share(() => { const o = { cat: 'chip' }; E.OFFERS.chip.roll(R, o, C.odds.item); return o.tier; });
  near(s('common'), 0.7, 'common chips in a bundle'); near(s('uncommon'), 0.25, 'uncommon'); near(s('rare'), 0.05, 'rare'); assert.equal(s('legendary'), 0);
  s = share(() => { const o = { cat: 'chip' }; E.OFFERS.chip.roll(R, o, C.odds.rareItem); return o.tier; });
  near(s('common'), 0.4, 'common chips in a rare bundle'); near(s('uncommon'), 0.35, 'uncommon'); near(s('rare'), 0.25, 'rare, with the legendary share: there are no legendary chips'); assert.equal(s('legendary'), 0);
  s = share(() => { const o = { cat: 'mod' }; E.OFFERS.mod.roll(R, o, C.odds.item); return o.tier; });
  near(s('common'), 0.7, 'common modifiers'); near(s('uncommon'), 0.3, 'uncommon, with the rare share: there are no rare modifiers');
  // a first run: no legendary or locked Possemen, so those rolls come down
  const F = E.newRun({ profile: E.newProfile() });
  s = share(() => { const o = { cat: 'posse' }; E.OFFERS.posse.roll(F, o, C.odds.posse); assert(E.has(F, 'posse', o.posse)); return o.tier; });
  near(s('rare'), 0.07, 'rare on a first run, with the legendary share'); assert.equal(s('legendary'), 0);
  // the shop rolls Possemen from the posse row, and never one you have
  const H = E.newRun({ profile: FULL(), posse: ['undertaker', 'drifter'] }); for (let g = 0; g < 2000; g++) { const o = { cat: 'posse' }; E.OFFERS.posse.roll(H, o, C.odds.posse); assert(o.posse !== 'undertaker' && o.posse !== 'drifter'); }
  assert.equal(C.offers.posse.odds, 'posse'); assert.equal(C.offers.bundle.common.odds, 'item'); assert.equal(C.offers.bundle.rare.odds, 'rareItem');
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
  assert.deepEqual([...kinds].sort(), ['chip', 'mod', 'pocket']);
  assert.deepEqual([C.offers.bundle.common.choices, C.offers.bundle.common.pick, C.offers.bundle.rare.choices, C.offers.bundle.rare.pick], [3, 1, 5, 2]);
});
t('bundles: opening pays, then you must take your picks before the round starts; a rare bundle gives two', () => {
  const item = (mod) => ({ cat: 'mod', tier: 'common', mod, cost: 3 });
  const R = E.newRun(); shelf(R, { cat: 'bundle', shelf: 'bundles', of: 'mod', tier: 'rare', cost: 8, picks: 2, taken: [], items: [item('mult'), item('chips'), item('cash'), item('bounce'), item('magnet')] }, { cat: 'bundle', shelf: 'bundles', of: 'chip', tier: 'common', cost: 4, picks: 1, taken: [], items: [{ cat: 'chip', type: 'line', ability: null, cost: 4 }, { cat: 'chip', type: 'dozen', ability: null, cost: 3 }, { cat: 'chip', type: 'evens', ability: null, cost: 2 }] });
  assert.deepEqual(E.asks(R.offers[0]), ['item']); assert.deepEqual(E.asks(R.offers[0], { item: 1 }), ['item', 'slot']); assert.deepEqual(E.asks(R.offers[1], { item: 0 }), ['item']);
  assert.equal(E.opened(R), -1); assert(E.open(R, 0)); assert.equal(R.cash, 42); assert(!E.open(R, 0), 'already open'); assert.equal(E.opened(R), 0);
  assert(!E.nextRound(R), 'an opened bundle must be used first');
  assert(!E.buy(R, 0, { item: 9, s: 0 })); assert(!E.buy(R, 0, { item: 1 }), 'the item still needs its slot');
  assert(E.buy(R, 0, { item: 1, s: 3 })); assert.equal(R.cash, 42, 'paid once, on opening'); assert(!R.offers[0].sold); assert(!E.nextRound(R));
  assert(!E.buy(R, 0, { item: 1, s: 3 }), 'the same item twice');
  assert(E.buy(R, 0, { item: 4, s: 3 })); assert(R.offers[0].sold); assert.deepEqual(R.chamber[3].mods.map((m) => m.id), ['chips', 'magnet']); assert.equal(E.opened(R), -1);
  assert(E.buy(R, 1, { item: 0 }), 'buy opens and picks in one step for bots'); assert.equal(R.cash, 38); assert(R.offers[1].sold); assert.equal(R.pouch[R.pouch.length - 1].type, 'line');
  assert(E.nextRound(R));
});
t('a bundle cannot be opened when there is no room for its picks', () => {
  const R = E.newRun(); const item = { cat: 'mod', tier: 'common', mod: 'mult', cost: 3 };
  shelf(R, { cat: 'bundle', shelf: 'bundles', of: 'mod', tier: 'rare', cost: 8, picks: 2, taken: [], items: [item, item, item, item, item] }, { cat: 'mod', mod: 'mult', cost: 3 });
  R.chamber.forEach((s) => { while (s.mods.length < 3) s.mods.push({ id: 'cash' }); });
  assert(!E.usable(R, R.offers[0])); assert(!E.usable(R, R.offers[1])); assert(!E.open(R, 0)); assert.equal(R.cash, 50);
  R.chamber[0].mods.pop(); assert(!E.usable(R, R.offers[0]), 'room for one, the bundle gives two'); assert(E.usable(R, R.offers[1]));
  R.chamber[1].mods.pop(); assert(E.usable(R, R.offers[0])); assert(E.open(R, 0));
});
t('shop actions are refused outside the shop, and spins outside the table', () => {
  const R = withHand(['evens'], { posse: ['cook', 'deputy'] }); R.offers = [{ cat: 'chip', type: 'evens', ability: null, cost: 2, sold: false, tier: 'common' }]; R.cash = 50; mod(R, 0, 'mult');
  assert(!E.buy(R, 0)); assert(!E.reroll(R)); assert(!E.cut(R, R.pouch[0].id)); assert(!E.sell(R, 0)); assert(!E.moveMod(R, 0, 0, 1)); assert(!E.nextRound(R)); assert(!E.open(R, 0)); assert.equal(R.cash, 50);
  assert(!E.spin(R), 'no chip down'); assert(!E.next(R));
  R.phase = 'shop'; assert(!E.spin(R)); assert(!E.place(R, 900, 'red')); assert(!E.enter(R)); assert(!E.act(R, { s: 2 }));
  R.phase = 'result'; assert(!E.movePosse(R, 0, 1), 'Possemen move in the shop or while placing'); R.phase = 'floor'; assert(!E.movePosse(R, 0, 1));
});

/* ---------- Possemen ---------- */
// one ball's score with these Possemen and bets, where the ball stops on num. f(R) sets the run up first
const sc = (ids, bets, num, f) => { const R = posse(ids, bets); if (f) f(R); return at(R, num); };
const RED = [['evens', 'red']], BLACK = [['evens', 'black']];
t('Possemen: 56 of them, 26 common, 17 uncommon, 9 rare, 4 legendary; a Posseman costs what its rarity costs: $4, $6, $8, $12', () => {
  const ids = Object.keys(E.POSSE);
  assert.deepEqual(ids.slice().sort(), Object.keys(C.posse).sort(), 'every Posseman has its rule and its numbers');
  assert.equal(ids.length, 56);
  assert.deepEqual(Object.keys(C.rarity).map((r) => ids.filter((id) => C.posse[id].rarity === r).length), [26, 17, 9, 4]);
  assert.deepEqual(Object.keys(C.rarity).map((r) => C.rarity[r].cost), [4, 6, 8, 12]);
  assert.equal(new Set(ids.map((id) => C.posse[id].name)).size, 56, 'no two share a name');
  assert.equal(new Set(ids.map((id) => E.posseText(id))).size, 56, 'no two read the same');
  assert.equal(C.posseMax, 5);
});
t('hiring: a Posseman comes from the main shelf at its rarity\'s price, up to 5; never one you have or one already on the shelf; it stays all run and sells for half', () => {
  E.setRandom(E.seeded(3)); const R = E.newRun({ profile: FULL() }); R.phase = 'result'; R.score = 1e6; E.next(R);
  for (let g = 0; g < 300; g++) {
    R.cash = 99; const i = R.offers.findIndex((o) => o.cat === 'posse' && !o.sold);
    if (i >= 0 && R.posse.length < C.posseMax) { const o = R.offers[i], was = R.cash; assert.equal(o.cost, C.rarity[C.posse[o.posse].rarity].cost); assert.equal(o.tier, C.posse[o.posse].rarity); assert(E.buy(R, i)); assert.equal(R.cash, was - o.cost); assert.equal(R.posse[R.posse.length - 1].id, o.posse); assert(o.sold); }
    E.reroll(R);
    const on = R.offers.filter((o) => o.cat === 'posse').map((o) => o.posse);
    assert.equal(new Set(on).size, on.length, 'the same Posseman twice on one shelf'); for (const id of on) assert(!R.posse.some((me) => me.id === id), 'offered one you have');
  }
  assert.equal(R.posse.length, 5);
  const full = R.offers.findIndex((o) => o.cat === 'posse'); assert(!E.usable(R, R.offers[full])); const cash = R.cash; assert(!E.buy(R, full), 'a sixth is refused'); assert.equal(R.cash, cash);
  const ids = R.posse.map((me) => me.id); E.nextRound(R); if (R.phase === 'floor') E.enter(R);
  assert.deepEqual(R.posse.map((me) => me.id), ids, 'they stay'); assert(!E.sell(R, 0), 'no selling at the table');
  R.phase = 'shop'; const price = R.posse[1].cost; R.cash = 0; assert.equal(E.sellPrice(R.posse[1]), Math.floor(price / 2)); assert(E.sell(R, 1)); assert.equal(R.cash, Math.floor(price / 2)); assert.deepEqual(R.posse.map((me) => me.id), ids.filter((x, k) => k !== 1));
  assert(!E.sell(R, 9)); assert.deepEqual([4, 6, 8, 12].map((cost) => E.sellPrice({ cost })), [2, 3, 4, 6]);
});
t('order: Possemen can be moved in the shop and while placing; it only matters to the Copycat, which does what the one on its left does', () => {
  const R = posse(['copycat', 'redbandana', 'copycat', 'copycat', 'cook'], RED);
  assert.equal(at(R, 16).posseMult, 3 * C.posse.redbandana.mult, 'the first has nobody to copy; a Copycat next to a Copycat copies what that one copies');
  assert.deepEqual(at(R, 16).posseBy.map((e) => [e.k, e.id, e.copy]), [[1, 'redbandana', false], [2, 'redbandana', true], [3, 'redbandana', true]]);
  assert.deepEqual(R.posse.map((me, k) => E.copyOf(R, k)), [-1, null, 1, 1, null]);
  assert.equal(E.posseValue(R, 0), E.say.copying(null)); assert.equal(E.posseValue(R, 2), E.say.copying('redbandana')); assert.match(E.posseValue(R, 2), /Red Bandana/);
  assert(E.movePosse(R, 0, 4)); assert.deepEqual(R.posse.map((me) => me.id), ['redbandana', 'copycat', 'copycat', 'cook', 'copycat']);
  assert.equal(at(R, 16).posseMult, 3 * C.posse.redbandana.mult); assert.equal(E.copyOf(R, 4), 3, 'now it copies the Cook');
  assert(!E.movePosse(R, 0, 0)); assert(!E.movePosse(R, 0, 5)); assert(!E.movePosse(R, 7, 0));
  E.spin(R, idx(R, 16)); assert(!E.movePosse(R, 0, 1), 'not on the result screen'); R.phase = 'shop'; assert(E.movePosse(R, 0, 1));
  // order changes nothing else: every +Mult is added first, then every xMult
  const A = sc(['horseshoe', 'redbandana', 'preacher'], RED, 16), B = sc(['redbandana', 'preacher', 'horseshoe'], RED, 16);
  assert.equal(A.mult, (1 + 3) * C.posse.horseshoe.times * 2); assert.equal(B.mult, A.mult); assert.equal(A.total, 10 * A.mult);
  // a copy uses the numbers and the saved value of the one it copies, and saved values move on once, not once per copy
  const D = posse(['drifter', 'copycat'], BLACK); E.spin(D, idx(D, 16)); assert.deepEqual(D.posse.map((me) => me.v), [1, 0]);
  const P = posse(['powder', 'copycat'], RED); assert.equal(at(P, 16).mult, 100); E.spin(P, idx(P, 16)); assert.equal(P.posse[0].v, 9);
  const K = posse(['cook', 'copycat', 'prospector', 'copycat'], RED); E.spin(K, idx(K, 16)); K.score = 1e6; const left = K.spinsLeft; E.next(K);
  assert.equal(K.cleared.pay, C.cash.perRound + (C.cash.perSpare + 2 * C.posse.prospector.spare) * left + 2 * C.posse.cook.cash);
});
t('Undertaker: +10 for each chip that misses, added after Mult, so Mult never touches it', () => {
  let s = sc(['undertaker'], BLACK, 16); assert.equal(s.chips, 0); assert.equal(s.after, 10); assert.equal(s.total, 10, 'a lone miss still scores');
  s = sc(['undertaker'], [['evens', 'red'], ['evens', 'red'], ['evens', 'black']], 16, (R) => mod(R, 0, 'mult', 2));
  const m = 1 + 2 * C.mods.mult.add; assert.equal(s.mult, m); assert.equal(s.chips, 10); assert.equal(s.total, 10 * m + 10); assert.notEqual(s.total, (10 + 10) * m);
  s = sc(['undertaker', 'powder'], [['evens', 'black'], ['dozen', 1]], 16); assert.equal(s.mult, 10); assert.equal(s.total, 20, 'x10 Mult and still +10 a chip');
  assert.equal(sc(['undertaker'], RED, 16).after, 0);
  const R = posse(['undertaker'], [['evens', 'black'], ['evens', 'black']]); const r = E.spin(R, idx(R, 16)); assert.equal(r.total, 20); assert.equal(R.score, 20); assert.equal(R.log[0].after, 20);
  const B = underBoss(posse(['undertaker'], [['evens', 'red'], ['dozen', 1], ['column', 2]]), 'crowd'); mod(B, 0, 'mult', 3); const b = at(B, 16);
  assert.equal(b.mult, C.bosses.crowd.cap); assert.equal(b.total, b.chips * b.mult + 20, 'added after the boss cap too');
});
t('the score: wins, less losses, plus bonus Score, never below 0, times Mult; losses come off bonus Score too', () => {
  const R = posse([], [['evens', 'red'], ['evens', 'black'], ['evens', 'black']]); mod(R, 0, 'chips');
  let s = at(R, 16); assert.equal(s.net, 10 - 20 + C.mods.chips.add); assert.equal(s.chips, Math.max(0, s.net));
  s = sc(['gravedigger'], [['evens', 'red'], ['evens', 'black'], ['dozen', 1]], '0'); assert.equal(s.net, -30 + C.posse.gravedigger.score); assert.equal(s.chips, 20); assert.equal(s.total, 20);
  s = sc(['cardsharp'], [['evens', 'red'], ['dozen', 1], ['dozen', 3]], 16); assert.equal(s.net, 10 - 20 + C.posse.cardsharp.score); assert.equal(s.total, 10);
});
t('commons that add on a kind of spin: Barkeep, Grave Digger, Deputy, Night Watchman, Hermit, Rustler, Surveyor, Blacksmith, Mapmaker, Mule Skinner', () => {
  const N = C.posse;
  let R = posse(['barkeep'], BLACK); assert.equal(at(R, 16).mult, 1); assert.equal(E.posseValue(R, 0), ''); E.spin(R, idx(R, 16)); assert.equal(R.posse[0].v, 1);
  R = posse(['barkeep'], RED); R.posse[0].v = 1; assert.equal(at(R, 16).mult, 1 + N.barkeep.mult); assert.equal(at(R, 17).mult, 1 + N.barkeep.mult, 'the next spin, hit or miss'); assert.match(E.posseValue(R, 0), /\+2 Mult/); E.spin(R, idx(R, 16)); assert.equal(R.posse[0].v, 0);
  assert.equal(sc(['gravedigger'], RED, '0').total, N.gravedigger.score - 10); assert.equal(sc(['gravedigger'], RED, '00').posseScore, N.gravedigger.score); assert.equal(sc(['gravedigger'], RED, 16).total, 10);
  assert.equal(sc(['deputy'], RED, 16).mult, 1 + N.deputy.mult); assert.equal(sc(['deputy'], RED, 16, (X) => { X.spinsLeft--; }).mult, 1);
  assert.equal(sc(['nightwatch'], RED, 16).mult, 1); assert.equal(sc(['nightwatch'], RED, 16, (X) => { X.spinsLeft = 1; }).mult, 1 + N.nightwatch.mult);
  assert.equal(sc(['hermit'], RED, 16).mult, 1 + N.hermit.mult); assert.equal(sc(['hermit'], RED, 17).posseMult, N.hermit.mult, 'hit or miss'); assert.equal(sc(['hermit'], [['evens', 'red'], ['evens', 'red']], 16).mult, 1);
  assert.equal(sc(['rustler'], [['evens', 'red'], ['evens', 'red'], ['dozen', 2]], 16).posseScore, 2 * N.rustler.score); assert.equal(sc(['rustler'], [['evens', 'red'], ['evens', 'black'], ['dozen', 2]], 16).posseScore, 0);
  assert.equal(sc(['surveyor'], [['evens', 'red'], ['evens', 'red'], ['dozen', 2]], 16).posseScore, 2 * N.surveyor.score); assert.equal(sc(['surveyor'], [['evens', 'red'], ['evens', 'black'], ['dozen', 2]], 17).posseScore, 3 * N.surveyor.score);
  assert.equal(sc(['blacksmith'], RED, 16).mult, 1); assert.equal(sc(['blacksmith'], RED, 16, (X) => mod(X, 0, 'cash', 2)).mult, 1 + 2 * N.blacksmith.mult); assert.equal(sc(['blacksmith'], RED, 16, (X) => mod(X, 1, 'cash', 3)).mult, 1, 'only the slot that fires');
  R = posse(['mapmaker'], RED); R.wheel.forEach((p) => { p.mult = 0; p.chips = 0; p.cash = 0; }); assert.equal(at(R, 16).posseScore, 0);
  R.wheel[3].mult = 2; R.wheel[9].cash = 2; R.wheel[9].chips = 30; R.wheel[20].chips = 30; assert.equal(at(R, 16).posseScore, 3 * N.mapmaker.score, 'a pocket with two bonuses is one bonus pocket'); assert.equal(at(R, 17).posseScore, 3 * N.mapmaker.score, 'every spin'); assert.equal(E.posseValue(R, 0), '+15 Score');
  R = posse(['mule'], RED); assert.equal(R.pouch.length, 12); assert.equal(at(R, 16).mult, 1 + 4 * N.mule.mult); R.pouch.pop(); assert.equal(at(R, 16).mult, 1 + 3 * N.mule.mult); assert.equal(E.posseValue(R, 0), '+3 Mult');
});
t('commons that pay per chip that hits: on red, black, odd, even, low or high; and per bet type', () => {
  const N = C.posse, three = [['evens', 'red'], ['dozen', 2], ['evens', 'black']];
  // 16 is red, even, low. 35 is black, odd, high.
  for (const [id, yes, no] of [['redbandana', 16, 35], ['blackhat', 35, 16], ['oddball', 35, 16], ['evenkeel', 16, 35], ['lowrider', 16, 35], ['highroller', 35, 16]]) {
    assert.equal(sc([id], three, yes).posseMult, N[id].mult * at(posse([], three), yes).hits.length, id); assert.equal(sc([id], three, no).posseMult, 0, id); assert.equal(sc([id], three, '0').posseMult, 0, id + ' on a zero');
  }
  assert.equal(sc(['redbandana'], three, 16).mult, 1 + C.combos.pair.mult + 2 * 3);
  assert.equal(sc(['cardsharp'], [['evens', 'red'], ['evens', 'even'], ['evens', 'black']], 16).posseScore, 2 * N.cardsharp.score);
  assert.equal(sc(['ranchhand'], [['dozen', 2], ['dozen', 2], ['evens', 'red']], 16).posseScore, 2 * N.ranchhand.score); assert.equal(sc(['ranchhand'], [['dozen', 1]], 16).posseScore, 0);
  assert.equal(sc(['farmhand'], [['column', 1], ['dozen', 2]], 16).posseScore, N.farmhand.score);
  assert.equal(sc(['lineman'], [['line', 3], ['line', 3]], 16).posseMult, 2 * N.lineman.mult);
  const q = E.spots('quad').find((w) => E.covers('quad', w, 16)), st = E.spots('street').find((w) => E.covers('street', w, 16));
  assert.equal(sc(['fiddler'], [['quad', q]], 16).posseMult, N.fiddler.mult); assert.equal(sc(['brakeman'], [['street', st], ['evens', 'red']], 16).posseMult, N.brakeman.mult);
  for (const id of ['cardsharp', 'ranchhand', 'farmhand', 'lineman', 'fiddler', 'brakeman']) assert(C.types[N[id].type], id);
});
t('commons about cash and the pouch: Cook, Prospector, Tax Man pay when a round is cleared; Trader is in the pouch test', () => {
  const clear = (ids, over, left) => { const R = posse(ids, RED); E.spin(R, idx(R, 17)); R.score = E.target(R) + over; R.spinsLeft = left; const was = R.cash; E.next(R); assert.equal(R.cash - was, R.cleared.pay); return R.cleared; };
  const base = C.cash.perRound;
  assert.equal(clear([], 0, 2).pay, base + 2 * C.cash.perSpare);
  let c = clear(['cook'], 0, 0); assert.equal(c.pay, base + C.posse.cook.cash); assert.deepEqual(c.extra, [{ k: 0, id: 'cook', cash: 3 }]);
  c = clear(['prospector'], 0, 3); assert.equal(c.pay, base + 3 * (C.cash.perSpare + C.posse.prospector.spare)); assert.equal(c.perSpare, 2); assert.equal(clear(['prospector'], 0, 0).pay, base);
  c = clear(['taxman'], 149, 0); assert.equal(c.pay, base + 2 * C.posse.taxman.cash); assert.equal(clear(['taxman'], 49, 0).pay, base); assert.deepEqual(clear(['taxman'], 49, 0).extra, []);
  assert.match(E.say.clearedPay(clear(['cook', 'taxman'], 100, 1)), /^You get \$10: \$4 for clearing, plus \$1 for the 1 spin left, \$3 from Cook and \$2 from Tax Man\.$/);
});
t('uncommons that save up: Drifter, Banker, Doc, Collector, Bounty Hunter', () => {
  const N = C.posse, spun = (id, bets, num, v) => { const R = posse([id], bets); if (v != null) R.posse[0].v = v; E.spin(R, idx(R, num)); return R.posse[0].v; };
  // Drifter: +1 Mult saved each spin with no hit; the next hit gets it all
  assert.equal(spun('drifter', BLACK, 16, 2), 3); assert.equal(spun('drifter', RED, 16, 3), 0);
  let R = posse(['drifter'], RED); R.posse[0].v = 3; assert.equal(at(R, 16).mult, 1 + 3 * N.drifter.mult); assert.equal(at(R, 17).posseMult, 0, 'nothing on a miss'); assert.equal(E.posseValue(R, 0), '+3 Mult saved');
  // Banker: 5 Score saved for each chip that misses; the next hit scores it all, and that spin's misses start the next pile
  assert.equal(spun('banker', [['evens', 'black'], ['dozen', 1]], 16, 5), 15); assert.equal(spun('banker', [['evens', 'red'], ['dozen', 1]], 16, 20), 5); assert.equal(spun('banker', RED, 16, 20), 0);
  R = posse(['banker'], [['evens', 'red'], ['dozen', 1]]); R.posse[0].v = 20; assert.equal(at(R, 16).posseScore, 20); assert.equal(at(R, 16).net, 10 - 10 + 20); assert.equal(at(R, 35).posseScore, 0); assert.equal(E.posseValue(R, 0), '+20 Score saved');
  // Doc: Score saved each spin a chip hits (any hit keeps the run going); the next spin with no hit scores it all
  assert.equal(spun('doc', [['evens', 'red'], ['dozen', 1]], 16, 20), 20 + C.posse.doc.score, 'one hit among misses still counts'); assert.equal(spun('doc', BLACK, 16, 30), 0);
  R = posse(['doc'], BLACK); R.posse[0].v = 30; assert.equal(at(R, 16).total, 30 - 10, 'the miss still costs its bet'); assert.equal(at(R, 17).posseScore, 0, 'nothing while you keep hitting');
  const r = E.spin(R, idx(R, 16)); assert.equal(r.total, 20); assert.equal(R.posse[0].v, 0);
  // Collector: +1 Mult for good each combo made. Bounty Hunter: +1 Mult for good each round cleared
  assert.equal(spun('collector', [['evens', 'red'], ['dozen', 2]], 16, 2), 3); assert.equal(spun('collector', [['evens', 'red'], ['dozen', 1]], 16, 2), 2);
  assert.equal(spun('collector', [['evens', 'red'], ['dozen', 2], ['column', 1]], 16, 0), 1, 'a chip counts toward one combo, so this is one Cross');
  R = posse(['collector'], RED); R.posse[0].v = 4; assert.equal(at(R, 16).mult, 5); assert.equal(at(R, 17).posseMult, 4); assert.equal(E.posseValue(R, 0), '+4 Mult');
  R = posse(['bounty'], RED); assert.equal(at(R, 16).mult, 1); E.spin(R, idx(R, 16)); R.score = 1e6; E.next(R); assert.equal(R.posse[0].v, 1); E.nextRound(R); assert.equal(E.scoreAt(R, 0).posseMult, N.bounty.mult);
  E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); E.spin(R); E.next(R); assert.equal(R.posse[0].v, 1, 'only when a round is cleared');
});
t('uncommons that change the bet: Gambler, Gunsmith, Marksman, Wrangler, Moneylender, Horseshoe', () => {
  const N = C.posse;
  let R = posse(['gambler'], [['evens', 'red'], ['evens', 'black']]); assert.deepEqual(E.stakes(R, R.placed.length ? { type: 'evens' } : null), { bet: 10, win: 10, lose: 5 }); assert.equal(at(R, 16).net, 5); assert.equal(at(R, '0').net, -10);
  R = posse(['gunsmith'], [['straight', 16], ['evens', 'red']]);
  for (const t of Object.keys(C.types)) { const s = E.stakes(R, { type: t }), k = N.gunsmith.types.includes(t) ? 2 : 1; assert.deepEqual(s, { bet: 10 * k, win: 10 * k * C.types[t].odds, lose: 10 * k }, t); }
  assert.equal(at(R, 16).won, 700 + 10); assert.equal(at(R, 35).lost, 20 + 10);
  R = posse(['marksman'], [['straight', 16]]); assert.deepEqual(E.stakes(R, { type: 'straight' }), { bet: 10, win: 700, lose: 10 }); assert.deepEqual(E.stakes(R, { type: 'duo' }), { bet: 10, win: 170, lose: 10 }); assert.equal(at(R, 16).total, 700);
  R = posse(['gunsmith', 'marksman'], [['straight', 16]]); assert.deepEqual(E.stakes(R, { type: 'straight' }), { bet: 20, win: 1400, lose: 20 });
  R = posse(['wrangler'], [['dozen', 2], ['column', 1], ['evens', 'red']]); assert.equal(E.stakes(R, { type: 'dozen' }).win, 10 * C.posse.wrangler.odds); assert.equal(E.stakes(R, { type: 'column' }).win, 10 * C.posse.wrangler.odds); assert.equal(E.stakes(R, { type: 'evens' }).win, 10); assert.equal(at(R, 16).won, 20 * C.posse.wrangler.odds + 10);
  assert.equal(E.stakes(underBoss(posse(['wrangler'], [['dozen', 2]]), 'dozens'), { type: 'dozen' }).win, 5 * C.posse.wrangler.odds, 'the boss still halves it');
  R = posse(['moneylender'], RED); R.cash = 14; assert.equal(at(R, 16).mult, 1 + 2 * N.moneylender.mult); R.cash = 4; assert.equal(at(R, 16).mult, 1); R.cash = 25; assert.equal(E.posseValue(R, 0), '+5 Mult');
  assert.equal(sc(['horseshoe'], RED, 16, (X) => mod(X, 0, 'mult')).mult, (1 + C.mods.mult.add) * N.horseshoe.times); assert.equal(sc(['horseshoe'], RED, 17).mult, 1); assert.equal(sc(['horseshoe'], RED, 16).total, 10 * N.horseshoe.times);
});
t('uncommons that change combos: Matchmaker and Cartographer add Mult to one; Hoarder makes a Stack need 2 chips', () => {
  const N = C.posse;
  assert.equal(sc(['matchmaker'], [['evens', 'red'], ['dozen', 2]], 16).mult, 1 + C.combos.pair.mult + N.matchmaker.mult); assert.equal(sc(['matchmaker'], [['evens', 'red'], ['dozen', 1]], 16).mult, 1);
  assert.equal(sc(['cartographer'], [['dozen', 2], ['column', 1]], 16).mult, 1 + C.combos.cross.mult + N.cartographer.mult); assert.equal(sc(['cartographer'], [['evens', 'red'], ['dozen', 2]], 16).posseMult, 0);
  let R = posse(['hoarder'], [['evens', 'red'], ['evens', 'red']]); assert.deepEqual(at(R, 16).combos.map((c) => c.id), ['stack']); assert.equal(at(R, 16).mult, 1 + C.combos.stack.mult);
  assert.deepEqual(at(posse([], [['evens', 'red'], ['evens', 'red']]), 16).combos, []); assert.equal(C.combos.stack.same, 3, 'the table itself is untouched');
  assert.match(E.say.comboRule('stack', R), /2 chips/); assert.match(E.say.comboRule('stack'), /3 chips/); assert.equal(E.comboDef(R, 'stack').same, 2);
  R = posse(['hoarder'], [['evens', 'red'], ['evens', 'red'], ['evens', 'red']]); assert.equal(at(R, 16).combos.length, 1, 'three chips are still one Stack');
});
t('rares: Outlaw, Preacher, Bandleader, Pit Boss, Rainmaker', () => {
  const N = C.posse;
  let s = sc(['outlaw'], BLACK, 16, (X) => mod(X, 0, 'mult')); assert.equal(s.chips, N.outlaw.score); assert.equal(s.total, N.outlaw.score * (1 + C.mods.mult.add), 'the least Score, then Mult'); assert.equal(s.floorBy, 'outlaw');
  s = sc(['outlaw'], RED, 16); assert.equal(s.chips, 20); assert.equal(s.floorBy, 'outlaw'); s = sc(['outlaw'], [['dozen', 2]], 16); assert.equal(s.chips, 20); assert.equal(s.floorBy, null, 'a spin that scores more is left alone'); assert.equal(sc(['outlaw'], [['dozen', 2], ['evens', 'red']], 16).chips, 30);
  assert.equal(sc(['preacher'], [['evens', 'red'], ['dozen', 2]], 16).mult, (1 + C.combos.pair.mult) * N.preacher.times); assert.equal(sc(['preacher'], [['evens', 'red'], ['dozen', 1]], 16).mult, 1); assert.equal(sc(['preacher'], RED, 17).mult, 1);
  assert.equal(sc(['bandleader', 'cook', 'drifter', 'outlaw', 'judge'], RED, 16).posseMult, 3 * N.bandleader.mult, 'uncommon, rare and legendary count; a common and itself do not'); assert.equal(sc(['bandleader'], RED, 16).mult, 1);
  let R = posse(['cook', 'bandleader', 'gambler'], RED); assert.equal(E.posseValue(R, 1), '+2 Mult');
  R = posse(['pitboss'], [['evens', 'red'], ['dozen', 3], ['line', 1]]);
  for (const z of ['0', '00']) { s = at(R, z); assert.equal(s.hits.length, 3); assert.equal(s.won, 10 + 20 + 50); assert.equal(s.misses.length, 0); } assert.equal(at(R, 16).hits.length, 1);
  assert.equal(sc(['pitboss', 'preacher', 'redbandana'], RED, '0').mult, 2, 'every chip hit, but a zero is not red');
  R = posse(['rainmaker'], RED); const p = R.wheel[idx(R, 16)]; p.chips = 30; p.mult = 2; p.cash = 2; s = at(R, 16);
  assert.equal(s.pocketChips, 60); assert.equal(s.pocketMult, 2); assert.equal(s.pocketCash, 2); assert.equal(s.cash, 2); mod(R, 0, 'chips'); assert.equal(at(R, 16).slotChips, C.mods.chips.add, 'only the pocket\'s bonus, not a Score modifier');
  R = posse(['rainmaker', 'copycat'], RED); R.wheel[idx(R, 16)].chips = 30; assert.equal(at(R, 16).pocketChips, 120);
});
t('Powder Monkey: Mult x10, one less each spin whatever the spin does, and it leaves at x1', () => {
  const R = posse(['cook', 'powder'], RED); assert.equal(R.posse[1].v, 10); assert.equal(at(R, 16).mult, 10); assert.equal(at(R, 16).total, 100); assert.equal(E.posseValue(R, 1), 'x10 Mult');
  const r = E.spin(R, idx(R, 17)); assert.equal(R.posse[1].v, 9); assert.deepEqual(r.left, []);
  const T = posse(['powder', 'twinguns'], RED); E.spin(T, idx(T, 16)); assert.equal(T.posse[0].v, 9, 'two balls are one spin');
  const L = posse(['cook', 'powder', 'copycat'], RED); L.posse[1].v = 2; assert.equal(at(L, 16).mult, 4); const l = E.spin(L, idx(L, 16));
  assert.equal(l.total, 40); assert.deepEqual(l.left, [{ k: 1, id: 'powder' }]); assert.deepEqual(L.posse.map((me) => me.id), ['cook', 'copycat']); assert.equal(E.say.left(l.left.map((e) => e.id)), 'Powder Monkey has left your posse.');
  assert.equal(L.log[0].posse, 'cook powder:2 copycat');
});
t('Snake Oil Salesman: starts at x1 and gains x0.2 each time you buy something after he is hired; an opened bundle is one buy; new offers and removing a chip are not', () => {
  const R = posse(['snakeoil'], RED); assert.equal(at(R, 16).mult, 1); assert.equal(E.posseValue(R, 0), 'x1 Mult');
  shelf(R, { cat: 'posse', posse: 'cook', cost: 4 }, { cat: 'mod', mod: 'mult', cost: 3 }, { cat: 'bundle', of: 'chip', tier: 'rare', cost: 8, picks: 2, taken: [], items: [0, 1, 2, 3, 4].map(() => ({ cat: 'chip', type: 'evens', ability: null })) }, { cat: 'posse', posse: 'snakeoil', cost: 8 });
  assert(E.buy(R, 0)); assert.equal(R.posse[0].v, 1); assert(E.buy(R, 1, { s: 2 })); assert.equal(R.posse[0].v, 2);
  assert(E.open(R, 2)); assert.equal(R.posse[0].v, 3); assert(E.buy(R, 2, { item: 0 })); assert(E.buy(R, 2, { item: 1 })); assert.equal(R.posse[0].v, 3, 'the picks are part of the one buy');
  assert(!E.buy(R, 1, { s: 2 })); E.reroll(R); E.cut(R, R.pouch[0].id); assert.equal(R.posse[0].v, 3);
  R.phase = 'place'; assert.equal(at(R, 16).mult, 1.6); assert.equal(at(R, 16).total, 16); assert.equal(E.posseValue(R, 0), 'x1.6 Mult');
  R.posse[0].v = 500; assert.equal(at(R, 16).mult, C.posse.snakeoil.max, 'capped'); assert.equal(E.posseValue(R, 0), 'x' + C.posse.snakeoil.max + ' Mult'); assert(E.posseText('snakeoil').endsWith(', up to x' + C.posse.snakeoil.max + '.'));
  const N = E.newRun({ profile: FULL() }); shelf(N, { cat: 'posse', posse: 'snakeoil', cost: 8 }); E.buy(N, 0); assert.equal(N.posse[0].v, 0, 'hiring him is not a buy he counts');
});
t('Gold Rush: Mult x2 with $10, x3 with $20, x4 with $30', () => {
  const R = posse(['goldrush'], RED);
  for (const [cash, x] of [[0, 1], [9, 1], [10, 2], [19, 2], [20, 3], [30, 4], [57, 6]]) { R.cash = cash; assert.equal(at(R, 16).mult, x, '$' + cash); assert.equal(E.posseValue(R, 0), 'x' + x + ' Mult'); }
  R.cash = 20; mod(R, 0, 'mult'); assert.equal(at(R, 16).mult, (1 + C.mods.mult.add) * 3); assert.equal(at(R, 17).mult, (1 + C.mods.mult.add) * 3);
});
t('Judge: boss rules don\'t apply; the boss round\'s target still stands, and so does your character', () => {
  for (const b of Object.keys(E.BOSSES)) { const R = underBoss(posse(['judge'], RED), b); assert.equal(E.scoreAt(R, idx(R, 16)).boss, null, b); assert.equal(E.target(R), C.targets[0][C.house.rounds]); }
  assert.equal(at(underBoss(posse(['judge'], RED), 'outside'), 16).won, 10); assert.equal(at(underBoss(posse([], RED), 'outside'), 16).won, 5);
  const L = underBoss(posse(['judge'], RED), 'lock'); const r = E.spin(L, idx(L, '0')); assert.equal(r.locked, 0); assert.deepEqual(L.held, []);
  const F = underBoss(posse(['judge'], RED), 'flat'); mod(F, 0, 'mult'); assert.equal(at(F, 16).mult, 1 + C.mods.mult.add);
  const P = E.floorPlan(posse(['judge'], RED)); assert(P[P.length - 1].boss, 'the menu still shows the boss you would have faced');
});
t('Accountant: what you score over a round\'s target comes off this floor\'s boss target, never below 0, and starts over each floor', () => {
  const R = posse(['accountant'], RED), boss = C.house.rounds + 1, full = C.targets[0][C.house.rounds];
  assert.equal(E.targetFor(R, boss), full); E.spin(R, idx(R, 16)); R.score = E.target(R) + 70; E.next(R);
  assert.equal(R.cleared.off, 70); assert.equal(R.off, 70); assert.equal(E.targetFor(R, boss), full - 70); assert.equal(E.targetFor(R, 2), C.targets[0][1], 'only the boss round'); assert.equal(E.floorPlan(R)[C.house.rounds].target, full - 70);
  assert.equal(E.targetFor(R, 2 * boss), C.targets[1][C.house.rounds], 'only this floor\'s boss'); assert.match(E.say.bossOff(70), /70/);
  E.nextRound(R); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); E.spin(R); R.score = E.target(R) + 1e5; R.phase = 'result'; E.next(R); assert.equal(E.targetFor(R, boss), 0);
  while (R.round < boss) { R.phase = 'shop'; E.nextRound(R); }
  assert.equal(E.target(R), 0); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); E.spin(R); const off = R.off; R.score += 500; R.phase = 'result'; E.next(R); assert.equal(R.cleared.off, 0, 'the boss round itself banks nothing'); assert.equal(R.off, off);
  R.phase = 'shop'; E.nextRound(R); assert.equal(R.phase, 'floor'); assert.equal(R.off, 0); assert.equal(E.targetFor(R, 2 * boss), C.targets[1][C.house.rounds]);
  const N = posse([], RED); E.spin(N, idx(N, 16)); N.score = 1e4; E.next(N); assert.equal(N.off, 0); assert.equal(N.cleared.off, 0);
  const D = posse(['accountant', 'copycat'], RED); E.spin(D, idx(D, 16)); D.score = E.target(D) + 30; E.next(D); assert.equal(D.off, 60);
});
t('Stranger: the third of the wheel each ball lands in is decided and shown before you bet, and the ball really lands there, with Bounce, Magnet and Twin Guns too', () => {
  const R0 = posse([], RED); assert.deepEqual(R0.fate, []); assert(E.chances(R0).every((c) => Math.abs(c - 1 / 38) < 1e-12));
  assert.deepEqual([0, 1, 2].map((k) => R0.wheel.filter((p, i) => E.arcOf(R0, i) === k).length), [13, 13, 12], 'three arcs in wheel order');
  assert.deepEqual(R0.wheel.map((p, i) => E.arcOf(R0, i)), R0.wheel.map((p, i) => (i < 13 ? 0 : i < 26 ? 1 : 2)));
  const seen = [0, 0, 0]; let spins = 0, bounced = 0;
  for (let g = 0; g < 600; g++) {
    E.setRandom(E.seeded(1000 + g));
    const ids = ['stranger'].concat(g % 2 ? ['twinguns'] : [], g % 5 === 0 ? ['copycat'] : []), R = withHand(['evens', 'dozen', 'straight'], { posse: ids });
    if (g % 3 === 0) mod(R, 0, 'bounce', 2); if (g % 4 === 0) mod(R, 0, 'magnet', 3);
    const n = g % 2 ? (g % 5 === 0 ? 3 : 2) : 1, fate = R.fate.slice(); assert.equal(fate.length, n, 'decided when the chips are dealt, one part per ball'); fate.forEach((a) => { assert(a >= 0 && a < 3); seen[a]++; });
    E.place(R, 900, g % 2 ? 'red' : 'black'); E.place(R, 901, 1 + (g % 3)); E.place(R, 902, R.wheel[g % 38].num); E.movePosse(R, 0, R.posse.length - 1);
    assert.deepEqual(R.fate, fate, 'placing chips and moving Possemen never changes it');
    for (let b = 0; b < n; b++) {
      const ch = E.chances(R, R.placed, b); assert(Math.abs(ch.reduce((x, y) => x + y, 0) - 1) < 1e-9); ch.forEach((c, i) => assert.equal(c > 0, E.arcOf(R, i) === fate[b], 'the odds shown are for that part only'));
      const rows = E.outcomes(R, R.placed, 4, b); assert.equal(rows.reduce((x, o) => x + o.n, 0), R.wheel.filter((p, i) => E.arcOf(R, i) === fate[b]).length);
    }
    const r = E.spin(R); assert.deepEqual(r.fate, fate); assert.equal(r.balls.length, n);
    r.balls.forEach((ball, b) => { assert.equal(E.arcOf(R, ball.index), fate[b], 'ball ' + b + ' landed outside its part'); for (const num of ball.missed) { bounced++; assert.equal(E.arcOf(R, idx(R, num)), fate[b], 'a bounce left its part'); } });
    spins++;
    E.next(R); if (R.phase === 'place') assert.equal(R.fate.length, n, 'a new part for the next spin');
  }
  assert(bounced > 30); for (const [k, share] of [[0, 13 / 38], [1, 13 / 38], [2, 12 / 38]]) assert(Math.abs(seen[k] / (seen[0] + seen[1] + seen[2]) - share) < 0.05, 'part ' + k + ' comes up as often as its share of the wheel');
  // a bet outside the part cannot hit, and the page's odds say so
  const R = posse(['stranger'], []); const a = R.fate[0], inside = R.wheel.find((p, i) => E.arcOf(R, i) === a && p.num !== '0' && p.num !== '00').num, outside = R.wheel.find((p, i) => E.arcOf(R, i) !== a && p.num !== '0' && p.num !== '00').num;
  assert.equal(E.odds(R, 'straight', outside).pct, 0); assert.equal(E.odds(R, 'straight', inside).pct, Math.round(100 / (a === 2 ? 12 : 13)));
  // a Magnet pulls inside the part only
  const T = posse(['stranger'], RED); mod(T, 0, 'magnet'); const w = E.weights(T);
  T.wheel.forEach((p, i) => assert.equal(w[i], E.arcOf(T, i) !== T.fate[0] ? 0 : E.covers('evens', 'red', p.num) ? 1 + C.mods.magnet.pull : 1));
  // without the Stranger nothing is decided ahead, and selling him clears it
  T.phase = 'shop'; E.sell(T, 0); E.nextRound(T); assert.deepEqual(T.fate, []);
  assert.match(E.posseText('stranger'), /lights up a third/);
});
t('Twin Guns with Possemen: each ball is settled in full before the next, so what a Posseman saves from ball 1 is there for ball 2', () => {
  const R = posse(['twinguns', 'drifter', 'banker'], BLACK); const r = E.spin(R, [idx(R, 16), idx(R, 17)]);
  assert.equal(r.balls[0].total, 0); assert.equal(r.balls[1].mult, 1 + C.posse.drifter.mult); assert.equal(r.balls[1].chips, 10 + C.posse.banker.score); assert.equal(r.total, 30); assert.deepEqual(R.posse.map((me) => me.v), [0, 0, 0]);
  assert.equal(r.balls.length, 2);
});
/* ---------- characters ---------- */
t('a run starts as the Sheriff or the Desperado; the Sharpshooter and the Quick Hand are locked until unlocked', () => {
  assert.deepEqual(Object.keys(E.CHARS), ['sheriff', 'desperado', 'sharpshooter', 'quickhand']);
  const P = E.newProfile();
  assert.deepEqual(Object.keys(E.CHARS).filter((c) => E.openWith(P.unlocked, 'char', c)), ['sheriff', 'desperado']);
  assert.equal(E.newRun({ char: 'desperado', profile: P }).char, 'desperado');
  assert.equal(E.newRun({ char: 'sharpshooter', profile: P }).char, 'sheriff', 'a locked character falls back');
  assert.equal(E.newRun({ char: 'quickhand', profile: FULL() }).char, 'quickhand');
  assert.equal(C.unlocks.sharpshooter.stat, 'wins'); assert.equal(C.unlocks.quickhand.stat, 'bestWin');
  for (const c in E.CHARS) { assert(C.chars[c].name); assert(E.charText(c).length > 10); }
});
t('the Sheriff: the first spin of every round gets +3 Mult, and the boss rule never touches it', () => {
  const R = withHand(['evens'], { char: 'sheriff' }); E.place(R, 900, 'red');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1 + C.chars.sheriff.mult); assert.equal(E.scoreAt(R, idx(R, 16)).heroMult, 3);
  E.spin(R, idx(R, 16)); assert.equal(R.score, 40); E.next(R);
  R.hand = [one('evens')]; E.place(R, 950, 'red');
  assert.equal(E.scoreAt(R, idx(R, 16)).mult, 1, 'only the first spin');
  const B = underBoss(withHand(['evens'], { char: 'sheriff' }), 'outside'); E.place(B, 900, 'red');
  assert.equal(E.bossNow(B), null); assert.equal(E.scoreAt(B, idx(B, 16)).total, 10 * 4);
  E.spin(B, idx(B, 17)); E.next(B); B.hand = [one('evens')]; E.place(B, 950, 'red');
  assert.equal(E.bossNow(B), 'outside'); assert.equal(E.scoreAt(B, idx(B, 16)).total, 5);
});
t('the Desperado: the same 12-chip pouch and minimum of 5 as everyone, and +1 Mult for each chip under 12, up to +7', () => {
  const R = E.newRun({ char: 'desperado' }); R.phase = 'shop'; R.cash = 20;
  assert.equal(R.pouch.length, 12); assert(!E.CHARS.desperado.minPouch, 'his own lower minimum is gone');
  const hero = (n) => { const X = withHand(['evens'], { char: 'desperado' }); X.pouch = X.pouch.slice(0, n); E.place(X, 900, 'red'); return at(X, 16).heroMult; };
  assert.deepEqual([12, 11, 9, 6, 5].map(hero), [0, 1, 3, 6, 7]); assert.equal(hero(14), 0, 'a bigger pouch: nothing'); assert.equal(hero(3), 7, 'never more than at the minimum');
  for (let k = 0; k < 7; k++) assert(E.cut(R, R.pouch[R.pouch.length - 1].id));
  assert(!E.cut(R, R.pouch[0].id)); assert.equal(R.pouch.length, 5); assert.equal(R.cash, 13, 'he pays to cut like everyone');
  R.offers = []; E.nextRound(R); for (const c of R.hand.slice(0, 3)) E.place(R, c.id, 'red');
  const s = at(R, 16); assert.equal(s.heroMult, 7); assert.equal(s.mult, 1 + 7 + C.combos.stack.mult);
  assert.equal(E.charText('desperado'), '+1 Mult for each chip your pouch is short of 12. At 5 chips, the fewest you can have, that\'s +7 Mult.');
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
t('a first run\'s shop only holds what is unlocked; unlocks add items to the pool; a fresh profile has enough Possemen to fill the shelf', () => {
  const locked = Object.values(C.unlocks).filter((u) => ['type', 'mod', 'ability', 'posse'].includes(u.kind));
  assert(locked.length >= 30);
  for (const prof of [E.newProfile(), FULL()]) {
    E.setRandom(E.seeded(17)); const R = E.newRun({ profile: prof }), seen = new Set();
    for (let g = 0; g < 2500; g++) { R.offers = null; R.phase = 'result'; R.score = 1e6; R.round = 3; E.next(R); const walk = (o) => { if (o.type) seen.add('type:' + o.type); if (o.mod) seen.add('mod:' + o.mod); if (o.ability) seen.add('ability:' + o.ability); if (o.posse) seen.add('posse:' + o.posse); (o.items || []).forEach(walk); }; R.offers.forEach(walk); }
    for (const u of locked) assert.equal(seen.has(u.kind + ':' + u.id), prof.unlocked.length > 0, u.kind + ' ' + u.id);
    for (const k of ['type:evens', 'type:dozen', 'type:column', 'mod:mult', 'mod:magnet', 'ability:charm', 'posse:undertaker', 'posse:drifter', 'posse:outlaw']) assert(seen.has(k), k + ' is there from the first run');
  }
  const open = (r) => Object.keys(E.POSSE).filter((id) => C.posse[id].rarity === r && E.openWith([], 'posse', id));
  assert(open('common').length >= 12, 'enough commons to fill a shop many times over'); assert(open('uncommon').length >= 5); assert(open('rare').length >= 2); assert.equal(open('legendary').length, 0, 'legendaries wait for a win');
  // the ladder: every legendary sits in a harder challenge's batch
  for (const u of Object.values(C.unlocks)) if (u.kind === 'posse' && C.posse[u.id].rarity === 'legendary') assert(u.on >= 1, u.id);
});
t('progress is banked once per run: sums add up across runs, an acute goal needs one big moment', () => {
  const P = E.newProfile(), R = E.newRun();
  assert.deepEqual(E.bank(P, R, 'a'), [], 'a run in progress banks nothing'); assert.equal(P.banked, null);
  const U = C.unlocks, has = (got, yes, no) => { for (const u of yes) assert(got.includes(u), u + ' opens'); for (const u of no) assert(!got.includes(u), u + ' stays locked'); };
  R.over = 'lost'; R.stats.sum.roundsCleared = U.street.at; R.stats.max.bestSpin = U.taxman.at - 1;
  has(E.bank(P, R, 'a'), ['bounce', 'lowrider', 'street'], ['highroller', 'quad', 'taxman']); assert.deepEqual(E.bank(P, R, 'a'), [], 'the same run twice'); assert.equal(P.sum.roundsCleared, U.street.at); assert.equal(P.sum.runs, 1);
  assert.deepEqual(E.progress(P, 'quad'), { have: U.street.at, need: U.quad.at });
  const R2 = E.newRun(); R2.over = 'lost'; R2.stats.sum.roundsCleared = U.quad.at - U.street.at; R2.stats.max.bestSpin = U.taxman.at - 1;
  has(E.bank(P, R2, 'b'), ['quad', 'highroller', 'farmhand'], ['taxman', 'rainmaker']); // cumulative: the rounds of two runs add up. Acute: two near misses do not
  const R3 = E.newRun({ profile: P }); assert(E.has(R3, 'type', 'quad')); assert(!E.has(R3, 'type', 'straight')); assert(E.has(R3, 'type', 'evens')); assert(E.has(R3, 'type', 'column'), 'Column is there from the first run');
  assert(E.has(R3, 'posse', 'lowrider')); assert(!E.has(R3, 'posse', 'judge')); assert(E.has(R3, 'posse', 'undertaker'));
  R3.over = 'lost'; R3.stats.max.bestSpin = U.taxman.at;
  assert.deepEqual(E.bank(P, R3, 'c').sort(), ['rainmaker', 'taxman'], 'the big spin, and a third run'); assert.deepEqual(E.bank(P, E.newRun(), 'd'), []);
  assert(E.canLoadProfile(JSON.parse(JSON.stringify(P)))); assert(!E.canLoadProfile({ v: 0, unlocked: [] })); assert(!E.canLoadProfile(null));
});
t('a profile from an older build: unlocks that no longer exist are dropped, and goals its counts already meet open at once', () => {
  const P = { v: E.PROFILE_V, sum: { runs: 2, roundsCleared: C.unlocks.lineman.at, combos: 1 }, max: { bestSpin: C.unlocks.taxman.at }, unlocked: ['bounce', 'street', 'heavy', 'luckyMod', 'sticky'], banked: 'run1' };
  assert(E.canLoadProfile(P), 'the profile keeps its shape, so it is kept');
  const got = E.settle(P);
  assert(!P.unlocked.includes('heavy') && !P.unlocked.includes('luckyMod') && !P.unlocked.includes('sticky'));
  for (const u of ['lowrider', 'highroller', 'rustler', 'farmhand', 'lineman', 'taxman']) assert(got.includes(u) && P.unlocked.includes(u), u);
  assert(!got.includes('bounce') && !got.includes('snakeoil') && !got.includes('judge')); assert.deepEqual(E.settle(P), [], 'settling twice opens nothing more');
});
t('winning opens the next challenge; each harder challenge has a batch of its own that only runs on it, or on a higher one, count toward', () => {
  const P = E.newProfile(), U = C.unlocks, play = (ch, over, sum = {}) => { const R = E.newRun({ profile: P, challenge: ch }); assert.equal(R.challenge, ch); R.over = over; Object.assign(R.stats.sum, sum); return E.bank(P, R, 'w' + Math.random()); };
  assert.equal(E.newRun({ profile: P, challenge: 1 }).challenge, 0, 'a locked challenge falls back');
  const legends = Object.keys(E.POSSE).filter((k) => C.posse[k].rarity === 'legendary');
  let got = play(0, 'won', { roundsCleared: 500, bossesBeaten: 500 }); assert(got.includes('sharpshooter') && got.includes('hard') && !got.includes('quickhand') && !got.includes('harder'));
  for (const id of legends) assert(!got.includes(id), id + ' does not open on Normal, however much is played there');
  assert.equal(E.progress(P, 'stranger').have, 0); assert.deepEqual(play(0, 'won'), ['highroller'], 'a second win on Normal opens only what a second run does');
  got = play(1, 'lost', { roundsCleared: U.stranger.at, bossesBeaten: U.goldrush.at }); assert(got.includes('goldrush') && got.includes('stranger') && !got.includes('judge') && !got.includes('accountant'), 'Hard\'s batch, by playing Hard');
  got = play(1, 'won'); assert(got.includes('harder') && got.includes('quickhand') && !got.includes('hardest'));
  got = play(2, 'lost', { bossesBeaten: U.judge.at }); assert(got.includes('judge') && !got.includes('accountant')); got = play(2, 'lost', { roundsCleared: U.accountant.at }); assert(got.includes('accountant')); assert.equal(P.sum['bossesBeaten@2'], U.judge.at); assert.equal(P.sum['bossesBeaten@1'], U.goldrush.at + U.judge.at, 'a run on Harder counts for Hard\'s goals too'); assert.equal(P.sum['bossesBeaten@3'], undefined);
  assert.deepEqual(play(2, 'won').filter((u) => U[u].kind === 'challenge'), [], 'Harder is the top level'); assert.equal(C.challenges.length, 3); assert(!E.canLoad({ ...E.newRun(), challenge: 3 }), 'a run saved on a level that is gone is refused');
  // which level a goal belongs to, so the page can keep a later level's goals out of sight
  assert.equal(E.needsLevel('street'), 0); assert.equal(E.needsLevel('hard'), 0); assert.equal(E.needsLevel('stranger'), 1); assert.equal(E.needsLevel('harder'), 1); assert.equal(E.needsLevel('quickhand'), 1); assert.equal(E.needsLevel('accountant'), 2);
  assert.equal(E.say.unlock('stranger').how, 'Clear ' + U.stranger.at + ' rounds in total on Hard or higher'); assert.equal(E.say.unlock('accountant').how, 'Clear ' + U.accountant.at + ' rounds in total on Harder'); assert.equal(E.say.unlock('quickhand').how, 'Win a run on Hard'); assert.equal(E.say.unlock('hard').how, E.say.unlock('sharpshooter').how, 'one line on the start screen for the first win');
  // the playtest tool: everything locked again, every count forgotten, the hints already seen kept
  E.lessonSeen(P, 'chamber'); E.resetProgress(P); assert.deepEqual([P.sum, P.max, P.unlocked, P.banked], [{}, {}, [], null]); assert.deepEqual(P.tut.seen, ['chamber']); assert.deepEqual(play(0, 'lost').includes('bounce'), true);
  const R = E.newRun({ profile: E.fullProfile(), challenge: 2 }); assert.equal(E.target(R), Math.round((C.targets[0][0] * C.challenges[2].targets) / C.targetStep) * C.targetStep); assert(E.targetOf(12, 1) > E.targetOf(12, 0));
});
t('every unlock names something real, has a goal it can count, and reads from its numbers', () => {
  const R = E.newRun();
  for (const u in C.unlocks) {
    const U = C.unlocks[u], tbl = { type: C.types, mod: C.mods, ability: C.abilities, posse: C.posse, char: C.chars, challenge: C.challenges }[U.kind];
    assert(tbl && tbl[U.id], u + ' gives nothing'); assert(C.stats[U.stat], u + ' has no stat text');
    assert(U.stat in R.stats.sum || U.stat in R.stats.max || ['runs', 'wins', 'bestWin'].includes(U.stat), u + ' counts something no run records');
    const x = E.say.unlock(u); assert(x.name && x.what && x.how && !/undefined|NaN/.test(x.name + x.what + x.how));
  }
  const was = C.unlocks.street.at; try { C.unlocks.street.at = 9; assert.equal(E.say.unlock('street').how, 'Clear 9 rounds in total'); } finally { C.unlocks.street.at = was; }
  assert.equal(E.say.unlock('sharpshooter').how, 'Win a run'); assert.deepEqual(E.say.unlock('judge'), { name: 'Judge', what: 'Boss rules don\'t apply to you.', how: 'Beat ' + C.unlocks.judge.at + ' bosses in total on Harder' }); assert.equal(E.say.unlock('hard').name, 'Hard challenge');
});
t('a run counts what unlocks need: spins won, combos, best spin', () => {
  const R = withHand(['evens', 'dozen']); R.pouch = R.hand.slice(); E.place(R, 900, 'red'); E.place(R, 901, 2);
  E.spin(R, idx(R, 16)); assert.deepEqual(R.stats, { sum: { spinsWon: 1, roundsCleared: 0, bossesBeaten: 0, combos: 1 }, max: { bestSpin: 60 } });
  R.score = 0; E.next(R); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); E.spin(R, idx(R, '0')); assert.equal(R.stats.sum.spinsWon, 1); assert.equal(R.stats.max.bestSpin, 60);
});

/* ---------- one place for each kind of thing ---------- */
t('one place: a made-up offer added as a single entry rolls, shows, and buys through the shop', () => {
  E.OFFERS.test = { roll(R, o) { o.cost = 1; }, asks: () => [], ok: () => true, apply(R) { R.cash += 100; }, text: () => ({ name: 'Test', kind: '', line: 'x' }) };
  C.offers.test = { on: { main: 1e9 } };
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
  C.types.sixer = { name: 'Sixer', covers: 4, odds: 8, rarity: 'common' };
  try {
    assert.equal(E.spots('sixer').length, 9); assert.equal(E.spotName('sixer', 2), '5 to 8'); assert(E.covers('sixer', 2, 7)); assert(!E.covers('sixer', 2, 9));
    const R = withHand(['sixer']); assert(E.place(R, 900, 2)); assert.equal(E.scoreAt(R, idx(R, 7)).total, 80); assert.equal(E.odds(R, 'sixer', 2).n, 4);
    assert.match(E.say.typeLine('sixer'), /Covers 4 numbers. Pays 8:1\.$/);
    const o = { cat: 'chip', type: 'sixer', ability: null, cost: 4, sold: false, tier: 'common' }; assert.equal(E.offerText(o).name, 'Sixer chip');
  } finally { delete C.types.sixer; }
});
t('one place: a made-up modifier, ability, boss, character and combo each work as one entry plus its numbers', () => {
  E.MODS.test = { mult: (k) => 5 * k, text: (k) => 'test ' + k }; C.mods.test = { name: 'Test', color: '#fff', rarity: 'common', cost: 1 };
  E.ABILITIES.test = { hit: () => ({ mult: 7 }), text: () => 'test' }; C.abilities.test = { name: 'Test', rarity: 'uncommon' };
  E.BOSSES.test = { pays: () => 3, text: () => 'test' }; C.bosses.test = {};
  E.CHARS.test = { mult: () => 100, text: () => 'test' }; C.chars.test = { name: 'Test' };
  C.combos.test = { name: 'Test', mult: 50, needs: ['dozen', 'dozen'] };
  try {
    let R = withHand(['evens']); E.place(R, 900, 'red'); mod(R, 0, 'test', 2); assert.equal(E.scoreAt(R, idx(R, 16)).mult, 11); assert.equal(E.modText('test', 2), 'test 2');
    E.setRandom(E.seeded(2)); let seen = false; for (let g = 0; g < 200 && !seen; g++) { const o = { cat: 'mod' }; E.OFFERS.mod.roll(R, o, C.odds.item); seen = o.mod === 'test'; } assert(seen, 'it rolls on the chamber shelf');
    R = withHand(['evens']); R.hand[0].ability = 'test'; E.place(R, 900, 'red'); assert.equal(E.scoreAt(R, idx(R, 16)).mult, 8);
    seen = false; for (let g = 0; g < 300 && !seen; g++) { const o = { cat: 'chip' }; E.OFFERS.chip.roll(R, o, C.odds.item); seen = o.ability === 'test'; } assert(seen, 'it comes on a chip in a chip bundle');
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
t('one place: a made-up Posseman added as one entry plus its numbers rolls on the main shelf, is hired, scores, shows its value, and sells', () => {
  E.POSSE.test = { mult: (x, a) => a.N.add + a.me.v, land: (me) => { me.v++; }, value: (me) => 'at ' + me.v, text: () => 'test ' + C.posse.test.add };
  C.posse.test = { name: 'Test', rarity: 'legendary', add: 9 };
  const was = C.odds.posse; C.odds.posse = { legendary: 1 };
  try {
    E.setRandom(E.seeded(2)); const R = E.newRun(); R.phase = 'result'; R.score = 1e6; E.next(R); R.cash = 50;
    const i = R.offers.findIndex((o) => o.posse === 'test'); assert(i >= 0, 'a first run has no other legendary, so the shelf must offer it');
    assert.deepEqual(E.offerText(R.offers[i]), { name: 'Test', kind: '', line: 'test 9' }); assert.equal(R.offers[i].cost, C.rarity.legendary.cost);
    assert(E.buy(R, i)); assert.deepEqual(R.posse, [{ id: 'test', v: 0, cost: 12 }]); assert.equal(R.cash, 38);
    R.offers = []; E.nextRound(R); E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]);
    assert.equal(E.scoreAt(R, 0).posseMult, 9); assert.deepEqual(E.scoreAt(R, 0).posseBy, [{ k: 0, id: 'test', copy: false, score: 0, mult: 9, times: 1, after: 0 }]);
    E.spin(R, 0); assert.equal(E.posseValue(R, 0), 'at 1');
    R.phase = 'shop'; assert.equal(E.sellPrice(R.posse[0]), 6); assert(E.sell(R, 0)); assert.deepEqual(R.posse, []);
  } finally { delete E.POSSE.test; delete C.posse.test; C.odds.posse = was; }
});

/* ---------- one route, text, saves ---------- */
t('one route: odds, stakes and a trial placement go through the same functions as the spin, and change nothing', () => {
  const R = withHand(['evens', 'dozen', 'line'], { posse: ['drifter', 'copycat', 'stranger', 'twinguns', 'banker'] }); E.place(R, 900, 'red'); mod(R, 0, 'magnet'); mod(R, 0, 'bounce'); R.hand[1].ability = 'wild';
  const before = JSON.stringify(R);
  const trial = [{ id: 900, where: 'red' }, { id: 901, where: 2 }];
  const s = E.scoreAt(R, idx(R, 16), trial); E.expect(R, trial); E.outcomes(R, trial); E.outcomes(R, trial, 4, 1); E.odds(R, 'dozen', 2); E.stakes(R, R.hand[1]); E.bestCombo(R, trial); E.table(R, trial); E.floorPlan(R); E.usable(R, { cat: 'mod' }); E.canAct(R);
  E.weights(R, trial); E.chances(R, trial, 1); E.actors(R); E.posseValue(R, 1); E.copyOf(R, 1); E.combosAt(R, trial); E.comboHints(R); E.cutCost(R); E.canCut(R); E.targetFor(R, 4);
  assert.equal(JSON.stringify(R), before, 'previews changed the run');
  const X0 = withHand(['evens', 'dozen', 'line']); const s0 = E.scoreAt(X0, idx(X0, 16), trial);
  assert.equal(s0.total, (10 + 20) * (1 + C.combos.pair.mult));
  E.place(X0, 900, 'red'); E.place(X0, 901, 2); const r = E.spin(X0, idx(X0, 16));
  assert.equal(r.balls[0].total, s0.total, 'the spin scores what the preview said'); assert.equal(r.total, s0.total);
  // odds: one figure for the page and the bots
  assert.deepEqual(E.odds(X0, 'evens', 'red'), { n: 18, pct: 47, top: {} }); X0.wheel[idx(X0, 16)].mult = 2; assert.deepEqual(E.odds(X0, 'evens', 'red').top, { mult: 2 });
  // expect is the average of scoreAt over the wheel, times the balls the spin fires
  const X = withHand(['evens']); const tr = [{ id: 900, where: 'red' }], avg = (Y) => Y.wheel.reduce((a, p, i) => a + E.scoreAt(Y, i, tr).total, 0) / 38;
  assert(Math.abs(E.expect(X, tr) - avg(X)) < 1e-9);
  const Y = withHand(['evens'], { posse: ['twinguns'] }); assert(Math.abs(E.expect(Y, tr) - 2 * avg(Y)) < 1e-9);
});
t('the outcome box: every pocket counted once, rows match scoreAt, rows say what hits, nothing-scores rows come last', () => {
  const R = withHand(['evens', 'dozen', 'line']); E.place(R, 900, 'red'); E.place(R, 901, 1); E.place(R, 902, 1);
  const rows = E.outcomes(R);
  assert.equal(rows.reduce((a, o) => a + o.n, 0), 38); assert.equal(rows.reduce((a, o) => a + o.pct, 0), 100); assert.equal(rows.reduce((a, o) => a + o.pockets.length, 0), 38); assert(rows[rows.length - 1].none); assert(rows.filter((o) => !o.none).length <= 4);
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
  follows(C.types.dozen, 'odds', 3, () => E.say.typeLine('dozen'), /Pays 3:1\./);
  follows(C, 'place', 4, () => E.say.betRule(), /place up to 4/);
  follows(C.chamber, 'slots', 8, () => E.say.chamberRule(), /has 8 slots/);
  follows(C.chamber, 'maxMods', 4, () => E.say.chamberRule(), /up to 4 modifiers/);
  follows(C.house, 'rounds', 5, () => E.say.runRule(), /5 rounds, then a boss/);
  follows(C.shop, 'move', 3, () => E.say.moveRule(), /\$3/);
  follows(C.shop, 'cut', 2, () => E.say.cutRule(E.newRun()), /costs \$2/);
  follows(C.shop, 'minPouch', 4, () => E.say.cutRule(E.newRun()), /below 4 chips/);
  follows(C, 'posseMax', 6, () => E.say.posseRule(), /up to 6 Possemen/);
  follows(C, 'posseMax', 6, () => E.say.posseTitle(E.newRun({ posse: ['cook'] })), /1 of 6/);
  follows(C.mods.mult, 'add', 5, () => E.modText('mult'), /\+5 Mult/);
  follows(C.mods.chips, 'add', 15, () => E.modText('chips'), /\+15 Score/);
  follows(C.mods.cash, 'add', 4, () => E.modText('cash'), /\+\$4/);
  follows(C.mods.magnet, 'pull', 2, () => E.modText('magnet'), /three times as likely.*With 2 Magnets on one slot, 5 times as likely/);
  follows(C.abilities.charm, 'mult', 2, () => E.abilityText('charm'), /\+2 Mult/);
  follows(C.abilities.golden, 'cash', 3, () => E.abilityText('golden'), /\+\$3/);
  follows(C.chars.sheriff, 'mult', 5, () => E.charText('sheriff'), /\+5 Mult/);
  follows(C.chars.desperado, 'mult', 2, () => E.charText('desperado'), /^\+2 Mult for each chip.*that's \+14 Mult/);
  follows(C.shop, 'minPouch', 6, () => E.charText('desperado'), /At 6 chips.*\+6 Mult/);
  follows(C.chars.quickhand, 'extra', 2, () => E.charText('quickhand'), /2 extra chips/);
  follows(C.kinds.mult, 'add', 5, () => E.kindLine('mult'), /\+5 Mult/);
  follows(C.offers.bundle.common, 'choices', 4, () => E.offerText({ cat: 'bundle', of: 'chip', tier: 'common' }).line, /^Holds 4 hidden chips/);
  follows(C.cash, 'perSpare', 2, () => E.say.clearedPay({ pay: 16, spare: 6 }), /\$4 for clearing, plus \$12 for the 6 spins left/);
  assert.equal(E.say.clearedPay({ pay: 6, spare: 0 }), 'You get $6.');
  assert.equal(E.say.clearedPay({ pay: 12, spare: 2, perSpare: 2, extra: [{ id: 'cook', cash: 3 }, { id: 'taxman', cash: 1 }] }), 'You get $12: $4 for clearing, plus $4 for the 2 spins left, $3 from Cook and $1 from Tax Man.');
  assert.equal(E.say.winLose({ win: 20, lose: 10 }), 'win 20 / lose 10');
  assert.match(E.say.zeroRule(), /0 and a 00.*unless you have a Straight chip on that exact number/);
  assert.match(E.say.scoreRule(), /bonus Score/); assert.equal(E.kindSay('chips'), '+30 Score'); assert.equal(E.kindLine('chips'), 'Score pocket: +30 Score when the ball lands there, if any of your chips hit');
});
t('every Posseman\'s words come from its numbers: change any number in its entry and its text changes', () => {
  for (const id in E.POSSE) {
    const N = C.posse[id], text = E.posseText(id);
    assert(text.length > 10 && !/undefined|NaN/.test(text), id);
    for (const k in N) {
      if (k === 'name' || k === 'rarity') continue;
      const was = N[k];
      try {
        N[k] = typeof was === 'number' ? was + 7 : k === 'types' ? ['line'] : k === 'on' ? (was === 'red' ? 'black' : 'red') : k === 'type' ? (was === 'line' ? 'quad' : 'line') : k === 'combo' ? (was === 'pair' ? 'nest' : 'pair') : k === 'kind' ? 'mult' : k === 'from' ? 'rare' : was;
        if (N[k] !== was && !(id === 'stranger' && k === 'arcs') && !(id === 'hermit' && k === 'chips')) assert.notEqual(E.posseText(id), text, id + '.' + k + ' is typed, not built');
      } finally { N[k] = was; }
    }
  }
  const was = C.posse.stranger.arcs; try { C.posse.stranger.arcs = 2; assert.match(E.posseText('stranger'), /lights up a half/); } finally { C.posse.stranger.arcs = was; }
  const h = C.posse.hermit.chips; try { C.posse.hermit.chips = 2; assert.match(E.posseText('hermit'), /only 2 chips down/); } finally { C.posse.hermit.chips = h; }
  assert.equal(E.posseText('prospector'), 'When you clear a round, each spin left pays $2, not $1.');
  assert.equal(E.posseText('gunsmith'), 'Straight, Duo, Street and Quad chips bet 20, not 10.');
  assert.equal(E.posseText('goldrush'), 'Mult x2 at $10, x3 at $20, x4 at $30, and so on.');
});
t('the text check can fail: a typed number does not follow a change in CFG', () => {
  const follows = (text, re) => { const was = C.mods.mult.add; try { C.mods.mult.add = 5; return re.test(text()); } finally { C.mods.mult.add = was; } };
  assert(follows(() => E.modText('mult'), /\+5 Mult/)); assert(!follows(() => '+2 Mult on this slot\'s spins.', /\+5 Mult/), 'a typed sentence must fail the check');
});
t('the button on an offer\'s card says what it does, and why the offer can\'t be taken', () => {
  const R = E.newRun({ profile: FULL() }); R.phase = 'shop'; R.cash = 3;
  const hire = { cat: 'posse', shelf: 'main', tier: 'common', sold: false, posse: 'redbandana', cost: 4 };
  assert.deepEqual(E.buyLine(R, hire), { label: 'Hire · $4', word: 'Hire', why: 'You need $1 more.', ok: false }); R.cash = 4; assert.deepEqual(E.buyLine(R, hire), { label: 'Hire · $4', word: 'Hire', why: '', ok: true });
  R.posse = Object.keys(C.posse).slice(0, C.posseMax).map((id) => ({ id, v: 0, cost: 4 })); assert.equal(E.buyLine(R, hire).why, E.say.posseFull()); R.cash = 0; assert.equal(E.buyLine(R, hire).why, E.say.posseFull(), 'no room is said before no cash');
  const mod = { cat: 'mod', shelf: 'chamber', tier: 'common', sold: false, mod: 'mult', cost: C.mods.mult.cost }; R.cash = 99; assert.deepEqual(E.buyLine(R, mod), { label: 'Buy · $' + C.mods.mult.cost, word: 'Buy', why: '', ok: true });
  const bun = { cat: 'bundle', shelf: 'bundles', tier: 'rare', of: 'mod', cost: 8, picks: 2, taken: [], items: [], sold: false }; assert.deepEqual(E.buyLine(R, bun), { label: 'Open · $8', word: 'Open', why: '', ok: true });
  R.chamber.forEach((s, i) => { while (s.mods.length < C.chamber.maxMods - (i ? 0 : 1)) s.mods.push({ id: 'mult' }); }); assert.equal(E.buyLine(R, mod).why, ''); assert.equal(E.buyLine(R, bun).why, 'You pick 2 from this bundle, but your chamber only has room for 1 more.');
  R.chamber[0].mods.push({ id: 'mult' }); assert.equal(E.buyLine(R, mod).why, 'Every slot in your chamber is full.'); assert.equal(E.buyLine(R, bun).why, 'Every slot in your chamber is full.');
  const chips = { cat: 'bundle', shelf: 'bundles', tier: 'common', of: 'chip', cost: 4, picks: 1, taken: [], items: [], sold: false }; assert.equal(E.buyLine(R, chips).why, '', 'chips always have room');
  assert.equal(E.buyLine(R, mod).ok, false); assert.equal(E.buyLine(R, bun).ok, false); assert.equal(E.buyLine(R, chips).ok, true);
  hire.sold = true; assert.equal(E.buyLine(R, hire).why, ''); assert.equal(E.buyLine(R, hire).ok, false);
});
t('no say entry is written twice (a second one silently replaces the first)', () => {
  const L = fs.readFileSync(__dirname + '/engine.js', 'utf8').split('\n'), a = L.findIndex((l) => /^  const say = \{/.test(l)), b = L.findIndex((l, k) => k > a && /^\s{2,3}\};/.test(l));
  assert(a > 0 && b > a + 50, 'the say block was found');
  const seen = {};
  for (const l of L.slice(a + 1, b)) { const m = /^    (\w+): /.exec(l); if (m) { assert(!seen[m[1]], 'say.' + m[1] + ' is written twice'); seen[m[1]] = 1; } }
  assert(Object.keys(seen).length > 50 && seen.copyDone && seen.copied, 'the entries were read');
  assert.equal(E.say.copied('copycat'), 'Copying ' + C.posse.copycat.name);
});
t('no em dashes or en dashes in anything the game says', () => {
  const R = E.newRun({ profile: FULL(), posse: ['copycat', 'drifter', 'copycat'] }), all = [];
  const ARG = { cutRule: [R], posseTitle: [R], savedRun: [R], finalTurn: [{ n: 3, of: 7 }], bossName: ['final'], ruleAll: [7], comboRule: ['pair', R], unlock: ['street'], typeLine: ['dozen'], winLose: [{ win: 1, lose: 1 }], clearedPay: [{ pay: 7, spare: 1, extra: [{ id: 'cook', cash: 3 }] }],
    outcome: [{ hits: ['Red'], kinds: ['mult'], combos: ['pair'], sets: [] }], comboHint: [{ id: 'pair', type: 'dozen', where: null }, R], comboTag: ['cross'], comboShape: ['cross', R],
    left: [['powder', 'cook']], copying: ['drifter'], copied: ['drifter'], gave: [{ score: 5, mult: 2, times: 1.5, after: 10 }], afterMult: [[10, 30]], chamberFull: [1, 2] };
  for (const k in E.say) { try { const v = E.say[k](...(ARG[k] || [2])); all.push(typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { throw new Error('say.' + k + ': ' + e.message); } }
  all.push(E.say.chamberFull(0, 1)); for (const o of R.offers || []) all.push(E.buyLine(R, o).label, E.buyLine(R, o).why);
  all.push(E.say.noNet(false), E.say.copying(null), E.say.outcome({ hits: [], kinds: [], combos: [], sets: [], zero: true }), E.say.left(['powder']), E.say.fate(1), E.say.kept(1), E.say.back(1));
  for (const m in E.MODS) all.push(E.modText(m), E.modText(m, 2)); for (const m in E.MODS) if (E.MODS[m].now) all.push(E.MODS[m].now(1), E.MODS[m].now(3)); for (const a in E.ABILITIES) all.push(E.abilityText(a)); for (const b in E.BOSSES) all.push(E.bossText(b)); for (const c in E.CHARS) all.push(E.charText(c)); for (const u in C.unlocks) all.push(JSON.stringify(E.say.unlock(u))); for (const k in C.combos) all.push(E.say.comboRule(k));
  for (const id in E.POSSE) all.push(E.posseText(id), C.posse[id].name); R.posse.forEach((me, k) => all.push(E.posseValue(R, k)));
  for (const id in E.POSSE) if (E.POSSE[id].value) all.push(E.POSSE[id].value({ id, v: 3, cost: 4 }, R));
  for (const s of all) assert(!/[\u2013\u2014]|undefined|NaN/.test(s), s);
  for (const f of ['engine.js', 'page.html']) assert(!/[\u2013\u2014]/.test(fs.readFileSync(__dirname + '/' + f, 'utf8')), f + ' has a dash');
  assert.equal(E.say.gave({ score: 5, mult: 2, times: 1.5, after: 10 }), '+5 Score · +2 Mult · x1.5 Mult · +10 after Mult'); assert.equal(E.say.left(['powder']), 'Powder Monkey has left your posse.');
});
t('the line by the chamber: which slot fires on this spin, its Mult and what each kind of modifier on it does, from one place', () => {
  const R = E.newRun({ profile: FULL() }); E.enter(R); const mods = (s, ids) => { R.chamber[s].mods = ids.map((id) => ({ id })); };
  assert.deepEqual(E.slotNow(R, 2), { slot: 3, mult: C.chamber.baseMult, flat: false, bare: true, mods: [] });
  mods(0, ['mult', 'chips', 'chips']); let N = E.slotNow(R, 0);
  assert.equal(N.slot, 1); assert.equal(N.mult, E.slotMult(R, 0)); assert.equal(N.mult, C.chamber.baseMult + C.mods.mult.add); assert.equal(N.bare, false); assert.equal(N.flat, false);
  assert.deepEqual(N.mods, [{ id: 'mult', n: 1, text: null }, { id: 'chips', n: 2, text: '+' + 2 * C.mods.chips.add + ' Score if any chip hits' }], 'a modifier that only adds Mult is told by the Mult; two alike are told as one');
  N = E.slotNow(R, 0, true); assert.equal(N.mult, C.chamber.baseMult); assert.equal(N.flat, true, 'a boss rule is holding this slot\'s Mult down'); assert.equal(E.slotNow(R, 2, true).flat, false, 'nothing to hold down on an empty slot');
  mods(1, ['bounce', 'magnet', 'cash']); N = E.slotNow(R, 1); assert.equal(N.mult, C.chamber.baseMult);
  assert.deepEqual(N.mods.map((m) => m.text), ['the ball rolls again if no chip hits', 'the ball is twice as likely to land on your chips', '+$' + C.mods.cash.add + ' if any chip hits']);
  mods(1, ['bounce', 'bounce', 'magnet', 'magnet']); assert.deepEqual(E.slotNow(R, 1).mods.map((m) => m.text), ['the ball rolls again if no chip hits, up to ' + 2 * C.mods.bounce.rolls + ' times', 'the ball is three times as likely to land on your chips']);
  const was = C.mods.chips.add; try { C.mods.chips.add = 25; mods(3, ['chips']); assert.equal(E.slotNow(R, 3).mods[0].text, '+25 Score if any chip hits'); } finally { C.mods.chips.add = was; }
  for (const m in E.MODS) assert(E.MODS[m].now || E.MODS[m].mult, m + ' says what it does on the spin its slot fires, or only adds Mult');
  E.MODS.test = { rolls: (k) => k, text: () => 'test' }; C.mods.test = { name: 'Test', color: '#fff', rarity: 'common', cost: 1 };
  try { mods(4, ['test']); assert.deepEqual(E.slotNow(R, 4).mods, [{ id: 'test', n: 1, text: 'Test' }], 'a modifier with no short line is told by its name'); } finally { delete E.MODS.test; delete C.mods.test; }
  assert.equal(E.say.slotHead(3), 'This spin: slot 3'); assert.equal(E.say.slotMult(3), 'x3 Mult'); assert.equal(E.say.slotMultFlat(1), 'x1 Mult (boss rule)'); assert.equal(E.say.slotBare(), 'no modifiers'); assert.equal(E.say.ruleMore(), 'more');
  assert.equal(E.say.slotTag(true), 'this spin'); assert.equal(E.say.slotTag(false), 'next'); assert(E.lessonText('chamber', R, true).plain.includes('the slot marked "' + E.say.slotTag(true) + '" fires'), 'the hint names the tag the cylinder wears at the table');
});
/* ---------- the tutorial ---------- */
t('the walkthrough: nine steps played with scripted taps, and each step shows its case', () => {
  for (const seed of [1, 2, 3]) {
    E.setRandom(E.seeded(seed));
    const W = E.walk.start(), R = W.R, seenSteps = [], seenLessons = [];
    const beat = () => { const b = E.walk.beat(W); if (seenSteps[seenSteps.length - 1] !== b.step) seenSteps.push(b.step); if (b.lesson && !seenLessons.includes(b.lesson)) seenLessons.push(b.lesson); return b; };
    const chipOf = (type) => R.hand.find((c) => c.type === type && !R.placed.some((p) => p.id === c.id));
    // a tap that is not this beat's does nothing at all
    const refused = (tap) => { const was = JSON.stringify(W); assert.equal(E.walk.tap(W, tap), false, 'should refuse ' + JSON.stringify(tap)); assert.equal(JSON.stringify(W), was); };
    const tap = (x) => { const r = E.walk.tap(W, x); assert(r, 'should take ' + JSON.stringify(x) + ' at beat ' + W.at); return r; };
    const bet = (type, where) => { tap({ a: 'chip', id: chipOf(type).id }); tap({ a: 'spot', w: String(where) }); };
    assert.equal(R.char, null, 'no character, so no ability'); assert.equal(R.phase, 'place'); assert.deepEqual(R.hand.map((c) => c.type), ['evens', 'dozen', 'evens', 'dozen', 'evens']);
    // step 1: nothing to do but read; the score bar is lit
    let b = beat(); assert.equal(b.step, 1); assert.equal(b.lesson, 'w1'); assert(b.lit.includes('bar')); assert(b.plain.includes(String(E.target(R))) && b.plain.includes(C.spins + ' spins'));
    refused({ a: 'chip', id: R.hand[0].id }); refused({ a: 'spin' }); refused({ a: 'next' }); tap({ a: 'ok' });
    // step 2: only an Even Money chip, then only Red; the chip shows win 10 / lose 10
    b = beat(); assert.equal(b.step, 2); assert.equal(b.lesson, 'w2'); assert.equal(b.cue, 'Tap an Even Money chip, then Red.');
    refused({ a: 'chip', id: chipOf('dozen').id }); refused({ a: 'spin' }); refused({ a: 'ok' });
    const c2 = chipOf('evens'); tap({ a: 'chip', id: c2.id }); assert.equal(E.walk.beat(W).cue, 'Now tap Red.'); refused({ a: 'spot', w: 'black' }); tap({ a: 'spot', w: 'red' });
    assert.equal(E.say.winLose(E.stakes(R, c2)), 'win ' + C.bet + ' / lose ' + C.bet); assert.equal(E.walk.beat(W).cue, 'Now tap Spin.'); refused({ a: 'chip', id: chipOf('evens').id });
    // step 3: lands on red: 10 Score x 1 Mult = 10, and the cash has not moved
    let res = tap({ a: 'spin' }); b = beat();
    assert.equal(b.step, 3); assert.equal(b.lesson, 'w3'); assert(b.lit.includes('cash') && b.lit.includes('bar'));
    assert.equal(res.balls.length, 1); assert(res.balls[0].pocket.red); assert.equal(res.balls[0].chips, C.bet); assert.equal(res.balls[0].mult, 1); assert.equal(res.total, C.bet); assert.equal(R.score, C.bet); assert.equal(R.cash, C.cash.start, 'cash unchanged');
    assert.equal(C.bet, 10, 'Silas says "Ten in the bar"'); refused({ a: 'spin' }); tap({ a: 'next' });
    // step 4: any chip, anywhere, and it misses: the spin scores 0 and takes nothing out of the bar
    b = beat(); assert.equal(b.step, 4); assert.equal(b.lesson, null);
    const any = R.hand[seed % R.hand.length], sp = E.spots(any.type); tap({ a: 'chip', id: any.id }); tap({ a: 'spot', w: String(sp[seed % sp.length]) }); refused({ a: 'chip', id: R.hand.find((c) => c.id !== any.id).id });
    res = tap({ a: 'spin' }); b = beat(); assert.equal(b.lesson, 'w4'); assert.equal(res.total, 0); assert.equal(res.balls[0].hits.length, 0); assert(!E.isZero(res.balls[0].pocket.num)); assert.equal(R.score, C.bet); assert.equal(R.cash, C.cash.start);
    tap({ a: 'next' });
    // step 5: Even Money on Red and Dozen on 1 to 12 both hit: a Pair, x2 Mult, and the target is reached
    b = beat(); assert.equal(b.step, 5); assert.equal(b.cue, 'Tap an Even Money chip, then Red. Then tap a Dozen chip, then 1 to 12.');
    bet('dozen', 1); refused({ a: 'chip', id: chipOf('dozen').id }); refused({ a: 'spin' }); bet('evens', 'red');
    res = tap({ a: 'spin' }); b = beat(); assert.equal(b.lesson, 'w5');
    assert.deepEqual(res.balls[0].combos.map((k) => k.id), ['pair']); assert.equal(res.balls[0].hits.length, 2); assert.equal(res.balls[0].mult, 1 + C.combos.pair.mult); assert.equal(res.total, (C.bet * C.types.evens.odds + C.bet * C.types.dozen.odds) * (1 + C.combos.pair.mult));
    assert(res.balls[0].pocket.red && res.balls[0].pocket.num <= 12); assert(R.score >= E.target(R), 'the round is cleared'); assert(R.spinsLeft > 0, 'with spins left'); assert.equal(b.cue, 'Tap Go to the shop.');
    // step 6: the shop: the pay line counts the spins left, and the main shelf is set
    tap({ a: 'next' }); b = beat(); assert.equal(b.step, 6); assert.equal(b.lesson, 'w6'); assert.equal(R.phase, 'shop'); assert(b.lit.includes('pay'));
    assert.equal(R.cleared.pay, C.cash.perRound + C.cash.perSpare * R.cleared.spare); assert(R.cleared.spare > 0); assert.equal(R.cash, C.cash.start + R.cleared.pay);
    const main = R.offers.filter((o) => o.shelf === 'main'); assert.equal(main.length, 1); assert.equal(main[0].posse, 'redbandana'); assert(main[0].cost <= R.cash, 'priced so the cash covers him'); assert.equal(E.offerText(main[0]).name, 'Red Bandana');
    refused({ a: 'offer', i: 0 }); refused({ a: 'round' }); tap({ a: 'ok' });
    // step 7: hire Red Bandana, and nothing else
    b = beat(); assert.equal(b.step, 7); assert.equal(b.lesson, 'w7'); assert.match(b.plain, /hire from the main shelf. You can have up to 5 at once/); assert.equal(b.cue, 'Tap Red Bandana on the main shelf.');
    refused({ a: 'offer', i: 1 }); refused({ a: 'round' }); refused({ a: 'buy', i: 0 }); const cashWas = R.cash; tap({ a: 'offer', i: 0 }); assert.equal(R.cash, cashWas, 'opening his card buys nothing'); assert.equal(R.posse.length, 0);
    b = beat(); assert.equal(b.step, 7); assert.equal(b.cue, 'Now tap Hire.'); assert(b.lit.includes('card')); assert.equal(E.buyLine(R, main[0]).label, 'Hire · $' + main[0].cost); assert.equal(E.buyLine(R, main[0]).why, '');
    refused({ a: 'offer', i: 0 }); refused({ a: 'buy', i: 1 }); refused({ a: 'round' }); tap({ a: 'buy', i: 0 }); assert.deepEqual(R.posse.map((m) => m.id), ['redbandana']); assert.equal(R.cash, cashWas - main[0].cost); assert.equal(W.card, null);
    // step 8: the next round, a chip on Red, and Red Bandana gives his +3 Mult
    b = beat(); assert.equal(b.step, 8); assert.equal(b.cue, 'Tap Start round 2.'); refused({ a: 'offer', i: 1 }); tap({ a: 'round' }); assert.equal(R.round, 2); assert.equal(R.phase, 'place');
    bet('evens', 'red'); res = tap({ a: 'spin' }); b = beat(); assert.equal(b.lesson, 'w8'); assert(b.lit.includes('posse'));
    assert.deepEqual(res.balls[0].posseBy.map((e) => [e.id, e.mult]), [['redbandana', C.posse.redbandana.mult]]); assert.equal(res.balls[0].mult, 1 + C.posse.redbandana.mult); assert.equal(C.posse.redbandana.mult, 3);
    // step 9: Play for real ends it
    tap({ a: 'ok' }); b = beat(); assert.equal(b.step, 9); assert.equal(b.lesson, 'w9'); assert.equal(b.button, 'Play for real'); refused({ a: 'next' }); refused({ a: 'ok' }); tap({ a: 'real' }); assert(W.done); refused({ a: 'real' });
    assert.deepEqual(seenSteps, [1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.deepEqual(seenLessons, ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9']);
    // it is not a real run: it never ends, banks nothing, unlocks nothing, and counts toward no goal
    const P = E.newProfile(); assert.equal(R.over, null); assert.deepEqual(E.bank(P, R, 'walk'), []); assert.deepEqual(P.sum, {}); assert.deepEqual(P.unlocked, []); assert.equal(P.banked, null);
  }
});
t('the walkthrough\'s script: every beat has one kind of target, steps run 1 to 9, and every step\'s lesson has Silas\'s line and a plain line', () => {
  const kinds = ['ok', 'next', 'round', 'real', 'hire', 'bets'];
  let step = 1;
  for (const B of E.WALK) { assert.equal(kinds.filter((k) => B[k]).length, 1, JSON.stringify(B)); assert(B.step === step || B.step === step + 1); step = B.step; if (B.lesson) assert(E.lessonOf(B.lesson) && E.lessonOf(B.lesson).when === 'walk:' + B.step, B.lesson); }
  assert.equal(step, 9); assert.equal(E.WALK.filter((B) => B.lesson).length, 9);
  const R = E.walk.start().R;
  for (let k = 1; k <= 9; k++) { const T = E.lessonText('w' + k, R); assert(T.silas, 'w' + k); assert(k === 9 ? T.plain === '' : T.plain.length > 20, 'w' + k); }
  assert.equal(E.SILAS.w1, 'Evenin\', stranger. Sit. I\'ll show you how this table works.');
});
t('every system has a lesson: every offer type, modifier, ability, combo, boss, character and bet type, and the four Possemen that change the screen', () => {
  const taught = new Set(E.LESSONS.flatMap((L) => E.lessonCovers(L)));
  const need = [].concat(Object.keys(E.OFFERS).map((k) => 'offer:' + k), Object.keys(E.MODS).map((k) => 'mod:' + k), Object.keys(E.ABILITIES).map((k) => 'ability:' + k), Object.keys(C.combos).map((k) => 'combo:' + k),
    Object.keys(E.BOSSES).map((k) => 'boss:' + k), Object.keys(E.CHARS).map((k) => 'char:' + k), Object.keys(C.types).filter((k) => !C.pouch.includes(k)).map((k) => 'type:' + k), ['twinguns', 'stranger', 'squatter', 'copycat'].map((k) => 'posse:' + k));
  for (const x of need) assert(taught.has(x), 'nothing teaches ' + x + ': add a lesson to LESSONS in engine.js (and its line to SILAS)');
  // and it can fail: something made up is not taught
  assert(!taught.has('mod:madeup'));
  // every lesson is whole: its own id, a moment, Silas's line, and nothing it claims to teach is made up
  const ids = E.LESSONS.map((L) => L.id); assert.equal(new Set(ids).size, ids.length);
  const real = { offer: E.OFFERS, mod: E.MODS, ability: E.ABILITIES, combo: C.combos, boss: E.BOSSES, char: E.CHARS, type: C.types, posse: E.POSSE };
  for (const L of E.LESSONS) { assert(L.when && typeof L.plain === 'function', L.id); assert(E.SILAS[L.id], L.id + ' has no line of its own in SILAS'); for (const x of E.lessonCovers(L)) { const [k, id] = x.split(':'); assert(real[k] && real[k][id], L.id + ' covers ' + x); } }
  for (const k in E.SILAS) assert(E.lessonOf(k) || (/^w\dh$/.test(k) && E.lessonOf(k.slice(0, 2))) || k === 'type' || k === 'bossRound', 'SILAS.' + k + ' belongs to no lesson');
});
// a save that played the walkthrough has seen its lessons, so they don't come back as hints
const walked = (P) => { for (const L of E.LESSONS) if (/^w\d$/.test(L.id)) E.lessonSeen(P, L.id); return P; };
t('skipped the walkthrough: its lessons show as hints at the same moments in a normal run, once, before the other hints', () => {
  const P = E.newProfile(), due = (R) => { const L = E.lessonNow(P, R); return L ? L.id : null; }, got = (R) => { const id = due(R); E.lessonSeen(P, id); return id; };
  const R = E.newRun({ profile: P }); E.enter(R);
  assert.equal(got(R), 'w1'); assert(/Fill the bar/.test(E.lessonText('w1', R, true).plain)); assert.equal(got(R), 'w2'); assert.equal(due(R), 'hand');
  const H = withHand(['evens', 'evens'], { profile: E.newProfile() }); E.place(H, 900, 'red'); E.spin(H, idx(H, 9)); assert(E.moments(H).includes('result:hit'));
  assert.equal(due(H), 'w3'); assert.equal(E.lessonText('w3', H, true).silas, E.SILAS.w3h); assert.equal(E.lessonText('w3', H).silas, E.SILAS.w3);
  const N = withHand(['evens', 'evens'], { profile: E.newProfile() }); E.place(N, 900, 'red'); E.spin(N, idx(N, 2)); assert(E.moments(N).includes('result:nohit')); assert.equal(due(N), 'w4');
  const C = withHand(['evens', 'dozen'], { profile: E.newProfile() }); E.place(C, 900, 'red'); E.place(C, 901, 1); E.spin(C, idx(C, 9)); assert(E.moments(C).includes('result:combo'));
  E.lessonSeen(P, 'w3'); assert.equal(due(C), 'w5'); assert.equal(E.lessonText('w5', C, true).silas, E.SILAS.w5h);
  const S = E.newRun({ profile: E.newProfile() }); E.enter(S); S.score = 1e6; S.phase = 'result'; E.next(S); assert.equal(due(S), 'w6'); E.lessonSeen(P, 'w6'); assert.equal(due(S), 'w7'); E.lessonSeen(P, 'w7'); assert.equal(due(S), 'modshelf');
  const B = withHand(['evens'], { profile: E.newProfile(), posse: ['redbandana'] }); E.place(B, 900, 'red'); E.spin(B, idx(B, 9)); assert(E.moments(B).includes('result:posse'));
  for (const id of ['w4', 'w5', 'cancel']) E.lessonSeen(P, id); assert.equal(due(B), 'w8');
  // a save that played the walkthrough gets none of them
  const W = walked(E.newProfile()); assert.equal(E.lessonNow(W, R).id, 'hand'); assert.equal(E.lessonNow(W, H), null);
  // no hint text has a dash or a hole in it
  for (const k of ['w3h', 'w5h', 'w6h']) assert(!/\d|\$|[\u2013\u2014]/.test(E.SILAS[k]), k);
});
t('moments: the game names the moment it is in, and a hint shows once, in order, at its moment', () => {
  const P = walked(E.newProfile()), R = E.newRun({ profile: P });
  assert.deepEqual(E.moments(null), []); assert(E.moments(R).includes('floor'));
  const due = () => { const L = E.lessonNow(P, R); return L ? L.id : null; }, got = () => { const id = due(); E.lessonSeen(P, id); return id; };
  assert.equal(got(), 'char'); assert.equal(E.lessonText('char', R).plain, 'The Sheriff: ' + E.charText('sheriff')); assert.equal(got(), 'boss'); assert.equal(due(), null, 'nothing else on the floor menu');
  E.enter(R); assert(E.moments(R).includes('place') && !E.moments(R).includes('place:down'));
  assert.equal(got(), 'hand'); assert.equal(got(), 'chamber'); assert.equal(got(), 'stack', 'a hand of 5 from two bet types always holds three alike'); assert.equal(due(), null);
  E.place(R, R.hand[0].id, E.spots(R.hand[0].type)[0]); assert(E.moments(R).includes('place:down')); assert.equal(got(), 'box'); assert.equal(due(), null);
  // seen lessons never come back, and they are kept in the profile
  const P2 = JSON.parse(JSON.stringify(P)); assert.deepEqual(P2.tut.seen.filter((id) => !/^w\d$/.test(id)), ['char', 'boss', 'hand', 'chamber', 'stack', 'box']); assert.equal(E.lessonNow(P2, R), null);
  // How to play: every hint shows again
  E.lessonsReset(P2); walked(P2); assert.equal(E.lessonNow(P2, R).id, 'hand');
  // a zero, and a spin with a hit and a miss
  const Z = withHand(['evens', 'evens'], { profile: E.newProfile() }); E.place(Z, 900, 'red'); E.spin(Z, idx(Z, '0')); assert(E.moments(Z).includes('landed:zero')); assert.equal(E.lessonNow(P, Z).id, 'zero'); assert.equal(E.lessonText('zero', Z).plain, E.say.zeroRule());
  const M = withHand(['evens', 'evens']); E.place(M, 900, 'red'); E.place(M, 901, 'black'); E.spin(M, idx(M, 9)); assert(E.moments(M).includes('result:mixed') && !E.moments(M).includes('landed:zero')); assert.equal(E.lessonNow(P, M).id, 'cancel');
  // the shop: the chamber shelf, removing a chip, then what is on the shelves
  const S = E.newRun({ profile: FULL() }); E.enter(S); S.score = 1e6; S.phase = 'result'; E.next(S); assert.equal(S.phase, 'shop');
  const PS = walked(E.newProfile()), order = []; for (let g = 0; g < 20; g++) { const L = E.lessonNow(PS, S); if (!L) break; order.push(L.id); E.lessonSeen(PS, L.id); }
  assert.deepEqual(order.slice(0, 2), ['modshelf', 'cut']); assert(!order.includes('card') && !order.includes('movemod') && !order.includes('bundle'));
  S.offers = [{ cat: 'mod', shelf: 'chamber', tier: 'uncommon', sold: false, mod: 'bounce', cost: 3 }, { cat: 'posse', shelf: 'main', tier: 'rare', sold: false, posse: 'copycat', cost: 8 }, { cat: 'bundle', shelf: 'bundles', tier: 'common', of: 'chip', cost: 0, picks: 1, taken: [], items: [{ cat: 'chip', tier: 'rare', type: 'street', ability: 'wild' }, { cat: 'chip', tier: 'common', type: 'dozen', ability: null }], sold: false }];
  let ms = E.moments(S); for (const m of ['see:mod:bounce', 'see:rarer', 'see:posse:copycat', 'see:bundle']) assert(ms.includes(m), m); assert(!ms.includes('see:type:street') && !ms.includes('bundle:open'), 'a closed bundle shows nothing');
  S.cash = 50; E.buy(S, 1); E.buy(S, 0, { s: 0 }); E.open(S, 2); ms = E.moments(S);
  for (const m of ['hired:copycat', 'shop:posse', 'shop:mods', 'bundle:open', 'see:type:street', 'see:ability', 'see:ability:wild', 'see:chip']) assert(ms.includes(m), m);
  const later = []; for (let g = 0; g < 20; g++) { const L = E.lessonNow(PS, S); if (!L) break; later.push(L.id); E.lessonSeen(PS, L.id); }
  for (const id of ['card', 'movemod', 'bundle', 'copycat']) assert(later.includes(id), id); for (const id of ['abilitychip', 'bounce', 'rarity', 'type-street', 'wild']) assert(order.concat(later).includes(id), id);
  // the end of a run
  const O = E.newRun(); O.phase = 'over'; O.over = 'lost'; assert.equal(E.lessonNow(E.newProfile(), O).id, 'lost'); O.over = 'won'; assert.deepEqual(E.moments(O), ['over', 'over:won']);
  // unlocked characters and a boss round
  const Q = E.newRun({ profile: FULL(), char: 'quickhand' }); E.enter(Q); assert(E.moments(Q).includes('hand:extra')); assert.equal(E.lessonText('quickhand', Q).plain, 'You draw 6 chips from your pouch each spin, not 5.');
  const H = E.newRun({ profile: FULL(), char: 'sharpshooter' }); E.enter(H); assert(E.moments(H).includes('act:slot')); H.round = C.house.rounds + 1; assert(E.moments(H).includes('boss:' + H.bosses[0])); assert.equal(E.lessonText('boss-' + H.bosses[0], H).plain, 'Boss round: ' + E.bossText(H.bosses[0]));
});
t('seen lessons live in the profile: a profile from before the tutorial keeps working, and another lesson version shows every hint again', () => {
  const fresh = E.newProfile(); assert.deepEqual(fresh.tut, { v: E.LESSON_V, offered: false, seen: [] }); assert.equal(E.PROFILE_V, 1, 'the profile version did not change');
  const old = { v: E.PROFILE_V, sum: { runs: 3, roundsCleared: 4 }, max: { bestSpin: 90 }, unlocked: ['bounce'], banked: 'run1' }; // as saved before the tutorial
  assert(E.canLoadProfile(old)); E.settle(old);
  assert.deepEqual(old.tut, { v: E.LESSON_V, offered: false, seen: [] }, 'it is offered the walkthrough and sees every hint'); assert(old.unlocked.includes('bounce') && old.sum.runs === 3, 'and keeps its progress');
  old.tut.offered = true; E.lessonSeen(old, 'chamber'); E.lessonSeen(old, 'chamber'); assert.deepEqual(old.tut.seen, ['chamber']); E.settle(old); assert.deepEqual(old.tut.seen, ['chamber'], 'settling again changes nothing');
  const back = JSON.parse(JSON.stringify(old)); assert(E.canLoadProfile(back)); E.settle(back); assert.deepEqual(back.tut, old.tut);
  back.tut.v = E.LESSON_V - 1; E.settle(back); assert.deepEqual(back.tut, { v: E.LESSON_V, offered: true, seen: [] }, 'new lessons: hints again, the offer not');
  const bare = { v: E.PROFILE_V, sum: {}, max: {}, unlocked: [], banked: null }; E.lessonSeen(bare, 'zero'); assert.deepEqual(bare.tut.seen, ['zero']);
  // a finished real run still banks as before
  const R = E.newRun({ profile: old }); R.over = 'lost'; E.bank(old, R, 'r9'); assert.equal(old.sum.runs, 4); assert.deepEqual(old.tut.seen, ['chamber']);
});
t('lesson text comes from the numbers and the game\'s own text, with no dashes: change a number and the plain line changes', () => {
  const R = E.newRun({ profile: FULL(), posse: ['copycat'] }); E.enter(R);
  const plain = (id) => E.lessonText(id, R).plain;
  const follows = (id, obj, key, val, re) => { const was = obj[key]; try { obj[key] = val; assert(re.test(plain(id)), id + ': ' + plain(id)); } finally { obj[key] = was; } };
  follows('w1', C, 'spins', 9, /within 9 spins/); follows('w6', C.cash, 'perRound', 8, /pays \$8,/); follows('w6', C.cash, 'perSpare', 2, /plus \$2 for each/); follows('w7', C, 'posseMax', 4, /up to 4 at once/);
  follows('chamber', C.chamber, 'slots', 8, /The 8 circles numbered 1 to 8/); follows('modshelf', C.chamber, 'maxMods', 4, /holds up to 4 modifiers\./); follows('movemod', C.shop, 'move', 5, /for \$5\./); follows('cut', C.shop, 'cut', 3, /for \$3,/);
  follows('stack', C.combos.stack, 'mult', 5, /Stack: \+5 Mult/); follows('type-street', C.types.street, 'odds', 12, /pays 12:1\./); follows('type-street', C.combos.nest, 'mult', 4, /Nest: \+4 Mult/); follows('type-column', C.combos.cross, 'mult', 4, /Cross: \+4 Mult/);
  follows('type-line', C.combos.bullseye, 'mult', 7, /Bullseye: \+7 Mult/); follows('bounce', C.mods.bounce, 'rolls', 2, /up to 2 times/); follows('magnet', C.mods.magnet, 'pull', 2, /three times as likely/); follows('twinguns', C.posse.twinguns, 'balls', 2, /has 3 balls/);
  follows('card', C.sell, 'share', 0.25, /for a quarter what it cost/); follows('rarity', C.rarity.rare, 'name', 'Scarce', /Scarce/); follows('boss-crowd', C.bosses.crowd, 'cap', 3, /go over 3\./);
  assert.equal(plain('copycat'), 'Copycat: ' + E.posseText('copycat') + ' Open its card to move it left or right.'); assert.equal(plain('stranger'), 'Stranger: ' + E.posseText('stranger')); assert.equal(plain('squatter'), 'Squatter: ' + E.posseText('squatter'));
  assert.equal(plain('wild'), 'Wild: ' + E.abilityText('wild')); assert.equal(plain('sharpshooter'), E.say.actSlot()); assert.equal(plain('type-quad'), 'Quad chip: covers 4 numbers, pays 8:1.'); assert.equal(plain('type-straight'), 'Straight chip: covers 1 number, pays 35:1. If it hits along with a Street chip, that\'s a Nest: +' + C.combos.nest.mult + ' Mult.');
  const all = Object.values(E.SILAS).concat(Object.keys(E.teach).map((k) => E.teach[k](2, 9)));
  for (const ch of Object.keys(E.CHARS)) { const X = E.newRun({ profile: FULL(), char: ch }); for (const L of E.LESSONS) all.push(E.lessonText(L.id, X).plain); assert.equal(E.lessonText('char', X).plain, C.chars[ch].name + ': ' + E.charText(ch)); }
  const W = E.walk.start(); for (let g = 0; g < 60 && !W.done; g++) { const b = E.walk.beat(W); all.push(b.cue, b.button, b.plain); const taps = [{ a: 'ok' }, { a: 'real' }, { a: 'next' }, { a: 'round' }, { a: 'spin' }].concat(W.R.hand.map((c) => ({ a: 'chip', id: c.id })), ['red', '1'].map((w) => ({ a: 'spot', w })), (W.R.offers || []).map((o, i) => ({ a: 'offer', i })), (W.R.offers || []).map((o, i) => ({ a: 'buy', i }))); assert(taps.some((x) => E.walk.tap(W, x)), 'stuck at beat ' + W.at); }
  assert(W.done);
  for (const s of all) assert(typeof s === 'string' && !/[\u2013\u2014]|undefined|NaN/.test(s), s);
  // Silas's lines are short, and are text only: none carries a number a rule could change (the walkthrough's "Ten" is pinned by its test)
  for (const k in E.SILAS) { assert(E.SILAS[k].split(/\s+/).length <= 15, k + ' is too long: ' + E.SILAS[k]); if (!/^w\d$/.test(k)) assert(!/\d|\$/.test(E.SILAS[k]), k); }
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
      E.reroll(R); if (E.canCut(R) && g % 3 === 0) E.cut(R, R.pouch[0].id); if (R.posse.length === C.posseMax && g % 2) E.sell(R, 0); E.movePosse(R, 0, R.posse.length - 1); E.moveMod(R, R.chamber.findIndex((x) => x.mods.length), 0, R.chamber.findIndex((x, j) => E.slotRoom(R, j) === 3));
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
  E.setRandom(E.seeded(41)); const R = E.newRun({ profile: FULL(), char: 'quickhand', posse: ['squatter', 'scout', 'copycat', 'twinguns'] }); let checks = 0;
  R.pouch.forEach((c, i) => { c.ability = ['charm', 'golden', 'wild', null][i % 4]; if (i < 3) c.type = 'straight'; });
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
  const was = C.targets; C.targets = was.map((f) => f.map((x) => Math.round(x / 60)));
  try {
    E.setRandom(E.seeded(77)); const a = play(E.newRun({ profile: FULL(), char: 'quickhand' }), E.seeded(77), 25), rngState = E.seeded(78);
    const b = JSON.parse(JSON.stringify(a));
    play(a, E.seeded(78), 200); play(b, rngState, 200);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    assert(a.log.length >= 12 && a.posse.length && a.round > 6, [a.log.length, a.posse.length, a.round, a.over].join());
  } finally { C.targets = was; }
});
t('the run log keeps its shape: the artifact database and the end screen read these fields', () => {
  const R = withHand(['evens'], { posse: ['undertaker', 'copycat'] }); E.place(R, 900, 'black'); mod(R, 0, 'mult', 2); E.spin(R, idx(R, 16));
  assert.deepEqual(Object.keys(R.log[0]), ['round', 'spin', 'placed', 'landed', 'bounced', 'slot', 'mods', 'posse', 'boss', 'combos', 'net', 'chips', 'mult', 'after', 'cash', 'total', 'score', 'target', 'locked']);
  assert.equal(R.log[0].placed, 'Black'); assert.equal(R.log[0].landed, '16'); assert.equal(R.log[0].mods, 'mult+mult'); assert.equal(R.log[0].posse, 'undertaker copycat'); assert.equal(R.log[0].after, 2 * C.posse.undertaker.after); assert.equal(R.log[0].chips, 0); assert.equal(R.log[0].total, R.score); assert.equal(R.log[0].target, C.targets[0][0]);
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
    assert(E.canLoad(R)); assert(!R.over, 'the fixture must be a run in progress'); assert(R.chamber.some((s) => s.mods.length), 'the fixture carries modifiers'); assert(R.posse.length, 'the fixture carries a Posseman');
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
