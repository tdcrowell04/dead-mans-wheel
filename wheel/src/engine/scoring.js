// Scoring: scoreAt works out what one ball on one pocket scores and changes nothing. The preview box (outcomes) and the bots' planning (expect) are built on it,
// so what is shown before a spin is what the spin does.

import { CFG } from './config.js';
import { isZero, sum, fix } from './basics.js';
import { bossNow } from './run.js';
import { covers, betName, bonus } from './bets.js';
import { chances } from './landing.js';
import { abilityOf } from './abilities.js';
import { BOSSES } from './bosses.js';
import { charMult } from './characters.js';
import { actors } from './posse.js';
import { MODS, slotCount, ballsOf } from './chamber.js';
import { table, stakes } from './placing.js';
import { combosOf } from './combos.js';
import { say } from './words.js';

/* What one ball stopping on the wheel pocket at `index` would score, fired from the slot that is up. Changes nothing.
   placed: the chips put down, default the run's; pass another list to try a placement without making it.
   Every chip is a bet: a hit wins, a miss loses. The net, plus bonus Score, never below 0, times Mult.
   Mult: everything that adds is added up first, then everything that multiplies, then a boss cap. What a Posseman adds after Mult comes last. */
export function scoreAt(run, index, placed = run.placed) {
  const pocket = run.wheel[index],
    boss = bossNow(run),
    bossEntry = BOSSES[boss] || {},
    bets = table(run, placed),
    modCounts = slotCount(run, run.slot),
    crew = actors(run);
  const allWin = crew.some((actor) => actor.P.allWin && actor.P.allWin(pocket));
  const hits = [],
    misses = [],
    abilityGain = { mult: 0, cash: 0 };
  for (const bet of bets) {
    const chip = bet.chip,
      stake = stakes(run, chip, crew, boss, bet.where),
      abilityEntry = abilityOf(chip),
      row = {
        id: chip.id,
        type: chip.type,
        where: bet.where,
        ability: chip.ability,
        held: !!bet.held,
      };
    if (allWin || covers(chip.type, bet.where, pocket.num)) {
      hits.push({ ...row, chips: stake.win, wild: !!(abilityEntry && abilityEntry.wild) });
      const gain = abilityEntry && abilityEntry.hit ? abilityEntry.hit() : null;
      if (gain) for (const key in abilityGain) abilityGain[key] += gain[key] || 0;
    } else misses.push({ ...row, chips: -stake.lose });
  }
  const hit = hits.length > 0;
  const won = sum(hits, (hitChip) => hitChip.chips),
    lost = -sum(misses, (modId) => modId.chips);
  // what the slot's modifiers add, one entry per modifier that did something, for the page
  const slotBy = [],
    slot = { mult: 0, chips: 0, cash: 0 };
  let times = 1;
  for (const modId in modCounts) {
    const modEntry = MODS[modId],
      effect = { mod: modId, mult: 0, chips: 0, cash: 0, times: 1 };
    if (modEntry.mult && !bossEntry.flat) effect.mult = modEntry.mult(modCounts[modId]);
    if (modEntry.times && !bossEntry.flat && hit) effect.times = modEntry.times(modCounts[modId]);
    if (modEntry.chips && hit) effect.chips = modEntry.chips(modCounts[modId]);
    if (modEntry.cash && hit) effect.cash = modEntry.cash(modCounts[modId]);
    if (effect.mult || effect.chips || effect.cash || effect.times !== 1) slotBy.push(effect);
    slot.mult += effect.mult;
    slot.chips += effect.chips;
    slot.cash += effect.cash;
    times += effect.times - 1; // times modifiers add: x2 and x2 make x3
  }
  const combos = combosOf(hits, run, crew),
    comboMult = sum(combos, (combo) => combo.mult);
  // what each Posseman adds to this ball, one entry per Posseman that did something, for the page. k: its place in the posse
  const ball = { R: run, p: pocket, bets, hits, misses, hit, combos },
    posseBy = [],
    posse = { score: 0, mult: 0, times: 1, after: 0, floor: 0, floorBy: null };
  const kindTimes = (kind) =>
    crew.reduce((product, actor) => product * (actor.P.kind ? actor.P.kind(kind, actor) : 1), 1);
  for (const actor of crew) {
    const effect = {
      k: actor.k,
      id: actor.id,
      copy: actor.copy,
      score: actor.P.score ? actor.P.score(ball, actor) : 0,
      mult: actor.P.mult ? actor.P.mult(ball, actor) : 0,
      times: actor.P.times ? actor.P.times(ball, actor) : 1,
      after: actor.P.after ? actor.P.after(ball, actor) : 0,
    };
    if (actor.P.floor && actor.P.floor(ball, actor) > posse.floor) {
      posse.floor = actor.P.floor(ball, actor);
      posse.floorBy = actor.id;
    }
    if (effect.score || effect.mult || effect.after || effect.times !== 1) posseBy.push(effect);
    posse.score += effect.score;
    posse.mult += effect.mult;
    posse.times *= effect.times;
    posse.after += effect.after;
  }
  const pocketChips = hit ? bonus(pocket, 'chips') * kindTimes('chips') : 0,
    pocketMult = bonus(pocket, 'mult') * kindTimes('mult'),
    pocketCash = hit ? bonus(pocket, 'cash') * kindTimes('cash') : 0;
  const net = won - lost + pocketChips + slot.chips + posse.score,
    chips = Math.max(0, posse.floor, net); // a losing net scores 0: a spin never lowers your score
  const baseMult = CFG.chamber.baseMult,
    heroMult = charMult(run);
  let mult = fix(
    (baseMult +
      slot.mult +
      pocketMult +
      comboMult +
      (hit ? abilityGain.mult : 0) +
      heroMult +
      posse.mult) *
      times *
      posse.times,
  );
  const distinct = new Set(bets.map((bet) => bet.chip.type + ':' + bet.where)).size;
  const cap = bossEntry.cap ? bossEntry.cap(distinct) : null,
    capped = cap != null && mult > cap;
  if (capped) mult = cap;
  return {
    pocket: { ...pocket },
    index: index,
    slot: run.slot,
    boss,
    hits,
    misses,
    won,
    lost,
    net,
    chips,
    floorBy: chips > Math.max(0, net) ? posse.floorBy : null, // floorBy: the Posseman that lifted the Score to its least
    pocketChips,
    pocketMult,
    pocketCash,
    slotBy,
    slotChips: slot.chips,
    slotMult: baseMult + slot.mult,
    times,
    combos,
    comboMult,
    abilityMult: hit ? abilityGain.mult : 0,
    abilityCash: hit ? abilityGain.cash : 0,
    heroMult,
    cap: capped ? cap : null,
    posseBy,
    posseScore: posse.score,
    posseMult: posse.mult,
    posseTimes: fix(posse.times),
    after: posse.after,
    mult,
    total: Math.round(chips * mult) + posse.after,
    cash: hit ? pocketCash + slot.cash + abilityGain.cash : 0,
  };
}
/* what a placement can bring from one ball: every distinct result with its chance, best first. Through scoreAt and chances. Changes nothing.
   A row is one result: the bets that hit (hits, bet names), any bonus pocket that changed the score (kinds), the pockets it covers (pockets).
   Past `most` scoring rows the smallest are merged into one row with a range (other: true). Then one row for hits that cancel out (cancel: true),
   then one row for everything missing (none). Both score nothing. A pocket the ball cannot land on is in no row */
export function outcomes(run, placed = run.placed, most = 4, ballIndex = 0) {
  const groups = {},
    pocketChances = chances(run, placed, ballIndex);
  run.wheel.forEach((pocket, index) => {
    if (!pocketChances[index]) return;
    const scored = scoreAt(run, index, placed),
      hits = [...new Set(scored.hits.map((hit) => betName(hit.type, hit.where)))];
    const kinds = scored.total
      ? Object.keys(CFG.kinds).filter((kind) =>
          kind === 'mult' ? scored.pocketMult : kind === 'chips' ? scored.pocketChips : 0,
        )
      : [];
    const key = scored.total
      ? scored.chips +
        'x' +
        scored.mult +
        '+' +
        scored.after +
        '|' +
        hits.join('+') +
        '|' +
        kinds.join('+')
      : hits.length
        ? 'cancel'
        : 'none';
    const group =
      groups[key] ||
      (groups[key] = {
        n: 0,
        c: 0,
        hits,
        kinds,
        combos: scored.total ? scored.combos.map((combo) => combo.id) : [],
        pockets: [],
        sets: [],
        chips: [scored.total ? scored.chips : 0, scored.total ? scored.chips : 0],
        mult: [scored.mult, scored.mult],
        after: [scored.total ? scored.after : 0, scored.total ? scored.after : 0],
        total: [scored.total, scored.total],
      });
    group.n++;
    group.c += pocketChances[index];
    group.pockets.push(index);
    if (key === 'cancel' && !group.sets.some((names) => names.join('+') === hits.join('+')))
      group.sets.push(hits);
  });
  const span = (first, second, key) => [
    Math.min(first[key][0], second[key][0]),
    Math.max(first[key][1], second[key][1]),
  ];
  const merge = (first, second) => ({
    n: first.n + second.n,
    c: first.c + second.c,
    hits: [],
    kinds: [],
    combos: [],
    other: true,
    pockets: first.pockets.concat(second.pockets),
    chips: span(first, second, 'chips'),
    mult: span(first, second, 'mult'),
    after: span(first, second, 'after'),
    total: span(first, second, 'total'),
  });
  const cancel = groups.cancel,
    none = groups.none;
  delete groups.cancel;
  delete groups.none;
  let rows = Object.values(groups).sort((a, b) => b.total[1] - a.total[1] || b.n - a.n);
  if (rows.length > most) rows = rows.slice(0, most - 1).concat(rows.slice(most - 1).reduce(merge));
  if (cancel) rows.push({ ...cancel, chips: [0, 0], none: true, cancel: true });
  if (none) rows.push({ ...none, chips: [0, 0], none: true });
  return rows.map((group) => {
    const zero = group.pockets.every((i) => isZero(run.wheel[i].num)),
      row = { ...group, zero, pct: Math.round(100 * group.c) };
    return { ...row, say: say.outcome(row) };
  });
}
/* the average score of a placement: every ball the spin fires, over every pocket through scoreAt, by each pocket's chance. For the bots; changes nothing */
export function expect(run, placed = run.placed) {
  const totals = run.wheel.map((pocket, i) => scoreAt(run, i, placed).total),
    ballCount = ballsOf(run, run.slot);
  let out = 0;
  for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
    const pocketChances = chances(run, placed, ballIndex);
    out += sum(
      totals.map((total, i) => total * pocketChances[i]),
      (value) => value,
    );
  }
  return out;
}
/* the most Mult a placement's combos can add on one pocket, through scoreAt. Changes nothing */
export const bestCombo = (run, placed = run.placed) =>
  run.wheel.reduce(
    (best, pocket, i) => {
      const scored = scoreAt(run, i, placed);
      return scored.comboMult > best.comboMult ? scored : best;
    },
    { comboMult: 0, combos: [] },
  ).combos;
