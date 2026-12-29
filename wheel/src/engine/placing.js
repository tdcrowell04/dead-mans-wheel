// Placing: dealing the hand, putting a chip on a spot and taking it back, the bets on the table (table), and what one chip bets, wins and loses (stakes).

import { CFG } from './config.js';
import { shuffle } from './basics.js';
import { bossNow } from './run.js';
import { spots } from './bets.js';
import { foresee } from './landing.js';
import { abilityOf } from './abilities.js';
import { BOSSES } from './bosses.js';
import { handSize } from './characters.js';
import { actors } from './posse.js';

const chipOf = (run, id) =>
  run.hand.find((chip) => chip.id === id) ||
  run.held.map((heldBet) => heldBet.chip).find((chip) => chip.id === id) ||
  run.pouch.find((chip) => chip.id === id);
export function deal(run) {
  run.hand = run.back;
  run.back = [];
  run.placed = [];
  while (run.hand.length < handSize(run)) {
    if (!run.draw.length) {
      if (!run.discard.length) break;
      run.draw = shuffle(run.discard);
      run.discard = [];
    }
    run.hand.push(run.draw.pop());
  }
  run.fate = [];
  foresee(run);
}
/* how many more chips may go down this spin: locked chips take a spot */
export const room = (run) =>
  CFG.place - run.placed.length - run.held.filter((heldBet) => heldBet.locked).length;
/* put a chip from your hand on a spot. Chips stack: any number of your chips can share a bet */
export function place(run, id, where) {
  const chip = run.hand.find((candidate) => candidate.id === id);
  if (
    run.phase !== 'place' ||
    !chip ||
    room(run) <= 0 ||
    run.placed.some((placement) => placement.id === id) ||
    !spots(chip.type).includes(where)
  )
    return false;
  run.placed.push({ id, where });
  return true;
}
export function unplace(run, id) {
  const i = run.placed.findIndex((placement) => placement.id === id);
  if (run.phase !== 'place' || i < 0) return false;
  run.placed.splice(i, 1);
  return true;
}
/* every bet in play for a placement: the chips placed, plus chips kept on the table from the last spin that are not locked.
   A chip kept on the table is a chip down like any other: it counts for combos and for every Posseman */
export function table(run, placed = run.placed) {
  return run.held
    .filter((heldBet) => !heldBet.locked)
    .map((heldBet) => ({ chip: heldBet.chip, where: heldBet.where, held: true }))
    .concat(
      placed.map((placement) => ({ chip: chipOf(run, placement.id), where: placement.where })),
    );
}
/* what a chip bets, what it wins when it hits and what it loses when it misses, under the boss rule in force and with your Possemen. The one place these are worked out */
export function stakes(run, chip, crew = actors(run), boss = bossNow(run), where = null) {
  // where: the spot the chip is on or would go on, for a boss rule that reads the spot
  const abilityEntry = abilityOf(chip),
    bossEntry = BOSSES[boss],
    typeEntry = CFG.types[chip.type];
  let bet = CFG.bet * (abilityEntry && abilityEntry.bet ? abilityEntry.bet() : 1),
    odds = typeEntry.odds,
    win = 1,
    lose = 1;
  for (const actor of crew) {
    if (actor.P.bet) bet *= actor.P.bet(chip, actor);
    if (actor.P.win) win *= actor.P.win(chip, actor);
    if (actor.P.lose) lose *= actor.P.lose(chip, actor);
    if (actor.P.odds) {
      const actorOdds = actor.P.odds(chip.type, actor);
      if (actorOdds != null) odds = Math.max(odds, actorOdds);
    }
  }
  return {
    bet,
    win: Math.round(
      bet * odds * win * (bossEntry && bossEntry.pays ? bossEntry.pays(chip.type, where, run) : 1),
    ),
    lose: Math.round(bet * lose * (bossEntry && bossEntry.loses ? bossEntry.loses(chip.type) : 1)),
  };
}
