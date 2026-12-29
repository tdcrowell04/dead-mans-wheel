// Combos: which combos the bets on the table make on a pocket (combosOf), and the previews the betting screen shows before the spin.
// A combo's shape, name and Mult are in CFG.combos.

import { CFG } from './config.js';
import { covers, spots } from './bets.js';
import { abilityOf } from './abilities.js';
import { actors } from './posse.js';
import { room, table } from './placing.js';

/* a combo's shape in this run: CFG.combos, with what your Possemen change about it. No run: the plain shape */
export function comboDef(run, id, crew) {
  let comboEntry = CFG.combos[id];
  if (run)
    for (const actor of crew || actors(run)) {
      const change = actor.P.combo && actor.P.combo(id, actor);
      if (change) comboEntry = { ...comboEntry, ...change };
    }
  return comboEntry;
}
/* the combos a set of hitting bets makes, biggest first. Each chip counts toward one combo.
   A hit marked wild stands in for any bet type a combo still needs; a chip of the right type is used first. A Stack still needs its chips on one bet */
export function combosOf(hits, run, crew) {
  if (hits.length < 1) return [];
  const free = hits.slice(),
    out = [];
  const take = (comboEntry) => {
    if (comboEntry.same) {
      for (const hit of free) {
        const group = free.filter((other) => other.type === hit.type && other.where === hit.where);
        if (group.length >= comboEntry.same) return group.slice(0, comboEntry.same);
      }
      return null;
    }
    const got = comboEntry.needs.map(() => null);
    comboEntry.needs.forEach((type, index) => {
      got[index] =
        free.find((hit) => hit.type === type && !hit.wild && !got.includes(hit)) ||
        free.find((hit) => hit.type === type && !got.includes(hit)) ||
        null;
    });
    for (let index = 0; index < got.length; index++)
      if (!got[index]) {
        got[index] = free.find((hit) => hit.wild && !got.includes(hit)) || null;
        if (!got[index]) return null;
      }
    return got;
  };
  for (const id of Object.keys(CFG.combos).sort(
    (a, b) => CFG.combos[b].mult - CFG.combos[a].mult,
  )) {
    const comboEntry = comboDef(run, id, crew);
    for (let got = take(comboEntry); got; got = take(comboEntry)) {
      for (const hit of got) free.splice(free.indexOf(hit), 1);
      out.push({ id, mult: comboEntry.mult });
    }
  }
  return out;
}

const isWild = (chip) => !!(abilityOf(chip) || {}).wild;
/* the combos the chips down make if the ball stops on each pocket: one list of combo ids per wheel pocket, biggest first. Light: only which bets cover it */
export function combosAt(run, placed = run.placed) {
  const bets = table(run, placed);
  return run.wheel.map((pocket) =>
    combosOf(
      bets
        .filter((bet) => covers(bet.chip.type, bet.where, pocket.num))
        .map((bet) => ({ type: bet.chip.type, where: bet.where, wild: isWild(bet.chip) })),
      run,
    ).map((combo) => combo.id),
  );
}
/* how many of each combo the chips down can make on their best pocket: { id: count } */
export function combosCan(run, placed = run.placed) {
  const best = {};
  for (const ids of combosAt(run, placed)) {
    const got = {};
    for (const id of ids) got[id] = (got[id] || 0) + 1;
    for (const id in got) best[id] = Math.max(best[id] || 0, got[id]);
  }
  return best;
}
/* the combos a run can make with the chips it owns (pouch and hand), in CFG order. A wild chip can stand in for one missing bet type. For the combo strip */
export const combosOwned = (run) => {
  const all = run.pouch.concat(run.hand),
    ownedTypes = new Set(all.map((chip) => chip.type)),
    wild = new Set(all.filter(isWild).map((chip) => chip.id)).size;
  return Object.keys(CFG.combos).filter(
    (comboId) =>
      !CFG.combos[comboId].needs ||
      CFG.combos[comboId].needs.filter((type) => !ownedTypes.has(type)).length <= wild,
  );
};
/* the combos putting this chip on this spot would add: [combo id]. Through combosCan */
export function comboGain(run, id, where, placed = run.placed, before = combosCan(run, placed)) {
  const after = combosCan(run, placed.concat([{ id, where }]));
  return Object.keys(after)
    .filter((comboId) => after[comboId] > (before[comboId] || 0))
    .sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult);
}
/* combos one more chip from your hand could make: [{ id, type, where }], biggest first, one per combo. where is set only when one spot does it (a Stack) */
export function comboHints(run) {
  if (room(run) <= 0) return [];
  const before = combosCan(run),
    seen = {},
    out = [];
  for (const chip of run.hand) {
    if (run.placed.some((placement) => placement.id === chip.id)) continue;
    for (const where of spots(chip.type))
      for (const comboId of comboGain(run, chip.id, where, run.placed, before))
        (seen[comboId] = seen[comboId] || []).push({ type: chip.type, where: where });
  }
  for (const comboId of Object.keys(seen).sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult)) {
    const ways = seen[comboId],
      types = [...new Set(ways.map((way) => way.type))],
      wheres = [...new Set(ways.map((way) => way.type + ':' + way.where))];
    out.push({ id: comboId, type: types[0], where: wheres.length === 1 ? ways[0].where : null });
  }
  return out;
}
