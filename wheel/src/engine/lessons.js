// What the tutorial says: Silas's lines (SILAS), the plain line under each (LINES), the tutorial's own buttons and labels (teach) and its two cards (cards).
// The beats that use them, and the code that guides the run, are in tutorial.js.

import { CFG } from './config.js';
import { has } from './profile.js';
import { target } from './run.js';
import { ABILITIES, abilityText } from './abilities.js';
import { CHARS, handSize } from './characters.js';
import { comboDef } from './combos.js';
import { say } from './words.js';

/* The tutorial is the guided first floor of a real run. That run is a normal run in every rule, and none of this is in the other files of the rules: they hold no tutorial text and never call it.
   The tutorial (this file and tutorial.js) only:
   - holds the words: SILAS (his lines), LINES (the plain line under each, built from CFG and the text functions), teach (the tutorial's own buttons and labels), cards (its two cards);
   - says which tap a beat waits for (walk.can): until that tap is done, nothing else on the screen does anything;
   - sets what a guided moment needs: where the ball lands on a guided spin (walk.land), the hand of a guided spin, and what is on a guided shelf or in a guided bundle,
     priced so the cash on hand covers it (walk.after);
   - and starts the run with one chip more than the usual pouch (walk.start), which the player removes at the pouch beat.
   The page does every tap through the same actions as in any run. Where the guiding has got to is kept in the run (run.tutorial), so it is saved and resumed with it.
   After the guided floor nothing more is taught by a panel: everything else explains itself on its own card or on the screen where it applies. Silas's lines are text, never sound. */
/* Silas's lines, by lesson id. TEMPORARY: every one of these is Triston's to rewrite. A line never carries a rule; the plain line under it does.
   His own lines (2026-12-21): bar, chip, miss, combo, pay, hire, posse, and hit, which was "Ten in the bar. That's what you're here for." while the first spin scored ten.
   His last line was "That's the table. The rest I'll tell you when it matters. I'm always watchin'."; with no hints after the tutorial, `end` is a stand-in for it.
   Stand-ins written for this tutorial: mult, bundle, cut, end. The rest were written as hints and are kept where a beat teaches the same thing
   (chamber and types reworded 2026-12-29 so they call a slot a slot and a chip type a chip type) */
export const SILAS = {
  bar: "Evenin', stranger. Sit. I'll show you how this table works.",
  chip: 'Chips are your bets. Pick one. Tell me where it goes.',
  hit: "In the bar. That's what you're here for.",
  mult: "That badge of yours. Good for somethin' after all.",
  miss: "Wheel don't owe you nothin'.",
  hand: 'Not every chip makes the table.',
  cancel: 'One chip gives. Another takes.',
  box: "The table don't hide much. Read it.",
  combo: "Two at once. Now you're thinkin' like a cheat.",
  pay: "Spins to spare. The House pays for those. Don't get used to it.",
  hire: "That cash ain't for the table. It's for help. Go on, hire some.",
  modshelf: 'Parts for the chamber. Choose where they sit.',
  chamber: 'Every slot gets its turn.',
  posse: "See him light up? Help ain't free, but it works.",
  zero: 'Green. The House keeps those.',
  stack: "Three alike in your hand. I'd notice that.",
  bundle: 'Sealed till you pay. Then you choose.',
  types: 'A new chip type. Mind what it covers.',
  abilities: "That chip ain't like the others.",
  cut: 'Slipped you an extra chip, stranger. Go on, toss it.',
  boss: "Every floor's got a boss. He don't play fair.",
  end: "That's the table. The rest is on you. I'm always watchin'.",
};
/* The words of the tutorial's own buttons, its offer screen and its two cards */
export const teach = {
  offer: () =>
    'New here? Play the first ' + CFG.targets[0].length + ' rounds of a real run with a guide.',
  offerNote: () => 'You can find it later under How to play on the start screen.',
  learn: () => 'Learn to play',
  skip: () => 'Skip',
  how: () => 'How to play',
  howSure: () => 'Sure? This starts a new run and erases your saved one',
  gotIt: () => 'Got it',
  walkNext: () => 'Next',
  leave: () => 'Skip the rest',
  leaveSure: () => 'Sure?',
  stepOf: (step, of) => 'Step ' + step + ' of ' + of,
  typesTitle: () => 'Chip types',
  abilitiesTitle: () => 'Chip abilities',
  combos: () => 'Combos',
  locked: () => 'Locked. Play to unlock.',
};
const named = (name, text) => name + ': ' + text;
/* The plain line under Silas's, by lesson id, from the numbers, for this run */
export const LINES = {
  bar: (run) =>
    "This round's target is " +
    target(run) +
    ' Score. Fill the bar within ' +
    CFG.spins +
    ' spins to clear the round.',
  chip: () => 'Each chip bets ' + CFG.bet + ' Score, never cash.',
  stakes: () => 'Your chip now shows what it wins if it hits and what it loses if it misses.',
  hit: () => "A hit adds its win to this spin's Score. Your cash didn't change.",
  // the character's scoring line in short where it has one (CHARS brief), else all of its text
  mult: (run) => {
    const charEntry = CHARS[run.char],
      text = charEntry && (charEntry.brief ? charEntry.brief() + '.' : charEntry.text());
    return (
      "This spin's Score is multiplied by Mult, then added to your bar." +
      (text ? ' ' + named(CFG.chars[run.char].name, text[0].toLowerCase() + text.slice(1)) : '')
    );
  },
  miss: (run) =>
    'Your chip missed, so this spin scored ' +
    (run.last ? run.last.total : 0) +
    '. A spin never takes Score out of your bar.',
  hand: () => say.drawRule(),
  cancel: () => 'Each miss loses ' + CFG.bet + ', and that comes off what your hits won.',
  box: () =>
    "This box lists what could happen this spin: each result, its % chance, and the Score and Mult you'd get.",
  combo: (run) => {
    const combo = run.last && run.last.balls[0].combos[0];
    return (
      "That's a combo: chips that hit together add Mult." +
      (combo ? ' ' + named(CFG.combos[combo.id].name, say.comboRule(combo.id, run)) : '')
    );
  },
  pay: () =>
    'Clearing a round pays $' +
    CFG.cash.perRound +
    ', plus $' +
    CFG.cash.perSpare +
    ' for each spin you have left. Cash is only for the shop.',
  hire: () =>
    'You hire Possemen from the main shelf. Each one stays all run and changes how your spins score. You can have up to ' +
    CFG.posseMax +
    '.',
  modshelf: () =>
    'The chamber has ' +
    CFG.chamber.slots +
    ' slots. One fires each spin, in order. A modifier goes on a slot you pick and works when that slot fires.',
  chamber: () =>
    'The slot marked "' +
    say.slotTag(true) +
    '" fires now, and its modifiers work. Then the chamber turns and the next slot is up.',
  posse: () => 'When a Posseman adds to a spin, it lights up and shows how much.',
  zero: () => say.zeroRule(),
  stack: (run) => {
    const comboEntry = comboDef(run, 'stack');
    return (
      "You've got " +
      comboEntry.same +
      ' of the same chip. Put all ' +
      comboEntry.same +
      " on one spot. If it hits, that's a " +
      named(CFG.combos.stack.name, '+' + comboEntry.mult + ' Mult.')
    );
  },
  bundle: () =>
    'You pay to open a bundle, then you have to pick ' +
    CFG.offers.bundle.common.pick +
    ' from it. New chips and wheel pockets only come from bundles.',
  types: () =>
    'There are ' +
    Object.keys(CFG.types).length +
    ' chip types. The fewer numbers a type covers, the less often it hits and the more it pays.',
  abilities: () =>
    'A chip can have an ability. The one you pick is a new chip added to your pouch. Your other chips stay as they are.',
  cut: (run) =>
    'Your pouch holds all your chips, and you draw ' +
    handSize(run) +
    ' each spin. ' +
    say.cutRule(run),
  boss: () =>
    'A floor is ' +
    CFG.targets[0].length +
    " rounds, and the last is a boss round. The boss has a rule, shown here. Each floor's boss has a different one.",
  end: () => '',
};
/* The tutorial's two cards, as data for the page: every bet type (what it covers and pays, and the combos it is part of, with every combo's shape under them) and every chip ability.
   locked: this run's profile has not unlocked it yet. Built from the tables, so a new bet type or ability is on its card with no more work */
export const cards = {
  types: (run) => ({
    title: teach.typesTitle(),
    lockedTag: teach.locked(),
    combosWord: teach.combos(),
    rows: Object.keys(CFG.types).map((type) => ({
      id: type,
      name: CFG.types[type].name,
      line: say.typeLine(type),
      combos: Object.keys(CFG.combos).filter((comboId) =>
        (CFG.combos[comboId].needs || []).includes(type),
      ),
      locked: !has(run, 'type', type),
    })),
    combos: Object.keys(CFG.combos).map((comboId) => ({
      id: comboId,
      tag: say.comboTag(comboId),
      shape: say.comboShape(comboId, run),
    })),
  }),
  abilities: (run) => ({
    title: teach.abilitiesTitle(),
    lockedTag: teach.locked(),
    rows: Object.keys(ABILITIES)
      .filter((ability) => CFG.abilities[ability])
      .map((ability) => ({
        id: ability,
        name: CFG.abilities[ability].name,
        line: abilityText(ability),
        locked: !has(run, 'ability', ability),
      })),
  }),
};
