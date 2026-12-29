// The posse: the POSSE table, one entry per Posseman, and how a run's Possemen are read (actors), valued, sold and moved.
// A new Posseman is one entry here plus its name, rarity and numbers in CFG.posse. Everything that scores reads a Posseman through actors, never from the table.

import { CFG } from './config.js';
import { ZEROS, isZero, NUMS, fix, KINDS, rank } from './basics.js';
import { firstSpin, lastSpin } from './run.js';
import { foresee } from './landing.js';
import { SHARES, TIMES, PARTS } from './bosses.js';
import { andJoin, an, say } from './words.js';

/* Kinds of number a Posseman can count hits on. test(pocket): is the pocket one. say: how it reads */
export const ON = {
  red: { test: (pocket) => !isZero(pocket.num) && pocket.red, say: 'a red number' },
  black: { test: (pocket) => !isZero(pocket.num) && !pocket.red, say: 'a black number' },
  odd: { test: (pocket) => !isZero(pocket.num) && pocket.num % 2 === 1, say: 'an odd number' },
  even: { test: (pocket) => !isZero(pocket.num) && pocket.num % 2 === 0, say: 'an even number' },
  low: {
    test: (pocket) => !isZero(pocket.num) && pocket.num <= NUMS.length / 2,
    say: '1 to ' + NUMS.length / 2,
  },
  high: {
    test: (pocket) => !isZero(pocket.num) && pocket.num > NUMS.length / 2,
    say: NUMS.length / 2 + 1 + ' to ' + NUMS.length,
  },
};
const sameSpot = (bet, other) => bet.chip.type === other.chip.type && bet.where === other.where;
const plural = (count, one, many) => count + ' ' + (count === 1 ? one : many || one + 's');
/* a Posseman that pays for each chip that hits on a kind of number */
const perHitOn = (id) => ({
  mult: (ball, actor) => (ON[actor.N.on].test(ball.p) ? actor.N.mult * ball.hits.length : 0),
  text: () =>
    '+' +
    CFG.posse[id].mult +
    ' Mult for each chip that hits when the ball lands on ' +
    ON[CFG.posse[id].on].say +
    '.',
});
/* a Posseman that pays for each chip of one bet type that hits */
const perType = (id) => ({
  score: (ball, actor) =>
    (actor.N.score || 0) * ball.hits.filter((hit) => hit.type === actor.N.type).length,
  mult: (ball, actor) =>
    (actor.N.mult || 0) * ball.hits.filter((hit) => hit.type === actor.N.type).length,
  text: () => {
    const numbers = CFG.posse[id];
    return (
      '+' +
      (numbers.score ? numbers.score + ' Score' : numbers.mult + ' Mult') +
      ' for each ' +
      CFG.types[numbers.type].name +
      ' chip that hits.'
    );
  },
});
/* a Posseman that gives a combo extra Mult */
// What a combo is, for the brackets on a Posseman that names one: "a Dozen chip and a Column chip that both hit".
const comboWhat = (id) => {
  const comboEntry = CFG.combos[id];
  return comboEntry.same
    ? comboEntry.same + ' chips on a bet that hits'
    : andJoin(comboEntry.needs.map((type) => an(CFG.types[type].name) + ' chip')) +
        (comboEntry.needs.length > 2 ? ' that all hit' : ' that both hit');
};
const perCombo = (id) => ({
  mult: (ball, actor) =>
    actor.N.mult * ball.combos.filter((combo) => combo.id === actor.N.combo).length,
  text: () =>
    '+' +
    CFG.posse[id].mult +
    ' Mult for each ' +
    CFG.combos[CFG.posse[id].combo].name +
    ' (' +
    comboWhat(CFG.posse[id].combo) +
    ').',
});
/* Every Posseman, in one place. Core code, the page and the bots never name one: a new Posseman is one entry here plus its name, rarity and numbers in CFG.posse.
   A hook gets (ball, actor). ball is the ball being scored: { R (the run), p (the pocket), bets, hits, misses, hit, combos }. actor is the Posseman acting: { me (its saved state), N (its CFG numbers) }.
   What it adds to one ball, through scoreAt:
     score: bonus Score, added before Mult. mult: Mult added. times: Mult is multiplied by this (after everything is added). after: added to the ball's score after Mult.
     floor: the least Score the ball can have. kind(kind): a pocket bonus of that kind is multiplied by this.
   What it changes about a chip, through stakes: bet(chip), win(chip), lose(chip): multiply the bet, the win, the loss. odds(type): the odds that bet type pays, or null.
   Rules it bends: allWin(pocket): every chip wins on that pocket. combo(id): changes to a combo's shape. balls(): extra balls each spin. stays(): chips placed that miss and stay down for the next spin.
     returns: chips that hit come back to your hand. noBoss: the boss rule is off. sees: the part of the wheel the ball lands in is decided, and shown, before you bet.
     freeCut: removing a chip costs nothing. copies: it does what the Posseman to its left does.
   When a round is cleared: pay(cleared): cash. spare(): extra cash for each spin left. bossCut(cleared): comes off this floor's boss target. cleared: { R (the run), over (score past the target), spare, boss }.
   What it saves up (state hooks; these run once for the Posseman itself, never for a copy of it):
     start(): the number it starts with. land(posseman, result, run): after each ball, with that ball's result. spun(posseman, run): after each spin. cleared(posseman, run): a round cleared. bought(posseman, run): something was bought.
     posseman.gone = true: it leaves the posse after this spin.
   value(posseman, run): the number it stands at right now, as short words for its card. text(): what it does. */
export const POSSE = {
  undertaker: {
    after: (ball, actor) => actor.N.after * ball.misses.length,
    text: () => '+' + CFG.posse.undertaker.after + ' after Mult for each chip that misses.',
  },
  barkeep: {
    mult: (ball, actor) => (actor.me.v ? actor.N.mult : 0),
    land: (posseman, result) => {
      posseman.v = result.hits.length ? 0 : 1;
    },
    value: (posseman) => (posseman.v ? '+' + CFG.posse.barkeep.mult + ' Mult this spin' : ''),
    text: () =>
      'If none of your chips hit, your next spin gets +' + CFG.posse.barkeep.mult + ' Mult.',
  },
  gravedigger: {
    score: (ball, actor) => (isZero(ball.p.num) ? actor.N.score : 0),
    text: () =>
      '+' + CFG.posse.gravedigger.score + ' Score if the ball lands on ' + ZEROS.join(' or ') + '.',
  },
  deputy: {
    mult: (ball, actor) => (firstSpin(ball.R) ? actor.N.mult : 0),
    text: () => '+' + CFG.posse.deputy.mult + ' Mult on the first spin of each round.',
  },
  nightwatch: {
    mult: (ball, actor) => (lastSpin(ball.R) ? actor.N.mult : 0),
    text: () => '+' + CFG.posse.nightwatch.mult + ' Mult on the last spin of each round.',
  },
  hermit: {
    mult: (ball, actor) => (ball.bets.length === actor.N.chips ? actor.N.mult : 0),
    text: () =>
      '+' +
      CFG.posse.hermit.mult +
      ' Mult on a spin with only ' +
      plural(CFG.posse.hermit.chips, 'chip') +
      ' down.',
  },
  rustler: {
    score: (ball, actor) =>
      actor.N.score *
      ball.bets.filter((bet) => ball.bets.some((other) => other !== bet && sameSpot(other, bet)))
        .length,
    text: () =>
      '+' + CFG.posse.rustler.score + ' Score for each chip that shares a spot with another chip.',
  },
  surveyor: {
    score: (ball, actor) =>
      actor.N.score * new Set(ball.bets.map((bet) => bet.chip.type + ':' + bet.where)).size,
    text: () =>
      '+' + CFG.posse.surveyor.score + ' Score for each different spot you have a chip on.',
  },
  blacksmith: {
    mult: (ball, actor) => actor.N.mult * ball.R.chamber[ball.R.slot].mods.length,
    text: () => '+' + CFG.posse.blacksmith.mult + ' Mult for each modifier on the slot that fires.',
  },
  mapmaker: {
    score: (ball, actor) =>
      actor.N.score * ball.R.wheel.filter((pocket) => KINDS().some((kind) => pocket[kind])).length,
    value: (posseman, run) =>
      '+' +
      CFG.posse.mapmaker.score *
        run.wheel.filter((pocket) => KINDS().some((kind) => pocket[kind])).length +
      ' Score',
    text: () => '+' + CFG.posse.mapmaker.score + ' Score for each bonus pocket on your wheel.',
  },
  mule: {
    mult: (ball, actor) => actor.N.mult * Math.floor(ball.R.pouch.length / actor.N.per),
    value: (posseman, run) =>
      '+' + CFG.posse.mule.mult * Math.floor(run.pouch.length / CFG.posse.mule.per) + ' Mult',
    text: () =>
      '+' + CFG.posse.mule.mult + ' Mult for every ' + CFG.posse.mule.per + ' chips in your pouch.',
  },
  trader: { freeCut: true, text: () => 'Removing a chip from your pouch is free.' },
  cook: {
    pay: (cleared, actor) => actor.N.cash,
    text: () => '+$' + CFG.posse.cook.cash + ' when you clear a round.',
  },
  prospector: {
    spare: (actor) => actor.N.spare,
    text: () =>
      'When you clear a round, each spin left pays $' +
      (CFG.cash.perSpare + CFG.posse.prospector.spare) +
      ', not $' +
      CFG.cash.perSpare +
      '.',
  },
  redbandana: perHitOn('redbandana'),
  blackhat: perHitOn('blackhat'),
  oddball: perHitOn('oddball'),
  evenkeel: perHitOn('evenkeel'),
  lowrider: perHitOn('lowrider'),
  highroller: perHitOn('highroller'),
  cardsharp: perType('cardsharp'),
  ranchhand: perType('ranchhand'),
  farmhand: perType('farmhand'),
  lineman: perType('lineman'),
  fiddler: perType('fiddler'),
  brakeman: perType('brakeman'),
  gambler: {
    lose: (chip, actor) => actor.N.lose,
    text: () =>
      'A chip that misses only loses ' +
      (SHARES[CFG.posse.gambler.lose] || 'x' + CFG.posse.gambler.lose) +
      ' its bet.',
  },
  drifter: {
    mult: (ball, actor) => (ball.hit ? actor.me.v * actor.N.mult : 0),
    land: (posseman, result) => {
      posseman.v = result.hits.length ? 0 : posseman.v + 1;
    },
    value: (posseman) => '+' + posseman.v * CFG.posse.drifter.mult + ' Mult saved',
    text: () =>
      'Saves +' +
      CFG.posse.drifter.mult +
      ' Mult each spin with no hit. The next spin with a hit gets it all, then it starts over.',
  },
  banker: {
    score: (ball, actor) => (ball.hit ? actor.me.v : 0),
    land: (posseman, result) => {
      if (result.hits.length) posseman.v = 0;
      posseman.v += CFG.posse.banker.score * result.misses.length;
    },
    value: (posseman) => '+' + posseman.v + ' Score saved',
    text: () =>
      'Saves +' +
      CFG.posse.banker.score +
      ' Score for each chip that misses. The next spin with a hit gets it all, then it starts over.',
  },
  horseshoe: {
    times: (ball, actor) => (ball.hit ? actor.N.times : 1),
    text: () => 'Mult x' + CFG.posse.horseshoe.times + ' if any of your chips hit.',
  },
  doc: {
    score: (ball, actor) => (ball.hit ? 0 : actor.me.v),
    land: (posseman, result) => {
      posseman.v = result.hits.length ? posseman.v + CFG.posse.doc.score : 0;
    },
    value: (posseman) => '+' + posseman.v + ' Score saved',
    text: () =>
      'Saves +' +
      CFG.posse.doc.score +
      ' Score each spin with a hit. The next spin with no hit gets it all, then it starts over.',
  },
  collector: {
    mult: (ball, actor) => actor.me.v * actor.N.mult,
    land: (posseman, result) => {
      posseman.v += result.combos.length;
    },
    value: (posseman) => '+' + posseman.v * CFG.posse.collector.mult + ' Mult',
    text: () => 'Gains +' + CFG.posse.collector.mult + ' Mult each time you make a combo.',
  },
  bounty: {
    mult: (ball, actor) => actor.me.v * actor.N.mult,
    cleared: (posseman) => {
      posseman.v++;
    },
    value: (posseman) => '+' + posseman.v * CFG.posse.bounty.mult + ' Mult',
    text: () => 'Gains +' + CFG.posse.bounty.mult + ' Mult each round you clear.',
  },
  moneylender: {
    mult: (ball, actor) => actor.N.mult * Math.floor(ball.R.cash / actor.N.per),
    value: (posseman, run) =>
      '+' + CFG.posse.moneylender.mult * Math.floor(run.cash / CFG.posse.moneylender.per) + ' Mult',
    text: () =>
      '+' +
      CFG.posse.moneylender.mult +
      ' Mult for every $' +
      CFG.posse.moneylender.per +
      ' you have.',
  },
  taxman: {
    pay: (cleared, actor) => actor.N.cash * Math.floor(cleared.over / actor.N.per),
    text: () =>
      'When you clear a round, +$' +
      CFG.posse.taxman.cash +
      ' for every ' +
      CFG.posse.taxman.per +
      ' you scored over the target.',
  },
  squatter: {
    stays: (actor) => actor.N.chips,
    text: () => {
      const chipCount = CFG.posse.squatter.chips;
      return chipCount === 1
        ? 'Of your chips that miss, the one you placed first stays on the table next spin as an extra chip.'
        : 'Of your chips that miss, the first ' +
            chipCount +
            ' you placed stay on the table next spin as extra chips.';
    },
  },
  scout: { returns: true, text: () => 'Chips that hit come back to your hand next spin.' },
  gunsmith: {
    bet: (chip, actor) => (actor.N.types.includes(chip.type) ? actor.N.times : 1),
    text: () =>
      andJoin(CFG.posse.gunsmith.types.map((type) => CFG.types[type].name)) +
      ' chips bet ' +
      CFG.bet * CFG.posse.gunsmith.times +
      ', not ' +
      CFG.bet +
      '.',
  },
  marksman: {
    win: (chip, actor) => (actor.N.types.includes(chip.type) ? actor.N.times : 1),
    text: () =>
      andJoin(CFG.posse.marksman.types.map((type) => CFG.types[type].name)) +
      ' chips win ' +
      (TIMES[CFG.posse.marksman.times] || 'x' + CFG.posse.marksman.times) +
      '.',
  },
  wrangler: {
    odds: (type, actor) => (actor.N.types.includes(type) ? actor.N.odds : null),
    text: () =>
      andJoin(CFG.posse.wrangler.types.map((type) => CFG.types[type].name)) +
      ' chips pay ' +
      say.odds(CFG.posse.wrangler.odds) +
      ', not ' +
      say.odds(CFG.types[CFG.posse.wrangler.types[0]].odds) +
      '.',
  },
  matchmaker: perCombo('matchmaker'),
  cartographer: perCombo('cartographer'),
  hoarder: {
    combo: (id, actor) => (id === actor.N.combo ? { same: actor.N.same } : null),
    text: () =>
      an(CFG.combos[CFG.posse.hoarder.combo].name).replace(/^a/, 'A') +
      ' (normally ' +
      comboWhat(CFG.posse.hoarder.combo) +
      ') needs only ' +
      CFG.posse.hoarder.same +
      ' chips.',
  },
  outlaw: {
    floor: (ball, actor) => actor.N.score,
    text: () => "Every spin's Score is at least " + CFG.posse.outlaw.score + ', before Mult.',
  },
  preacher: {
    times: (ball, actor) => (ball.bets.length && !ball.misses.length ? actor.N.times : 1),
    text: () => 'Mult x' + CFG.posse.preacher.times + ' if all your chips hit.',
  },
  twinguns: {
    balls: (actor) => actor.N.balls,
    text: () =>
      'Each spin has ' +
      (1 + CFG.posse.twinguns.balls) +
      ' balls, not 1. Each ball scores on its own.',
  },
  copycat: { copies: true, text: () => 'Does what the Posseman to its left does.' },
  bandleader: {
    mult: (ball, actor) =>
      actor.N.mult *
      ball.R.posse.filter(
        (other) => other !== actor.me && rank(CFG.posse[other.id].rarity) >= rank(actor.N.from),
      ).length,
    value: (posseman, run) =>
      '+' +
      CFG.posse.bandleader.mult *
        run.posse.filter(
          (other) =>
            other !== posseman &&
            rank(CFG.posse[other.id].rarity) >= rank(CFG.posse.bandleader.from),
        ).length +
      ' Mult',
    text: () =>
      '+' +
      CFG.posse.bandleader.mult +
      ' Mult for each other ' +
      CFG.rarity[CFG.posse.bandleader.from].name.toLowerCase() +
      ' or rarer Posseman you have.',
  },
  powder: {
    start: () => CFG.posse.powder.start,
    times: (ball, actor) => actor.me.v,
    spun: (posseman) => {
      posseman.v -= CFG.posse.powder.drop;
      if (posseman.v <= CFG.posse.powder.end) posseman.gone = true;
    },
    value: (posseman) => 'x' + posseman.v + ' Mult',
    text: () =>
      'Mult x' +
      CFG.posse.powder.start +
      '. Drops by ' +
      CFG.posse.powder.drop +
      ' each spin. Leaves when it gets to x' +
      CFG.posse.powder.end +
      '.',
  },
  snakeoil: {
    times: (ball, actor) => fix(Math.min(actor.N.max, 1 + actor.N.times * actor.me.v)),
    bought: (posseman) => {
      posseman.v++;
    },
    value: (posseman) =>
      'x' +
      fix(Math.min(CFG.posse.snakeoil.max, 1 + CFG.posse.snakeoil.times * posseman.v)) +
      ' Mult',
    text: () =>
      'Starts at Mult x1. Gains x' +
      CFG.posse.snakeoil.times +
      ' each time you buy something, up to x' +
      CFG.posse.snakeoil.max +
      '.',
  },
  pitboss: {
    allWin: (pocket) => isZero(pocket.num),
    text: () => 'If the ball lands on ' + ZEROS.join(' or ') + ', all your chips win.',
  },
  rainmaker: {
    kind: (kind, actor) => (kind === actor.N.kind ? actor.N.times : 1),
    text: () =>
      CFG.kinds[CFG.posse.rainmaker.kind].name +
      ' pockets give ' +
      (TIMES[CFG.posse.rainmaker.times] || 'x' + CFG.posse.rainmaker.times) +
      ' ' +
      CFG.kinds[CFG.posse.rainmaker.kind].name +
      '.',
  },
  stranger: {
    sees: true,
    text: () =>
      'Before you bet, lights up a ' +
      (PARTS[CFG.posse.stranger.arcs] || 'part') +
      ' of the wheel. The ball will land somewhere in it.',
  },
  judge: { noBoss: true, text: () => "Boss rules don't apply to you." },
  goldrush: {
    times: (ball, actor) => 1 + Math.floor(ball.R.cash / actor.N.per),
    value: (posseman, run) => 'x' + (1 + Math.floor(run.cash / CFG.posse.goldrush.per)) + ' Mult',
    text: () => {
      const per = CFG.posse.goldrush.per;
      return 'Mult x2 at $' + per + ', x3 at $' + 2 * per + ', x4 at $' + 3 * per + ', and so on.';
    },
  },
  accountant: {
    bossCut: (cleared) => (cleared.boss ? 0 : cleared.over),
    text: () => "What you score over a round's target comes off this floor's boss target.",
  },
};
export const posseText = (id) => POSSE[id].text();
/* Who acts, left to right: one entry per Posseman that does something. A Posseman that copies acts as the first one to its left that doesn't copy,
   using that one's numbers and what it has saved (so with nobody to its left it does nothing). k: where it stands in the posse */
const NOBODY = [];
export function actors(run) {
  if (!run.posse.length) return NOBODY;
  const out = [];
  run.posse.forEach((posseman, position) => {
    let actsAs = position;
    while (actsAs >= 0 && POSSE[run.posse[actsAs].id].copies) actsAs--;
    if (actsAs >= 0)
      out.push({
        k: position,
        id: run.posse[actsAs].id,
        me: run.posse[actsAs],
        P: POSSE[run.posse[actsAs].id],
        N: CFG.posse[run.posse[actsAs].id],
        copy: actsAs !== position,
      });
  });
  return out;
}
/* which Posseman the one at `position` is copying (its place in the posse), -1 when there is nobody to copy, null when it is not a copier */
export const copyOf = (run, position) => {
  if (!POSSE[run.posse[position].id].copies) return null;
  const actor = actors(run).find((candidate) => candidate.k === position);
  return actor ? run.posse.indexOf(actor.me) : -1;
};
/* what the Posseman at `position` stands at right now, as short words for its card ('' when it has nothing to show) */
export function posseValue(run, position) {
  const copied = copyOf(run, position);
  if (copied != null) return say.copying(copied < 0 ? null : run.posse[copied].id);
  const posseEntry = POSSE[run.posse[position].id];
  return posseEntry.value ? posseEntry.value(run.posse[position], run) : '';
}
export const sellPrice = (posseman) => Math.floor(posseman.cost * CFG.sell.share);
/* sell the Posseman at `position`, in the shop, for a share of what it cost */
export function sell(run, position) {
  if (run.phase !== 'shop' || !run.posse[position]) return false;
  run.cash += sellPrice(run.posse[position]);
  run.posse.splice(position, 1);
  return true;
}
/* move the Posseman at `position` to place `to`, in the shop or while placing chips. Order only matters to a Posseman that copies */
export function movePosse(run, position, to) {
  if (
    (run.phase !== 'shop' && run.phase !== 'place') ||
    !run.posse[position] ||
    !(to >= 0 && to < run.posse.length) ||
    to === position
  )
    return false;
  run.posse.splice(to, 0, run.posse.splice(position, 1)[0]);
  if (run.phase === 'place') foresee(run);
  return true;
}
