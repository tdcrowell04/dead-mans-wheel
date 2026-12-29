// Where the ball lands: how much each pocket counts when a ball picks one (weights), the chance of each pocket and of a bet hitting (chances, odds),
// and the part of the wheel shown before the bet when a Posseman reads the wheel (foresee). Every landing chance on screen and in a spin comes from weights.

import { CFG } from './config.js';
import { sum, pickBy, KINDS } from './basics.js';
import { covers } from './bets.js';
import { actors } from './posse.js';
import { slotSum, ballsOf } from './chamber.js';
import { table } from './placing.js';

/* which part of the wheel the pocket at `index` is in, when the wheel is split into the parts a wheel-reading Posseman sees (in wheel order, as even as they come) */
const arcs = () => CFG.posse.stranger.arcs;
export const arcOf = (run, index) =>
  Math.min(arcs() - 1, Math.floor((index * arcs()) / run.wheel.length));
/* How much each pocket counts when ball number `ball` of the next spin picks where to land. The one place a landing chance comes from:
   the spin rolls on it, and the odds on a spot, the outcome box and the bots' planning all read it.
   Every pocket counts 1. A pocket one of your chips covers counts more for each Magnet on the slot that fires.
   When the part of the wheel was decided before betting (run.fate), pockets outside it count 0, so the ball really lands where it was shown.
   extra: bets to count as if they were down too ({ type, where }) */
export function weights(run, placed = run.placed, ballIndex = 0, extra = []) {
  const pull = slotSum(run, run.slot, 'pull'),
    arc = run.fate[ballIndex];
  const bets = pull
    ? table(run, placed)
        .map((bet) => ({ type: bet.chip.type, where: bet.where }))
        .concat(extra)
    : [];
  return run.wheel.map((pocket, i) =>
    arc != null && arcOf(run, i) !== arc
      ? 0
      : 1 + (bets.some((bet) => covers(bet.type, bet.where, pocket.num)) ? pull : 0),
  );
}
/* the chance of each pocket for one ball, from weights: they add up to 1 */
export const chances = (run, placed = run.placed, ballIndex = 0, extra = []) => {
  const weightList = weights(run, placed, ballIndex, extra),
    total = sum(weightList, (weight) => weight);
  return weightList.map((weight) => weight / total);
};
/* decide, before the chips go down, which part of the wheel each ball will land in, if a Posseman reads the wheel. A part's chance is its share of the pockets.
   Parts already decided are never rolled again; more are added if the spin has gained a ball */
export function foresee(run) {
  if (!actors(run).some((actor) => actor.P.sees)) {
    run.fate = [];
    return;
  }
  const size = Array.from(
    { length: arcs() },
    (_, index) => run.wheel.filter((pocket, i) => arcOf(run, i) === index).length,
  );
  while (run.fate.length < ballsOf(run, run.slot)) run.fate.push(pickBy(size));
}
/* the live odds of a bet on the wheel as it is now: pockets covered, chance in % if a chip went there (through weights), and the best bonus of each kind among them.
   The only place an odds figure is worked out: the page shows it, the bots read it */
export function odds(run, type, where, placed = run.placed, ballIndex = 0) {
  const top = {},
    pocketChances = chances(run, placed, ballIndex, [{ type, where }]);
  let pocketCount = 0,
    chance = 0;
  run.wheel.forEach((pocket, index) => {
    if (!covers(type, where, pocket.num)) return;
    pocketCount++;
    chance += pocketChances[index];
    for (const kind of KINDS())
      if (pocket[kind]) top[kind] = Math.max(top[kind] || 0, pocket[kind]);
  });
  return { n: pocketCount, pct: Math.round(100 * chance), top };
}
