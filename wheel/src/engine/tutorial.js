// The tutorial: the guided first floor of a real run. WALK is its list of beats, and walk says which tap a beat waits for, where a guided ball lands and what a guided shelf holds.
// Its words are in lessons.js. Where the guiding has got to is kept in the run (run.tutorial).

import { CFG } from './config.js';
import { isZero, chip } from './basics.js';
import { has } from './profile.js';
import { target, newRun } from './run.js';
import { covers, spots, spotName } from './bets.js';
import { ABILITIES } from './abilities.js';
import { handSize } from './characters.js';
import { deal, table } from './placing.js';
import { enter } from './spin.js';
import { offerText, buyLine, opened, cutCost } from './shop.js';
import { an } from './words.js';
import { SILAS, teach, LINES } from './lessons.js';

/* The guided floor, a list of beats. A beat is one thing on the screen with the one thing the player may tap. One new idea a beat (TUTORIAL.md).
   step: its step of the 20. lesson: the lesson shown with it (Silas's line and the plain line). lit: what is lit up besides the target (names the page knows). show: what is left bright, not lit.
   What the beat waits for, one of:
   ok: the panel's Next button. real: the panel's last button, which ends the guiding. next: the result screen's button. round: the shop's Start round button.
   bets: the chips to put down, as [bet type, where] ('any': one chip, anywhere), then Spin. land: where the ball is made to stop: 'hit' on a number every chip down covers, 'miss' on one none covers,
     a list of those to say it chip by chip, or 'zero'; the first such pocket at or after place `from` on the wheel. down: the lesson whose plain line shows once the chips are down.
     picking: false: no plain line while a spot is being picked (the spots say their own chance).
   buy: an offer on a guided shelf, named by what it holds: its tile, then its card's button, then (for one that asks for a slot) the slot that fires next.
   open: a guided bundle, as [shelf, which one]: its tile, then its card's button. take: any one item of the open bundle.
   cut: remove the extra chips the run started with, one plain chip of each owed type. own: what of yours the player opens first (its button in the shop), where the removing is done.
   card: one of the tutorial's cards (cards in lessons.js) is shown in the shelves' place.
   shop, on the beat whose tap opens a shop: what its guided shelves hold, by shelf: { posse }, { mod } or { bundle: the kind of chips in it } */
export const WALK_RUN = { char: 'sheriff', extra: ['evens'] }; // who the tutorial run plays as, and the chips it starts with on top of the usual pouch (Triston, 2026-12-29: "give an extra chip in the bag and have the player remove it")
const WALK_HAND = ['evens', 'dozen', 'evens', 'dozen', 'evens']; // the hand of every guided spin, in this order
const SEEN = ['wheel', 'result', 'calc']; // a result screen: the wheel and the spin's sum stay bright
export const WALK = [
  // round 1: every spin is guided, and the round cannot be lost
  { step: 1, lesson: 'bar', lit: ['bar', 'spins'], ok: true },
  {
    step: 2,
    lesson: 'chip',
    picking: false,
    down: 'stakes',
    bets: [['evens', 'red']],
    land: 'hit',
    from: 0,
    lit: ['down'],
  },
  { step: 3, lesson: 'hit', lit: ['bar', 'cash', 'calc'], show: SEEN, ok: true },
  { step: 4, lesson: 'mult', lit: ['calc'], show: SEEN, next: true },
  { step: 5, bets: 'any', land: 'miss', from: 6, lit: ['down'] },
  { step: 5, lesson: 'miss', lit: ['bar'], show: SEEN, next: true },
  {
    step: 6,
    lesson: 'hand',
    bets: [
      ['dozen', 1],
      ['evens', 'red'],
    ],
    land: ['hit', 'miss'],
    from: 0,
    lit: ['down'],
  },
  { step: 6, lesson: 'cancel', lit: ['calc'], show: SEEN, next: true },
  {
    step: 7,
    bets: [
      ['evens', 'red'],
      ['dozen', 1],
    ],
    land: 'hit',
    from: 10,
    down: 'box',
    downLit: ['box'],
    lit: ['down'],
  },
  {
    step: 7,
    lesson: 'combo',
    lit: ['bar', 'calc'],
    show: SEEN,
    next: true,
    shop: { main: [{ posse: 'redbandana' }], chamber: [{ mod: 'cash' }] },
  },
  // the first shop
  { step: 8, lesson: 'pay', lit: ['pay', 'cash'], ok: true },
  { step: 9, lesson: 'hire', buy: { posse: 'redbandana' } },
  { step: 10, lesson: 'modshelf', buy: { mod: 'cash' } },
  { step: 10, lit: ['posse'], round: true },
  // round 2: the chamber and the Posseman at work, a zero, then a Stack that clears it. The cylinder stays beside the table through the chamber beat and the spin after it
  { step: 11, lesson: 'chamber', lit: ['gun', 'cham'], ok: true },
  { step: 12, bets: [['evens', 'red']], land: 'hit', from: 20, lit: ['down'], show: ['gun'] },
  { step: 12, lesson: 'posse', lit: ['posse', 'calc'], show: SEEN, next: true },
  { step: 13, bets: 'any', land: 'zero', from: 12, lit: ['down'] },
  { step: 13, lesson: 'zero', lit: ['bar'], show: SEEN, next: true },
  {
    step: 14,
    lesson: 'stack',
    bets: [
      ['evens', 'red'],
      ['evens', 'red'],
      ['evens', 'red'],
    ],
    land: 'hit',
    from: 25,
    lit: ['down'],
  },
  {
    step: 14,
    lit: ['calc'],
    show: SEEN,
    next: true,
    shop: { bundles: [{ bundle: 'types' }, { bundle: 'abilities' }] },
  },
  // the second shop
  { step: 15, lesson: 'bundle', open: ['bundles', 0] },
  { step: 16, lesson: 'types', card: 'types', ok: true },
  { step: 16, take: true },
  { step: 17, open: ['bundles', 1] },
  { step: 17, lesson: 'abilities', card: 'abilities', ok: true },
  { step: 17, take: true },
  { step: 18, lesson: 'cut', cut: true, own: 'pouch' },
  { step: 18, round: true },
  // the boss round: bosses in general, Silas's last line, and the run is the player's
  { step: 19, lesson: 'boss', lit: ['boss'], ok: true },
  { step: 19, lesson: 'end', real: true },
];
/* make the next hand these bet types, in order, from every chip not on the table. Uses no randomness */
function stackHand(run, types) {
  const pool = run.hand.concat(run.draw, run.discard),
    top = [];
  for (const type of types.slice(0, handSize(run))) {
    const index = pool.findIndex((chip) => chip.type === type);
    if (index >= 0) top.push(pool.splice(index, 1)[0]);
  }
  run.hand = [];
  run.back = [];
  run.discard = [];
  run.draw = pool.concat(top.reverse());
  deal(run);
}
/* an offer for a guided shelf, shaped like one the shop rolled, at its usual price */
const chipItem = (type, ability) => ({
  cat: 'chip',
  tier: ability ? CFG.abilities[ability].rarity : CFG.types[type].rarity,
  type,
  ability: ability || null,
});
const BUNDLES = {
  // plain chips of the bet types this run has open and the pouch does not start with; filled up with starting kinds (not the extra one, so the pouch beat still has one chip too many to remove)
  types: (run, count) => {
    const own = [...new Set(CFG.pouch)],
      fresh = Object.keys(CFG.types).filter(
        (type) => has(run, 'type', type) && !own.includes(type),
      );
    return fresh
      .concat(
        own.filter((type) => !WALK_RUN.extra.includes(type)),
        own,
      )
      .slice(0, count)
      .map((type) => chipItem(type, null));
  },
  // one chip for each chip ability this run has open, on the starting kinds of chip; with fewer abilities than places, the same ability comes again on another kind
  abilities: (run, count) => {
    const own = [...new Set(CFG.pouch)],
      abilities = Object.keys(ABILITIES).filter(
        (ability) => CFG.abilities[ability] && has(run, 'ability', ability),
      );
    return Array.from({ length: count }, (_, index) =>
      chipItem(
        own[(index + Math.floor(index / abilities.length)) % own.length],
        abilities[index % abilities.length],
      ),
    );
  },
};
function guided(run, shelf, spec) {
  if (spec.posse)
    return {
      cat: 'posse',
      shelf,
      tier: CFG.posse[spec.posse].rarity,
      sold: false,
      posse: spec.posse,
      cost: CFG.rarity[CFG.posse[spec.posse].rarity].cost,
    };
  if (spec.mod)
    return {
      cat: 'mod',
      shelf,
      tier: CFG.mods[spec.mod].rarity,
      sold: false,
      mod: spec.mod,
      cost: CFG.mods[spec.mod].cost,
    };
  const bundleNumbers = CFG.offers.bundle.common;
  return {
    cat: 'bundle',
    shelf,
    tier: 'common',
    sold: false,
    of: 'chip',
    cost: bundleNumbers.cost,
    picks: bundleNumbers.pick,
    taken: [],
    items: BUNDLES[spec.bundle](run, bundleNumbers.choices),
  };
}
/* the beats from here to the end of this shop or round */
const ahead = (run) => {
  const rest = WALK.slice(run.tutorial.at),
    end = rest.findIndex((beat) => beat.round || beat.real);
  return end < 0 ? rest : rest.slice(0, end + 1);
};
/* put the guided offers on their shelves, ahead of what the shop stocked there (the shelf stays as full as it was). Each is priced at its usual price, or at the cash that is left
   for it when that is less, so the cash on hand covers every guided buy of this shop, and removing a chip when that comes in the same shop */
function setShop(run, shop) {
  let left = run.cash - (ahead(run).some((beat) => beat.cut) ? cutCost(run) : 0);
  for (const shelf of Object.keys(CFG.shelves)) {
    if (!shop[shelf]) continue;
    const set = shop[shelf].map((spec) => {
      const offer = guided(run, shelf, spec);
      offer.cost = Math.max(0, Math.min(offer.cost, left));
      left -= offer.cost;
      return offer;
    });
    const same = (offer) =>
      set.some(
        (guidedOffer) =>
          (guidedOffer.posse && guidedOffer.posse === offer.posse) ||
          (guidedOffer.mod && guidedOffer.mod === offer.mod),
      );
    const others = run.offers
      .filter((offer) => offer.shelf === shelf && !same(offer))
      .slice(0, Math.max(0, CFG.shelves[shelf] - set.length));
    run.offers = run.offers.filter((offer) => offer.shelf !== shelf).concat(set, others);
  }
  const order = Object.keys(CFG.shelves);
  run.offers.sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
}
const plainOf = (run, type) =>
  run.pouch.filter((chip) => chip.type === type && !chip.ability).length;
/* the guiding is over, by any way out. A chip the tutorial put in the pouch and the player has not removed yet is taken back, free, so the run that goes on is a normal run.
   It takes one that is not in the hand when it can */
function endGuide(run) {
  const tutorial = run.tutorial;
  for (const type of tutorial.extra) {
    const plain = (chip) => chip.type === type && !chip.ability;
    const extraChip =
      [run.draw, run.discard, run.back]
        .map((pile) =>
          pile.find(
            (chip) => plain(chip) && run.pouch.some((pouchChip) => pouchChip.id === chip.id),
          ),
        )
        .find(Boolean) || run.pouch.find(plain);
    if (!extraChip) continue;
    const out = (chip) => chip.id !== extraChip.id;
    run.pouch = run.pouch.filter(out);
    run.draw = run.draw.filter(out);
    run.discard = run.discard.filter(out);
    run.back = run.back.filter(out);
    run.hand = run.hand.filter(out);
    run.placed = run.placed.filter(out);
    run.held = run.held.filter((heldBet) => heldBet.chip.id !== extraChip.id);
  }
  tutorial.extra = [];
  tutorial.done = true;
}
/* The tutorial state of a run that is being guided, or null. A state comes back from a save, and one with a part missing or broken must never leave the page with nothing to tap.
   So it is put right here, before anything reads it: a list of extra chips that is not a list of bet types means none is owed, a beat that asks for a chip to be removed
   is passed over when none is owed, and a beat that is not in the script ends the guiding */
function guideOf(run) {
  const tutorial = run && run.tutorial,
    type = (value) => Object.keys(CFG.types).includes(value);
  if (!tutorial || typeof tutorial !== 'object' || Array.isArray(tutorial) || tutorial.done)
    return null;
  if (!Array.isArray(tutorial.extra) || !tutorial.extra.every(type))
    tutorial.extra = Array.isArray(tutorial.extra) ? tutorial.extra.filter(type) : [];
  const beat = () => Number.isInteger(tutorial.at) && tutorial.at >= 0 && tutorial.at < WALK.length;
  while (beat() && WALK[tutorial.at].cut && !tutorial.extra.length) tutorial.at++;
  if (!beat()) {
    endGuide(run);
    return null;
  }
  return tutorial;
}
export const walk = {
  /* a tutorial run: a new run as the tutorial's character with the extra chips in its pouch, sat down at round 1 with the first guided hand.
     run.tutorial: { at: the beat it is on, done: the guiding is over, extra: the bet types of the extra chips still to be removed } */
  start(profile) {
    const run = newRun({ char: WALK_RUN.char, profile: profile });
    for (const type of WALK_RUN.extra) run.pouch.push(chip(type, run.nextId++));
    run.draw = run.pouch.slice();
    run.tutorial = { at: 0, done: false, extra: WALK_RUN.extra.slice() };
    enter(run);
    stackHand(run, WALK_HAND);
    return run;
  },
  /* is this run being guided right now? */
  on: (run) => !!guideOf(run),
  /* Skip the rest: the guiding ends where it stands, and the run goes on as a normal run */
  skip(run) {
    if (walk.on(run)) endGuide(run);
  },
  /* the offer a buy or open beat is about (its place in run.offers), or -1 once it is taken */
  offer(run) {
    const beat = WALK[run.tutorial.at],
      offers = run.offers || [];
    if (beat.buy)
      return offers.findIndex(
        (offer) =>
          !offer.sold && Object.keys(beat.buy).every((key) => offer[key] === beat.buy[key]),
      );
    if (beat.open) {
      const i = offers
        .map((offer, index) => index)
        .filter((index) => offers[index].shelf === beat.open[0])[beat.open[1]];
      return i != null && !offers[i].sold && !offers[i].open ? i : -1;
    }
    return -1;
  },
  /* the bets of this beat still to put down (null: any one chip, and none is down yet) */
  needs(run) {
    const beat = WALK[run.tutorial.at],
      bets = table(run).slice();
    if (beat.bets === 'any') return bets.length ? [] : null;
    return (beat.bets || []).filter(([type, where]) => {
      const index = bets.findIndex((bet) => bet.chip.type === type && bet.where === where);
      if (index < 0) return true;
      bets.splice(index, 1);
      return false;
    });
  },
  /* may this tap happen now? tap: { a, id, w, i, k, v } as the page's buttons carry them. ui: what is open on the screen:
     { sel: the chip picked up, card: the offer whose card is on the counter, buying: the offer whose pick is being made, selling: the chip whose Remove was tapped once, own: what of yours is open in the shop }.
     False in a run that is not being guided: ask walk.on first */
  can(run, tap, ui = {}) {
    if (!walk.on(run) || !tap) return false;
    const beat = WALK[run.tutorial.at];
    if (beat.ok) return tap.a === 'ok';
    if (beat.real) return tap.a === 'real';
    if (beat.next) return tap.a === 'next';
    if (beat.round) return tap.a === 'round';
    if (beat.buy || beat.open) {
      const offerIndex = walk.offer(run);
      if (offerIndex < 0) return false;
      if (ui.buying === offerIndex) return tap.a === 'pick' && tap.k === 's' && +tap.v === run.slot; // the one pick a guided buy asks for: the slot that fires next
      return ui.card === offerIndex
        ? tap.a === 'buy' && +tap.i === offerIndex
        : tap.a === 'offer' && +tap.i === offerIndex; // its tile lays its card on the counter, then the card's button takes it
    }
    if (beat.take) return tap.a === 'pick' && tap.k === 'item';
    if (beat.cut) {
      if (beat.own && ui.own !== beat.own) return tap.a === 'own' && tap.v === beat.own; // first the player opens it
      const chip = run.pouch.find((candidate) => candidate.id === +tap.id);
      return tap.a === 'cut' && !!chip && chip.type === run.tutorial.extra[0] && !chip.ability; // then one plain chip of the type owed
    }
    const need = walk.needs(run),
      down = need !== null && !need.length;
    if (down) return tap.a === 'spin';
    if (tap.a === 'chip') {
      const chip = run.hand.find((candidate) => candidate.id === +tap.id);
      return (
        !!chip &&
        ui.sel == null &&
        !run.placed.some((placement) => placement.id === chip.id) &&
        (need === null || need.some(([type]) => type === chip.type))
      );
    }
    if (tap.a === 'spot') {
      const chip = run.hand.find((candidate) => candidate.id === ui.sel),
        where = chip && spots(chip.type).find((spot) => String(spot) === String(tap.w));
      return (
        where != null &&
        (need === null || need.some(([type, spot]) => type === chip.type && spot === where))
      );
    }
    return false;
  },
  /* where this beat's ball stops (a place on the wheel) */
  land(run) {
    const beat = WALK[run.tutorial.at],
      bets = table(run),
      pocketCount = run.wheel.length;
    const wants = (bet) =>
      (Array.isArray(beat.land)
        ? beat.land[
            beat.bets.findIndex(([type, where]) => type === bet.chip.type && where === bet.where)
          ]
        : beat.land) === 'hit';
    for (let step = 0; step < pocketCount; step++) {
      const index = (beat.from + step) % pocketCount,
        pocket = run.wheel[index];
      if (
        beat.land === 'zero'
          ? isZero(pocket.num)
          : !isZero(pocket.num) &&
            bets.every((bet) => covers(bet.chip.type, bet.where, pocket.num) === wants(bet))
      )
        return index;
    }
    return 0;
  },
  /* a tap was done (by the page, through the same action a normal tap uses). When it was what the beat waited for, the guiding moves on,
     and what the coming beats need is set: the hand of a guided spin, the guided shelves of a shop. Does nothing in a run that is not being guided */
  after(run, tap) {
    if (!walk.on(run) || !tap) return;
    const tutorial = run.tutorial,
      beat = WALK[tutorial.at],
      action = tap.a;
    if (beat.real) {
      if (action === 'real') endGuide(run);
      return;
    }
    if (beat.cut && action === 'cut' && !run.pouch.some((chip) => chip.id === +tap.id))
      tutorial.extra.shift(); // the chip is gone: that one is no longer owed
    const go = beat.ok
      ? action === 'ok'
      : beat.next
        ? action === 'next' && run.phase !== 'result'
        : beat.round
          ? action === 'round' && run.phase !== 'shop'
          : beat.buy
            ? action !== 'offer' && walk.offer(run) < 0
            : beat.open
              ? action === 'buy' && opened(run) >= 0
              : beat.take
                ? action === 'pick' && opened(run) < 0
                : beat.cut
                  ? !tutorial.extra.length
                  : action === 'spin' && run.phase === 'result';
    if (!go) return;
    tutorial.at++;
    if (run.over || tutorial.at >= WALK.length) {
      endGuide(run);
      return;
    }
    if (
      run.phase === 'place' &&
      (action === 'next' || action === 'round') &&
      ahead(run).some((later) => later.bets)
    )
      stackHand(run, WALK_HAND);
    if (run.phase === 'shop' && action === 'next' && beat.shop) setShop(run, beat.shop);
  },
  /* what the panel shows for this beat: { step, steps, lesson, silas, plain, cue (what to tap, or ''), button (the panel's own button, or ''), real (that button ends the guiding),
     lit, show, card (a tutorial card to show) }. ui: as for can */
  beat(run, ui = {}) {
    const beat = WALK[run.tutorial.at];
    let id = beat.lesson || null,
      cue = '',
      lit = (beat.lit || []).slice(),
      hush = false;
    if (beat.bets) {
      const need = walk.needs(run),
        chip = run.hand.find((candidate) => candidate.id === ui.sel);
      if (need !== null && !need.length) {
        cue = 'Now tap Spin.';
        if (beat.down) {
          id = beat.down;
          lit = lit.concat(beat.downLit || []);
        }
      } else if (need === null)
        cue = chip ? 'Now pick where it goes.' : 'Tap any chip, then pick where it goes.';
      else if (chip && need.some(([type]) => type === chip.type)) {
        cue = 'Now tap ' + spotName(chip.type, need.find(([type]) => type === chip.type)[1]) + '.';
        hush = beat.picking === false;
      } else {
        // the chips still to put down, like ones together: "Tap an Even Money chip, then Red. 3 chips to place."
        const groups = [];
        for (const [type, where] of need) {
          const group = groups.find((known) => known.t === type && known.w === where);
          if (group) group.n++;
          else groups.push({ t: type, w: where, n: 1 });
        }
        cue = groups
          .map(
            (group, index) =>
              (index ? 'Then tap ' : 'Tap ') +
              an(CFG.types[group.t].name) +
              ' chip, then ' +
              spotName(group.t, group.w) +
              '.' +
              (group.n > 1 ? ' ' + group.n + ' chips to place.' : ''),
          )
          .join(' ');
      }
    } else if (beat.next) cue = run.score >= target(run) ? 'Tap Go to the shop.' : 'Tap Next spin.';
    else if (beat.buy || beat.open) {
      const offerIndex = walk.offer(run),
        offer = offerIndex < 0 ? null : run.offers[offerIndex],
        name = offer ? offerText(offer).name : '';
      if (!offer) cue = '';
      else if (ui.buying === offerIndex)
        cue = 'Now tap slot ' + (run.slot + 1) + ', the one that fires next.';
      else if (ui.card === offerIndex) {
        cue = 'Now tap ' + buyLine(run, offer).word + '.';
        lit.push('card');
      } else
        cue = beat.open
          ? beat.open[1]
            ? 'Now tap the other ' + name + '.'
            : 'Tap the first ' + name + ' on the ' + offer.shelf + ' shelf.'
          : 'Tap ' + (offer.posse ? '' : 'the ') + name + ' on the ' + offer.shelf + ' shelf.';
    } else if (beat.take) cue = 'Tap Pick on the chip you want.';
    else if (beat.cut && beat.own && ui.own !== beat.own) {
      cue = 'Tap Your ' + beat.own + '.';
      hush = true;
    } else if (beat.cut) {
      const type = run.tutorial.extra[0],
        plainCount = plainOf(run, type);
      cue =
        ui.selling != null
          ? 'Now tap Sure? to remove it.'
          : 'Tap Remove 1 next to ' +
            CFG.types[type].name +
            (plainCount > 1 ? ' x' + plainCount : '') +
            '.';
    } // the row as the pouch names it
    else if (beat.round) cue = 'Tap Start round ' + (run.round + 1) + '.';
    return {
      step: beat.step,
      steps: WALK[WALK.length - 1].step,
      lesson: id,
      silas: (id && SILAS[id]) || (beat.lesson && SILAS[beat.lesson]) || '',
      plain: id && !hush ? LINES[id](run) : '',
      cue,
      button: beat.ok ? teach.walkNext() : beat.real ? teach.gotIt() : '',
      real: !!beat.real,
      lit,
      show: beat.show || [],
      card: beat.card || null,
    };
  },
};
