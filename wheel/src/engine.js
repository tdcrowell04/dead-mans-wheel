/* Roulette builder: the rules of one run, and the progress kept between runs. Shared by the page, the bots and the tests.
   Every number lives in CFG. Six systems, one model:
   - The pouch: you draw chips and bet them like real roulette. Each chip is a bet; chips stack; a win pays the bet at its odds, a miss loses the bet.
     Bets that hit in the right shapes form combos (CFG.combos). A chip can carry one ability (ABILITIES).
   - The chamber: six slots fire in order, one per spin. A slot carries up to three modifiers (MODS).
   - The posse: up to five Possemen who stay all run and change how a spin scores (POSSE). Their order matters only to one that copies its neighbor.
   - The house: floors of rounds ending in a boss with one rule (BOSSES), and the zeros.
   - The shop: Possemen on the main shelf, chamber modifiers, and bundles of chips, pockets and modifiers (OFFERS).
   - The character: picked at the start of a run, one ability (CHARS).
   Scoring, one route: scoreAt works out one ball on one pocket. The net of every chip on the table (wins less losses, plus bonus Score), never below 0, times Mult.
   spin is the only thing that applies a result. */
const RB = (() => {
  const CFG = {
    hand: 5, // chips drawn each spin
    place: 3, // most you may place
    spins: 7, // spins in a round
    bet: 10, // what one chip bets
    // The house: a run is `floors` floors, each `rounds` plain rounds and then a boss round. A run meets every boss rule once, in a new order each run, and then the final boss:
    // so floors is the number of boss rules in CFG.bosses, the final boss included (test.js checks).
    house: { floors: 8, rounds: 2 },
    // Score needed each round, one row per floor; the last number in a row is the boss. Placeholders until playtests.
    targets: [[60, 90, 150], [200, 260, 360], [420, 500, 650], [720, 820, 1000], [1080, 1200, 1450], [1600, 1800, 2200], [2300, 2500, 2900], [3100, 3450, 5500]],
    targetStep: 5, // targets are rounded to this after a challenge raises them
    // Harder challenges, opened by winning. targets: what every target is multiplied by.
    challenges: [{ name: 'Normal', targets: 1 }, { name: 'Hard', targets: 1.5 }, { name: 'Harder', targets: 2.25 }], // three levels (Triston, 2026-12-24: "I also only want normal hard and harder")
    cash: { start: 4, perRound: 4, perSpare: 1 }, // paid for clearing a round, plus $1 for each spin you did not need
    // The four rarities, lowest first. Every item has one fixed rarity. cost: what a Posseman of that rarity costs.
    rarity: {
      common: { name: 'Common', color: '#b9ab92', cost: 4 },
      uncommon: { name: 'Uncommon', color: '#4fa3ff', cost: 6 },
      rare: { name: 'Rare', color: '#ff6b57', cost: 8 },
      legendary: { name: 'Legendary', color: '#d58bff', cost: 12 },
    },
    // The chance of each rarity. posse: a Posseman on the main shelf. item: an item in a bundle or on the chamber shelf. rareItem: an item in a rare bundle.
    // A rarity with nothing to offer (nothing of it unlocked, or none exists for that kind of item) gives the next one down.
    odds: {
      posse: { common: 0.7, uncommon: 0.23, rare: 0.06, legendary: 0.01 },
      item: { common: 0.7, uncommon: 0.25, rare: 0.05 },
      rareItem: { common: 0.4, uncommon: 0.35, rare: 0.2, legendary: 0.05 },
    },
    // Bet types. covers = how many numbers. odds = what a win pays per 1 bet (real roulette odds).
    // A bet covers a block of `covers` numbers in a row (1 to 12, 13 to 24...), or with `by` one side of a split of the numbers (see BY).
    types: {
      evens: { name: 'Even Money', covers: 18, odds: 1, rarity: 'common', by: 'evens' }, // goes on Red, Black, Odd or Even
      dozen: { name: 'Dozen', covers: 12, odds: 2, rarity: 'common' },
      column: { name: 'Column', covers: 12, odds: 2, rarity: 'common', by: 'column' }, // 1, 4, 7... 34; 2, 5, 8... 35; 3, 6, 9... 36
      line: { name: 'Line', covers: 6, odds: 5, rarity: 'uncommon' },
      quad: { name: 'Quad', covers: 4, odds: 8, rarity: 'uncommon' }, // a run of 4 numbers (1 to 4, 5 to 8...): a corner bet's chance and pay. Not called Corner, because a real corner is a square on the table
      street: { name: 'Street', covers: 3, odds: 11, rarity: 'rare' },
      duo: { name: 'Duo', covers: 2, odds: 17, rarity: 'rare' }, // a pair of numbers (1 and 2, 3 and 4...): a split bet's chance and pay. Not called Split, which is a table shape
      straight: { name: 'Straight', covers: 1, odds: 35, rarity: 'rare', zeros: true }, // zeros: this bet can also go on 0 or 00, at the same odds
    },
    // The house's pockets, 0 and 00: every bet that is not on that zero loses there. Nothing can replace one.
    zeros: { color: '#1e6b3c' },
    pouch: ['evens', 'evens', 'evens', 'evens', 'evens', 'evens', 'dozen', 'dozen', 'dozen', 'dozen', 'dozen', 'dozen'], // what you start with
    posseMax: 5, // most Possemen you can have
    sell: { share: 0.5 }, // a Posseman sells for this share of what it cost, rounded down
    // The shop has shelves. Each visit fills each shelf with random offers of the types that belong to it. New offers refreshes the main shelf only.
    shelves: { main: 3, chamber: 2, bundles: 2 },
    /* how long the show takes; no rule reads these. spin: seconds until the first ball settles, how many times it goes round the wheel first, and how many times the wheel itself turns.
       tally: milliseconds a scoring step is held (never under min, never over max), set so a long tally lasts about `whole` */
    playtest: true, // playtest tools on the page (the Copy run buttons). Set to false for a public release: they are gone, and nothing else changes
    pace: { spin: { settle: 3.6, ballTurns: 3.2, wheelTurns: 2 }, tally: { min: 200, max: 560, whole: 6500 } },
    shop: { reroll: 1, minPouch: 5, move: 2, cut: 1 }, // move: what moving a modifier to another slot costs. cut: what removing a chip from your pouch costs
    // Numbers for each shop offer. What each offer does lives in OFFERS below.
    // on: the shelves it shows on, with its weight there (the main shelf is Possemen, with a 1 in 6 chance of a bundle). odds: its row in CFG.odds.
    // bundle: what this kind is called on a bundle. A kind with no `on` comes only from bundles.
    offers: {
      posse: { on: { main: 5 }, odds: 'posse' },
      mod: { on: { chamber: 1 }, odds: 'item', bundle: ['chamber modifier', 'chamber modifiers'] }, // costs the modifier's cost
      chip: { bundle: ['chip', 'chips'] },
      pocket: { bonus: { common: 0, uncommon: 1, rare: 2 }, bundle: ['pocket', 'pockets'] }, // bonus: how many times a pocket kind's bonus a pocket of that rarity carries (0: a plain number)
      bundle: { on: { main: 1, bundles: 1 }, rareChance: 0.2, common: { cost: 4, choices: 3, pick: 1, odds: 'item' }, rare: { cost: 8, choices: 5, pick: 2, odds: 'rareItem' } },
    },
    // The chamber: slots fire in order, one per spin, and keep turning across rounds. A slot fires at baseMult and holds up to maxMods modifiers.
    chamber: { slots: 6, baseMult: 1, maxMods: 3 },
    // Chamber modifiers. What each does lives in MODS below; its numbers, name, price, rarity and color live here.
    mods: {
      mult: { name: 'Mult', color: '#9be15d', rarity: 'common', add: 2, cost: 3 },
      chips: { name: 'Score', color: '#6fb7e9', rarity: 'common', add: 10, cost: 2 },
      cash: { name: 'Cash', color: '#e6b450', rarity: 'common', add: 2, cost: 2 },
      bounce: { name: 'Bounce', color: '#b58be0', rarity: 'uncommon', rolls: 1, cost: 3 },
      magnet: { name: 'Magnet', color: '#ff7eb6', rarity: 'uncommon', pull: 1, cost: 4 }, // each copy adds `pull` to the weight of every pocket you have a chip on (1 + copies: double, triple)
    },
    // Chip abilities, one per chip. An ability chip is its own chip, found in chip bundles. What each does lives in ABILITIES below.
    abilities: {
      charm: { name: 'Charm', rarity: 'uncommon', mult: 1 },
      golden: { name: 'Golden', rarity: 'uncommon', cash: 1 },
      wild: { name: 'Wild', rarity: 'rare' },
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
      repeat: { pays: 0.5 }, // a chip on a spot that had a chip on it last spin pays this share
      final: {}, // the final boss, always on the last floor: each spin one of the run's other boss rules is in force, in the order the run met them
    },
    // Characters: one ability each. What each does lives in CHARS below.
    chars: {
      sheriff: { name: 'The Sheriff', mult: 3 },
      desperado: { name: 'The Desperado', mult: 1 }, // per chip the pouch is under its starting size, down to the pouch minimum
      sharpshooter: { name: 'The Sharpshooter' },
      quickhand: { name: 'The Quick Hand', extra: 1 },
    },
    // Pocket bonuses. A pocket can carry any mix of them; they add up.
    kinds: {
      mult: { name: 'Mult', color: '#9be15d', add: 2, say: (n) => '+' + n + ' Mult', when: 'when the ball lands there' },
      chips: { name: 'Score', color: '#6fb7e9', add: 30, say: (n) => '+' + n + ' Score', when: 'when the ball lands there, if any of your chips hit' },
      cash: { name: 'Cash', color: '#e6b450', add: 2, say: (n) => '$' + n, when: 'when the ball lands there, if any of your chips hit' },
    },
    // Possemen. What each does lives in POSSE below; its name, rarity and numbers live here. A Posseman costs what its rarity costs.
    posse: {
      undertaker: { name: 'Undertaker', rarity: 'common', after: 10 },
      barkeep: { name: 'Barkeep', rarity: 'common', mult: 2 },
      gravedigger: { name: 'Grave Digger', rarity: 'common', score: 50 },
      deputy: { name: 'Deputy', rarity: 'common', mult: 1 },
      nightwatch: { name: 'Night Watchman', rarity: 'common', mult: 4 },
      hermit: { name: 'Hermit', rarity: 'common', mult: 4, chips: 1 },
      rustler: { name: 'Rustler', rarity: 'common', score: 5 },
      surveyor: { name: 'Surveyor', rarity: 'common', score: 4 },
      blacksmith: { name: 'Blacksmith', rarity: 'common', mult: 1 },
      mapmaker: { name: 'Mapmaker', rarity: 'common', score: 5 },
      mule: { name: 'Mule Skinner', rarity: 'common', mult: 1, per: 3 },
      trader: { name: 'Trader', rarity: 'common' },
      cook: { name: 'Cook', rarity: 'common', cash: 3 },
      prospector: { name: 'Prospector', rarity: 'common', spare: 1 }, // extra $ for each spin left
      // each chip that hits on a kind of number (on: a row of ON)
      redbandana: { name: 'Red Bandana', rarity: 'common', on: 'red', mult: 3 },
      blackhat: { name: 'Black Hat', rarity: 'common', on: 'black', mult: 3 },
      oddball: { name: 'Oddball', rarity: 'common', on: 'odd', mult: 3 },
      evenkeel: { name: 'Even Keel', rarity: 'common', on: 'even', mult: 3 },
      lowrider: { name: 'Low Rider', rarity: 'common', on: 'low', mult: 3 },
      highroller: { name: 'High Roller', rarity: 'common', on: 'high', mult: 3 },
      // each chip of one bet type that hits
      cardsharp: { name: 'Card Sharp', rarity: 'common', type: 'evens', score: 20 },
      ranchhand: { name: 'Ranch Hand', rarity: 'common', type: 'dozen', score: 30 },
      farmhand: { name: 'Farmhand', rarity: 'common', type: 'column', score: 30 },
      lineman: { name: 'Lineman', rarity: 'common', type: 'line', mult: 4 },
      fiddler: { name: 'Fiddler', rarity: 'common', type: 'quad', mult: 5 },
      brakeman: { name: 'Brakeman', rarity: 'common', type: 'street', mult: 6 },
      gambler: { name: 'Gambler', rarity: 'uncommon', lose: 0.5 },
      drifter: { name: 'Drifter', rarity: 'uncommon', mult: 1 },
      banker: { name: 'Banker', rarity: 'uncommon', score: 5 },
      horseshoe: { name: 'Horseshoe', rarity: 'uncommon', times: 2 },
      doc: { name: 'Doc', rarity: 'uncommon', score: 25 },
      collector: { name: 'Collector', rarity: 'uncommon', mult: 1 },
      bounty: { name: 'Bounty Hunter', rarity: 'uncommon', mult: 1 },
      moneylender: { name: 'Moneylender', rarity: 'uncommon', mult: 1, per: 5 },
      taxman: { name: 'Tax Man', rarity: 'uncommon', cash: 1, per: 50 },
      squatter: { name: 'Squatter', rarity: 'uncommon', chips: 2 },
      scout: { name: 'Scout', rarity: 'uncommon' },
      gunsmith: { name: 'Gunsmith', rarity: 'uncommon', types: ['straight', 'duo', 'street', 'quad'], times: 2 },
      marksman: { name: 'Marksman', rarity: 'uncommon', types: ['straight'], times: 2 },
      wrangler: { name: 'Wrangler', rarity: 'uncommon', types: ['dozen', 'column'], odds: 4 },
      matchmaker: { name: 'Matchmaker', rarity: 'uncommon', combo: 'pair', mult: 3 },
      cartographer: { name: 'Cartographer', rarity: 'uncommon', combo: 'cross', mult: 3 },
      hoarder: { name: 'Hoarder', rarity: 'uncommon', combo: 'stack', same: 2 },
      outlaw: { name: 'Outlaw', rarity: 'rare', score: 20 },
      preacher: { name: 'Preacher', rarity: 'rare', times: 2 },
      twinguns: { name: 'Twin Guns', rarity: 'rare', balls: 1 },
      copycat: { name: 'Copycat', rarity: 'rare' },
      bandleader: { name: 'Bandleader', rarity: 'rare', mult: 2, from: 'uncommon' },
      powder: { name: 'Powder Monkey', rarity: 'rare', start: 10, drop: 1, end: 1 },
      snakeoil: { name: 'Snake Oil Salesman', rarity: 'rare', times: 0.2, max: 3 }, // max: the most Mult he gives (Triston, 2026-12-28: "Cap it"). x3 puts him level with the best other rare in bot runs
      pitboss: { name: 'Pit Boss', rarity: 'rare' },
      rainmaker: { name: 'Rainmaker', rarity: 'rare', kind: 'chips', times: 2 },
      stranger: { name: 'Stranger', rarity: 'legendary', arcs: 3 }, // the wheel is split into this many parts, in wheel order
      judge: { name: 'Judge', rarity: 'legendary' },
      goldrush: { name: 'Gold Rush', rarity: 'legendary', per: 10 },
      accountant: { name: 'Accountant', rarity: 'legendary' },
    },
    // What a run counts, and how a goal on each count reads. Sums add up across runs; an `acute` unlock looks at the best single value instead.
    stats: {
      runs: (n) => (n === 1 ? 'Play a run' : 'Play ' + n + ' runs'),
      wins: (n) => (n === 1 ? 'Win a run' : 'Win ' + n + ' runs'),
      spinsWon: (n) => 'Hit on ' + n + ' different spins',
      roundsCleared: (n) => 'Clear ' + n + ' rounds in total',
      bossesBeaten: (n) => (n === 1 ? 'Beat a boss' : 'Beat ' + n + ' bosses in total'),
      combos: (n) => (n === 1 ? 'Make a combo' : 'Make ' + n + ' combos in total'),
      bestSpin: (n) => 'Score ' + n.toLocaleString('en-US') + ' or more in one spin',
      bestWin: (n) => (n === 1 ? 'Win a run' : 'Win a run on ' + CFG.challenges[n - 1].name), // any win is a win on the first level or higher, so it reads like the `wins` goal and shares its line
    },
    // Unlocks: what opens between runs, and the goal that opens it. kind + id name an entry in one of the tables above
    // (type, mod, ability, posse, char, challenge). Anything not listed here is there from the first run.
    // A goal with `on: n` counts only runs on challenge level n or higher: that is how each harder level gets a batch of its own.
    // The ladder (Triston, 2026-12-23): a first run stalls, each run opens more and gets further, and it starts over on each harder level.
    // Sized from bot careers on 24-round runs: a run that stalls clears about 15 rounds, beats 5 bosses, hits on 27 spins and makes 21 combos.
    // The rare Possemen are what let a build get further, so they are spread along the ladder.
    // Uncommons (Triston, 2026-12-28: "Swap starting uncommons"): a new profile starts with the plainer seven; the ten that carry a run sit behind goals, weakest first.
    unlocks: {
      // run 1: a first run always opens something
      bounce: { kind: 'mod', id: 'bounce', stat: 'runs', at: 1 },
      lowrider: { kind: 'posse', id: 'lowrider', stat: 'runs', at: 1 },
      rustler: { kind: 'posse', id: 'rustler', stat: 'combos', at: 1 },
      street: { kind: 'type', id: 'street', stat: 'roundsCleared', at: 3 },
      farmhand: { kind: 'posse', id: 'farmhand', stat: 'roundsCleared', at: 8 },
      doc: { kind: 'posse', id: 'doc', stat: 'bossesBeaten', at: 2 },
      // about run 2
      highroller: { kind: 'posse', id: 'highroller', stat: 'runs', at: 2 },
      lineman: { kind: 'posse', id: 'lineman', stat: 'roundsCleared', at: 24 },
      copycat: { kind: 'posse', id: 'copycat', stat: 'bossesBeaten', at: 8 }, // rare
      squatter: { kind: 'posse', id: 'squatter', stat: 'combos', at: 35 },
      // about run 3
      rainmaker: { kind: 'posse', id: 'rainmaker', stat: 'runs', at: 3 }, // rare
      quad: { kind: 'type', id: 'quad', stat: 'roundsCleared', at: 40 },
      surveyor: { kind: 'posse', id: 'surveyor', stat: 'spinsWon', at: 75 },
      wrangler: { kind: 'posse', id: 'wrangler', stat: 'bestSpin', at: 3000, acute: true },
      // about run 4
      brakeman: { kind: 'posse', id: 'brakeman', stat: 'roundsCleared', at: 55 },
      straight: { kind: 'type', id: 'straight', stat: 'bossesBeaten', at: 17 },
      wild: { kind: 'ability', id: 'wild', stat: 'combos', at: 80 },
      gambler: { kind: 'posse', id: 'gambler', stat: 'combos', at: 80 },
      blacksmith: { kind: 'posse', id: 'blacksmith', stat: 'spinsWon', at: 105 },
      // about run 5
      bandleader: { kind: 'posse', id: 'bandleader', stat: 'roundsCleared', at: 72 }, // rare
      mapmaker: { kind: 'posse', id: 'mapmaker', stat: 'spinsWon', at: 135 },
      gunsmith: { kind: 'posse', id: 'gunsmith', stat: 'combos', at: 105 },
      taxman: { kind: 'posse', id: 'taxman', stat: 'bestSpin', at: 8000, acute: true },
      // about run 6
      twinguns: { kind: 'posse', id: 'twinguns', stat: 'bossesBeaten', at: 28 }, // rare
      fiddler: { kind: 'posse', id: 'fiddler', stat: 'roundsCleared', at: 88 },
      bounty: { kind: 'posse', id: 'bounty', stat: 'spinsWon', at: 165 },
      // about run 7
      pitboss: { kind: 'posse', id: 'pitboss', stat: 'bossesBeaten', at: 34 }, // rare
      horseshoe: { kind: 'posse', id: 'horseshoe', stat: 'combos', at: 150 },
      duo: { kind: 'type', id: 'duo', stat: 'bestSpin', at: 20000, acute: true },
      marksman: { kind: 'posse', id: 'marksman', stat: 'bestSpin', at: 20000, acute: true },
      // about run 8
      snakeoil: { kind: 'posse', id: 'snakeoil', stat: 'roundsCleared', at: 120 }, // rare, and by bot runs the strongest thing on the ladder, so it comes last
      collector: { kind: 'posse', id: 'collector', stat: 'combos', at: 175 },
      // winning on Normal
      sharpshooter: { kind: 'char', id: 'sharpshooter', stat: 'wins', at: 1 },
      hard: { kind: 'challenge', id: 1, stat: 'bestWin', at: 1, acute: true },
      // Hard's batch, then winning on Hard
      stranger: { kind: 'posse', id: 'stranger', stat: 'roundsCleared', at: 20, on: 1 }, // legendary
      goldrush: { kind: 'posse', id: 'goldrush', stat: 'bossesBeaten', at: 10, on: 1 }, // legendary
      quickhand: { kind: 'char', id: 'quickhand', stat: 'bestWin', at: 2, acute: true },
      harder: { kind: 'challenge', id: 2, stat: 'bestWin', at: 2, acute: true },
      // Harder's batch
      judge: { kind: 'posse', id: 'judge', stat: 'bossesBeaten', at: 8, on: 2 }, // legendary
      accountant: { kind: 'posse', id: 'accountant', stat: 'roundsCleared', at: 20, on: 2 }, // legendary
    },
  };
  // American (double zero) wheel order: 1 to 36 plus the house's 0 and 00. The wheel never grows: a bought pocket replaces a number.
  const ORDER = ['0', 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  const ZEROS = ['0', '00'];
  /* is this one of the house's pockets? Zeros are named by text ('0', '00'); every other pocket by its number */
  const isZero = (num) => ZEROS.includes(num);
  const NUMS = ORDER.filter((n) => !isZero(n)).sort((a, b) => a - b); // the numbers, 1 to 36: what bets are laid out on
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const SAVE_V = 10; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
  const PROFILE_V = 1; // the progress kept between runs
  const LESSON_V = 1; // the lessons a profile has seen (P.tut). Bump when the lessons change so much that every hint should show again
  let rnd = Math.random;
  const setRandom = (f) => (rnd = f);
  /* a seeded random stream (mulberry32): same seed, same numbers. The bots and the golden run use it; play uses Math.random */
  const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
  const fix = (n) => Math.round(n * 100) / 100; // a Mult that was multiplied by x1.5 or x1.2 stays a clean number
  /* one index picked by weight: w[i] is how much pocket i counts. With equal weights every index is as likely as any other */
  const pickBy = (w) => { let x = rnd() * sum(w, (v) => v); for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return w.length - 1; };
  /* a chip: its bet type and the one ability it carries (or none) */
  const chip = (type, id, ability = null) => ({ id, type, ability });
  /* a pocket: its number, color, and the bonuses it carries (Mult, Score, cash), all of which add up */
  const pocket = (num) => ({ num, red: REDS.has(num), mult: 0, chips: 0, cash: 0 });
  const KINDS = () => Object.keys(CFG.kinds);
  const RARITIES = () => Object.keys(CFG.rarity);
  const rank = (r) => RARITIES().indexOf(r);

  /* ---------- progress between runs ---------- */
  /* which unlock (if any) an item sits behind. kind: 'type', 'mod', 'ability', 'posse', 'char' or 'challenge' */
  const lockOf = (kind, id) => Object.keys(CFG.unlocks).find((u) => CFG.unlocks[u].kind === kind && CFG.unlocks[u].id === id) || null;
  /* does this list of unlocks open the item? Anything with no unlock entry is always open */
  const openWith = (unlocked, kind, id) => { const u = lockOf(kind, id); return !u || unlocked.includes(u); };
  /* is the item in this run's pool? */
  const has = (R, kind, id) => openWith(R.unlocked, kind, id);
  /* what a profile knows of the tutorial: whether the walkthrough has been offered, and the lessons already seen (by id) */
  const newTut = () => ({ v: LESSON_V, offered: false, seen: [] });
  const newProfile = () => ({ v: PROFILE_V, sum: {}, max: {}, unlocked: [], banked: null, tut: newTut() });
  /* a profile with everything open: the bots and the tests use it for "after many runs" */
  const fullProfile = () => ({ ...newProfile(), unlocked: Object.keys(CFG.unlocks) });
  const canLoadProfile = (P) => !!P && typeof P === 'object' && P.v === PROFILE_V && Array.isArray(P.unlocked);
  /* how far a profile is toward an unlock: { have, need } */
  function progress(P, u) {
    const U = CFG.unlocks[u];
    const key = U.on ? U.stat + '@' + U.on : U.stat; // a goal with `on` counts only runs on that challenge level or a higher one
    return { have: Math.min(U.at, (U.acute ? P.max[key] : P.sum[key]) || 0), need: U.at };
  }
  /* bring a profile in line with the unlock list as it is now: unlocks that no longer exist are dropped, and every goal already met is opened.
     Returns what it opened, in table order. Run after a finished run is banked, and when a profile from an older build is loaded */
  function settle(P) {
    // a profile from before the tutorial has seen no lesson; one whose lessons are another version sees every hint again
    if (!P.tut || P.tut.v !== LESSON_V || !Array.isArray(P.tut.seen)) P.tut = { ...newTut(), offered: !!(P.tut && P.tut.offered) };
    P.unlocked = P.unlocked.filter((u) => CFG.unlocks[u]);
    const fresh = Object.keys(CFG.unlocks).filter((u) => !P.unlocked.includes(u) && progress(P, u).have >= CFG.unlocks[u].at);
    P.unlocked.push(...fresh);
    return fresh;
  }
  /* the challenge level a goal can only be worked on at: its `on`, or for "win a run on X" the level X itself. 0 is the first level, open from the start */
  const needsLevel = (u) => { const U = CFG.unlocks[u]; return U.on || (U.stat === 'bestWin' ? U.at - 1 : 0); };
  /* lock everything again and forget every count (a playtest tool). The tutorial's hints already seen stay seen */
  function resetProgress(P) { P.sum = {}; P.max = {}; P.unlocked = []; P.banked = null; return P; }
  /* a finished run's counts go into the profile, once per run id. Returns the unlocks it opened, in table order */
  function bank(P, R, runId) {
    if (!R.over || P.banked === runId) return [];
    P.banked = runId;
    const add = { ...R.stats.sum, runs: 1, wins: R.over === 'won' ? 1 : 0 };
    const top = { ...R.stats.max, bestWin: R.over === 'won' ? R.challenge + 1 : 0 };
    // every count is kept twice over: for all runs, and once for each harder challenge level this run was on or above ("roundsCleared@1" is rounds cleared on Hard or higher)
    for (let c = 0; c <= R.challenge; c++) {
      const at = c ? '@' + c : '';
      for (const k in add) P.sum[k + at] = (P.sum[k + at] || 0) + add[k];
      for (const k in top) P.max[k + at] = Math.max(P.max[k + at] || 0, top[k]);
    }
    return settle(P);
  }

  /* ---------- the run ---------- */
  const perFloor = () => CFG.house.rounds + 1;
  const roundsInRun = () => CFG.house.floors * perFloor();
  const floorOf = (round) => Math.ceil(round / perFloor());
  const isBossRound = (round) => round % perFloor() === 0;
  /* the target of a round on a challenge level, before anything a run takes off it */
  function targetOf(round, challenge = 0) {
    const base = CFG.targets[floorOf(round) - 1][(round - 1) % perFloor()], f = CFG.challenges[challenge].targets;
    return f === 1 ? base : Math.round((base * f) / CFG.targetStep) * CFG.targetStep;
  }
  /* the target of a round in this run: the boss of the floor being played comes down by what the run has taken off it (R.off) */
  const targetFor = (R, round) => Math.max(0, targetOf(round, R.challenge) - (isBossRound(round) && floorOf(round) === floorOf(R.round) ? R.off : 0));
  const target = (R) => targetFor(R, R.round);
  /* a Posseman in a run: which one, the number it has saved up (v), and what was paid for it */
  const hired = (id, cost = CFG.rarity[CFG.posse[id].rarity].cost) => ({ id, v: POSSE[id].start ? POSSE[id].start() : 0, cost });
  /* a new run. opts: { char, challenge, profile, posse }. A locked character or challenge falls back to the first open one.
     char: null is a run with no character and so no ability (the scripted walkthrough).
     posse: Possemen to start with (for tests, the probe and a scripted walkthrough; a normal run starts with none) */
  /* a run's bosses, floor by floor: every boss rule but the final one, shuffled, then the final boss on the last floor */
  function bossOrder() {
    const all = Object.keys(BOSSES).filter((b) => CFG.bosses[b]), fin = all.filter((b) => BOSSES[b].final).slice(0, 1);
    return shuffle(all.filter((b) => !BOSSES[b].final)).slice(0, CFG.house.floors - fin.length).concat(fin);
  }
  function newRun(opts = {}) {
    const unlocked = ((opts.profile && opts.profile.unlocked) || []).filter((u) => CFG.unlocks[u]);
    const chars = Object.keys(CHARS).filter((c) => openWith(unlocked, 'char', c));
    const char = opts.char === null ? null : chars.includes(opts.char) ? opts.char : chars[0];
    const challenge = opts.challenge > 0 && CFG.challenges[opts.challenge] && openWith(unlocked, 'challenge', opts.challenge) ? opts.challenge : 0;
    // every field a run has, declared here. Saves carry the version; the page refuses a save from another version
    const R = {
      v: SAVE_V, char, challenge, unlocked,
      bosses: bossOrder(), // one boss per floor, set now so the floor menu and the shop can show it
      wheel: ORDER.map((num) => pocket(num)),
      chamber: Array.from({ length: CFG.chamber.slots }, () => ({ mods: [] })), slot: 0,
      pouch: CFG.pouch.map((t, i) => chip(t, i + 1)), nextId: CFG.pouch.length + 1,
      posse: (opts.posse || []).filter((id) => POSSE[id] && CFG.posse[id]).slice(0, CFG.posseMax).map((id) => hired(id)), // your Possemen, left to right: { id, v, cost }
      fate: [], // the part of the wheel each ball of the next spin will land in, decided before you bet. Empty unless a Posseman reads the wheel
      off: 0, // what has been taken off this floor's boss target
      draw: [], discard: [], hand: [], placed: [],
      prev: [], // the spots that had a chip on them last spin, this round ('type:where'), for a boss rule that reads them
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
  const canLoad = (R) => !!R && typeof R === 'object' && R.v === SAVE_V && !!CFG.challenges[R.challenge || 0]; // a run on a challenge level that is gone cannot go on
  /* the boss of a floor, and the boss rule in force right now: only in a boss round, and not when the character or a Posseman keeps it off */
  const bossOf = (R, floor) => R.bosses[floor - 1];
  /* in the final boss's round: which of the run's boss rules the coming spin is under. { n: the spin's number, of: spins in a round, id: the rule }. Null in any other round */
  function bossTurn(R) {
    const b = isBossRound(R.round) ? bossOf(R, floorOf(R.round)) : null;
    if (!b || !BOSSES[b].final) return null;
    const pool = R.bosses.filter((x) => !BOSSES[x].final), n = Math.max(0, CFG.spins - R.spinsLeft);
    return pool.length ? { n: n + 1, of: CFG.spins, id: pool[n % pool.length] } : null;
  }
  /* under the boss rule in force, is this a spot that had a chip of this type on it last spin? (the page marks it) */
  const betLast = (R, type, where) => { const B = BOSSES[bossNow(R)]; return !!(B && B.spot && R.prev.includes(type + ':' + where)); };
  function bossNow(R) {
    if (!isBossRound(R.round)) return null;
    const H = hero(R), t = bossTurn(R);
    return (H.shield && H.shield(R)) || actors(R).some((a) => a.P.noBoss) ? null : t ? t.id : bossOf(R, floorOf(R.round));
  }
  const firstSpin = (R) => R.spinsLeft === CFG.spins;
  const lastSpin = (R) => R.spinsLeft === 1;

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
  const bonus = (p, kind) => p[kind] || 0;

  /* ---------- where the ball lands ---------- */
  /* which part of the wheel pocket i is in, when the wheel is split into the parts a wheel-reading Posseman sees (in wheel order, as even as they come) */
  const arcs = () => CFG.posse.stranger.arcs;
  const arcOf = (R, i) => Math.min(arcs() - 1, Math.floor((i * arcs()) / R.wheel.length));
  /* How much each pocket counts when ball number `ball` of the next spin picks where to land. The one place a landing chance comes from:
     the spin rolls on it, and the odds on a spot, the outcome box and the bots' planning all read it.
     Every pocket counts 1. A pocket one of your chips covers counts more for each Magnet on the slot that fires.
     When the part of the wheel was decided before betting (R.fate), pockets outside it count 0, so the ball really lands where it was shown.
     extra: bets to count as if they were down too ({ type, where }) */
  function weights(R, placed = R.placed, ball = 0, extra = []) {
    const pull = slotSum(R, R.slot, 'pull'), arc = R.fate[ball];
    const bets = pull ? table(R, placed).map((b) => ({ type: b.chip.type, where: b.where })).concat(extra) : [];
    return R.wheel.map((p, i) => (arc != null && arcOf(R, i) !== arc ? 0 : 1 + (bets.some((b) => covers(b.type, b.where, p.num)) ? pull : 0)));
  }
  /* the chance of each pocket for one ball, from weights: they add up to 1 */
  const chances = (R, placed = R.placed, ball = 0, extra = []) => { const w = weights(R, placed, ball, extra), t = sum(w, (x) => x); return w.map((x) => x / t); };
  /* decide, before the chips go down, which part of the wheel each ball will land in, if a Posseman reads the wheel. A part's chance is its share of the pockets.
     Parts already decided are never rolled again; more are added if the spin has gained a ball */
  function foresee(R) {
    if (!actors(R).some((a) => a.P.sees)) { R.fate = []; return; }
    const size = Array.from({ length: arcs() }, (_, k) => R.wheel.filter((p, i) => arcOf(R, i) === k).length);
    while (R.fate.length < ballsOf(R, R.slot)) R.fate.push(pickBy(size));
  }
  /* the live odds of a bet on the wheel as it is now: pockets covered, chance in % if a chip went there (through weights), and the best bonus of each kind among them.
     The only place an odds figure is worked out: the page shows it, the bots read it */
  function odds(R, type, where, placed = R.placed, ball = 0) {
    const top = {}, ch = chances(R, placed, ball, [{ type, where }]);
    let n = 0, c = 0;
    R.wheel.forEach((p, i) => { if (!covers(type, where, p.num)) return; n++; c += ch[i]; for (const k of KINDS()) if (p[k]) top[k] = Math.max(top[k] || 0, p[k]); });
    return { n, pct: Math.round(100 * c), top };
  }

  /* ---------- chip abilities ---------- */
  /* Every chip ability, in one place. Core code never names one.
     bet(): the chip's bet is multiplied by this. hit(): what the chip adds when it hits ({ mult, cash }).
     wild: when it hits, the chip counts as any bet type a combo still needs. */
  const ABILITIES = {
    charm: { hit: () => ({ mult: CFG.abilities.charm.mult }), text: () => 'When this chip hits, +' + CFG.abilities.charm.mult + ' Mult.' },
    golden: { hit: () => ({ cash: CFG.abilities.golden.cash }), text: () => 'When this chip hits, +$' + CFG.abilities.golden.cash + '.' },
    wild: { wild: true, text: () => 'When this chip hits, it counts as any kind of chip a combo needs.' },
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
  const PARTS = { 2: 'half', 3: 'third', 4: 'quarter' };
  const payShare = (id) => ({
    pays: (type) => (CFG.bosses[id].types.includes(type) ? CFG.bosses[id].pays : 1),
    text: () => andJoin(typeNames(CFG.bosses[id].types)) + ' chips win ' + (SHARES[CFG.bosses[id].pays] || 'x' + CFG.bosses[id].pays) + ' when they hit.',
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
    flat: { flat: true, text: () => 'Chamber ' + andJoin(Object.keys(MODS).filter((m) => CFG.mods[m] && (MODS[m].mult || MODS[m].times)).map((m) => CFG.mods[m].name)) + ' modifiers do nothing.' },
    repeat: {
      spot: true, // its rule reads the spot a chip is on
      pays: (type, where, R) => (where != null && R && R.prev.includes(type + ':' + where) ? CFG.bosses.repeat.pays : 1),
      text: () => 'Chips on a spot you bet on last spin win ' + (SHARES[CFG.bosses.repeat.pays] || 'x' + CFG.bosses.repeat.pays) + ' when they hit.',
    },
    final: { final: true, text: () => 'Every boss rule from this run comes back, one a spin, in the same order.' },
    lock: { lock: true, text: () => 'If the ball lands on a zero you have no chip on, your chips stay locked on the table next spin. Each one counts as 1 of your ' + CFG.place + ' chips and scores nothing.' },
  };
  const bossText = (b) => BOSSES[b].text();

  /* ---------- characters ---------- */
  /* Every character, in one place. Core code never names one.
     mult(R): Mult added to the spin. shield(R): the boss rule does not apply to this spin. hand(): extra chips drawn.
     act(R, a): a once-a-round action, with the pick it asks for in `asks`. */
  const CHARS = {
    sheriff: {
      mult: (R) => (firstSpin(R) ? CFG.chars.sheriff.mult : 0),
      shield: (R) => firstSpin(R),
      text: () => 'The first spin of every round gets +' + CFG.chars.sheriff.mult + ' Mult, and the boss rule doesn\'t apply to it.',
    },
    desperado: {
      // +Mult for each chip the pouch is under what you start with, and no more once it is at the pouch minimum
      mult: (R) => CFG.chars.desperado.mult * Math.max(0, CFG.pouch.length - Math.max(R.pouch.length, CFG.shop.minPouch)),
      text: () => '+' + CFG.chars.desperado.mult + ' Mult for each chip your pouch is short of ' + CFG.pouch.length + '. At ' + CFG.shop.minPouch + ' chips, the fewest you can have, that\'s +' + CFG.chars.desperado.mult * (CFG.pouch.length - CFG.shop.minPouch) + ' Mult.',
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
  const NOCHAR = {}; // a run with no character (R.char null): no hooks
  const hero = (R) => CHARS[R.char] || NOCHAR;
  const charMult = (R) => (hero(R).mult ? hero(R).mult(R) : 0);
  const handSize = (R) => CFG.hand + (hero(R).hand ? hero(R).hand(R) : 0);
  /* can the character's action be used now, and what it asks for */
  const canAct = (R) => (R.phase === 'place' && !R.acted && hero(R).act ? hero(R).asks : null);
  function act(R, a) {
    if (!canAct(R) || !hero(R).act(R, a || {})) return false;
    R.acted = true;
    foresee(R); // the slot changed, and the spin may fire a different number of balls
    return true;
  }

  /* ---------- the posse ---------- */
  /* Kinds of number a Posseman can count hits on. test(p): is the pocket one. say: how it reads */
  const ON = {
    red: { test: (p) => !isZero(p.num) && p.red, say: 'a red number' },
    black: { test: (p) => !isZero(p.num) && !p.red, say: 'a black number' },
    odd: { test: (p) => !isZero(p.num) && p.num % 2 === 1, say: 'an odd number' },
    even: { test: (p) => !isZero(p.num) && p.num % 2 === 0, say: 'an even number' },
    low: { test: (p) => !isZero(p.num) && p.num <= NUMS.length / 2, say: '1 to ' + NUMS.length / 2 },
    high: { test: (p) => !isZero(p.num) && p.num > NUMS.length / 2, say: NUMS.length / 2 + 1 + ' to ' + NUMS.length },
  };
  const sameSpot = (a, b) => a.chip.type === b.chip.type && a.where === b.where;
  const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  /* a Posseman that pays for each chip that hits on a kind of number */
  const perHitOn = (id) => ({
    mult: (x, a) => (ON[a.N.on].test(x.p) ? a.N.mult * x.hits.length : 0),
    text: () => '+' + CFG.posse[id].mult + ' Mult for each chip that hits when the ball lands on ' + ON[CFG.posse[id].on].say + '.',
  });
  /* a Posseman that pays for each chip of one bet type that hits */
  const perType = (id) => ({
    score: (x, a) => (a.N.score || 0) * x.hits.filter((h) => h.type === a.N.type).length,
    mult: (x, a) => (a.N.mult || 0) * x.hits.filter((h) => h.type === a.N.type).length,
    text: () => { const N = CFG.posse[id]; return '+' + (N.score ? N.score + ' Score' : N.mult + ' Mult') + ' for each ' + CFG.types[N.type].name + ' chip that hits.'; },
  });
  /* a Posseman that gives a combo extra Mult */
  // What a combo is, for the brackets on a Posseman that names one: "a Dozen chip and a Column chip that both hit".
  const comboWhat = (id) => { const K = CFG.combos[id]; return K.same ? K.same + ' chips on a bet that hits' : andJoin(K.needs.map((t) => an(CFG.types[t].name) + ' chip')) + (K.needs.length > 2 ? ' that all hit' : ' that both hit'); };
  const perCombo = (id) => ({
    mult: (x, a) => a.N.mult * x.combos.filter((c) => c.id === a.N.combo).length,
    text: () => '+' + CFG.posse[id].mult + ' Mult for each ' + CFG.combos[CFG.posse[id].combo].name + ' (' + comboWhat(CFG.posse[id].combo) + ').',
  });
  /* Every Posseman, in one place. Core code, the page and the bots never name one: a new Posseman is one entry here plus its name, rarity and numbers in CFG.posse.
     A hook gets (x, a). x is the ball being scored: { R, p (the pocket), bets, hits, misses, hit, combos }. a is the Posseman acting: { me (its saved state), N (its CFG numbers) }.
     What it adds to one ball, through scoreAt:
       score: bonus Score, added before Mult. mult: Mult added. times: Mult is multiplied by this (after everything is added). after: added to the ball's score after Mult.
       floor: the least Score the ball can have. kind(k): a pocket bonus of kind k is multiplied by this.
     What it changes about a chip, through stakes: bet(c), win(c), lose(c): multiply the bet, the win, the loss. odds(type): the odds that bet type pays, or null.
     Rules it bends: allWin(p): every chip wins on pocket p. combo(id): changes to a combo's shape. balls(): extra balls each spin. stays(): chips placed that miss and stay down for the next spin.
       returns: chips that hit come back to your hand. noBoss: the boss rule is off. sees: the part of the wheel the ball lands in is decided, and shown, before you bet.
       freeCut: removing a chip costs nothing. copies: it does what the Posseman to its left does.
     When a round is cleared: pay(x): cash. spare(): extra cash for each spin left. bossCut(x): comes off this floor's boss target. x: { R, over (score past the target), spare, boss }.
     What it saves up (state hooks; these run once for the Posseman itself, never for a copy of it):
       start(): the number it starts with. land(me, s, R): after each ball, with that ball's result. spun(me, R): after each spin. cleared(me, R): a round cleared. bought(me, R): something was bought.
       me.gone = true: it leaves the posse after this spin.
     value(me, R): the number it stands at right now, as short words for its card. text(): what it does. */
  const POSSE = {
    undertaker: { after: (x, a) => a.N.after * x.misses.length, text: () => '+' + CFG.posse.undertaker.after + ' after Mult for each chip that misses.' },
    barkeep: {
      mult: (x, a) => (a.me.v ? a.N.mult : 0),
      land: (me, s) => { me.v = s.hits.length ? 0 : 1; },
      value: (me) => (me.v ? '+' + CFG.posse.barkeep.mult + ' Mult this spin' : ''),
      text: () => 'If none of your chips hit, your next spin gets +' + CFG.posse.barkeep.mult + ' Mult.',
    },
    gravedigger: { score: (x, a) => (isZero(x.p.num) ? a.N.score : 0), text: () => '+' + CFG.posse.gravedigger.score + ' Score if the ball lands on ' + ZEROS.join(' or ') + '.' },
    deputy: { mult: (x, a) => (firstSpin(x.R) ? a.N.mult : 0), text: () => '+' + CFG.posse.deputy.mult + ' Mult on the first spin of each round.' },
    nightwatch: { mult: (x, a) => (lastSpin(x.R) ? a.N.mult : 0), text: () => '+' + CFG.posse.nightwatch.mult + ' Mult on the last spin of each round.' },
    hermit: { mult: (x, a) => (x.bets.length === a.N.chips ? a.N.mult : 0), text: () => '+' + CFG.posse.hermit.mult + ' Mult on a spin with only ' + pl(CFG.posse.hermit.chips, 'chip') + ' down.' },
    rustler: { score: (x, a) => a.N.score * x.bets.filter((b) => x.bets.some((o) => o !== b && sameSpot(o, b))).length, text: () => '+' + CFG.posse.rustler.score + ' Score for each chip that shares a spot with another chip.' },
    surveyor: { score: (x, a) => a.N.score * new Set(x.bets.map((b) => b.chip.type + ':' + b.where)).size, text: () => '+' + CFG.posse.surveyor.score + ' Score for each different spot you have a chip on.' },
    blacksmith: { mult: (x, a) => a.N.mult * x.R.chamber[x.R.slot].mods.length, text: () => '+' + CFG.posse.blacksmith.mult + ' Mult for each modifier on the slot that fires.' },
    mapmaker: {
      score: (x, a) => a.N.score * x.R.wheel.filter((p) => KINDS().some((k) => p[k])).length,
      value: (me, R) => '+' + CFG.posse.mapmaker.score * R.wheel.filter((p) => KINDS().some((k) => p[k])).length + ' Score',
      text: () => '+' + CFG.posse.mapmaker.score + ' Score for each bonus pocket on your wheel.',
    },
    mule: {
      mult: (x, a) => a.N.mult * Math.floor(x.R.pouch.length / a.N.per),
      value: (me, R) => '+' + CFG.posse.mule.mult * Math.floor(R.pouch.length / CFG.posse.mule.per) + ' Mult',
      text: () => '+' + CFG.posse.mule.mult + ' Mult for every ' + CFG.posse.mule.per + ' chips in your pouch.',
    },
    trader: { freeCut: true, text: () => 'Removing a chip from your pouch is free.' },
    cook: { pay: (x, a) => a.N.cash, text: () => '+$' + CFG.posse.cook.cash + ' when you clear a round.' },
    prospector: { spare: (a) => a.N.spare, text: () => 'When you clear a round, each spin left pays $' + (CFG.cash.perSpare + CFG.posse.prospector.spare) + ', not $' + CFG.cash.perSpare + '.' },
    redbandana: perHitOn('redbandana'),
    blackhat: perHitOn('blackhat'),
    oddball: perHitOn('oddball'),
    evenkeel: perHitOn('evenkeel'),
    lowrider: perHitOn('lowrider'),
    highroller: perHitOn('highroller'),
    cardsharp: perType('cardsharp'),
    ranchhand: perType('ranchhand'),
    farmhand: perType('farmhand'),
    lineman: perType('lineman'),
    fiddler: perType('fiddler'),
    brakeman: perType('brakeman'),
    gambler: { lose: (c, a) => a.N.lose, text: () => 'A chip that misses only loses ' + (SHARES[CFG.posse.gambler.lose] || 'x' + CFG.posse.gambler.lose) + ' its bet.' },
    drifter: {
      mult: (x, a) => (x.hit ? a.me.v * a.N.mult : 0),
      land: (me, s) => { me.v = s.hits.length ? 0 : me.v + 1; },
      value: (me) => '+' + me.v * CFG.posse.drifter.mult + ' Mult saved',
      text: () => 'Saves +' + CFG.posse.drifter.mult + ' Mult each spin with no hit. The next spin with a hit gets it all, then it starts over.',
    },
    banker: {
      score: (x, a) => (x.hit ? a.me.v : 0),
      land: (me, s) => { if (s.hits.length) me.v = 0; me.v += CFG.posse.banker.score * s.misses.length; },
      value: (me) => '+' + me.v + ' Score saved',
      text: () => 'Saves +' + CFG.posse.banker.score + ' Score for each chip that misses. The next spin with a hit gets it all, then it starts over.',
    },
    horseshoe: { times: (x, a) => (x.hit ? a.N.times : 1), text: () => 'Mult x' + CFG.posse.horseshoe.times + ' if any of your chips hit.' },
    doc: {
      score: (x, a) => (x.hit ? 0 : a.me.v),
      land: (me, s) => { me.v = s.hits.length ? me.v + CFG.posse.doc.score : 0; },
      value: (me) => '+' + me.v + ' Score saved',
      text: () => 'Saves +' + CFG.posse.doc.score + ' Score each spin with a hit. The next spin with no hit gets it all, then it starts over.',
    },
    collector: {
      mult: (x, a) => a.me.v * a.N.mult,
      land: (me, s) => { me.v += s.combos.length; },
      value: (me) => '+' + me.v * CFG.posse.collector.mult + ' Mult',
      text: () => 'Gains +' + CFG.posse.collector.mult + ' Mult each time you make a combo.',
    },
    bounty: {
      mult: (x, a) => a.me.v * a.N.mult,
      cleared: (me) => { me.v++; },
      value: (me) => '+' + me.v * CFG.posse.bounty.mult + ' Mult',
      text: () => 'Gains +' + CFG.posse.bounty.mult + ' Mult each round you clear.',
    },
    moneylender: {
      mult: (x, a) => a.N.mult * Math.floor(x.R.cash / a.N.per),
      value: (me, R) => '+' + CFG.posse.moneylender.mult * Math.floor(R.cash / CFG.posse.moneylender.per) + ' Mult',
      text: () => '+' + CFG.posse.moneylender.mult + ' Mult for every $' + CFG.posse.moneylender.per + ' you have.',
    },
    taxman: { pay: (x, a) => a.N.cash * Math.floor(x.over / a.N.per), text: () => 'When you clear a round, +$' + CFG.posse.taxman.cash + ' for every ' + CFG.posse.taxman.per + ' you scored over the target.' },
    squatter: { stays: (a) => a.N.chips, text: () => { const n = CFG.posse.squatter.chips; return n === 1 ? 'Of your chips that miss, the one you placed first stays on the table next spin as an extra chip.' : 'Of your chips that miss, the first ' + n + ' you placed stay on the table next spin as extra chips.'; } },
    scout: { returns: true, text: () => 'Chips that hit come back to your hand next spin.' },
    gunsmith: { bet: (c, a) => (a.N.types.includes(c.type) ? a.N.times : 1), text: () => andJoin(CFG.posse.gunsmith.types.map((t) => CFG.types[t].name)) + ' chips bet ' + CFG.bet * CFG.posse.gunsmith.times + ', not ' + CFG.bet + '.' },
    marksman: { win: (c, a) => (a.N.types.includes(c.type) ? a.N.times : 1), text: () => andJoin(CFG.posse.marksman.types.map((t) => CFG.types[t].name)) + ' chips win ' + (TIMES[CFG.posse.marksman.times] || 'x' + CFG.posse.marksman.times) + '.' },
    wrangler: { odds: (type, a) => (a.N.types.includes(type) ? a.N.odds : null), text: () => andJoin(CFG.posse.wrangler.types.map((t) => CFG.types[t].name)) + ' chips pay ' + say.odds(CFG.posse.wrangler.odds) + ', not ' + say.odds(CFG.types[CFG.posse.wrangler.types[0]].odds) + '.' },
    matchmaker: perCombo('matchmaker'),
    cartographer: perCombo('cartographer'),
    hoarder: { combo: (id, a) => (id === a.N.combo ? { same: a.N.same } : null), text: () => an(CFG.combos[CFG.posse.hoarder.combo].name).replace(/^a/, 'A') + ' (normally ' + comboWhat(CFG.posse.hoarder.combo) + ') needs only ' + CFG.posse.hoarder.same + ' chips.' },
    outlaw: { floor: (x, a) => a.N.score, text: () => 'Every spin\'s Score is at least ' + CFG.posse.outlaw.score + ', before Mult.' },
    preacher: { times: (x, a) => (x.bets.length && !x.misses.length ? a.N.times : 1), text: () => 'Mult x' + CFG.posse.preacher.times + ' if all your chips hit.' },
    twinguns: { balls: (a) => a.N.balls, text: () => 'Each spin has ' + (1 + CFG.posse.twinguns.balls) + ' balls, not 1. Each ball scores on its own.' },
    copycat: { copies: true, text: () => 'Does what the Posseman to its left does.' },
    bandleader: {
      mult: (x, a) => a.N.mult * x.R.posse.filter((o) => o !== a.me && rank(CFG.posse[o.id].rarity) >= rank(a.N.from)).length,
      value: (me, R) => '+' + CFG.posse.bandleader.mult * R.posse.filter((o) => o !== me && rank(CFG.posse[o.id].rarity) >= rank(CFG.posse.bandleader.from)).length + ' Mult',
      text: () => '+' + CFG.posse.bandleader.mult + ' Mult for each other ' + CFG.rarity[CFG.posse.bandleader.from].name.toLowerCase() + ' or rarer Posseman you have.',
    },
    powder: {
      start: () => CFG.posse.powder.start,
      times: (x, a) => a.me.v,
      spun: (me) => { me.v -= CFG.posse.powder.drop; if (me.v <= CFG.posse.powder.end) me.gone = true; },
      value: (me) => 'x' + me.v + ' Mult',
      text: () => 'Mult x' + CFG.posse.powder.start + '. Drops by ' + CFG.posse.powder.drop + ' each spin. Leaves when it gets to x' + CFG.posse.powder.end + '.',
    },
    snakeoil: {
      times: (x, a) => fix(Math.min(a.N.max, 1 + a.N.times * a.me.v)),
      bought: (me) => { me.v++; },
      value: (me) => 'x' + fix(Math.min(CFG.posse.snakeoil.max, 1 + CFG.posse.snakeoil.times * me.v)) + ' Mult',
      text: () => 'Starts at Mult x1. Gains x' + CFG.posse.snakeoil.times + ' each time you buy something, up to x' + CFG.posse.snakeoil.max + '.',
    },
    pitboss: { allWin: (p) => isZero(p.num), text: () => 'If the ball lands on ' + ZEROS.join(' or ') + ', all your chips win.' },
    rainmaker: { kind: (k, a) => (k === a.N.kind ? a.N.times : 1), text: () => CFG.kinds[CFG.posse.rainmaker.kind].name + ' pockets give ' + (TIMES[CFG.posse.rainmaker.times] || 'x' + CFG.posse.rainmaker.times) + ' ' + CFG.kinds[CFG.posse.rainmaker.kind].name + '.' },
    stranger: { sees: true, text: () => 'Before you bet, lights up a ' + (PARTS[CFG.posse.stranger.arcs] || 'part') + ' of the wheel. The ball will land somewhere in it.' },
    judge: { noBoss: true, text: () => 'Boss rules don\'t apply to you.' },
    goldrush: {
      times: (x, a) => 1 + Math.floor(x.R.cash / a.N.per),
      value: (me, R) => 'x' + (1 + Math.floor(R.cash / CFG.posse.goldrush.per)) + ' Mult',
      text: () => { const p = CFG.posse.goldrush.per; return 'Mult x2 at $' + p + ', x3 at $' + 2 * p + ', x4 at $' + 3 * p + ', and so on.'; },
    },
    accountant: { bossCut: (x) => (x.boss ? 0 : x.over), text: () => 'What you score over a round\'s target comes off this floor\'s boss target.' },
  };
  const posseText = (id) => POSSE[id].text();
  /* Who acts, left to right: one entry per Posseman that does something. A Posseman that copies acts as the first one to its left that doesn't copy,
     using that one's numbers and what it has saved (so with nobody to its left it does nothing). k: where it stands in the posse */
  const NOBODY = [];
  function actors(R) {
    if (!R.posse.length) return NOBODY;
    const out = [];
    R.posse.forEach((me, k) => {
      let j = k;
      while (j >= 0 && POSSE[R.posse[j].id].copies) j--;
      if (j >= 0) out.push({ k, id: R.posse[j].id, me: R.posse[j], P: POSSE[R.posse[j].id], N: CFG.posse[R.posse[j].id], copy: j !== k });
    });
    return out;
  }
  /* which Posseman the one at k is copying (its place in the posse), -1 when there is nobody to copy, null when it is not a copier */
  const copyOf = (R, k) => { if (!POSSE[R.posse[k].id].copies) return null; const a = actors(R).find((x) => x.k === k); return a ? R.posse.indexOf(a.me) : -1; };
  /* what the Posseman at k stands at right now, as short words for its card ('' when it has nothing to show) */
  function posseValue(R, k) {
    const c = copyOf(R, k);
    if (c != null) return say.copying(c < 0 ? null : R.posse[c].id);
    const P = POSSE[R.posse[k].id];
    return P.value ? P.value(R.posse[k], R) : '';
  }
  const sellPrice = (me) => Math.floor(me.cost * CFG.sell.share);
  /* sell the Posseman at k, in the shop, for a share of what it cost */
  function sell(R, k) {
    if (R.phase !== 'shop' || !R.posse[k]) return false;
    R.cash += sellPrice(R.posse[k]);
    R.posse.splice(k, 1);
    return true;
  }
  /* move the Posseman at k to place `to`, in the shop or while placing chips. Order only matters to a Posseman that copies */
  function movePosse(R, k, to) {
    if ((R.phase !== 'shop' && R.phase !== 'place') || !R.posse[k] || !(to >= 0 && to < R.posse.length) || to === k) return false;
    R.posse.splice(to, 0, R.posse.splice(k, 1)[0]);
    if (R.phase === 'place') foresee(R);
    return true;
  }

  /* ---------- the chamber ---------- */
  /* Every chamber modifier, in one place. Core code never names one. n is how many copies the slot carries.
     mult(n): Mult added. times(n): Mult is multiplied by this on a hit (several add up: x2 and x2 make x3). chips(n), cash(n): added on a hit.
     rolls(n): extra rolls for a ball that missed. balls(n): extra balls. pull(n): added to the weight of every pocket you have a chip on when the ball picks where to land.
     text(n): the whole rule, for a card. now(n): what it does on the spin its slot fires, in a few words, for the line by the chamber (a modifier that only adds Mult needs none: the slot's Mult says it). */
  const pullWord = (n) => ({ 2: 'twice', 3: 'three times' })[1 + CFG.mods.magnet.pull * n] || (1 + CFG.mods.magnet.pull * n) + ' times'; // how much likelier n Magnets make a covered pocket
  const MODS = {
    mult: { mult: (n) => CFG.mods.mult.add * n, text: (n) => '+' + CFG.mods.mult.add * n + ' Mult on this slot\'s spins.' },
    chips: { chips: (n) => CFG.mods.chips.add * n, text: (n) => '+' + CFG.mods.chips.add * n + ' Score on this slot\'s spins if any of your chips hit.', now: (n) => '+' + CFG.mods.chips.add * n + ' Score if any chip hits' },
    cash: { cash: (n) => CFG.mods.cash.add * n, text: (n) => '+$' + CFG.mods.cash.add * n + ' on this slot\'s spins if any of your chips hit.', now: (n) => '+$' + CFG.mods.cash.add * n + ' if any chip hits' },
    bounce: { rolls: (n) => CFG.mods.bounce.rolls * n, text: (n) => { const k = CFG.mods.bounce.rolls * n; return 'If none of your chips hit, the ball rolls ' + (k === 1 ? 'again.' : 'again, up to ' + k + ' times.'); },
      now: (n) => { const k = CFG.mods.bounce.rolls * n; return 'the ball rolls again if no chip hits' + (k === 1 ? '' : ', up to ' + k + ' times'); } },
    magnet: { pull: (n) => CFG.mods.magnet.pull * n, text: (n) => 'On this slot\'s spins, the ball is ' + pullWord(n) + ' as likely to land on a pocket your chips cover.' + (n < CFG.chamber.maxMods ? ' With ' + (n + 1) + ' Magnets on one slot, ' + pullWord(n + 1) + ' as likely.' : ''),
      now: (n) => 'the ball is ' + pullWord(n) + ' as likely to land on your chips' },
  };
  const modText = (id, n = 1) => MODS[id].text(n);
  /* how many of each modifier slot s carries, e.g. { mult: 3 }: copies add up */
  const slotCount = (R, s) => R.chamber[s].mods.reduce((a, m) => ((a[m.id] = (a[m.id] || 0) + 1), a), {});
  /* one number a slot's modifiers add up to through a hook, e.g. slotSum(R, s, 'rolls') */
  function slotSum(R, s, hook) {
    const mc = slotCount(R, s);
    return sum(Object.keys(mc), (m) => (MODS[m][hook] ? MODS[m][hook](mc[m]) : 0));
  }
  /* the Mult chamber slot s fires with, before anything the spin adds. Everything that needs a slot's Mult reads it here.
     flat: under a boss that makes slots fire at baseMult */
  const slotMult = (R, s, flat = false) => CFG.chamber.baseMult + (flat ? 0 : slotSum(R, s, 'mult'));
  const slotRoom = (R, s) => CFG.chamber.maxMods - R.chamber[s].mods.length;
  /* what slot s does when it fires, for the line by the chamber: { slot: its number, mult: the Mult it fires with, flat: a boss rule is holding that Mult down, bare: it carries no modifier,
     mods: [{ id, n, text }] one per kind of modifier on it. text is what that kind does on this spin, or null for one whose whole effect is already in mult } */
  const slotNow = (R, s, flat = false) => {
    const mc = slotCount(R, s);
    return { slot: s + 1, mult: slotMult(R, s, flat), flat: flat && slotSum(R, s, 'mult') > 0, bare: !R.chamber[s].mods.length,
      mods: Object.keys(mc).map((m) => ({ id: m, n: mc[m], text: MODS[m].now ? MODS[m].now(mc[m]) : MODS[m].mult ? null : CFG.mods[m].name })) };
  };
  /* how many balls a spin from slot s fires: one, plus what the slot's modifiers and your Possemen add */
  const ballsOf = (R, s) => 1 + slotSum(R, s, 'balls') + sum(actors(R), (a) => (a.P.balls ? a.P.balls(a) : 0));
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
    R.fate = [];
    foresee(R);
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
  /* every bet in play for a placement: the chips placed, plus chips kept on the table from the last spin that are not locked.
     A chip kept on the table is a chip down like any other: it counts for combos and for every Posseman */
  function table(R, placed = R.placed) {
    return R.held.filter((h) => !h.locked).map((h) => ({ chip: h.chip, where: h.where, held: true }))
      .concat(placed.map((pl) => ({ chip: chipOf(R, pl.id), where: pl.where })));
  }
  /* what a chip bets, what it wins when it hits and what it loses when it misses, under the boss rule in force and with your Possemen. The one place these are worked out */
  function stakes(R, c, crew = actors(R), boss = bossNow(R), where = null) { // where: the spot the chip is on or would go on, for a boss rule that reads the spot
    const A = abilityOf(c), B = BOSSES[boss], T = CFG.types[c.type];
    let bet = CFG.bet * (A && A.bet ? A.bet() : 1), odds = T.odds, win = 1, lose = 1;
    for (const a of crew) {
      if (a.P.bet) bet *= a.P.bet(c, a);
      if (a.P.win) win *= a.P.win(c, a);
      if (a.P.lose) lose *= a.P.lose(c, a);
      if (a.P.odds) { const o = a.P.odds(c.type, a); if (o != null) odds = Math.max(odds, o); }
    }
    return { bet, win: Math.round(bet * odds * win * (B && B.pays ? B.pays(c.type, where, R) : 1)), lose: Math.round(bet * lose * (B && B.loses ? B.loses(c.type) : 1)) };
  }
  /* a combo's shape in this run: CFG.combos, with what your Possemen change about it. No run: the plain shape */
  function comboDef(R, id, crew) {
    let K = CFG.combos[id];
    if (R) for (const a of crew || actors(R)) { const o = a.P.combo && a.P.combo(id, a); if (o) K = { ...K, ...o }; }
    return K;
  }
  /* the combos a set of hitting bets makes, biggest first. Each chip counts toward one combo.
     A hit marked wild stands in for any bet type a combo still needs; a chip of the right type is used first. A Stack still needs its chips on one bet */
  function combosOf(hits, R, crew) {
    if (hits.length < 1) return [];
    const free = hits.slice(), out = [];
    const take = (K) => {
      if (K.same) {
        for (const h of free) { const g = free.filter((x) => x.type === h.type && x.where === h.where); if (g.length >= K.same) return g.slice(0, K.same); }
        return null;
      }
      const got = K.needs.map(() => null);
      K.needs.forEach((t, k) => { got[k] = free.find((x) => x.type === t && !x.wild && !got.includes(x)) || free.find((x) => x.type === t && !got.includes(x)) || null; });
      for (let k = 0; k < got.length; k++) if (!got[k]) { got[k] = free.find((x) => x.wild && !got.includes(x)) || null; if (!got[k]) return null; }
      return got;
    };
    for (const id of Object.keys(CFG.combos).sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult)) {
      const K = comboDef(R, id, crew);
      for (let got = take(K); got; got = take(K)) {
        for (const h of got) free.splice(free.indexOf(h), 1);
        out.push({ id, mult: K.mult });
      }
    }
    return out;
  }

  /* ---------- combo previews ---------- */
  const isWild = (c) => !!(abilityOf(c) || {}).wild;
  /* the combos the chips down make if the ball stops on each pocket: one list of combo ids per wheel pocket, biggest first. Light: only which bets cover it */
  function combosAt(R, placed = R.placed) {
    const bets = table(R, placed);
    return R.wheel.map((p) => combosOf(bets.filter((b) => covers(b.chip.type, b.where, p.num)).map((b) => ({ type: b.chip.type, where: b.where, wild: isWild(b.chip) })), R).map((c) => c.id));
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
  /* the combos a run can make with the chips it owns (pouch and hand), in CFG order. A wild chip can stand in for one missing bet type. For the combo strip */
  const combosOwned = (R) => { const all = R.pouch.concat(R.hand), ts = new Set(all.map((c) => c.type)), wild = new Set(all.filter(isWild).map((c) => c.id)).size; return Object.keys(CFG.combos).filter((k) => !CFG.combos[k].needs || CFG.combos[k].needs.filter((t) => !ts.has(t)).length <= wild); };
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
     Every chip is a bet: a hit wins, a miss loses. The net, plus bonus Score, never below 0, times Mult.
     Mult: everything that adds is added up first, then everything that multiplies, then a boss cap. What a Posseman adds after Mult comes last. */
  function scoreAt(R, i, placed = R.placed) {
    const p = R.wheel[i], boss = bossNow(R), B = BOSSES[boss] || {}, bets = table(R, placed), mc = slotCount(R, R.slot), crew = actors(R);
    const allWin = crew.some((a) => a.P.allWin && a.P.allWin(p));
    const hits = [], misses = [], abil = { mult: 0, cash: 0 };
    for (const b of bets) {
      const c = b.chip, s = stakes(R, c, crew, boss, b.where), A = abilityOf(c), row = { id: c.id, type: c.type, where: b.where, ability: c.ability, held: !!b.held };
      if (allWin || covers(c.type, b.where, p.num)) {
        hits.push({ ...row, chips: s.win, wild: !!(A && A.wild) });
        const g = A && A.hit ? A.hit() : null;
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
    const combos = combosOf(hits, R, crew), comboMult = sum(combos, (c) => c.mult);
    // what each Posseman adds to this ball, one entry per Posseman that did something, for the page. k: its place in the posse
    const x = { R, p, bets, hits, misses, hit, combos }, posseBy = [], posse = { score: 0, mult: 0, times: 1, after: 0, floor: 0, floorBy: null };
    const kindTimes = (kind) => crew.reduce((t, a) => t * (a.P.kind ? a.P.kind(kind, a) : 1), 1);
    for (const a of crew) {
      const e = { k: a.k, id: a.id, copy: a.copy, score: a.P.score ? a.P.score(x, a) : 0, mult: a.P.mult ? a.P.mult(x, a) : 0, times: a.P.times ? a.P.times(x, a) : 1, after: a.P.after ? a.P.after(x, a) : 0 };
      if (a.P.floor && a.P.floor(x, a) > posse.floor) { posse.floor = a.P.floor(x, a); posse.floorBy = a.id; }
      if (e.score || e.mult || e.after || e.times !== 1) posseBy.push(e);
      posse.score += e.score; posse.mult += e.mult; posse.times *= e.times; posse.after += e.after;
    }
    const pocketChips = hit ? bonus(p, 'chips') * kindTimes('chips') : 0, pocketMult = bonus(p, 'mult') * kindTimes('mult'), pocketCash = hit ? bonus(p, 'cash') * kindTimes('cash') : 0;
    const net = won - lost + pocketChips + slot.chips + posse.score, chips = Math.max(0, posse.floor, net); // a losing net scores 0: a spin never lowers your score
    const baseMult = CFG.chamber.baseMult, heroMult = charMult(R);
    let mult = fix((baseMult + slot.mult + pocketMult + comboMult + (hit ? abil.mult : 0) + heroMult + posse.mult) * times * posse.times);
    const distinct = new Set(bets.map((b) => b.chip.type + ':' + b.where)).size;
    const cap = B.cap ? B.cap(distinct) : null, capped = cap != null && mult > cap;
    if (capped) mult = cap;
    return {
      pocket: { ...p }, index: i, slot: R.slot, boss, hits, misses, won, lost, net, chips, floorBy: chips > Math.max(0, net) ? posse.floorBy : null, // floorBy: the Posseman that lifted the Score to its least
      pocketChips, pocketMult, pocketCash, slotBy, slotChips: slot.chips, slotMult: baseMult + slot.mult, times,
      combos, comboMult, abilityMult: hit ? abil.mult : 0, abilityCash: hit ? abil.cash : 0, heroMult, cap: capped ? cap : null,
      posseBy, posseScore: posse.score, posseMult: posse.mult, posseTimes: fix(posse.times), after: posse.after,
      mult, total: Math.round(chips * mult) + posse.after, cash: hit ? pocketCash + slot.cash + abil.cash : 0,
    };
  }
  /* what a placement can bring from one ball: every distinct result with its chance, best first. Through scoreAt and chances. Changes nothing.
     A row is one result: the bets that hit (hits, bet names), any bonus pocket that changed the score (kinds), the pockets it covers (pockets).
     Past `most` scoring rows the smallest are merged into one row with a range (other: true). Then one row for hits that cancel out (cancel: true),
     then one row for everything missing (none). Both score nothing. A pocket the ball cannot land on is in no row */
  function outcomes(R, placed = R.placed, most = 4, ball = 0) {
    const g = {}, ch = chances(R, placed, ball);
    R.wheel.forEach((p, i) => {
      if (!ch[i]) return;
      const s = scoreAt(R, i, placed), hits = [...new Set(s.hits.map((h) => betName(h.type, h.where)))];
      const kinds = s.total ? Object.keys(CFG.kinds).filter((k) => (k === 'mult' ? s.pocketMult : k === 'chips' ? s.pocketChips : 0)) : [];
      const key = s.total ? s.chips + 'x' + s.mult + '+' + s.after + '|' + hits.join('+') + '|' + kinds.join('+') : hits.length ? 'cancel' : 'none';
      const o = g[key] || (g[key] = { n: 0, c: 0, hits, kinds, combos: s.total ? s.combos.map((c) => c.id) : [], pockets: [], sets: [], chips: [s.total ? s.chips : 0, s.total ? s.chips : 0], mult: [s.mult, s.mult], after: [s.total ? s.after : 0, s.total ? s.after : 0], total: [s.total, s.total] });
      o.n++; o.c += ch[i]; o.pockets.push(i);
      if (key === 'cancel' && !o.sets.some((x) => x.join('+') === hits.join('+'))) o.sets.push(hits);
    });
    const span = (a, b, k) => [Math.min(a[k][0], b[k][0]), Math.max(a[k][1], b[k][1])];
    const merge = (a, b) => ({ n: a.n + b.n, c: a.c + b.c, hits: [], kinds: [], combos: [], other: true, pockets: a.pockets.concat(b.pockets), chips: span(a, b, 'chips'), mult: span(a, b, 'mult'), after: span(a, b, 'after'), total: span(a, b, 'total') });
    const cancel = g.cancel, none = g.none; delete g.cancel; delete g.none;
    let rows = Object.values(g).sort((a, b) => b.total[1] - a.total[1] || b.n - a.n);
    if (rows.length > most) rows = rows.slice(0, most - 1).concat(rows.slice(most - 1).reduce(merge));
    if (cancel) rows.push({ ...cancel, chips: [0, 0], none: true, cancel: true });
    if (none) rows.push({ ...none, chips: [0, 0], none: true });
    return rows.map((o) => { const zero = o.pockets.every((i) => isZero(R.wheel[i].num)), row = { ...o, zero, pct: Math.round(100 * o.c) }; return { ...row, say: say.outcome(row) }; });
  }
  /* the average score of a placement: every ball the spin fires, over every pocket through scoreAt, by each pocket's chance. For the bots; changes nothing */
  function expect(R, placed = R.placed) {
    const tot = R.wheel.map((p, i) => scoreAt(R, i, placed).total), n = ballsOf(R, R.slot);
    let out = 0;
    for (let b = 0; b < n; b++) { const ch = chances(R, placed, b); out += sum(tot.map((t, i) => t * ch[i]), (v) => v); }
    return out;
  }
  /* the most Mult a placement's combos can add on one pocket, through scoreAt. Changes nothing */
  const bestCombo = (R, placed = R.placed) => R.wheel.reduce((a, p, i) => { const s = scoreAt(R, i, placed); return s.comboMult > a.comboMult ? s : a; }, { comboMult: 0, combos: [] }).combos;

  /* ---------- the spin ---------- */
  /* forced: a pocket index, or a list of them used in order (one per roll, the last repeats), for tests. Chips kept on the table alone can be spun.
     Each ball is settled in full before the next one rolls, what your Possemen save up included, so each ball scores on its own */
  function spin(R, forced) {
    if (R.phase !== 'place' || !(R.placed.length || R.held.length)) return false;
    foresee(R);
    const n = ballsOf(R, R.slot), rolls = rollsOf(R, R.slot), bets = table(R), crewWas = R.posse.map((me) => me.id + (me.v ? ':' + me.v : '')).join(' '), fate = R.fate.slice(0, n);
    let q = 0;
    const roll = (b) => (forced == null ? pickBy(weights(R, R.placed, b)) : Array.isArray(forced) ? forced[Math.min(q++, forced.length - 1)] : forced);
    // a ball that missed rolls again while the slot has rolls left
    const balls = [];
    for (let b = 0; b < n; b++) {
      const missed = [];
      let res = null;
      for (let k = 0; k < rolls; k++) { res = scoreAt(R, roll(b)); if (res.hits.length || k === rolls - 1) break; missed.push(res.pocket.num); }
      res.missed = missed;
      balls.push(res);
      for (const me of R.posse) if (POSSE[me.id].land) POSSE[me.id].land(me, res, R);
    }
    const first = balls[0], boss = first.boss;
    const res = { balls, slot: R.slot, boss, fate, total: sum(balls, (b) => b.total), cash: sum(balls, (b) => b.cash), locked: 0, kept: 0, back: 0, left: [] };
    const hitIds = new Set(balls.flatMap((b) => b.hits.map((h) => h.id)));
    const anyHit = hitIds.size > 0, crew = actors(R);
    R.score += res.total;
    R.cash += res.cash;
    if (anyHit) R.stats.sum.spinsWon++;
    R.stats.sum.combos += sum(balls, (b) => b.combos.length);
    R.stats.max.bestSpin = Math.max(R.stats.max.bestSpin, res.total);
    // where every chip goes next. A boss zero locks the whole table only if every ball stopped on a zero and nothing hit
    const lock = !!(BOSSES[boss] || {}).lock && !anyHit && balls.every((b) => isZero(b.pocket.num));
    const served = R.held.filter((h) => h.locked).map((h) => h.chip), onTable = new Set(bets.map((b) => b.chip.id));
    let stay = sum(crew, (a) => (a.P.stays ? a.P.stays(a) : 0)); // chips placed this spin that miss and stay down, first placed first
    const returns = crew.some((a) => a.P.returns), held = [], back = [];
    for (const b of bets) {
      const didHit = hitIds.has(b.chip.id);
      if (lock) held.push({ chip: b.chip, where: b.where, locked: true });
      else if (!didHit && !b.held && stay > 0) { stay--; held.push({ chip: b.chip, where: b.where, locked: false }); }
      else if (didHit && returns) back.push(b.chip);
      else R.discard.push(b.chip);
    }
    R.discard.push(...R.hand.filter((c) => !onTable.has(c.id)), ...served);
    R.held = held;
    R.back = back;
    res.locked = held.filter((h) => h.locked).length;
    res.kept = held.length - res.locked;
    res.back = back.length;
    // the spin is over: Possemen that count spins move on, and one that has run out leaves
    for (const me of R.posse) if (POSSE[me.id].spun) POSSE[me.id].spun(me, R);
    res.left = R.posse.map((me, k) => ({ k, id: me.id })).filter((e) => R.posse[e.k].gone); // who left, and where they stood
    R.posse = R.posse.filter((me) => !me.gone);
    R.slot = (R.slot + 1) % R.chamber.length;
    R.spinsLeft--;
    R.last = res;
    R.prev = bets.map((b) => b.chip.type + ':' + b.where);
    R.fate = [];
    R.log.push({
      round: R.round, spin: CFG.spins - R.spinsLeft, placed: bets.map((b) => betName(b.chip.type, b.where) + (b.chip.ability ? ' (' + CFG.abilities[b.chip.ability].name + ')' : '')).join(' + '),
      landed: balls.map((b) => b.pocket.num).join(' '), bounced: balls.flatMap((b) => b.missed).join(' '),
      slot: res.slot + 1, mods: R.chamber[res.slot].mods.map((m) => m.id).join('+'), posse: crewWas, boss: boss || '',
      combos: balls.flatMap((b) => b.combos.map((c) => c.id)).join(' '), net: sum(balls, (b) => b.net), chips: sum(balls, (b) => b.chips), mult: balls.map((b) => b.mult).join(' '), after: sum(balls, (b) => b.after),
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
      const t = target(R), crew = actors(R), x = { R, over: R.score - t, spare: R.spinsLeft, boss: isBossRound(R.round) };
      const perSpare = CFG.cash.perSpare + sum(crew, (a) => (a.P.spare ? a.P.spare(a) : 0));
      const extra = crew.map((a) => ({ k: a.k, id: a.id, cash: a.P.pay ? a.P.pay(x, a) : 0 })).filter((e) => e.cash > 0); // what each Posseman pays
      const off = sum(crew, (a) => (a.P.bossCut ? a.P.bossCut(x, a) : 0));
      const pay = CFG.cash.perRound + perSpare * R.spinsLeft + sum(extra, (e) => e.cash);
      R.cash += pay;
      R.off += off;
      R.cleared = { round: R.round, score: R.score, target: t, pay, spare: R.spinsLeft, perSpare, extra, off, boss: x.boss };
      for (const me of R.posse) if (POSSE[me.id].cleared) POSSE[me.id].cleared(me, R);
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
    R.prev = [];
    R.acted = false;
    R.draw = shuffle(R.pouch.slice());
    R.discard = [];
    if (floorOf(R.round) !== floorOf(R.round - 1)) { R.off = 0; R.phase = 'floor'; R.hand = []; return true; }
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
    return { round, target: targetFor(R, round), boss: isBossRound(round) ? bossOf(R, floor) : null };
  });

  /* ---------- the shop ---------- */
  const colorName = (n) => (REDS.has(n) ? 'Red' : 'Black');
  /* what a pocket bonus says, e.g. "+2 Mult". n defaults to what one pocket of that kind adds */
  const kindSay = (kind, n) => (kind ? CFG.kinds[kind].say(n == null ? CFG.kinds[kind].add : n) : '');
  /* the full sentence for a pocket kind, e.g. "Mult pocket: +2 Mult when the ball lands there" */
  const kindLine = (kind, n) => (kind ? CFG.kinds[kind].name + ' pocket: ' + kindSay(kind, n) + ' ' + CFG.kinds[kind].when : '');
  /* roll a rarity from a row of CFG.odds. have(r): is there anything of rarity r to give. A rarity with nothing gives the next one down
     (then the next one up, if nothing lower has anything). null: nothing at all */
  function rarityRoll(row, have) {
    const all = RARITIES();
    let x = rnd(), at = 0;
    for (let k = 0; k < all.length; k++) { if ((x -= row[all[k]] || 0) < 0) { at = k; break; } }
    for (let k = at; k >= 0; k--) if (have(all[k])) return all[k];
    for (let k = at + 1; k < all.length; k++) if (have(all[k])) return all[k];
    return null;
  }
  const pool = (R, kind, table) => Object.keys(table).filter((id) => has(R, kind, id));
  /* Every kind of shop offer, in one place: how to roll one, what the player has to pick, what buying it does, and its text.
     roll(R, o, row): fill in offer o, with rarity odds from row (a row of CFG.odds). Returns false when there is nothing to offer.
     asks(o, a): the picks needed, in order, given the picks made so far. 'at' a pocket on the wheel, 'slot' a chamber slot, 'item' one of a bundle's items.
     room(R): how many of this kind the run can still take (missing: any number). An offer with `opens` is paid for when opened and only then shows what's inside.
     verb: the word on the button that takes it (missing: Buy). full(R, n): the sentence shown when there is no room for n of them.
     Shop code, the page and the bots never name an offer type: a new offer is one entry here plus its numbers in CFG.offers. */
  const OFFERS = {
    posse: {
      roll(R, o, row) {
        // never one you have, or one already on the shelves
        const taken = new Set(R.posse.map((me) => me.id).concat((R.offers || []).filter((x) => x.posse && !x.sold).map((x) => x.posse)));
        const ids = pool(R, 'posse', POSSE).filter((id) => CFG.posse[id] && !taken.has(id)), of = (r) => ids.filter((id) => CFG.posse[id].rarity === r);
        o.tier = rarityRoll(row, (r) => of(r).length > 0);
        if (!o.tier) return false;
        o.posse = pick(of(o.tier));
        o.cost = CFG.rarity[o.tier].cost;
      },
      room: (R) => CFG.posseMax - R.posse.length,
      verb: 'Hire',
      full: () => say.posseFull(),
      asks: () => [],
      ok: (R) => R.posse.length < CFG.posseMax,
      apply(R, o) { R.posse.push(hired(o.posse, o.cost)); },
      text: (o) => ({ name: CFG.posse[o.posse].name, kind: '', line: posseText(o.posse) }),
    },
    pocket: {
      roll(R, o, row) {
        o.tier = rarityRoll(row, (r) => CFG.offers.pocket.bonus[r] != null);
        o.num = pick(NUMS);
        o.kind = CFG.offers.pocket.bonus[o.tier] ? pick(KINDS()) : null;
        o.amount = o.kind ? CFG.kinds[o.kind].add * CFG.offers.pocket.bonus[o.tier] : 0;
      },
      asks: () => ['at'],
      ok: (R, o, a) => !!R.wheel[a.at] && !isZero(R.wheel[a.at].num),
      apply(R, o, a) { R.wheel[a.at] = pocket(o.num); if (o.kind) R.wheel[a.at][o.kind] = o.amount; },
      // name: what you get. kind: the pocket kind's sentence, if it has one. line: how it goes on the wheel
      text: (o) => ({ name: colorName(o.num) + ' ' + o.num + ' pocket', kind: kindLine(o.kind, o.amount), line: 'Puts a ' + colorName(o.num).toLowerCase() + ' ' + o.num + ' on your wheel. You pick which pocket it replaces.' }),
    },
    chip: {
      // a plain chip has its bet type's rarity. A chip with an ability has the ability's rarity, and a bet type no rarer than that
      roll(R, o, row) {
        const types = pool(R, 'type', CFG.types), abil = pool(R, 'ability', ABILITIES).filter((a) => CFG.abilities[a]);
        const of = (r) => types.filter((t) => CFG.types[t].rarity === r).map((t) => ({ type: t, ability: null })).concat(abil.filter((a) => CFG.abilities[a].rarity === r).map((a) => ({ type: null, ability: a })));
        o.tier = rarityRoll(row, (r) => of(r).length > 0);
        if (!o.tier) return false;
        const it = pick(of(o.tier));
        o.ability = it.ability;
        o.type = it.type || pick(types.filter((t) => rank(CFG.types[t].rarity) <= rank(o.tier)));
      },
      asks: () => [],
      ok: () => true,
      apply(R, o) { R.pouch.push(chip(o.type, R.nextId++, o.ability)); },
      text: (o) => ({ name: CFG.types[o.type].name + ' chip' + (o.ability ? ' with ' + CFG.abilities[o.ability].name : ''), kind: '', line: say.typeLine(o.type) + (o.ability ? ' ' + CFG.abilities[o.ability].name + ': ' + abilityText(o.ability) : '') + ' Goes in your pouch.' }),
    },
    mod: {
      roll(R, o, row) {
        const ids = pool(R, 'mod', MODS).filter((m) => CFG.mods[m]), of = (r) => ids.filter((m) => CFG.mods[m].rarity === r);
        o.tier = rarityRoll(row, (r) => of(r).length > 0);
        if (!o.tier) return false;
        o.mod = pick(of(o.tier));
        o.cost = CFG.mods[o.mod].cost;
      },
      room: (R) => sum(R.chamber.map((s, i) => i), (i) => slotRoom(R, i)),
      full: (R, n) => say.chamberFull(OFFERS.mod.room(R), n),
      asks: () => ['slot'],
      ok: (R, o, a) => a.s >= 0 && a.s < R.chamber.length && slotRoom(R, a.s) > 0,
      apply(R, o, a) { R.chamber[a.s].mods.push({ id: o.mod }); },
      text: (o) => ({ name: CFG.mods[o.mod].name + ' modifier', kind: '', line: modText(o.mod) + ' Pick a slot with room (each holds up to ' + CFG.chamber.maxMods + ').' }),
    },
    bundle: {
      opens: true, // you pay to open it, and only then see what's inside (see open)
      roll(R, o) {
        const B = CFG.offers.bundle;
        o.tier = rnd() < B.rareChance ? 'rare' : 'common'; // a bundle, or a rare bundle
        o.of = pick(Object.keys(OFFERS).filter((k) => CFG.offers[k] && CFG.offers[k].bundle));
        o.cost = B[o.tier].cost; o.picks = B[o.tier].pick; o.taken = [];
        o.items = [];
        for (let g = 0; o.items.length < B[o.tier].choices && g < 200; g++) {
          const it = { cat: o.of, tier: 'common' };
          if (OFFERS[o.of].roll(R, it, CFG.odds[B[o.tier].odds]) === false) continue;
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
  /* one random offer for a shelf, from the weights in CFG.offers. null when the kind picked has nothing to offer */
  function makeOffer(R, shelf) {
    const on = (k) => (CFG.offers[k] && CFG.offers[k].on && CFG.offers[k].on[shelf]) || 0;
    const cats = Object.keys(OFFERS).filter((k) => on(k) > 0), total = sum(cats, on);
    let x = rnd() * total, cat = cats[cats.length - 1];
    for (const k of cats) { if ((x -= on(k)) < 0) { cat = k; break; } }
    const o = { cat, shelf, tier: 'common', sold: false };
    return OFFERS[cat].roll(R, o, CFG.odds[CFG.offers[cat].odds] || {}) === false ? null : o;
  }
  /* fill shelves (all of them, or the ones named). An offer with a `most` in CFG never shows more times than that on one shelf */
  function stock(R, only) {
    const shelves = only || Object.keys(CFG.shelves);
    R.offers = (R.offers || []).filter((o) => !shelves.includes(o.shelf));
    for (const shelf of shelves) {
      const here = () => R.offers.filter((x) => x.shelf === shelf);
      for (let g = 0; here().length < CFG.shelves[shelf] && g < 500; g++) { const o = makeOffer(R, shelf); if (!o) continue; const most = CFG.offers[o.cat].most; if (most && here().filter((x) => x.cat === o.cat).length >= most) continue; R.offers.push(o); }
    }
    const order = Object.keys(CFG.shelves);
    R.offers.sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
  }
  const spend = (R, n) => R.phase === 'shop' && R.cash >= n && ((R.cash -= n), true);
  /* something was bought: Possemen that count purchases move on */
  const bought = (R) => { for (const me of R.posse) if (POSSE[me.id].bought) POSSE[me.id].bought(me, R); };
  const asks = (o, a = {}) => OFFERS[o.cat].asks(o, a);
  const offerText = (o) => OFFERS[o.cat].text(o);
  /* can this offer be taken at all right now: is there room for it (a free slot, a place in the posse), and for a bundle, room for every pick */
  const usable = (R, o) => (OFFERS[o.cat].opens ? o.open || OFFERS[o.cat].canOpen(R, o) : !OFFERS[o.cat].room || OFFERS[o.cat].room(R) > 0);
  /* the button on an offer's card: what it says, and why the offer can't be taken right now ('' when it can). No room comes before no cash: selling makes both */
  const buyLine = (R, o) => {
    const O = OFFERS[o.cat], K = O.opens ? OFFERS[o.of] : O;
    const word = O.opens ? say.openWord() : O.verb || say.buyWord(), label = word + ' · $' + o.cost;
    const why = o.sold ? '' : !usable(R, o) ? (K.full ? K.full(R, O.opens ? o.picks : 1) : '') : R.cash < o.cost ? say.needCash(o.cost - R.cash) : '';
    return { label, word, why, ok: !o.sold && usable(R, o) && R.cash >= o.cost };
  };
  /* an offer that opens (a bundle) is paid for when it is opened, and only then shows what's inside.
     Once open it stays on the shelf, paid, until every pick is made; the round can't start before that. */
  function open(R, i) {
    const o = R.offers && R.offers[i];
    if (!o || o.sold || o.open || !OFFERS[o.cat].opens || !OFFERS[o.cat].canOpen(R, o) || !spend(R, o.cost)) return false;
    o.open = true;
    bought(R);
    return true;
  }
  const opened = (R) => (R.offers || []).findIndex((o) => o.open && !o.sold);
  /* buy offer i with the picks in a ({ at, s, item }). A bad pick charges nothing.
     An offer that opens is opened here too if it isn't yet (bots and tests buy in one step); it is sold once every pick it gives is made */
  function buy(R, i, a) {
    const o = R.offers && R.offers[i];
    a = a || {};
    if (!o || o.sold || R.phase !== 'shop' || (!o.open && R.cash < o.cost) || !OFFERS[o.cat].ok(R, o, a)) return false;
    if (!o.open && OFFERS[o.cat].opens) { if (!open(R, i)) return false; } else if (!o.open) { spend(R, o.cost); bought(R); }
    OFFERS[o.cat].apply(R, o, a);
    o.sold = OFFERS[o.cat].done ? OFFERS[o.cat].done(o) : true;
    return true;
  }
  function reroll(R) { if (!spend(R, CFG.shop.reroll)) return false; stock(R, ['main']); return true; }
  /* what removing a chip from the pouch costs right now */
  const cutCost = (R) => (actors(R).some((a) => a.P.freeCut) ? 0 : CFG.shop.cut);
  const canCut = (R) => R.phase === 'shop' && R.pouch.length > CFG.shop.minPouch && R.cash >= cutCost(R);
  /* remove a chip from your pouch for good, in the shop. The pouch never goes below its minimum */
  function cut(R, id) {
    const k = R.pouch.findIndex((x) => x.id === id);
    if (!canCut(R) || k < 0) return false;
    R.cash -= cutCost(R);
    R.pouch.splice(k, 1);
    return true;
  }

  /* ---------- words ---------- */
  /* Sentences the page shows that state a rule. Built from CFG here so a number change changes the words, and test.js can check them. */
  const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  const word = (n) => WORDS[n] || String(n);
  /* a list read out loud: "a", "a and b", "a, b and c" */
  function andJoin(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function an(name) { return (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name; }
  const say = {
    // what a bet pays, as it is written everywhere: "2:1"
    odds: (n) => n + ':1',
    // a bet type in one line, for chip offers: "Covers 12 numbers. Pays 2:1."
    typeLine: (t) => { const T = CFG.types[t]; return 'Covers ' + T.covers + (T.covers > 1 ? ' numbers.' : ' number.') + ' Pays ' + say.odds(T.odds) + '.'; },
    // on a chip and on a spot: what the bet does
    winLose: (s) => 'win ' + s.win + ' / lose ' + s.lose,
    // the start screen
    betRule: () => 'Each spin you draw ' + CFG.hand + ' chips and place up to ' + CFG.place + '. Each chip bets ' + CFG.bet + ', like real roulette: if it hits, it wins at roulette odds, and if it misses, you lose the ' + CFG.bet + '. You can stack chips on one bet.',
    scoreRule: () => 'Add up your wins, take off your losses, and add any bonus Score. That\'s your Score. Multiply it by your Mult and that\'s what the spin scores. A spin never lowers your score.',
    chamberRule: () => 'The chamber has ' + CFG.chamber.slots + ' slots. Each spin fires the next slot, and that slot\'s modifiers apply to the spin. A slot holds up to ' + CFG.chamber.maxMods + ' modifiers. The chamber picks up where it left off next round.',
    posseRule: () => 'Hire up to ' + CFG.posseMax + ' Possemen in the shop. They stay with you all run and change how your spins score. A Posseman sells for half what it cost.',
    zeroRule: () => { const T = Object.keys(CFG.types).filter((t) => CFG.types[t].zeros).map((t) => CFG.types[t].name); return 'The wheel has a ' + ZEROS.join(' and a ') + '. Every bet loses on a zero' + (T.length ? ', unless you have ' + an(T.join(' or ')) + ' chip on that exact number.' : '.'); },
    runRule: () => CFG.house.floors + ' floors. Each floor is ' + CFG.house.rounds + ' rounds, then a boss round with its own rule. The final boss is the same every run. You get ' + CFG.spins + ' spins to hit each round\'s target. Miss it and the run ends.',
    // a combo's rule, built from its shape. R: the run, when a Posseman may have changed the shape
    comboRule: (id, R) => { const K = comboDef(R, id); return '+' + K.mult + ' Mult when ' + (K.same ? 'a bet with ' + K.same + ' chips on it hits' : andJoin(K.needs.map((t) => an(CFG.types[t].name) + ' chip')) + (K.needs.length > 2 ? ' all hit' : ' both hit')) + '.'; },
    // under the wheel before any chip is down
    tapChip: () => 'Tap a chip, then pick where it goes.',
    // the place screen, while chips are locked by the boss's zero
    lockedNow: (n) => (n === 1 ? 'One chip is locked on the table. It counts as 1 of your ' + CFG.place + ' chips and scores nothing this spin.' : word(n) + ' chips are locked on the table. Each counts as 1 of your ' + CFG.place + ' chips and scores nothing this spin.'),
    // the result screen, when the boss's zero locks your chips
    lockedBy: (n) => 'You had no chip on the zero, so ' + (n === 1 ? 'your chip is' : 'your ' + word(n).toLowerCase() + ' chips are') + ' locked on the table for the next spin.',
    // chips a Posseman kept on the table
    keptNow: (n) => (n === 1 ? 'One chip stayed on the table from the last spin. It bets again and doesn\'t count toward your ' + CFG.place + ' chips.' : word(n) + ' chips stayed on the table from the last spin. They bet again and don\'t count toward your ' + CFG.place + ' chips.'),
    balls: (n) => 'This spin has ' + n + ' balls. Each one scores on its own.',
    // the place screen, when the part of the wheel the ball lands in is already decided. n: how many balls
    fate: (n) => (n === 1 ? 'The ball will land in the lit part of the wheel.' : 'Each ball will land in a lit part of the wheel.'),
    // the result screen: a chip kept on the table, chips sent back to your hand, a Posseman that left
    kept: (n) => (n === 1 ? 'A chip that missed stays on the table next spin.' : word(n) + ' chips that missed stay on the table next spin.'),
    back: (n) => (n === 1 ? 'The chip that hit comes back to your hand next spin.' : 'The ' + n + ' chips that hit come back to your hand next spin.'),
    left: (ids) => andJoin(ids.map((id) => CFG.posse[id].name)) + (ids.length > 1 ? ' have' : ' has') + ' left your posse.',
    // a result row for a Posseman's effect done a second time by one that copies it
    copied: (id) => 'Copying ' + CFG.posse[id].name,
    // a result row: the Score a Posseman lifted the spin to
    atLeast: (n) => 'at least ' + n + ' Score',
    // the result screen, when the losses are as big as the wins
    // hit false: nothing hit, but something added Score (a Posseman) and the losses ate it
    noNet: (hit) => (hit === false ? 'Your losses ate up the bonus, so this spin scores 0.' : 'Your losses cancel your wins, so this scores 0.'),
    // under the outcome box
    tapRow: () => 'Tap a row to see its pockets on the wheel.',
    // a row of the outcome box: what has to happen for it
    outcome: (o) => (o.cancel ? (o.sets.length === 1 ? andJoin(o.sets[0]) + (o.sets[0].length > 1 ? ' hit' : ' hits') + ', but a miss cancels it out' : 'Hits canceled out by misses')
      : o.other ? 'Smaller wins' : !o.hits.length ? (o.zero ? 'The ball lands on a zero' : 'Nothing hits')
      : andJoin(o.hits) + (o.hits.length > 1 ? ' hit' : ' hits') + (o.kinds.length ? ' ' + an(andJoin(o.kinds.map((k) => CFG.kinds[k].name))) + ' pocket' : '')
        + (o.combos && o.combos.length ? ': ' + andJoin(o.combos.map((k) => CFG.combos[k].name)) : '')).replace(/ (hit)(:|$)/, (m, h, e) => (o.combos && o.combos.length ? (o.hits.length > 2 ? ' all hit' : ' both hit') : ' hit') + e),
    // a row of the outcome box: what is added after Mult. a: [least, most]
    afterMult: (a) => '+' + (a[0] === a[1] ? a[0] : a[0] + ' to +' + a[1]) + ' after Mult',
    // under the outcome box: a combo one more chip could make. h: from comboHints
    comboHint: (h, R) => { const K = comboDef(R, h.id); return (K.same ? '1 more chip on ' + betName(h.type, h.where) : an(CFG.types[h.type].name).replace(/^a/, 'A') + ' chip' + (h.where != null ? ' on ' + spotName(h.type, h.where) : '')) + ' makes ' + an(K.name) + (K.same ? ' if it hits' : ' if both hit') + ': +' + K.mult + ' Mult.'; },
    // the combo strip: what a combo needs, short. "Even Money & Dozen", "3 chips on one spot"
    comboShape: (id, R) => { const K = comboDef(R, id); return K.same ? K.same + ' chips on one spot' : K.needs.map((t) => CFG.types[t].name).join(' & '); },
    // on a spot button: the combo putting the chip there makes
    comboTag: (id) => CFG.combos[id].name + ' +' + CFG.combos[id].mult + ' Mult',
    // a boss round, on a spin the boss rule is kept off
    shielded: () => 'The boss rule doesn\'t apply to this spin.',
    // the line by the chamber while you bet: which slot fires on this spin, the Mult it fires with, and when it carries no modifier
    slotHead: (n) => 'This spin: slot ' + n,
    slotMult: (m) => 'x' + m + ' Mult',
    slotMultFlat: (m) => 'x' + m + ' Mult (boss rule)',
    slotBare: () => 'no modifiers',
    // the tag on the slot at the top of the cylinder: at the table it fires on the spin you are about to make; in the shop it is the one that fires next
    slotTag: (now) => (now ? 'this spin' : 'next'),
    // on a boss rule folded to fit its strip: the tap that shows all of it
    ruleMore: () => 'more',
    // the character's once-a-round action, when it asks for a slot
    actSlot: () => 'Once a round: tap a slot to make it fire next.',
    // the shop: how far off the boss is. n: plain rounds still to play before it
    bossAhead: (n) => 'Boss rule · ' + (n === 0 ? 'next round' : n === 1 ? 'after 1 more round' : 'after ' + n + ' more rounds'),
    // the floor menu
    floorRule: () => 'You get ' + CFG.spins + ' spins a round to reach its target. Clearing a round pays $' + CFG.cash.perRound + ', plus $' + CFG.cash.perSpare + ' for each spin you didn\'t need.',
    // the shop: what clearing the round paid, with what each Posseman added
    clearedPay: (cl) => { const per = cl.perSpare == null ? CFG.cash.perSpare : cl.perSpare, parts = (cl.spare ? ['$' + per * cl.spare + ' for the ' + cl.spare + (cl.spare === 1 ? ' spin' : ' spins') + ' left'] : []).concat((cl.extra || []).map((e) => '$' + e.cash + ' from ' + CFG.posse[e.id].name)); return 'You get $' + cl.pay + (parts.length ? ': $' + CFG.cash.perRound + ' for clearing, plus ' + andJoin(parts) : '') + '.'; },
    // the shop: what came off the boss target this round
    bossOff: (n) => n + ' came off this floor\'s boss target.',
    // the posse
    posseTitle: (R) => 'Your posse · ' + R.posse.length + ' of ' + CFG.posseMax,
    // the start screen when a saved run is waiting
    savedRun: (R) => 'Saved run: ' + CFG.chars[R.char].name + ', round ' + R.round + ' of ' + roundsInRun() + ', with $' + R.cash + '.',
    resumeRun: () => 'Resume run',
    newRun: () => 'New run',
    newRunSure: () => 'Sure? This erases your saved run',
    // playtest only (CFG.playtest): a run copied as text, to paste in a message
    copyRun: () => 'Copy run',
    copyLast: () => 'Copy last run',
    resetAll: () => 'Reset unlocks', // a playtest tool, with the two below
    resetSure: () => 'Sure? This locks everything again',
    copyDone: () => 'Copied',
    copyFail: () => 'Couldn\'t copy',
    posseEmpty: () => 'No Possemen yet. Hire some on the main shelf.',
    posseFull: () => 'Your posse is full. Sell a Posseman to hire another.',
    posseOrder: () => 'Tap a Posseman to see what it does.',
    // the shop's shelves: nothing picked yet, the words on a card's button, and why an offer can't be taken
    shelfEmpty: () => 'Tap anything on a shelf to see what it does.',
    buyWord: () => 'Buy',
    openWord: () => 'Open',
    needCash: (n) => 'You need $' + n + ' more.',
    chamberFull: (room, n) => (room > 0 ? 'You pick ' + n + ' from this bundle, but your chamber only has room for ' + room + ' more.' : 'Every slot in your chamber is full.'),
    // on a Posseman that copies: who it is copying
    copying: (id) => (id ? 'Copying ' + CFG.posse[id].name : 'Nobody to copy'),
    // what a Posseman added to a spin, short, for its card. e: { score, mult, times, after, cash }
    gave: (e) => [e.score ? '+' + e.score + ' Score' : '', e.mult ? '+' + e.mult + ' Mult' : '', e.times && e.times !== 1 ? 'x' + fix(e.times) + ' Mult' : '', e.after ? '+' + e.after + ' after Mult' : '', e.cash ? '+$' + e.cash : ''].filter(Boolean).join(' · '),
    // the shop: removing a chip
    cutRule: (R) => (cutCost(R) ? 'Removing a chip costs $' + cutCost(R) + '.' : 'Removing a chip is free.') + ' Your pouch can\'t go below ' + CFG.shop.minPouch + ' chips.',
    moveRule: () => 'Tap a modifier, then a slot with room, to move it for $' + CFG.shop.move + '.',
    // a boss's label; the final boss's round, on the rule's label: which spin this is; the tap that lists every rule of the final boss's round
    bossName: (b) => (BOSSES[b] && BOSSES[b].final ? 'Final boss' : 'Boss'),
    ruleAll: (n) => 'all ' + n,
    onLevel: (c) => ' on ' + CFG.challenges[c].name + (c < CFG.challenges.length - 1 ? ' or higher' : ''), // the end of a goal that counts only harder runs
    betLast: () => 'bet last spin', // on a spot, under the boss rule that halves a spot bet twice running
    finalTurn: (t) => 'Final boss · spin ' + t.n + ' of ' + t.of,
    floorTitle: (f) => 'Floor ' + f + ' of ' + CFG.house.floors,
    // what an unlock opens and how: { name, what, how }
    unlock: (u) => {
      const U = CFG.unlocks[u];
      const name = U.kind === 'type' ? CFG.types[U.id].name + ' chip' : U.kind === 'mod' ? CFG.mods[U.id].name + ' modifier' : U.kind === 'ability' ? CFG.abilities[U.id].name + ' chip ability' : U.kind === 'posse' ? CFG.posse[U.id].name : U.kind === 'char' ? CFG.chars[U.id].name : CFG.challenges[U.id].name + ' challenge';
      const what = U.kind === 'type' ? say.typeLine(U.id) : U.kind === 'mod' ? modText(U.id) : U.kind === 'ability' ? abilityText(U.id) : U.kind === 'posse' ? posseText(U.id) : U.kind === 'char' ? charText(U.id) : 'Every target is ' + CFG.challenges[U.id].targets + ' times as high.';
      return { name, what, how: CFG.stats[U.stat](U.at) + (U.on ? say.onLevel(U.on) : '') };
    },
  };
  /* ---------- the tutorial ---------- */
  /* Three parts, and none of it is in the rules above:
     - moments(R): the named moments the game is in right now. The game only names them; it holds no tutorial text.
     - LESSONS: one list. A lesson is its id, the moment that shows it, Silas's line (SILAS) and the plain line under it, built from CFG and the text functions.
     - WALK: the scripted walkthrough, a list of beats. It plays a real run through the same actions a tap uses, with set landings, a set hand and a set shelf.
     Silas's lines are text on the screen, never sound. */
  /* The moments the game is in, as names: the phase ('floor', 'place', 'result', 'shop', 'over'), then what is on the screen or in the run.
     'hired:<Posseman>' he is in your posse. 'see:<kind>' and 'see:<kind>:<id>': something of that kind can be seen (an offer on a shelf, an item of an open bundle,
     a chip in your hand, a modifier in your chamber). 'see:rarer': an offer above the lowest rarity. 'place:down': chips are down. 'combo:<id>': your hand can make it.
     'act:<pick>': the character's action can be used. 'hand:extra': you drew more than the usual hand. 'boss:<id>': a boss round with that rule.
     'landed:zero', 'result:mixed' (a ball with a hit and a miss). 'shop:posse', 'shop:mods', 'bundle:open'. 'over:won', 'over:lost' */
  const SEE_NOT = ['cat', 'shelf', 'tier', 'of'];
  function moments(R) {
    const m = [], add = (x) => { if (!m.includes(x)) m.push(x); };
    if (!R) return m;
    add(R.phase);
    for (const me of R.posse) add('hired:' + me.id);
    const see = (o) => { add('see:' + o.cat); if (rank(o.tier) > 0) add('see:rarer'); for (const k in o) if (typeof o[k] === 'string' && !SEE_NOT.includes(k)) { add('see:' + k); add('see:' + k + ':' + o[k]); } };
    if (R.phase === 'place' || R.phase === 'shop') R.chamber.forEach((s) => s.mods.forEach((mo) => { add('see:mod'); add('see:mod:' + mo.id); }));
    if (R.phase === 'place') {
      for (const c of R.hand) { add('see:type:' + c.type); if (c.ability) { add('see:ability'); add('see:ability:' + c.ability); } }
      if (R.placed.length || R.held.some((h) => !h.locked)) add('place:down');
      if (isBossRound(R.round)) add('boss:' + bossOf(R, floorOf(R.round)));
      if (canAct(R)) add('act:' + canAct(R));
      if (handSize(R) > CFG.hand) add('hand:extra');
      const wild = R.hand.filter(isWild).length;
      for (const id in CFG.combos) {
        const K = comboDef(R, id);
        if (K.same ? R.hand.some((c) => R.hand.filter((x) => x.type === c.type).length >= K.same) : K.needs.filter((t) => !R.hand.some((c) => c.type === t)).length <= wild) add('combo:' + id);
      }
    } else if (R.phase === 'result' && R.last) {
      if (R.last.balls.some((b) => isZero(b.pocket.num))) add('landed:zero');
      if (R.last.balls.some((b) => b.hits.length && b.misses.length)) add('result:mixed');
      add(R.last.balls.some((b) => b.hits.length) ? 'result:hit' : 'result:nohit');
      if (R.last.balls.some((b) => b.combos.length)) add('result:combo');
      if (R.last.balls.some((b) => b.posseBy.some((e) => e.score || e.mult || e.after || (e.times && e.times !== 1)))) add('result:posse');
    } else if (R.phase === 'shop') {
      if (R.posse.length) add('shop:posse');
      if (R.chamber.some((s) => s.mods.length)) add('shop:mods');
      for (const o of R.offers || []) {
        if (o.sold) continue;
        if (!OFFERS[o.cat].opens) see(o);
        else if (o.open) { add('bundle:open'); o.items.forEach((it, k) => { if (!o.taken.includes(k)) see(it); }); }
        else add('see:' + o.cat);
      }
    } else if (R.phase === 'over') add('over:' + R.over);
    return m;
  }

  /* Silas's lines, all of them, by lesson id. TEMPORARY: every one of these is Triston's to rewrite.
     Text only. A line never carries a rule; the plain line under it does. w1 to w9 are the walkthrough's steps */
  const SILAS = {
    w1: 'Evenin\', stranger. Sit. I\'ll show you how this table works.',
    w2: 'Chips are your bets. Pick one. Tell me where it goes.',
    w3: 'Ten in the bar. That\'s what you\'re here for.',
    w4: 'Wheel don\'t owe you nothin\'.',
    w5: 'Two at once. Now you\'re thinkin\' like a cheat.',
    w6: 'Spins to spare. The House pays for those. Don\'t get used to it.',
    w7: 'That cash ain\'t for the table. It\'s for help. Go on, hire some.',
    w8: 'See him light up? Help ain\'t free, but it works.',
    // the same lessons as hints, for a save that skipped the walkthrough (only where the step's own line wouldn't fit)
    w3h: 'In the bar. That\'s what you\'re here for.',
    w5h: 'A combo. Now you\'re thinkin\' like a cheat.',
    w6h: 'The House pays for clearin\'. Don\'t get used to it.',
    w9: 'That\'s the table. The rest I\'ll tell you when it matters. I\'m always watchin\'.',
    // hints in a normal run
    hand: 'Not every chip makes the table.',
    char: 'Everybody\'s got one trick. That\'s yours.',
    boss: 'Every floor\'s got a boss. He don\'t play fair.',
    chamber: 'Every chamber gets its turn, stranger.',
    box: 'The table don\'t hide much. Read it.',
    stack: 'Three alike in your hand. I\'d notice that.',
    sharpshooter: 'Pick your shot, stranger.',
    quickhand: 'Quick hands. I\'m watchin\' \'em.',
    zero: 'Green. The House keeps those.',
    cancel: 'One chip gives. Another takes.',
    modshelf: 'Parts for the chamber. Choose where they sit.',
    cut: 'Travel light, stranger. If you like.',
    card: 'Want to know a man? Ask him.',
    movemod: 'Don\'t like where it sits? Move it.',
    bundle: 'You paid to look. Now you choose.',
    pocket: 'A new number for your wheel. An old one goes.',
    abilitychip: 'That chip ain\'t like the others.',
    wild: 'A wild one. Fits wherever it\'s needed.',
    rarity: 'Some help\'s harder to find. It don\'t come cheap.',
    bounce: 'A miss ain\'t always a miss.',
    magnet: 'Somethin\'s pullin\' on that ball.',
    copycat: 'That one\'s got no ideas of his own.',
    twinguns: 'Two balls now. I\'m watchin\' both.',
    stranger: 'He knows where it\'s headed. Don\'t ask how.',
    squatter: 'That one don\'t leave when he\'s told.',
    lost: 'Out of spins. The wheel didn\'t care.',
    unlocks: 'Come back, stranger. There\'s more to see.',
    challenge: 'Lucky. This time. Next time it\'s steeper.',
    // one per bet type you don't start with ('type' is used for a type with no line of its own)
    type: 'A new kind of chip. Mind what it covers.',
    'type-column': 'Columns. The long way down the table.',
    'type-line': 'Gettin\' braver, stranger.',
    'type-quad': 'Tighter bet. Bigger nerve.',
    'type-street': 'Narrow bet. Hope you picked right.',
    'type-duo': 'Thin odds. Your funeral.',
    'type-straight': 'One number. All or nothin\'.',
    // one per boss rule ('bossRound' is used for a boss with no line of its own)
    bossRound: 'Boss round. His table, his rule.',
    'boss-outside': 'Boss don\'t care for the easy bets.',
    'boss-dozens': 'Boss has a grudge against the dozens.',
    'boss-hungry': 'Long shots cost you extra at this table.',
    'boss-crowd': 'Boss don\'t like a crowded table.',
    'boss-flat': 'Your chamber\'s gone quiet. Boss\'s doin\'.',
    'boss-lock': 'Mind the green, stranger. It holds on.',
    'boss-repeat': 'Boss remembers where you sat. Move around.',
    'boss-final': 'Last table. Every rule you beat comes back around.',
  };
  /* The words of the tutorial's own buttons and its offer screen */
  const teach = {
    offer: () => 'New here? Play a short first round to see how the game works.',
    offerNote: () => 'You can find it later under How to play on the start screen.',
    learn: () => 'Learn to play (about 2 minutes)',
    skip: () => 'Skip',
    how: () => 'How to play',
    gotIt: () => 'Got it',
    walkNext: () => 'Next',
    real: () => 'Play for real',
    leave: () => 'Skip the rest',
    stepOf: (n, of) => 'Step ' + n + ' of ' + of,
  };
  const firstSentence = (s) => s.split('. ')[0].replace(/\.?$/, '.');
  const named = (name, text) => name + ': ' + text;
  /* a bet type in a few words: "Street chip: covers 3 numbers, pays 11:1." */
  const chipLine = (t) => { const T = CFG.types[t]; return T.name + ' chip: covers ' + T.covers + (T.covers > 1 ? ' numbers' : ' number') + ', pays ' + say.odds(T.odds) + '.'; };
  /* the combo a bet type is taught with: the smallest one that needs it */
  const comboFor = (t) => Object.keys(CFG.combos).filter((k) => (CFG.combos[k].needs || []).includes(t)).sort((a, b) => CFG.combos[a].mult - CFG.combos[b].mult)[0] || null;
  const posseLesson = (id, more) => ({ id, when: 'hired:' + id, covers: ['posse:' + id], plain: () => named(CFG.posse[id].name, posseText(id)) + (more ? ' ' + more() : '') });
  /* Every lesson, in one list. id; when: the moment that shows it (moments above, or 'walk:<step>' for a step of the walkthrough);
     plain(R): the plain line, from the numbers; covers: the things it teaches, as '<kind>:<id>' (a test checks nothing is left untaught).
     When several are due at once the first in the list shows first. A new system adds its lesson here and its line to SILAS */
  const LESSONS = [
    // the walkthrough
    { id: 'w1', when: 'walk:1', also: 'place', plain: (R) => 'Your target this round is ' + target(R) + ' Score. Fill the bar to ' + target(R) + ' within ' + CFG.spins + ' spins to clear the round.' },
    { id: 'w2', when: 'walk:2', also: 'place', plain: () => 'Each chip bets ' + CFG.bet + ' Score, never cash. A hit wins at the odds on the chip. A miss takes ' + CFG.bet + ' off this spin.' },
    { id: 'w3', when: 'walk:3', also: 'result:hit', plain: () => 'A hit adds its win to this spin\'s Score. Your cash didn\'t change. Cash is only for the shop.' },
    { id: 'w4', when: 'walk:4', also: 'result:nohit', plain: () => 'A miss takes ' + CFG.bet + ' off this spin\'s Score. A spin can add 0 to your bar, but it never takes any away.' },
    { id: 'w5', when: 'walk:5', also: 'result:combo', covers: ['combo:pair'], plain: () => 'Combo! Those chips hit together, so this spin got extra Mult. The spin\'s Score x Mult goes in your bar.' },
    { id: 'w6', when: 'walk:6', also: 'shop', plain: () => 'Cash is what you spend in the shop. Clearing a round pays $' + CFG.cash.perRound + ', plus $' + CFG.cash.perSpare + ' for each spin you have left.' },
    { id: 'w7', when: 'walk:7', also: 'shop', covers: ['offer:posse'], plain: () => 'Possemen are characters you hire from the main shelf. You can have up to ' + CFG.posseMax + ' at once. They stay all run and change how your spins score.' },
    { id: 'w8', when: 'walk:8', also: 'result:posse', plain: () => 'A Posseman just added to this spin. Its card shows how much.' },
    { id: 'w9', when: 'walk:9', plain: () => '' },
    { id: 'hand', when: 'place', plain: () => 'Each spin you draw ' + CFG.hand + ' chips from your pouch and can place up to ' + CFG.place + '.' },
    // the floor menu
    { id: 'char', when: 'floor', covers: () => Object.keys(CHARS).map((c) => 'char:' + c), plain: (R) => (CFG.chars[R.char] ? named(CFG.chars[R.char].name, charText(R.char)) : '') },
    { id: 'boss', when: 'floor', plain: () => 'A floor is ' + CFG.targets[0].length + ' rounds. The last one is a boss round with its own rule, shown here.' },
    // at the table
    { id: 'chamber', when: 'place', plain: () => 'The ' + CFG.chamber.slots + ' circles numbered 1 to ' + CFG.chamber.slots + ' are your chamber\'s slots. Each spin, the slot marked "' + say.slotTag(true) + '" fires and its modifiers apply. Then the chamber turns and the next slot moves to the top.' },
    { id: 'box', when: 'place:down', plain: () => 'This box lists what could happen this spin: each result, its % chance, and the Score and Mult you\'d get.' },
    ...Object.keys(BOSSES).filter((b) => CFG.bosses[b]).map((b) => ({ id: 'boss-' + b, when: 'boss:' + b, line: 'bossRound', covers: ['boss:' + b], plain: () => named(BOSSES[b].final ? say.bossName(b) : 'Boss round', bossText(b)) })),
    { id: 'sharpshooter', when: 'act:slot', covers: ['char:sharpshooter'], plain: () => say.actSlot() },
    { id: 'quickhand', when: 'hand:extra', covers: ['char:quickhand'], plain: (R) => 'You draw ' + handSize(R) + ' chips from your pouch each spin, not ' + CFG.hand + '.' },
    { id: 'stack', when: 'combo:stack', covers: ['combo:stack'], plain: (R) => { const K = comboDef(R, 'stack'); return 'You\'ve got ' + K.same + ' of the same chip. Put all ' + K.same + ' on one spot. If it hits, that\'s a ' + named(CFG.combos.stack.name, '+' + K.mult + ' Mult.'); } },
    // after a spin
    { id: 'zero', when: 'landed:zero', plain: () => say.zeroRule() },
    { id: 'cancel', when: 'result:mixed', plain: () => 'Each miss loses ' + CFG.bet + ', and that comes off what your hits won.' },
    // the shop
    { id: 'modshelf', when: 'shop', covers: ['offer:mod', 'mod:mult', 'mod:chips', 'mod:cash'], plain: () => 'A chamber modifier goes on a slot you pick and works when that slot fires. A slot holds up to ' + CFG.chamber.maxMods + ' modifiers.' },
    { id: 'cut', when: 'shop', plain: (R) => 'To remove a chip' + (cutCost(R) ? ' for $' + cutCost(R) : ' for free') + ', tap Your pouch, then Remove 1. Your pouch can\'t go below ' + CFG.shop.minPouch + ' chips.' },
    { id: 'card', when: 'shop:posse', plain: () => say.posseOrder() + ' In the shop you can sell it for ' + (SHARES[CFG.sell.share] || 'x' + CFG.sell.share) + ' what it cost.' },
    { id: 'movemod', when: 'shop:mods', plain: () => 'You can move a modifier to another slot for $' + CFG.shop.move + '.' },
    { id: 'bundle', when: 'bundle:open', covers: ['offer:bundle', 'offer:chip'], plain: () => 'Once you open a bundle, you have to pick from it. New chips and wheel pockets only come from bundles.' },
    { id: 'pocket', when: 'see:pocket', covers: ['offer:pocket'], plain: () => 'A pocket goes on your wheel in place of a number you pick. It can\'t replace a zero.' },
    { id: 'abilitychip', when: 'see:ability', covers: ['ability:charm', 'ability:golden'], plain: () => 'Picking this adds a new chip with an ability to your pouch. Your other chips stay the same.' },
    { id: 'wild', when: 'see:ability:wild', covers: ['ability:wild'], plain: () => named(CFG.abilities.wild.name, abilityText('wild')) },
    ...Object.keys(CFG.types).filter((t) => !CFG.pouch.includes(t)).map((t) => { const k = comboFor(t); return { id: 'type-' + t, when: 'see:type:' + t, line: 'type', covers: ['type:' + t].concat(k ? ['combo:' + k] : []), plain: (R) => chipLine(t) + (k && CFG.combos[k] ? ' If it hits along with ' + andJoin(comboDef(R, k).needs.filter((x) => x !== t).map((x) => an(CFG.types[x].name) + ' chip')) + ', that\'s a ' + CFG.combos[k].name + ': +' + comboDef(R, k).mult + ' Mult.' : '') }; }),
    { id: 'rarity', when: 'see:rarer', plain: () => 'Rarity goes ' + RARITIES().map((r) => CFG.rarity[r].name).join(', ') + '. Rarer things show up less often, and rarer Possemen cost more.' },
    { id: 'bounce', when: 'see:mod:bounce', covers: ['mod:bounce'], plain: () => CFG.mods.bounce.name + ': When its slot fires and ' + modText('bounce').replace(/^If /, '') },
    { id: 'magnet', when: 'see:mod:magnet', covers: ['mod:magnet'], plain: () => { const k = 1 + CFG.mods.magnet.pull; return CFG.mods.magnet.name + ': When its slot fires, the ball is ' + ({ 2: 'twice', 3: 'three times' }[k] || k + ' times') + ' as likely to land on a number your chips cover. The % on each spot goes up to match.'; } },
    // Possemen that change the screen
    posseLesson('copycat', () => 'Open its card to move it left or right.'),
    posseLesson('twinguns'),
    posseLesson('stranger'),
    posseLesson('squatter'),
    // the end of a run
    { id: 'lost', when: 'over:lost', plain: () => 'You didn\'t reach the round\'s target, so this run is over. Your next run starts over from round 1.' },
    { id: 'unlocks', when: 'over', plain: () => 'What you do in a run counts toward goals. Each goal you reach unlocks something new for later runs.' },
    { id: 'challenge', when: 'over:won', plain: () => 'Win on the hardest challenge you\'ve unlocked to unlock a harder one with higher targets.' },
  ];
  const lessonOf = (id) => LESSONS.find((L) => L.id === id) || null;
  /* a lesson as shown: Silas's line and the plain line under it */
  const lessonText = (id, R, hint) => { const L = lessonOf(id); return { silas: (hint && SILAS[id + 'h']) || SILAS[id] || SILAS[L.line] || '', plain: L.plain(R) }; };
  /* is this lesson's moment now? A walkthrough lesson also shows in a normal run, at its 'also' moment, when the walkthrough never showed it (skipped) */
  const lessonDue = (L, ms) => ms.includes(L.when) || (!!L.also && ms.includes(L.also));
  /* what a lesson teaches, as '<kind>:<id>' */
  const lessonCovers = (L) => (typeof L.covers === 'function' ? L.covers() : L.covers || []);
  /* the hint to show now: the first lesson this profile has not seen whose moment the run is in. null: none */
  function lessonNow(P, R) {
    const ms = moments(R), seen = (P.tut && P.tut.seen) || [];
    return LESSONS.find((L) => lessonDue(L, ms) && !seen.includes(L.id) && L.plain(R)) || null;
  }
  /* a hint was closed, or its moment passed: it never shows again on this profile */
  function lessonSeen(P, id) { if (!P.tut) settle(P); if (!P.tut.seen.includes(id)) P.tut.seen.push(id); }
  /* How to play: every hint shows again */
  function lessonsReset(P) { if (!P.tut) settle(P); P.tut.seen = []; }

  /* The walkthrough: a first round and one shop, scripted. A beat is one thing on the screen with the one thing the player may tap.
     step: its step of the 9 (TUTORIAL.md). lesson: the lesson shown with it. lit: what is lit up besides the target (names the page knows). show: what is left bright, not lit.
     ok: the target is the panel's Next button. next: the result screen's button. round: the shop's Start round button. real: the last button.
     bets: the chips to put down, as [bet type, where] ('any': one chip, anywhere), then Spin. land: where the ball is made to stop: on a number that
     every chip down hits ('hit') or none does ('miss'), the first such number at or after place `from` on the wheel.
     shelf: the Possemen the main shelf holds when this beat's tap opens the shop. hire: the Posseman to hire.
     The run it plays has no character, starts no log entry anywhere but its own, and is never banked. */
  const WALK_HAND = ['evens', 'dozen', 'evens', 'dozen', 'evens']; // every hand of the walkthrough, in this order
  const SEEN = ['wheel', 'result', 'calc']; // a result screen: the wheel and the spin's sum stay bright
  const WALK = [
    { step: 1, lesson: 'w1', lit: ['bar'], ok: true },
    { step: 2, lesson: 'w2', bets: [['evens', 'red']], land: 'hit', from: 0, lit: ['down'] },
    { step: 3, lesson: 'w3', lit: ['bar', 'cash', 'calc'], show: SEEN, next: true },
    { step: 4, bets: 'any', land: 'miss', from: 6, lit: ['down'] },
    { step: 4, lesson: 'w4', lit: ['bar'], show: SEEN, next: true },
    { step: 5, bets: [['evens', 'red'], ['dozen', 1]], land: 'hit', from: 10, lit: ['down'] },
    { step: 5, lesson: 'w5', lit: ['bar', 'calc'], show: SEEN, next: true, shelf: ['redbandana'] },
    { step: 6, lesson: 'w6', lit: ['pay', 'cash'], ok: true },
    { step: 7, lesson: 'w7', lit: ['cash'], hire: 'redbandana' },
    { step: 8, lit: ['posse'], round: true },
    { step: 8, bets: [['evens', 'red']], land: 'hit', from: 20, lit: ['down'] },
    { step: 8, lesson: 'w8', lit: ['posse', 'calc'], show: SEEN, ok: true },
    { step: 9, lesson: 'w9', show: SEEN, real: true },
  ];
  /* make the next hand these bet types, in order, from every chip not on the table. Uses no randomness */
  function stackHand(R, types) {
    const pool = R.hand.concat(R.draw, R.discard), top = [];
    for (const t of types.slice(0, handSize(R))) { const k = pool.findIndex((c) => c.type === t); if (k >= 0) top.push(pool.splice(k, 1)[0]); }
    R.hand = []; R.back = []; R.discard = []; R.draw = pool.concat(top.reverse());
    deal(R);
  }
  const walk = {
    /* a walkthrough: { R (its run), at (the beat), sel (the chip picked up), card (the offer whose card is open), done } */
    start() { const R = newRun({ char: null }); enter(R); stackHand(R, WALK_HAND); return { R, at: 0, sel: null, card: null, done: false }; },
    /* the bets of this beat still to put down */
    needs(W) { const B = WALK[W.at], bets = table(W.R); return B.bets === 'any' ? (bets.length ? [] : null) : (B.bets || []).filter(([t, w]) => !bets.some((b) => b.chip.type === t && b.where === w)); },
    /* may this tap happen now? tap: { a, id, w, i } as the page's buttons carry them (a: 'ok', 'chip', 'spot', 'spin', 'next', 'offer', 'buy', 'round', 'real') */
    can(W, tap) {
      const B = WALK[W.at], R = W.R;
      if (W.done || !B || !tap) return false;
      if (B.ok) return tap.a === 'ok';
      if (B.real) return tap.a === 'real';
      if (B.next) return tap.a === 'next';
      if (B.round) return tap.a === 'round';
      if (B.hire) { const o = R.offers[tap.i], him = !!o && o.posse === B.hire && !o.sold; return W.card == null ? tap.a === 'offer' && him : tap.a === 'buy' && him && tap.i === W.card; } // his place on the shelf opens his card, then the card's button hires him
      const need = walk.needs(W), down = need !== null && !need.length;
      if (down) return tap.a === 'spin';
      if (tap.a === 'chip') { const c = R.hand.find((x) => x.id === tap.id); return !!c && W.sel == null && !R.placed.some((p) => p.id === c.id) && (need === null || need.some(([t]) => t === c.type)); }
      if (tap.a === 'spot') { const c = R.hand.find((x) => x.id === W.sel), w = c && spots(c.type).find((x) => String(x) === String(tap.w)); return w != null && (need === null || need.some(([t, x]) => t === c.type && x === w)); }
      return false;
    },
    /* where this beat's ball stops (a place on the wheel) */
    land(W) {
      const B = WALK[W.at], R = W.R, bets = table(R), n = R.wheel.length;
      for (let k = 0; k < n; k++) { const i = (B.from + k) % n, p = R.wheel[i], c = bets.filter((b) => covers(b.chip.type, b.where, p.num)).length; if (!isZero(p.num) && (B.land === 'hit' ? c === bets.length : c === 0)) return i; }
      return 0;
    },
    /* do a tap, through the same actions a normal tap uses. Returns false when it is not this beat's tap; a spin returns its result */
    tap(W, tap) {
      if (!walk.can(W, tap)) return false;
      const B = WALK[W.at], R = W.R;
      let out = true;
      if (tap.a === 'chip') { W.sel = tap.id; return true; }
      if (tap.a === 'spot') { const c = R.hand.find((x) => x.id === W.sel); place(R, c.id, spots(c.type).find((x) => String(x) === String(tap.w))); W.sel = null; return true; }
      if (tap.a === 'offer') { W.card = tap.i; return true; }
      if (tap.a === 'spin') out = spin(R, walk.land(W));
      else if (tap.a === 'next') {
        next(R);
        if (R.phase === 'place') stackHand(R, WALK_HAND);
        if (R.phase === 'shop' && B.shelf) {
          const shelf = Object.keys(CFG.offers.posse.on)[0];
          R.offers = B.shelf.map((id) => ({ cat: 'posse', shelf, tier: CFG.posse[id].rarity, sold: false, posse: id, cost: Math.min(CFG.rarity[CFG.posse[id].rarity].cost, R.cash) })).concat(R.offers.filter((o) => o.shelf !== shelf));
        }
      } else if (tap.a === 'buy') { buy(R, tap.i); W.card = null; }
      else if (tap.a === 'round') { nextRound(R); stackHand(R, WALK_HAND); }
      else if (tap.a === 'real') W.done = true;
      W.sel = null;
      if (!W.done) W.at++;
      return out;
    },
    /* what the panel shows for this beat: { step, steps, lesson, silas, plain, cue (what to tap, or ''), button (the panel's own button, or ''), lit, show } */
    beat(W) {
      const B = WALK[W.at], R = W.R, T = B.lesson ? lessonText(B.lesson, R) : { silas: '', plain: '' };
      let cue = '';
      if (B.bets) {
        const need = walk.needs(W), c = R.hand.find((x) => x.id === W.sel);
        if (need !== null && !need.length) cue = 'Now tap Spin.';
        else if (need === null) cue = c ? 'Now pick where it goes.' : 'Tap any chip, then pick where it goes.';
        else if (c && need.some(([t]) => t === c.type)) cue = 'Now tap ' + spotName(c.type, need.find(([t]) => t === c.type)[1]) + '.';
        else cue = need.map(([t, w], k) => (k ? 'Then tap ' : 'Tap ') + an(CFG.types[t].name) + ' chip, then ' + spotName(t, w) + '.').join(' ');
      } else if (B.next) cue = R.score >= target(R) ? 'Tap Go to the shop.' : 'Tap Next spin.';
      else if (B.hire) { const o = (R.offers || []).find((x) => x.posse === B.hire); cue = W.card == null || !o ? 'Tap ' + CFG.posse[B.hire].name + ' on the main shelf.' : 'Now tap ' + buyLine(R, o).word + '.'; }
      else if (B.round) cue = 'Tap Start round ' + (R.round + 1) + '.';
      return { step: B.step, steps: WALK[WALK.length - 1].step, lesson: B.lesson || null, silas: T.silas, plain: T.plain, cue, button: B.ok ? teach.walkNext() : B.real ? teach.real() : '', lit: (B.lit || []).concat(B.hire && W.card != null ? ['card'] : []), show: B.show || [] };
    },
  };
  return {
    CFG, SAVE_V, PROFILE_V, LESSON_V, ORDER, NUMS, REDS, isZero, setRandom, seeded,
    OFFERS, MODS, ABILITIES, BOSSES, CHARS, POSSE, BY, ON,
    newProfile, fullProfile, canLoadProfile, progress, settle, bank, needsLevel, resetProgress, lockOf, openWith, has,
    newRun, canLoad, target, targetOf, targetFor, floorOf, isBossRound, roundsInRun, floorPlan, bossOf, bossNow, bossTurn, betLast, bossText,
    charText, handSize, canAct, act,
    posseText, posseValue, actors, copyOf, sellPrice, sell, movePosse,
    modText, slotCount, slotMult, slotRoom, slotNow, ballsOf, rollsOf, moveMod,
    abilityText, covers, spots, spotName, betName, covered, odds, bonus, arcOf, weights, chances, foresee,
    room, place, unplace, table, stakes, comboDef, combosOf, combosAt, combosCan, combosOwned, comboGain, comboHints, scoreAt, outcomes, expect, bestCombo,
    spin, next, nextRound, enter,
    open, opened, buy, asks, usable, buyLine, offerText, reroll, cutCost, canCut, cut,
    kindSay, kindLine, say, andJoin,
    moments, LESSONS, SILAS, WALK, teach, lessonOf, lessonText, lessonCovers, lessonDue, lessonNow, lessonSeen, lessonsReset, walk,
  };
})();
if (typeof module !== 'undefined') module.exports = RB;
