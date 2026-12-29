// The run: its rounds, floors and targets, and newRun, which makes a run with every field it will ever have (that object is what is saved).
// Also here: whether a saved run can be loaded (canLoad) and the boss rule in force on this spin (bossNow).

import { CFG } from './config.js';
import { ORDER, SAVE_V, shuffle, chip, pocket } from './basics.js';
import { openWith } from './profile.js';
import { BOSSES } from './bosses.js';
import { CHARS, hero } from './characters.js';
import { POSSE, actors } from './posse.js';

export const perFloor = () => CFG.house.rounds + 1;
export const roundsInRun = () => CFG.house.floors * perFloor();
export const floorOf = (round) => Math.ceil(round / perFloor());
export const isBossRound = (round) => round % perFloor() === 0;
/* the target of a round on a challenge level, before anything a run takes off it */
export function targetOf(round, challenge = 0) {
  const base = CFG.targets[floorOf(round) - 1][(round - 1) % perFloor()],
    factor = CFG.challenges[challenge].targets;
  return factor === 1 ? base : Math.round((base * factor) / CFG.targetStep) * CFG.targetStep;
}
/* the target of a round in this run: the boss of the floor being played comes down by what the run has taken off it (run.off) */
export const targetFor = (run, round) =>
  Math.max(
    0,
    targetOf(round, run.challenge) -
      (isBossRound(round) && floorOf(round) === floorOf(run.round) ? run.off : 0),
  );
export const target = (run) => targetFor(run, run.round);
/* a Posseman in a run: which one, the number it has saved up (v), and what was paid for it */
export const hired = (id, cost = CFG.rarity[CFG.posse[id].rarity].cost) => ({
  id,
  v: POSSE[id].start ? POSSE[id].start() : 0,
  cost,
});
/* a new run. options: { char, challenge, profile, posse }. A locked character or challenge falls back to the first open one.
   char: null is a run with no character and so no ability.
   posse: Possemen to start with (for tests and the probe; a normal run starts with none) */
/* a run's bosses, floor by floor: every boss rule but the final one, shuffled, then the final boss on the last floor */
function bossOrder() {
  const all = Object.keys(BOSSES).filter((boss) => CFG.bosses[boss]),
    finals = all.filter((boss) => BOSSES[boss].final).slice(0, 1);
  return shuffle(all.filter((boss) => !BOSSES[boss].final))
    .slice(0, CFG.house.floors - finals.length)
    .concat(finals);
}
export function newRun(options = {}) {
  const unlocked = ((options.profile && options.profile.unlocked) || []).filter(
    (unlock) => CFG.unlocks[unlock],
  );
  const chars = Object.keys(CHARS).filter((id) => openWith(unlocked, 'char', id));
  const char =
    options.char === null ? null : chars.includes(options.char) ? options.char : chars[0];
  const challenge =
    options.challenge > 0 &&
    CFG.challenges[options.challenge] &&
    openWith(unlocked, 'challenge', options.challenge)
      ? options.challenge
      : 0;
  // every field a run has, declared here. Saves carry the version; the page refuses a save from another version
  const run = {
    v: SAVE_V,
    char,
    challenge,
    unlocked,
    bosses: bossOrder(), // one boss per floor, set now so the floor menu and the shop can show it
    wheel: ORDER.map((num) => pocket(num)),
    chamber: Array.from({ length: CFG.chamber.slots }, () => ({ mods: [] })),
    slot: 0,
    pouch: CFG.pouch.map((type, i) => chip(type, i + 1)),
    nextId: CFG.pouch.length + 1,
    posse: (options.posse || [])
      .filter((id) => POSSE[id] && CFG.posse[id])
      .slice(0, CFG.posseMax)
      .map((id) => hired(id)), // your Possemen, left to right: { id, v, cost }
    fate: [], // the part of the wheel each ball of the next spin will land in, decided before you bet. Empty unless a Posseman reads the wheel
    off: 0, // what has been taken off this floor's boss target
    draw: [],
    discard: [],
    hand: [],
    placed: [],
    prev: [], // the spots that had a chip on them last spin, this round ('type:where'), for a boss rule that reads them
    held: [], // chips kept on the table from the last spin: { chip, where, locked }. Locked ones take a spot and score nothing
    back: [], // chips that come back to your hand next spin
    acted: false, // the character's once-a-round action has been used
    cash: CFG.cash.start,
    round: 1,
    spinsLeft: CFG.spins,
    score: 0,
    phase: 'floor',
    last: null,
    over: null,
    cleared: null,
    offers: null,
    stats: {
      sum: { spinsWon: 0, roundsCleared: 0, bossesBeaten: 0, combos: 0 },
      max: { bestSpin: 0 },
    },
    log: [],
    tutorial: null, // a tutorial run: { at: the beat of the guided first floor it is on, done: the guiding is over, extra: the extra chips still to be removed }. null in any other run. The run log tells the two apart by it
  };
  run.draw = shuffle(run.pouch.slice());
  return run;
}
/* can this saved run be continued? Only a run saved with this SAVE_V; older ones are refused, never patched up */
export const canLoad = (run) =>
  !!run && typeof run === 'object' && run.v === SAVE_V && !!CFG.challenges[run.challenge || 0]; // a run on a challenge level that is gone cannot go on
/* the boss of a floor, and the boss rule in force right now: only in a boss round, and not when the character or a Posseman keeps it off */
export const bossOf = (run, floor) => run.bosses[floor - 1];
/* in the final boss's round: which of the run's boss rules the coming spin is under. { n: the spin's number, of: spins in a round, id: the rule }. Null in any other round */
export function bossTurn(run) {
  const boss = isBossRound(run.round) ? bossOf(run, floorOf(run.round)) : null;
  if (!boss || !BOSSES[boss].final) return null;
  const pool = run.bosses.filter((id) => !BOSSES[id].final),
    spinsDone = Math.max(0, CFG.spins - run.spinsLeft);
  return pool.length
    ? { n: spinsDone + 1, of: CFG.spins, id: pool[spinsDone % pool.length] }
    : null;
}
/* under the boss rule in force, is this a spot that had a chip of this type on it last spin? (the page marks it) */
export const betLast = (run, type, where) => {
  const bossEntry = BOSSES[bossNow(run)];
  return !!(bossEntry && bossEntry.spot && run.prev.includes(type + ':' + where));
};
export function bossNow(run) {
  if (!isBossRound(run.round)) return null;
  const charEntry = hero(run),
    turn = bossTurn(run);
  return (charEntry.shield && charEntry.shield(run)) || actors(run).some((actor) => actor.P.noBoss)
    ? null
    : turn
      ? turn.id
      : bossOf(run, floorOf(run.round));
}
export const firstSpin = (run) => run.spinsLeft === CFG.spins;
export const lastSpin = (run) => run.spinsLeft === 1;
