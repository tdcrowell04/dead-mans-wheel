// node career.js [careers] [runs] ; env U=<json file of unlocks>, T targets, SEED, STAY=1 (never leave Normal), CM='[1,1.5,2.25,3.5]' challenge multipliers
// A career is one profile played run after run by the careful bot, always on the hardest open difficulty. Prints, per run number, how far it got and what it had open.
import fs from 'node:fs';
import engine from '../src/engine.js';
import * as bots from '../src/bots.js';
const CFG = engine.CFG;
if (process.env.U) CFG.unlocks = JSON.parse(fs.readFileSync(process.env.U, 'utf8'));
if (process.env.T) CFG.targets = JSON.parse(process.env.T);
if (process.env.CM)
  JSON.parse(process.env.CM).forEach((factor, i) => (CFG.challenges[i].targets = factor));
const careers = +process.argv[2] || 8,
  runsEach = +process.argv[3] || 14,
  totalRounds = engine.roundsInRun(),
  stay = !!process.env.STAY;
engine.setRandom(engine.seeded(+process.env.SEED || 5));
const rows = Array.from({ length: runsEach }, () => ({
    ch: [],
    rd: [],
    won: 0,
    open: [],
    sum: {},
  })),
  first = {},
  out = [];
for (let career = 0; career < careers; career++) {
  const profile = engine.newProfile();
  for (let runNumber = 0; runNumber < runsEach; runNumber++) {
    const challenge = stay
      ? 0
      : Math.max(
          ...CFG.challenges
            .map((entry, i) => i)
            .filter((i) => engine.openWith(profile.unlocked, 'challenge', i)),
        );
    const run = engine.newRun({ char: 'sheriff', profile: profile, challenge: challenge });
    let guard = 0;
    while (!run.over && guard++ < 9000) {
      if (run.phase === 'floor') engine.enter(run);
      else if (run.phase === 'place') {
        bots.placeBest(run, Math.min(3, engine.room(run)));
        engine.spin(run);
        engine.next(run);
      } else if (run.phase === 'shop') {
        bots.builder(run);
        bots.finish(run, false);
        engine.nextRound(run);
      }
    }
    const row = rows[runNumber];
    row.ch.push(challenge);
    row.rd.push(run.over === 'won' ? totalRounds : run.round - 1);
    if (run.over === 'won') {
      row.won++;
      const key = career + ':' + challenge;
      if (first[key] == null) first[key] = runNumber + 1;
    }
    engine.bank(profile, run, 'c' + career + 'r' + runNumber);
    row.open.push(profile.unlocked.length);
    for (const stat in profile.sum)
      if (!stat.includes('@')) (row.sum[stat] = row.sum[stat] || []).push(profile.sum[stat]);
    (row.sum.bestSpin = row.sum.bestSpin || []).push(profile.max.bestSpin || 0);
    out.push({
      m: career,
      k: runNumber + 1,
      ch: challenge,
      cleared: run.over === 'won' ? totalRounds : run.round - 1,
      won: run.over === 'won',
      open: profile.unlocked.length,
    });
  }
}
const average = (list) =>
    list.length ? list.reduce((total, value) => total + value, 0) / list.length : 0,
  median = (list) => list.slice().sort((a, b) => a - b)[Math.floor(list.length / 2)];
console.log(
  'run  level(avg) rounds cleared min/med/max  won%  unlocks open(med of ' +
    Object.keys(CFG.unlocks).length +
    ')  totals so far (med): rounds bosses spinsWon combos bestSpin',
);
rows.forEach((row, index) =>
  console.log(
    String(index + 1).padStart(3) +
      average(row.ch).toFixed(1).padStart(8) +
      ('   ' + Math.min(...row.rd) + '/' + median(row.rd) + '/' + Math.max(...row.rd)).padEnd(26) +
      String(Math.round((100 * row.won) / careers)).padStart(4) +
      String(median(row.open)).padStart(10) +
      '        ' +
      ['roundsCleared', 'bossesBeaten', 'spinsWon', 'combos', 'bestSpin']
        .map((stat) => median(row.sum[stat] || [0]))
        .join(' '),
  ),
);
for (let level = 0; level < CFG.challenges.length; level++) {
  const firsts = [];
  for (let career = 0; career < careers; career++) firsts.push(first[career + ':' + level] || null);
  console.log(
    'first win on ' +
      CFG.challenges[level].name +
      ', by career (run number): ' +
      firsts.map((value) => value || '-').join(' '),
  );
}
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(out));
