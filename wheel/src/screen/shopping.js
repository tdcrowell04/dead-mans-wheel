// The shop screen (shopScreen): the shelves and their tiles, the card on the counter, the steps of a purchase (pickerShop, tryBuy),
// and what of yours opens over the shelves: your chamber, your wheel, your pouch. fitShop sets words that do not fit smaller.

import engine from '../engine.js';
import { CFG, app, state, guiding, ui } from './state.js';
import { save } from './saving.js';
import {
  kindColor,
  pocketKinds,
  numClass,
  kindLabel,
  pocketTiles,
  rarityColor,
  rarityTag,
  posseRow,
  posseCard,
  pouchGroups,
  chipRow,
} from './pieces.js';
import { modDot, cylinderHTML, modLegend } from './cylinder.js';
import { wheelSVG } from './wheel.js';
import { guideCard } from './guide.js';

const SHELF = {
  main: 'Main shelf: Possemen to hire',
  chamber: 'Chamber shelf: modifiers',
  bundles: 'Bundles: pay to open',
};
/* an offer as a card: its rarity (a bundle shows none: what's inside is hidden), its name and its own text from the engine */
const cardIn = (offer, text, bare, tag) =>
  '<span class="rb' +
  (bare ? ' bare' : '') +
  '"><span class="tag">' +
  tag +
  '</span>' +
  (bare ? '' : '<span class="rw">' + CFG.rarity[offer.tier].name + '</span>') +
  '</span><span class="tx"><b>' +
  text.name +
  '</b>' +
  (text.kind ? '<small class="kd k-' + offer.kind + '">' + text.kind + '</small>' : '') +
  '<small>' +
  text.line +
  '</small></span>';
const LONG = 140; /* an offer with more letters than this has its card set a size smaller */
const BUNDLE = '#8a6a3c'; /* the band on a bundle: plain wrapping, since it has no rarity to show */
/* how wide a tile wants to be next to the others on its row: room for its longest word, and for its name on two lines */
const tileW = (text) =>
  Math.max(Math.ceil(text.name.length / 2), ...text.name.split(' ').map((word) => word.length)) + 2;
/* an offer on its shelf is a tile: its rarity's color, its name, its price on a tag. Tapping it lays its card on the counter (card). One that can't be taken right now gets a dull tag */
function offerTile(offer, index) {
  const text = engine.offerText(offer),
    opens = engine.OFFERS[offer.cat].opens,
    cant = !offer.sold && !engine.buyLine(state.run, offer).ok;
  return (
    '<button class="tile' +
    (opens ? ' bun' : offer.cat === 'mod' ? ' tmod' : '') +
    (offer.sold ? ' sold' : '') +
    (cant ? ' cant' : '') +
    (state.card === index ? ' sel' : '') +
    '" style="--w:' +
    tileW(text) +
    ';--rc:' +
    (opens ? BUNDLE : rarityColor(offer.tier)) +
    '" data-a="offer" data-i="' +
    index +
    '" aria-expanded="' +
    (state.card === index) +
    '"><span class="tag">' +
    (offer.sold ? 'Bought' : (opens ? 'Open · $' : '$') + offer.cost) +
    '</span><b>' +
    text.name +
    '</b></button>'
  );
}
/* the shelves: one per section, its tiles side by side on a plank that carries the shelf's name. New offers refreshes the main shelf */
function shelfHTML() {
  const shelves = Object.keys(CFG.shelves),
    offersOn = (shelf) => state.run.offers.filter((offer) => offer.shelf === shelf),
    widthOf = (shelf) =>
      offersOn(shelf).reduce((total, offer) => total + tileW(engine.offerText(offer)), 0) || 1;
  return (
    '<div class="shelves" style="--cols:' +
    shelves
      .slice(1)
      .map((shelf) => 'minmax(0,' + widthOf(shelf) + 'fr)')
      .join(' ') +
    '">' +
    shelves
      .map(
        (shelf, index) =>
          '<div class="shelf' +
          (index ? '' : ' s-main') +
          ' u"><div class="tiles">' +
          state.run.offers
            .map((offer, i) => (offer.shelf === shelf ? offerTile(offer, i) : ''))
            .join('') +
          (shelf === 'main'
            ? '<button class="b rr" data-a="reroll"' +
              (state.run.cash < CFG.shop.reroll ? ' disabled' : '') +
              '>New offers on this shelf · $' +
              CFG.shop.reroll +
              '</button>'
            : '') +
          '</div><div class="sl"><small>' +
          SHELF[shelf] +
          '</small></div></div>',
      )
      .join('') +
    '</div>'
  );
}
/* the counter, beside or under the shelves: the card of the tile that was tapped, or a line saying tiles open.
   The card is the offer's rarity, name and own text from the engine, and one button that takes it; when it can't be taken the button is off and the engine's reason shows above it. A bought offer shows its stamp */
function counterHTML() {
  const offer = state.card != null && state.run.offers[state.card],
    isNew = state.card !== state.cardWas;
  state.cardWas = state.card;
  if (!offer)
    return '<div class="counter u"><p class="cempty">' + engine.say.shelfEmpty() + '</p></div>';
  const text = engine.offerText(offer),
    opens = engine.OFFERS[offer.cat].opens,
    buyLine = engine.buyLine(state.run, offer);
  return (
    '<div class="counter u"><div class="ocard paper' +
    (text.line.length > LONG ? ' long' : '') +
    (isNew ? ' in' : '') +
    '" style="--rc:' +
    (opens ? BUNDLE : rarityColor(offer.tier)) +
    '"><button class="cx" data-a="cardx" aria-label="Close">×</button>' +
    '<div class="ct">' +
    (opens ? '' : rarityTag(offer.tier) + ' ') +
    '<b>' +
    text.name +
    '</b>' +
    (text.kind ? '<small class="kd k-' + offer.kind + '">' + text.kind + '</small>' : '') +
    '<small class="ln">' +
    text.line +
    '</small>' +
    (buyLine.why ? '<small class="why">' + buyLine.why + '</small>' : '') +
    '</div>' +
    '<div class="ca">' +
    (offer.sold
      ? '<span class="stamp">Bought</span>'
      : '<button class="b big buy" data-a="buy" data-i="' +
        state.card +
        '"' +
        (buyLine.ok ? '' : ' disabled') +
        '>' +
        buyLine.label +
        '</button>') +
    '</div></div></div>'
  );
}
/* after the shop is drawn, words that don't fit are set smaller, a step at a time and never under 11px:
   a tile's name, until its longest word fits across and it takes no more lines than its shelf allows (--lines);
   then the open card, until it fits the counter. A card that still doesn't fit scrolls inside the counter. A Posseman's name too wide for its poster is squeezed */
export function fitShop() {
  const shelves = app.querySelector('.shelves');
  if (!shelves) return;
  const lines = +getComputedStyle(shelves).getPropertyValue('--lines') || 2;
  for (const nameEl of shelves.querySelectorAll('.tile>b')) {
    const computed = getComputedStyle(nameEl);
    let fontSize = parseFloat(computed.fontSize);
    const lineRatio = parseFloat(computed.lineHeight) / fontSize;
    while (
      fontSize > 11 &&
      (nameEl.scrollWidth > nameEl.clientWidth + 1 ||
        nameEl.offsetHeight > lines * fontSize * lineRatio + 2)
    ) {
      fontSize = Math.max(11, fontSize - 1);
      nameEl.style.fontSize = fontSize + 'px';
      if (fontSize < 13) nameEl.style.fontFamily = 'var(--txt)';
    }
  }
  const counter = app.querySelector('.counter'),
    offerCard = counter && counter.querySelector('.ocard');
  if (offerCard) {
    let fontSize = parseFloat(getComputedStyle(offerCard).fontSize);
    while (fontSize > 11 && counter.scrollHeight > counter.clientHeight + 1) {
      fontSize = Math.max(11, fontSize - 0.5);
      offerCard.style.fontSize = fontSize + 'px';
    }
  }
}
/* what opens over the shelves, with its way back at the top */
const backBtn = () => '<button class="b bk" data-a="shopback">Back to the shelves</button>';
const ownPanel = (title, body, className) =>
  '<div class="seat own' +
  (className ? ' ' + className : '') +
  ' u"><div class="oh"><small>' +
  title +
  '</small>' +
  backBtn() +
  '</div>' +
  body +
  '</div>';
/* the next pick an offer still needs, or null when it has them all */
const ASKKEY = { at: 'at', slot: 's', item: 'item' };
const nextAsk = () =>
  engine
    .asks(state.run.offers[state.buying.i], state.buying.a)
    .find((ask) => !(ASKKEY[ask] in state.buying.a));
/* one step of buying, in the shelves' place: show only what this step needs. A bundle first asks which item, then whatever that item asks */
function pickerShop() {
  const offer = state.run.offers[state.buying.i],
    text = engine.offerText(offer),
    ask = nextAsk(),
    picks = state.buying.a,
    item = offer.items && picks.item != null ? offer.items[picks.item] : offer,
    itemText = engine.offerText(item);
  let body = '',
    say = '';
  if (ask === 'item') {
    const left = offer.picks - offer.taken.length;
    say = offer.picks > 1 ? 'Pick ' + left + (left < offer.picks ? ' more' : '') : 'Pick 1';
    body =
      '<div class="cards">' +
      offer.items
        .map((choice, index) => {
          const choiceText = engine.offerText(choice),
            took = offer.taken.includes(index);
          return (
            '<button class="oc' +
            (took ? ' sold' : '') +
            '" style="--rc:' +
            rarityColor(choice.tier) +
            '" data-a="pick" data-k="item" data-v="' +
            index +
            '"' +
            (took ? ' disabled' : '') +
            '>' +
            cardIn(choice, choiceText, false, took ? 'Taken' : 'Pick') +
            '</button>'
          );
        })
        .join('') +
      '</div>';
  } else if (ask === 'at') {
    say =
      'Which pocket should your ' +
      item.num +
      (item.kind ? ' (' + engine.kindSay(item.kind, item.amount) + ')' : '') +
      ' replace? Shown in wheel order.';
    body =
      '<div class="grid gw">' +
      state.run.wheel
        .map((pocket, index) =>
          engine.isZero(pocket.num)
            ? '<button class="' +
              numClass(pocket.num) +
              '" disabled>' +
              pocket.num +
              "<small>can't replace</small></button>"
            : '<button class="nb ' +
              (pocket.red ? 'rd' : 'bk') +
              '" data-a="pick" data-k="at" data-v="' +
              index +
              '"' +
              (pocketKinds(pocket).length
                ? ' style="box-shadow:inset 0 0 0 3px ' + kindColor(pocketKinds(pocket)[0]) + '"'
                : '') +
              '>' +
              pocket.num +
              '<small>' +
              kindLabel(pocket) +
              '</small></button>',
        )
        .join('') +
      '</div>';
  } else if (ask === 'slot') {
    say = 'Pick a slot';
    body =
      '<div class="two">' +
      cylinderHTML('pick') +
      '<div>' +
      (item === offer ? '<p class="hint what">' + itemText.line + '</p>' : '') +
      modLegend() +
      '</div></div>';
  }
  const head = offer.open
    ? '<b style="color:#fff">' + text.name + '</b>' + (item !== offer ? ' · ' + itemText.name : '')
    : 'Buying: <b style="color:#fff">' + text.name + '</b> for $' + offer.cost;
  return (
    '<div class="seat own' +
    (ask === 'item' ? ' roomy' : '') +
    ' u"><div class="oh"><small>' +
    head +
    '</small>' +
    (!offer.open
      ? '<button class="b bk" data-a="cancel">Cancel</button>'
      : picks.item != null
        ? '<button class="b bk" data-a="back">Change pick</button>'
        : '') +
    '</div>' +
    (itemText.kind && ask !== 'item'
      ? '<p class="hint k-' + item.kind + '">' + itemText.kind + '</p>'
      : '') +
    (item !== offer && ask !== 'item' ? '<p class="hint">' + itemText.line + '</p>' : '') +
    '<p class="msg">' +
    say +
    '</p>' +
    body +
    '</div>'
  );
}
/* buy once every pick is in */
export function tryBuy() {
  if (nextAsk()) return;
  const offer = state.run.offers[state.buying.i],
    text = engine.offerText(offer),
    item = offer.items ? offer.items[state.buying.a.item] : null;
  if (engine.buy(state.run, state.buying.i, state.buying.a)) {
    state.buys.push(
      'R' +
        state.run.round +
        ' ' +
        text.name +
        (item ? ' took ' + engine.offerText(item).name : '') +
        (state.buying.a.s != null ? ' on slot ' + (state.buying.a.s + 1) : ''),
    );
    save();
  }
  state.buying = null;
}
/* your chamber, opened: the cylinder, what its modifiers do, and moving a modifier from one slot to another */
function chamberPanel() {
  let body;
  const stop = '<div class="row"><button class="b" data-a="movecancel">Cancel</button></div>';
  if (state.moving && state.moving.from != null) {
    const mod = state.run.chamber[state.moving.from].mods[state.moving.k];
    body =
      '<p class="msg">Which slot gets the ' +
      CFG.mods[mod.id].name +
      ' modifier?</p><div class="two">' +
      cylinderHTML('to') +
      '<div>' +
      stop +
      '</div></div>';
  } else if (state.moving) {
    body =
      '<p class="msg">Pick a modifier to move</p><div class="pg">' +
      state.run.chamber
        .map((slot, slotIndex) =>
          slot.mods
            .map(
              (mod, modIndex) =>
                '<div class="it"><div>' +
                modDot(mod) +
                ' <b>' +
                CFG.mods[mod.id].name +
                '</b> <small>slot ' +
                (slotIndex + 1) +
                '</small><br><small>' +
                engine.modText(mod.id) +
                '</small></div><button class="b" data-a="movefrom" data-s="' +
                slotIndex +
                '" data-k="' +
                modIndex +
                '">Pick</button></div>',
            )
            .join(''),
        )
        .join('') +
      '</div>' +
      stop;
  } else {
    const any = state.run.chamber.some((slot) => slot.mods.length);
    body =
      '<div class="two">' +
      cylinderHTML() +
      '<div>' +
      modLegend() +
      (any
        ? '<div class="row"><button class="b" data-a="move"' +
          (state.run.cash < CFG.shop.move ? ' disabled' : '') +
          '>Move a modifier · $' +
          CFG.shop.move +
          '</button></div>'
        : '') +
      '</div></div>';
  }
  return ownPanel('Your chamber · slot ' + (state.run.slot + 1) + ' fires first next round', body);
}
/* your wheel, opened in the shop: as big as the screen lets it be, its bonus pockets listed beside it */
const wheelPanel = () =>
  '<div class="seat own wv' +
  (state.run.wheel.some((pocket) => pocketKinds(pocket).length) ? '' : ' bare') +
  ' u"><div class="ww">' +
  wheelSVG() +
  '</div><div class="wc"><div class="oh"><small>Your wheel</small>' +
  backBtn() +
  '</div>' +
  pocketTiles() +
  '</div></div>';
/* your pouch, opened in the shop: like chips on one row, with a Remove button that asks once more before it takes one out for good */
function pouchPanel() {
  const can = engine.canCut(state.run),
    cost = engine.cutCost(state.run),
    tag = cost ? ' · $' + cost : ' · free';
  return ownPanel(
    'Your pouch · ' +
      state.run.pouch.length +
      ' chips · you draw ' +
      engine.handSize(state.run) +
      ' each spin',
    '<div class="pg">' +
      pouchGroups()
        .map((group) =>
          chipRow(
            group.c,
            group.n,
            '<button class="b' +
              (state.selling === group.c.id ? ' on' : '') +
              '" data-a="cut" data-id="' +
              group.c.id +
              '"' +
              (can ? '' : ' disabled') +
              '>' +
              (state.selling === group.c.id ? 'Sure?' : 'Remove 1') +
              tag +
              '</button>',
          ),
        )
        .join('') +
      '</div><p class="hint">' +
      engine.say.cutRule(state.run) +
      '</p>',
    'roomy',
  );
}
/* the shop, in the saloon. Silas on the left with your chamber and the note about what comes next under him; the shelves fill the right, every offer a card;
   along the bottom your posse, the way in to your pouch and your wheel, and the way on. The round's pay is the slip on the top rail, beside your cash.
   A buying step, your chamber, your pouch or your wheel opens in the whole right side with its way back; a Posseman's card opens in the shelves' place */
export function shopScreen() {
  const cleared = state.run.cleared,
    nextRound = state.run.round + 1,
    nextFloor = engine.floorOf(nextRound),
    bossIn = nextFloor * (CFG.house.rounds + 1) - nextRound,
    newFloor = nextFloor !== engine.floorOf(state.run.round);
  if (!state.buying && engine.opened(state.run) >= 0)
    state.buying = { i: engine.opened(state.run), a: {} };
  if (state.buying) state.own = null;
  if (state.buying || (state.card != null && !state.run.offers[state.card])) state.card = null;
  const guideBeat = guiding() ? engine.walk.beat(state.run, ui()) : null;
  const open = state.moving || state.own === 'chamber';
  const under =
    '<div class="under"><button class="chb u" data-a="own" data-v="chamber" aria-label="Your chamber">' +
    cylinderHTML() +
    '</button>' +
    '<div class="ownb u">' +
    ['chamber', 'pouch', 'wheel']
      .map(
        (name) =>
          '<button class="b' +
          ((name === 'chamber' ? open : state.own === name) ? ' on' : '') +
          '" data-a="own" data-v="' +
          name +
          '"><span>Your ' +
          name +
          '</span></button>',
      )
      .join('') +
    '</div>' +
    '<div class="note paper u"><small class="bh">' +
    engine.say
      .bossAhead(bossIn)
      .split(' · ')
      .map((part, j) => (j ? '<i>' + part + '</i>' : part))
      .join(' ') +
    '</small><p>' +
    engine.bossText(engine.bossOf(state.run, nextFloor)) +
    '</p></div></div>';
  if (guideBeat && guideBeat.card)
    return { k: 'scn', cls: 'shp pick', l: under, r: guideCard(guideBeat.card) };
  if (state.buying) return { k: 'scn', cls: 'shp pick', l: under, r: pickerShop() };
  if (open) return { k: 'scn', cls: 'shp', l: under, r: chamberPanel() };
  if (state.own)
    return {
      k: 'scn',
      cls: 'shp',
      l: under,
      r: state.own === 'pouch' ? pouchPanel() : wheelPanel(),
    };
  const posseman = state.posseOpen != null && state.run.posse[state.posseOpen];
  const band =
    '<div class="band"><div class="pz u">' +
    posseRow({
      slots: true,
      cap:
        '<small>' +
        engine.say.posseTitle(state.run) +
        '</small><span class="hint">' +
        (state.run.posse.length ? engine.say.posseOrder() : engine.say.posseEmpty()) +
        '</span>',
    }) +
    (state.run.posse.length >= CFG.posseMax
      ? '<small class="ptab">' + engine.say.posseTitle(state.run) + '</small>'
      : '') +
    '</div>' +
    '<button class="b big u" data-a="round">' +
    (newFloor ? 'On to floor ' + nextFloor : 'Start round ' + nextRound) +
    '</button></div>';
  return {
    k: 'scn',
    cls: 'shp',
    l: under,
    r: posseman
      ? '<div class="seat own cardp u"><div class="oh">' +
        backBtn() +
        '</div>' +
        posseCard() +
        '</div>'
      : '<div class="shop2' +
        (state.run.posse.length >= CFG.posseMax ? ' full' : '') +
        '">' +
        shelfHTML() +
        counterHTML() +
        '</div>',
    foot: band,
  };
}
