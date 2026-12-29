// The chamber: the MODS table, one entry per chamber modifier, and how a slot is read: its Mult (slotMult), its balls and rolls, the slot that fires next, and moving a modifier.
// A new modifier is one entry here plus its name, price, rarity and color in CFG.mods.

import { CFG } from './config.js';
import { sum } from './basics.js';
import { actors } from './posse.js';

/* Every chamber modifier, in one place. Core code never names one. count is how many copies the slot carries.
   mult(count): Mult added. times(count): Mult is multiplied by this on a hit (several add up: x2 and x2 make x3). chips(count), cash(count): added on a hit.
   rolls(count): extra rolls for a ball that missed. balls(count): extra balls. pull(count): added to the weight of every pocket you have a chip on when the ball picks where to land.
   text(count): the whole rule, for a card. now(count): what it does on the spin its slot fires, in a few words, for the line by the chamber (a modifier that only adds Mult needs none: the slot's Mult says it). */
const pullWord = (count) =>
  ({ 2: 'twice', 3: 'three times' })[1 + CFG.mods.magnet.pull * count] ||
  1 + CFG.mods.magnet.pull * count + ' times'; // how much likelier `count` Magnets make a covered pocket
export const MODS = {
  mult: {
    mult: (count) => CFG.mods.mult.add * count,
    text: (count) => '+' + CFG.mods.mult.add * count + " Mult on this slot's spins.",
  },
  chips: {
    chips: (count) => CFG.mods.chips.add * count,
    text: (count) =>
      '+' + CFG.mods.chips.add * count + " Score on this slot's spins if any of your chips hit.",
    now: (count) => '+' + CFG.mods.chips.add * count + ' Score if any chip hits',
  },
  cash: {
    cash: (count) => CFG.mods.cash.add * count,
    text: (count) =>
      '+$' + CFG.mods.cash.add * count + " on this slot's spins if any of your chips hit.",
    now: (count) => '+$' + CFG.mods.cash.add * count + ' if any chip hits',
  },
  bounce: {
    rolls: (count) => CFG.mods.bounce.rolls * count,
    text: (count) => {
      const rolls = CFG.mods.bounce.rolls * count;
      return (
        'If none of your chips hit, the ball rolls ' +
        (rolls === 1 ? 'again.' : 'again, up to ' + rolls + ' times.')
      );
    },
    now: (count) => {
      const rolls = CFG.mods.bounce.rolls * count;
      return (
        'the ball rolls again if no chip hits' + (rolls === 1 ? '' : ', up to ' + rolls + ' times')
      );
    },
  },
  magnet: {
    pull: (count) => CFG.mods.magnet.pull * count,
    text: (count) =>
      "On this slot's spins, the ball is " +
      pullWord(count) +
      ' as likely to land on a pocket your chips cover.' +
      (count < CFG.chamber.maxMods
        ? ' With ' + (count + 1) + ' Magnets on one slot, ' + pullWord(count + 1) + ' as likely.'
        : ''),
    now: (count) => 'the ball is ' + pullWord(count) + ' as likely to land on your chips',
  },
};
export const modText = (id, count = 1) => MODS[id].text(count);
/* how many of each modifier the slot carries, e.g. { mult: 3 }: copies add up */
export const slotCount = (run, slot) =>
  run.chamber[slot].mods.reduce(
    (counts, mod) => ((counts[mod.id] = (counts[mod.id] || 0) + 1), counts),
    {},
  );
/* one number a slot's modifiers add up to through a hook, e.g. slotSum(run, slot, 'rolls') */
export function slotSum(run, slot, hook) {
  const modCounts = slotCount(run, slot);
  return sum(Object.keys(modCounts), (modId) =>
    MODS[modId][hook] ? MODS[modId][hook](modCounts[modId]) : 0,
  );
}
/* the Mult a chamber slot fires with, before anything the spin adds. Everything that needs a slot's Mult reads it here.
   flat: under a boss that makes slots fire at baseMult */
export const slotMult = (run, slot, flat = false) =>
  CFG.chamber.baseMult + (flat ? 0 : slotSum(run, slot, 'mult'));
export const slotRoom = (run, slot) => CFG.chamber.maxMods - run.chamber[slot].mods.length;
/* what a slot does when it fires, for the line by the chamber: { slot: its number, mult: the Mult it fires with, flat: a boss rule is holding that Mult down, bare: it carries no modifier,
   mods: [{ id, n, text }] one per kind of modifier on it. text is what that kind does on this spin, or null for one whose whole effect is already in mult } */
export const slotNow = (run, slot, flat = false) => {
  const modCounts = slotCount(run, slot);
  return {
    slot: slot + 1,
    mult: slotMult(run, slot, flat),
    flat: flat && slotSum(run, slot, 'mult') > 0,
    bare: !run.chamber[slot].mods.length,
    mods: Object.keys(modCounts).map((modId) => ({
      id: modId,
      n: modCounts[modId],
      text: MODS[modId].now
        ? MODS[modId].now(modCounts[modId])
        : MODS[modId].mult
          ? null
          : CFG.mods[modId].name,
    })),
  };
};
/* how many balls a spin from this slot fires: one, plus what the slot's modifiers and your Possemen add */
export const ballsOf = (run, slot) =>
  1 +
  slotSum(run, slot, 'balls') +
  sum(actors(run), (actor) => (actor.P.balls ? actor.P.balls(actor) : 0));
export const rollsOf = (run, slot) => 1 + slotSum(run, slot, 'rolls');
/* move modifier `modIndex` of slot `from` to slot `to`, in the shop, for CFG.shop.move */
export function moveMod(run, from, modIndex, to) {
  if (
    run.phase !== 'shop' ||
    !run.chamber[from] ||
    !run.chamber[to] ||
    from === to ||
    !run.chamber[from].mods[modIndex] ||
    slotRoom(run, to) <= 0 ||
    run.cash < CFG.shop.move
  )
    return false;
  run.cash -= CFG.shop.move;
  run.chamber[to].mods.push(run.chamber[from].mods.splice(modIndex, 1)[0]);
  return true;
}
