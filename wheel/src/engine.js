/* Base roulette builder: the rules of one run. Shared by the page, the bots and the tests. Every number lives in CFG.
   The loop: draw 5 chips, place up to 3, spin. Chips that hit pool their Chips (plus a Chips pocket).
   The chamber slot that fires gives the Mult (plus a Mult pocket). One sum, one multiply.
   Each slot holds a ball. A ball's finishes leave something on the pocket it lands in, for the rest of the run. */
const RB = (() => {
  const CFG = {
    hand: 5, // chips drawn each spin
    place: 3, // most you may place
    spins: 7, // spins in a round
    targets: [35, 50, 75, 110, 170, 260, 400, 600], // score needed each round. Placeholder: set after playtests of the limited shop
    cash: { start: 4, perRound: 10, perSpare: 1 }, // paid for clearing a round, plus $1 for each spin you did not need
    // The stake behind every spin. A bet pays 36 times the stake across the numbers it covers (360), split like the stake.
    // A chip that misses takes its share of the stake out of the pile, but only when something hit: a chip on its own never loses anything.
    stake: 10,
    // Chips hitting together: every chip that hits after the first adds this much Mult to the spin. Only overlapping bets can hit together.
    combo: 1,
    // Bet types. covers = how many numbers. pays = Chips when it hits, before the split. Narrow bets pay more.
    // A bet covers a block of `covers` numbers in a row (1 to 12, 13 to 24...), or with by: 'color' every red or every black number.
    types: {
      color: { name: 'Color', covers: 18, pays: 20, cost: 2, by: 'color' },
      dozen: { name: 'Dozen', covers: 12, pays: 30, cost: 3 },
      line: { name: 'Line', covers: 6, pays: 60, cost: 4 },
      street: { name: 'Street', covers: 3, pays: 120, cost: 5 },
      straight: { name: 'Straight', covers: 1, pays: 360, cost: 6, zeros: true }, // zeros: this bet can also go on 0 or 00
    },
    // The house's pockets, 0 and 00. Bets pay as if they were not there, so they are the house's edge.
    // Only a bet type with zeros: true can go on one, and a chip there pays `pays` times its Chips when the ball lands on it.
    // Land on a zero with no chip on it and every chip on the table is locked: it stays down for the next spin, takes a place, and scores nothing.
    // Nothing sticks to a zero: a finish's land hook leaves nothing there, and no pocket can replace one.
    zeros: { pays: 1.5, color: '#1e6b3c' },
    pouch: ['color', 'color', 'color', 'color', 'color', 'dozen', 'dozen', 'dozen', 'line', 'line'], // what you start with
    upgrade: 0.5, // each chip level adds this share of its base pay
    // The shop has shelves. Each visit fills each shelf with random offers of the types that belong to it.
    // New offers (reroll) refreshes the main shelf only.
    shelves: { main: 3, chamber: 2, packs: 2 },
    shop: { reroll: 1, minPouch: 5 },
    // Rarity is how much control you get. Rare odds grow each round.
    // Chances are per offer, and every offer type that has tiers rolls them the same way.
    tiers: { uncommonChance: 0.07, rareBase: 0.01, rarePerRound: 0.005 },
    // Numbers for each shop offer. What each offer does lives in OFFERS below, its numbers live here.
    // pocket common: a set number, maybe with a kind. uncommon: pick the number from a range. rare: pick the number and the kind.
    offers: {
      pocket: { shelf: 'main', weight: 5, cost: { plain: 2, kind: 3, uncommon: 4, rare: 6 }, kindChance: 0.5, rangeSize: 6 },
      chip: { shelf: 'main', weight: 2, uncommonCovers: 3 }, // costs the chip type's cost; narrow chips (covers this many or fewer) only come as uncommon
      upgrade: { shelf: 'main', weight: 1, cost: 3, most: 1 }, // +1 level on a chip you pick
      slot: { shelf: 'chamber', weight: 1, cost: 3, rareCost: 5, add: 2, rareAdd: 4 }, // Mult on a chamber slot you pick
      cut: { shelf: 'main', weight: 1, cost: 2, most: 1 }, // take a chip out of your pouch. most: how many can sit on one shelf
      pack: { shelf: 'packs', weight: 1, cost: 4, choices: 3 }, // a ball finish pack: pick one of `choices` finishes, then the ball it goes on
    },
    // The chamber: six slots fire in order, one per spin, and keep turning across rounds.
    // Each slot is an object ({ mult }), read through slotMult, so a later upgrade can give a slot its own rules.
    // Six slots against seven spins means each round starts on a different slot.
    chamber: { slots: 6, start: 1 },
    balls: { maxFinishes: 3 }, // one ball per slot; finishes stack on a ball up to this many
    // Ball finishes. What each does lives in FINISHES below, its numbers (and its color on the page) live here.
    finishes: {
      gold: { name: 'Gold', color: '#e6b450', cash: 2 }, // pays this much cash on the spin, if a chip hits
      carved: { name: 'Carved', color: '#c9895a', mult: 2 }, // adds Mult on the spin, if a chip hits
      silver: { name: 'Silver', color: '#cfd6dc', chips: 10 }, // adds Chips on the spin, if a chip hits
      bounce: { name: 'Bounce', color: '#b58be0' }, // if none of your chips hit, the ball rolls once more
    },
    // Pocket bonuses. A pocket can carry any mix of them; they add up.
    // mult: adds Mult when the ball lands there. chips: adds Chips, only if one of your chips hit. cash: pays $, also only if one of your chips hit.
    kinds: {
      mult: { name: 'Mult', color: '#9be15d', add: 2, say: (n) => '+' + n + ' Mult', when: 'when the ball lands there' },
      chips: { name: 'Chips', color: '#6fb7e9', add: 30, say: (n) => '+' + n + ' Chips', when: 'when the ball lands there, if any of your chips hit' },
      cash: { name: 'Cash', color: '#e6b450', add: 2, say: (n) => '$' + n, when: 'when the ball lands there, if any of your chips hit' },
    },
  };
  // American (double zero) wheel order: 1 to 36 plus the house's 0 and 00. The wheel never grows: a bought pocket replaces a number.
  const ORDER = ['0', 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  const ZEROS = ['0', '00'];
  /* is this one of the house's pockets? Zeros are named by text ('0', '00'); every other pocket by its number */
  const isZero = (num) => ZEROS.includes(num);
  const NUMS = ORDER.filter((n) => !isZero(n)).sort((a, b) => a - b); // the numbers, 1 to 36: what bets are laid out on
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const SAVE_V = 6; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
  let rnd = Math.random;
  const setRandom = (f) => (rnd = f);
  /* a seeded random stream (mulberry32): same seed, same numbers. The bots and the golden run use it; play uses Math.random */
  const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const chip = (type, id) => ({ id, type, level: 0 });
  /* a pocket: its number, color, and the bonuses it carries (Mult, Chips, cash), all of which add up */
  const pocket = (num) => ({ num, red: REDS.has(num), mult: 0, chips: 0, cash: 0 });
  function newRun() {
    const wheel = ORDER.map((num) => pocket(num));
    // every field a run has, declared here. Saves carry the version; the page drops a save from another version
    const R = { v: SAVE_V, wheel, chamber: Array.from({ length: CFG.chamber.slots }, () => ({ mult: CFG.chamber.start })), slot: 0, balls: Array.from({ length: CFG.chamber.slots }, () => ({ finishes: [] })),
      pouch: CFG.pouch.map((t, i) => chip(t, i + 1)), nextId: CFG.pouch.length + 1, draw: [], discard: [], hand: [], placed: [],
      locked: [], cash: CFG.cash.start, round: 1, spinsLeft: CFG.spins, score: 0, phase: 'place', last: null, over: null, cleared: null, offers: null, log: [] };
    R.draw = shuffle(R.pouch.slice());
    deal(R);
    return R;
  }
  /* can this saved run be continued? Only a run saved with this SAVE_V; older ones are refused, never patched up */
  const canLoad = (R) => !!R && typeof R === 'object' && R.v === SAVE_V;
  const target = (R) => CFG.targets[R.round - 1];
  /* the Mult chamber slot i fires with. Everything that needs a slot's Mult reads it here */
  const slotMult = (R, i) => R.chamber[i].mult;
  /* a zero pays more to the chip on it: the Chips a hit on pocket num is multiplied by */
  const zeroMult = (num) => (isZero(num) ? CFG.zeros.pays : 1);
  /* what a chip pays at full strength */
  const worth = (c) => Math.round(CFG.types[c.type].pays * (1 + CFG.upgrade * c.level));
  /* what a chip pays at full strength on a spot: more on a zero */
  const worthOn = (c, where) => Math.round(worth(c) * zeroMult(where));
  /* Where a chip can go, and what it covers, all from CFG.types: a bet type is one entry there.
     where: 'red'/'black' for a by-color bet, else the block's number counted from 1 (Dozen 1..3, Line 1..6, Street 1..12, Straight the number itself) */
  const byColor = (type) => CFG.types[type].by === 'color';
  function covers(type, where, num) {
    if (isZero(num) || isZero(where)) return num === where && !!CFG.types[type].zeros; // only a bet that can go on a zero covers one
    if (byColor(type)) return REDS.has(num) === (where === 'red');
    return Math.ceil(num / CFG.types[type].covers) === where;
  }
  const spots = (type) => (byColor(type) ? ['red', 'black'] : Array.from({ length: Math.floor(NUMS.length / CFG.types[type].covers) }, (_, i) => i + 1).concat(CFG.types[type].zeros ? ZEROS : []));
  function spotName(type, where) {
    if (byColor(type)) return where === 'red' ? 'Red' : 'Black';
    const size = CFG.types[type].covers;
    return size === 1 || isZero(where) ? String(where) : (where - 1) * size + 1 + ' to ' + where * size;
  }
  function deal(R) {
    R.hand = [];
    R.placed = [];
    while (R.hand.length < CFG.hand) {
      if (!R.draw.length) { if (!R.discard.length) break; R.draw = shuffle(R.discard); R.discard = []; }
      R.hand.push(R.draw.pop());
    }
  }
  /* is a chip of this type already on this bet? Two of the same bet would split the stake and score no more than one, so it is refused */
  const sameBet = (R, type, where) => R.placed.some((p) => { const o = R.hand.find((x) => x.id === p.id); return o && o.type === type && p.where === where; });
  /* how many more chips may go down this spin: locked chips take a place */
  const room = (R) => CFG.place - R.placed.length - R.locked.length;
  /* put a chip from your hand on a spot */
  function place(R, id, where) {
    const c = R.hand.find((x) => x.id === id);
    if (R.phase !== 'place' || !c || room(R) <= 0 || R.placed.some((p) => p.id === id) || !spots(c.type).includes(where) || sameBet(R, c.type, where)) return false;
    R.placed.push({ id, where });
    return true;
  }
  function unplace(R, id) {
    const i = R.placed.findIndex((p) => p.id === id);
    if (R.phase !== 'place' || i < 0) return false;
    R.placed.splice(i, 1);
    return true;
  }
  /* Every chip you put down splits the stake: each pays worth / (chips placed). Mult is never split. n: chips placed, default the run's */
  const paysNow = (R, c, n = R.placed.length) => Math.round(worth(c) / Math.max(1, n));
  /* each chip's share of the stake when n chips are down: what a chip that misses takes out of the pile */
  const stakeShare = (n) => Math.round(CFG.stake / Math.max(1, n));
  /* the wheel pockets a bet covers */
  const covered = (R, type, where) => R.wheel.filter((p) => covers(type, where, p.num));
  /* the live odds of a bet on the wheel as it is now: pockets covered, chance in %, and the best bonus of each kind among them.
     The only place an odds figure is worked out: the page shows it, the bots read it */
  function odds(R, type, where) {
    const hit = covered(R, type, where), top = {};
    for (const p of hit) for (const k of KINDS()) if (p[k]) top[k] = Math.max(top[k] || 0, p[k]);
    return { n: hit.length, pct: Math.round((100 * hit.length) / R.wheel.length), top };
  }
  /* what a pocket adds of one kind */
  const bonus = (p, kind) => p[kind] || 0;
  const KINDS = () => Object.keys(CFG.kinds);
  /* Every ball finish, in one place: its text, and what it does. Core spin code never names a finish.
     chips(R, n): share of bet Chips this ball keeps (no finish uses it today). now(R, n): what it adds to the spin ({ chips, mult, cash }), only if a chip hits.
     land(R, p, n): what it leaves on the pocket it landed in (no finish uses it today). reroll: rolls again on a miss.
     n is how many of this finish the ball carries. */
  const FINISHES = {
    gold: { now: (R, n) => ({ cash: CFG.finishes.gold.cash * n }), text: () => '+$' + CFG.finishes.gold.cash + ' when this ball is fired, if any of your chips hit.' },
    carved: { now: (R, n) => ({ mult: CFG.finishes.carved.mult * n }), text: () => '+' + CFG.finishes.carved.mult + ' Mult when this ball is fired, if any of your chips hit.' },
    silver: { now: (R, n) => ({ chips: CFG.finishes.silver.chips * n }), text: () => '+' + CFG.finishes.silver.chips + ' Chips when this ball is fired, if any of your chips hit.' },
    bounce: { reroll: true, text: () => 'If none of your chips hit, the ball rolls once more. The pocket it bounced off pays nothing.' },
  };
  /* how many of each finish a ball carries, e.g. { gold: 2 } */
  const finishCount = (ball) => ball.finishes.reduce((a, f) => ((a[f] = (a[f] || 0) + 1), a), {});
  /* What the spin would score if the ball stopped on wheel pocket i, fired from the slot that is up. Changes nothing.
     placed: the chips on the table, default the run's; pass another list to try a placement without making it */
  function scoreAt(R, i, placed = R.placed) {
    const p = R.wheel[i], hits = [], misses = [], fc = finishCount(R.balls[R.slot]);
    let keep = 1;
    for (const f in fc) if (FINISHES[f].chips) keep *= FINISHES[f].chips(R, fc[f]);
    for (const pl of placed) {
      const c = R.hand.find((x) => x.id === pl.id) || R.pouch.find((x) => x.id === pl.id);
      if (covers(c.type, pl.where, p.num)) hits.push({ id: c.id, type: c.type, where: pl.where, chips: Math.round(paysNow(R, c, placed.length) * keep * zeroMult(p.num)) });
      else misses.push({ id: c.id, type: c.type, where: pl.where, chips: -stakeShare(placed.length) });
    }
    const betChips = hits.reduce((a, h) => a + h.chips, 0), pocketChips = hits.length ? bonus(p, 'chips') : 0;
    const sm = slotMult(R, R.slot), pocketMult = bonus(p, 'mult');
    const lost = hits.length ? -misses.reduce((a, m) => a + m.chips, 0) : 0; // nothing hit: nothing to take from
    const comboMult = CFG.combo * Math.max(0, hits.length - 1);
    // the ball's finishes pay on this spin, only if a chip hit. ballBy: one entry per finish, for the page
    const ballBy = [], ball = { chips: 0, mult: 0, cash: 0 };
    if (hits.length) for (const f in fc) if (FINISHES[f].now) { const g = FINISHES[f].now(R, fc[f]), e = { finish: f, chips: g.chips || 0, mult: g.mult || 0, cash: g.cash || 0 }; ballBy.push(e); for (const k in ball) ball[k] += e[k]; }
    const chips = Math.max(0, betChips + pocketChips + ball.chips - lost), mult = sm + pocketMult + comboMult + ball.mult;
    return { pocket: { ...p }, index: i, slot: R.slot, hits, misses, lost, betChips, pocketChips, ballChips: ball.chips, ballMult: ball.mult, ballCash: ball.cash, ballBy, chips, slotMult: sm, pocketMult, comboMult, mult, total: chips * mult, cash: hits.length ? bonus(p, 'cash') + ball.cash : 0, keep };
  }
  /* the most chips of a placement that can hit on one pocket, through scoreAt. Changes nothing */
  const mostTogether = (R, placed = R.placed) => R.wheel.reduce((a, p, i) => Math.max(a, scoreAt(R, i, placed).hits.length), 0);
  /* what a placement can bring this spin, grouped by how many chips hit: the chance, and the range of Chips and of Mult for each.
     Through scoreAt, so the split, the stake, chips hitting together and pocket bonuses are all counted. Changes nothing */
  function outcomes(R, placed = R.placed) {
    const g = {};
    R.wheel.forEach((p, i) => {
      const s = scoreAt(R, i, placed), k = s.hits.length, o = g[k] || (g[k] = { hits: k, n: 0, chips: [Infinity, 0], mult: [Infinity, 0] });
      o.n++; o.chips = [Math.min(o.chips[0], s.chips), Math.max(o.chips[1], s.chips)]; o.mult = [Math.min(o.mult[0], s.mult), Math.max(o.mult[1], s.mult)];
    });
    return Object.values(g).sort((a, b) => b.hits - a.hits).map((o) => ({ ...o, pct: Math.round((100 * o.n) / R.wheel.length) }));
  }
  /* the average score of a placement over every pocket, one roll, through scoreAt. For the bots; changes nothing */
  const expect = (R, placed = R.placed) => R.wheel.reduce((a, p, i) => a + scoreAt(R, i, placed).total, 0) / R.wheel.length;
  /* What landing on pocket i would leave behind: the finishes of the ball that is up. Nothing sticks to a zero. Changes nothing. */
  function leaves(R, i) {
    if (isZero(R.wheel[i].num)) return { mult: 0, chips: 0, cash: 0 };
    const p = { ...R.wheel[i] }, fc = finishCount(R.balls[R.slot]);
    for (const f in fc) if (FINISHES[f].land) FINISHES[f].land(R, p, fc[f]);
    return { mult: p.mult - R.wheel[i].mult, chips: p.chips - R.wheel[i].chips, cash: p.cash - R.wheel[i].cash };
  }
  /* forced: a pocket index, or a list of them (one per roll), for tests. Locked chips alone can be spun */
  function spin(R, forced) {
    if (R.phase !== 'place' || !(R.placed.length || R.locked.length)) return false;
    const fc = finishCount(R.balls[R.slot]), rolls = 1 + Object.keys(fc).filter((f) => FINISHES[f].reroll).reduce((a, f) => a + fc[f], 0);
    const roll = (k) => (forced == null ? Math.floor(rnd() * R.wheel.length) : Array.isArray(forced) ? forced[Math.min(k, forced.length - 1)] : forced);
    let res = null; const missed = [];
    for (let k = 0; k < rolls; k++) { res = scoreAt(R, roll(k)); if (res.hits.length || k === rolls - 1) break; missed.push(res.pocket.num); }
    res.missed = missed;
    res.left = leaves(R, res.index);
    const p = R.wheel[res.index];
    p.mult += res.left.mult; p.chips += res.left.chips; p.cash += res.left.cash;
    R.score += res.total;
    R.cash += res.cash;
    R.slot = (R.slot + 1) % R.chamber.length;
    R.spinsLeft--;
    // locked chips have served their spin. A zero nobody bet on locks the chips just placed
    const freed = R.locked.map((l) => l.chip);
    R.locked = isZero(res.pocket.num) && !res.hits.length ? R.placed.map((pl) => ({ chip: R.hand.find((x) => x.id === pl.id), where: pl.where })) : [];
    res.locked = R.locked.length;
    R.last = res;
    R.log.push({ round: R.round, spin: CFG.spins - R.spinsLeft, placed: R.placed.map((pl) => { const c = R.hand.find((x) => x.id === pl.id); return CFG.types[c.type].name + ' ' + spotName(c.type, pl.where); }).join(' + '), landed: res.pocket.num, bounced: missed.join(' '), ball: R.balls[res.slot].finishes.join('+'), pocket: KINDS().filter((k) => res.pocket[k]).map((k) => k + res.pocket[k]).join(' '), left: KINDS().filter((k) => res.left[k]).map((k) => k + '+' + res.left[k]).join(' '), slot: res.slot + 1, slotMult: res.slotMult, mult: res.mult, cash: res.cash, chips: res.chips, total: res.total, score: R.score, target: target(R), locked: res.locked, lost: res.lost });
    R.discard.push(...R.hand.filter((c) => !R.locked.some((l) => l.chip.id === c.id)), ...freed);
    R.hand = [];
    R.phase = 'result';
    return res;
  }
  /* after looking at a spin: next spin, the shop, or the end */
  function next(R) {
    if (R.phase !== 'result') return false;
    if (R.score >= target(R)) {
      const pay = CFG.cash.perRound + CFG.cash.perSpare * R.spinsLeft;
      R.cash += pay;
      R.cleared = { round: R.round, score: R.score, target: target(R), pay, spare: R.spinsLeft };
      R.discard.push(...R.locked.map((l) => l.chip)); // the round is over: locked chips come off the table
      R.locked = [];
      if (R.round >= CFG.targets.length) { R.over = 'won'; R.phase = 'over'; return true; }
      R.phase = 'shop';
      R.placed = [];
      R.offers = null;
      stock(R);
      return true;
    }
    if (R.spinsLeft <= 0) { R.over = 'lost'; R.phase = 'over'; return true; }
    R.phase = 'place';
    deal(R);
    return true;
  }
  /* ---------- the shop ---------- */
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const colorName = (n) => (REDS.has(n) ? 'Red' : 'Black');
  /* what a pocket bonus says, e.g. "+2 Mult". n defaults to what one pocket of that kind adds */
  const kindSay = (kind, n) => (kind ? CFG.kinds[kind].say(n == null ? CFG.kinds[kind].add : n) : '');
  /* the full sentence for a pocket kind, e.g. "Mult pocket: +2 Mult when the ball lands there" */
  const kindLine = (kind) => (kind ? CFG.kinds[kind].name + ' pocket: ' + kindSay(kind) + ' ' + CFG.kinds[kind].when : '');
  function tierRoll(R) {
    const x = rnd(), rare = CFG.tiers.rareBase + CFG.tiers.rarePerRound * (R.round - 1);
    return x < rare ? 'rare' : x < rare + CFG.tiers.uncommonChance ? 'uncommon' : 'common';
  }
  /* Every kind of shop offer, in one place: how to roll one, what the player has to pick, what buying it does, and its text.
     asks: the picks needed, in order. 'num' a number from o.nums, 'kind' a pocket kind (or none), 'at' a pocket on the wheel, 'chip' a chip in the pouch, 'slot' a chamber slot.
     Shop code, the page and the bots never name an offer type: a new offer is one entry here plus its numbers in CFG.offers. */
  const OFFERS = {
    pocket: {
      roll(R, o) {
        const P = CFG.offers.pocket;
        o.tier = tierRoll(R);
        if (o.tier === 'common') { o.nums = [pick(NUMS)]; o.kind = rnd() < P.kindChance ? pick(KINDS()) : null; o.cost = o.kind ? P.cost.kind : P.cost.plain; }
        else if (o.tier === 'uncommon') { const k = Math.floor(rnd() * (NUMS.length / P.rangeSize)); o.nums = NUMS.slice(k * P.rangeSize, (k + 1) * P.rangeSize); o.kind = rnd() < P.kindChance ? pick(KINDS()) : null; o.cost = P.cost.uncommon; }
        else { o.nums = NUMS.slice(); o.kind = null; o.wild = true; o.cost = P.cost.rare; }
      },
      asks: (o) => (o.wild ? ['num', 'kind', 'at'] : o.nums.length > 1 ? ['num', 'at'] : ['at']),
      ok: (R, o, a) => o.nums.includes(o.nums.length > 1 ? a.num : o.nums[0]) && !!R.wheel[a.at] && !isZero(R.wheel[a.at].num) && (!o.wild || !a.kind || !!CFG.kinds[a.kind]),
      apply(R, o, a) { const num = o.nums.length > 1 ? a.num : o.nums[0], kind = o.wild ? a.kind || null : o.kind; R.wheel[a.at] = pocket(num); if (kind) R.wheel[a.at][kind] = CFG.kinds[kind].add; },
      // name: what you get. kind: the pocket kind's sentence, if it has one. line: how it goes on the wheel
      text: (o) => o.wild ? { name: 'Wild pocket', kind: '', line: 'You pick its number and bonus, then which of your pockets it replaces.' }
        : o.nums.length > 1 ? { name: 'A pocket from ' + o.nums[0] + ' to ' + o.nums[o.nums.length - 1], kind: kindLine(o.kind), line: 'You pick its number, then which of your pockets it replaces.' }
        : { name: colorName(o.nums[0]) + ' ' + o.nums[0] + ' pocket', kind: kindLine(o.kind), line: 'Puts a ' + colorName(o.nums[0]).toLowerCase() + ' ' + o.nums[0] + ' on your wheel. You pick which pocket it replaces.' },
    },
    chip: {
      roll(R, o) { o.tier = tierRoll(R) === 'common' ? 'common' : 'uncommon'; const narrow = (t) => CFG.types[t].covers <= CFG.offers.chip.uncommonCovers; o.type = pick(Object.keys(CFG.types).filter((t) => narrow(t) === (o.tier === 'uncommon'))); o.cost = CFG.types[o.type].cost; },
      asks: () => [],
      ok: () => true,
      apply(R, o) { R.pouch.push(chip(o.type, R.nextId++)); },
      text: (o) => ({ name: CFG.types[o.type].name + ' chip', kind: '', line: 'Covers ' + CFG.types[o.type].covers + (CFG.types[o.type].covers > 1 ? ' numbers' : ' number') + ' and pays ' + CFG.types[o.type].pays + ' Chips when it hits. Goes in your pouch.' }),
    },
    upgrade: {
      roll(R, o) { o.cost = CFG.offers.upgrade.cost; },
      asks: () => ['chip'],
      ok: (R, o, a) => R.pouch.some((x) => x.id === a.id),
      apply(R, o, a) { R.pouch.find((x) => x.id === a.id).level++; },
      text: () => { const t = CFG.types.color, up = Math.round(t.pays * (1 + CFG.upgrade)); return { name: 'Upgrade a chip', kind: '', line: 'Pick a chip in your pouch. It pays more for the rest of the run (a ' + t.name + ' chip goes from ' + t.pays + ' to ' + up + ').' }; },
    },
    slot: {
      roll(R, o) { const S = CFG.offers.slot; o.tier = tierRoll(R) === 'rare' ? 'rare' : 'common'; o.add = o.tier === 'rare' ? S.rareAdd : S.add; o.cost = o.tier === 'rare' ? S.rareCost : S.cost; },
      asks: () => ['slot'],
      ok: (R, o, a) => a.s >= 0 && a.s < R.chamber.length,
      apply(R, o, a) { R.chamber[a.s].mult += o.add; },
      text: (o) => ({ name: 'Chamber slot +' + o.add + ' Mult', kind: '', line: 'Pick one of your ' + CFG.chamber.slots + ' slots. Its Mult goes up by ' + o.add + ' for the rest of the run.' }),
    },
    pack: {
      opens: true, // you pay to open it, and only then see what's inside (see open)
      canOpen: (R) => R.balls.some((b) => b.finishes.length < CFG.balls.maxFinishes),
      roll(R, o) { const all = Object.keys(FINISHES).filter((f) => CFG.finishes[f]); o.finishes = shuffle(all.slice()).slice(0, CFG.offers.pack.choices); o.cost = CFG.offers.pack.cost; },
      asks: () => ['finish', 'ball'],
      ok: (R, o, a) => o.finishes.includes(a.finish) && !!R.balls[a.ball] && R.balls[a.ball].finishes.length < CFG.balls.maxFinishes,
      apply(R, o, a) { R.balls[a.ball].finishes.push(a.finish); },
      text: (o) => ({ name: 'Ball finish pack', kind: '', line: CFG.offers.pack.choices + ' random finishes inside. Pick one, then pick the ball it goes on. You have to take one. A ball holds up to ' + CFG.balls.maxFinishes + ' finishes, and each one counts, even repeats.' }),
    },
    cut: {
      roll(R, o) { o.cost = CFG.offers.cut.cost; },
      asks: () => ['chip'],
      ok: (R, o, a) => R.pouch.some((x) => x.id === a.id) && R.pouch.length > CFG.shop.minPouch,
      apply(R, o, a) { R.pouch.splice(R.pouch.findIndex((x) => x.id === a.id), 1); },
      text: () => ({ name: 'Cut a chip', kind: '', line: 'Remove a chip from your pouch for good, so your best chips come up more often. Your pouch can\'t go below ' + CFG.shop.minPouch + '.' }),
    },
  };
  /* one random offer for a shelf, from the weights in CFG.offers */
  function makeOffer(R, shelf) {
    const cats = Object.keys(OFFERS).filter((k) => CFG.offers[k] && CFG.offers[k].shelf === shelf), total = cats.reduce((a, k) => a + CFG.offers[k].weight, 0);
    let x = rnd() * total, cat = cats[cats.length - 1];
    for (const k of cats) { if ((x -= CFG.offers[k].weight) < 0) { cat = k; break; } }
    const o = { cat, shelf, tier: 'common', sold: false };
    OFFERS[cat].roll(R, o);
    return o;
  }
  /* fill shelves (all of them, or the ones named). An offer with a `most` in CFG never shows more times than that on one shelf */
  function stock(R, only) {
    const shelves = only || Object.keys(CFG.shelves);
    R.offers = (R.offers || []).filter((o) => !shelves.includes(o.shelf));
    for (const shelf of shelves) {
      const here = () => R.offers.filter((x) => x.shelf === shelf);
      for (let g = 0; here().length < CFG.shelves[shelf] && g < 500; g++) { const o = makeOffer(R, shelf), most = CFG.offers[o.cat].most; if (most && here().filter((x) => x.cat === o.cat).length >= most) continue; R.offers.push(o); }
    }
    const order = Object.keys(CFG.shelves);
    R.offers.sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
  }
  const spend = (R, n) => R.phase === 'shop' && R.cash >= n && ((R.cash -= n), true);
  const asks = (o) => OFFERS[o.cat].asks(o);
  const offerText = (o) => OFFERS[o.cat].text(o);
  /* an offer that opens (a pack) is paid for when it is opened, and only then shows what's inside.
     Once open it stays on the shelf, paid, until it is bought; the round can't start before that. */
  function open(R, i) {
    const o = R.offers && R.offers[i];
    if (!o || o.sold || o.open || !OFFERS[o.cat].opens || !OFFERS[o.cat].canOpen(R) || !spend(R, o.cost)) return false;
    o.open = true;
    return true;
  }
  const opened = (R) => (R.offers || []).findIndex((o) => o.open && !o.sold);
  /* buy offer i with the picks in a ({num, kind, at, id, s, finish, ball}). A bad pick charges nothing.
     An offer that opens is opened here too if it isn't yet (bots and tests buy in one step) */
  function buy(R, i, a) {
    const o = R.offers && R.offers[i];
    a = a || {};
    if (!o || o.sold || R.phase !== 'shop' || (!o.open && R.cash < o.cost) || !OFFERS[o.cat].ok(R, o, a)) return false;
    if (!o.open && OFFERS[o.cat].opens) { if (!open(R, i)) return false; } else if (!o.open) spend(R, o.cost);
    OFFERS[o.cat].apply(R, o, a);
    o.sold = true;
    return true;
  }
  function reroll(R) { if (!spend(R, CFG.shop.reroll)) return false; stock(R, ['main']); return true; }
  /* swap the balls in two chamber slots. Free, in the shop */
  function swapBalls(R, a, b) {
    if (R.phase !== 'shop' || !R.balls[a] || !R.balls[b] || a === b) return false;
    [R.balls[a], R.balls[b]] = [R.balls[b], R.balls[a]];
    return true;
  }
  const finishText = (f) => FINISHES[f].text();
  /* Sentences the page shows that state a rule. Built from CFG here so a number change changes the words, and test.js can check them. */
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const word = (n) => WORDS[n] || String(n);
  const SHARES = { 1: 'in full', 2: 'half', 3: 'a third', 4: 'a quarter' };
  const share = (n) => SHARES[n] || '1/' + n + ' of its Chips';
  const say = {
    // the stake split, for every count up to CFG.place: "One chip pays in full. Two pay half each. Three pay a third each."
    splitRule: () => 'One chip pays in full.' + Array.from({ length: CFG.place - 1 }, (_, i) => ' ' + word(i + 2) + ' pay ' + share(i + 2) + ' each.').join(''),
    // under the wheel while placing: how the chips down so far split
    // together: the most of these chips that can hit on one pocket (mostTogether); the Mult for hitting together shows only when it can happen
    chipsDown: (k, together = 0) => (k === 0 ? 'Tap a chip, then choose where it goes.' : k === 1 ? 'One chip down. It pays in full and can\'t cost you anything.' : word(k) + ' chips down. Each pays ' + share(k) + '. A miss costs ' + stakeShare(k) + ' Chips if ' + (k === 2 ? 'the other' : 'another') + ' hits.' + (together < 2 ? '' : k === 2 ? ' Both hit: +' + CFG.combo + ' Mult.' : ' Each hit after the first: +' + CFG.combo + ' Mult.')),
    // the start screen, after Scoring
    // a row of the outcome box: how many of the k chips down hit
    outcome: (hits, k) => (k === 1 ? (hits ? 'It hits' : 'It misses') : hits === k ? (k === 2 ? 'Both hit' : 'All ' + word(k).toLowerCase() + ' hit') : hits === 0 ? (k === 2 ? 'Both miss' : 'All miss') : hits === 1 ? 'One hits' : word(hits) + ' hit'),
    comboRule: () => 'Each chip that hits after the first adds +' + CFG.combo + ' Mult. Bets that overlap can score big if the ball lands on a number they share.',
    // the result screen row
    together: (n) => word(n) + ' chips hit together',
    // the stake, for the start screen
    stakeRule: () => 'Each spin has a stake of ' + CFG.stake + ' Chips, split between your chips. If at least one hits, each chip that missed takes its share out of your pile. If nothing hits, you lose nothing, so one chip on its own can never lose. Your pile never drops below 0.',
    chamberSize: () => 'has ' + CFG.chamber.slots + ' slots, each with a ball',
    // what clearing a round paid, from R.cleared
    // the house's pockets, for the start screen
    zeroRule: () => { const T = Object.keys(CFG.types).filter((t) => CFG.types[t].zeros).map((t) => CFG.types[t]); return 'The wheel has a ' + ZEROS.join(' and a ') + '. ' + (T.length ? 'Only a ' + T.map((t) => t.name).join(' or ') + ' chip on that number wins there, and it pays ' + T.map((t) => Math.round(t.pays * CFG.zeros.pays)).join(' or ') + ' Chips instead of ' + T.map((t) => t.pays).join(' or ') + '. ' : 'No bet wins there. ') + 'If the ball lands on a zero you don\'t have a chip on, every chip on the table is locked: it stays put for the next spin, takes up one of your ' + CFG.place + ' spots, and scores nothing. Then it comes off.'; },
    // the place screen, while chips are locked from the last spin
    lockedNow: (n) => (n === 1 ? 'One chip is still locked from the zero. It takes up a spot and scores nothing this spin.' : word(n) + ' chips are still locked from the zero. Each takes up a spot and scores nothing this spin.'),
    // the result screen, when a zero locks your chips
    lockedBy: (n) => 'You had no chip on it, so ' + (n === 1 ? 'your chip is' : 'your ' + word(n).toLowerCase() + ' chips are') + ' locked on the table for the next spin.',
    clearedPay: (cl) => 'You earn $' + cl.pay + (cl.spare ? ': $' + CFG.cash.perRound + ' plus $' + CFG.cash.perSpare * cl.spare + ' for unused spins' : '') + '.',
  };
  function nextRound(R) {
    if (R.phase !== 'shop' || opened(R) >= 0) return false; // an opened pack must be used first
    R.round++;
    R.score = 0;
    R.spinsLeft = CFG.spins;
    R.last = null;
    R.phase = 'place';
    R.draw = shuffle(R.pouch.slice());
    R.discard = [];
    deal(R);
    return true;
  }
  return { CFG, ORDER, REDS, open, opened, outcomes, NUMS, isZero, room, worthOn, stakeShare, mostTogether, setRandom, seeded, newRun, canLoad, target, slotMult, worth, covers, spots, spotName, sameBet, place, unplace, paysNow, scoreAt, expect, odds, spin, next, reroll, bonus, covered, SAVE_V, buy, asks, offerText, kindSay, kindLine, OFFERS, FINISHES, finishText, finishCount, leaves, swapBalls, nextRound, say };
})();
if (typeof module !== 'undefined') module.exports = RB;
