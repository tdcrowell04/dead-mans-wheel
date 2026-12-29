// Characters: the CHARS table, one ability per character, and the few functions that read it (the character's Mult, the hand size, the once-a-round action).
// A new character is one entry here plus its name and numbers in CFG.chars.

import { CFG } from './config.js';
import { firstSpin } from './run.js';
import { foresee } from './landing.js';

/* Every character, in one place. Core code never names one.
   mult(run): Mult added to the spin. shield(run): the boss rule does not apply to this spin. hand(): extra chips drawn.
   act(run, picks): a once-a-round action, with the pick it asks for in `asks`. */
export const CHARS = {
  sheriff: {
    mult: (run) => (firstSpin(run) ? CFG.chars.sheriff.mult : 0),
    shield: (run) => firstSpin(run),
    brief: () => 'The first spin of every round gets +' + CFG.chars.sheriff.mult + ' Mult', // the scoring half on its own, for where the boss rule is not the point (the tutorial's first round)
    text: () => CHARS.sheriff.brief() + ", and the boss rule doesn't apply to it.",
  },
  desperado: {
    // +Mult for each chip the pouch is under what you start with, and no more once it is at the pouch minimum
    mult: (run) =>
      CFG.chars.desperado.mult *
      Math.max(0, CFG.pouch.length - Math.max(run.pouch.length, CFG.shop.minPouch)),
    text: () =>
      '+' +
      CFG.chars.desperado.mult +
      ' Mult for each chip your pouch is short of ' +
      CFG.pouch.length +
      '. At ' +
      CFG.shop.minPouch +
      " chips, the fewest you can have, that's +" +
      CFG.chars.desperado.mult * (CFG.pouch.length - CFG.shop.minPouch) +
      ' Mult.',
  },
  sharpshooter: {
    asks: 'slot',
    act: (run, picks) => {
      if (!(picks.s >= 0 && picks.s < run.chamber.length) || picks.s === run.slot) return false;
      run.slot = picks.s;
      return true;
    },
    text: () => 'Once a round, pick which slot fires next.',
  },
  quickhand: {
    hand: () => CFG.chars.quickhand.extra,
    text: () =>
      'Draw ' +
      CFG.chars.quickhand.extra +
      ' extra chip' +
      (CFG.chars.quickhand.extra > 1 ? 's' : '') +
      ' each spin.',
  },
};
export const charText = (char) => CHARS[char].text();
const NOCHAR = {}; // a run with no character (run.char null): no hooks
export const hero = (run) => CHARS[run.char] || NOCHAR;
export const charMult = (run) => (hero(run).mult ? hero(run).mult(run) : 0);
export const handSize = (run) => CFG.hand + (hero(run).hand ? hero(run).hand(run) : 0);
/* can the character's action be used now, and what it asks for */
export const canAct = (run) =>
  run.phase === 'place' && !run.acted && hero(run).act ? hero(run).asks : null;
export function act(run, picks) {
  if (!canAct(run) || !hero(run).act(run, picks || {})) return false;
  run.acted = true;
  foresee(run); // the slot changed, and the spin may fire a different number of balls
  return true;
}
