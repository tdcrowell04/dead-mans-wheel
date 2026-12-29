// node curve.js <bot> [runs] ; env T='[[..],[..]]' sets targets, TS scales them. Bots: build (plans, builds), posse (Possemen only), lazy (Dozens on 1 to 12 every spin, builds)
import fs from 'node:fs';
import engine from '../src/engine.js';
import * as bots from '../src/bots.js';
const CFG = engine.CFG;
if (process.env.U) CFG.unlocks = JSON.parse(fs.readFileSync(process.env.U, 'utf8'));
if (process.env.T) CFG.targets = JSON.parse(process.env.T);
if (process.env.TS)
  CFG.targets = CFG.targets.map((floorTargets) =>
    floorTargets.map((target) => Math.max(5, Math.round((target * +process.env.TS) / 5) * 5)),
  );
const kind = process.argv[2] || 'build',
  runs = +process.argv[3] || 40,
  tier = process.env.TIER,
  rarityOf = (unlock) => {
    const unlockEntry = CFG.unlocks[unlock];
    return unlockEntry.kind === 'posse' ? CFG.posse[unlockEntry.id].rarity : unlockEntry.kind;
  },
  prof = process.env.UL
    ? () => ({
        ...engine.newProfile(),
        unlocked:
          process.env.UL[0] === '-'
            ? Object.keys(CFG.unlocks).filter(
                (unlock) => !process.env.UL.slice(1).split(',').includes(unlock),
              )
            : process.env.UL.split(','),
      })
    : tier
      ? () => ({
          ...engine.newProfile(),
          unlocked: Object.keys(CFG.unlocks).filter((unlock) =>
            tier.split(',').includes(rarityOf(unlock)),
          ),
        })
      : process.env.FIRST
        ? () => engine.newProfile()
        : () => engine.fullProfile(),
  chal = +process.env.CH || 0,
  totalRounds = engine.roundsInRun();
const quantile = (list, share) => {
  const sorted = list.slice().sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0;
};
const shopPosse = (run) => {
  for (let guard = 0; guard < 20; guard++) {
    const index = run.offers.findIndex(
      (offer) =>
        offer.cat === 'posse' && !offer.sold && offer.cost <= run.cash && engine.usable(run, offer),
    );
    if (index < 0) break;
    if (!engine.buy(run, index, {})) break;
  }
};
const placeLazy = (run, maxChips) => {
  const chips = run.hand.filter((chip) => chip.type === 'dozen').slice(0, maxChips);
  if (chips.length) for (const chip of chips) engine.place(run, chip.id, engine.spots('dozen')[0]);
  else bots.placeBest(run, maxChips);
};
const bot = {
  build: { shop: bots.builder, place: bots.placeBest },
  posse: { shop: shopPosse, place: bots.placeBest },
  lazy: { shop: bots.builder, place: placeLazy },
}[kind];
engine.setRandom(engine.seeded(+process.env.SEED || 77));
const rows = Array.from({ length: totalRounds }, () => ({
  n: 0,
  clr: 0,
  pow: [],
  rare: [],
  pk: [],
  left: [],
  ratio: [],
  pay: [],
  posse: [],
  mods: [],
  spins: [],
}));
let won = 0,
  pastRound1 = 0,
  expected = [];
for (let runNumber = 0; runNumber < runs; runNumber++) {
  const run = engine.newRun({ char: 'sheriff', profile: prof(), challenge: chal });
  let guard = 0;
  while (!run.over && guard++ < 9000) {
    if (run.phase === 'floor') engine.enter(run);
    else if (run.phase === 'place') {
      const first = run.spinsLeft === CFG.spins && !run.held.length;
      bot.place(run, Math.min(3, engine.room(run)));
      if (first) {
        const row = rows[run.round - 1];
        row.n++;
        expected = [];
        row.posse.push(run.posse.length);
        row.mods.push(run.chamber.reduce((total, slot) => total + slot.mods.length, 0));
        row.rare.push(
          run.posse.filter((posseman) =>
            ['rare', 'legendary'].includes(CFG.posse[posseman.id].rarity),
          ).length,
        );
        row.pk.push(
          run.wheel.filter((pocket) =>
            Object.keys(CFG.kinds).some((bonusKind) => pocket[bonusKind]),
          ).length,
        );
      }
      expected.push(engine.expect(run, run.placed));
      const round = run.round;
      engine.spin(run);
      engine.next(run);
      if (run.phase !== 'place' || run.round !== round) {
        rows[round - 1].pow.push(
          (CFG.spins * expected.reduce((total, value) => total + value, 0)) / expected.length,
        );
      }
    } else if (run.phase === 'shop') {
      const row = rows[run.cleared.round - 1];
      row.clr++;
      row.ratio.push(run.cleared.score / run.cleared.target);
      row.pay.push(run.cleared.pay);
      row.spins.push(CFG.spins - run.cleared.spare);
      bot.shop(run);
      bots.finish(run, false);
      row.left.push(run.cash);
      engine.nextRound(run);
    }
  }
  if (run.over === 'won') {
    won++;
    rows[totalRounds - 1].clr++;
  }
  if (run.round === 1) pastRound1++;
}
console.log(
  '== ' +
    kind +
    (process.env.FIRST ? ' first-run' : ' unlocked') +
    ' ' +
    CFG.challenges[chal].name +
    ': won ' +
    Math.round((100 * won) / runs) +
    '% of ' +
    runs +
    ' | died in round 1: ' +
    Math.round((100 * pastRound1) / runs) +
    '%',
);
console.log('targets ' + JSON.stringify(CFG.targets));
console.log(
  'round target reach% clear%  7-spin power p25 p50 p75  p50/target  spins pay left$ posse rare mods pockets',
);
const average = (list) =>
  list.length ? (list.reduce((total, value) => total + value, 0) / list.length).toFixed(1) : '-';
rows.forEach((row, index) => {
  if (row.n)
    console.log(
      String(index + 1).padStart(4) +
        (engine.isBossRound(index + 1) ? 'B' : ' ') +
        String(engine.targetOf(index + 1, chal)).padStart(7) +
        String(Math.round((100 * row.n) / runs)).padStart(6) +
        String(Math.round((100 * row.clr) / row.n)).padStart(7) +
        '   ' +
        [0.25, 0.5, 0.75]
          .map((share) => Math.round(quantile(row.pow, share)))
          .join(' ')
          .padStart(20) +
        (quantile(row.pow, 0.5) / engine.targetOf(index + 1, chal)).toFixed(1).padStart(8) +
        String(quantile(row.spins, 0.5)).padStart(7) +
        String(quantile(row.pay, 0.5)).padStart(4) +
        String(quantile(row.left, 0.5)).padStart(6) +
        average(row.posse).padStart(6) +
        average(row.rare).padStart(5) +
        average(row.mods).padStart(6) +
        average(row.pk).padStart(6),
    );
});
