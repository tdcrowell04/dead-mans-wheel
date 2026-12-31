// The screens outside a round: the tutorial's offer to a new save (offerScreen), the start screen with its unlock goals (startScreen), the floor's bill (floorScreen),
// and the end screen with the build that got there (overScreen).

import engine from '../engine.js';
import { CFG, BUILD, state, teach } from './state.js';
import { lastRun } from './saving.js';
import {
  formatNumber,
  pocketTiles,
  rarityLabel,
  posseRow,
  posseCard,
  pouchGroups,
  chipRow,
} from './pieces.js';
import { cylinderHTML, modLegend } from './cylinder.js';
import { wheelSVG } from './wheel.js';

/* your wheel at the end of a run, with its bonus pockets listed under it */
const wheelSeat = () =>
  '<div class="seat u"><small>Your wheel</small>' + wheelSVG() + pocketTiles() + '</div>';
/* the build, for the end of a run: posse, chamber, pouch and wheel */
function buildHTML() {
  return (
    (state.run.posse.length
      ? '<div class="seat"><small>' +
        engine.say.posseTitle(state.run) +
        '</small>' +
        posseRow({ in: 1 }) +
        posseCard() +
        '</div>'
      : '') +
    '<div class="seat"><small>Your chamber</small>' +
    cylinderHTML() +
    modLegend() +
    '</div><div class="seat"><small>Your pouch · ' +
    state.run.pouch.length +
    ' chips</small>' +
    pouchGroups()
      .map((group) => chipRow(group.c, group.n))
      .join('') +
    '</div>' +
    wheelSeat()
  );
}
/* one unlock that was just opened: its rarity if it has one, its name and what it does */
function unlockRow(unlock) {
  const words = engine.say.unlock(unlock),
    unlockEntry = CFG.unlocks[unlock],
    rarity = unlockEntry.kind === 'posse' ? CFG.posse[unlockEntry.id].rarity : null;
  return (
    '<div class="it"><div>' +
    (rarity ? rarityLabel(rarity) : '') +
    '<b class="gold">' +
    words.name +
    '</b><br><small>' +
    words.what +
    '</small></div></div>'
  );
}
/* what is still locked, one row per goal: the goal, how far along it is, and the names it opens */
function goalRows(locked) {
  const groups = {};
  locked.forEach((unlock) => {
    const words = engine.say.unlock(unlock);
    (groups[words.how] = groups[words.how] || {
      how: words.how,
      p: engine.progress(state.profile, unlock),
      acute: CFG.unlocks[unlock].acute,
      names: [],
    }).names.push(words.name);
  });
  return Object.values(groups)
    .map(
      (group) =>
        '<div class="it"><div><b class="gold">' +
        group.how +
        (group.p.need > 1 && !group.acute
          ? ' (' + formatNumber(group.p.have) + ' of ' + formatNumber(group.p.need) + ')'
          : '') +
        '</b><br><small>' +
        group.names.join(', ') +
        '</small></div></div>',
    )
    .join('');
}
function freshHTML() {
  return state.fresh.length
    ? '<div class="seat gold"><b class="gold">New unlocks</b>' +
        state.fresh.map((unlock) => unlockRow(unlock)).join('') +
        '</div>'
    : '';
}
/* the game's name, painted over the wall on the screens before a run */
const titleHTML = () =>
  '<div class="ttlw"><h1>Dead Man\'s Wheel</h1><p class="hint" data-a="debug" style="cursor:pointer">Build ' +
  BUILD +
  '</p></div>';
/* a new save is offered the tutorial before the start screen */
export function offerScreen() {
  return {
    k: 'scn',
    l: titleHTML(),
    r:
      '<div class="seat"><p class="msg">' +
      teach.offer() +
      '</p><button class="b big" data-a="learn">' +
      teach.learn() +
      '</button><div class="row"><button class="b" data-a="tutskip">' +
      teach.skip() +
      '</button></div><p class="hint">' +
      teach.offerNote() +
      '</p></div>',
  };
}
export function startScreen() {
  const chars = Object.keys(engine.CHARS).filter((char) => CFG.chars[char]),
    open = (char) => engine.openWith(state.profile.unlocked, 'char', char);
  if (!state.pickChar || !open(state.pickChar)) state.pickChar = chars.find(open);
  const chals = CFG.challenges
    .map((challenge, level) => level)
    .filter((level) => engine.openWith(state.profile.unlocked, 'challenge', level));
  if (!chals.includes(state.pickChallenge)) state.pickChallenge = 0;
  /* a goal for a challenge that is not open yet stays out of the list */
  const locked = Object.keys(CFG.unlocks).filter(
    (unlock) =>
      !state.profile.unlocked.includes(unlock) && chals.includes(engine.needsLevel(unlock)),
  );
  let html = state.oldSave
    ? '<div class="paper oldrun"><p class="bad">Your last run is from an older version of the game, so it can\'t be continued.</p></div>'
    : ''; /* on paper, like the rules under it, so it reads against the shelf */
  html +=
    '<div class="seat whos"><small>Who do you play as?</small>' +
    chars
      .map(
        (char) =>
          '<button class="b who' +
          (state.pickChar === char ? ' on' : '') +
          '" data-a="char" data-v="' +
          char +
          '"' +
          (open(char) ? '' : ' disabled') +
          '><b>' +
          CFG.chars[char].name +
          '</b><small>' +
          engine.charText(char) +
          (open(char)
            ? ''
            : ' Unlock: ' + engine.say.unlock(engine.lockOf('char', char)).how + '.') +
          '</small></button>',
      )
      .join('') +
    '</div>';
  if (chals.length > 1)
    html +=
      '<div class="seat"><small>Challenge</small><div class="grid g' +
      Math.min(4, chals.length) +
      '">' +
      chals
        .map(
          (level) =>
            '<button class="b' +
            (state.pickChallenge === level ? ' on' : '') +
            '" data-a="chal" data-v="' +
            level +
            '">' +
            CFG.challenges[level].name +
            (level ? '<small>targets x' + CFG.challenges[level].targets + '</small>' : '') +
            '</button>',
        )
        .join('') +
      '</div></div>';
  html +=
    '<div class="paper rules"><p><b>Betting:</b> ' +
    engine.say.betRule() +
    '</p><p><b>Scoring:</b> ' +
    engine.say.scoreRule() +
    '</p><p><b>Combos:</b> ' +
    Object.keys(CFG.combos)
      .map(
        (comboId) =>
          '<span class="m">' +
          CFG.combos[comboId].name +
          '.</span> ' +
          engine.say.comboRule(comboId),
      )
      .join(' ') +
    '</p><p><b>The chamber:</b> ' +
    engine.say.chamberRule() +
    '</p><p><b>The posse:</b> ' +
    engine.say.posseRule() +
    '</p><p><b>The zeros:</b> ' +
    engine.say.zeroRule() +
    '</p><p><b>The run:</b> ' +
    engine.say.runRule() +
    '</p></div>';
  html +=
    '<div class="seat"><small>Unlocks · ' +
    state.profile.unlocked.length +
    ' of ' +
    Object.keys(CFG.unlocks).length +
    ' · reach goals to unlock more</small>' +
    (locked.length ? goalRows(locked) : '<p class="hint">Everything is unlocked.</p>') +
    '</div>';
  return {
    k: 'scn',
    l:
      titleHTML() +
      '<button class="b how' +
      (state.howAsk ? ' on' : '') +
      '" data-a="how">' +
      (state.howAsk ? teach.howSure() : teach.how()) +
      '</button>' +
      (lastRun()
        ? '<button class="b how" data-a="copy">' + engine.say.copyLast() + '</button>'
        : '') +
      (CFG.playtest
        ? '<button class="b how' +
          (state.resetAsk ? ' on' : '') +
          '" data-a="resetp">' +
          (state.resetAsk ? engine.say.resetSure() : engine.say.resetAll()) +
          '</button>'
        : ''),
    r: html,
    foot: state.held
      ? '<div class="svd"><small>' +
        engine.say.savedRun(state.held.R) +
        '</small><div class="row"><button class="b' +
        (state.dropAsk ? ' on' : '') +
        '" data-a="new">' +
        (state.dropAsk ? engine.say.newRunSure() : engine.say.newRun()) +
        '</button><button class="b big" data-a="resume">' +
        engine.say.resumeRun() +
        '</button></div></div>'
      : '<button class="b big" data-a="new">Sit down</button>',
  };
}
/* the floor's bill, posted where you can read it before you play: every round's target, and the boss with its rule */
export function floorScreen() {
  const floor = engine.floorOf(state.run.round),
    plan = engine.floorPlan(state.run);
  return {
    k: 'scn',
    cls: 'flr',
    r:
      '<div class="paper bill u"><h1>' +
      engine.say.floorTitle(floor) +
      '</h1>' +
      plan
        .map(
          (row) =>
            '<div class="it' +
            (row.boss ? ' bossr' : '') +
            '"><div>' +
            (row.boss
              ? '<b class="bad">' +
                engine.say.bossName(row.boss) +
                '</b><br><small>' +
                engine.bossText(row.boss) +
                '</small>'
              : 'Round ' + row.round) +
            '</div><b>' +
            formatNumber(row.target) +
            '</b></div>',
        )
        .join('') +
      '<p class="hint">' +
      engine.say.floorRule() +
      '</p><p class="hint"><b>' +
      CFG.chars[state.run.char].name +
      ':</b> ' +
      engine.charText(state.run.char) +
      '</p></div>',
    foot: '<button class="b big" data-a="enter">Start floor ' + floor + '</button>',
  };
}
export function overScreen() {
  const won = state.run.over === 'won',
    best = state.run.stats.max.bestSpin;
  let html = won
    ? '<div class="paper bill"><h1 style="text-align:center">You beat the house</h1><p class="msg good" style="text-align:center">You cleared all ' +
      CFG.house.floors +
      ' floors as ' +
      CFG.chars[state.run.char].name +
      (state.run.challenge ? ', on ' + CFG.challenges[state.run.challenge].name : '') +
      '.</p></div>'
    : '<div class="paper bill"><p class="msg bad" style="margin:0">Out of spins on ' +
      (engine.isBossRound(state.run.round)
        ? 'the boss of floor ' + engine.floorOf(state.run.round)
        : 'round ' + state.run.round) +
      '. You scored ' +
      formatNumber(state.run.score) +
      ' (target ' +
      formatNumber(engine.target(state.run)) +
      ').</p></div>';
  html +=
    '<div class="seat' +
    (won ? ' gold' : '') +
    '" style="text-align:center"><small>Biggest spin</small><div class="calc"><span class="t">' +
    formatNumber(best) +
    '</span></div></div>' +
    freshHTML();
  const summary = (won ? '<p class="msg" style="margin-top:0">Your build</p>' : '') + buildHTML();
  return {
    k: 'scn',
    foot: CFG.playtest
      ? '<div class="svd"><div class="row"><button class="b" data-a="copy">' +
        engine.say.copyRun() +
        '</button><button class="b big" data-a="again">Play again</button></div></div>'
      : '<button class="b big" data-a="again">Play again</button>',
    r:
      html +
      summary +
      '<div class="seat"><small>The run</small><table><tr><th>Rd</th><th>Bets</th><th>Landed</th><th>Score</th><th>Mult</th><th>Total</th></tr>' +
      state.run.log
        .map(
          (logged) =>
            '<tr><td>' +
            logged.round +
            '</td><td>' +
            logged.placed +
            '</td><td>' +
            logged.landed +
            '</td><td>' +
            logged.chips +
            '</td><td>x' +
            String(logged.mult).replace(/ /g, ', x') +
            '</td><td>' +
            formatNumber(logged.total) +
            '</td></tr>',
        )
        .join('') +
      '</table></div>',
  };
}
