// The shop: the OFFERS table, one entry per kind of offer, how the shelves are stocked, and everything a tap in the shop does: buy, open a bundle, new offers (reroll), remove a chip (cut).
// A new kind of offer is one entry here plus its numbers in CFG.offers. What a pocket bonus says (kindSay, kindLine) is here too.

import { CFG } from './config.js';
import {
  isZero,
  NUMS,
  REDS,
  random,
  pick,
  sum,
  chip,
  pocket,
  KINDS,
  RARITIES,
  rank,
} from './basics.js';
import { has } from './profile.js';
import { hired } from './run.js';
import { ABILITIES, abilityText } from './abilities.js';
import { POSSE, posseText, actors } from './posse.js';
import { MODS, modText, slotRoom } from './chamber.js';
import { say } from './words.js';

const colorName = (num) => (REDS.has(num) ? 'Red' : 'Black');
/* what a pocket bonus says, e.g. "+2 Mult". amount defaults to what one pocket of that kind adds */
export const kindSay = (kind, amount) =>
  kind ? CFG.kinds[kind].say(amount == null ? CFG.kinds[kind].add : amount) : '';
/* the full sentence for a pocket kind, e.g. "Mult pocket: +2 Mult when the ball lands there" */
export const kindLine = (kind, amount) =>
  kind
    ? CFG.kinds[kind].name + ' pocket: ' + kindSay(kind, amount) + ' ' + CFG.kinds[kind].when
    : '';
/* roll a rarity from a row of CFG.odds. have(rarity): is there anything of that rarity to give. A rarity with nothing gives the next one down
   (then the next one up, if nothing lower has anything). null: nothing at all */
function rarityRoll(row, have) {
  const all = RARITIES();
  let point = random(),
    at = 0;
  for (let index = 0; index < all.length; index++) {
    if ((point -= row[all[index]] || 0) < 0) {
      at = index;
      break;
    }
  }
  for (let index = at; index >= 0; index--) if (have(all[index])) return all[index];
  for (let index = at + 1; index < all.length; index++) if (have(all[index])) return all[index];
  return null;
}
const pool = (run, kind, table) => Object.keys(table).filter((id) => has(run, kind, id));
/* Every kind of shop offer, in one place: how to roll one, what the player has to pick, what buying it does, and its text.
   roll(run, offer, row): fill in the offer, with rarity odds from row (a row of CFG.odds). Returns false when there is nothing to offer.
   asks(offer, picks): the picks needed, in order, given the picks made so far. 'at' a pocket on the wheel, 'slot' a chamber slot, 'item' one of a bundle's items.
   room(run): how many of this kind the run can still take (missing: any number). An offer with `opens` is paid for when opened and only then shows what's inside.
   verb: the word on the button that takes it (missing: Buy). full(run, count): the sentence shown when there is no room for `count` of them.
   Shop code, the page and the bots never name an offer type: a new offer is one entry here plus its numbers in CFG.offers. */
export const OFFERS = {
  posse: {
    roll(run, offer, row) {
      // never one you have, or one already on the shelves
      const taken = new Set(
        run.posse
          .map((posseman) => posseman.id)
          .concat(
            (run.offers || [])
              .filter((other) => other.posse && !other.sold)
              .map((other) => other.posse),
          ),
      );
      const ids = pool(run, 'posse', POSSE).filter((id) => CFG.posse[id] && !taken.has(id)),
        ofRarity = (rarity) => ids.filter((id) => CFG.posse[id].rarity === rarity);
      offer.tier = rarityRoll(row, (rarity) => ofRarity(rarity).length > 0);
      if (!offer.tier) return false;
      offer.posse = pick(ofRarity(offer.tier));
      offer.cost = CFG.rarity[offer.tier].cost;
    },
    room: (run) => CFG.posseMax - run.posse.length,
    verb: 'Hire',
    full: () => say.posseFull(),
    asks: () => [],
    ok: (run) => run.posse.length < CFG.posseMax,
    apply(run, offer) {
      run.posse.push(hired(offer.posse, offer.cost));
    },
    text: (offer) => ({
      name: CFG.posse[offer.posse].name,
      kind: '',
      line: posseText(offer.posse),
    }),
  },
  pocket: {
    roll(run, offer, row) {
      offer.tier = rarityRoll(row, (rarity) => CFG.offers.pocket.bonus[rarity] != null);
      offer.num = pick(NUMS);
      offer.kind = CFG.offers.pocket.bonus[offer.tier] ? pick(KINDS()) : null;
      offer.amount = offer.kind
        ? CFG.kinds[offer.kind].add * CFG.offers.pocket.bonus[offer.tier]
        : 0;
    },
    asks: () => ['at'],
    ok: (run, offer, picks) => !!run.wheel[picks.at] && !isZero(run.wheel[picks.at].num),
    apply(run, offer, picks) {
      run.wheel[picks.at] = pocket(offer.num);
      if (offer.kind) run.wheel[picks.at][offer.kind] = offer.amount;
    },
    // name: what you get. kind: the pocket kind's sentence, if it has one. line: how it goes on the wheel
    text: (offer) => ({
      name: colorName(offer.num) + ' ' + offer.num + ' pocket',
      kind: kindLine(offer.kind, offer.amount),
      line:
        'Puts a ' +
        colorName(offer.num).toLowerCase() +
        ' ' +
        offer.num +
        ' on your wheel. You pick which pocket it replaces.',
    }),
  },
  chip: {
    // a plain chip has its bet type's rarity. A chip with an ability has the ability's rarity, and a bet type no rarer than that
    roll(run, offer, row) {
      const types = pool(run, 'type', CFG.types),
        abilities = pool(run, 'ability', ABILITIES).filter((ability) => CFG.abilities[ability]);
      const ofRarity = (rarity) =>
        types
          .filter((type) => CFG.types[type].rarity === rarity)
          .map((type) => ({ type: type, ability: null }))
          .concat(
            abilities
              .filter((ability) => CFG.abilities[ability].rarity === rarity)
              .map((ability) => ({ type: null, ability: ability })),
          );
      offer.tier = rarityRoll(row, (rarity) => ofRarity(rarity).length > 0);
      if (!offer.tier) return false;
      const item = pick(ofRarity(offer.tier));
      offer.ability = item.ability;
      offer.type =
        item.type || pick(types.filter((type) => rank(CFG.types[type].rarity) <= rank(offer.tier)));
    },
    asks: () => [],
    ok: () => true,
    apply(run, offer) {
      run.pouch.push(chip(offer.type, run.nextId++, offer.ability));
    },
    text: (offer) => ({
      name:
        CFG.types[offer.type].name +
        ' chip' +
        (offer.ability ? ' with ' + CFG.abilities[offer.ability].name : ''),
      kind: '',
      line:
        say.typeLine(offer.type) +
        (offer.ability
          ? ' ' + CFG.abilities[offer.ability].name + ': ' + abilityText(offer.ability)
          : '') +
        ' Goes in your pouch.',
    }),
  },
  mod: {
    roll(run, offer, row) {
      const ids = pool(run, 'mod', MODS).filter((modId) => CFG.mods[modId]),
        ofRarity = (rarity) => ids.filter((modId) => CFG.mods[modId].rarity === rarity);
      offer.tier = rarityRoll(row, (rarity) => ofRarity(rarity).length > 0);
      if (!offer.tier) return false;
      offer.mod = pick(ofRarity(offer.tier));
      offer.cost = CFG.mods[offer.mod].cost;
    },
    room: (run) =>
      sum(
        run.chamber.map((slot, i) => i),
        (i) => slotRoom(run, i),
      ),
    full: (run, count) => say.chamberFull(OFFERS.mod.room(run), count),
    asks: () => ['slot'],
    ok: (run, offer, picks) =>
      picks.s >= 0 && picks.s < run.chamber.length && slotRoom(run, picks.s) > 0,
    apply(run, offer, picks) {
      run.chamber[picks.s].mods.push({ id: offer.mod });
    },
    text: (offer) => ({
      name: CFG.mods[offer.mod].name + ' modifier',
      kind: '',
      line:
        modText(offer.mod) +
        ' Pick a slot with room (each holds up to ' +
        CFG.chamber.maxMods +
        ').',
    }),
  },
  bundle: {
    opens: true, // you pay to open it, and only then see what's inside (see open)
    roll(run, offer) {
      const bundleNumbers = CFG.offers.bundle;
      offer.tier = random() < bundleNumbers.rareChance ? 'rare' : 'common'; // a bundle, or a rare bundle
      offer.of = pick(
        Object.keys(OFFERS).filter(
          (category) => CFG.offers[category] && CFG.offers[category].bundle,
        ),
      );
      offer.cost = bundleNumbers[offer.tier].cost;
      offer.picks = bundleNumbers[offer.tier].pick;
      offer.taken = [];
      offer.items = [];
      for (
        let tries = 0;
        offer.items.length < bundleNumbers[offer.tier].choices && tries < 200;
        tries++
      ) {
        const item = { cat: offer.of, tier: 'common' };
        if (OFFERS[offer.of].roll(run, item, CFG.odds[bundleNumbers[offer.tier].odds]) === false)
          continue;
        if (
          tries < 150 &&
          offer.items.some(
            (other) =>
              OFFERS[offer.of].text(other).name === OFFERS[offer.of].text(item).name &&
              other.tier === item.tier,
          )
        )
          continue; // no two the same, while there are enough different ones
        offer.items.push(item);
      }
    },
    canOpen: (run, offer) => !OFFERS[offer.of].room || OFFERS[offer.of].room(run) >= offer.picks,
    asks: (offer, picks) =>
      picks.item == null || !offer.items[picks.item]
        ? ['item']
        : ['item'].concat(OFFERS[offer.of].asks(offer.items[picks.item], picks)),
    ok: (run, offer, picks) =>
      !!offer.items[picks.item] &&
      !offer.taken.includes(picks.item) &&
      OFFERS[offer.of].ok(run, offer.items[picks.item], picks),
    apply(run, offer, picks) {
      OFFERS[offer.of].apply(run, offer.items[picks.item], picks);
      offer.taken.push(picks.item);
    },
    done: (offer) => offer.taken.length >= offer.picks,
    text: (offer) => {
      const tierNumbers = CFG.offers.bundle[offer.tier],
        words = CFG.offers[offer.of].bundle;
      return {
        name:
          (offer.tier === 'rare'
            ? 'Rare ' + words[0]
            : words[0][0].toUpperCase() + words[0].slice(1)) + ' bundle',
        kind: '',
        line:
          'Holds ' +
          tierNumbers.choices +
          ' hidden ' +
          words[1] +
          '. Pay to open it, then pick ' +
          tierNumbers.pick +
          ". You can't skip.",
      };
    },
  },
};
/* one random offer for a shelf, from the weights in CFG.offers. null when the kind picked has nothing to offer */
function makeOffer(run, shelf) {
  const on = (category) =>
    (CFG.offers[category] && CFG.offers[category].on && CFG.offers[category].on[shelf]) || 0;
  const categories = Object.keys(OFFERS).filter((category) => on(category) > 0),
    total = sum(categories, on);
  let point = random() * total,
    cat = categories[categories.length - 1];
  for (const candidate of categories) {
    if ((point -= on(candidate)) < 0) {
      cat = candidate;
      break;
    }
  }
  const offer = { cat, shelf, tier: 'common', sold: false };
  return OFFERS[cat].roll(run, offer, CFG.odds[CFG.offers[cat].odds] || {}) === false
    ? null
    : offer;
}
/* fill shelves (all of them, or the ones named). An offer with a `most` in CFG never shows more times than that on one shelf */
export function stock(run, only) {
  const shelves = only || Object.keys(CFG.shelves);
  run.offers = (run.offers || []).filter((offer) => !shelves.includes(offer.shelf));
  for (const shelf of shelves) {
    const here = () => run.offers.filter((offer) => offer.shelf === shelf);
    for (let tries = 0; here().length < CFG.shelves[shelf] && tries < 500; tries++) {
      const offer = makeOffer(run, shelf);
      if (!offer) continue;
      const most = CFG.offers[offer.cat].most;
      if (most && here().filter((other) => other.cat === offer.cat).length >= most) continue;
      run.offers.push(offer);
    }
  }
  const order = Object.keys(CFG.shelves);
  run.offers.sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
}
const spend = (run, amount) =>
  run.phase === 'shop' && run.cash >= amount && ((run.cash -= amount), true);
/* something was bought: Possemen that count purchases move on */
const bought = (run) => {
  for (const posseman of run.posse)
    if (POSSE[posseman.id].bought) POSSE[posseman.id].bought(posseman, run);
};
export const asks = (offer, picks = {}) => OFFERS[offer.cat].asks(offer, picks);
export const offerText = (offer) => OFFERS[offer.cat].text(offer);
/* can this offer be taken at all right now: is there room for it (a free slot, a place in the posse), and for a bundle, room for every pick */
export const usable = (run, offer) =>
  OFFERS[offer.cat].opens
    ? offer.open || OFFERS[offer.cat].canOpen(run, offer)
    : !OFFERS[offer.cat].room || OFFERS[offer.cat].room(run) > 0;
/* the button on an offer's card: what it says, and why the offer can't be taken right now ('' when it can). No room comes before no cash: selling makes both */
export const buyLine = (run, offer) => {
  const offerEntry = OFFERS[offer.cat],
    contentEntry = offerEntry.opens ? OFFERS[offer.of] : offerEntry;
  const word = offerEntry.opens ? say.openWord() : offerEntry.verb || say.buyWord(),
    label = word + ' · $' + offer.cost;
  const why = offer.sold
    ? ''
    : !usable(run, offer)
      ? contentEntry.full
        ? contentEntry.full(run, offerEntry.opens ? offer.picks : 1)
        : ''
      : run.cash < offer.cost
        ? say.needCash(offer.cost - run.cash)
        : '';
  return { label, word, why, ok: !offer.sold && usable(run, offer) && run.cash >= offer.cost };
};
/* an offer that opens (a bundle) is paid for when it is opened, and only then shows what's inside.
   Once open it stays on the shelf, paid, until every pick is made; the round can't start before that. */
export function open(run, index) {
  const offer = run.offers && run.offers[index];
  if (
    !offer ||
    offer.sold ||
    offer.open ||
    !OFFERS[offer.cat].opens ||
    !OFFERS[offer.cat].canOpen(run, offer) ||
    !spend(run, offer.cost)
  )
    return false;
  offer.open = true;
  bought(run);
  return true;
}
export const opened = (run) => (run.offers || []).findIndex((offer) => offer.open && !offer.sold);
/* buy the offer at `index` with the picks in `picks` ({ at, s, item }). A bad pick charges nothing.
   An offer that opens is opened here too if it isn't yet (bots and tests buy in one step); it is sold once every pick it gives is made */
export function buy(run, index, picks) {
  const offer = run.offers && run.offers[index];
  picks = picks || {};
  if (
    !offer ||
    offer.sold ||
    run.phase !== 'shop' ||
    (!offer.open && run.cash < offer.cost) ||
    !OFFERS[offer.cat].ok(run, offer, picks)
  )
    return false;
  if (!offer.open && OFFERS[offer.cat].opens) {
    if (!open(run, index)) return false;
  } else if (!offer.open) {
    spend(run, offer.cost);
    bought(run);
  }
  OFFERS[offer.cat].apply(run, offer, picks);
  offer.sold = OFFERS[offer.cat].done ? OFFERS[offer.cat].done(offer) : true;
  return true;
}
export function reroll(run) {
  if (!spend(run, CFG.shop.reroll)) return false;
  stock(run, ['main']);
  return true;
}
/* what removing a chip from the pouch costs right now */
export const cutCost = (run) => (actors(run).some((actor) => actor.P.freeCut) ? 0 : CFG.shop.cut);
export const canCut = (run) =>
  run.phase === 'shop' && run.pouch.length > CFG.shop.minPouch && run.cash >= cutCost(run);
/* remove a chip from your pouch for good, in the shop. The pouch never goes below its minimum */
export function cut(run, id) {
  const index = run.pouch.findIndex((chip) => chip.id === id);
  if (!canCut(run) || index < 0) return false;
  run.cash -= cutCost(run);
  run.pouch.splice(index, 1);
  return true;
}
