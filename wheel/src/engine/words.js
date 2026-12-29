// Words: every sentence the page shows that states a rule, as say.<name>(...), built from CFG so that a number change changes the words. test.js checks them.
// The text of one item (an offer, a modifier, a Posseman...) is in that item's table, not here.

import { CFG } from './config.js';
import { ZEROS, fix } from './basics.js';
import { roundsInRun } from './run.js';
import { spotName, betName } from './bets.js';
import { abilityText } from './abilities.js';
import { BOSSES } from './bosses.js';
import { charText } from './characters.js';
import { posseText } from './posse.js';
import { modText } from './chamber.js';
import { comboDef } from './combos.js';
import { cutCost } from './shop.js';

/* Sentences the page shows that state a rule. Built from CFG here so a number change changes the words, and test.js can check them. */
const WORDS = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
];
const word = (number) => WORDS[number] || String(number);
/* a list read out loud: "a", "a and b", "a, b and c" */
export function andJoin(list) {
  return list.length < 2
    ? list.join('')
    : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
}
export function an(name) {
  return (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name;
}
export const say = {
  // what a bet pays, as it is written everywhere: "2:1"
  odds: (pays) => pays + ':1',
  // a bet type in one line, for chip offers: "Covers 12 numbers. Pays 2:1."
  typeLine: (type) => {
    const typeEntry = CFG.types[type];
    return (
      'Covers ' +
      typeEntry.covers +
      (typeEntry.covers > 1 ? ' numbers.' : ' number.') +
      ' Pays ' +
      say.odds(typeEntry.odds) +
      '.'
    );
  },
  // on a chip and on a spot: what the bet does
  winLose: (stake) => 'win ' + stake.win + ' / lose ' + stake.lose,
  // the start screen
  drawRule: () => 'Each spin you draw ' + CFG.hand + ' chips and place up to ' + CFG.place + '.',
  betRule: () =>
    say.drawRule() +
    ' Each chip bets ' +
    CFG.bet +
    ', like real roulette: if it hits, it wins at roulette odds, and if it misses, you lose the ' +
    CFG.bet +
    '. You can stack chips on one bet.',
  scoreRule: () =>
    "Add up your wins, take off your losses, and add any bonus Score. That's your Score. Multiply it by your Mult and that's what the spin scores. A spin never lowers your score.",
  chamberRule: () =>
    'The chamber has ' +
    CFG.chamber.slots +
    " slots. Each spin fires the next slot, and that slot's modifiers apply to the spin. A slot holds up to " +
    CFG.chamber.maxMods +
    ' modifiers. The chamber picks up where it left off next round.',
  posseRule: () =>
    'Hire up to ' +
    CFG.posseMax +
    ' Possemen in the shop. They stay with you all run and change how your spins score. A Posseman sells for half what it cost.',
  zeroRule: () => {
    const zeroTypes = Object.keys(CFG.types)
      .filter((type) => CFG.types[type].zeros)
      .map((type) => CFG.types[type].name);
    const mostCovered = zeroTypes.length
      ? Math.max(
          ...Object.keys(CFG.types)
            .filter((type) => CFG.types[type].zeros)
            .map((type) => CFG.types[type].covers),
        )
      : 0;
    return (
      'The wheel has a ' +
      ZEROS.join(' and a ') +
      '. Every bet loses on a zero' +
      (zeroTypes.length
        ? ', except ' +
          an(zeroTypes.join(' or ')) +
          ' chip (a bet on ' +
          (mostCovered === 1 ? 'one number' : mostCovered + ' numbers') +
          ') on that zero.'
        : '.')
    );
  },
  runRule: () =>
    CFG.house.floors +
    ' floors. Each floor is ' +
    CFG.house.rounds +
    ' rounds, then a boss round with its own rule. The final boss is the same every run. You get ' +
    CFG.spins +
    " spins to hit each round's target. Miss it and the run ends.",
  // a combo's rule, built from its shape. run: given when a Posseman may have changed the shape
  comboRule: (id, run) => {
    const comboEntry = comboDef(run, id);
    return (
      '+' +
      comboEntry.mult +
      ' Mult when ' +
      (comboEntry.same
        ? 'a bet with ' + comboEntry.same + ' chips on it hits'
        : andJoin(comboEntry.needs.map((type) => an(CFG.types[type].name) + ' chip')) +
          (comboEntry.needs.length > 2 ? ' all hit' : ' both hit')) +
      '.'
    );
  },
  // under the wheel before any chip is down
  tapChip: () => 'Tap a chip, then pick where it goes.',
  // the place screen, while chips are locked by the boss's zero
  lockedNow: (count) =>
    count === 1
      ? 'One chip is locked on the table. It counts as 1 of your ' +
        CFG.place +
        ' chips and scores nothing this spin.'
      : word(count) +
        ' chips are locked on the table. Each counts as 1 of your ' +
        CFG.place +
        ' chips and scores nothing this spin.',
  // the result screen, when the boss's zero locks your chips
  lockedBy: (count) =>
    'You had no chip on the zero, so ' +
    (count === 1 ? 'your chip is' : 'your ' + word(count).toLowerCase() + ' chips are') +
    ' locked on the table for the next spin.',
  // chips a Posseman kept on the table
  keptNow: (count) =>
    count === 1
      ? "One chip stayed on the table from the last spin. It bets again and doesn't count toward your " +
        CFG.place +
        ' chips.'
      : word(count) +
        " chips stayed on the table from the last spin. They bet again and don't count toward your " +
        CFG.place +
        ' chips.',
  balls: (count) => 'This spin has ' + count + ' balls. Each one scores on its own.',
  // the place screen, when the part of the wheel the ball lands in is already decided. count: how many balls
  fate: (count) =>
    count === 1
      ? 'The ball will land in the lit part of the wheel.'
      : 'Each ball will land in a lit part of the wheel.',
  // the result screen: a chip kept on the table, chips sent back to your hand, a Posseman that left
  kept: (count) =>
    count === 1
      ? 'A chip that missed stays on the table next spin.'
      : word(count) + ' chips that missed stay on the table next spin.',
  back: (count) =>
    count === 1
      ? 'The chip that hit comes back to your hand next spin.'
      : 'The ' + count + ' chips that hit come back to your hand next spin.',
  left: (ids) =>
    andJoin(ids.map((id) => CFG.posse[id].name)) +
    (ids.length > 1 ? ' have' : ' has') +
    ' left your posse.',
  // a result row for a Posseman's effect done a second time by one that copies it
  copied: (id) => 'Copying ' + CFG.posse[id].name,
  // a result row: the Score a Posseman lifted the spin to
  atLeast: (score) => 'at least ' + score + ' Score',
  // the result screen, when the losses are as big as the wins
  // hit false: nothing hit, but something added Score (a Posseman) and the losses ate it
  noNet: (hit) =>
    hit === false
      ? 'Your losses ate up the bonus, so this spin scores 0.'
      : 'Your losses cancel your wins, so this scores 0.',
  // under the outcome box
  tapRow: () => 'Tap a row to see its pockets on the wheel.',
  // a row of the outcome box: what has to happen for it
  outcome: (row) =>
    (row.cancel
      ? row.sets.length === 1
        ? andJoin(row.sets[0]) +
          (row.sets[0].length > 1 ? ' hit' : ' hits') +
          ', but a miss cancels it out'
        : 'Hits canceled out by misses'
      : row.other
        ? 'Smaller wins'
        : !row.hits.length
          ? row.zero
            ? 'The ball lands on a zero'
            : 'Nothing hits'
          : andJoin(row.hits) +
            (row.hits.length > 1 ? ' hit' : ' hits') +
            (row.kinds.length
              ? ' ' + an(andJoin(row.kinds.map((kind) => CFG.kinds[kind].name))) + ' pocket'
              : '') +
            (row.combos && row.combos.length
              ? ': ' + andJoin(row.combos.map((comboId) => CFG.combos[comboId].name))
              : '')
    ).replace(
      / (hit)(:|$)/,
      (match, hitWord, ending) =>
        (row.combos && row.combos.length
          ? row.hits.length > 2
            ? ' all hit'
            : ' both hit'
          : ' hit') + ending,
    ),
  // a row of the outcome box: what is added after Mult. a: [least, most]
  afterMult: (range) =>
    '+' + (range[0] === range[1] ? range[0] : range[0] + ' to +' + range[1]) + ' after Mult',
  // under the outcome box: a combo one more chip could make. hint: from comboHints
  comboHint: (hint, run) => {
    const comboEntry = comboDef(run, hint.id);
    return (
      (comboEntry.same
        ? '1 more chip on ' + betName(hint.type, hint.where)
        : an(CFG.types[hint.type].name).replace(/^a/, 'A') +
          ' chip' +
          (hint.where != null ? ' on ' + spotName(hint.type, hint.where) : '')) +
      ' makes ' +
      an(comboEntry.name) +
      (comboEntry.same ? ' if it hits' : ' if both hit') +
      ': +' +
      comboEntry.mult +
      ' Mult.'
    );
  },
  // the combo strip: what a combo needs, short. "Even Money & Dozen", "3 chips on one spot"
  comboShape: (id, run) => {
    const comboEntry = comboDef(run, id);
    return comboEntry.same
      ? comboEntry.same + ' chips on one spot'
      : comboEntry.needs.map((type) => CFG.types[type].name).join(' & ');
  },
  // on a spot button: the combo putting the chip there makes
  comboTag: (id) => CFG.combos[id].name + ' +' + CFG.combos[id].mult + ' Mult',
  // a boss round, on a spin the boss rule is kept off
  shielded: () => "The boss rule doesn't apply to this spin.",
  // the line by the chamber while you bet: which slot fires on this spin, the Mult it fires with, and when it carries no modifier
  slotHead: (slot) => 'This spin: slot ' + slot,
  slotMult: (mult) => 'x' + mult + ' Mult',
  slotMultFlat: (mult) => 'x' + mult + ' Mult (boss rule)',
  slotBare: () => 'no modifiers',
  // the tag on the slot at the top of the cylinder: at the table it fires on the spin you are about to make; in the shop it is the one that fires next
  slotTag: (now) => (now ? 'this spin' : 'next'),
  // on a boss rule folded to fit its strip: the tap that shows all of it
  ruleMore: () => 'more',
  // the character's once-a-round action, when it asks for a slot
  actSlot: () => 'Once a round: tap a slot to make it fire next.',
  // the shop: how far off the boss is. count: plain rounds still to play before it
  bossAhead: (count) =>
    'Boss rule · ' +
    (count === 0
      ? 'next round'
      : count === 1
        ? 'after 1 more round'
        : 'after ' + count + ' more rounds'),
  // the floor menu
  floorRule: () =>
    'You get ' +
    CFG.spins +
    ' spins a round to reach its target. Clearing a round pays $' +
    CFG.cash.perRound +
    ', plus $' +
    CFG.cash.perSpare +
    " for each spin you didn't need.",
  // the shop: what clearing the round paid, with what each Posseman added
  clearedPay: (cleared) => {
    const per = cleared.perSpare == null ? CFG.cash.perSpare : cleared.perSpare,
      parts = (
        cleared.spare
          ? [
              '$' +
                per * cleared.spare +
                ' for the ' +
                cleared.spare +
                (cleared.spare === 1 ? ' spin' : ' spins') +
                ' left',
            ]
          : []
      ).concat(
        (cleared.extra || []).map(
          (entry) => '$' + entry.cash + ' from ' + CFG.posse[entry.id].name,
        ),
      );
    return (
      'You get $' +
      cleared.pay +
      (parts.length ? ': $' + CFG.cash.perRound + ' for clearing, plus ' + andJoin(parts) : '') +
      '.'
    );
  },
  // the shop: what came off the boss target this round
  bossOff: (amount) => amount + " came off this floor's boss target.",
  // the posse
  posseTitle: (run) => 'Your posse · ' + run.posse.length + ' of ' + CFG.posseMax,
  // the start screen when a saved run is waiting
  savedRun: (run) =>
    'Saved run: ' +
    CFG.chars[run.char].name +
    ', round ' +
    run.round +
    ' of ' +
    roundsInRun() +
    ', with $' +
    run.cash +
    '.',
  resumeRun: () => 'Resume run',
  newRun: () => 'New run',
  newRunSure: () => 'Sure? This erases your saved run',
  // playtest only (CFG.playtest): a run copied as text, to paste in a message
  copyRun: () => 'Copy run',
  copyLast: () => 'Copy last run',
  resetAll: () => 'Reset unlocks', // a playtest tool, with the two below
  resetSure: () => 'Sure? This locks everything again',
  copyDone: () => 'Copied',
  copyFail: () => "Couldn't copy",
  posseEmpty: () => 'No Possemen yet. Hire some on the main shelf.',
  posseFull: () => 'Your posse is full. Sell a Posseman to hire another.',
  posseOrder: () => 'Tap a Posseman to see what it does.',
  // the shop's shelves: nothing picked yet, the words on a card's button, and why an offer can't be taken
  shelfEmpty: () => 'Tap anything on a shelf to see what it does.',
  buyWord: () => 'Buy',
  openWord: () => 'Open',
  needCash: (amount) => 'You need $' + amount + ' more.',
  chamberFull: (room, count) =>
    room > 0
      ? 'You pick ' +
        count +
        ' from this bundle, but your chamber only has room for ' +
        room +
        ' more.'
      : 'Every slot in your chamber is full.',
  // on a Posseman that copies: who it is copying
  copying: (id) => (id ? 'Copying ' + CFG.posse[id].name : 'Nobody to copy'),
  // what a Posseman added to a spin, short, for its card. effect: { score, mult, times, after, cash }
  gave: (effect) =>
    [
      effect.score ? '+' + effect.score + ' Score' : '',
      effect.mult ? '+' + effect.mult + ' Mult' : '',
      effect.times && effect.times !== 1 ? 'x' + fix(effect.times) + ' Mult' : '',
      effect.after ? '+' + effect.after + ' after Mult' : '',
      effect.cash ? '+$' + effect.cash : '',
    ]
      .filter(Boolean)
      .join(' · '),
  // the shop: removing a chip
  cutRule: (run) =>
    (cutCost(run) ? 'Removing a chip costs $' + cutCost(run) + '.' : 'Removing a chip is free.') +
    " Your pouch can't go below " +
    CFG.shop.minPouch +
    ' chips.',
  moveRule: () => 'Tap a modifier, then a slot with room, to move it for $' + CFG.shop.move + '.',
  // a boss's label; the final boss's round, on the rule's label: which spin this is; the tap that lists every rule of the final boss's round
  bossName: (boss) => (BOSSES[boss] && BOSSES[boss].final ? 'Final boss' : 'Boss'),
  ruleAll: (count) => 'all ' + count,
  onLevel: (level) =>
    ' on ' + CFG.challenges[level].name + (level < CFG.challenges.length - 1 ? ' or higher' : ''), // the end of a goal that counts only harder runs
  betLast: () => 'bet last spin', // on a spot, under the boss rule that halves a spot bet twice running
  finalTurn: (turn) => 'Final boss · spin ' + turn.n + ' of ' + turn.of,
  floorTitle: (floor) => 'Floor ' + floor + ' of ' + CFG.house.floors,
  // what an unlock opens and how: { name, what, how }
  unlock: (unlock) => {
    const unlockEntry = CFG.unlocks[unlock];
    const name =
      unlockEntry.kind === 'type'
        ? CFG.types[unlockEntry.id].name + ' chip'
        : unlockEntry.kind === 'mod'
          ? CFG.mods[unlockEntry.id].name + ' modifier'
          : unlockEntry.kind === 'ability'
            ? CFG.abilities[unlockEntry.id].name + ' chip ability'
            : unlockEntry.kind === 'posse'
              ? CFG.posse[unlockEntry.id].name
              : unlockEntry.kind === 'char'
                ? CFG.chars[unlockEntry.id].name
                : CFG.challenges[unlockEntry.id].name + ' challenge';
    const what =
      unlockEntry.kind === 'type'
        ? say.typeLine(unlockEntry.id)
        : unlockEntry.kind === 'mod'
          ? modText(unlockEntry.id)
          : unlockEntry.kind === 'ability'
            ? abilityText(unlockEntry.id)
            : unlockEntry.kind === 'posse'
              ? posseText(unlockEntry.id)
              : unlockEntry.kind === 'char'
                ? charText(unlockEntry.id)
                : 'Every target is ' + CFG.challenges[unlockEntry.id].targets + ' times as high.';
    return {
      name,
      what,
      how:
        CFG.stats[unlockEntry.stat](unlockEntry.at) +
        (unlockEntry.on ? say.onLevel(unlockEntry.on) : ''),
    };
  },
};
