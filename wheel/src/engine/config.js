// Every number in the game is in CFG, with the name and color of each thing that has numbers. A balance change is a change to this file.
// Nothing here acts. What an entry does is in the table that shares its key: OFFERS (shop.js), MODS (chamber.js), ABILITIES (abilities.js), BOSSES (bosses.js), CHARS (characters.js), POSSE (posse.js).

export const CFG = {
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
  // Numbers for each shop offer. What each offer does lives in OFFERS (shop.js).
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
  // Chamber modifiers. What each does lives in MODS (chamber.js); its numbers, name, price, rarity and color live here.
  mods: {
    mult: { name: 'Mult', color: '#9be15d', rarity: 'common', add: 2, cost: 3 },
    chips: { name: 'Score', color: '#6fb7e9', rarity: 'common', add: 10, cost: 2 },
    cash: { name: 'Cash', color: '#e6b450', rarity: 'common', add: 2, cost: 2 },
    bounce: { name: 'Bounce', color: '#b58be0', rarity: 'uncommon', rolls: 1, cost: 3 },
    magnet: { name: 'Magnet', color: '#ff7eb6', rarity: 'uncommon', pull: 1, cost: 4 }, // each copy adds `pull` to the weight of every pocket you have a chip on (1 + copies: double, triple)
  },
  // Chip abilities, one per chip. An ability chip is its own chip, found in chip bundles. What each does lives in ABILITIES (abilities.js).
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
  // Bosses: one rule each. What each rule does lives in BOSSES (bosses.js).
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
  // Characters: one ability each. What each does lives in CHARS (characters.js).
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
  // Possemen. What each does lives in POSSE (posse.js); its name, rarity and numbers live here. A Posseman costs what its rarity costs.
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
