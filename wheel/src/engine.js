/* Roulette builder: the rules of one run, and the progress kept between runs. Shared by the page, the bots and the tests.
   Every number lives in CFG. Five systems, one model:
   - The pouch: you draw chips and bet them like real roulette. Each chip is a bet; chips stack; a win pays the bet at its odds, a miss loses the bet.
     Bets that hit in the right shapes form combos (CFG.combos). A chip can carry one ability (ABILITIES).
   - The chamber: six slots fire in order, one per spin. A slot carries up to three modifiers (MODS).
   - The house: floors of rounds ending in a boss with one rule (BOSSES), and the zeros.
   - The shop: single offers and bundles (OFFERS), and selling chips.
   - The character: picked at the start of a run, one ability (CHARS).
   Scoring, one route: scoreAt works out one ball on one pocket. The net of every chip on the table (wins less losses, plus bonus Chips), never below 0, times Mult.
   spin is the only thing that applies a result. */
const RB = (() => {
  const CFG = {
    hand: 5, // chips drawn each spin
    place: 3, // most you may place
    spins: 7, // spins in a round
    bet: 10, // what one chip bets
    // The house: a run is `floors` floors, each `rounds` plain rounds and then a boss round.
    house: { floors: 3, rounds: 3 },
    // Score needed each round, one row per floor; the last number in a row is the boss. Placeholders until playtests.
    targets: [[60, 90, 130, 200], [260, 340, 440, 650], [800, 1000, 1250, 1800]],
    targetStep: 5, // targets are rounded to this after a challenge raises them
    // Harder challenges, opened by winning. targets: what every target is multiplied by.
    challenges: [{ name: 'Normal', targets: 1 }, { name: 'Hard', targets: 1.5 }, { name: 'Harder', targets: 2.25 }, { name: 'Hardest', targets: 3.5 }],
    cash: { start: 4, perRound: 6, perSpare: 1 }, // paid for clearing a round, plus $1 for each spin you did not need
    // Bet types. covers = how many numbers. odds = what a win pays per 1 bet (real roulette odds). cost = shop price.
    // A bet covers a block of `covers` numbers in a row (1 to 12, 13 to 24...), or with `by` one side of a split of the numbers (see BY).
    types: {
      evens: { name: 'Even Money', covers: 18, odds: 1, cost: 2, by: 'evens' }, // goes on Red, Black, Odd or Even
      dozen: { name: 'Dozen', covers: 12, odds: 2, cost: 3 },
      column: { name: 'Column', covers: 12, odds: 2, cost: 3, by: 'column' }, // 1, 4, 7... 34; 2, 5, 8... 35; 3, 6, 9... 36
      line: { name: 'Line', covers: 6, odds: 5, cost: 4 },
      quad: { name: 'Quad', covers: 4, odds: 8, cost: 5 }, // a run of 4 numbers (1 to 4, 5 to 8...): a corner bet's chance and pay. Not called Corner, because a real corner is a square on the table
      street: { name: 'Street', covers: 3, odds: 11, cost: 5 },
      duo: { name: 'Duo', covers: 2, odds: 17, cost: 6 }, // a pair of numbers (1 and 2, 3 and 4...): a split bet's chance and pay. Not called Split, which is a table shape and clashes with Split Shot
      straight: { name: 'Straight', covers: 1, odds: 35, cost: 6, zeros: true }, // zeros: this bet can also go on 0 or 00, at the same odds
    },
    // The house's pockets, 0 and 00: every bet that is not on that zero loses there. Nothing can replace one.
    zeros: { color: '#1e6b3c' },
    pouch: ['evens', 'evens', 'evens', 'evens', 'dozen', 'dozen'], // what you start with
    // Selling a chip: this share of what it cost, rounded down. A chip you started with sells for `starting`.
    sell: { share: 0.5, starting: 1 },
    // The shop has shelves. Each visit fills each shelf with random offers of the types that belong to it. New offers refreshes the main shelf only.
    shelves: { main: 3, chamber: 2, bundles: 2 },
    shop: { reroll: 1, minPouch: 5, move: 2 }, // move: what moving a modifier to another slot costs
    // Rarity is strength: a rare offer counts `strength` times. Rare odds grow each round. Chances are per offer.
    tiers: { rareBase: 0.06, rarePerRound: 0.01, strength: 2 },
    // Numbers for each shop offer. What each offer does lives in OFFERS below. bundle: what this kind is called on a bundle.
    offers: {
      pocket: { shelf: 'main', weight: 4, cost: { plain: 2, kind: 3, rare: 5 }, kindChance: 0.6, bundle: ['pocket', 'pockets'] },
      chip: { shelf: 'main', weight: 4, rareExtra: 2, bundle: ['chip', 'chips'] }, // costs the chip type's cost; a rare chip comes with an ability and costs rareExtra more
      ability: { shelf: 'main', weight: 3, bundle: ['chip ability', 'chip abilities'] }, // costs the ability's cost
      mod: { shelf: 'chamber', weight: 1, rareCost: 2, bundle: ['chamber modifier', 'chamber modifiers'] }, // costs the modifier's cost; a rare one costs rareCost times that
      bundle: { shelf: 'bundles', weight: 1, rareChance: 0.2, common: { cost: 4, choices: 3, pick: 1 }, rare: { cost: 8, choices: 5, pick: 2 } },
    },
    // The chamber: slots fire in order, one per spin, and keep turning across rounds. A slot fires at baseMult and holds up to maxMods modifiers.
    chamber: { slots: 6, baseMult: 1, maxMods: 3 },
    // Chamber modifiers. What each does lives in MODS below; its numbers, name, price and color live here.
    mods: {
      mult: { name: 'Mult', color: '#9be15d', add: 2, cost: 3 },
      chips: { name: 'Chips', color: '#6fb7e9', add: 10, cost: 2 },
      cash: { name: 'Cash', color: '#e6b450', add: 2, cost: 2 },
      bounce: { name: 'Bounce', color: '#b58be0', rolls: 1, cost: 3 },
      split: { name: 'Split Shot', color: '#f08a5d', balls: 1, cost: 5 },
      lucky: { name: 'Lucky', color: '#ff7eb6', times: 2, cost: 5 }, // one copy: Mult x times. Copies add, not multiply: each adds (times - 1), so x2, x3, x4
    },
    // Chip abilities, one per chip. What each does lives in ABILITIES below.
    abilities: {
      charm: { name: 'Charm', mult: 1, cost: 3 },
      heavy: { name: 'Heavy', times: 2, cost: 3 },
      golden: { name: 'Golden', cash: 1, cost: 2 },
      sticky: { name: 'Sticky', cost: 3 },
      homing: { name: 'Homing', cost: 3 },
    },
    // Combos: bet shapes that add Mult when every bet in them hits on the same ball. needs: one chip of each listed type. same: that many chips on one bet.
    // A chip counts toward one combo, the biggest it fits.
    combos: {
      // color: its glow on the wheel and its tag in the combo strip
      pair: { name: 'Pair', mult: 1, needs: ['evens', 'dozen'], color: '#3fd0c9' },
      cross: { name: 'Cross', mult: 2, needs: ['dozen', 'column'], color: '#ffe14d' },
      nest: { name: 'Nest', mult: 3, needs: ['straight', 'street'], color: '#e05cff' },
      bullseye: { name: 'Bullseye', mult: 6, needs: ['straight', 'street', 'line'], color: '#9fb4ff' },
      stack: { name: 'Stack', mult: 2, same: 3, color: '#ff8f3f' },
    },
    // Bosses: one rule each. What each rule does lives in BOSSES below.
    bosses: {
      outside: { types: ['evens'], pays: 0.5 }, // these bets pay this share
      dozens: { types: ['dozen', 'column'], pays: 0.5 },
      hungry: { types: ['straight', 'duo', 'street', 'quad'], loses: 2 }, // a miss on these loses this many times the bet
      crowd: { bets: 3, cap: 2 }, // chips on this many bets or more: Mult capped
      flat: {}, // chamber slots fire at baseMult
      lock: {}, // a zero you have no chip on locks your chips for a spin
    },
    // Characters: one ability each. What each does lives in CHARS below.
    chars: {
      sheriff: { name: 'The Sheriff', mult: 3 },
      desperado: { name: 'The Desperado', under: 6, mult: 1, minPouch: 3 },
      sharpshooter: { name: 'The Sharpshooter' },
      quickhand: { name: 'The Quick Hand', extra: 1 },
    },
    // Pocket bonuses. A pocket can carry any mix of them; they add up.
    kinds: {
      mult: { name: 'Mult', color: '#9be15d', add: 2, say: (n) => '+' + n + ' Mult', when: 'when the ball lands there' },
      chips: { name: 'Chips', color: '#6fb7e9', add: 30, say: (n) => '+' + n + ' Chips', when: 'when the ball lands there, if any of your chips hit' },
      cash: { name: 'Cash', color: '#e6b450', add: 2, say: (n) => '$' + n, when: 'when the ball lands there, if any of your chips hit' },
    },
    // What a run counts, and how a goal on each count reads. Sums add up across runs; an `acute` unlock looks at the best single value instead.
    stats: {
      runs: (n) => (n === 1 ? 'Play a run' : 'Play ' + n + ' runs'),
      wins: (n) => (n === 1 ? 'Win a run' : 'Win ' + n + ' runs'),
      spinsWon: (n) => 'Hit on ' + n + ' different spins',
      roundsCleared: (n) => 'Clear ' + n + ' rounds in total',
      bossesBeaten: (n) => (n === 1 ? 'Beat a boss' : 'Beat ' + n + ' bosses in total'),
      combos: (n) => (n === 1 ? 'Make a combo' : 'Make ' + n + ' combos in total'),
      bestSpin: (n) => 'Score ' + n + ' or more in one spin',
      bestWin: (n) => 'Win a run on ' + CFG.challenges[n - 1].name,
    },
    // Unlocks: what opens between runs, and the goal that opens it. kind + id name an entry in one of the tables above
    // (type, mod, ability, char, challenge). Anything not listed here is there from the first run.
    unlocks: {
      // in about the order a new player reaches them, so a first run always opens something
      bounce: { kind: 'mod', id: 'bounce', stat: 'runs', at: 1 },
      street: { kind: 'type', id: 'street', stat: 'roundsCleared', at: 2 },
      heavy: { kind: 'ability', id: 'heavy', stat: 'spinsWon', at: 15 },
      sticky: { kind: 'ability', id: 'sticky', stat: 'combos', at: 1 },
      straight: { kind: 'type', id: 'straight', stat: 'bossesBeaten', at: 1 },
      quad: { kind: 'type', id: 'quad', stat: 'roundsCleared', at: 5 },
      luckyMod: { kind: 'mod', id: 'lucky', stat: 'bestSpin', at: 150, acute: true },
      split: { kind: 'mod', id: 'split', stat: 'bossesBeaten', at: 3 },
      homing: { kind: 'ability', id: 'homing', stat: 'combos', at: 10 },
      duo: { kind: 'type', id: 'duo', stat: 'bestSpin', at: 400, acute: true },
      sharpshooter: { kind: 'char', id: 'sharpshooter', stat: 'wins', at: 1 },
      quickhand: { kind: 'char', id: 'quickhand', stat: 'wins', at: 2 },
      hard: { kind: 'challenge', id: 1, stat: 'bestWin', at: 1, acute: true },
      harder: { kind: 'challenge', id: 2, stat: 'bestWin', at: 2, acute: true },
      hardest: { kind: 'challenge', id: 3, stat: 'bestWin', at: 3, acute: true },
    },
  };
  // American (double zero) wheel order: 1 to 36 plus the house's 0 and 00. The wheel never grows: a bought pocket replaces a number.
  const ORDER = ['0', 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  const ZEROS = ['0', '00'];
  /* is this one of the house's pockets? Zeros are named by text ('0', '00'); every other pocket by its number */
  const isZero = (num) => ZEROS.includes(num);
  const NUMS = ORDER.filter((n) => !isZero(n)).sort((a, b) => a - b); // the numbers, 1 to 36: what bets are laid out on
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const SAVE_V = 8; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
  const PROFILE_V = 1; // the progress kept between runs
  let rnd = Math.random;
  const setRandom = (f) => (rnd = f);
  /* a seeded random stream (mulberry32): same seed, same numbers. The bots and the golden run use it; play uses Math.random */
  const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
  /* a chip: its bet type, the one ability it carries (or none), and what was paid for it (null: a chip you started with) */
  const chip = (type, id, ability = null, paid = null) => ({ id, type, ability, paid });
  /* a pocket: its number, color, and the bonuses it carries (Mult, Chips, cash), all of which add up */
  const pocket = (num) => ({ num, red: REDS.has(num), mult: 0, chips: 0, cash: 0 });
  const KINDS = () => Object.keys(CFG.kinds);

  /* ---------- progress between runs ---------- */
  /* which unlock (if any) an item sits behind. kind: 'type', 'mod', 'ability', 'char' or 'challenge' */
  const lockOf = (kind, id) => Object.keys(CFG.unlocks).find((u) => CFG.unlocks[u].kind === kind && CFG.unlocks[u].id === id) || null;
  /* does this list of unlocks open the item? Anything with no unlock entry is always open */
  const openWith = (unlocked, kind, id) => { const u = lockOf(kind, id); return !u || unlocked.includes(u); };
  /* is the item in this run's pool? */
  const has = (R, kind, id) => openWith(R.unlocked, kind, id);
  const newProfile = () => ({ v: PROFILE_V, sum: {}, max: {}, unlocked: [], banked: null });
  /* a profile with everything open: the bots and the tests use it for "after many runs" */
  const fullProfile = () => ({ ...newProfile(), unlocked: Object.keys(CFG.unlocks) });
  const canLoadProfile = (P) => !!P && typeof P === 'object' && P.v === PROFILE_V && Array.isArray(P.unlocked);
  /* how far a profile is toward an unlock: { have, need } */
  function progress(P, u) {
    const U = CFG.unlocks[u];
    return { have: Math.min(U.at, (U.acute ? P.max[U.stat] : P.sum[U.stat]) || 0), need: U.at };
  }
  /* a finished run's counts go into the profile, once per run id. Returns the unlocks it opened, in table order */
  function bank(P, R, runId) {
    if (!R.over || P.banked === runId) return [];
    P.banked = runId;
    const add = { ...R.stats.sum, runs: 1, wins: R.over === 'won' ? 1 : 0 };
    const top = { ...R.stats.max, bestWin: R.over === 'won' ? R.challenge + 1 : 0 };
    for (const k in add) P.sum[k] = (P.sum[k] || 0) + add[k];
    for (const k in top) P.max[k] = Math.max(P.max[k] || 0, top[k]);
    const fresh = Object.keys(CFG.unlocks).filter((u) => !P.unlocked.includes(u) && progress(P, u).have >= CFG.unlocks[u].at);
    P.unlocked.push(...fresh);
    return fresh;
  }

  /* ---------- the run ---------- */
  const perFloor = () => CFG.house.rounds + 1;
  const roundsInRun = () => CFG.house.floors * perFloor();
  const floorOf = (round) => Math.ceil(round / perFloor());
  const isBossRound = (round) => round % perFloor() === 0;
  /* the target of a round on a challenge level */
  function targetOf(round, challenge = 0) {
    const base = CFG.targets[floorOf(round) - 1][(round - 1) % perFloor()], f = CFG.challenges[challenge].targets;
    return f === 1 ? base : Math.round((base * f) / CFG.targetStep) * CFG.targetStep;
  }
  const target = (R) => targetOf(R.round, R.challenge);
  /* a new run. opts: { char, challenge, profile }. A locked character or challenge falls back to the first open one */
  function newRun(opts = {}) {
    const unlocked = ((opts.profile && opts.profile.unlocked) || []).filter((u) => CFG.unlocks[u]);
    const chars = Object.keys(CHARS).filter((c) => openWith(unlocked, 'char', c));
    const char = chars.includes(opts.char) ? opts.char : chars[0];
    const challenge = opts.challenge > 0 && CFG.challenges[opts.challenge] && openWith(unlocked, 'challenge', opts.challenge) ? opts.challenge : 0;
    // every field a run has, declared here. Saves carry the version; the page refuses a save from another version
    const R = {
      v: SAVE_V, char, challenge, unlocked,
      bosses: shuffle(Object.keys(BOSSES).filter((b) => CFG.bosses[b])).slice(0, CFG.house.floors), // one boss per floor, set now so the floor menu and the shop can show it
      wheel: ORDER.map((num) => pocket(num)),
      chamber: Array.from({ length: CFG.chamber.slots }, () => ({ mods: [] })), slot: 0,
      pouch: CFG.pouch.map((t, i) => chip(t, i + 1)), nextId: CFG.pouch.length + 1,
      draw: [], discard: [], hand: [], placed: [],
      held: [], // chips kept on the table from the last spin: { chip, where, locked }. Locked ones take a spot and score nothing
      back: [], // chips that come back to your hand next spin
      acted: false, // the character's once-a-round action has been used
      cash: CFG.cash.start, round: 1, spinsLeft: CFG.spins, score: 0, phase: 'floor', last: null, over: null, cleared: null, offers: null,
      stats: { sum: { spinsWon: 0, roundsCleared: 0, bossesBeaten: 0, combos: 0 }, max: { bestSpin: 0 } },
      log: [],
    };
    R.draw = shuffle(R.pouch.slice());
    return R;
  }
  /* can this saved run be continued? Only a run saved with this SAVE_V; older ones are refused, never patched up */
  const canLoad = (R) => !!R && typeof R === 'object' && R.v === SAVE_V;
  /* the boss of a floor, and the boss rule in force right now: only in a boss round, and not when the character shields this spin */
  const bossOf = (R, floor) => R.bosses[floor - 1];
  function bossNow(R) {
    if (!isBossRound(R.round)) return null;
    const H = CHARS[R.char];
    return H.shield && H.shield(R) ? null : bossOf(R, floorOf(R.round));
  }
  const firstSpin = (R) => R.spinsLeft === CFG.spins;

  /* ---------- bets ---------- */
  /* Bets that are not a run of numbers. A bet type with by: '<id>' takes its spots, its cover and its names from here.
     named: its spot names already say the bet ("Column 1"), so a list of bet types says the type's name, not each spot */
  const BY = {
    evens: {
      spots: ['red', 'black', 'odd', 'even'], names: { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even' },
      covers: (where, num) => (where === 'red' || where === 'black' ? REDS.has(num) === (where === 'red') : (num % 2 === 1) === (where === 'odd')),
    },
    column: { named: true, spots: [1, 2, 3], names: { 1: 'Column 1', 2: 'Column 2', 3: 'Column 3' }, covers: (where, num) => num % 3 === where % 3 },
  };
  const byOf = (type) => BY[CFG.types[type].by];
  /* Where a chip can go, and what it covers, all from CFG.types: a bet type is one entry there.
     where: a spot of its `by` split, else the block's number counted from 1 (Dozen 1..3, Line 1..6, Street 1..12, Straight the number itself) */
  function covers(type, where, num) {
    if (isZero(num) || isZero(where)) return num === where && !!CFG.types[type].zeros; // only a bet that can go on a zero covers one
    if (byOf(type)) return byOf(type).covers(where, num);
    return Math.ceil(num / CFG.types[type].covers) === where;
  }
  const spots = (type) => (byOf(type) ? byOf(type).spots.slice() : Array.from({ length: Math.floor(NUMS.length / CFG.types[type].covers) }, (_, i) => i + 1).concat(CFG.types[type].zeros ? ZEROS : []));
  function spotName(type, where) {
    if (byOf(type)) return byOf(type).names[where];
    const size = CFG.types[type].covers;
    return size === 1 || isZero(where) ? String(where) : (where - 1) * size + 1 + (size === 2 ? ' and ' : ' to ') + where * size;
  }
  /* a bet read out: "Red", "Dozen 1 to 12", "Straight 17" */
  const betName = (type, where) => (byOf(type) ? '' : CFG.types[type].name + ' ') + spotName(type, where);
  /* the wheel pockets a bet covers */
  const covered = (R, type, where) => R.wheel.filter((p) => covers(type, where, p.num));
  /* the live odds of a bet on the wheel as it is now: pockets covered, chance in %, and the best bonus of each kind among them.
     The only place an odds figure is worked out: the page shows it, the bots read it */
  function odds(R, type, where) {
    const hit = covered(R, type, where), top = {};
    for (const p of hit) for (const k of KINDS()) if (p[k]) top[k] = Math.max(top[k] || 0, p[k]);
    return { n: hit.length, pct: Math.round((100 * hit.length) / R.wheel.length), top };
  }
  const bonus = (p, kind) => p[kind] || 0;

  /* ---------- chip abilities ---------- */
  /* Every chip ability, in one place. Core code never names one.
     bet(): the chip's bet is multiplied by this. hit(): what the chip adds when it hits ({ mult, cash }).
     stays: a miss keeps it on the table for the next spin. returns: a hit sends it back to your hand next spin. */
  const ABILITIES = {
    charm: { hit: () => ({ mult: CFG.abilities.charm.mult }), text: () => 'When this chip hits, +' + CFG.abilities.charm.mult + ' Mult.' },
    heavy: { bet: () => CFG.abilities.heavy.times, text: () => 'This chip bets ' + CFG.bet * CFG.abilities.heavy.times + ' instead of ' + CFG.bet + '.' },
    golden: { hit: () => ({ cash: CFG.abilities.golden.cash }), text: () => 'When this chip hits, +$' + CFG.abilities.golden.cash + '.' },
    sticky: { stays: true, text: () => 'If this chip misses, it stays on the table for the next spin. It doesn\'t count toward your ' + CFG.place + ' chips.' },
    homing: { returns: true, text: () => 'When this chip hits, it comes back to your hand next spin.' },
  };
  const abilityOf = (c) => (c.ability && ABILITIES[c.ability]) || null;
  const abilityText = (a) => ABILITIES[a].text();

  /* ---------- bosses ---------- */
  /* Every boss rule, in one place. Core code never names one.
     pays(type): a win on this bet type is multiplied by this. loses(type): a miss on it loses this many bets.
     cap(bets): the most Mult the spin can have with chips on this many bets, or null. flat: slots fire at baseMult. lock: a zero nobody bet on locks the table. */
  const typeNames = (types) => types.map((t) => (byOf(t) && !byOf(t).named ? byOf(t).spots.map((w) => byOf(t).names[w]) : [CFG.types[t].name])).flat();
  const SHARES = { 0.5: 'half', 0.25: 'a quarter' };
  const TIMES = { 2: 'double', 3: 'triple' };
  const payShare = (id) => ({
    pays: (type) => (CFG.bosses[id].types.includes(type) ? CFG.bosses[id].pays : 1),
    text: () => andJoin(typeNames(CFG.bosses[id].types)) + ' bets pay ' + (SHARES[CFG.bosses[id].pays] || 'x' + CFG.bosses[id].pays) + '.',
  });
  const BOSSES = {
    outside: payShare('outside'),
    dozens: payShare('dozens'),
    hungry: {
      loses: (type) => (CFG.bosses.hungry.types.includes(type) ? CFG.bosses.hungry.loses : 1),
      text: () => andJoin(typeNames(CFG.bosses.hungry.types)) + ' chips lose ' + (TIMES[CFG.bosses.hungry.loses] || CFG.bosses.hungry.loses + ' times their bet') + ' when they miss.',
    },
    crowd: {
      cap: (bets) => (bets >= CFG.bosses.crowd.bets ? CFG.bosses.crowd.cap : null),
      text: () => 'If your chips are on ' + CFG.bosses.crowd.bets + ' or more different bets, your Mult can\'t go over ' + CFG.bosses.crowd.cap + '.',
    },
    flat: { flat: true, text: () => 'This round, chamber ' + andJoin(Object.keys(MODS).filter((m) => CFG.mods[m] && (MODS[m].mult || MODS[m].times)).map((m) => CFG.mods[m].name)) + ' modifiers do nothing.' },
    lock: { lock: true, text: () => 'If the ball lands on a zero you have no chip on, your chips stay locked on the table next spin. Each one counts as 1 of your ' + CFG.place + ' chips and scores nothing.' },
  };
  const bossText = (b) => BOSSES[b].text();

  /* ---------- characters ---------- */
  /* Every character, in one place. Core code never names one.
     mult(R): Mult added to the spin. shield(R): the boss rule does not apply to this spin. hand(): extra chips drawn. minPouch(): how low the pouch may go.
     act(R, a): a once-a-round action, with the pick it asks for in `asks`. */
  const CHARS = {
    sheriff: {
      mult: (R) => (firstSpin(R) ? CFG.chars.sheriff.mult : 0),
      shield: (R) => firstSpin(R),
      text: () => 'The first spin of every round gets +' + CFG.chars.sheriff.mult + ' Mult, and the boss rule doesn\'t apply to it.',
    },
    desperado: {
      mult: (R) => CFG.chars.desperado.mult * Math.max(0, CFG.chars.desperado.under - R.pouch.length),
      minPouch: () => CFG.chars.desperado.minPouch,
      text: () => 'You can sell down to ' + CFG.chars.desperado.minPouch + ' chips. Each spin, +' + CFG.chars.desperado.mult + ' Mult for each chip your pouch is below ' + CFG.chars.desperado.under + ' (' + CFG.chars.desperado.minPouch + ' chips = +' + CFG.chars.desperado.mult * (CFG.chars.desperado.under - CFG.chars.desperado.minPouch) + ' Mult).',
    },
    sharpshooter: {
      asks: 'slot',
      act: (R, a) => { if (!(a.s >= 0 && a.s < R.chamber.length) || a.s === R.slot) return false; R.slot = a.s; return true; },
      text: () => 'Once a round, pick which slot fires next.',
    },
    quickhand: {
      hand: () => CFG.chars.quickhand.extra,
      text: () => 'Draw ' + CFG.chars.quickhand.extra + ' extra chip' + (CFG.chars.quickhand.extra > 1 ? 's' : '') + ' each spin.',
    },
  };
  const charText = (c) => CHARS[c].text();
  const charMult = (R) => (CHARS[R.char].mult ? CHARS[R.char].mult(R) : 0);
  const handSize = (R) => CFG.hand + (CHARS[R.char].hand ? CHARS[R.char].hand(R) : 0);
  const minPouch = (R) => (CHARS[R.char].minPouch ? CHARS[R.char].minPouch(R) : CFG.shop.minPouch);
  /* can the character's action be used now, and what it asks for */
  const canAct = (R) => (R.phase === 'place' && !R.acted && CHARS[R.char].act ? CHARS[R.char].asks : null);
  function act(R, a) {
    if (!canAct(R) || !CHARS[R.char].act(R, a || {})) return false;
    R.acted = true;
    return true;
  }

  /* ---------- the chamber ---------- */
  /* Every chamber modifier, in one place. Core code never names one. n is how much of it the slot carries (a rare one counts CFG.tiers.strength times).
     mult(n): Mult added. times(n): Mult is multiplied by this on a hit (several add up: x2 and x2 make x3). chips(n), cash(n): added on a hit. rolls(n): extra rolls for a ball that missed. balls(n): extra balls. */
  const MODS = {
    mult: { mult: (n) => CFG.mods.mult.add * n, text: (n) => '+' + CFG.mods.mult.add * n + ' Mult on this slot\'s spins.' },
    chips: { chips: (n) => CFG.mods.chips.add * n, text: (n) => '+' + CFG.mods.chips.add * n + ' Chips on this slot\'s spins if any of your chips hit.' },
    cash: { cash: (n) => CFG.mods.cash.add * n, text: (n) => '+$' + CFG.mods.cash.add * n + ' on this slot\'s spins if any of your chips hit.' },
    bounce: { rolls: (n) => CFG.mods.bounce.rolls * n, text: (n) => { const k = CFG.mods.bounce.rolls * n; return 'If none of your chips hit, the ball rolls ' + (k === 1 ? 'again.' : 'again, up to ' + k + ' more times.'); } },
    split: { balls: (n) => CFG.mods.split.balls * n, text: (n) => { const k = CFG.mods.split.balls * n; return 'This slot fires ' + k + ' extra ball' + (k > 1 ? 's' : '') + '. Each ball scores on its own and the scores add up.'; } },
    lucky: { times: (n) => 1 + (CFG.mods.lucky.times - 1) * n, text: (n) => 'Mult x' + (1 + (CFG.mods.lucky.times - 1) * n) + ' on this slot\'s spins if any of your chips hit.' },
  };
  const modText = (id, n = 1) => MODS[id].text(n);
  /* how much of each modifier slot s carries, e.g. { mult: 3 }: copies add up, and a rare one counts more */
  const slotCount = (R, s) => R.chamber[s].mods.reduce((a, m) => ((a[m.id] = (a[m.id] || 0) + m.n), a), {});
  /* one number a slot's modifiers add up to through a hook, e.g. slotSum(R, s, 'balls') */
  function slotSum(R, s, hook) {
    const mc = slotCount(R, s);
    return sum(Object.keys(mc), (m) => (MODS[m][hook] ? MODS[m][hook](mc[m]) : 0));
  }
  /* the Mult chamber slot s fires with, before anything the spin adds. Everything that needs a slot's Mult reads it here.
     flat: under a boss that makes slots fire at baseMult */
  const slotMult = (R, s, flat = false) => CFG.chamber.baseMult + (flat ? 0 : slotSum(R, s, 'mult'));
  const slotRoom = (R, s) => CFG.chamber.maxMods - R.chamber[s].mods.length;
  const ballsOf = (R, s) => 1 + slotSum(R, s, 'balls');
  const rollsOf = (R, s) => 1 + slotSum(R, s, 'rolls');
  /* move modifier k of slot `from` to slot `to`, in the shop, for CFG.shop.move */
  function moveMod(R, from, k, to) {
    if (R.phase !== 'shop' || !R.chamber[from] || !R.chamber[to] || from === to || !R.chamber[from].mods[k] || slotRoom(R, to) <= 0 || R.cash < CFG.shop.move) return false;
    R.cash -= CFG.shop.move;
    R.chamber[to].mods.push(R.chamber[from].mods.splice(k, 1)[0]);
    return true;
  }

  /* ---------- placing ---------- */
  const chipOf = (R, id) => R.hand.find((x) => x.id === id) || R.held.map((h) => h.chip).find((x) => x.id === id) || R.pouch.find((x) => x.id === id);
  function deal(R) {
    R.hand = R.back;
    R.back = [];
    R.placed = [];
    while (R.hand.length < handSize(R)) {
      if (!R.draw.length) { if (!R.discard.length) break; R.draw = shuffle(R.discard); R.discard = []; }
      R.hand.push(R.draw.pop());
    }
  }
  /* how many more chips may go down this spin: locked chips take a spot */
  const room = (R) => CFG.place - R.placed.length - R.held.filter((h) => h.locked).length;
  /* put a chip from your hand on a spot. Chips stack: any number of your chips can share a bet */
  function place(R, id, where) {
    const c = R.hand.find((x) => x.id === id);
    if (R.phase !== 'place' || !c || room(R) <= 0 || R.placed.some((p) => p.id === id) || !spots(c.type).includes(where)) return false;
    R.placed.push({ id, where });
    return true;
  }
  function unplace(R, id) {
    const i = R.placed.findIndex((p) => p.id === id);
    if (R.phase !== 'place' || i < 0) return false;
    R.placed.splice(i, 1);
    return true;
  }
  /* every bet in play for a placement: the chips placed, plus chips kept on the table from the last spin that are not locked */
  function table(R, placed = R.placed) {
    return R.held.filter((h) => !h.locked).map((h) => ({ chip: h.chip, where: h.where, held: true }))
      .concat(placed.map((pl) => ({ chip: chipOf(R, pl.id), where: pl.where })));
  }
  /* what a chip bets, what it wins when it hits and what it loses when it misses, under the boss rule in force. The one place these are worked out */
  function stakes(R, c) {
    const A = abilityOf(c), B = BOSSES[bossNow(R)], T = CFG.types[c.type];
    const bet = CFG.bet * (A && A.bet ? A.bet() : 1);
    return { bet, win: Math.round(bet * T.odds * (B && B.pays ? B.pays(c.type) : 1)), lose: Math.round(bet * (B && B.loses ? B.loses(c.type) : 1)) };
  }
  /* the combos a set of hitting bets makes, biggest first. Each chip counts toward one combo */
  function combosOf(hits) {
    const free = hits.slice(), out = [];
    const take = (K) => {
      if (K.same) {
        for (const h of free) { const g = free.filter((x) => x.type === h.type && x.where === h.where); if (g.length >= K.same) return g.slice(0, K.same); }
        return null;
      }
      const got = [];
      for (const t of K.needs) { const h = free.find((x) => x.type === t && !got.includes(x)); if (!h) return null; got.push(h); }
      return got;
    };
    for (const id of Object.keys(CFG.combos).sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult)) {
      for (let got = take(CFG.combos[id]); got; got = take(CFG.combos[id])) {
        for (const h of got) free.splice(free.indexOf(h), 1);
        out.push({ id, mult: CFG.combos[id].mult });
      }
    }
    return out;
  }

  /* ---------- combo previews ---------- */
  /* the combos the chips down make if the ball stops on each pocket: one list of combo ids per wheel pocket, biggest first. Light: only which bets cover it */
  function combosAt(R, placed = R.placed) {
    const bets = table(R, placed);
    return R.wheel.map((p) => combosOf(bets.filter((b) => covers(b.chip.type, b.where, p.num)).map((b) => ({ type: b.chip.type, where: b.where }))).map((c) => c.id));
  }
  /* how many of each combo the chips down can make on their best pocket: { id: count } */
  function combosCan(R, placed = R.placed) {
    const best = {};
    for (const ids of combosAt(R, placed)) {
      const got = {};
      for (const id of ids) got[id] = (got[id] || 0) + 1;
      for (const id in got) best[id] = Math.max(best[id] || 0, got[id]);
    }
    return best;
  }
  /* the combos a run can make with the chip types it owns (pouch and hand), in CFG order. For the combo strip */
  const combosOwned = (R) => { const ts = new Set(R.pouch.concat(R.hand).map((c) => c.type)); return Object.keys(CFG.combos).filter((k) => !CFG.combos[k].needs || CFG.combos[k].needs.every((t) => ts.has(t))); };
  /* the combos putting this chip on this spot would add: [combo id]. Through combosCan */
  function comboGain(R, id, where, placed = R.placed, before = combosCan(R, placed)) {
    const after = combosCan(R, placed.concat([{ id, where }]));
    return Object.keys(after).filter((k) => after[k] > (before[k] || 0)).sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult);
  }
  /* combos one more chip from your hand could make: [{ id, type, where }], biggest first, one per combo. where is set only when one spot does it (a Stack) */
  function comboHints(R) {
    if (room(R) <= 0) return [];
    const before = combosCan(R), seen = {}, out = [];
    for (const c of R.hand) {
      if (R.placed.some((p) => p.id === c.id)) continue;
      for (const w of spots(c.type)) for (const k of comboGain(R, c.id, w, R.placed, before)) (seen[k] = seen[k] || []).push({ type: c.type, where: w });
    }
    for (const k of Object.keys(seen).sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult)) {
      const ways = seen[k], types = [...new Set(ways.map((x) => x.type))], wheres = [...new Set(ways.map((x) => x.type + ':' + x.where))];
      out.push({ id: k, type: types[0], where: wheres.length === 1 ? ways[0].where : null });
    }
    return out;
  }

  /* ---------- scoring ---------- */
  /* What one ball stopping on wheel pocket i would score, fired from the slot that is up. Changes nothing.
     placed: the chips put down, default the run's; pass another list to try a placement without making it.
     Every chip is a bet: a hit wins, a miss loses. The net, plus bonus Chips, never below 0, times Mult. */
  function scoreAt(R, i, placed = R.placed) {
    const p = R.wheel[i], boss = bossNow(R), B = BOSSES[boss] || {}, bets = table(R, placed), mc = slotCount(R, R.slot);
    const hits = [], misses = [], abil = { mult: 0, cash: 0 };
    for (const b of bets) {
      const c = b.chip, s = stakes(R, c), row = { id: c.id, type: c.type, where: b.where, ability: c.ability, held: !!b.held };
      if (covers(c.type, b.where, p.num)) {
        hits.push({ ...row, chips: s.win });
        const A = abilityOf(c), g = A && A.hit ? A.hit() : null;
        if (g) for (const k in abil) abil[k] += g[k] || 0;
      } else misses.push({ ...row, chips: -s.lose });
    }
    const hit = hits.length > 0;
    const won = sum(hits, (h) => h.chips), lost = -sum(misses, (m) => m.chips);
    // what the slot's modifiers add, one entry per modifier that did something, for the page
    const slotBy = [], slot = { mult: 0, chips: 0, cash: 0 };
    let times = 1;
    for (const m in mc) {
      const M = MODS[m], e = { mod: m, mult: 0, chips: 0, cash: 0, times: 1 };
      if (M.mult && !B.flat) e.mult = M.mult(mc[m]);
      if (M.times && !B.flat && hit) e.times = M.times(mc[m]);
      if (M.chips && hit) e.chips = M.chips(mc[m]);
      if (M.cash && hit) e.cash = M.cash(mc[m]);
      if (e.mult || e.chips || e.cash || e.times !== 1) slotBy.push(e);
      slot.mult += e.mult; slot.chips += e.chips; slot.cash += e.cash; times += e.times - 1; // times modifiers add: x2 and x2 make x3
    }
    const pocketChips = hit ? bonus(p, 'chips') : 0, pocketMult = bonus(p, 'mult'), pocketCash = hit ? bonus(p, 'cash') : 0;
    const combos = combosOf(hits), comboMult = sum(combos, (c) => c.mult);
    const net = won - lost + pocketChips + slot.chips, chips = Math.max(0, net); // a losing net scores 0: a spin never lowers your score
    const baseMult = CFG.chamber.baseMult, heroMult = charMult(R);
    let mult = (baseMult + slot.mult + pocketMult + comboMult + (hit ? abil.mult : 0) + heroMult) * times;
    const distinct = new Set(bets.map((b) => b.chip.type + ':' + b.where)).size;
    const cap = B.cap ? B.cap(distinct) : null, capped = cap != null && mult > cap;
    if (capped) mult = cap;
    return {
      pocket: { ...p }, index: i, slot: R.slot, boss, hits, misses, won, lost, net, chips,
      pocketChips, pocketMult, pocketCash, slotBy, slotChips: slot.chips, slotMult: baseMult + slot.mult, times,
      combos, comboMult, abilityMult: hit ? abil.mult : 0, abilityCash: hit ? abil.cash : 0, heroMult, cap: capped ? cap : null,
      mult, total: chips * mult, cash: hit ? pocketCash + slot.cash + abil.cash : 0,
    };
  }
  /* what a placement can bring from one ball: every distinct result with its chance, best first. Through scoreAt. Changes nothing.
     A row is one result: the bets that hit (hits, bet names), any bonus pocket that changed the score (kinds), the pockets it covers (pockets).
     Past `most` scoring rows the smallest are merged into one row with a range (other: true). Then one row for hits that cancel out (cancel: true),
     then one row for everything missing (none). Both score nothing */
  function outcomes(R, placed = R.placed, most = 4) {
    const g = {};
    R.wheel.forEach((p, i) => {
      const s = scoreAt(R, i, placed), hits = [...new Set(s.hits.map((h) => betName(h.type, h.where)))];
      const kinds = s.total ? Object.keys(CFG.kinds).filter((k) => (k === 'mult' ? s.pocketMult : k === 'chips' ? s.pocketChips : 0)) : [];
      const key = s.total ? s.chips + 'x' + s.mult + '|' + hits.join('+') + '|' + kinds.join('+') : hits.length ? 'cancel' : 'none';
      const o = g[key] || (g[key] = { n: 0, hits, kinds, combos: s.total ? s.combos.map((c) => c.id) : [], pockets: [], sets: [], chips: [s.total ? s.chips : 0, s.total ? s.chips : 0], mult: [s.mult, s.mult], total: [s.total, s.total] });
      o.n++; o.pockets.push(i);
      if (key === 'cancel' && !o.sets.some((x) => x.join('+') === hits.join('+'))) o.sets.push(hits);
    });
    const merge = (a, b) => ({ n: a.n + b.n, hits: [], kinds: [], combos: [], other: true, pockets: a.pockets.concat(b.pockets), chips: [Math.min(a.chips[0], b.chips[0]), Math.max(a.chips[1], b.chips[1])], mult: [Math.min(a.mult[0], b.mult[0]), Math.max(a.mult[1], b.mult[1])], total: [Math.min(a.total[0], b.total[0]), Math.max(a.total[1], b.total[1])] });
    const cancel = g.cancel, none = g.none; delete g.cancel; delete g.none;
    let rows = Object.values(g).sort((a, b) => b.total[1] - a.total[1] || b.n - a.n);
    if (rows.length > most) rows = rows.slice(0, most - 1).concat(rows.slice(most - 1).reduce(merge));
    if (cancel) rows.push({ ...cancel, chips: [0, 0], none: true, cancel: true });
    if (none) rows.push({ ...none, chips: [0, 0], none: true });
    return rows.map((o) => ({ ...o, pct: Math.round((100 * o.n) / R.wheel.length), say: say.outcome(o) }));
  }
  /* the average score of a placement: one ball over every pocket through scoreAt, times the balls the slot fires. For the bots; changes nothing */
  const expect = (R, placed = R.placed) => (ballsOf(R, R.slot) * sum(R.wheel.map((p, i) => i), (i) => scoreAt(R, i, placed).total)) / R.wheel.length;
  /* the most Mult a placement's combos can add on one pocket, through scoreAt. Changes nothing */
  const bestCombo = (R, placed = R.placed) => R.wheel.reduce((a, p, i) => { const s = scoreAt(R, i, placed); return s.comboMult > a.comboMult ? s : a; }, { comboMult: 0, combos: [] }).combos;

  /* ---------- the spin ---------- */
  /* forced: a pocket index, or a list of them used in order (one per roll, the last repeats), for tests. Chips kept on the table alone can be spun */
  function spin(R, forced) {
    if (R.phase !== 'place' || !(R.placed.length || R.held.length)) return false;
    const n = ballsOf(R, R.slot), rolls = rollsOf(R, R.slot);
    let q = 0;
    const roll = () => (forced == null ? Math.floor(rnd() * R.wheel.length) : Array.isArray(forced) ? forced[Math.min(q++, forced.length - 1)] : forced);
    // each ball scores on its own; a ball that missed rolls again while the slot has rolls left
    const balls = [];
    for (let b = 0; b < n; b++) {
      const missed = [];
      let res = null;
      for (let k = 0; k < rolls; k++) { res = scoreAt(R, roll()); if (res.hits.length || k === rolls - 1) break; missed.push(res.pocket.num); }
      res.missed = missed;
      balls.push(res);
    }
    const first = balls[0], boss = first.boss;
    const res = { balls, slot: R.slot, boss, total: sum(balls, (b) => b.total), cash: sum(balls, (b) => b.cash), locked: 0, kept: 0, back: 0 };
    const hitIds = new Set(balls.flatMap((b) => b.hits.map((h) => h.id)));
    const anyHit = hitIds.size > 0, bets = table(R);
    R.score += res.total;
    R.cash += res.cash;
    if (anyHit) R.stats.sum.spinsWon++;
    R.stats.sum.combos += sum(balls, (b) => b.combos.length);
    R.stats.max.bestSpin = Math.max(R.stats.max.bestSpin, res.total);
    // where every chip goes next. A boss zero locks the whole table only if every ball stopped on a zero and nothing hit
    const lock = !!(BOSSES[boss] || {}).lock && !anyHit && balls.every((b) => isZero(b.pocket.num));
    const served = R.held.filter((h) => h.locked).map((h) => h.chip), onTable = new Set(bets.map((b) => b.chip.id));
    const held = [], back = [];
    for (const b of bets) {
      const A = abilityOf(b.chip) || {}, didHit = hitIds.has(b.chip.id);
      if (lock) held.push({ chip: b.chip, where: b.where, locked: true });
      else if (!didHit && A.stays) held.push({ chip: b.chip, where: b.where, locked: false });
      else if (didHit && A.returns) back.push(b.chip);
      else R.discard.push(b.chip);
    }
    R.discard.push(...R.hand.filter((c) => !onTable.has(c.id)), ...served);
    R.held = held;
    R.back = back;
    res.locked = held.filter((h) => h.locked).length;
    res.kept = held.length - res.locked;
    res.back = back.length;
    R.slot = (R.slot + 1) % R.chamber.length;
    R.spinsLeft--;
    R.last = res;
    R.log.push({
      round: R.round, spin: CFG.spins - R.spinsLeft, placed: bets.map((b) => betName(b.chip.type, b.where) + (b.chip.ability ? ' (' + CFG.abilities[b.chip.ability].name + ')' : '')).join(' + '),
      landed: balls.map((b) => b.pocket.num).join(' '), bounced: balls.flatMap((b) => b.missed).join(' '),
      slot: res.slot + 1, mods: R.chamber[res.slot].mods.map((m) => m.id + (m.n > 1 ? 'x' + m.n : '')).join('+'), boss: boss || '',
      combos: balls.flatMap((b) => b.combos.map((c) => c.id)).join(' '), net: sum(balls, (b) => b.net), chips: sum(balls, (b) => b.chips), mult: balls.map((b) => b.mult).join(' '),
      cash: res.cash, total: res.total, score: R.score, target: target(R), locked: res.locked,
    });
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
      R.cleared = { round: R.round, score: R.score, target: target(R), pay, spare: R.spinsLeft, boss: isBossRound(R.round) };
      R.stats.sum.roundsCleared++;
      if (isBossRound(R.round)) R.stats.sum.bossesBeaten++;
      R.held = []; R.back = []; R.placed = [];
      if (R.round >= roundsInRun()) { R.over = 'won'; R.phase = 'over'; return true; }
      R.phase = 'shop';
      R.offers = null;
      stock(R);
      return true;
    }
    if (R.spinsLeft <= 0) { R.over = 'lost'; R.phase = 'over'; return true; }
    R.phase = 'place';
    deal(R);
    return true;
  }
  /* leave the shop. The next round starts, or the menu of the next floor when the last round was a boss */
  function nextRound(R) {
    if (R.phase !== 'shop' || opened(R) >= 0) return false; // an opened bundle must be used first
    R.round++;
    R.score = 0;
    R.spinsLeft = CFG.spins;
    R.last = null;
    R.acted = false;
    R.draw = shuffle(R.pouch.slice());
    R.discard = [];
    if (floorOf(R.round) !== floorOf(R.round - 1)) { R.phase = 'floor'; R.hand = []; return true; }
    R.phase = 'place';
    deal(R);
    return true;
  }
  /* leave the floor menu and sit down to the floor's first round */
  function enter(R) {
    if (R.phase !== 'floor') return false;
    R.phase = 'place';
    deal(R);
    return true;
  }
  /* what the floor menu shows: every round of a floor with its target, and the boss rule on the last */
  const floorPlan = (R, floor = floorOf(R.round)) => Array.from({ length: perFloor() }, (_, k) => {
    const round = (floor - 1) * perFloor() + k + 1;
    return { round, target: targetOf(round, R.challenge), boss: isBossRound(round) ? bossOf(R, floor) : null };
  });

  /* ---------- the shop ---------- */
  const colorName = (n) => (REDS.has(n) ? 'Red' : 'Black');
  /* what a pocket bonus says, e.g. "+2 Mult". n defaults to what one pocket of that kind adds */
  const kindSay = (kind, n) => (kind ? CFG.kinds[kind].say(n == null ? CFG.kinds[kind].add : n) : '');
  /* the full sentence for a pocket kind, e.g. "Mult pocket: +2 Mult when the ball lands there" */
  const kindLine = (kind, n) => (kind ? CFG.kinds[kind].name + ' pocket: ' + kindSay(kind, n) + ' ' + CFG.kinds[kind].when : '');
  const rareChance = (R) => CFG.tiers.rareBase + CFG.tiers.rarePerRound * (R.round - 1);
  const tierRoll = (R) => (rnd() < rareChance(R) ? 'rare' : 'common');
  const strength = (tier) => (tier === 'rare' ? CFG.tiers.strength : 1);
  const pool = (R, kind, table) => Object.keys(table).filter((id) => has(R, kind, id));
  const bare = (R) => R.pouch.filter((c) => !c.ability);
  /* Every kind of shop offer, in one place: how to roll one, what the player has to pick, what buying it does, and its text.
     asks(o, a): the picks needed, in order, given the picks made so far. 'at' a pocket on the wheel, 'chip' a chip in the pouch, 'slot' a chamber slot, 'item' one of a bundle's items.
     room(R): how many of this kind the run can still take (missing: any number). An offer with `opens` is paid for when opened and only then shows what's inside.
     Shop code, the page and the bots never name an offer type: a new offer is one entry here plus its numbers in CFG.offers. */
  const OFFERS = {
    pocket: {
      roll(R, o) {
        const P = CFG.offers.pocket;
        o.tier = tierRoll(R);
        o.num = pick(NUMS);
        o.kind = o.tier === 'rare' || rnd() < P.kindChance ? pick(KINDS()) : null;
        o.amount = o.kind ? CFG.kinds[o.kind].add * strength(o.tier) : 0;
        o.cost = o.tier === 'rare' ? P.cost.rare : o.kind ? P.cost.kind : P.cost.plain;
      },
      asks: () => ['at'],
      ok: (R, o, a) => !!R.wheel[a.at] && !isZero(R.wheel[a.at].num),
      apply(R, o, a) { R.wheel[a.at] = pocket(o.num); if (o.kind) R.wheel[a.at][o.kind] = o.amount; },
      // name: what you get. kind: the pocket kind's sentence, if it has one. line: how it goes on the wheel
      text: (o) => ({ name: colorName(o.num) + ' ' + o.num + ' pocket', kind: kindLine(o.kind, o.amount), line: 'Puts a ' + colorName(o.num).toLowerCase() + ' ' + o.num + ' on your wheel. You pick which pocket it replaces.' }),
    },
    chip: {
      roll(R, o) {
        o.tier = tierRoll(R);
        o.type = pick(pool(R, 'type', CFG.types));
        o.ability = o.tier === 'rare' ? pick(pool(R, 'ability', ABILITIES).filter((a) => CFG.abilities[a])) : null;
        o.cost = CFG.types[o.type].cost + (o.ability ? CFG.offers.chip.rareExtra : 0);
      },
      asks: () => [],
      ok: () => true,
      apply(R, o) { R.pouch.push(chip(o.type, R.nextId++, o.ability, o.cost)); },
      text: (o) => ({ name: CFG.types[o.type].name + ' chip' + (o.ability ? ' with ' + CFG.abilities[o.ability].name : ''), kind: '', line: say.typeLine(o.type) + (o.ability ? ' ' + CFG.abilities[o.ability].name + ': ' + abilityText(o.ability) : '') + ' Goes in your pouch.' }),
    },
    ability: {
      roll(R, o) { o.ability = pick(pool(R, 'ability', ABILITIES).filter((a) => CFG.abilities[a])); o.cost = CFG.abilities[o.ability].cost; },
      room: (R) => bare(R).length,
      asks: () => ['chip'],
      ok: (R, o, a) => bare(R).some((x) => x.id === a.id),
      apply(R, o, a) { R.pouch.find((x) => x.id === a.id).ability = o.ability; },
      text: (o) => ({ name: CFG.abilities[o.ability].name + ' chip ability', kind: '', line: abilityText(o.ability) + ' Pick a chip in your pouch that has no ability yet.' }),
    },
    mod: {
      roll(R, o) { o.tier = tierRoll(R); o.mod = pick(pool(R, 'mod', MODS).filter((m) => CFG.mods[m])); o.n = strength(o.tier); o.cost = CFG.mods[o.mod].cost * (o.tier === 'rare' ? CFG.offers.mod.rareCost : 1); },
      room: (R) => sum(R.chamber.map((s, i) => i), (i) => slotRoom(R, i)),
      asks: () => ['slot'],
      ok: (R, o, a) => a.s >= 0 && a.s < R.chamber.length && slotRoom(R, a.s) > 0,
      apply(R, o, a) { R.chamber[a.s].mods.push({ id: o.mod, n: o.n }); },
      text: (o) => ({ name: CFG.mods[o.mod].name + ' modifier', kind: '', line: modText(o.mod, o.n) + ' Pick a slot with room (each holds up to ' + CFG.chamber.maxMods + ').' }),
    },
    bundle: {
      opens: true, // you pay to open it, and only then see what's inside (see open)
      roll(R, o) {
        const B = CFG.offers.bundle;
        o.tier = rnd() < B.rareChance ? 'rare' : 'common';
        o.of = pick(Object.keys(OFFERS).filter((k) => CFG.offers[k] && CFG.offers[k].bundle));
        o.cost = B[o.tier].cost; o.picks = B[o.tier].pick; o.taken = [];
        o.items = [];
        for (let g = 0; o.items.length < B[o.tier].choices && g < 200; g++) {
          const it = { cat: o.of, tier: 'common' };
          OFFERS[o.of].roll(R, it);
          if (g < 150 && o.items.some((x) => OFFERS[o.of].text(x).name === OFFERS[o.of].text(it).name && x.tier === it.tier)) continue; // no two the same, while there are enough different ones
          o.items.push(it);
        }
      },
      canOpen: (R, o) => !OFFERS[o.of].room || OFFERS[o.of].room(R) >= o.picks,
      asks: (o, a) => (a.item == null || !o.items[a.item] ? ['item'] : ['item'].concat(OFFERS[o.of].asks(o.items[a.item], a))),
      ok: (R, o, a) => !!o.items[a.item] && !o.taken.includes(a.item) && OFFERS[o.of].ok(R, o.items[a.item], a),
      apply(R, o, a) { OFFERS[o.of].apply(R, o.items[a.item], a); o.taken.push(a.item); },
      done: (o) => o.taken.length >= o.picks,
      text: (o) => { const B = CFG.offers.bundle[o.tier], N = CFG.offers[o.of].bundle; return { name: (o.tier === 'rare' ? 'Rare ' + N[0] : N[0][0].toUpperCase() + N[0].slice(1)) + ' bundle', kind: '', line: 'Holds ' + B.choices + ' hidden ' + N[1] + '. Pay to open it, then pick ' + B.pick + '. You can\'t skip.' }; },
    },
  };
  /* one random offer for a shelf, from the weights in CFG.offers */
  function makeOffer(R, shelf) {
    const cats = Object.keys(OFFERS).filter((k) => CFG.offers[k] && CFG.offers[k].shelf === shelf), total = sum(cats, (k) => CFG.offers[k].weight);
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
  const asks = (o, a = {}) => OFFERS[o.cat].asks(o, a);
  const offerText = (o) => OFFERS[o.cat].text(o);
  /* can this offer be taken at all right now: is there room for it (a free slot, a chip with no ability), and for a bundle, room for every pick */
  const usable = (R, o) => (OFFERS[o.cat].opens ? o.open || OFFERS[o.cat].canOpen(R, o) : !OFFERS[o.cat].room || OFFERS[o.cat].room(R) > 0);
  /* an offer that opens (a bundle) is paid for when it is opened, and only then shows what's inside.
     Once open it stays on the shelf, paid, until every pick is made; the round can't start before that. */
  function open(R, i) {
    const o = R.offers && R.offers[i];
    if (!o || o.sold || o.open || !OFFERS[o.cat].opens || !OFFERS[o.cat].canOpen(R, o) || !spend(R, o.cost)) return false;
    o.open = true;
    return true;
  }
  const opened = (R) => (R.offers || []).findIndex((o) => o.open && !o.sold);
  /* buy offer i with the picks in a ({ at, id, s, item }). A bad pick charges nothing.
     An offer that opens is opened here too if it isn't yet (bots and tests buy in one step); it is sold once every pick it gives is made */
  function buy(R, i, a) {
    const o = R.offers && R.offers[i];
    a = a || {};
    if (!o || o.sold || R.phase !== 'shop' || (!o.open && R.cash < o.cost) || !OFFERS[o.cat].ok(R, o, a)) return false;
    if (!o.open && OFFERS[o.cat].opens) { if (!open(R, i)) return false; } else if (!o.open) spend(R, o.cost);
    OFFERS[o.cat].apply(R, o, a);
    o.sold = OFFERS[o.cat].done ? OFFERS[o.cat].done(o) : true;
    return true;
  }
  function reroll(R) { if (!spend(R, CFG.shop.reroll)) return false; stock(R, ['main']); return true; }
  /* what a chip sells for: a share of what it cost, rounded down; a chip you started with sells for a set price */
  const sellPrice = (c) => (c.paid == null ? CFG.sell.starting : Math.floor(c.paid * CFG.sell.share));
  const canSell = (R) => R.phase === 'shop' && R.pouch.length > minPouch(R);
  /* sell a chip from your pouch, in the shop. The pouch never goes below its minimum */
  function sell(R, id) {
    const k = R.pouch.findIndex((x) => x.id === id);
    if (!canSell(R) || k < 0) return false;
    R.cash += sellPrice(R.pouch[k]);
    R.pouch.splice(k, 1);
    return true;
  }

  /* ---------- words ---------- */
  /* Sentences the page shows that state a rule. Built from CFG here so a number change changes the words, and test.js can check them. */
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const word = (n) => WORDS[n] || String(n);
  /* a list read out loud: "a", "a and b", "a, b and c" */
  function andJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  const an = (name) => (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name;
  const say = {
    // a bet type in one line, for chip offers: "Covers 12 numbers and pays 2 to 1: bet 10, win 20."
    typeLine: (t) => { const T = CFG.types[t]; return 'Covers ' + T.covers + (T.covers > 1 ? ' numbers.' : ' number.') + ' Pays ' + T.odds + ' to 1: bet ' + CFG.bet + ', win ' + CFG.bet * T.odds + '.'; },
    // on a chip and on a spot: what the bet does
    winLose: (s) => 'win ' + s.win + ' / lose ' + s.lose,
    // the start screen
    betRule: () => 'Each spin you draw ' + CFG.hand + ' chips and place up to ' + CFG.place + '. Each chip bets ' + CFG.bet + ', like real roulette: if it hits, it wins at roulette odds, and if it misses, you lose the ' + CFG.bet + '. You can stack chips on one bet.',
    scoreRule: () => 'Add up your wins, take off your losses, add any bonus Chips, then multiply by your Mult. That\'s your score for the spin. A spin never lowers your score.',
    chamberRule: () => 'The chamber has ' + CFG.chamber.slots + ' slots. Each spin fires the next slot, and that slot\'s modifiers apply to the spin. A slot holds up to ' + CFG.chamber.maxMods + ' modifiers. The chamber picks up where it left off next round.',
    zeroRule: () => { const T = Object.keys(CFG.types).filter((t) => CFG.types[t].zeros).map((t) => CFG.types[t].name); return 'The wheel has a ' + ZEROS.join(' and a ') + '. Every bet loses on a zero' + (T.length ? ', unless you have ' + an(T.join(' or ')) + ' chip on that exact number.' : '.'); },
    runRule: () => CFG.house.floors + ' floors. Each floor is ' + CFG.house.rounds + ' rounds, then a boss round with its own rule. You get ' + CFG.spins + ' spins to hit each round\'s target. Miss it and the run ends.',
    // a combo's rule, built from its shape
    comboRule: (id) => { const K = CFG.combos[id]; return '+' + K.mult + ' Mult when ' + (K.same ? 'a bet with ' + K.same + ' chips on it hits' : andJoin(K.needs.map((t) => an(CFG.types[t].name) + ' chip')) + (K.needs.length > 2 ? ' all hit' : ' both hit')) + '.'; },
    // under the wheel before any chip is down
    tapChip: () => 'Tap a chip, then pick where it goes.',
    // the place screen, while chips are locked by the boss's zero
    lockedNow: (n) => (n === 1 ? 'One chip is locked on the table. It counts as 1 of your ' + CFG.place + ' chips and scores nothing this spin.' : word(n) + ' chips are locked on the table. Each counts as 1 of your ' + CFG.place + ' chips and scores nothing this spin.'),
    // the result screen, when the boss's zero locks your chips
    lockedBy: (n) => 'You had no chip on the zero, so ' + (n === 1 ? 'your chip is' : 'your ' + word(n).toLowerCase() + ' chips are') + ' locked on the table for the next spin.',
    // chips kept on the table by an ability
    keptNow: (n) => (n === 1 ? 'One chip stayed on the table from the last spin. It bets again and doesn\'t count toward your ' + CFG.place + ' chips.' : word(n) + ' chips stayed on the table from the last spin. They bet again and don\'t count toward your ' + CFG.place + ' chips.'),
    balls: (n) => 'This slot fires ' + n + ' balls. Each one scores on its own.',
    // the result screen: a chip an ability kept on the table, and one it sends back to your hand
    kept: (n) => (n === 1 ? 'Your ' + CFG.abilities.sticky.name + ' chip missed, so it stays on the table next spin.' : 'Your ' + word(n).toLowerCase() + ' ' + CFG.abilities.sticky.name + ' chips missed, so they stay on the table next spin.'),
    back: (n) => (n === 1 ? 'Your ' + CFG.abilities.homing.name + ' chip hit, so it comes back to your hand next spin.' : 'Your ' + word(n).toLowerCase() + ' ' + CFG.abilities.homing.name + ' chips hit, so they come back to your hand next spin.'),
    // the result screen, when the losses are as big as the wins
    noNet: () => 'Your losses cancel your wins, so this scores 0.',
    // under the outcome box
    tapRow: () => 'Tap a row to see its pockets on the wheel.',
    // a row of the outcome box: what has to happen for it
    outcome: (o) => (o.cancel ? (o.sets.length === 1 ? andJoin(o.sets[0]) + (o.sets[0].length > 1 ? ' hit' : ' hits') + ', but a miss cancels it out' : 'Hits canceled out by misses')
      : o.none ? 'Nothing hits' : o.other ? 'Smaller wins'
      : andJoin(o.hits) + (o.hits.length > 1 ? ' hit' : ' hits') + (o.kinds.length ? ' ' + an(andJoin(o.kinds.map((k) => CFG.kinds[k].name))) + ' pocket' : '')
        + (o.combos && o.combos.length ? ': ' + andJoin(o.combos.map((k) => CFG.combos[k].name)) : '')).replace(/ (hit)(:|$)/, (m, h, e) => (o.combos && o.combos.length ? (o.hits.length > 2 ? ' all hit' : ' both hit') : ' hit') + e),
    // under the outcome box: a combo one more chip could make. h: from comboHints
    comboHint: (h) => { const K = CFG.combos[h.id]; return (K.same ? '1 more chip on ' + betName(h.type, h.where) : an(CFG.types[h.type].name).replace(/^a/, 'A') + ' chip' + (h.where != null ? ' on ' + spotName(h.type, h.where) : '')) + ' makes ' + an(K.name) + (K.same ? ' if it hits' : ' if both hit') + ': +' + K.mult + ' Mult.'; },
    // the combo strip: what a combo needs, short. "Even Money & Dozen", "3 chips on one spot"
    comboShape: (id) => { const K = CFG.combos[id]; return K.same ? K.same + ' chips on one spot' : K.needs.map((t) => CFG.types[t].name).join(' & '); },
    // on a spot button: the combo putting the chip there makes
    comboTag: (id) => CFG.combos[id].name + ' +' + CFG.combos[id].mult + ' Mult',
    // a boss round, on a spin the character keeps the boss rule off
    shielded: () => 'The boss rule doesn\'t apply to this spin.',
    // the character's once-a-round action, when it asks for a slot
    actSlot: () => 'Once a round: tap a slot to make it fire next.',
    // the shop: how far off the boss is. n: plain rounds still to play before it
    bossAhead: (n) => (n === 0 ? 'Next round is the boss.' : n === 1 ? 'The boss comes after 1 more round.' : 'The boss comes after ' + n + ' more rounds.'),
    // the floor menu
    floorRule: () => 'You get ' + CFG.spins + ' spins a round to reach its target. Clearing a round pays $' + CFG.cash.perRound + ', plus $' + CFG.cash.perSpare + ' for each spin you didn\'t need.',
    clearedPay: (cl) => 'You get $' + cl.pay + (cl.spare ? ': $' + CFG.cash.perRound + ', plus $' + CFG.cash.perSpare * cl.spare + ' for the ' + cl.spare + (cl.spare === 1 ? ' spin' : ' spins') + ' left' : '') + '.',
    sellRule: (R) => 'Sell a chip for half what it cost (a starting chip sells for $' + CFG.sell.starting + '). Your pouch can\'t go below ' + minPouch(R) + ' chips.',
    moveRule: () => 'Tap a modifier, then a slot with room, to move it for $' + CFG.shop.move + '.',
    floorTitle: (f) => 'Floor ' + f + ' of ' + CFG.house.floors,
    // what an unlock opens and how: { name, how }
    unlock: (u) => {
      const U = CFG.unlocks[u];
      const name = U.kind === 'type' ? CFG.types[U.id].name + ' chip' : U.kind === 'mod' ? CFG.mods[U.id].name + ' modifier' : U.kind === 'ability' ? CFG.abilities[U.id].name + ' chip ability' : U.kind === 'char' ? CFG.chars[U.id].name : CFG.challenges[U.id].name + ' challenge';
      const what = U.kind === 'type' ? say.typeLine(U.id) : U.kind === 'mod' ? modText(U.id) : U.kind === 'ability' ? abilityText(U.id) : U.kind === 'char' ? charText(U.id) : 'Every target is ' + CFG.challenges[U.id].targets + ' times as high.';
      return { name, what, how: CFG.stats[U.stat](U.at) };
    },
  };
  return {
    CFG, SAVE_V, PROFILE_V, ORDER, NUMS, REDS, isZero, setRandom, seeded,
    OFFERS, MODS, ABILITIES, BOSSES, CHARS, BY,
    newProfile, fullProfile, canLoadProfile, progress, bank, lockOf, openWith, has,
    newRun, canLoad, target, targetOf, floorOf, isBossRound, roundsInRun, floorPlan, bossOf, bossNow, bossText,
    charText, handSize, minPouch, canAct, act,
    modText, slotCount, slotMult, slotRoom, ballsOf, rollsOf, moveMod,
    abilityText, covers, spots, spotName, betName, covered, odds, bonus,
    room, place, unplace, table, stakes, combosOf, combosAt, combosCan, combosOwned, comboGain, comboHints, scoreAt, outcomes, expect, bestCombo,
    spin, next, nextRound, enter,
    open, opened, buy, asks, usable, offerText, reroll, sellPrice, canSell, sell,
    kindSay, kindLine, say, andJoin,
  };
})();
if (typeof module !== 'undefined') module.exports = RB;
