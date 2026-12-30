// The chamber, drawn as a revolver's cylinder: the big one (cylinderHTML), the small mark and the line of words by the wheel (miniCylinder, chamberLine),
// its card over the wheel (chamberCard) and the list of what its modifiers do (modLegend). pickOk asks the rules whether the offer being bought can take a pick.

import engine from '../engine.js';
import { CFG, state } from './state.js';
import { modColor } from './pieces.js';

/* a slot's modifiers as dots, one per modifier */
const modDots = (slot) =>
  '<span class="fin">' +
  slot.mods.map((mod) => '<i style="background:' + modColor(mod.id) + '"></i>').join('') +
  '</span>';
export const modDot = (mod) => '<i class="dot" style="background:' + modColor(mod.id) + '"></i>';
/* the chamber, drawn as a revolver cylinder seen from behind: its slots in a ring, the one that fires next at the top under the hammer.
   mode: 'pick' each slot with room is a button for a shop pick, 'act' each slot is a button for the character's action, 'to' a slot to move a modifier to.
   upSlot: the slot to show at the top (default: the one that fires next). options.fired: that slot has just fired, so it carries no "next" tag. options.turn: the cylinder turns into place. options.flat: slots show the Mult a boss holds them to */
function cylinderBody(slotCount) {
  let svg =
    '<svg class="cylb" viewBox="-50 -50 100 100" aria-hidden="true"><defs><radialGradient id="cylG" cx="36%" cy="28%" r="85%"><stop offset="0" stop-color="#9a9ca8"/><stop offset=".5" stop-color="#51535e"/><stop offset="1" stop-color="#22232a"/></radialGradient><clipPath id="cylC"><circle r="49"/></clipPath></defs><circle r="49" fill="url(#cylG)" stroke="#0c0a0d" stroke-width="1.6"/><g clip-path="url(#cylC)">';
  for (let i = 0; i < slotCount; i++) {
    const angle = ((i + 0.5) * 2 * Math.PI) / slotCount;
    svg +=
      '<circle cx="' +
      (54 * Math.sin(angle)).toFixed(1) +
      '" cy="' +
      (-54 * Math.cos(angle)).toFixed(1) +
      '" r="10.5" fill="#0c0a0d" fill-opacity=".72"/>';
  }
  return (
    svg +
    '</g><circle r="47.4" fill="none" stroke="#fff" stroke-opacity=".16"/><circle r="9.5" fill="#2a2b33" stroke="#0c0a0d"/><circle r="4.2" fill="#dcaa48" stroke="#0c0a0d" stroke-width=".8"/></svg>'
  );
}
export function cylinderHTML(mode, upSlot, options) {
  options = options || {};
  const flat =
      options.flat != null
        ? options.flat
        : state.run.phase === 'place' &&
          engine.bossNow(state.run) &&
          engine.BOSSES[engine.bossNow(state.run)].flat,
    slotCount = state.run.chamber.length,
    top = upSlot == null ? state.run.slot : upSlot,
    live = state.run.phase !== 'over' && !options.fired;
  return (
    '<div class="cyl' +
    (mode === 'pick' || mode === 'to' ? ' xl' : '') +
    (options.turn ? ' turn' : '') +
    (options.fire ? ' fire' : '') +
    '"><div class="ring">' +
    cylinderBody(slotCount) +
    state.run.chamber
      .map((slot, index) => {
        const face = '<b>x' + engine.slotMult(state.run, index, !!flat) + '</b>' + modDots(slot),
          isUp = index === top,
          full = engine.slotRoom(state.run, index) <= 0,
          style = ' style="--a:' + ((index - top) * 360) / slotCount + 'deg"',
          slotNumber = '<i class="sn"' + style + '>' + (index + 1) + '</i>';
        if (mode === 'pick' || mode === 'to') {
          const ok = mode === 'to' ? !full && index !== state.moving.from : pickOk({ s: index });
          return (
            '<button class="slot" data-a="' +
            (mode === 'to' ? 'moveto' : 'pick') +
            '" data-k="s" data-v="' +
            index +
            '"' +
            style +
            (ok ? '' : ' disabled') +
            '>' +
            face +
            (full ? '<small>full</small>' : '') +
            '</button>' +
            slotNumber
          );
        }
        if (mode === 'act')
          return (
            '<button class="slot' +
            (isUp ? ' up' : '') +
            '" data-a="act" data-v="' +
            index +
            '"' +
            style +
            (isUp ? ' disabled' : '') +
            '>' +
            face +
            '</button>' +
            slotNumber
          );
        return (
          '<div class="slot' +
          (isUp && state.run.phase !== 'over' ? ' up' : '') +
          '"' +
          style +
          '>' +
          face +
          '</div>' +
          slotNumber
        );
      })
      .join('') +
    '</div>' +
    (live && mode !== 'pick' && mode !== 'to'
      ? '<em class="nx">' + engine.say.slotTag(state.run.phase === 'place') + '</em>'
      : '') +
    '</div>'
  );
}
/* the chamber as a small mark: its slots in a ring, the one that fires on this spin lit at the top, and a dot in each slot that carries a modifier */
function miniCylinder(top, turn) {
  const slotCount = state.run.chamber.length;
  let svg =
    '<svg class="mcyl' +
    (turn ? ' turn' : '') +
    '" viewBox="-20 -20 40 40" aria-hidden="true"><circle r="19" fill="#565862" stroke="#0c0a0d" stroke-width="1.5"/><circle r="17.5" fill="none" stroke="#fff" stroke-opacity=".2"/>';
  for (let index = 0; index < slotCount; index++) {
    const angle = (index * 2 * Math.PI) / slotCount,
      x = (11.6 * Math.sin(angle)).toFixed(1),
      y = (-11.6 * Math.cos(angle)).toFixed(1),
      mod = state.run.chamber[(top + index) % slotCount].mods[0];
    svg +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="4.6" fill="' +
      (index ? '#0c0a0d' : '#4a3414') +
      '" stroke="' +
      (index ? '#a07628' : '#ffe394') +
      '" stroke-width="' +
      (index ? 1 : 1.7) +
      '"/>' +
      (mod
        ? '<circle cx="' + x + '" cy="' + y + '" r="2.1" fill="' + modColor(mod.id) + '"/>'
        : '');
  }
  return svg + '<circle r="2.6" fill="#dcaa48" stroke="#0c0a0d" stroke-width=".7"/></svg>';
}
/* the slot that fires on this spin, in words (engine.slotNow): its number, the Mult it fires with, and what each kind of modifier on it does, each behind its dot. An empty slot says so.
   It sits over the wheel the whole time you bet. A tap shows the whole chamber over the wheel (chamberCard). While the character's slot action can be used it is rimmed in white, like a slot that can be tapped: the action is done on the card.
   options.slot: the slot to tell of, while the ball rolls (the one that fired); it is not a button then */
export function chamberLine(options) {
  options = options || {};
  const roll = options.slot != null,
    top = roll ? options.slot : state.run.slot,
    slotNow = engine.slotNow(state.run, top, !!options.flat),
    tag = roll ? 'div' : 'button';
  return (
    '<' +
    tag +
    ' class="cham' +
    (roll ? '' : ' u') +
    (options.open ? ' on' : '') +
    (options.act === 'slot' ? ' act' : '') +
    '"' +
    (roll ? '' : ' data-a="cham"') +
    '>' +
    miniCylinder(top, !roll && state.turned) +
    '<span><b class="sg">' +
    engine.say.slotHead(slotNow.slot) +
    '</b> · <span class="sg m">' +
    (slotNow.flat
      ? ''
      : slotNow.mods
          .filter((mod) => !mod.text)
          .map(modDot)
          .join('')) +
    (slotNow.flat ? engine.say.slotMultFlat(slotNow.mult) : engine.say.slotMult(slotNow.mult)) +
    '</span>' +
    (slotNow.bare
      ? ' · <span class="sg">' + engine.say.slotBare() + '</span>'
      : slotNow.mods
          .filter((mod) => mod.text)
          .map((mod) => ' · <span class="sg">' + modDot(mod) + mod.text + '</span>')
          .join('')) +
    '</span></' +
    tag +
    '>'
  );
}
/* the whole chamber, over the wheel: the cylinder with every slot's Mult and modifiers, and what each modifier in it does */
export function chamberCard(act, fresh) {
  return (
    '<div class="chcard u' +
    (fresh ? ' in' : '') +
    '">' +
    cylinderHTML(act === 'slot' ? 'act' : null, null, { turn: state.turned }) +
    (act === 'slot' ? '<p class="hint gold">' + engine.say.actSlot() + '</p>' : '') +
    modLegend() +
    '</div>'
  );
}
/* what each modifier in the chamber does, one line each, for the modifiers in play */
export function modLegend() {
  const seen = {},
    rows = [];
  state.run.chamber.forEach((slot) =>
    slot.mods.forEach((mod) => {
      if (!seen[mod.id]) {
        seen[mod.id] = 1;
        rows.push(modDot(mod) + ' <b>' + CFG.mods[mod.id].name + ':</b> ' + engine.modText(mod.id));
      }
    }),
  );
  return rows.length ? '<div class="hint">' + rows.join('<br>') + '</div>' : '';
}
/* would the offer being bought take this pick? Asked of the engine, so the page never decides what fits */
const pickOk = (more) => {
  const offer = state.run.offers[state.buying.i];
  return engine.OFFERS[offer.cat].ok(state.run, offer, Object.assign({}, state.buying.a, more));
};
