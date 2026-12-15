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
    // Bet types. covers = how many numbers. pays = Chips when it hits, before the split. Narrow bets pay more.
    // A bet covers a block of `covers` numbers in a row (1 to 12, 13 to 24...), or with by: 'color' every red or every black number.
    types: {
      color: { name: 'Color', covers: 18, pays: 20, cost: 2, by: 'color' },
      dozen: { name: 'Dozen', covers: 12, pays: 30, cost: 3 },
      line: { name: 'Line', covers: 6, pays: 60, cost: 4 },
      street: { name: 'Street', covers: 3, pays: 120, cost: 5 },
      straight: { name: 'Straight', covers: 1, pays: 360, cost: 6 },
    },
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
      gold: { name: 'Gold', color: '#e6b450', cash: 1 }, // the pocket it lands in pays this much more, for the rest of the run
      carved: { name: 'Carved', color: '#c9895a', mult: 1, chipsKept: 0.5 }, // the pocket gains Mult; this ball's bets score this share of their Chips
      silver: { name: 'Silver', color: '#cfd6dc', chips: 10 }, // the pocket gains Chips
      bounce: { name: 'Bounce', color: '#b58be0' }, // if none of your chips hit, the ball rolls once more
    },
    // Pocket bonuses. A pocket can carry any mix of them; they add up.
    // mult: adds Mult when the ball lands there. chips: adds Chips, only if one of your chips hit. cash: pays when it lands, hit or miss.
    kinds: {
      mult: { name: 'Mult', color: '#9be15d', add: 2, say: (n) => '+' + n + ' Mult', when: 'when the ball lands there' },
      chips: { name: 'Chips', color: '#6fb7e9', add: 30, say: (n) => '+' + n + ' Chips', when: 'when the ball lands there and one of your chips hits' },
      cash: { name: 'Cash', color: '#e6b450', add: 2, say: (n) => '$' + n, when: 'paid to you when the ball lands there, hit or miss' },
    },
  };
  // European wheel order without the zero. The wheel never grows: a bought pocket replaces one.
  const ORDER = [32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const SAVE_V = 5; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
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
      cash: CFG.cash.start, round: 1, spinsLeft: CFG.spins, score: 0, phase: 'place', last: null, over: null, cleared: null, offers: null, log: [] };
    R.draw = shuffle(R.pouch.slice());
    deal(R);
    return R;
  }
  /* can this saved run be continued? Only a run saved with this SAVE_V; older ones are refused, never patched up */
  const canLoad = (R) => !!R && typeof R === 'object' && R.v === SAVE_V;
  const target = (R) => CFG.targets[R.round - 1];
  /* the Mult chamber slot i fires with. Everything that needs a slot's Mult reads it here */
  const slotMult = (R, i) => R.chamber[i].mult;
  /* what a chip pays at full strength */
  const worth = (c) => Math.round(CFG.types[c.type].pays * (1 + CFG.upgrade * c.level));
  /* Where a chip can go, and what it covers, all from CFG.types: a bet type is one entry there.
     where: 'red'/'black' for a by-color bet, else the block's number counted from 1 (Dozen 1..3, Line 1..6, Street 1..12, Straight the number itself) */
  const byColor = (type) => CFG.types[type].by === 'color';
  function covers(type, where, num) {
    if (byColor(type)) return REDS.has(num) === (where === 'red');
    return Math.ceil(num / CFG.types[type].covers) === where;
  }
  const spots = (type) => (byColor(type) ? ['red', 'black'] : Array.from({ length: Math.floor(ORDER.length / CFG.types[type].covers) }, (_, i) => i + 1));
  function spotName(type, where) {
    if (byColor(type)) return where === 'red' ? 'Red' : 'Black';
    const size = CFG.types[type].covers;
    return size === 1 ? String(where) : (where - 1) * size + 1 + ' to ' + where * size;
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
  /* put a chip from your hand on a spot */
  function place(R, id, where) {
    const c = R.hand.find((x) => x.id === id);
    if (R.phase !== 'place' || !c || R.placed.length >= CFG.place || R.placed.some((p) => p.id === id) || !spots(c.type).includes(where) || sameBet(R, c.type, where)) return false;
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
     chips(R, n): share of bet Chips this ball keeps. land(R, p, n): what it leaves on the pocket it landed in. reroll: rolls again on a miss.
     n is how many of this finish the ball carries. */
  const FINISHES = {
    gold: { land: (R, p, n) => { p.cash += CFG.finishes.gold.cash * n; }, text: () => 'The pocket it lands in pays $' + CFG.finishes.gold.cash + ' more, for the rest of the run.' },
    carved: { chips: (R, n) => Math.pow(CFG.finishes.carved.chipsKept, n), land: (R, p, n) => { p.mult += CFG.finishes.carved.mult * n; }, text: () => 'The pocket it lands in gains +' + CFG.finishes.carved.mult + ' Mult for the rest of the run. Your bets score ' + Math.round(CFG.finishes.carved.chipsKept * 100) + '% of their Chips on this ball.' },
    silver: { land: (R, p, n) => { p.chips += CFG.finishes.silver.chips * n; }, text: () => 'The pocket it lands in gains +' + CFG.finishes.silver.chips + ' Chips for the rest of the run.' },
    bounce: { reroll: true, text: () => 'If none of your chips hit, the ball rolls once more.' },
  };
  /* how many of each finish a ball carries, e.g. { gold: 2 } */
  const finishCount = (ball) => ball.finishes.reduce((a, f) => ((a[f] = (a[f] || 0) + 1), a), {});
  /* What the spin would score if the ball stopped on wheel pocket i, fired from the slot that is up. Changes nothing.
     placed: the chips on the table, default the run's; pass another list to try a placement without making it */
  function scoreAt(R, i, placed = R.placed) {
    const p = R.wheel[i], hits = [], fc = finishCount(R.balls[R.slot]);
    let keep = 1;
    for (const f in fc) if (FINISHES[f].chips) keep *= FINISHES[f].chips(R, fc[f]);
    for (const pl of placed) {
      const c = R.hand.find((x) => x.id === pl.id) || R.pouch.find((x) => x.id === pl.id);
      if (covers(c.type, pl.where, p.num)) hits.push({ id: c.id, type: c.type, where: pl.where, chips: Math.round(paysNow(R, c, placed.length) * keep) });
    }
    const betChips = hits.reduce((a, h) => a + h.chips, 0), pocketChips = hits.length ? bonus(p, 'chips') : 0;
    const sm = slotMult(R, R.slot), pocketMult = bonus(p, 'mult');
    const chips = betChips + pocketChips, mult = sm + pocketMult;
    return { pocket: { ...p }, index: i, slot: R.slot, hits, betChips, pocketChips, chips, slotMult: sm, pocketMult, mult, total: chips * mult, cash: bonus(p, 'cash'), keep };
  }
  /* the average score of a placement over every pocket, one roll, through scoreAt. For the bots; changes nothing */
  const expect = (R, placed = R.placed) => R.wheel.reduce((a, p, i) => a + scoreAt(R, i, placed).total, 0) / R.wheel.length;
  /* What landing on pocket i would leave behind: the finishes of the ball that is up. Changes nothing. */
  function leaves(R, i) {
    const p = { ...R.wheel[i] }, fc = finishCount(R.balls[R.slot]);
    for (const f in fc) if (FINISHES[f].land) FINISHES[f].land(R, p, fc[f]);
    return { mult: p.mult - R.wheel[i].mult, chips: p.chips - R.wheel[i].chips, cash: p.cash - R.wheel[i].cash };
  }
  /* forced: a pocket index, or a list of them (one per roll), for tests */
  function spin(R, forced) {
    if (R.phase !== 'place' || !R.placed.length) return false;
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
    R.last = res;
    R.log.push({ round: R.round, spin: CFG.spins - R.spinsLeft, placed: R.placed.map((pl) => { const c = R.hand.find((x) => x.id === pl.id); return CFG.types[c.type].name + ' ' + spotName(c.type, pl.where); }).join(' + '), landed: res.pocket.num, bounced: missed.join(' '), ball: R.balls[res.slot].finishes.join('+'), pocket: KINDS().filter((k) => res.pocket[k]).map((k) => k + res.pocket[k]).join(' '), left: KINDS().filter((k) => res.left[k]).map((k) => k + '+' + res.left[k]).join(' '), slot: res.slot + 1, slotMult: res.slotMult, mult: res.mult, cash: res.cash, chips: res.chips, total: res.total, score: R.score, target: target(R) });
    R.discard.push(...R.hand);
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
  const NUMS = ORDER.slice().sort((a, b) => a - b);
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
      ok: (R, o, a) => o.nums.includes(o.nums.length > 1 ? a.num : o.nums[0]) && !!R.wheel[a.at] && (!o.wild || !a.kind || !!CFG.kinds[a.kind]),
      apply(R, o, a) { const num = o.nums.length > 1 ? a.num : o.nums[0], kind = o.wild ? a.kind || null : o.kind; R.wheel[a.at] = pocket(num); if (kind) R.wheel[a.at][kind] = CFG.kinds[kind].add; },
      // name: what you get. kind: the pocket kind's sentence, if it has one. line: how it goes on the wheel
      text: (o) => o.wild ? { name: 'Wild pocket', kind: '', line: 'You choose its number and its kind, then which pocket on your wheel it replaces.' }
        : o.nums.length > 1 ? { name: 'A pocket from ' + o.nums[0] + ' to ' + o.nums[o.nums.length - 1], kind: kindLine(o.kind), line: 'You choose its number, then which pocket on your wheel it replaces.' }
        : { name: colorName(o.nums[0]) + ' ' + o.nums[0] + ' pocket', kind: kindLine(o.kind), line: 'Adds a ' + o.nums[0] + ' to your wheel. You choose which pocket it replaces.' },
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
      text: () => { const t = CFG.types.color, up = Math.round(t.pays * (1 + CFG.upgrade)); return { name: 'Upgrade a chip', kind: '', line: 'Choose a chip in your pouch. It pays more for the rest of the run: a ' + t.name + ' chip goes from ' + t.pays + ' to ' + up + '.' }; },
    },
    slot: {
      roll(R, o) { const S = CFG.offers.slot; o.tier = tierRoll(R) === 'rare' ? 'rare' : 'common'; o.add = o.tier === 'rare' ? S.rareAdd : S.add; o.cost = o.tier === 'rare' ? S.rareCost : S.cost; },
      asks: () => ['slot'],
      ok: (R, o, a) => a.s >= 0 && a.s < R.chamber.length,
      apply(R, o, a) { R.chamber[a.s].mult += o.add; },
      text: (o) => ({ name: 'Chamber slot +' + o.add + ' Mult', kind: '', line: 'Choose one of your ' + CFG.chamber.slots + ' slots. Every spin it fires adds ' + o.add + ' Mult, for the rest of the run.' }),
    },
    pack: {
      roll(R, o) { const all = Object.keys(FINISHES).filter((f) => CFG.finishes[f]); o.finishes = shuffle(all.slice()).slice(0, CFG.offers.pack.choices); o.cost = CFG.offers.pack.cost; },
      asks: () => ['finish', 'ball'],
      ok: (R, o, a) => o.finishes.includes(a.finish) && !!R.balls[a.ball] && R.balls[a.ball].finishes.length < CFG.balls.maxFinishes,
      apply(R, o, a) { R.balls[a.ball].finishes.push(a.finish); },
      text: (o) => ({ name: 'Ball finish pack: ' + o.finishes.map((f) => CFG.finishes[f].name).join(', '), kind: '', line: 'Pick one of these finishes, then the ball it goes on. A ball holds up to ' + CFG.balls.maxFinishes + ' and they stack.' }),
    },
    cut: {
      roll(R, o) { o.cost = CFG.offers.cut.cost; },
      asks: () => ['chip'],
      ok: (R, o, a) => R.pouch.some((x) => x.id === a.id) && R.pouch.length > CFG.shop.minPouch,
      apply(R, o, a) { R.pouch.splice(R.pouch.findIndex((x) => x.id === a.id), 1); },
      text: () => ({ name: 'Cut a chip', kind: '', line: 'Take one chip out of your pouch for good, so your best chips come up more. You keep at least ' + CFG.shop.minPouch + '.' }),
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
  /* buy offer i with the picks in a ({num, kind, at, id, s}). A bad pick charges nothing */
  function buy(R, i, a) {
    const o = R.offers && R.offers[i];
    a = a || {};
    if (!o || o.sold || R.phase !== 'shop' || R.cash < o.cost || !OFFERS[o.cat].ok(R, o, a)) return false;
    OFFERS[o.cat].apply(R, o, a);
    spend(R, o.cost);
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
    chipsDown: (k) => (k === 0 ? 'Tap a chip, then choose where it goes.' : k === 1 ? 'One chip down. It pays in full.' : word(k) + ' chips down. Each pays ' + share(k) + '.'),
    chamberSize: () => 'holds ' + word(CFG.chamber.slots).toLowerCase() + ' slots',
    // what clearing a round paid, from R.cleared
    clearedPay: (cl) => 'Paid $' + cl.pay + (cl.spare ? ' ($' + CFG.cash.perRound + ' plus $' + CFG.cash.perSpare * cl.spare + ' for unused spins)' : '') + '.',
  };
  function nextRound(R) {
    if (R.phase !== 'shop') return false;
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
  return { CFG, ORDER, REDS, setRandom, seeded, newRun, canLoad, target, slotMult, worth, covers, spots, spotName, sameBet, place, unplace, paysNow, scoreAt, expect, odds, spin, next, reroll, bonus, covered, SAVE_V, buy, asks, offerText, kindSay, kindLine, OFFERS, FINISHES, finishText, finishCount, leaves, swapBalls, nextRound, say };
})();
if (typeof module !== 'undefined') module.exports = RB;
