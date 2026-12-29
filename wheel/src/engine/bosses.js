// Bosses: the BOSSES table, one rule per boss. A new boss is one entry here plus its name and numbers in CFG.bosses.
// Which boss a round has, and which rule is in force on a spin, is in run.js (bossOf, bossNow).

import { CFG } from './config.js';
import { byOf } from './bets.js';
import { MODS } from './chamber.js';
import { andJoin } from './words.js';

/* Every boss rule, in one place. Core code never names one.
   pays(type): a win on this bet type is multiplied by this. loses(type): a miss on it loses this many bets.
   cap(bets): the most Mult the spin can have with chips on this many bets, or null. flat: slots fire at baseMult. lock: a zero nobody bet on locks the table. */
const typeNames = (types) =>
  types
    .map((type) =>
      byOf(type) && !byOf(type).named
        ? byOf(type).spots.map((where) => byOf(type).names[where])
        : [CFG.types[type].name],
    )
    .flat();
export const SHARES = { 0.5: 'half', 0.25: 'a quarter' };
export const TIMES = { 2: 'double', 3: 'triple' };
export const PARTS = { 2: 'half', 3: 'third', 4: 'quarter' };
const payShare = (id) => ({
  pays: (type) => (CFG.bosses[id].types.includes(type) ? CFG.bosses[id].pays : 1),
  text: () =>
    andJoin(typeNames(CFG.bosses[id].types)) +
    ' chips win ' +
    (SHARES[CFG.bosses[id].pays] || 'x' + CFG.bosses[id].pays) +
    ' when they hit.',
});
export const BOSSES = {
  outside: payShare('outside'),
  dozens: payShare('dozens'),
  hungry: {
    loses: (type) => (CFG.bosses.hungry.types.includes(type) ? CFG.bosses.hungry.loses : 1),
    text: () =>
      andJoin(typeNames(CFG.bosses.hungry.types)) +
      ' chips lose ' +
      (TIMES[CFG.bosses.hungry.loses] || CFG.bosses.hungry.loses + ' times their bet') +
      ' when they miss.',
  },
  crowd: {
    cap: (bets) => (bets >= CFG.bosses.crowd.bets ? CFG.bosses.crowd.cap : null),
    text: () =>
      'If your chips are on ' +
      CFG.bosses.crowd.bets +
      " or more different bets, your Mult can't go over " +
      CFG.bosses.crowd.cap +
      '.',
  },
  flat: {
    flat: true,
    text: () =>
      'Chamber ' +
      andJoin(
        Object.keys(MODS)
          .filter((modId) => CFG.mods[modId] && (MODS[modId].mult || MODS[modId].times))
          .map((modId) => CFG.mods[modId].name),
      ) +
      ' modifiers do nothing.',
  },
  repeat: {
    spot: true, // its rule reads the spot a chip is on
    pays: (type, where, run) =>
      where != null && run && run.prev.includes(type + ':' + where) ? CFG.bosses.repeat.pays : 1,
    text: () =>
      'Chips on a spot you bet on last spin win ' +
      (SHARES[CFG.bosses.repeat.pays] || 'x' + CFG.bosses.repeat.pays) +
      ' when they hit.',
  },
  final: {
    final: true,
    text: () => 'Every boss rule from this run comes back, one a spin, in the same order.',
  },
  lock: {
    lock: true,
    text: () =>
      'If the ball lands on a zero you have no chip on, your chips stay locked on the table next spin. Each one counts as 1 of your ' +
      CFG.place +
      ' chips and scores nothing.',
  },
};
export const bossText = (boss) => BOSSES[boss].text();
