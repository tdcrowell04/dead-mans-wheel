// Bets: the spots of each bet type, the numbers a chip on a spot covers, and what a spot and a bet are called.
// A bet type's numbers are in CFG.types; BY holds the bets that are not a run of numbers (red, odd, a column...).

import { CFG } from './config.js';
import { ZEROS, isZero, NUMS, REDS } from './basics.js';

/* Bets that are not a run of numbers. A bet type with by: '<id>' takes its spots, its cover and its names from here.
   named: its spot names already say the bet ("Column 1"), so a list of bet types says the type's name, not each spot */
export const BY = {
  evens: {
    spots: ['red', 'black', 'odd', 'even'],
    names: { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even' },
    covers: (where, num) =>
      where === 'red' || where === 'black'
        ? REDS.has(num) === (where === 'red')
        : (num % 2 === 1) === (where === 'odd'),
  },
  column: {
    named: true,
    spots: [1, 2, 3],
    names: { 1: 'Column 1', 2: 'Column 2', 3: 'Column 3' },
    covers: (where, num) => num % 3 === where % 3,
  },
};
export const byOf = (type) => BY[CFG.types[type].by];
/* Where a chip can go, and what it covers, all from CFG.types: a bet type is one entry there.
   where: a spot of its `by` split, else the block's number counted from 1 (Dozen 1..3, Line 1..6, Street 1..12, Straight the number itself) */
export function covers(type, where, num) {
  if (isZero(num) || isZero(where)) return num === where && !!CFG.types[type].zeros; // only a bet that can go on a zero covers one
  if (byOf(type)) return byOf(type).covers(where, num);
  return Math.ceil(num / CFG.types[type].covers) === where;
}
export const spots = (type) =>
  byOf(type)
    ? byOf(type).spots.slice()
    : Array.from(
        { length: Math.floor(NUMS.length / CFG.types[type].covers) },
        (_, i) => i + 1,
      ).concat(CFG.types[type].zeros ? ZEROS : []);
export function spotName(type, where) {
  if (byOf(type)) return byOf(type).names[where];
  const size = CFG.types[type].covers;
  return size === 1 || isZero(where)
    ? String(where)
    : (where - 1) * size + 1 + (size === 2 ? ' and ' : ' to ') + where * size;
}
/* a bet read out: "Red", "Dozen 1 to 12", "Straight 17" */
export const betName = (type, where) =>
  (byOf(type) ? '' : CFG.types[type].name + ' ') + spotName(type, where);
/* the wheel pockets a bet covers */
export const covered = (run, type, where) =>
  run.wheel.filter((pocket) => covers(type, where, pocket.num));
export const bonus = (pocket, kind) => pocket[kind] || 0;
