// Small pieces many screens draw with: how a number is written, the colors of pocket bonuses, modifiers, chips and rarities, a pocket as a tile, the Score gauge,
// the Posse as a row of posters, a Posseman's card, and the pouch as rows of chips. fitNames squeezes a poster's name that is too wide.

import engine from '../engine.js';
import { CFG, app, state } from './state.js';

export const formatNumber = (value) => value.toLocaleString('en-US');
/* colors come from CFG: each pocket kind and each chamber modifier carries its own, so the page names none of them. Score, Mult and cash are the three pocket kinds */
export const kindColor = (kind) => CFG.kinds[kind].color,
  modColor = (modId) => (CFG.mods[modId] && CFG.mods[modId].color) || '#fff';
/* a chip's color: one per bet type, by its place in CFG.types (layout, not a rule: a new bet type takes the next color). [body, edge marks] */
const CHIPK = [
  ['#efe4c6', '#8a2f2a'],
  ['#3f93c2', '#f2e6cb'],
  ['#56a868', '#f2e6cb'],
  ['#e0912f', '#2c1a10'],
  ['#cf5b83', '#f2e6cb'],
  ['#9a66c9', '#f2e6cb'],
  ['#8fa0b5', '#2c1a10'],
  ['#2b2b33', '#dcaa48'],
];
export const chipColor = (type) =>
    CHIPK[Math.max(0, Object.keys(CFG.types).indexOf(type)) % CHIPK.length],
  chipVar = (type) =>
    '--ck:' + chipColor(type)[0] + ';--ci:' + chipColor(type)[1] + ';--c:' + chipColor(type)[0];
/* a pocket's bonuses: which kinds it carries */
export const pocketKinds = (pocket) => Object.keys(CFG.kinds).filter((kind) => pocket[kind]);
const plus = (text) => (text[0] === '+' ? text : '+' + text);
const capitalize = (text) => text[0].toUpperCase() + text.slice(1);
/* a number button's color: red, black, or the house's green for a zero */
export const numClass = (num) =>
  engine.isZero(num)
    ? 'nb" style="background:' + CFG.zeros.color
    : 'nb ' + (engine.REDS.has(num) ? 'rd' : 'bk');
export const kindLabel = (pocket) =>
  pocketKinds(pocket)
    .map((kind) => '<span class="k-' + kind + '">' + engine.kindSay(kind, pocket[kind]) + '</span>')
    .join(' ');
/* a pocket as a small tile: its number on its color, framed in its first bonus's color */
export const pocketTile = (pocket, more) =>
  '<span class="ptile' +
  (pocket.red ? ' rd' : '') +
  '" style="' +
  (engine.isZero(pocket.num) ? 'background:' + CFG.zeros.color + ';' : '') +
  (pocketKinds(pocket).length ? 'border-color:' + kindColor(pocketKinds(pocket)[0]) : '') +
  '"><b>' +
  pocket.num +
  '</b>' +
  (more || '') +
  '</span>';
/* a wheel's bonus pockets as tiles under it, for a wheel drawn too small to read the bonuses on */
export const pocketTiles = () => {
  const bonusPockets = state.run.wheel.filter((pocket) => pocketKinds(pocket).length);
  return bonusPockets.length
    ? '<div class="ptiles">' +
        bonusPockets
          .map((pocket) => pocketTile(pocket, '<small>' + kindLabel(pocket) + '</small>'))
          .join('') +
        '</div>'
    : '';
};
/* the Score gauge: how far this round's Score is toward its target, and the target at its end. It fills in the Score color and turns green when the target is reached */
const targetSVG = (done) =>
  '<svg class="tgt" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="11" fill="' +
  (done ? '#2b7d3c' : '#f2e6cb') +
  '" stroke="#120a10" stroke-width="1.5"/>' +
  (done
    ? '<path d="M-5.5 0L-1.5 4.5L6 -4.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<circle r="7.2" fill="#b0262c"/><circle r="4" fill="#f2e6cb"/><circle r="1.6" fill="#b0262c"/>') +
  '</svg>';
export const barIn = (score, target) =>
  '<div class="bar' +
  (score >= target ? ' done' : '') +
  '" style="--p:' +
  Math.min(1, score / target) +
  '"><i></i><span>' +
  formatNumber(score) +
  ' of ' +
  formatNumber(target) +
  '</span></div>' +
  targetSVG(score >= target);
export function bar() {
  return barIn(state.roll ? state.roll.score : state.run.score, engine.target(state.run));
}
/* rarity shows by color: the label above an item's name, and the band across a Posseman's poster */
export const rarityColor = (rarity) => (CFG.rarity[rarity] || CFG.rarity.common).color,
  rarityTag = (rarity) =>
    '<small class="rar" style="--rc:' +
    rarityColor(rarity) +
    '">' +
    CFG.rarity[rarity].name +
    '</small>',
  rarityLabel = (rarity) => rarityTag(rarity) + '<br>';
/* your Possemen as posters in a row, left to right, each banded in its rarity's color with what it stands at. Tap one to open its card.
   options.slots: also show the empty places. options.cap: the empty places as one cell holding this (the shop's title and hint). options.ids: show these instead (the posse as it was). options.bare: names only, no taps. options.gave: what each added to the spin, by place */
export function posseRow(options) {
  options = options || {};
  const ids = options.ids || state.run.posse.map((posseman) => posseman.id),
    count = options.cap ? ids.length : options.slots ? CFG.posseMax : ids.length;
  if (!count && !options.cap) return '';
  let html =
    '<div class="posse' +
    (options.slots ? ' wrap' : options.in ? '' : ' u') +
    '" style="--pn:' +
    CFG.posseMax +
    '">';
  for (let position = 0; position < count; position++) {
    const id = ids[position];
    if (!id) {
      html += '<div class="pm empty"></div>';
      continue;
    }
    const gave = options.gave && options.gave[position],
      value = options.bare ? '' : engine.posseValue(state.run, position);
    html +=
      '<button class="pm' +
      (state.posseOpen === position && !options.bare ? ' sel' : '') +
      (/^\S{11,}$/.test(CFG.posse[id].name) ? ' lg' : '') +
      '" style="--rc:' +
      rarityColor(CFG.posse[id].rarity) +
      '" data-a="pos" data-k="' +
      position +
      '"' +
      (options.bare ? ' disabled' : '') +
      '><b>' +
      CFG.posse[id].name +
      '</b>' +
      (value ? '<small>' + value + '</small>' : '') +
      (gave ? '<span class="gv">' + gave + '</span>' : '') +
      '</button>';
  }
  return (
    html +
    (options.cap && count < CFG.posseMax
      ? '<div class="pcap" style="grid-column:' + (count + 1) + '/-1">' + options.cap + '</div>'
      : '') +
    '</div>'
  );
}
/* the open Posseman's card, a poster: rarity, name, what it does, what it stands at. In the shop and while placing it can be moved; in the shop it can be sold (two taps) */
export function posseCard(fresh) {
  const posseman = state.posseOpen == null ? null : state.run.posse[state.posseOpen];
  if (!posseman) return '';
  const numbers = CFG.posse[posseman.id],
    value = engine.posseValue(state.run, state.posseOpen),
    can = state.run.phase === 'shop' || state.run.phase === 'place';
  return (
    '<div class="pcard paper' +
    (state.run.phase === 'shop' ? '' : ' u') +
    (fresh ? ' in' : '') +
    '" style="--rc:' +
    rarityColor(numbers.rarity) +
    '">' +
    rarityLabel(numbers.rarity) +
    '<b>' +
    numbers.name +
    '</b><br><small>' +
    engine.posseText(posseman.id) +
    '</small>' +
    (value ? '<br><small class="sv">' + value + '</small>' : '') +
    (can
      ? '<div class="row"><button class="b" data-a="posl"' +
        (state.posseOpen > 0 ? '' : ' disabled') +
        '>◀ Move left</button><button class="b" data-a="posr"' +
        (state.posseOpen < state.run.posse.length - 1 ? '' : ' disabled') +
        '>Move right ▶</button>' +
        (state.run.phase === 'shop'
          ? '<button class="b' +
            (state.posseSell === state.posseOpen ? ' on' : '') +
            '" data-a="possell">' +
            (state.posseSell === state.posseOpen ? 'Sure? · +$' : 'Sell · +$') +
            engine.sellPrice(posseman) +
            '</button>'
          : '') +
        '</div>'
      : '') +
    '</div>'
  );
}
/* the pouch, like chips together: [{ c: one chip of the group, n: how many }], widest bets first */
export const pouchGroups = () => {
  const groups = {};
  state.run.pouch.forEach((chip) => {
    const key = chip.type + '|' + (chip.ability || '');
    (groups[key] = groups[key] || { c: chip, n: 0 }).n++;
  });
  return Object.values(groups).sort(
    (a, b) =>
      CFG.types[b.c.type].covers - CFG.types[a.c.type].covers ||
      (a.c.ability || '').localeCompare(b.c.ability || ''),
  );
};
export const chipRow = (chip, count, button) =>
  '<div class="it"><i class="ic chip" style="' +
  chipVar(chip.type) +
  ';width:20px;height:20px"></i><div style="flex:1"><b>' +
  CFG.types[chip.type].name +
  '</b>' +
  (count > 1 ? ' <b class="gold">x' + count + '</b>' : '') +
  ' <small>pays ' +
  engine.say.odds(CFG.types[chip.type].odds) +
  '</small>' +
  (chip.ability
    ? '<br><small><span class="gold">' +
      CFG.abilities[chip.ability].name +
      ':</span> ' +
      engine.abilityText(chip.ability) +
      '</small>'
    : '') +
  '</div>' +
  (button || '') +
  '</div>';
/* a poster's name with a word wider than the poster is squeezed to fit, never broken, on every screen */
export function fitNames() {
  for (const nameEl of app.querySelectorAll('.pm>b')) {
    const width = nameEl.clientWidth,
      over = nameEl.scrollWidth - width;
    if (width && over > 1) {
      nameEl.style.transform = 'scaleX(' + Math.max(0.72, width / (width + over)) + ')';
      nameEl.style.margin = '0 ' + -over / 2 + 'px';
    }
  }
}
