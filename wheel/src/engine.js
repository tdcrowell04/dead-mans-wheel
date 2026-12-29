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
    targets: [
      [60, 90, 150],
      [200, 260, 360],
      [420, 500, 650],
      [720, 820, 1000],
      [1080, 1200, 1450],
      [1600, 1800, 2200],
      [2300, 2500, 2900],
      [3100, 3450, 5500],
    ],
    targetStep: 5, // targets are rounded to this after a challenge raises them
    // Harder challenges, opened by winning. targets: what every target is multiplied by.
    challenges: [
      { name: 'Normal', targets: 1 },
      { name: 'Hard', targets: 1.5 },
      { name: 'Harder', targets: 2.25 },
    ], // three levels (Triston, 2026-12-24: "I also only want normal hard and harder")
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
    pouch: [
      'evens',
      'evens',
      'evens',
      'evens',
      'evens',
      'evens',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
      'dozen',
    ], // what you start with
    posseMax: 5, // most Possemen you can have
    sell: { share: 0.5 }, // a Posseman sells for this share of what it cost, rounded down
    // The shop has shelves. Each visit fills each shelf with random offers of the types that belong to it. New offers refreshes the main shelf only.
    shelves: { main: 3, chamber: 2, bundles: 2 },
    /* how long the show takes; no rule reads these. spin: seconds until the first ball settles, how many times it goes round the wheel first, and how many times the wheel itself turns.
       tally: milliseconds a scoring step is held (never under min, never over max), set so a long tally lasts about `whole` */
    playtest: true, // playtest tools on the page (the Copy run buttons). Set to false for a public release: they are gone, and nothing else changes
    pace: {
      spin: { settle: 3.6, ballTurns: 3.2, wheelTurns: 2 },
      tally: { min: 200, max: 560, whole: 6500 },
      beat: 400,
    }, // beat: ms a tutorial panel's own button waits after the panel appears, so a double tap cannot pass a beat unread
    shop: { reroll: 1, minPouch: 5, move: 2, cut: 1 }, // move: what moving a modifier to another slot costs. cut: what removing a chip from your pouch costs
    // Numbers for each shop offer. What each offer does lives in OFFERS below.
    // on: the shelves it shows on, with its weight there (the main shelf is Possemen, with a 1 in 6 chance of a bundle). odds: its row in CFG.odds.
    // bundle: what this kind is called on a bundle. A kind with no `on` comes only from bundles.
    offers: {
      posse: { on: { main: 5 }, odds: 'posse' },
      mod: { on: { chamber: 1 }, odds: 'item', bundle: ['chamber modifier', 'chamber modifiers'] }, // costs the modifier's cost
      chip: { bundle: ['chip', 'chips'] },
      pocket: { bonus: { common: 0, uncommon: 1, rare: 2 }, bundle: ['pocket', 'pockets'] }, // bonus: how many times a pocket kind's bonus a pocket of that rarity carries (0: a plain number)
      bundle: {
        on: { main: 1, bundles: 1 },
        rareChance: 0.2,
        common: { cost: 4, choices: 3, pick: 1, odds: 'item' },
        rare: { cost: 8, choices: 5, pick: 2, odds: 'rareItem' },
      },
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
      bullseye: {
        name: 'Bullseye',
        mult: 6,
        needs: ['straight', 'street', 'line'],
        color: '#9fb4ff',
      },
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
      mult: {
        name: 'Mult',
        color: '#9be15d',
        add: 2,
        say: (amount) => '+' + amount + ' Mult',
        when: 'when the ball lands there',
      },
      chips: {
        name: 'Score',
        color: '#6fb7e9',
        add: 30,
        say: (amount) => '+' + amount + ' Score',
        when: 'when the ball lands there, if any of your chips hit',
      },
      cash: {
        name: 'Cash',
        color: '#e6b450',
        add: 2,
        say: (amount) => '$' + amount,
        when: 'when the ball lands there, if any of your chips hit',
      },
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
      gunsmith: {
        name: 'Gunsmith',
        rarity: 'uncommon',
        types: ['straight', 'duo', 'street', 'quad'],
        times: 2,
      },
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
      runs: (count) => (count === 1 ? 'Play a run' : 'Play ' + count + ' runs'),
      wins: (count) => (count === 1 ? 'Win a run' : 'Win ' + count + ' runs'),
      spinsWon: (count) => 'Hit on ' + count + ' different spins',
      roundsCleared: (count) => 'Clear ' + count + ' rounds in total',
      bossesBeaten: (count) => (count === 1 ? 'Beat a boss' : 'Beat ' + count + ' bosses in total'),
      combos: (count) => (count === 1 ? 'Make a combo' : 'Make ' + count + ' combos in total'),
      bestSpin: (score) => 'Score ' + score.toLocaleString('en-US') + ' or more in one spin',
      bestWin: (level) =>
        level === 1 ? 'Win a run' : 'Win a run on ' + CFG.challenges[level - 1].name, // any win is a win on the first level or higher, so it reads like the `wins` goal and shares its line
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
  const ORDER = [
    '0',
    28,
    9,
    26,
    30,
    11,
    7,
    20,
    32,
    17,
    5,
    22,
    34,
    15,
    3,
    24,
    36,
    13,
    1,
    '00',
    27,
    10,
    25,
    29,
    12,
    8,
    19,
    31,
    18,
    6,
    21,
    33,
    16,
    4,
    23,
    35,
    14,
    2,
  ];
  const ZEROS = ['0', '00'];
  /* is this one of the house's pockets? Zeros are named by text ('0', '00'); every other pocket by its number */
  const isZero = (num) => ZEROS.includes(num);
  const NUMS = ORDER.filter((num) => !isZero(num)).sort((a, b) => a - b); // the numbers, 1 to 36: what bets are laid out on
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const SAVE_V = 11; // bump when the run's shape changes, and add saves/v<N>.json (test.js says how)
  const PROFILE_V = 1; // the progress kept between runs
  let random = Math.random;
  const setRandom = (randomFn) => (random = randomFn);
  /* a seeded random stream (mulberry32): same seed, same numbers. The bots and the golden run use it; play uses Math.random */
  const seeded = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const pick = (list) => list[Math.floor(random() * list.length)];
  const sum = (list, valueOf) => list.reduce((total, item) => total + valueOf(item), 0);
  const fix = (value) => Math.round(value * 100) / 100; // a Mult that was multiplied by x1.5 or x1.2 stays a clean number
  /* one index picked by weight: weightList[i] is how much pocket i counts. With equal weights every index is as likely as any other */
  const pickBy = (weightList) => {
    let point = random() * sum(weightList, (weight) => weight);
    for (let i = 0; i < weightList.length; i++) if ((point -= weightList[i]) < 0) return i;
    return weightList.length - 1;
  };
  /* a chip: its bet type and the one ability it carries (or none) */
  const chip = (type, id, ability = null) => ({ id, type, ability });
  /* a pocket: its number, color, and the bonuses it carries (Mult, Score, cash), all of which add up */
  const pocket = (num) => ({ num, red: REDS.has(num), mult: 0, chips: 0, cash: 0 });
  const KINDS = () => Object.keys(CFG.kinds);
  const RARITIES = () => Object.keys(CFG.rarity);
  const rank = (rarity) => RARITIES().indexOf(rarity);

  /* ---------- progress between runs ---------- */
  /* which unlock (if any) an item sits behind. kind: 'type', 'mod', 'ability', 'posse', 'char' or 'challenge' */
  const lockOf = (kind, id) =>
    Object.keys(CFG.unlocks).find(
      (unlock) => CFG.unlocks[unlock].kind === kind && CFG.unlocks[unlock].id === id,
    ) || null;
  /* does this list of unlocks open the item? Anything with no unlock entry is always open */
  const openWith = (unlocked, kind, id) => {
    const unlock = lockOf(kind, id);
    return !unlock || unlocked.includes(unlock);
  };
  /* is the item in this run's pool? */
  const has = (run, kind, id) => openWith(run.unlocked, kind, id);
  /* what a profile knows of the tutorial: whether it has been offered */
  const newTut = () => ({ offered: false });
  const newProfile = () => ({
    v: PROFILE_V,
    sum: {},
    max: {},
    unlocked: [],
    banked: null,
    tut: newTut(),
  });
  /* a profile with everything open: the bots and the tests use it for "after many runs" */
  const fullProfile = () => ({ ...newProfile(), unlocked: Object.keys(CFG.unlocks) });
  const canLoadProfile = (profile) =>
    !!profile &&
    typeof profile === 'object' &&
    profile.v === PROFILE_V &&
    Array.isArray(profile.unlocked);
  /* how far a profile is toward an unlock: { have, need } */
  function progress(profile, unlock) {
    const unlockEntry = CFG.unlocks[unlock];
    const key = unlockEntry.on ? unlockEntry.stat + '@' + unlockEntry.on : unlockEntry.stat; // a goal with `on` counts only runs on that challenge level or a higher one
    return {
      have: Math.min(
        unlockEntry.at,
        (unlockEntry.acute ? profile.max[key] : profile.sum[key]) || 0,
      ),
      need: unlockEntry.at,
    };
  }
  /* bring a profile in line with the unlock list as it is now: unlocks that no longer exist are dropped, and every goal already met is opened.
     Returns what it opened, in table order. Run after a finished run is banked, and when a profile from an older build is loaded */
  function settle(profile) {
    // a profile from before the tutorial has not been offered it; one from when the game had hints carried a list of the hints seen, which is dropped
    profile.tut = { ...newTut(), offered: !!(profile.tut && profile.tut.offered) };
    profile.unlocked = profile.unlocked.filter((unlock) => CFG.unlocks[unlock]);
    const fresh = Object.keys(CFG.unlocks).filter(
      (unlock) =>
        !profile.unlocked.includes(unlock) &&
        progress(profile, unlock).have >= CFG.unlocks[unlock].at,
    );
    profile.unlocked.push(...fresh);
    return fresh;
  }
  /* the challenge level a goal can only be worked on at: its `on`, or for "win a run on X" the level X itself. 0 is the first level, open from the start */
  const needsLevel = (unlock) => {
    const unlockEntry = CFG.unlocks[unlock];
    return unlockEntry.on || (unlockEntry.stat === 'bestWin' ? unlockEntry.at - 1 : 0);
  };
  /* lock everything again and forget every count (a playtest tool). Whether the tutorial was offered is kept */
  function resetProgress(profile) {
    profile.sum = {};
    profile.max = {};
    profile.unlocked = [];
    profile.banked = null;
    return profile;
  }
  /* a finished run's counts go into the profile, once per run id. Returns the unlocks it opened, in table order */
  function bank(profile, run, runId) {
    if (!run.over || profile.banked === runId) return [];
    profile.banked = runId;
    const add = { ...run.stats.sum, runs: 1, wins: run.over === 'won' ? 1 : 0 };
    const top = { ...run.stats.max, bestWin: run.over === 'won' ? run.challenge + 1 : 0 };
    // every count is kept twice over: for all runs, and once for each harder challenge level this run was on or above ("roundsCleared@1" is rounds cleared on Hard or higher)
    for (let level = 0; level <= run.challenge; level++) {
      const at = level ? '@' + level : '';
      for (const stat in add) profile.sum[stat + at] = (profile.sum[stat + at] || 0) + add[stat];
      for (const stat in top)
        profile.max[stat + at] = Math.max(profile.max[stat + at] || 0, top[stat]);
    }
    return settle(profile);
  }

  /* ---------- the run ---------- */
  const perFloor = () => CFG.house.rounds + 1;
  const roundsInRun = () => CFG.house.floors * perFloor();
  const floorOf = (round) => Math.ceil(round / perFloor());
  const isBossRound = (round) => round % perFloor() === 0;
  /* the target of a round on a challenge level, before anything a run takes off it */
  function targetOf(round, challenge = 0) {
    const base = CFG.targets[floorOf(round) - 1][(round - 1) % perFloor()],
      factor = CFG.challenges[challenge].targets;
    return factor === 1 ? base : Math.round((base * factor) / CFG.targetStep) * CFG.targetStep;
  }
  /* the target of a round in this run: the boss of the floor being played comes down by what the run has taken off it (run.off) */
  const targetFor = (run, round) =>
    Math.max(
      0,
      targetOf(round, run.challenge) -
        (isBossRound(round) && floorOf(round) === floorOf(run.round) ? run.off : 0),
    );
  const target = (run) => targetFor(run, run.round);
  /* a Posseman in a run: which one, the number it has saved up (v), and what was paid for it */
  const hired = (id, cost = CFG.rarity[CFG.posse[id].rarity].cost) => ({
    id,
    v: POSSE[id].start ? POSSE[id].start() : 0,
    cost,
  });
  /* a new run. options: { char, challenge, profile, posse }. A locked character or challenge falls back to the first open one.
     char: null is a run with no character and so no ability.
     posse: Possemen to start with (for tests and the probe; a normal run starts with none) */
  /* a run's bosses, floor by floor: every boss rule but the final one, shuffled, then the final boss on the last floor */
  function bossOrder() {
    const all = Object.keys(BOSSES).filter((boss) => CFG.bosses[boss]),
      finals = all.filter((boss) => BOSSES[boss].final).slice(0, 1);
    return shuffle(all.filter((boss) => !BOSSES[boss].final))
      .slice(0, CFG.house.floors - finals.length)
      .concat(finals);
  }
  function newRun(options = {}) {
    const unlocked = ((options.profile && options.profile.unlocked) || []).filter(
      (unlock) => CFG.unlocks[unlock],
    );
    const chars = Object.keys(CHARS).filter((id) => openWith(unlocked, 'char', id));
    const char =
      options.char === null ? null : chars.includes(options.char) ? options.char : chars[0];
    const challenge =
      options.challenge > 0 &&
      CFG.challenges[options.challenge] &&
      openWith(unlocked, 'challenge', options.challenge)
        ? options.challenge
        : 0;
    // every field a run has, declared here. Saves carry the version; the page refuses a save from another version
    const run = {
      v: SAVE_V,
      char,
      challenge,
      unlocked,
      bosses: bossOrder(), // one boss per floor, set now so the floor menu and the shop can show it
      wheel: ORDER.map((num) => pocket(num)),
      chamber: Array.from({ length: CFG.chamber.slots }, () => ({ mods: [] })),
      slot: 0,
      pouch: CFG.pouch.map((type, i) => chip(type, i + 1)),
      nextId: CFG.pouch.length + 1,
      posse: (options.posse || [])
        .filter((id) => POSSE[id] && CFG.posse[id])
        .slice(0, CFG.posseMax)
        .map((id) => hired(id)), // your Possemen, left to right: { id, v, cost }
      fate: [], // the part of the wheel each ball of the next spin will land in, decided before you bet. Empty unless a Posseman reads the wheel
      off: 0, // what has been taken off this floor's boss target
      draw: [],
      discard: [],
      hand: [],
      placed: [],
      prev: [], // the spots that had a chip on them last spin, this round ('type:where'), for a boss rule that reads them
      held: [], // chips kept on the table from the last spin: { chip, where, locked }. Locked ones take a spot and score nothing
      back: [], // chips that come back to your hand next spin
      acted: false, // the character's once-a-round action has been used
      cash: CFG.cash.start,
      round: 1,
      spinsLeft: CFG.spins,
      score: 0,
      phase: 'floor',
      last: null,
      over: null,
      cleared: null,
      offers: null,
      stats: {
        sum: { spinsWon: 0, roundsCleared: 0, bossesBeaten: 0, combos: 0 },
        max: { bestSpin: 0 },
      },
      log: [],
      tutorial: null, // a tutorial run: { at: the beat of the guided first floor it is on, done: the guiding is over, extra: the extra chips still to be removed }. null in any other run. The run log tells the two apart by it
    };
    run.draw = shuffle(run.pouch.slice());
    return run;
  }
  /* can this saved run be continued? Only a run saved with this SAVE_V; older ones are refused, never patched up */
  const canLoad = (run) =>
    !!run && typeof run === 'object' && run.v === SAVE_V && !!CFG.challenges[run.challenge || 0]; // a run on a challenge level that is gone cannot go on
  /* the boss of a floor, and the boss rule in force right now: only in a boss round, and not when the character or a Posseman keeps it off */
  const bossOf = (run, floor) => run.bosses[floor - 1];
  /* in the final boss's round: which of the run's boss rules the coming spin is under. { n: the spin's number, of: spins in a round, id: the rule }. Null in any other round */
  function bossTurn(run) {
    const boss = isBossRound(run.round) ? bossOf(run, floorOf(run.round)) : null;
    if (!boss || !BOSSES[boss].final) return null;
    const pool = run.bosses.filter((id) => !BOSSES[id].final),
      spinsDone = Math.max(0, CFG.spins - run.spinsLeft);
    return pool.length
      ? { n: spinsDone + 1, of: CFG.spins, id: pool[spinsDone % pool.length] }
      : null;
  }
  /* under the boss rule in force, is this a spot that had a chip of this type on it last spin? (the page marks it) */
  const betLast = (run, type, where) => {
    const bossEntry = BOSSES[bossNow(run)];
    return !!(bossEntry && bossEntry.spot && run.prev.includes(type + ':' + where));
  };
  function bossNow(run) {
    if (!isBossRound(run.round)) return null;
    const charEntry = hero(run),
      turn = bossTurn(run);
    return (charEntry.shield && charEntry.shield(run)) ||
      actors(run).some((actor) => actor.P.noBoss)
      ? null
      : turn
        ? turn.id
        : bossOf(run, floorOf(run.round));
  }
  const firstSpin = (run) => run.spinsLeft === CFG.spins;
  const lastSpin = (run) => run.spinsLeft === 1;

  /* ---------- bets ---------- */
  /* Bets that are not a run of numbers. A bet type with by: '<id>' takes its spots, its cover and its names from here.
     named: its spot names already say the bet ("Column 1"), so a list of bet types says the type's name, not each spot */
  const BY = {
    evens: {
      spots: ['red', 'black', 'odd', 'even'],
      names: { red: 'Red', black: 'Black', odd: 'Odd', even: 'Even' },
      covers: (where, num) =>
        where === 'red' || where === 'black'
          ? REDS.has(num) === (where === 'red')
          : (num % 2 === 1) === (where === 'odd'),
    },
    column: {
      named: true,
      spots: [1, 2, 3],
      names: { 1: 'Column 1', 2: 'Column 2', 3: 'Column 3' },
      covers: (where, num) => num % 3 === where % 3,
    },
  };
  const byOf = (type) => BY[CFG.types[type].by];
  /* Where a chip can go, and what it covers, all from CFG.types: a bet type is one entry there.
     where: a spot of its `by` split, else the block's number counted from 1 (Dozen 1..3, Line 1..6, Street 1..12, Straight the number itself) */
  function covers(type, where, num) {
    if (isZero(num) || isZero(where)) return num === where && !!CFG.types[type].zeros; // only a bet that can go on a zero covers one
    if (byOf(type)) return byOf(type).covers(where, num);
    return Math.ceil(num / CFG.types[type].covers) === where;
  }
  const spots = (type) =>
    byOf(type)
      ? byOf(type).spots.slice()
      : Array.from(
          { length: Math.floor(NUMS.length / CFG.types[type].covers) },
          (_, i) => i + 1,
        ).concat(CFG.types[type].zeros ? ZEROS : []);
  function spotName(type, where) {
    if (byOf(type)) return byOf(type).names[where];
    const size = CFG.types[type].covers;
    return size === 1 || isZero(where)
      ? String(where)
      : (where - 1) * size + 1 + (size === 2 ? ' and ' : ' to ') + where * size;
  }
  /* a bet read out: "Red", "Dozen 1 to 12", "Straight 17" */
  const betName = (type, where) =>
    (byOf(type) ? '' : CFG.types[type].name + ' ') + spotName(type, where);
  /* the wheel pockets a bet covers */
  const covered = (run, type, where) =>
    run.wheel.filter((pocket) => covers(type, where, pocket.num));
  const bonus = (pocket, kind) => pocket[kind] || 0;

  /* ---------- where the ball lands ---------- */
  /* which part of the wheel the pocket at `index` is in, when the wheel is split into the parts a wheel-reading Posseman sees (in wheel order, as even as they come) */
  const arcs = () => CFG.posse.stranger.arcs;
  const arcOf = (run, index) =>
    Math.min(arcs() - 1, Math.floor((index * arcs()) / run.wheel.length));
  /* How much each pocket counts when ball number `ball` of the next spin picks where to land. The one place a landing chance comes from:
     the spin rolls on it, and the odds on a spot, the outcome box and the bots' planning all read it.
     Every pocket counts 1. A pocket one of your chips covers counts more for each Magnet on the slot that fires.
     When the part of the wheel was decided before betting (run.fate), pockets outside it count 0, so the ball really lands where it was shown.
     extra: bets to count as if they were down too ({ type, where }) */
  function weights(run, placed = run.placed, ballIndex = 0, extra = []) {
    const pull = slotSum(run, run.slot, 'pull'),
      arc = run.fate[ballIndex];
    const bets = pull
      ? table(run, placed)
          .map((bet) => ({ type: bet.chip.type, where: bet.where }))
          .concat(extra)
      : [];
    return run.wheel.map((pocket, i) =>
      arc != null && arcOf(run, i) !== arc
        ? 0
        : 1 + (bets.some((bet) => covers(bet.type, bet.where, pocket.num)) ? pull : 0),
    );
  }
  /* the chance of each pocket for one ball, from weights: they add up to 1 */
  const chances = (run, placed = run.placed, ballIndex = 0, extra = []) => {
    const weightList = weights(run, placed, ballIndex, extra),
      total = sum(weightList, (weight) => weight);
    return weightList.map((weight) => weight / total);
  };
  /* decide, before the chips go down, which part of the wheel each ball will land in, if a Posseman reads the wheel. A part's chance is its share of the pockets.
     Parts already decided are never rolled again; more are added if the spin has gained a ball */
  function foresee(run) {
    if (!actors(run).some((actor) => actor.P.sees)) {
      run.fate = [];
      return;
    }
    const size = Array.from(
      { length: arcs() },
      (_, index) => run.wheel.filter((pocket, i) => arcOf(run, i) === index).length,
    );
    while (run.fate.length < ballsOf(run, run.slot)) run.fate.push(pickBy(size));
  }
  /* the live odds of a bet on the wheel as it is now: pockets covered, chance in % if a chip went there (through weights), and the best bonus of each kind among them.
     The only place an odds figure is worked out: the page shows it, the bots read it */
  function odds(run, type, where, placed = run.placed, ballIndex = 0) {
    const top = {},
      pocketChances = chances(run, placed, ballIndex, [{ type, where }]);
    let pocketCount = 0,
      chance = 0;
    run.wheel.forEach((pocket, index) => {
      if (!covers(type, where, pocket.num)) return;
      pocketCount++;
      chance += pocketChances[index];
      for (const kind of KINDS())
        if (pocket[kind]) top[kind] = Math.max(top[kind] || 0, pocket[kind]);
    });
    return { n: pocketCount, pct: Math.round(100 * chance), top };
  }

  /* ---------- chip abilities ---------- */
  /* Every chip ability, in one place. Core code never names one.
     bet(): the chip's bet is multiplied by this. hit(): what the chip adds when it hits ({ mult, cash }).
     wild: when it hits, the chip counts as any bet type a combo still needs. */
  const ABILITIES = {
    charm: {
      hit: () => ({ mult: CFG.abilities.charm.mult }),
      text: () => 'When this chip hits, +' + CFG.abilities.charm.mult + ' Mult.',
    },
    golden: {
      hit: () => ({ cash: CFG.abilities.golden.cash }),
      text: () => 'When this chip hits, +$' + CFG.abilities.golden.cash + '.',
    },
    wild: {
      wild: true,
      text: () => 'When this chip hits, it counts as any chip type a combo needs.',
    },
  };
  const abilityOf = (chip) => (chip.ability && ABILITIES[chip.ability]) || null;
  const abilityText = (ability) => ABILITIES[ability].text();

  /* ---------- bosses ---------- */
  /* Every boss rule, in one place. Core code never names one.
     pays(type): a win on this bet type is multiplied by this. loses(type): a miss on it loses this many bets.
     cap(bets): the most Mult the spin can have with chips on this many bets, or null. flat: slots fire at baseMult. lock: a zero nobody bet on locks the table. */
  const typeNames = (types) =>
    types
      .map((type) =>
        byOf(type) && !byOf(type).named
          ? byOf(type).spots.map((where) => byOf(type).names[where])
          : [CFG.types[type].name],
      )
      .flat();
  const SHARES = { 0.5: 'half', 0.25: 'a quarter' };
  const TIMES = { 2: 'double', 3: 'triple' };
  const PARTS = { 2: 'half', 3: 'third', 4: 'quarter' };
  const payShare = (id) => ({
    pays: (type) => (CFG.bosses[id].types.includes(type) ? CFG.bosses[id].pays : 1),
    text: () =>
      andJoin(typeNames(CFG.bosses[id].types)) +
      ' chips win ' +
      (SHARES[CFG.bosses[id].pays] || 'x' + CFG.bosses[id].pays) +
      ' when they hit.',
  });
  const BOSSES = {
    outside: payShare('outside'),
    dozens: payShare('dozens'),
    hungry: {
      loses: (type) => (CFG.bosses.hungry.types.includes(type) ? CFG.bosses.hungry.loses : 1),
      text: () =>
        andJoin(typeNames(CFG.bosses.hungry.types)) +
        ' chips lose ' +
        (TIMES[CFG.bosses.hungry.loses] || CFG.bosses.hungry.loses + ' times their bet') +
        ' when they miss.',
    },
    crowd: {
      cap: (bets) => (bets >= CFG.bosses.crowd.bets ? CFG.bosses.crowd.cap : null),
      text: () =>
        'If your chips are on ' +
        CFG.bosses.crowd.bets +
        " or more different bets, your Mult can't go over " +
        CFG.bosses.crowd.cap +
        '.',
    },
    flat: {
      flat: true,
      text: () =>
        'Chamber ' +
        andJoin(
          Object.keys(MODS)
            .filter((modId) => CFG.mods[modId] && (MODS[modId].mult || MODS[modId].times))
            .map((modId) => CFG.mods[modId].name),
        ) +
        ' modifiers do nothing.',
    },
    repeat: {
      spot: true, // its rule reads the spot a chip is on
      pays: (type, where, run) =>
        where != null && run && run.prev.includes(type + ':' + where) ? CFG.bosses.repeat.pays : 1,
      text: () =>
        'Chips on a spot you bet on last spin win ' +
        (SHARES[CFG.bosses.repeat.pays] || 'x' + CFG.bosses.repeat.pays) +
        ' when they hit.',
    },
    final: {
      final: true,
      text: () => 'Every boss rule from this run comes back, one a spin, in the same order.',
    },
    lock: {
      lock: true,
      text: () =>
        'If the ball lands on a zero you have no chip on, your chips stay locked on the table next spin. Each one counts as 1 of your ' +
        CFG.place +
        ' chips and scores nothing.',
    },
  };
  const bossText = (boss) => BOSSES[boss].text();

  /* ---------- characters ---------- */
  /* Every character, in one place. Core code never names one.
     mult(run): Mult added to the spin. shield(run): the boss rule does not apply to this spin. hand(): extra chips drawn.
     act(run, picks): a once-a-round action, with the pick it asks for in `asks`. */
  const CHARS = {
    sheriff: {
      mult: (run) => (firstSpin(run) ? CFG.chars.sheriff.mult : 0),
      shield: (run) => firstSpin(run),
      brief: () => 'The first spin of every round gets +' + CFG.chars.sheriff.mult + ' Mult', // the scoring half on its own, for where the boss rule is not the point (the tutorial's first round)
      text: () => CHARS.sheriff.brief() + ", and the boss rule doesn't apply to it.",
    },
    desperado: {
      // +Mult for each chip the pouch is under what you start with, and no more once it is at the pouch minimum
      mult: (run) =>
        CFG.chars.desperado.mult *
        Math.max(0, CFG.pouch.length - Math.max(run.pouch.length, CFG.shop.minPouch)),
      text: () =>
        '+' +
        CFG.chars.desperado.mult +
        ' Mult for each chip your pouch is short of ' +
        CFG.pouch.length +
        '. At ' +
        CFG.shop.minPouch +
        " chips, the fewest you can have, that's +" +
        CFG.chars.desperado.mult * (CFG.pouch.length - CFG.shop.minPouch) +
        ' Mult.',
    },
    sharpshooter: {
      asks: 'slot',
      act: (run, picks) => {
        if (!(picks.s >= 0 && picks.s < run.chamber.length) || picks.s === run.slot) return false;
        run.slot = picks.s;
        return true;
      },
      text: () => 'Once a round, pick which slot fires next.',
    },
    quickhand: {
      hand: () => CFG.chars.quickhand.extra,
      text: () =>
        'Draw ' +
        CFG.chars.quickhand.extra +
        ' extra chip' +
        (CFG.chars.quickhand.extra > 1 ? 's' : '') +
        ' each spin.',
    },
  };
  const charText = (char) => CHARS[char].text();
  const NOCHAR = {}; // a run with no character (run.char null): no hooks
  const hero = (run) => CHARS[run.char] || NOCHAR;
  const charMult = (run) => (hero(run).mult ? hero(run).mult(run) : 0);
  const handSize = (run) => CFG.hand + (hero(run).hand ? hero(run).hand(run) : 0);
  /* can the character's action be used now, and what it asks for */
  const canAct = (run) =>
    run.phase === 'place' && !run.acted && hero(run).act ? hero(run).asks : null;
  function act(run, picks) {
    if (!canAct(run) || !hero(run).act(run, picks || {})) return false;
    run.acted = true;
    foresee(run); // the slot changed, and the spin may fire a different number of balls
    return true;
  }

  /* ---------- the posse ---------- */
  /* Kinds of number a Posseman can count hits on. test(pocket): is the pocket one. say: how it reads */
  const ON = {
    red: { test: (pocket) => !isZero(pocket.num) && pocket.red, say: 'a red number' },
    black: { test: (pocket) => !isZero(pocket.num) && !pocket.red, say: 'a black number' },
    odd: { test: (pocket) => !isZero(pocket.num) && pocket.num % 2 === 1, say: 'an odd number' },
    even: { test: (pocket) => !isZero(pocket.num) && pocket.num % 2 === 0, say: 'an even number' },
    low: {
      test: (pocket) => !isZero(pocket.num) && pocket.num <= NUMS.length / 2,
      say: '1 to ' + NUMS.length / 2,
    },
    high: {
      test: (pocket) => !isZero(pocket.num) && pocket.num > NUMS.length / 2,
      say: NUMS.length / 2 + 1 + ' to ' + NUMS.length,
    },
  };
  const sameSpot = (bet, other) => bet.chip.type === other.chip.type && bet.where === other.where;
  const plural = (count, one, many) => count + ' ' + (count === 1 ? one : many || one + 's');
  /* a Posseman that pays for each chip that hits on a kind of number */
  const perHitOn = (id) => ({
    mult: (ball, actor) => (ON[actor.N.on].test(ball.p) ? actor.N.mult * ball.hits.length : 0),
    text: () =>
      '+' +
      CFG.posse[id].mult +
      ' Mult for each chip that hits when the ball lands on ' +
      ON[CFG.posse[id].on].say +
      '.',
  });
  /* a Posseman that pays for each chip of one bet type that hits */
  const perType = (id) => ({
    score: (ball, actor) =>
      (actor.N.score || 0) * ball.hits.filter((hit) => hit.type === actor.N.type).length,
    mult: (ball, actor) =>
      (actor.N.mult || 0) * ball.hits.filter((hit) => hit.type === actor.N.type).length,
    text: () => {
      const numbers = CFG.posse[id];
      return (
        '+' +
        (numbers.score ? numbers.score + ' Score' : numbers.mult + ' Mult') +
        ' for each ' +
        CFG.types[numbers.type].name +
        ' chip that hits.'
      );
    },
  });
  /* a Posseman that gives a combo extra Mult */
  // What a combo is, for the brackets on a Posseman that names one: "a Dozen chip and a Column chip that both hit".
  const comboWhat = (id) => {
    const comboEntry = CFG.combos[id];
    return comboEntry.same
      ? comboEntry.same + ' chips on a bet that hits'
      : andJoin(comboEntry.needs.map((type) => an(CFG.types[type].name) + ' chip')) +
          (comboEntry.needs.length > 2 ? ' that all hit' : ' that both hit');
  };
  const perCombo = (id) => ({
    mult: (ball, actor) =>
      actor.N.mult * ball.combos.filter((combo) => combo.id === actor.N.combo).length,
    text: () =>
      '+' +
      CFG.posse[id].mult +
      ' Mult for each ' +
      CFG.combos[CFG.posse[id].combo].name +
      ' (' +
      comboWhat(CFG.posse[id].combo) +
      ').',
  });
  /* Every Posseman, in one place. Core code, the page and the bots never name one: a new Posseman is one entry here plus its name, rarity and numbers in CFG.posse.
     A hook gets (ball, actor). ball is the ball being scored: { R (the run), p (the pocket), bets, hits, misses, hit, combos }. actor is the Posseman acting: { me (its saved state), N (its CFG numbers) }.
     What it adds to one ball, through scoreAt:
       score: bonus Score, added before Mult. mult: Mult added. times: Mult is multiplied by this (after everything is added). after: added to the ball's score after Mult.
       floor: the least Score the ball can have. kind(kind): a pocket bonus of that kind is multiplied by this.
     What it changes about a chip, through stakes: bet(chip), win(chip), lose(chip): multiply the bet, the win, the loss. odds(type): the odds that bet type pays, or null.
     Rules it bends: allWin(pocket): every chip wins on that pocket. combo(id): changes to a combo's shape. balls(): extra balls each spin. stays(): chips placed that miss and stay down for the next spin.
       returns: chips that hit come back to your hand. noBoss: the boss rule is off. sees: the part of the wheel the ball lands in is decided, and shown, before you bet.
       freeCut: removing a chip costs nothing. copies: it does what the Posseman to its left does.
     When a round is cleared: pay(cleared): cash. spare(): extra cash for each spin left. bossCut(cleared): comes off this floor's boss target. cleared: { R (the run), over (score past the target), spare, boss }.
     What it saves up (state hooks; these run once for the Posseman itself, never for a copy of it):
       start(): the number it starts with. land(posseman, result, run): after each ball, with that ball's result. spun(posseman, run): after each spin. cleared(posseman, run): a round cleared. bought(posseman, run): something was bought.
       posseman.gone = true: it leaves the posse after this spin.
     value(posseman, run): the number it stands at right now, as short words for its card. text(): what it does. */
  const POSSE = {
    undertaker: {
      after: (ball, actor) => actor.N.after * ball.misses.length,
      text: () => '+' + CFG.posse.undertaker.after + ' after Mult for each chip that misses.',
    },
    barkeep: {
      mult: (ball, actor) => (actor.me.v ? actor.N.mult : 0),
      land: (posseman, result) => {
        posseman.v = result.hits.length ? 0 : 1;
      },
      value: (posseman) => (posseman.v ? '+' + CFG.posse.barkeep.mult + ' Mult this spin' : ''),
      text: () =>
        'If none of your chips hit, your next spin gets +' + CFG.posse.barkeep.mult + ' Mult.',
    },
    gravedigger: {
      score: (ball, actor) => (isZero(ball.p.num) ? actor.N.score : 0),
      text: () =>
        '+' +
        CFG.posse.gravedigger.score +
        ' Score if the ball lands on ' +
        ZEROS.join(' or ') +
        '.',
    },
    deputy: {
      mult: (ball, actor) => (firstSpin(ball.R) ? actor.N.mult : 0),
      text: () => '+' + CFG.posse.deputy.mult + ' Mult on the first spin of each round.',
    },
    nightwatch: {
      mult: (ball, actor) => (lastSpin(ball.R) ? actor.N.mult : 0),
      text: () => '+' + CFG.posse.nightwatch.mult + ' Mult on the last spin of each round.',
    },
    hermit: {
      mult: (ball, actor) => (ball.bets.length === actor.N.chips ? actor.N.mult : 0),
      text: () =>
        '+' +
        CFG.posse.hermit.mult +
        ' Mult on a spin with only ' +
        plural(CFG.posse.hermit.chips, 'chip') +
        ' down.',
    },
    rustler: {
      score: (ball, actor) =>
        actor.N.score *
        ball.bets.filter((bet) => ball.bets.some((other) => other !== bet && sameSpot(other, bet)))
          .length,
      text: () =>
        '+' +
        CFG.posse.rustler.score +
        ' Score for each chip that shares a spot with another chip.',
    },
    surveyor: {
      score: (ball, actor) =>
        actor.N.score * new Set(ball.bets.map((bet) => bet.chip.type + ':' + bet.where)).size,
      text: () =>
        '+' + CFG.posse.surveyor.score + ' Score for each different spot you have a chip on.',
    },
    blacksmith: {
      mult: (ball, actor) => actor.N.mult * ball.R.chamber[ball.R.slot].mods.length,
      text: () =>
        '+' + CFG.posse.blacksmith.mult + ' Mult for each modifier on the slot that fires.',
    },
    mapmaker: {
      score: (ball, actor) =>
        actor.N.score *
        ball.R.wheel.filter((pocket) => KINDS().some((kind) => pocket[kind])).length,
      value: (posseman, run) =>
        '+' +
        CFG.posse.mapmaker.score *
          run.wheel.filter((pocket) => KINDS().some((kind) => pocket[kind])).length +
        ' Score',
      text: () => '+' + CFG.posse.mapmaker.score + ' Score for each bonus pocket on your wheel.',
    },
    mule: {
      mult: (ball, actor) => actor.N.mult * Math.floor(ball.R.pouch.length / actor.N.per),
      value: (posseman, run) =>
        '+' + CFG.posse.mule.mult * Math.floor(run.pouch.length / CFG.posse.mule.per) + ' Mult',
      text: () =>
        '+' +
        CFG.posse.mule.mult +
        ' Mult for every ' +
        CFG.posse.mule.per +
        ' chips in your pouch.',
    },
    trader: { freeCut: true, text: () => 'Removing a chip from your pouch is free.' },
    cook: {
      pay: (cleared, actor) => actor.N.cash,
      text: () => '+$' + CFG.posse.cook.cash + ' when you clear a round.',
    },
    prospector: {
      spare: (actor) => actor.N.spare,
      text: () =>
        'When you clear a round, each spin left pays $' +
        (CFG.cash.perSpare + CFG.posse.prospector.spare) +
        ', not $' +
        CFG.cash.perSpare +
        '.',
    },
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
    gambler: {
      lose: (chip, actor) => actor.N.lose,
      text: () =>
        'A chip that misses only loses ' +
        (SHARES[CFG.posse.gambler.lose] || 'x' + CFG.posse.gambler.lose) +
        ' its bet.',
    },
    drifter: {
      mult: (ball, actor) => (ball.hit ? actor.me.v * actor.N.mult : 0),
      land: (posseman, result) => {
        posseman.v = result.hits.length ? 0 : posseman.v + 1;
      },
      value: (posseman) => '+' + posseman.v * CFG.posse.drifter.mult + ' Mult saved',
      text: () =>
        'Saves +' +
        CFG.posse.drifter.mult +
        ' Mult each spin with no hit. The next spin with a hit gets it all, then it starts over.',
    },
    banker: {
      score: (ball, actor) => (ball.hit ? actor.me.v : 0),
      land: (posseman, result) => {
        if (result.hits.length) posseman.v = 0;
        posseman.v += CFG.posse.banker.score * result.misses.length;
      },
      value: (posseman) => '+' + posseman.v + ' Score saved',
      text: () =>
        'Saves +' +
        CFG.posse.banker.score +
        ' Score for each chip that misses. The next spin with a hit gets it all, then it starts over.',
    },
    horseshoe: {
      times: (ball, actor) => (ball.hit ? actor.N.times : 1),
      text: () => 'Mult x' + CFG.posse.horseshoe.times + ' if any of your chips hit.',
    },
    doc: {
      score: (ball, actor) => (ball.hit ? 0 : actor.me.v),
      land: (posseman, result) => {
        posseman.v = result.hits.length ? posseman.v + CFG.posse.doc.score : 0;
      },
      value: (posseman) => '+' + posseman.v + ' Score saved',
      text: () =>
        'Saves +' +
        CFG.posse.doc.score +
        ' Score each spin with a hit. The next spin with no hit gets it all, then it starts over.',
    },
    collector: {
      mult: (ball, actor) => actor.me.v * actor.N.mult,
      land: (posseman, result) => {
        posseman.v += result.combos.length;
      },
      value: (posseman) => '+' + posseman.v * CFG.posse.collector.mult + ' Mult',
      text: () => 'Gains +' + CFG.posse.collector.mult + ' Mult each time you make a combo.',
    },
    bounty: {
      mult: (ball, actor) => actor.me.v * actor.N.mult,
      cleared: (posseman) => {
        posseman.v++;
      },
      value: (posseman) => '+' + posseman.v * CFG.posse.bounty.mult + ' Mult',
      text: () => 'Gains +' + CFG.posse.bounty.mult + ' Mult each round you clear.',
    },
    moneylender: {
      mult: (ball, actor) => actor.N.mult * Math.floor(ball.R.cash / actor.N.per),
      value: (posseman, run) =>
        '+' +
        CFG.posse.moneylender.mult * Math.floor(run.cash / CFG.posse.moneylender.per) +
        ' Mult',
      text: () =>
        '+' +
        CFG.posse.moneylender.mult +
        ' Mult for every $' +
        CFG.posse.moneylender.per +
        ' you have.',
    },
    taxman: {
      pay: (cleared, actor) => actor.N.cash * Math.floor(cleared.over / actor.N.per),
      text: () =>
        'When you clear a round, +$' +
        CFG.posse.taxman.cash +
        ' for every ' +
        CFG.posse.taxman.per +
        ' you scored over the target.',
    },
    squatter: {
      stays: (actor) => actor.N.chips,
      text: () => {
        const chipCount = CFG.posse.squatter.chips;
        return chipCount === 1
          ? 'Of your chips that miss, the one you placed first stays on the table next spin as an extra chip.'
          : 'Of your chips that miss, the first ' +
              chipCount +
              ' you placed stay on the table next spin as extra chips.';
      },
    },
    scout: { returns: true, text: () => 'Chips that hit come back to your hand next spin.' },
    gunsmith: {
      bet: (chip, actor) => (actor.N.types.includes(chip.type) ? actor.N.times : 1),
      text: () =>
        andJoin(CFG.posse.gunsmith.types.map((type) => CFG.types[type].name)) +
        ' chips bet ' +
        CFG.bet * CFG.posse.gunsmith.times +
        ', not ' +
        CFG.bet +
        '.',
    },
    marksman: {
      win: (chip, actor) => (actor.N.types.includes(chip.type) ? actor.N.times : 1),
      text: () =>
        andJoin(CFG.posse.marksman.types.map((type) => CFG.types[type].name)) +
        ' chips win ' +
        (TIMES[CFG.posse.marksman.times] || 'x' + CFG.posse.marksman.times) +
        '.',
    },
    wrangler: {
      odds: (type, actor) => (actor.N.types.includes(type) ? actor.N.odds : null),
      text: () =>
        andJoin(CFG.posse.wrangler.types.map((type) => CFG.types[type].name)) +
        ' chips pay ' +
        say.odds(CFG.posse.wrangler.odds) +
        ', not ' +
        say.odds(CFG.types[CFG.posse.wrangler.types[0]].odds) +
        '.',
    },
    matchmaker: perCombo('matchmaker'),
    cartographer: perCombo('cartographer'),
    hoarder: {
      combo: (id, actor) => (id === actor.N.combo ? { same: actor.N.same } : null),
      text: () =>
        an(CFG.combos[CFG.posse.hoarder.combo].name).replace(/^a/, 'A') +
        ' (normally ' +
        comboWhat(CFG.posse.hoarder.combo) +
        ') needs only ' +
        CFG.posse.hoarder.same +
        ' chips.',
    },
    outlaw: {
      floor: (ball, actor) => actor.N.score,
      text: () => "Every spin's Score is at least " + CFG.posse.outlaw.score + ', before Mult.',
    },
    preacher: {
      times: (ball, actor) => (ball.bets.length && !ball.misses.length ? actor.N.times : 1),
      text: () => 'Mult x' + CFG.posse.preacher.times + ' if all your chips hit.',
    },
    twinguns: {
      balls: (actor) => actor.N.balls,
      text: () =>
        'Each spin has ' +
        (1 + CFG.posse.twinguns.balls) +
        ' balls, not 1. Each ball scores on its own.',
    },
    copycat: { copies: true, text: () => 'Does what the Posseman to its left does.' },
    bandleader: {
      mult: (ball, actor) =>
        actor.N.mult *
        ball.R.posse.filter(
          (other) => other !== actor.me && rank(CFG.posse[other.id].rarity) >= rank(actor.N.from),
        ).length,
      value: (posseman, run) =>
        '+' +
        CFG.posse.bandleader.mult *
          run.posse.filter(
            (other) =>
              other !== posseman &&
              rank(CFG.posse[other.id].rarity) >= rank(CFG.posse.bandleader.from),
          ).length +
        ' Mult',
      text: () =>
        '+' +
        CFG.posse.bandleader.mult +
        ' Mult for each other ' +
        CFG.rarity[CFG.posse.bandleader.from].name.toLowerCase() +
        ' or rarer Posseman you have.',
    },
    powder: {
      start: () => CFG.posse.powder.start,
      times: (ball, actor) => actor.me.v,
      spun: (posseman) => {
        posseman.v -= CFG.posse.powder.drop;
        if (posseman.v <= CFG.posse.powder.end) posseman.gone = true;
      },
      value: (posseman) => 'x' + posseman.v + ' Mult',
      text: () =>
        'Mult x' +
        CFG.posse.powder.start +
        '. Drops by ' +
        CFG.posse.powder.drop +
        ' each spin. Leaves when it gets to x' +
        CFG.posse.powder.end +
        '.',
    },
    snakeoil: {
      times: (ball, actor) => fix(Math.min(actor.N.max, 1 + actor.N.times * actor.me.v)),
      bought: (posseman) => {
        posseman.v++;
      },
      value: (posseman) =>
        'x' +
        fix(Math.min(CFG.posse.snakeoil.max, 1 + CFG.posse.snakeoil.times * posseman.v)) +
        ' Mult',
      text: () =>
        'Starts at Mult x1. Gains x' +
        CFG.posse.snakeoil.times +
        ' each time you buy something, up to x' +
        CFG.posse.snakeoil.max +
        '.',
    },
    pitboss: {
      allWin: (pocket) => isZero(pocket.num),
      text: () => 'If the ball lands on ' + ZEROS.join(' or ') + ', all your chips win.',
    },
    rainmaker: {
      kind: (kind, actor) => (kind === actor.N.kind ? actor.N.times : 1),
      text: () =>
        CFG.kinds[CFG.posse.rainmaker.kind].name +
        ' pockets give ' +
        (TIMES[CFG.posse.rainmaker.times] || 'x' + CFG.posse.rainmaker.times) +
        ' ' +
        CFG.kinds[CFG.posse.rainmaker.kind].name +
        '.',
    },
    stranger: {
      sees: true,
      text: () =>
        'Before you bet, lights up a ' +
        (PARTS[CFG.posse.stranger.arcs] || 'part') +
        ' of the wheel. The ball will land somewhere in it.',
    },
    judge: { noBoss: true, text: () => "Boss rules don't apply to you." },
    goldrush: {
      times: (ball, actor) => 1 + Math.floor(ball.R.cash / actor.N.per),
      value: (posseman, run) => 'x' + (1 + Math.floor(run.cash / CFG.posse.goldrush.per)) + ' Mult',
      text: () => {
        const per = CFG.posse.goldrush.per;
        return (
          'Mult x2 at $' + per + ', x3 at $' + 2 * per + ', x4 at $' + 3 * per + ', and so on.'
        );
      },
    },
    accountant: {
      bossCut: (cleared) => (cleared.boss ? 0 : cleared.over),
      text: () => "What you score over a round's target comes off this floor's boss target.",
    },
  };
  const posseText = (id) => POSSE[id].text();
  /* Who acts, left to right: one entry per Posseman that does something. A Posseman that copies acts as the first one to its left that doesn't copy,
     using that one's numbers and what it has saved (so with nobody to its left it does nothing). k: where it stands in the posse */
  const NOBODY = [];
  function actors(run) {
    if (!run.posse.length) return NOBODY;
    const out = [];
    run.posse.forEach((posseman, position) => {
      let actsAs = position;
      while (actsAs >= 0 && POSSE[run.posse[actsAs].id].copies) actsAs--;
      if (actsAs >= 0)
        out.push({
          k: position,
          id: run.posse[actsAs].id,
          me: run.posse[actsAs],
          P: POSSE[run.posse[actsAs].id],
          N: CFG.posse[run.posse[actsAs].id],
          copy: actsAs !== position,
        });
    });
    return out;
  }
  /* which Posseman the one at `position` is copying (its place in the posse), -1 when there is nobody to copy, null when it is not a copier */
  const copyOf = (run, position) => {
    if (!POSSE[run.posse[position].id].copies) return null;
    const actor = actors(run).find((candidate) => candidate.k === position);
    return actor ? run.posse.indexOf(actor.me) : -1;
  };
  /* what the Posseman at `position` stands at right now, as short words for its card ('' when it has nothing to show) */
  function posseValue(run, position) {
    const copied = copyOf(run, position);
    if (copied != null) return say.copying(copied < 0 ? null : run.posse[copied].id);
    const posseEntry = POSSE[run.posse[position].id];
    return posseEntry.value ? posseEntry.value(run.posse[position], run) : '';
  }
  const sellPrice = (posseman) => Math.floor(posseman.cost * CFG.sell.share);
  /* sell the Posseman at `position`, in the shop, for a share of what it cost */
  function sell(run, position) {
    if (run.phase !== 'shop' || !run.posse[position]) return false;
    run.cash += sellPrice(run.posse[position]);
    run.posse.splice(position, 1);
    return true;
  }
  /* move the Posseman at `position` to place `to`, in the shop or while placing chips. Order only matters to a Posseman that copies */
  function movePosse(run, position, to) {
    if (
      (run.phase !== 'shop' && run.phase !== 'place') ||
      !run.posse[position] ||
      !(to >= 0 && to < run.posse.length) ||
      to === position
    )
      return false;
    run.posse.splice(to, 0, run.posse.splice(position, 1)[0]);
    if (run.phase === 'place') foresee(run);
    return true;
  }

  /* ---------- the chamber ---------- */
  /* Every chamber modifier, in one place. Core code never names one. count is how many copies the slot carries.
     mult(count): Mult added. times(count): Mult is multiplied by this on a hit (several add up: x2 and x2 make x3). chips(count), cash(count): added on a hit.
     rolls(count): extra rolls for a ball that missed. balls(count): extra balls. pull(count): added to the weight of every pocket you have a chip on when the ball picks where to land.
     text(count): the whole rule, for a card. now(count): what it does on the spin its slot fires, in a few words, for the line by the chamber (a modifier that only adds Mult needs none: the slot's Mult says it). */
  const pullWord = (count) =>
    ({ 2: 'twice', 3: 'three times' })[1 + CFG.mods.magnet.pull * count] ||
    1 + CFG.mods.magnet.pull * count + ' times'; // how much likelier `count` Magnets make a covered pocket
  const MODS = {
    mult: {
      mult: (count) => CFG.mods.mult.add * count,
      text: (count) => '+' + CFG.mods.mult.add * count + " Mult on this slot's spins.",
    },
    chips: {
      chips: (count) => CFG.mods.chips.add * count,
      text: (count) =>
        '+' + CFG.mods.chips.add * count + " Score on this slot's spins if any of your chips hit.",
      now: (count) => '+' + CFG.mods.chips.add * count + ' Score if any chip hits',
    },
    cash: {
      cash: (count) => CFG.mods.cash.add * count,
      text: (count) =>
        '+$' + CFG.mods.cash.add * count + " on this slot's spins if any of your chips hit.",
      now: (count) => '+$' + CFG.mods.cash.add * count + ' if any chip hits',
    },
    bounce: {
      rolls: (count) => CFG.mods.bounce.rolls * count,
      text: (count) => {
        const rolls = CFG.mods.bounce.rolls * count;
        return (
          'If none of your chips hit, the ball rolls ' +
          (rolls === 1 ? 'again.' : 'again, up to ' + rolls + ' times.')
        );
      },
      now: (count) => {
        const rolls = CFG.mods.bounce.rolls * count;
        return (
          'the ball rolls again if no chip hits' +
          (rolls === 1 ? '' : ', up to ' + rolls + ' times')
        );
      },
    },
    magnet: {
      pull: (count) => CFG.mods.magnet.pull * count,
      text: (count) =>
        "On this slot's spins, the ball is " +
        pullWord(count) +
        ' as likely to land on a pocket your chips cover.' +
        (count < CFG.chamber.maxMods
          ? ' With ' + (count + 1) + ' Magnets on one slot, ' + pullWord(count + 1) + ' as likely.'
          : ''),
      now: (count) => 'the ball is ' + pullWord(count) + ' as likely to land on your chips',
    },
  };
  const modText = (id, count = 1) => MODS[id].text(count);
  /* how many of each modifier the slot carries, e.g. { mult: 3 }: copies add up */
  const slotCount = (run, slot) =>
    run.chamber[slot].mods.reduce(
      (counts, mod) => ((counts[mod.id] = (counts[mod.id] || 0) + 1), counts),
      {},
    );
  /* one number a slot's modifiers add up to through a hook, e.g. slotSum(run, slot, 'rolls') */
  function slotSum(run, slot, hook) {
    const modCounts = slotCount(run, slot);
    return sum(Object.keys(modCounts), (modId) =>
      MODS[modId][hook] ? MODS[modId][hook](modCounts[modId]) : 0,
    );
  }
  /* the Mult a chamber slot fires with, before anything the spin adds. Everything that needs a slot's Mult reads it here.
     flat: under a boss that makes slots fire at baseMult */
  const slotMult = (run, slot, flat = false) =>
    CFG.chamber.baseMult + (flat ? 0 : slotSum(run, slot, 'mult'));
  const slotRoom = (run, slot) => CFG.chamber.maxMods - run.chamber[slot].mods.length;
  /* what a slot does when it fires, for the line by the chamber: { slot: its number, mult: the Mult it fires with, flat: a boss rule is holding that Mult down, bare: it carries no modifier,
     mods: [{ id, n, text }] one per kind of modifier on it. text is what that kind does on this spin, or null for one whose whole effect is already in mult } */
  const slotNow = (run, slot, flat = false) => {
    const modCounts = slotCount(run, slot);
    return {
      slot: slot + 1,
      mult: slotMult(run, slot, flat),
      flat: flat && slotSum(run, slot, 'mult') > 0,
      bare: !run.chamber[slot].mods.length,
      mods: Object.keys(modCounts).map((modId) => ({
        id: modId,
        n: modCounts[modId],
        text: MODS[modId].now
          ? MODS[modId].now(modCounts[modId])
          : MODS[modId].mult
            ? null
            : CFG.mods[modId].name,
      })),
    };
  };
  /* how many balls a spin from this slot fires: one, plus what the slot's modifiers and your Possemen add */
  const ballsOf = (run, slot) =>
    1 +
    slotSum(run, slot, 'balls') +
    sum(actors(run), (actor) => (actor.P.balls ? actor.P.balls(actor) : 0));
  const rollsOf = (run, slot) => 1 + slotSum(run, slot, 'rolls');
  /* move modifier `modIndex` of slot `from` to slot `to`, in the shop, for CFG.shop.move */
  function moveMod(run, from, modIndex, to) {
    if (
      run.phase !== 'shop' ||
      !run.chamber[from] ||
      !run.chamber[to] ||
      from === to ||
      !run.chamber[from].mods[modIndex] ||
      slotRoom(run, to) <= 0 ||
      run.cash < CFG.shop.move
    )
      return false;
    run.cash -= CFG.shop.move;
    run.chamber[to].mods.push(run.chamber[from].mods.splice(modIndex, 1)[0]);
    return true;
  }

  /* ---------- placing ---------- */
  const chipOf = (run, id) =>
    run.hand.find((chip) => chip.id === id) ||
    run.held.map((heldBet) => heldBet.chip).find((chip) => chip.id === id) ||
    run.pouch.find((chip) => chip.id === id);
  function deal(run) {
    run.hand = run.back;
    run.back = [];
    run.placed = [];
    while (run.hand.length < handSize(run)) {
      if (!run.draw.length) {
        if (!run.discard.length) break;
        run.draw = shuffle(run.discard);
        run.discard = [];
      }
      run.hand.push(run.draw.pop());
    }
    run.fate = [];
    foresee(run);
  }
  /* how many more chips may go down this spin: locked chips take a spot */
  const room = (run) =>
    CFG.place - run.placed.length - run.held.filter((heldBet) => heldBet.locked).length;
  /* put a chip from your hand on a spot. Chips stack: any number of your chips can share a bet */
  function place(run, id, where) {
    const chip = run.hand.find((candidate) => candidate.id === id);
    if (
      run.phase !== 'place' ||
      !chip ||
      room(run) <= 0 ||
      run.placed.some((placement) => placement.id === id) ||
      !spots(chip.type).includes(where)
    )
      return false;
    run.placed.push({ id, where });
    return true;
  }
  function unplace(run, id) {
    const i = run.placed.findIndex((placement) => placement.id === id);
    if (run.phase !== 'place' || i < 0) return false;
    run.placed.splice(i, 1);
    return true;
  }
  /* every bet in play for a placement: the chips placed, plus chips kept on the table from the last spin that are not locked.
     A chip kept on the table is a chip down like any other: it counts for combos and for every Posseman */
  function table(run, placed = run.placed) {
    return run.held
      .filter((heldBet) => !heldBet.locked)
      .map((heldBet) => ({ chip: heldBet.chip, where: heldBet.where, held: true }))
      .concat(
        placed.map((placement) => ({ chip: chipOf(run, placement.id), where: placement.where })),
      );
  }
  /* what a chip bets, what it wins when it hits and what it loses when it misses, under the boss rule in force and with your Possemen. The one place these are worked out */
  function stakes(run, chip, crew = actors(run), boss = bossNow(run), where = null) {
    // where: the spot the chip is on or would go on, for a boss rule that reads the spot
    const abilityEntry = abilityOf(chip),
      bossEntry = BOSSES[boss],
      typeEntry = CFG.types[chip.type];
    let bet = CFG.bet * (abilityEntry && abilityEntry.bet ? abilityEntry.bet() : 1),
      odds = typeEntry.odds,
      win = 1,
      lose = 1;
    for (const actor of crew) {
      if (actor.P.bet) bet *= actor.P.bet(chip, actor);
      if (actor.P.win) win *= actor.P.win(chip, actor);
      if (actor.P.lose) lose *= actor.P.lose(chip, actor);
      if (actor.P.odds) {
        const actorOdds = actor.P.odds(chip.type, actor);
        if (actorOdds != null) odds = Math.max(odds, actorOdds);
      }
    }
    return {
      bet,
      win: Math.round(
        bet *
          odds *
          win *
          (bossEntry && bossEntry.pays ? bossEntry.pays(chip.type, where, run) : 1),
      ),
      lose: Math.round(
        bet * lose * (bossEntry && bossEntry.loses ? bossEntry.loses(chip.type) : 1),
      ),
    };
  }
  /* a combo's shape in this run: CFG.combos, with what your Possemen change about it. No run: the plain shape */
  function comboDef(run, id, crew) {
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
  function combosOf(hits, run, crew) {
    if (hits.length < 1) return [];
    const free = hits.slice(),
      out = [];
    const take = (comboEntry) => {
      if (comboEntry.same) {
        for (const hit of free) {
          const group = free.filter(
            (other) => other.type === hit.type && other.where === hit.where,
          );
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

  /* ---------- combo previews ---------- */
  const isWild = (chip) => !!(abilityOf(chip) || {}).wild;
  /* the combos the chips down make if the ball stops on each pocket: one list of combo ids per wheel pocket, biggest first. Light: only which bets cover it */
  function combosAt(run, placed = run.placed) {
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
  function combosCan(run, placed = run.placed) {
    const best = {};
    for (const ids of combosAt(run, placed)) {
      const got = {};
      for (const id of ids) got[id] = (got[id] || 0) + 1;
      for (const id in got) best[id] = Math.max(best[id] || 0, got[id]);
    }
    return best;
  }
  /* the combos a run can make with the chips it owns (pouch and hand), in CFG order. A wild chip can stand in for one missing bet type. For the combo strip */
  const combosOwned = (run) => {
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
  function comboGain(run, id, where, placed = run.placed, before = combosCan(run, placed)) {
    const after = combosCan(run, placed.concat([{ id, where }]));
    return Object.keys(after)
      .filter((comboId) => after[comboId] > (before[comboId] || 0))
      .sort((a, b) => CFG.combos[b].mult - CFG.combos[a].mult);
  }
  /* combos one more chip from your hand could make: [{ id, type, where }], biggest first, one per combo. where is set only when one spot does it (a Stack) */
  function comboHints(run) {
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
    for (const comboId of Object.keys(seen).sort(
      (a, b) => CFG.combos[b].mult - CFG.combos[a].mult,
    )) {
      const ways = seen[comboId],
        types = [...new Set(ways.map((way) => way.type))],
        wheres = [...new Set(ways.map((way) => way.type + ':' + way.where))];
      out.push({ id: comboId, type: types[0], where: wheres.length === 1 ? ways[0].where : null });
    }
    return out;
  }

  /* ---------- scoring ---------- */
  /* What one ball stopping on the wheel pocket at `index` would score, fired from the slot that is up. Changes nothing.
     placed: the chips put down, default the run's; pass another list to try a placement without making it.
     Every chip is a bet: a hit wins, a miss loses. The net, plus bonus Score, never below 0, times Mult.
     Mult: everything that adds is added up first, then everything that multiplies, then a boss cap. What a Posseman adds after Mult comes last. */
  function scoreAt(run, index, placed = run.placed) {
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
  function outcomes(run, placed = run.placed, most = 4, ballIndex = 0) {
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
    if (rows.length > most)
      rows = rows.slice(0, most - 1).concat(rows.slice(most - 1).reduce(merge));
    if (cancel) rows.push({ ...cancel, chips: [0, 0], none: true, cancel: true });
    if (none) rows.push({ ...none, chips: [0, 0], none: true });
    return rows.map((group) => {
      const zero = group.pockets.every((i) => isZero(run.wheel[i].num)),
        row = { ...group, zero, pct: Math.round(100 * group.c) };
      return { ...row, say: say.outcome(row) };
    });
  }
  /* the average score of a placement: every ball the spin fires, over every pocket through scoreAt, by each pocket's chance. For the bots; changes nothing */
  function expect(run, placed = run.placed) {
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
  const bestCombo = (run, placed = run.placed) =>
    run.wheel.reduce(
      (best, pocket, i) => {
        const scored = scoreAt(run, i, placed);
        return scored.comboMult > best.comboMult ? scored : best;
      },
      { comboMult: 0, combos: [] },
    ).combos;

  /* ---------- the spin ---------- */
  /* forced: a pocket index, or a list of them used in order (one per roll, the last repeats), for tests. Chips kept on the table alone can be spun.
     Each ball is settled in full before the next one rolls, what your Possemen save up included, so each ball scores on its own */
  function spin(run, forced) {
    if (run.phase !== 'place' || !(run.placed.length || run.held.length)) return false;
    foresee(run);
    const ballCount = ballsOf(run, run.slot),
      rolls = rollsOf(run, run.slot),
      bets = table(run),
      crewWas = run.posse
        .map((posseman) => posseman.id + (posseman.v ? ':' + posseman.v : ''))
        .join(' '),
      fate = run.fate.slice(0, ballCount);
    let forcedIndex = 0;
    const roll = (ballIndex) =>
      forced == null
        ? pickBy(weights(run, run.placed, ballIndex))
        : Array.isArray(forced)
          ? forced[Math.min(forcedIndex++, forced.length - 1)]
          : forced;
    // a ball that missed rolls again while the slot has rolls left
    const balls = [];
    for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
      const missed = [];
      let ball = null;
      for (let attempt = 0; attempt < rolls; attempt++) {
        ball = scoreAt(run, roll(ballIndex));
        if (ball.hits.length || attempt === rolls - 1) break;
        missed.push(ball.pocket.num);
      }
      ball.missed = missed;
      balls.push(ball);
      for (const posseman of run.posse)
        if (POSSE[posseman.id].land) POSSE[posseman.id].land(posseman, ball, run);
    }
    const first = balls[0],
      boss = first.boss;
    const result = {
      balls,
      slot: run.slot,
      boss,
      fate,
      total: sum(balls, (ball) => ball.total),
      cash: sum(balls, (ball) => ball.cash),
      locked: 0,
      kept: 0,
      back: 0,
      left: [],
    };
    const hitIds = new Set(balls.flatMap((ball) => ball.hits.map((hit) => hit.id)));
    const anyHit = hitIds.size > 0,
      crew = actors(run);
    run.score += result.total;
    run.cash += result.cash;
    if (anyHit) run.stats.sum.spinsWon++;
    run.stats.sum.combos += sum(balls, (ball) => ball.combos.length);
    run.stats.max.bestSpin = Math.max(run.stats.max.bestSpin, result.total);
    // where every chip goes next. A boss zero locks the whole table only if every ball stopped on a zero and nothing hit
    const lock =
      !!(BOSSES[boss] || {}).lock && !anyHit && balls.every((ball) => isZero(ball.pocket.num));
    const served = run.held.filter((heldBet) => heldBet.locked).map((heldBet) => heldBet.chip),
      onTable = new Set(bets.map((bet) => bet.chip.id));
    let stay = sum(crew, (actor) => (actor.P.stays ? actor.P.stays(actor) : 0)); // chips placed this spin that miss and stay down, first placed first
    const returns = crew.some((actor) => actor.P.returns),
      held = [],
      back = [];
    for (const bet of bets) {
      const didHit = hitIds.has(bet.chip.id);
      if (lock) held.push({ chip: bet.chip, where: bet.where, locked: true });
      else if (!didHit && !bet.held && stay > 0) {
        stay--;
        held.push({ chip: bet.chip, where: bet.where, locked: false });
      } else if (didHit && returns) back.push(bet.chip);
      else run.discard.push(bet.chip);
    }
    run.discard.push(...run.hand.filter((chip) => !onTable.has(chip.id)), ...served);
    run.held = held;
    run.back = back;
    result.locked = held.filter((heldBet) => heldBet.locked).length;
    result.kept = held.length - result.locked;
    result.back = back.length;
    // the spin is over: Possemen that count spins move on, and one that has run out leaves
    for (const posseman of run.posse)
      if (POSSE[posseman.id].spun) POSSE[posseman.id].spun(posseman, run);
    result.left = run.posse
      .map((posseman, position) => ({ k: position, id: posseman.id }))
      .filter((entry) => run.posse[entry.k].gone); // who left, and where they stood
    run.posse = run.posse.filter((posseman) => !posseman.gone);
    run.slot = (run.slot + 1) % run.chamber.length;
    run.spinsLeft--;
    run.last = result;
    run.prev = bets.map((bet) => bet.chip.type + ':' + bet.where);
    run.fate = [];
    run.log.push({
      round: run.round,
      spin: CFG.spins - run.spinsLeft,
      placed: bets
        .map(
          (bet) =>
            betName(bet.chip.type, bet.where) +
            (bet.chip.ability ? ' (' + CFG.abilities[bet.chip.ability].name + ')' : ''),
        )
        .join(' + '),
      landed: balls.map((ball) => ball.pocket.num).join(' '),
      bounced: balls.flatMap((ball) => ball.missed).join(' '),
      slot: result.slot + 1,
      mods: run.chamber[result.slot].mods.map((mod) => mod.id).join('+'),
      posse: crewWas,
      boss: boss || '',
      combos: balls.flatMap((ball) => ball.combos.map((combo) => combo.id)).join(' '),
      net: sum(balls, (ball) => ball.net),
      chips: sum(balls, (ball) => ball.chips),
      mult: balls.map((ball) => ball.mult).join(' '),
      after: sum(balls, (ball) => ball.after),
      cash: result.cash,
      total: result.total,
      score: run.score,
      target: target(run),
      locked: result.locked,
    });
    run.hand = [];
    run.phase = 'result';
    return result;
  }
  /* after looking at a spin: next spin, the shop, or the end */
  function next(run) {
    if (run.phase !== 'result') return false;
    if (run.score >= target(run)) {
      const targetScore = target(run),
        crew = actors(run),
        cleared = {
          R: run,
          over: run.score - targetScore,
          spare: run.spinsLeft,
          boss: isBossRound(run.round),
        };
      const perSpare =
        CFG.cash.perSpare + sum(crew, (actor) => (actor.P.spare ? actor.P.spare(actor) : 0));
      const extra = crew
        .map((actor) => ({
          k: actor.k,
          id: actor.id,
          cash: actor.P.pay ? actor.P.pay(cleared, actor) : 0,
        }))
        .filter((entry) => entry.cash > 0); // what each Posseman pays
      const off = sum(crew, (actor) => (actor.P.bossCut ? actor.P.bossCut(cleared, actor) : 0));
      const pay = CFG.cash.perRound + perSpare * run.spinsLeft + sum(extra, (entry) => entry.cash);
      run.cash += pay;
      run.off += off;
      run.cleared = {
        round: run.round,
        score: run.score,
        target: targetScore,
        pay,
        spare: run.spinsLeft,
        perSpare,
        extra,
        off,
        boss: cleared.boss,
      };
      for (const posseman of run.posse)
        if (POSSE[posseman.id].cleared) POSSE[posseman.id].cleared(posseman, run);
      run.stats.sum.roundsCleared++;
      if (isBossRound(run.round)) run.stats.sum.bossesBeaten++;
      run.held = [];
      run.back = [];
      run.placed = [];
      if (run.round >= roundsInRun()) {
        run.over = 'won';
        run.phase = 'over';
        return true;
      }
      run.phase = 'shop';
      run.offers = null;
      stock(run);
      return true;
    }
    if (run.spinsLeft <= 0) {
      run.over = 'lost';
      run.phase = 'over';
      return true;
    }
    run.phase = 'place';
    deal(run);
    return true;
  }
  /* leave the shop. The next round starts, or the menu of the next floor when the last round was a boss */
  function nextRound(run) {
    if (run.phase !== 'shop' || opened(run) >= 0) return false; // an opened bundle must be used first
    run.round++;
    run.score = 0;
    run.spinsLeft = CFG.spins;
    run.last = null;
    run.prev = [];
    run.acted = false;
    run.draw = shuffle(run.pouch.slice());
    run.discard = [];
    if (floorOf(run.round) !== floorOf(run.round - 1)) {
      run.off = 0;
      run.phase = 'floor';
      run.hand = [];
      return true;
    }
    run.phase = 'place';
    deal(run);
    return true;
  }
  /* leave the floor menu and sit down to the floor's first round */
  function enter(run) {
    if (run.phase !== 'floor') return false;
    run.phase = 'place';
    deal(run);
    return true;
  }
  /* what the floor menu shows: every round of a floor with its target, and the boss rule on the last */
  const floorPlan = (run, floor = floorOf(run.round)) =>
    Array.from({ length: perFloor() }, (_, index) => {
      const round = (floor - 1) * perFloor() + index + 1;
      return {
        round,
        target: targetFor(run, round),
        boss: isBossRound(round) ? bossOf(run, floor) : null,
      };
    });

  /* ---------- the shop ---------- */
  const colorName = (num) => (REDS.has(num) ? 'Red' : 'Black');
  /* what a pocket bonus says, e.g. "+2 Mult". amount defaults to what one pocket of that kind adds */
  const kindSay = (kind, amount) =>
    kind ? CFG.kinds[kind].say(amount == null ? CFG.kinds[kind].add : amount) : '';
  /* the full sentence for a pocket kind, e.g. "Mult pocket: +2 Mult when the ball lands there" */
  const kindLine = (kind, amount) =>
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
  const OFFERS = {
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
          item.type ||
          pick(types.filter((type) => rank(CFG.types[type].rarity) <= rank(offer.tier)));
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
  function stock(run, only) {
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
  const asks = (offer, picks = {}) => OFFERS[offer.cat].asks(offer, picks);
  const offerText = (offer) => OFFERS[offer.cat].text(offer);
  /* can this offer be taken at all right now: is there room for it (a free slot, a place in the posse), and for a bundle, room for every pick */
  const usable = (run, offer) =>
    OFFERS[offer.cat].opens
      ? offer.open || OFFERS[offer.cat].canOpen(run, offer)
      : !OFFERS[offer.cat].room || OFFERS[offer.cat].room(run) > 0;
  /* the button on an offer's card: what it says, and why the offer can't be taken right now ('' when it can). No room comes before no cash: selling makes both */
  const buyLine = (run, offer) => {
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
  function open(run, index) {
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
  const opened = (run) => (run.offers || []).findIndex((offer) => offer.open && !offer.sold);
  /* buy the offer at `index` with the picks in `picks` ({ at, s, item }). A bad pick charges nothing.
     An offer that opens is opened here too if it isn't yet (bots and tests buy in one step); it is sold once every pick it gives is made */
  function buy(run, index, picks) {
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
  function reroll(run) {
    if (!spend(run, CFG.shop.reroll)) return false;
    stock(run, ['main']);
    return true;
  }
  /* what removing a chip from the pouch costs right now */
  const cutCost = (run) => (actors(run).some((actor) => actor.P.freeCut) ? 0 : CFG.shop.cut);
  const canCut = (run) =>
    run.phase === 'shop' && run.pouch.length > CFG.shop.minPouch && run.cash >= cutCost(run);
  /* remove a chip from your pouch for good, in the shop. The pouch never goes below its minimum */
  function cut(run, id) {
    const index = run.pouch.findIndex((chip) => chip.id === id);
    if (!canCut(run) || index < 0) return false;
    run.cash -= cutCost(run);
    run.pouch.splice(index, 1);
    return true;
  }

  /* ---------- words ---------- */
  /* Sentences the page shows that state a rule. Built from CFG here so a number change changes the words, and test.js can check them. */
  const WORDS = [
    'No',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
  ];
  const word = (number) => WORDS[number] || String(number);
  /* a list read out loud: "a", "a and b", "a, b and c" */
  function andJoin(list) {
    return list.length < 2
      ? list.join('')
      : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }
  function an(name) {
    return (/^[AEIOU]/.test(name) ? 'an ' : 'a ') + name;
  }
  const say = {
    // what a bet pays, as it is written everywhere: "2:1"
    odds: (pays) => pays + ':1',
    // a bet type in one line, for chip offers: "Covers 12 numbers. Pays 2:1."
    typeLine: (type) => {
      const typeEntry = CFG.types[type];
      return (
        'Covers ' +
        typeEntry.covers +
        (typeEntry.covers > 1 ? ' numbers.' : ' number.') +
        ' Pays ' +
        say.odds(typeEntry.odds) +
        '.'
      );
    },
    // on a chip and on a spot: what the bet does
    winLose: (stake) => 'win ' + stake.win + ' / lose ' + stake.lose,
    // the start screen
    drawRule: () => 'Each spin you draw ' + CFG.hand + ' chips and place up to ' + CFG.place + '.',
    betRule: () =>
      say.drawRule() +
      ' Each chip bets ' +
      CFG.bet +
      ', like real roulette: if it hits, it wins at roulette odds, and if it misses, you lose the ' +
      CFG.bet +
      '. You can stack chips on one bet.',
    scoreRule: () =>
      "Add up your wins, take off your losses, and add any bonus Score. That's your Score. Multiply it by your Mult and that's what the spin scores. A spin never lowers your score.",
    chamberRule: () =>
      'The chamber has ' +
      CFG.chamber.slots +
      " slots. Each spin fires the next slot, and that slot's modifiers apply to the spin. A slot holds up to " +
      CFG.chamber.maxMods +
      ' modifiers. The chamber picks up where it left off next round.',
    posseRule: () =>
      'Hire up to ' +
      CFG.posseMax +
      ' Possemen in the shop. They stay with you all run and change how your spins score. A Posseman sells for half what it cost.',
    zeroRule: () => {
      const zeroTypes = Object.keys(CFG.types)
        .filter((type) => CFG.types[type].zeros)
        .map((type) => CFG.types[type].name);
      const mostCovered = zeroTypes.length
        ? Math.max(
            ...Object.keys(CFG.types)
              .filter((type) => CFG.types[type].zeros)
              .map((type) => CFG.types[type].covers),
          )
        : 0;
      return (
        'The wheel has a ' +
        ZEROS.join(' and a ') +
        '. Every bet loses on a zero' +
        (zeroTypes.length
          ? ', except ' +
            an(zeroTypes.join(' or ')) +
            ' chip (a bet on ' +
            (mostCovered === 1 ? 'one number' : mostCovered + ' numbers') +
            ') on that zero.'
          : '.')
      );
    },
    runRule: () =>
      CFG.house.floors +
      ' floors. Each floor is ' +
      CFG.house.rounds +
      ' rounds, then a boss round with its own rule. The final boss is the same every run. You get ' +
      CFG.spins +
      " spins to hit each round's target. Miss it and the run ends.",
    // a combo's rule, built from its shape. run: given when a Posseman may have changed the shape
    comboRule: (id, run) => {
      const comboEntry = comboDef(run, id);
      return (
        '+' +
        comboEntry.mult +
        ' Mult when ' +
        (comboEntry.same
          ? 'a bet with ' + comboEntry.same + ' chips on it hits'
          : andJoin(comboEntry.needs.map((type) => an(CFG.types[type].name) + ' chip')) +
            (comboEntry.needs.length > 2 ? ' all hit' : ' both hit')) +
        '.'
      );
    },
    // under the wheel before any chip is down
    tapChip: () => 'Tap a chip, then pick where it goes.',
    // the place screen, while chips are locked by the boss's zero
    lockedNow: (count) =>
      count === 1
        ? 'One chip is locked on the table. It counts as 1 of your ' +
          CFG.place +
          ' chips and scores nothing this spin.'
        : word(count) +
          ' chips are locked on the table. Each counts as 1 of your ' +
          CFG.place +
          ' chips and scores nothing this spin.',
    // the result screen, when the boss's zero locks your chips
    lockedBy: (count) =>
      'You had no chip on the zero, so ' +
      (count === 1 ? 'your chip is' : 'your ' + word(count).toLowerCase() + ' chips are') +
      ' locked on the table for the next spin.',
    // chips a Posseman kept on the table
    keptNow: (count) =>
      count === 1
        ? "One chip stayed on the table from the last spin. It bets again and doesn't count toward your " +
          CFG.place +
          ' chips.'
        : word(count) +
          " chips stayed on the table from the last spin. They bet again and don't count toward your " +
          CFG.place +
          ' chips.',
    balls: (count) => 'This spin has ' + count + ' balls. Each one scores on its own.',
    // the place screen, when the part of the wheel the ball lands in is already decided. count: how many balls
    fate: (count) =>
      count === 1
        ? 'The ball will land in the lit part of the wheel.'
        : 'Each ball will land in a lit part of the wheel.',
    // the result screen: a chip kept on the table, chips sent back to your hand, a Posseman that left
    kept: (count) =>
      count === 1
        ? 'A chip that missed stays on the table next spin.'
        : word(count) + ' chips that missed stay on the table next spin.',
    back: (count) =>
      count === 1
        ? 'The chip that hit comes back to your hand next spin.'
        : 'The ' + count + ' chips that hit come back to your hand next spin.',
    left: (ids) =>
      andJoin(ids.map((id) => CFG.posse[id].name)) +
      (ids.length > 1 ? ' have' : ' has') +
      ' left your posse.',
    // a result row for a Posseman's effect done a second time by one that copies it
    copied: (id) => 'Copying ' + CFG.posse[id].name,
    // a result row: the Score a Posseman lifted the spin to
    atLeast: (score) => 'at least ' + score + ' Score',
    // the result screen, when the losses are as big as the wins
    // hit false: nothing hit, but something added Score (a Posseman) and the losses ate it
    noNet: (hit) =>
      hit === false
        ? 'Your losses ate up the bonus, so this spin scores 0.'
        : 'Your losses cancel your wins, so this scores 0.',
    // under the outcome box
    tapRow: () => 'Tap a row to see its pockets on the wheel.',
    // a row of the outcome box: what has to happen for it
    outcome: (row) =>
      (row.cancel
        ? row.sets.length === 1
          ? andJoin(row.sets[0]) +
            (row.sets[0].length > 1 ? ' hit' : ' hits') +
            ', but a miss cancels it out'
          : 'Hits canceled out by misses'
        : row.other
          ? 'Smaller wins'
          : !row.hits.length
            ? row.zero
              ? 'The ball lands on a zero'
              : 'Nothing hits'
            : andJoin(row.hits) +
              (row.hits.length > 1 ? ' hit' : ' hits') +
              (row.kinds.length
                ? ' ' + an(andJoin(row.kinds.map((kind) => CFG.kinds[kind].name))) + ' pocket'
                : '') +
              (row.combos && row.combos.length
                ? ': ' + andJoin(row.combos.map((comboId) => CFG.combos[comboId].name))
                : '')
      ).replace(
        / (hit)(:|$)/,
        (match, hitWord, ending) =>
          (row.combos && row.combos.length
            ? row.hits.length > 2
              ? ' all hit'
              : ' both hit'
            : ' hit') + ending,
      ),
    // a row of the outcome box: what is added after Mult. a: [least, most]
    afterMult: (range) =>
      '+' + (range[0] === range[1] ? range[0] : range[0] + ' to +' + range[1]) + ' after Mult',
    // under the outcome box: a combo one more chip could make. hint: from comboHints
    comboHint: (hint, run) => {
      const comboEntry = comboDef(run, hint.id);
      return (
        (comboEntry.same
          ? '1 more chip on ' + betName(hint.type, hint.where)
          : an(CFG.types[hint.type].name).replace(/^a/, 'A') +
            ' chip' +
            (hint.where != null ? ' on ' + spotName(hint.type, hint.where) : '')) +
        ' makes ' +
        an(comboEntry.name) +
        (comboEntry.same ? ' if it hits' : ' if both hit') +
        ': +' +
        comboEntry.mult +
        ' Mult.'
      );
    },
    // the combo strip: what a combo needs, short. "Even Money & Dozen", "3 chips on one spot"
    comboShape: (id, run) => {
      const comboEntry = comboDef(run, id);
      return comboEntry.same
        ? comboEntry.same + ' chips on one spot'
        : comboEntry.needs.map((type) => CFG.types[type].name).join(' & ');
    },
    // on a spot button: the combo putting the chip there makes
    comboTag: (id) => CFG.combos[id].name + ' +' + CFG.combos[id].mult + ' Mult',
    // a boss round, on a spin the boss rule is kept off
    shielded: () => "The boss rule doesn't apply to this spin.",
    // the line by the chamber while you bet: which slot fires on this spin, the Mult it fires with, and when it carries no modifier
    slotHead: (slot) => 'This spin: slot ' + slot,
    slotMult: (mult) => 'x' + mult + ' Mult',
    slotMultFlat: (mult) => 'x' + mult + ' Mult (boss rule)',
    slotBare: () => 'no modifiers',
    // the tag on the slot at the top of the cylinder: at the table it fires on the spin you are about to make; in the shop it is the one that fires next
    slotTag: (now) => (now ? 'this spin' : 'next'),
    // on a boss rule folded to fit its strip: the tap that shows all of it
    ruleMore: () => 'more',
    // the character's once-a-round action, when it asks for a slot
    actSlot: () => 'Once a round: tap a slot to make it fire next.',
    // the shop: how far off the boss is. count: plain rounds still to play before it
    bossAhead: (count) =>
      'Boss rule · ' +
      (count === 0
        ? 'next round'
        : count === 1
          ? 'after 1 more round'
          : 'after ' + count + ' more rounds'),
    // the floor menu
    floorRule: () =>
      'You get ' +
      CFG.spins +
      ' spins a round to reach its target. Clearing a round pays $' +
      CFG.cash.perRound +
      ', plus $' +
      CFG.cash.perSpare +
      " for each spin you didn't need.",
    // the shop: what clearing the round paid, with what each Posseman added
    clearedPay: (cleared) => {
      const per = cleared.perSpare == null ? CFG.cash.perSpare : cleared.perSpare,
        parts = (
          cleared.spare
            ? [
                '$' +
                  per * cleared.spare +
                  ' for the ' +
                  cleared.spare +
                  (cleared.spare === 1 ? ' spin' : ' spins') +
                  ' left',
              ]
            : []
        ).concat(
          (cleared.extra || []).map(
            (entry) => '$' + entry.cash + ' from ' + CFG.posse[entry.id].name,
          ),
        );
      return (
        'You get $' +
        cleared.pay +
        (parts.length ? ': $' + CFG.cash.perRound + ' for clearing, plus ' + andJoin(parts) : '') +
        '.'
      );
    },
    // the shop: what came off the boss target this round
    bossOff: (amount) => amount + " came off this floor's boss target.",
    // the posse
    posseTitle: (run) => 'Your posse · ' + run.posse.length + ' of ' + CFG.posseMax,
    // the start screen when a saved run is waiting
    savedRun: (run) =>
      'Saved run: ' +
      CFG.chars[run.char].name +
      ', round ' +
      run.round +
      ' of ' +
      roundsInRun() +
      ', with $' +
      run.cash +
      '.',
    resumeRun: () => 'Resume run',
    newRun: () => 'New run',
    newRunSure: () => 'Sure? This erases your saved run',
    // playtest only (CFG.playtest): a run copied as text, to paste in a message
    copyRun: () => 'Copy run',
    copyLast: () => 'Copy last run',
    resetAll: () => 'Reset unlocks', // a playtest tool, with the two below
    resetSure: () => 'Sure? This locks everything again',
    copyDone: () => 'Copied',
    copyFail: () => "Couldn't copy",
    posseEmpty: () => 'No Possemen yet. Hire some on the main shelf.',
    posseFull: () => 'Your posse is full. Sell a Posseman to hire another.',
    posseOrder: () => 'Tap a Posseman to see what it does.',
    // the shop's shelves: nothing picked yet, the words on a card's button, and why an offer can't be taken
    shelfEmpty: () => 'Tap anything on a shelf to see what it does.',
    buyWord: () => 'Buy',
    openWord: () => 'Open',
    needCash: (amount) => 'You need $' + amount + ' more.',
    chamberFull: (room, count) =>
      room > 0
        ? 'You pick ' +
          count +
          ' from this bundle, but your chamber only has room for ' +
          room +
          ' more.'
        : 'Every slot in your chamber is full.',
    // on a Posseman that copies: who it is copying
    copying: (id) => (id ? 'Copying ' + CFG.posse[id].name : 'Nobody to copy'),
    // what a Posseman added to a spin, short, for its card. effect: { score, mult, times, after, cash }
    gave: (effect) =>
      [
        effect.score ? '+' + effect.score + ' Score' : '',
        effect.mult ? '+' + effect.mult + ' Mult' : '',
        effect.times && effect.times !== 1 ? 'x' + fix(effect.times) + ' Mult' : '',
        effect.after ? '+' + effect.after + ' after Mult' : '',
        effect.cash ? '+$' + effect.cash : '',
      ]
        .filter(Boolean)
        .join(' · '),
    // the shop: removing a chip
    cutRule: (run) =>
      (cutCost(run) ? 'Removing a chip costs $' + cutCost(run) + '.' : 'Removing a chip is free.') +
      " Your pouch can't go below " +
      CFG.shop.minPouch +
      ' chips.',
    moveRule: () => 'Tap a modifier, then a slot with room, to move it for $' + CFG.shop.move + '.',
    // a boss's label; the final boss's round, on the rule's label: which spin this is; the tap that lists every rule of the final boss's round
    bossName: (boss) => (BOSSES[boss] && BOSSES[boss].final ? 'Final boss' : 'Boss'),
    ruleAll: (count) => 'all ' + count,
    onLevel: (level) =>
      ' on ' + CFG.challenges[level].name + (level < CFG.challenges.length - 1 ? ' or higher' : ''), // the end of a goal that counts only harder runs
    betLast: () => 'bet last spin', // on a spot, under the boss rule that halves a spot bet twice running
    finalTurn: (turn) => 'Final boss · spin ' + turn.n + ' of ' + turn.of,
    floorTitle: (floor) => 'Floor ' + floor + ' of ' + CFG.house.floors,
    // what an unlock opens and how: { name, what, how }
    unlock: (unlock) => {
      const unlockEntry = CFG.unlocks[unlock];
      const name =
        unlockEntry.kind === 'type'
          ? CFG.types[unlockEntry.id].name + ' chip'
          : unlockEntry.kind === 'mod'
            ? CFG.mods[unlockEntry.id].name + ' modifier'
            : unlockEntry.kind === 'ability'
              ? CFG.abilities[unlockEntry.id].name + ' chip ability'
              : unlockEntry.kind === 'posse'
                ? CFG.posse[unlockEntry.id].name
                : unlockEntry.kind === 'char'
                  ? CFG.chars[unlockEntry.id].name
                  : CFG.challenges[unlockEntry.id].name + ' challenge';
      const what =
        unlockEntry.kind === 'type'
          ? say.typeLine(unlockEntry.id)
          : unlockEntry.kind === 'mod'
            ? modText(unlockEntry.id)
            : unlockEntry.kind === 'ability'
              ? abilityText(unlockEntry.id)
              : unlockEntry.kind === 'posse'
                ? posseText(unlockEntry.id)
                : unlockEntry.kind === 'char'
                  ? charText(unlockEntry.id)
                  : 'Every target is ' + CFG.challenges[unlockEntry.id].targets + ' times as high.';
      return {
        name,
        what,
        how:
          CFG.stats[unlockEntry.stat](unlockEntry.at) +
          (unlockEntry.on ? say.onLevel(unlockEntry.on) : ''),
      };
    },
  };
  /* ---------- the tutorial ---------- */
  /* The tutorial is the guided first floor of a real run. That run is a normal run in every rule, and none of this is in the rules above: they hold no tutorial text and never call it.
     This section only:
     - holds the words: SILAS (his lines), LINES (the plain line under each, built from CFG and the text functions), teach (the tutorial's own buttons and labels), cards (its two cards);
     - says which tap a beat waits for (walk.can): until that tap is done, nothing else on the screen does anything;
     - sets what a guided moment needs: where the ball lands on a guided spin (walk.land), the hand of a guided spin, and what is on a guided shelf or in a guided bundle,
       priced so the cash on hand covers it (walk.after);
     - and starts the run with one chip more than the usual pouch (walk.start), which the player removes at the pouch beat.
     The page does every tap through the same actions as in any run. Where the guiding has got to is kept in the run (run.tutorial), so it is saved and resumed with it.
     After the guided floor nothing more is taught by a panel: everything else explains itself on its own card or on the screen where it applies. Silas's lines are text, never sound. */
  /* Silas's lines, by lesson id. TEMPORARY: every one of these is Triston's to rewrite. A line never carries a rule; the plain line under it does.
     His own lines (2026-12-21): bar, chip, miss, combo, pay, hire, posse, and hit, which was "Ten in the bar. That's what you're here for." while the first spin scored ten.
     His last line was "That's the table. The rest I'll tell you when it matters. I'm always watchin'."; with no hints after the tutorial, `end` is a stand-in for it.
     Stand-ins written for this tutorial: mult, bundle, cut, end. The rest were written as hints and are kept where a beat teaches the same thing
     (chamber and types reworded 2026-12-29 so they call a slot a slot and a chip type a chip type) */
  const SILAS = {
    bar: "Evenin', stranger. Sit. I'll show you how this table works.",
    chip: 'Chips are your bets. Pick one. Tell me where it goes.',
    hit: "In the bar. That's what you're here for.",
    mult: "That badge of yours. Good for somethin' after all.",
    miss: "Wheel don't owe you nothin'.",
    hand: 'Not every chip makes the table.',
    cancel: 'One chip gives. Another takes.',
    box: "The table don't hide much. Read it.",
    combo: "Two at once. Now you're thinkin' like a cheat.",
    pay: "Spins to spare. The House pays for those. Don't get used to it.",
    hire: "That cash ain't for the table. It's for help. Go on, hire some.",
    modshelf: 'Parts for the chamber. Choose where they sit.',
    chamber: 'Every slot gets its turn.',
    posse: "See him light up? Help ain't free, but it works.",
    zero: 'Green. The House keeps those.',
    stack: "Three alike in your hand. I'd notice that.",
    bundle: 'Sealed till you pay. Then you choose.',
    types: 'A new chip type. Mind what it covers.',
    abilities: "That chip ain't like the others.",
    cut: 'Slipped you an extra chip, stranger. Go on, toss it.',
    boss: "Every floor's got a boss. He don't play fair.",
    end: "That's the table. The rest is on you. I'm always watchin'.",
  };
  /* The words of the tutorial's own buttons, its offer screen and its two cards */
  const teach = {
    offer: () =>
      'New here? Play the first ' + CFG.targets[0].length + ' rounds of a real run with a guide.',
    offerNote: () => 'You can find it later under How to play on the start screen.',
    learn: () => 'Learn to play',
    skip: () => 'Skip',
    how: () => 'How to play',
    howSure: () => 'Sure? This starts a new run and erases your saved one',
    gotIt: () => 'Got it',
    walkNext: () => 'Next',
    leave: () => 'Skip the rest',
    leaveSure: () => 'Sure?',
    stepOf: (step, of) => 'Step ' + step + ' of ' + of,
    typesTitle: () => 'Chip types',
    abilitiesTitle: () => 'Chip abilities',
    combos: () => 'Combos',
    locked: () => 'Locked. Play to unlock.',
  };
  const named = (name, text) => name + ': ' + text;
  /* The plain line under Silas's, by lesson id, from the numbers, for this run */
  const LINES = {
    bar: (run) =>
      "This round's target is " +
      target(run) +
      ' Score. Fill the bar within ' +
      CFG.spins +
      ' spins to clear the round.',
    chip: () => 'Each chip bets ' + CFG.bet + ' Score, never cash.',
    stakes: () => 'Your chip now shows what it wins if it hits and what it loses if it misses.',
    hit: () => "A hit adds its win to this spin's Score. Your cash didn't change.",
    // the character's scoring line in short where it has one (CHARS brief), else all of its text
    mult: (run) => {
      const charEntry = CHARS[run.char],
        text = charEntry && (charEntry.brief ? charEntry.brief() + '.' : charEntry.text());
      return (
        "This spin's Score is multiplied by Mult, then added to your bar." +
        (text ? ' ' + named(CFG.chars[run.char].name, text[0].toLowerCase() + text.slice(1)) : '')
      );
    },
    miss: (run) =>
      'Your chip missed, so this spin scored ' +
      (run.last ? run.last.total : 0) +
      '. A spin never takes Score out of your bar.',
    hand: () => say.drawRule(),
    cancel: () => 'Each miss loses ' + CFG.bet + ', and that comes off what your hits won.',
    box: () =>
      "This box lists what could happen this spin: each result, its % chance, and the Score and Mult you'd get.",
    combo: (run) => {
      const combo = run.last && run.last.balls[0].combos[0];
      return (
        "That's a combo: chips that hit together add Mult." +
        (combo ? ' ' + named(CFG.combos[combo.id].name, say.comboRule(combo.id, run)) : '')
      );
    },
    pay: () =>
      'Clearing a round pays $' +
      CFG.cash.perRound +
      ', plus $' +
      CFG.cash.perSpare +
      ' for each spin you have left. Cash is only for the shop.',
    hire: () =>
      'You hire Possemen from the main shelf. Each one stays all run and changes how your spins score. You can have up to ' +
      CFG.posseMax +
      '.',
    modshelf: () =>
      'The chamber has ' +
      CFG.chamber.slots +
      ' slots. One fires each spin, in order. A modifier goes on a slot you pick and works when that slot fires.',
    chamber: () =>
      'The slot marked "' +
      say.slotTag(true) +
      '" fires now, and its modifiers work. Then the chamber turns and the next slot is up.',
    posse: () => 'When a Posseman adds to a spin, it lights up and shows how much.',
    zero: () => say.zeroRule(),
    stack: (run) => {
      const comboEntry = comboDef(run, 'stack');
      return (
        "You've got " +
        comboEntry.same +
        ' of the same chip. Put all ' +
        comboEntry.same +
        " on one spot. If it hits, that's a " +
        named(CFG.combos.stack.name, '+' + comboEntry.mult + ' Mult.')
      );
    },
    bundle: () =>
      'You pay to open a bundle, then you have to pick ' +
      CFG.offers.bundle.common.pick +
      ' from it. New chips and wheel pockets only come from bundles.',
    types: () =>
      'There are ' +
      Object.keys(CFG.types).length +
      ' chip types. The fewer numbers a type covers, the less often it hits and the more it pays.',
    abilities: () =>
      'A chip can have an ability. The one you pick is a new chip added to your pouch. Your other chips stay as they are.',
    cut: (run) =>
      'Your pouch holds all your chips, and you draw ' +
      handSize(run) +
      ' each spin. ' +
      say.cutRule(run),
    boss: () =>
      'A floor is ' +
      CFG.targets[0].length +
      " rounds, and the last is a boss round. The boss has a rule, shown here. Each floor's boss has a different one.",
    end: () => '',
  };
  /* The tutorial's two cards, as data for the page: every bet type (what it covers and pays, and the combos it is part of, with every combo's shape under them) and every chip ability.
     locked: this run's profile has not unlocked it yet. Built from the tables, so a new bet type or ability is on its card with no more work */
  const cards = {
    types: (run) => ({
      title: teach.typesTitle(),
      lockedTag: teach.locked(),
      combosWord: teach.combos(),
      rows: Object.keys(CFG.types).map((type) => ({
        id: type,
        name: CFG.types[type].name,
        line: say.typeLine(type),
        combos: Object.keys(CFG.combos).filter((comboId) =>
          (CFG.combos[comboId].needs || []).includes(type),
        ),
        locked: !has(run, 'type', type),
      })),
      combos: Object.keys(CFG.combos).map((comboId) => ({
        id: comboId,
        tag: say.comboTag(comboId),
        shape: say.comboShape(comboId, run),
      })),
    }),
    abilities: (run) => ({
      title: teach.abilitiesTitle(),
      lockedTag: teach.locked(),
      rows: Object.keys(ABILITIES)
        .filter((ability) => CFG.abilities[ability])
        .map((ability) => ({
          id: ability,
          name: CFG.abilities[ability].name,
          line: abilityText(ability),
          locked: !has(run, 'ability', ability),
        })),
    }),
  };

  /* The guided floor, a list of beats. A beat is one thing on the screen with the one thing the player may tap. One new idea a beat (TUTORIAL.md).
     step: its step of the 20. lesson: the lesson shown with it (Silas's line and the plain line). lit: what is lit up besides the target (names the page knows). show: what is left bright, not lit.
     What the beat waits for, one of:
     ok: the panel's Next button. real: the panel's last button, which ends the guiding. next: the result screen's button. round: the shop's Start round button.
     bets: the chips to put down, as [bet type, where] ('any': one chip, anywhere), then Spin. land: where the ball is made to stop: 'hit' on a number every chip down covers, 'miss' on one none covers,
       a list of those to say it chip by chip, or 'zero'; the first such pocket at or after place `from` on the wheel. down: the lesson whose plain line shows once the chips are down.
       picking: false: no plain line while a spot is being picked (the spots say their own chance).
     buy: an offer on a guided shelf, named by what it holds: its tile, then its card's button, then (for one that asks for a slot) the slot that fires next.
     open: a guided bundle, as [shelf, which one]: its tile, then its card's button. take: any one item of the open bundle.
     cut: remove the extra chips the run started with, one plain chip of each owed type. own: what of yours the player opens first (its button in the shop), where the removing is done.
     card: one of the tutorial's cards (cards above) is shown in the shelves' place.
     shop, on the beat whose tap opens a shop: what its guided shelves hold, by shelf: { posse }, { mod } or { bundle: the kind of chips in it } */
  const WALK_RUN = { char: 'sheriff', extra: ['evens'] }; // who the tutorial run plays as, and the chips it starts with on top of the usual pouch (Triston, 2026-12-29: "give an extra chip in the bag and have the player remove it")
  const WALK_HAND = ['evens', 'dozen', 'evens', 'dozen', 'evens']; // the hand of every guided spin, in this order
  const SEEN = ['wheel', 'result', 'calc']; // a result screen: the wheel and the spin's sum stay bright
  const WALK = [
    // round 1: every spin is guided, and the round cannot be lost
    { step: 1, lesson: 'bar', lit: ['bar', 'spins'], ok: true },
    {
      step: 2,
      lesson: 'chip',
      picking: false,
      down: 'stakes',
      bets: [['evens', 'red']],
      land: 'hit',
      from: 0,
      lit: ['down'],
    },
    { step: 3, lesson: 'hit', lit: ['bar', 'cash', 'calc'], show: SEEN, ok: true },
    { step: 4, lesson: 'mult', lit: ['calc'], show: SEEN, next: true },
    { step: 5, bets: 'any', land: 'miss', from: 6, lit: ['down'] },
    { step: 5, lesson: 'miss', lit: ['bar'], show: SEEN, next: true },
    {
      step: 6,
      lesson: 'hand',
      bets: [
        ['dozen', 1],
        ['evens', 'red'],
      ],
      land: ['hit', 'miss'],
      from: 0,
      lit: ['down'],
    },
    { step: 6, lesson: 'cancel', lit: ['calc'], show: SEEN, next: true },
    {
      step: 7,
      bets: [
        ['evens', 'red'],
        ['dozen', 1],
      ],
      land: 'hit',
      from: 10,
      down: 'box',
      downLit: ['box'],
      lit: ['down'],
    },
    {
      step: 7,
      lesson: 'combo',
      lit: ['bar', 'calc'],
      show: SEEN,
      next: true,
      shop: { main: [{ posse: 'redbandana' }], chamber: [{ mod: 'cash' }] },
    },
    // the first shop
    { step: 8, lesson: 'pay', lit: ['pay', 'cash'], ok: true },
    { step: 9, lesson: 'hire', buy: { posse: 'redbandana' } },
    { step: 10, lesson: 'modshelf', buy: { mod: 'cash' } },
    { step: 10, lit: ['posse'], round: true },
    // round 2: the chamber and the Posseman at work, a zero, then a Stack that clears it. The cylinder stays beside the table through the chamber beat and the spin after it
    { step: 11, lesson: 'chamber', lit: ['gun', 'cham'], ok: true },
    { step: 12, bets: [['evens', 'red']], land: 'hit', from: 20, lit: ['down'], show: ['gun'] },
    { step: 12, lesson: 'posse', lit: ['posse', 'calc'], show: SEEN, next: true },
    { step: 13, bets: 'any', land: 'zero', from: 12, lit: ['down'] },
    { step: 13, lesson: 'zero', lit: ['bar'], show: SEEN, next: true },
    {
      step: 14,
      lesson: 'stack',
      bets: [
        ['evens', 'red'],
        ['evens', 'red'],
        ['evens', 'red'],
      ],
      land: 'hit',
      from: 25,
      lit: ['down'],
    },
    {
      step: 14,
      lit: ['calc'],
      show: SEEN,
      next: true,
      shop: { bundles: [{ bundle: 'types' }, { bundle: 'abilities' }] },
    },
    // the second shop
    { step: 15, lesson: 'bundle', open: ['bundles', 0] },
    { step: 16, lesson: 'types', card: 'types', ok: true },
    { step: 16, take: true },
    { step: 17, open: ['bundles', 1] },
    { step: 17, lesson: 'abilities', card: 'abilities', ok: true },
    { step: 17, take: true },
    { step: 18, lesson: 'cut', cut: true, own: 'pouch' },
    { step: 18, round: true },
    // the boss round: bosses in general, Silas's last line, and the run is the player's
    { step: 19, lesson: 'boss', lit: ['boss'], ok: true },
    { step: 19, lesson: 'end', real: true },
  ];
  /* make the next hand these bet types, in order, from every chip not on the table. Uses no randomness */
  function stackHand(run, types) {
    const pool = run.hand.concat(run.draw, run.discard),
      top = [];
    for (const type of types.slice(0, handSize(run))) {
      const index = pool.findIndex((chip) => chip.type === type);
      if (index >= 0) top.push(pool.splice(index, 1)[0]);
    }
    run.hand = [];
    run.back = [];
    run.discard = [];
    run.draw = pool.concat(top.reverse());
    deal(run);
  }
  /* an offer for a guided shelf, shaped like one the shop rolled, at its usual price */
  const chipItem = (type, ability) => ({
    cat: 'chip',
    tier: ability ? CFG.abilities[ability].rarity : CFG.types[type].rarity,
    type,
    ability: ability || null,
  });
  const BUNDLES = {
    // plain chips of the bet types this run has open and the pouch does not start with; filled up with starting kinds (not the extra one, so the pouch beat still has one chip too many to remove)
    types: (run, count) => {
      const own = [...new Set(CFG.pouch)],
        fresh = Object.keys(CFG.types).filter(
          (type) => has(run, 'type', type) && !own.includes(type),
        );
      return fresh
        .concat(
          own.filter((type) => !WALK_RUN.extra.includes(type)),
          own,
        )
        .slice(0, count)
        .map((type) => chipItem(type, null));
    },
    // one chip for each chip ability this run has open, on the starting kinds of chip; with fewer abilities than places, the same ability comes again on another kind
    abilities: (run, count) => {
      const own = [...new Set(CFG.pouch)],
        abilities = Object.keys(ABILITIES).filter(
          (ability) => CFG.abilities[ability] && has(run, 'ability', ability),
        );
      return Array.from({ length: count }, (_, index) =>
        chipItem(
          own[(index + Math.floor(index / abilities.length)) % own.length],
          abilities[index % abilities.length],
        ),
      );
    },
  };
  function guided(run, shelf, spec) {
    if (spec.posse)
      return {
        cat: 'posse',
        shelf,
        tier: CFG.posse[spec.posse].rarity,
        sold: false,
        posse: spec.posse,
        cost: CFG.rarity[CFG.posse[spec.posse].rarity].cost,
      };
    if (spec.mod)
      return {
        cat: 'mod',
        shelf,
        tier: CFG.mods[spec.mod].rarity,
        sold: false,
        mod: spec.mod,
        cost: CFG.mods[spec.mod].cost,
      };
    const bundleNumbers = CFG.offers.bundle.common;
    return {
      cat: 'bundle',
      shelf,
      tier: 'common',
      sold: false,
      of: 'chip',
      cost: bundleNumbers.cost,
      picks: bundleNumbers.pick,
      taken: [],
      items: BUNDLES[spec.bundle](run, bundleNumbers.choices),
    };
  }
  /* the beats from here to the end of this shop or round */
  const ahead = (run) => {
    const rest = WALK.slice(run.tutorial.at),
      end = rest.findIndex((beat) => beat.round || beat.real);
    return end < 0 ? rest : rest.slice(0, end + 1);
  };
  /* put the guided offers on their shelves, ahead of what the shop stocked there (the shelf stays as full as it was). Each is priced at its usual price, or at the cash that is left
     for it when that is less, so the cash on hand covers every guided buy of this shop, and removing a chip when that comes in the same shop */
  function setShop(run, shop) {
    let left = run.cash - (ahead(run).some((beat) => beat.cut) ? cutCost(run) : 0);
    for (const shelf of Object.keys(CFG.shelves)) {
      if (!shop[shelf]) continue;
      const set = shop[shelf].map((spec) => {
        const offer = guided(run, shelf, spec);
        offer.cost = Math.max(0, Math.min(offer.cost, left));
        left -= offer.cost;
        return offer;
      });
      const same = (offer) =>
        set.some(
          (guidedOffer) =>
            (guidedOffer.posse && guidedOffer.posse === offer.posse) ||
            (guidedOffer.mod && guidedOffer.mod === offer.mod),
        );
      const others = run.offers
        .filter((offer) => offer.shelf === shelf && !same(offer))
        .slice(0, Math.max(0, CFG.shelves[shelf] - set.length));
      run.offers = run.offers.filter((offer) => offer.shelf !== shelf).concat(set, others);
    }
    const order = Object.keys(CFG.shelves);
    run.offers.sort((a, b) => order.indexOf(a.shelf) - order.indexOf(b.shelf));
  }
  const plainOf = (run, type) =>
    run.pouch.filter((chip) => chip.type === type && !chip.ability).length;
  /* the guiding is over, by any way out. A chip the tutorial put in the pouch and the player has not removed yet is taken back, free, so the run that goes on is a normal run.
     It takes one that is not in the hand when it can */
  function endGuide(run) {
    const tutorial = run.tutorial;
    for (const type of tutorial.extra) {
      const plain = (chip) => chip.type === type && !chip.ability;
      const extraChip =
        [run.draw, run.discard, run.back]
          .map((pile) =>
            pile.find(
              (chip) => plain(chip) && run.pouch.some((pouchChip) => pouchChip.id === chip.id),
            ),
          )
          .find(Boolean) || run.pouch.find(plain);
      if (!extraChip) continue;
      const out = (chip) => chip.id !== extraChip.id;
      run.pouch = run.pouch.filter(out);
      run.draw = run.draw.filter(out);
      run.discard = run.discard.filter(out);
      run.back = run.back.filter(out);
      run.hand = run.hand.filter(out);
      run.placed = run.placed.filter(out);
      run.held = run.held.filter((heldBet) => heldBet.chip.id !== extraChip.id);
    }
    tutorial.extra = [];
    tutorial.done = true;
  }
  /* The tutorial state of a run that is being guided, or null. A state comes back from a save, and one with a part missing or broken must never leave the page with nothing to tap.
     So it is put right here, before anything reads it: a list of extra chips that is not a list of bet types means none is owed, a beat that asks for a chip to be removed
     is passed over when none is owed, and a beat that is not in the script ends the guiding */
  function guideOf(run) {
    const tutorial = run && run.tutorial,
      type = (value) => Object.keys(CFG.types).includes(value);
    if (!tutorial || typeof tutorial !== 'object' || Array.isArray(tutorial) || tutorial.done)
      return null;
    if (!Array.isArray(tutorial.extra) || !tutorial.extra.every(type))
      tutorial.extra = Array.isArray(tutorial.extra) ? tutorial.extra.filter(type) : [];
    const beat = () =>
      Number.isInteger(tutorial.at) && tutorial.at >= 0 && tutorial.at < WALK.length;
    while (beat() && WALK[tutorial.at].cut && !tutorial.extra.length) tutorial.at++;
    if (!beat()) {
      endGuide(run);
      return null;
    }
    return tutorial;
  }
  const walk = {
    /* a tutorial run: a new run as the tutorial's character with the extra chips in its pouch, sat down at round 1 with the first guided hand.
       run.tutorial: { at: the beat it is on, done: the guiding is over, extra: the bet types of the extra chips still to be removed } */
    start(profile) {
      const run = newRun({ char: WALK_RUN.char, profile: profile });
      for (const type of WALK_RUN.extra) run.pouch.push(chip(type, run.nextId++));
      run.draw = run.pouch.slice();
      run.tutorial = { at: 0, done: false, extra: WALK_RUN.extra.slice() };
      enter(run);
      stackHand(run, WALK_HAND);
      return run;
    },
    /* is this run being guided right now? */
    on: (run) => !!guideOf(run),
    /* Skip the rest: the guiding ends where it stands, and the run goes on as a normal run */
    skip(run) {
      if (walk.on(run)) endGuide(run);
    },
    /* the offer a buy or open beat is about (its place in run.offers), or -1 once it is taken */
    offer(run) {
      const beat = WALK[run.tutorial.at],
        offers = run.offers || [];
      if (beat.buy)
        return offers.findIndex(
          (offer) =>
            !offer.sold && Object.keys(beat.buy).every((key) => offer[key] === beat.buy[key]),
        );
      if (beat.open) {
        const i = offers
          .map((offer, index) => index)
          .filter((index) => offers[index].shelf === beat.open[0])[beat.open[1]];
        return i != null && !offers[i].sold && !offers[i].open ? i : -1;
      }
      return -1;
    },
    /* the bets of this beat still to put down (null: any one chip, and none is down yet) */
    needs(run) {
      const beat = WALK[run.tutorial.at],
        bets = table(run).slice();
      if (beat.bets === 'any') return bets.length ? [] : null;
      return (beat.bets || []).filter(([type, where]) => {
        const index = bets.findIndex((bet) => bet.chip.type === type && bet.where === where);
        if (index < 0) return true;
        bets.splice(index, 1);
        return false;
      });
    },
    /* may this tap happen now? tap: { a, id, w, i, k, v } as the page's buttons carry them. ui: what is open on the screen:
       { sel: the chip picked up, card: the offer whose card is on the counter, buying: the offer whose pick is being made, selling: the chip whose Remove was tapped once, own: what of yours is open in the shop }.
       False in a run that is not being guided: ask walk.on first */
    can(run, tap, ui = {}) {
      if (!walk.on(run) || !tap) return false;
      const beat = WALK[run.tutorial.at];
      if (beat.ok) return tap.a === 'ok';
      if (beat.real) return tap.a === 'real';
      if (beat.next) return tap.a === 'next';
      if (beat.round) return tap.a === 'round';
      if (beat.buy || beat.open) {
        const offerIndex = walk.offer(run);
        if (offerIndex < 0) return false;
        if (ui.buying === offerIndex)
          return tap.a === 'pick' && tap.k === 's' && +tap.v === run.slot; // the one pick a guided buy asks for: the slot that fires next
        return ui.card === offerIndex
          ? tap.a === 'buy' && +tap.i === offerIndex
          : tap.a === 'offer' && +tap.i === offerIndex; // its tile lays its card on the counter, then the card's button takes it
      }
      if (beat.take) return tap.a === 'pick' && tap.k === 'item';
      if (beat.cut) {
        if (beat.own && ui.own !== beat.own) return tap.a === 'own' && tap.v === beat.own; // first the player opens it
        const chip = run.pouch.find((candidate) => candidate.id === +tap.id);
        return tap.a === 'cut' && !!chip && chip.type === run.tutorial.extra[0] && !chip.ability; // then one plain chip of the type owed
      }
      const need = walk.needs(run),
        down = need !== null && !need.length;
      if (down) return tap.a === 'spin';
      if (tap.a === 'chip') {
        const chip = run.hand.find((candidate) => candidate.id === +tap.id);
        return (
          !!chip &&
          ui.sel == null &&
          !run.placed.some((placement) => placement.id === chip.id) &&
          (need === null || need.some(([type]) => type === chip.type))
        );
      }
      if (tap.a === 'spot') {
        const chip = run.hand.find((candidate) => candidate.id === ui.sel),
          where = chip && spots(chip.type).find((spot) => String(spot) === String(tap.w));
        return (
          where != null &&
          (need === null || need.some(([type, spot]) => type === chip.type && spot === where))
        );
      }
      return false;
    },
    /* where this beat's ball stops (a place on the wheel) */
    land(run) {
      const beat = WALK[run.tutorial.at],
        bets = table(run),
        pocketCount = run.wheel.length;
      const wants = (bet) =>
        (Array.isArray(beat.land)
          ? beat.land[
              beat.bets.findIndex(([type, where]) => type === bet.chip.type && where === bet.where)
            ]
          : beat.land) === 'hit';
      for (let step = 0; step < pocketCount; step++) {
        const index = (beat.from + step) % pocketCount,
          pocket = run.wheel[index];
        if (
          beat.land === 'zero'
            ? isZero(pocket.num)
            : !isZero(pocket.num) &&
              bets.every((bet) => covers(bet.chip.type, bet.where, pocket.num) === wants(bet))
        )
          return index;
      }
      return 0;
    },
    /* a tap was done (by the page, through the same action a normal tap uses). When it was what the beat waited for, the guiding moves on,
       and what the coming beats need is set: the hand of a guided spin, the guided shelves of a shop. Does nothing in a run that is not being guided */
    after(run, tap) {
      if (!walk.on(run) || !tap) return;
      const tutorial = run.tutorial,
        beat = WALK[tutorial.at],
        action = tap.a;
      if (beat.real) {
        if (action === 'real') endGuide(run);
        return;
      }
      if (beat.cut && action === 'cut' && !run.pouch.some((chip) => chip.id === +tap.id))
        tutorial.extra.shift(); // the chip is gone: that one is no longer owed
      const go = beat.ok
        ? action === 'ok'
        : beat.next
          ? action === 'next' && run.phase !== 'result'
          : beat.round
            ? action === 'round' && run.phase !== 'shop'
            : beat.buy
              ? action !== 'offer' && walk.offer(run) < 0
              : beat.open
                ? action === 'buy' && opened(run) >= 0
                : beat.take
                  ? action === 'pick' && opened(run) < 0
                  : beat.cut
                    ? !tutorial.extra.length
                    : action === 'spin' && run.phase === 'result';
      if (!go) return;
      tutorial.at++;
      if (run.over || tutorial.at >= WALK.length) {
        endGuide(run);
        return;
      }
      if (
        run.phase === 'place' &&
        (action === 'next' || action === 'round') &&
        ahead(run).some((later) => later.bets)
      )
        stackHand(run, WALK_HAND);
      if (run.phase === 'shop' && action === 'next' && beat.shop) setShop(run, beat.shop);
    },
    /* what the panel shows for this beat: { step, steps, lesson, silas, plain, cue (what to tap, or ''), button (the panel's own button, or ''), real (that button ends the guiding),
       lit, show, card (a tutorial card to show) }. ui: as for can */
    beat(run, ui = {}) {
      const beat = WALK[run.tutorial.at];
      let id = beat.lesson || null,
        cue = '',
        lit = (beat.lit || []).slice(),
        hush = false;
      if (beat.bets) {
        const need = walk.needs(run),
          chip = run.hand.find((candidate) => candidate.id === ui.sel);
        if (need !== null && !need.length) {
          cue = 'Now tap Spin.';
          if (beat.down) {
            id = beat.down;
            lit = lit.concat(beat.downLit || []);
          }
        } else if (need === null)
          cue = chip ? 'Now pick where it goes.' : 'Tap any chip, then pick where it goes.';
        else if (chip && need.some(([type]) => type === chip.type)) {
          cue =
            'Now tap ' + spotName(chip.type, need.find(([type]) => type === chip.type)[1]) + '.';
          hush = beat.picking === false;
        } else {
          // the chips still to put down, like ones together: "Tap an Even Money chip, then Red. 3 chips to place."
          const groups = [];
          for (const [type, where] of need) {
            const group = groups.find((known) => known.t === type && known.w === where);
            if (group) group.n++;
            else groups.push({ t: type, w: where, n: 1 });
          }
          cue = groups
            .map(
              (group, index) =>
                (index ? 'Then tap ' : 'Tap ') +
                an(CFG.types[group.t].name) +
                ' chip, then ' +
                spotName(group.t, group.w) +
                '.' +
                (group.n > 1 ? ' ' + group.n + ' chips to place.' : ''),
            )
            .join(' ');
        }
      } else if (beat.next)
        cue = run.score >= target(run) ? 'Tap Go to the shop.' : 'Tap Next spin.';
      else if (beat.buy || beat.open) {
        const offerIndex = walk.offer(run),
          offer = offerIndex < 0 ? null : run.offers[offerIndex],
          name = offer ? offerText(offer).name : '';
        if (!offer) cue = '';
        else if (ui.buying === offerIndex)
          cue = 'Now tap slot ' + (run.slot + 1) + ', the one that fires next.';
        else if (ui.card === offerIndex) {
          cue = 'Now tap ' + buyLine(run, offer).word + '.';
          lit.push('card');
        } else
          cue = beat.open
            ? beat.open[1]
              ? 'Now tap the other ' + name + '.'
              : 'Tap the first ' + name + ' on the ' + offer.shelf + ' shelf.'
            : 'Tap ' + (offer.posse ? '' : 'the ') + name + ' on the ' + offer.shelf + ' shelf.';
      } else if (beat.take) cue = 'Tap Pick on the chip you want.';
      else if (beat.cut && beat.own && ui.own !== beat.own) {
        cue = 'Tap Your ' + beat.own + '.';
        hush = true;
      } else if (beat.cut) {
        const type = run.tutorial.extra[0],
          plainCount = plainOf(run, type);
        cue =
          ui.selling != null
            ? 'Now tap Sure? to remove it.'
            : 'Tap Remove 1 next to ' +
              CFG.types[type].name +
              (plainCount > 1 ? ' x' + plainCount : '') +
              '.';
      } // the row as the pouch names it
      else if (beat.round) cue = 'Tap Start round ' + (run.round + 1) + '.';
      return {
        step: beat.step,
        steps: WALK[WALK.length - 1].step,
        lesson: id,
        silas: (id && SILAS[id]) || (beat.lesson && SILAS[beat.lesson]) || '',
        plain: id && !hush ? LINES[id](run) : '',
        cue,
        button: beat.ok ? teach.walkNext() : beat.real ? teach.gotIt() : '',
        real: !!beat.real,
        lit,
        show: beat.show || [],
        card: beat.card || null,
      };
    },
  };
  return {
    CFG,
    SAVE_V,
    PROFILE_V,
    ORDER,
    NUMS,
    REDS,
    isZero,
    setRandom,
    seeded,
    OFFERS,
    MODS,
    ABILITIES,
    BOSSES,
    CHARS,
    POSSE,
    BY,
    ON,
    newProfile,
    fullProfile,
    canLoadProfile,
    progress,
    settle,
    bank,
    needsLevel,
    resetProgress,
    lockOf,
    openWith,
    has,
    newRun,
    canLoad,
    target,
    targetOf,
    targetFor,
    floorOf,
    isBossRound,
    roundsInRun,
    floorPlan,
    bossOf,
    bossNow,
    bossTurn,
    betLast,
    bossText,
    charText,
    handSize,
    canAct,
    act,
    posseText,
    posseValue,
    actors,
    copyOf,
    sellPrice,
    sell,
    movePosse,
    modText,
    slotCount,
    slotMult,
    slotRoom,
    slotNow,
    ballsOf,
    rollsOf,
    moveMod,
    abilityText,
    covers,
    spots,
    spotName,
    betName,
    covered,
    odds,
    bonus,
    arcOf,
    weights,
    chances,
    foresee,
    room,
    place,
    unplace,
    table,
    stakes,
    comboDef,
    combosOf,
    combosAt,
    combosCan,
    combosOwned,
    comboGain,
    comboHints,
    scoreAt,
    outcomes,
    expect,
    bestCombo,
    spin,
    next,
    nextRound,
    enter,
    open,
    opened,
    buy,
    asks,
    usable,
    buyLine,
    offerText,
    reroll,
    cutCost,
    canCut,
    cut,
    kindSay,
    kindLine,
    say,
    andJoin,
    SILAS,
    LINES,
    WALK,
    WALK_RUN,
    teach,
    cards,
    walk,
  };
})();
if (typeof module !== 'undefined') module.exports = RB;
