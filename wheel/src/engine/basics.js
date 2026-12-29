// What every other file leans on: the wheel's pockets in their order and the zeros, the save version of a run and of a profile,
// the source of chance (random, which the tests and the bots swap for a seeded one with setRandom), and the small helpers that make a chip or a pocket or add up a list.

import { CFG } from './config.js';

// American (double zero) wheel order: 1 to 36 plus the house's 0 and 00. The wheel never grows: a bought pocket replaces a number.
export const ORDER = [
  '0',
  28,
  9,
  26,
  30,
  11,
  7,
  20,
  32,
  17,
  5,
  22,
  34,
  15,
  3,
  24,
  36,
  13,
  1,
  '00',
  27,
  10,
  25,
  29,
  12,
  8,
  19,
  31,
  18,
  6,
  21,
  33,
  16,
  4,
  23,
  35,
  14,
  2,
];
export const ZEROS = ['0', '00'];
/* is this one of the house's pockets? Zeros are named by text ('0', '00'); every other pocket by its number */
export const isZero = (num) => ZEROS.includes(num);
export const NUMS = ORDER.filter((num) => !isZero(num)).sort((a, b) => a - b); // the numbers, 1 to 36: what bets are laid out on
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const SAVE_V = 11; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
export const PROFILE_V = 1; // the progress kept between runs
export let random = Math.random;
export const setRandom = (randomFn) => (random = randomFn);
/* a seeded random stream (mulberry32): same seed, same numbers. The bots and the golden run use it; play uses Math.random */
export const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
};
export const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
export const pick = (list) => list[Math.floor(random() * list.length)];
export const sum = (list, valueOf) => list.reduce((total, item) => total + valueOf(item), 0);
export const fix = (value) => Math.round(value * 100) / 100; // a Mult that was multiplied by x1.5 or x1.2 stays a clean number
/* one index picked by weight: weightList[i] is how much pocket i counts. With equal weights every index is as likely as any other */
export const pickBy = (weightList) => {
  let point = random() * sum(weightList, (weight) => weight);
  for (let i = 0; i < weightList.length; i++) if ((point -= weightList[i]) < 0) return i;
  return weightList.length - 1;
};
/* a chip: its bet type and the one ability it carries (or none) */
export const chip = (type, id, ability = null) => ({ id, type, ability });
/* a pocket: its number, color, and the bonuses it carries (Mult, Score, cash), all of which add up */
export const pocket = (num) => ({ num, red: REDS.has(num), mult: 0, chips: 0, cash: 0 });
export const KINDS = () => Object.keys(CFG.kinds);
export const RARITIES = () => Object.keys(CFG.rarity);
export const rank = (rarity) => RARITIES().indexOf(rarity);
