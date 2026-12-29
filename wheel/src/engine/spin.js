// The spin and what follows it: spin is the only thing that applies a result. Then next (after looking at a spin: the next spin, the shop or the end),
// nextRound (leaving the shop), enter (leaving the floor menu and sitting down to the floor) and floorPlan (what the floor menu shows).

import { CFG } from './config.js';
import { isZero, shuffle, sum, pickBy } from './basics.js';
import { perFloor, roundsInRun, floorOf, isBossRound, targetFor, target, bossOf } from './run.js';
import { betName } from './bets.js';
import { weights, foresee } from './landing.js';
import { BOSSES } from './bosses.js';
import { POSSE, actors } from './posse.js';
import { ballsOf, rollsOf } from './chamber.js';
import { deal, table } from './placing.js';
import { scoreAt } from './scoring.js';
import { stock, opened } from './shop.js';

/* forced: a pocket index, or a list of them used in order (one per roll, the last repeats), for tests. Chips kept on the table alone can be spun.
   Each ball is settled in full before the next one rolls, what your Possemen save up included, so each ball scores on its own */
export function spin(run, forced) {
  if (run.phase !== 'place' || !(run.placed.length || run.held.length)) return false;
  foresee(run);
  const ballCount = ballsOf(run, run.slot),
    rolls = rollsOf(run, run.slot),
    bets = table(run),
    crewWas = run.posse
      .map((posseman) => posseman.id + (posseman.v ? ':' + posseman.v : ''))
      .join(' '),
    fate = run.fate.slice(0, ballCount);
  let forcedIndex = 0;
  const roll = (ballIndex) =>
    forced == null
      ? pickBy(weights(run, run.placed, ballIndex))
      : Array.isArray(forced)
        ? forced[Math.min(forcedIndex++, forced.length - 1)]
        : forced;
  // a ball that missed rolls again while the slot has rolls left
  const balls = [];
  for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
    const missed = [];
    let ball = null;
    for (let attempt = 0; attempt < rolls; attempt++) {
      ball = scoreAt(run, roll(ballIndex));
      if (ball.hits.length || attempt === rolls - 1) break;
      missed.push(ball.pocket.num);
    }
    ball.missed = missed;
    balls.push(ball);
    for (const posseman of run.posse)
      if (POSSE[posseman.id].land) POSSE[posseman.id].land(posseman, ball, run);
  }
  const first = balls[0],
    boss = first.boss;
  const result = {
    balls,
    slot: run.slot,
    boss,
    fate,
    total: sum(balls, (ball) => ball.total),
    cash: sum(balls, (ball) => ball.cash),
    locked: 0,
    kept: 0,
    back: 0,
    left: [],
  };
  const hitIds = new Set(balls.flatMap((ball) => ball.hits.map((hit) => hit.id)));
  const anyHit = hitIds.size > 0,
    crew = actors(run);
  run.score += result.total;
  run.cash += result.cash;
  if (anyHit) run.stats.sum.spinsWon++;
  run.stats.sum.combos += sum(balls, (ball) => ball.combos.length);
  run.stats.max.bestSpin = Math.max(run.stats.max.bestSpin, result.total);
  // where every chip goes next. A boss zero locks the whole table only if every ball stopped on a zero and nothing hit
  const lock =
    !!(BOSSES[boss] || {}).lock && !anyHit && balls.every((ball) => isZero(ball.pocket.num));
  const served = run.held.filter((heldBet) => heldBet.locked).map((heldBet) => heldBet.chip),
    onTable = new Set(bets.map((bet) => bet.chip.id));
  let stay = sum(crew, (actor) => (actor.P.stays ? actor.P.stays(actor) : 0)); // chips placed this spin that miss and stay down, first placed first
  const returns = crew.some((actor) => actor.P.returns),
    held = [],
    back = [];
  for (const bet of bets) {
    const didHit = hitIds.has(bet.chip.id);
    if (lock) held.push({ chip: bet.chip, where: bet.where, locked: true });
    else if (!didHit && !bet.held && stay > 0) {
      stay--;
      held.push({ chip: bet.chip, where: bet.where, locked: false });
    } else if (didHit && returns) back.push(bet.chip);
    else run.discard.push(bet.chip);
  }
  run.discard.push(...run.hand.filter((chip) => !onTable.has(chip.id)), ...served);
  run.held = held;
  run.back = back;
  result.locked = held.filter((heldBet) => heldBet.locked).length;
  result.kept = held.length - result.locked;
  result.back = back.length;
  // the spin is over: Possemen that count spins move on, and one that has run out leaves
  for (const posseman of run.posse)
    if (POSSE[posseman.id].spun) POSSE[posseman.id].spun(posseman, run);
  result.left = run.posse
    .map((posseman, position) => ({ k: position, id: posseman.id }))
    .filter((entry) => run.posse[entry.k].gone); // who left, and where they stood
  run.posse = run.posse.filter((posseman) => !posseman.gone);
  run.slot = (run.slot + 1) % run.chamber.length;
  run.spinsLeft--;
  run.last = result;
  run.prev = bets.map((bet) => bet.chip.type + ':' + bet.where);
  run.fate = [];
  run.log.push({
    round: run.round,
    spin: CFG.spins - run.spinsLeft,
    placed: bets
      .map(
        (bet) =>
          betName(bet.chip.type, bet.where) +
          (bet.chip.ability ? ' (' + CFG.abilities[bet.chip.ability].name + ')' : ''),
      )
      .join(' + '),
    landed: balls.map((ball) => ball.pocket.num).join(' '),
    bounced: balls.flatMap((ball) => ball.missed).join(' '),
    slot: result.slot + 1,
    mods: run.chamber[result.slot].mods.map((mod) => mod.id).join('+'),
    posse: crewWas,
    boss: boss || '',
    combos: balls.flatMap((ball) => ball.combos.map((combo) => combo.id)).join(' '),
    net: sum(balls, (ball) => ball.net),
    chips: sum(balls, (ball) => ball.chips),
    mult: balls.map((ball) => ball.mult).join(' '),
    after: sum(balls, (ball) => ball.after),
    cash: result.cash,
    total: result.total,
    score: run.score,
    target: target(run),
    locked: result.locked,
  });
  run.hand = [];
  run.phase = 'result';
  return result;
}
/* after looking at a spin: next spin, the shop, or the end */
export function next(run) {
  if (run.phase !== 'result') return false;
  if (run.score >= target(run)) {
    const targetScore = target(run),
      crew = actors(run),
      cleared = {
        R: run,
        over: run.score - targetScore,
        spare: run.spinsLeft,
        boss: isBossRound(run.round),
      };
    const perSpare =
      CFG.cash.perSpare + sum(crew, (actor) => (actor.P.spare ? actor.P.spare(actor) : 0));
    const extra = crew
      .map((actor) => ({
        k: actor.k,
        id: actor.id,
        cash: actor.P.pay ? actor.P.pay(cleared, actor) : 0,
      }))
      .filter((entry) => entry.cash > 0); // what each Posseman pays
    const off = sum(crew, (actor) => (actor.P.bossCut ? actor.P.bossCut(cleared, actor) : 0));
    const pay = CFG.cash.perRound + perSpare * run.spinsLeft + sum(extra, (entry) => entry.cash);
    run.cash += pay;
    run.off += off;
    run.cleared = {
      round: run.round,
      score: run.score,
      target: targetScore,
      pay,
      spare: run.spinsLeft,
      perSpare,
      extra,
      off,
      boss: cleared.boss,
    };
    for (const posseman of run.posse)
      if (POSSE[posseman.id].cleared) POSSE[posseman.id].cleared(posseman, run);
    run.stats.sum.roundsCleared++;
    if (isBossRound(run.round)) run.stats.sum.bossesBeaten++;
    run.held = [];
    run.back = [];
    run.placed = [];
    if (run.round >= roundsInRun()) {
      run.over = 'won';
      run.phase = 'over';
      return true;
    }
    run.phase = 'shop';
    run.offers = null;
    stock(run);
    return true;
  }
  if (run.spinsLeft <= 0) {
    run.over = 'lost';
    run.phase = 'over';
    return true;
  }
  run.phase = 'place';
  deal(run);
  return true;
}
/* leave the shop. The next round starts, or the menu of the next floor when the last round was a boss */
export function nextRound(run) {
  if (run.phase !== 'shop' || opened(run) >= 0) return false; // an opened bundle must be used first
  run.round++;
  run.score = 0;
  run.spinsLeft = CFG.spins;
  run.last = null;
  run.prev = [];
  run.acted = false;
  run.draw = shuffle(run.pouch.slice());
  run.discard = [];
  if (floorOf(run.round) !== floorOf(run.round - 1)) {
    run.off = 0;
    run.phase = 'floor';
    run.hand = [];
    return true;
  }
  run.phase = 'place';
  deal(run);
  return true;
}
/* leave the floor menu and sit down to the floor's first round */
export function enter(run) {
  if (run.phase !== 'floor') return false;
  run.phase = 'place';
  deal(run);
  return true;
}
/* what the floor menu shows: every round of a floor with its target, and the boss rule on the last */
export const floorPlan = (run, floor = floorOf(run.round)) =>
  Array.from({ length: perFloor() }, (_, index) => {
    const round = (floor - 1) * perFloor() + index + 1;
    return {
      round,
      target: targetFor(run, round),
      boss: isBossRound(round) ? bossOf(run, floor) : null,
    };
  });
