// The screen code: what is drawn and what a tap does. build.js hands this file to the bundler, which follows the imports and writes the page's one script.
// It is being split into the files in screen/, one per screen or job. What is still here is in its old order.

import engine from './engine.js';
import { CFG, app, BUILD, state, guiding, ui, teach, calm } from './screen/state.js';
import {
  formatNumber,
  kindColor,
  modColor,
  chipVar,
  pocketKinds,
  numClass,
  kindLabel,
  pocketTile,
  pocketTiles,
  barIn,
  bar,
  rarityColor,
  rarityTag,
  rarityLabel,
  posseRow,
  posseCard,
  pouchGroups,
  chipRow,
  fitNames,
} from './screen/pieces.js';
import { modDot, cylinderHTML, chamberLine, chamberCard, modLegend } from './screen/cylinder.js';
import { WHEEL_RADIUS, ballAt, wheelSVG } from './screen/wheel.js';
import { SILAS_ART, silasSVG, sceneSVG } from './screen/saloon.js';

/* wheelTools: the page's one handle for scripts that drive it from outside: pagecheck.js, tools/fit, a tester's script inside page.evaluate. Nothing in the game reads it.
   It is for looking. run and profile are copies made when asked for, so changing one changes nothing in the game; the stage's size is two numbers.
   rules is the rules object itself (the same one the screen code calls `engine`): a script that changes rules.CFG, or calls rules.setRandom, changes the game's numbers and its chance on purpose.
   useProfile is the one way in: the page check hands the game a profile with everything unlocked. It is used from the next draw and saved the next time the game saves the profile */
window.wheelTools = Object.freeze({
  get run() {
    return JSON.parse(JSON.stringify(state.run));
  },
  get profile() {
    return JSON.parse(JSON.stringify(state.profile));
  },
  get stageWidth() {
    return state.stageWidth;
  },
  get stageHeight() {
    return state.stageHeight;
  },
  rules: engine,
  useProfile(profile) {
    state.profile = profile;
  },
});
try {
  if (window.claude && claude.use)
    claude
      .use('db')
      .then((opened) => {
        state.database = opened;
        save();
      })
      .catch(() => {});
} catch (error) {}
const chipTag = (chip) =>
  CFG.types[chip.type].name + (chip.ability ? ' (' + CFG.abilities[chip.ability].name + ')' : '');
const modTag = (mod) => CFG.mods[mod.id].name;
/* the run, as one row: what the artifact's database gets, and what Copy run copies */
const runRow = () => ({
  id: state.runId,
  started: state.started,
  updated: new Date().toISOString(),
  build: 'wheel-' + BUILD,
  over: state.run.over,
  round: state.run.round,
  cash: state.run.cash,
  char: state.run.char,
  tutorial: !!state.run.tutorial,
  challenge: CFG.challenges[state.run.challenge].name,
  bosses: state.run.bosses.join(' '),
  unlocked: state.run.unlocked.join(' '),
  pouch: state.run.pouch.map(chipTag).join(', '),
  posse: state.run.posse
    .map((posseman) => CFG.posse[posseman.id].name + (posseman.v ? ' ' + posseman.v : ''))
    .join(', '),
  chamber: state.run.chamber.map((slot) => slot.mods.map(modTag).join('+') || '-').join(' | '),
  wheel: state.run.wheel
    .filter((pocket) => pocketKinds(pocket).length)
    .map(
      (pocket) =>
        pocket.num +
        ' ' +
        pocketKinds(pocket)
          .map((kind) => kind + pocket[kind])
          .join('/'),
    )
    .join(', '),
  counts: (() => {
    const counts = {};
    state.run.wheel.forEach((pocket) => (counts[pocket.num] = (counts[pocket.num] || 0) + 1));
    return Object.keys(counts)
      .filter((num) => counts[num] > 1)
      .map((num) => num + 'x' + counts[num])
      .join(' ');
  })(),
  best: state.run.stats.max.bestSpin,
  buys: state.buys.join(' | '),
  spins: JSON.parse(JSON.stringify(state.run.log)),
});
function save() {
  if (!state.database || !state.run || !state.runId) return;
  if (state.saving) {
    state.dirty = true;
    return;
  }
  state.saving = true;
  let pending;
  try {
    pending = state.database.doc('runs/' + state.runId).set(runRow());
  } catch (error) {
    pending = Promise.resolve();
  }
  Promise.resolve(pending)
    .catch(() => {})
    .then(() => {
      state.saving = false;
      if (state.dirty) {
        state.dirty = false;
        save();
      }
    });
}
/* a one-line notice across the top, shown once: a crash, or a browser that will not save */
function warn(message) {
  if (document.getElementById('warn')) return;
  document.body.insertAdjacentHTML(
    'afterbegin',
    '<div id="warn" style="position:fixed;left:0;right:0;top:0;z-index:30;background:#5a1a1d;color:#fff;font-size:13px;padding:6px 10px">' +
      message +
      '</div>',
  );
}
window.onerror = (message) => {
  warn(
    'Something went wrong: ' +
      message +
      '. Build ' +
      BUILD +
      (state.runId ? ', ' + state.runId : '') +
      '.',
  );
};
/* save the run. A spin is saved the moment it resolves, before the ball animation, so closing the page mid-roll cannot undo it */
/* every draw saves the run, so it is saved after every action. A run found saved when the page opens waits on the start screen (held): Resume picks it up, a new run replaces it.
   A finished run is not held: it opens on its own last screen */
function pickUp(saved) {
  state.run = saved.R;
  state.runId = saved.runId;
  state.started = saved.started;
  state.buys = saved.buys || [];
  state.fresh = saved.fresh || [];
  state.lastPlaced = saved.lp || [];
  state.held = null;
}
function keep() {
  try {
    if (!state.run) {
      if (!state.held) localStorage.removeItem('rb-run');
    } else if (!state.roll || !state.roll.kept) {
      localStorage.setItem(
        'rb-run',
        JSON.stringify({
          R: state.run,
          runId: state.runId,
          started: state.started,
          buys: state.buys,
          fresh: state.fresh,
          lp: state.roll ? state.roll.placed : state.lastPlaced,
        }),
      );
      if (state.roll) state.roll.kept = true;
      if (CFG.playtest && state.run.log.length)
        localStorage.setItem('rb-last', JSON.stringify(runRow()));
    }
  } catch (error) {
    warn("This browser isn't saving your run. If you close the page, you'll lose it.");
  }
}
/* playtest only (CFG.playtest): the run as text on the clipboard, to paste in a message. In a run it is that run; on the start screen it is the last run that had a spin (rb-last) */
const lastRun = () => {
  try {
    return CFG.playtest ? localStorage.getItem('rb-last') : null;
  } catch (error) {
    return null;
  }
};
function copyRun(button) {
  const text = state.run ? JSON.stringify(runRow()) : lastRun();
  if (!text) return;
  if (!button.dataset.l) button.dataset.l = button.textContent;
  const done = (ok) => {
    button.textContent = ok ? engine.say.copyDone() : engine.say.copyFail();
    setTimeout(() => {
      if (button.isConnected) button.textContent = button.dataset.l;
    }, 1600);
  };
  const copyOldWay = () => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(textarea);
      textarea.select();
      textarea.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      textarea.remove();
      done(ok);
    } catch (error) {
      done(false);
    }
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(() => done(true), copyOldWay);
    else copyOldWay();
  } catch (error) {
    copyOldWay();
  }
}
const keepProfile = () => {
  try {
    localStorage.setItem('rb-profile', JSON.stringify(state.profile));
  } catch (error) {}
};
/* a finished run's counts go into the profile, once; what it unlocked is kept to show */
function bankRun() {
  if (!state.run || !state.run.over) return;
  const got = engine.bank(state.profile, state.run, state.runId);
  if (got.length) state.fresh = got;
  keepProfile();
}
document.head.insertAdjacentHTML(
  'beforeend',
  '<style>:root{--sc:' +
    kindColor('chips') +
    ';--mu:' +
    kindColor('mult') +
    ';--ca:' +
    kindColor('cash') +
    '}' +
    Object.keys(CFG.kinds)
      .map((kind) => '.k-' + kind + ',#app small.kd.k-' + kind + '{color:' + kindColor(kind) + '}')
      .join('') +
    '</style>',
);
/* the bets on the table right now, as { type, where }, for the wheel's pips */
const betsNow = () =>
  engine.table(state.run).map((bet) => ({ type: bet.chip.type, where: bet.where }));
/* a spot button: live odds from the engine (engine.odds), what the chip wins there (engine.stakes), and the best bonus of each kind the spot covers */
function spotBtn(chip, where, before) {
  const odds = engine.odds(state.run, chip.type, where),
    comboGain = engine.comboGain(state.run, chip.id, where, state.run.placed, before),
    stake = engine.stakes(state.run, chip, undefined, undefined, where),
    tight = CFG.types[chip.type].covers === 1,
    kinds = Object.keys(CFG.kinds).filter((kind) => odds.top[kind]),
    chipsHere =
      state.run.placed.filter(
        (placement) =>
          placement.where === where &&
          state.run.hand.find((candidate) => candidate.id === placement.id).type === chip.type,
      ).length +
      state.run.held.filter(
        (heldBet) => !heldBet.locked && heldBet.where === where && heldBet.chip.type === chip.type,
      ).length;
  return (
    '<button class="b' +
    (where === 'red' ? ' rd' : where === 'black' ? ' bk' : '') +
    (odds.n ? '' : ' dead') +
    '" data-a="spot" data-w="' +
    where +
    '"' +
    (engine.isZero(where) ? ' style="background:' + CFG.zeros.color + '"' : '') +
    '>' +
    engine.spotName(chip.type, where) +
    '<small class="od">' +
    odds.pct +
    '%' +
    (tight ? '' : ' to hit') +
    '</small><small class="win">' +
    (tight ? '+' + stake.win : 'win ' + stake.win) +
    '</small>' +
    (chipsHere
      ? '<small class="od">' + chipsHere + (chipsHere > 1 ? ' chips' : ' chip') + ' here</small>'
      : '') +
    (engine.betLast(state.run, chip.type, where)
      ? '<small class="lastb">' + engine.say.betLast() + '</small>'
      : '') +
    (kinds.length
      ? '<small>' +
        kinds
          .map(
            (kind) =>
              '<span class="k-' +
              kind +
              '">' +
              (tight ? '' : 'up to ') +
              engine.kindSay(kind, odds.top[kind]) +
              '</span>',
          )
          .join(' ') +
        '</small>'
      : '') +
    comboGain
      .map(
        (comboId) =>
          '<small class="cb" style="color:' +
          CFG.combos[comboId].color +
          '">' +
          engine.say.comboTag(comboId) +
          '</small>',
      )
      .join('') +
    '</button>'
  );
}
/* what the chips down can bring this spin (engine.outcomes): one row per result, with its chance, Score and Mult. No total: the player sees that when the ball lands.
   When the balls of a spin are known to land in different parts of the wheel, each ball gets its own box */
const rangeText = (range, prefix) =>
  range[0] === range[1]
    ? prefix + formatNumber(range[0])
    : prefix +
      formatNumber(range[0]) +
      '-' +
      prefix +
      formatNumber(range[1]); /* a range in the box: 5-10, x1-x3 (a plain hyphen) */
function outcomeBox() {
  const balls = engine.ballsOf(state.run, state.run.slot),
    fates = state.run.fate.slice(0, balls),
    split = new Set(fates).size > 1,
    list = split ? fates.map((part, ballIndex) => ballIndex) : [0];
  return (
    list
      .map(
        (ballIndex) =>
          '<small class="cap">' +
          (split
            ? 'Ball ' + (ballIndex + 1) + ' can score'
            : balls > 1
              ? 'Each ball can score'
              : 'This spin can score') +
          '</small><div class="ob"><span></span><small>Score</small><small>Mult</small>' +
          engine
            .outcomes(state.run, state.run.placed, 4, ballIndex)
            .map(
              (row, index) =>
                '<span class="or' +
                (state.outcomeRow === ballIndex + ':' + index ? ' on' : '') +
                '" data-a="orow" data-i="' +
                ballIndex +
                ':' +
                index +
                '"><div><span>' +
                row.pct +
                '% chance</span><small>' +
                row.say +
                (row.after[1] ? ' · ' + engine.say.afterMult(row.after) : '') +
                '</small></div>' +
                (row.none
                  ? '<span class="none">nothing</span>'
                  : '<b class="c">' +
                    rangeText(row.chips, '') +
                    '</b><b class="m">' +
                    rangeText(row.mult, 'x') +
                    '</b>') +
                '</span>',
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '<small style="display:block;margin-top:5px">' +
    engine.say.tapRow() +
    '</small>' +
    engine
      .comboHints(state.run)
      .map(
        (hint) =>
          '<small class="cb" style="display:block;margin-top:4px;color:' +
          CFG.combos[hint.id].color +
          '">' +
          engine.say.comboHint(hint, state.run) +
          '</small>',
      )
      .join('') +
    (balls > 1
      ? '<small style="display:block;margin-top:4px">' + engine.say.balls(balls) + '</small>'
      : '')
  );
}
/* the combo strip: every combo your chips can make, in its color. Lit when the chips down can make it */
function comboStrip() {
  const can = engine.combosCan(state.run),
    ids = engine.combosOwned(state.run);
  if (!ids.length) return '';
  return (
    '<div class="cstrip">' +
    ids
      .map(
        (comboId) =>
          '<span class="cpill' +
          (can[comboId] ? ' on' : '') +
          '" style="--cc:' +
          CFG.combos[comboId].color +
          '"><b>' +
          engine.say.comboTag(comboId) +
          '</b>' +
          engine.say.comboShape(comboId, state.run) +
          '</span>',
      )
      .join('') +
    '</div>'
  );
}
/* the betting layout for the chip picked: one cell per spot it can go on */
function picker() {
  const chip = state.run.hand.find((candidate) => candidate.id === state.selected);
  if (!chip) return '';
  const spots = engine.spots(chip.type),
    spotCount = spots.length,
    gridClass =
      spotCount <= 3
        ? 'g' + spotCount
        : spotCount === 4
          ? 'g4'
          : spotCount <= 6
            ? 'g3'
            : spotCount <= 12
              ? 'g4'
              : 'g6'; /* grid columns from how many spots the bet has. Four sit on one row, so none hides under the hand */
  return (
    '<div class="lay u" data-sk="p"><small>Where does your ' +
    CFG.types[chip.type].name +
    ' chip go?' +
    (chip.ability
      ? ' <span class="ab"><span class="gold">' +
        CFG.abilities[chip.ability].name +
        ':</span> ' +
        engine.abilityText(chip.ability) +
        '</span>'
      : '') +
    '</small><div class="grid ' +
    gridClass +
    (spotCount > +gridClass.slice(1) ? ' rows' : '') +
    '">' +
    ((canCombo) => spots.map((where) => spotBtn(chip, where, canCombo)).join(''))(
      engine.combosCan(state.run),
    ) +
    '</div></div>'
  );
}
/* a chip in your hand: the chip on its card, what it is, and once it is down, where it sits and what it wins or loses. More chips than fit on one row take two */
function handHTML() {
  const handCount = state.run.hand.length,
    perRow = state.stageWidth >= 760 ? 7 : 5,
    cols = handCount > perRow ? Math.ceil(handCount / 2) : Math.max(handCount, CFG.hand);
  return (
    '<div class="hand u' +
    (handCount > perRow ? ' h2' : '') +
    '" style="grid-template-columns:repeat(' +
    cols +
    ',1fr)">' +
    state.run.hand
      .map((chip) => {
        const placement = state.run.placed.find((other) => other.id === chip.id),
          full = engine.room(state.run) <= 0 && !placement,
          stake = engine.stakes(
            state.run,
            chip,
            undefined,
            undefined,
            placement ? placement.where : null,
          );
        return (
          '<button class="chipc' +
          (placement ? ' on' : '') +
          (state.selected === chip.id ? ' sel' : '') +
          (full ? ' dim' : '') +
          '" data-a="chip" data-id="' +
          chip.id +
          '" style="' +
          chipVar(chip.type) +
          '"><i class="tok"></i><b>' +
          CFG.types[chip.type].name +
          '</b>' +
          (chip.ability ? '<em>' + CFG.abilities[chip.ability].name + '</em>' : '') +
          (placement
            ? '<span class="w">' +
              engine.spotName(chip.type, placement.where) +
              '</span><small class="win">win ' +
              stake.win +
              '</small><small class="lose">lose ' +
              stake.lose +
              '</small>'
            : '<small>pays</small><span class="w">' +
              engine.say.odds(CFG.types[chip.type].odds) +
              '</span><small>bets ' +
              stake.bet +
              '</small>') +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
/* chips kept on the table from the last spin: locked by the boss's zero, or kept there by a Posseman */
function heldHTML() {
  const lock = state.run.held.filter((heldBet) => heldBet.locked),
    kept = state.run.held.filter((heldBet) => !heldBet.locked),
    names = (list) =>
      list.map((heldBet) => engine.betName(heldBet.chip.type, heldBet.where)).join(', ');
  return (
    (lock.length
      ? '<p class="hint bad">' + engine.say.lockedNow(lock.length) + ' ' + names(lock) + '.</p>'
      : '') +
    (kept.length
      ? '<p class="hint gold">' +
        engine.say.keptNow(kept.length) +
        ' ' +
        kept
          .map(
            (heldBet) =>
              engine.betName(heldBet.chip.type, heldBet.where) +
              ' (' +
              engine.say.winLose(
                engine.stakes(state.run, heldBet.chip, undefined, undefined, heldBet.where),
              ) +
              ')',
          )
          .join(', ') +
        '.</p>'
      : '')
  );
}
/* the boss rule for this round, under its label, and whether this spin is kept clear of it. It stays in view the whole time you bet. full: the card that shows all of a folded rule over the wheel */
function bossLine(full, fresh) {
  if (!engine.isBossRound(state.run.round)) return '';
  const boss = engine.bossOf(state.run, engine.floorOf(state.run.round)),
    safe = state.run.phase === 'place' && !engine.bossNow(state.run),
    turn = engine.bossTurn(state.run),
    shieldNote = safe ? '<small>' + engine.say.shielded() + '</small>' : '';
  if (turn) {
    /* the final boss: the rule of the coming spin; a tap lays every spin's rule over the wheel */
    const all = state.run.bosses.filter((id) => !engine.BOSSES[id].final);
    if (full)
      return (
        '<div class="boss fin u' +
        (fresh ? ' in' : '') +
        '"><div class="bw"><div class="bt"><small>' +
        engine.say.finalTurn(turn) +
        '</small></div></div><ol>' +
        all
          .map(
            (id, index) =>
              '<li' +
              (index === turn.n - 1 ? ' class="on"' : index < turn.n - 1 ? ' class="done"' : '') +
              '>' +
              engine.bossText(id) +
              '</li>',
          )
          .join('') +
        '</ol></div>'
      ); /* the strip beside it keeps the note that the rule is off */
    return (
      '<div class="boss fin u" data-a="boss"><div class="bw"><div class="bt"><small>' +
      engine.say.finalTurn(turn) +
      '</small> ' +
      engine.bossText(turn.id) +
      '</div><em class="mr">' +
      engine.say.ruleAll(all.length) +
      '</em></div>' +
      shieldNote +
      '</div>'
    );
  }
  return (
    '<div class="boss u' +
    (fresh ? ' in' : '') +
    '"><div class="bw"><div class="bt"><small>Boss rule</small> ' +
    engine.bossText(boss) +
    '</div>' +
    (full ? '' : '<em class="mr">' + engine.say.ruleMore() + '</em>') +
    '</div>' +
    shieldNote +
    '</div>'
  );
}
const SHELF = {
  main: 'Main shelf: Possemen to hire',
  chamber: 'Chamber shelf: modifiers',
  bundles: 'Bundles: pay to open',
};
/* an offer as a card: its rarity (a bundle shows none: what's inside is hidden), its name and its own text from the engine */
const cardIn = (offer, text, bare, tag) =>
  '<span class="rb' +
  (bare ? ' bare' : '') +
  '"><span class="tag">' +
  tag +
  '</span>' +
  (bare ? '' : '<span class="rw">' + CFG.rarity[offer.tier].name + '</span>') +
  '</span><span class="tx"><b>' +
  text.name +
  '</b>' +
  (text.kind ? '<small class="kd k-' + offer.kind + '">' + text.kind + '</small>' : '') +
  '<small>' +
  text.line +
  '</small></span>';
const LONG = 140; /* an offer with more letters than this has its card set a size smaller */
const BUNDLE = '#8a6a3c'; /* the band on a bundle: plain wrapping, since it has no rarity to show */
/* how wide a tile wants to be next to the others on its row: room for its longest word, and for its name on two lines */
const tileW = (text) =>
  Math.max(Math.ceil(text.name.length / 2), ...text.name.split(' ').map((word) => word.length)) + 2;
/* an offer on its shelf is a tile: its rarity's color, its name, its price on a tag. Tapping it lays its card on the counter (card). One that can't be taken right now gets a dull tag */
function offerTile(offer, index) {
  const text = engine.offerText(offer),
    opens = engine.OFFERS[offer.cat].opens,
    cant = !offer.sold && !engine.buyLine(state.run, offer).ok;
  return (
    '<button class="tile' +
    (opens ? ' bun' : offer.cat === 'mod' ? ' tmod' : '') +
    (offer.sold ? ' sold' : '') +
    (cant ? ' cant' : '') +
    (state.card === index ? ' sel' : '') +
    '" style="--w:' +
    tileW(text) +
    ';--rc:' +
    (opens ? BUNDLE : rarityColor(offer.tier)) +
    '" data-a="offer" data-i="' +
    index +
    '" aria-expanded="' +
    (state.card === index) +
    '"><span class="tag">' +
    (offer.sold ? 'Bought' : (opens ? 'Open · $' : '$') + offer.cost) +
    '</span><b>' +
    text.name +
    '</b></button>'
  );
}
/* the shelves: one per section, its tiles side by side on a plank that carries the shelf's name. New offers refreshes the main shelf */
function shelfHTML() {
  const shelves = Object.keys(CFG.shelves),
    offersOn = (shelf) => state.run.offers.filter((offer) => offer.shelf === shelf),
    widthOf = (shelf) =>
      offersOn(shelf).reduce((total, offer) => total + tileW(engine.offerText(offer)), 0) || 1;
  return (
    '<div class="shelves" style="--cols:' +
    shelves
      .slice(1)
      .map((shelf) => 'minmax(0,' + widthOf(shelf) + 'fr)')
      .join(' ') +
    '">' +
    shelves
      .map(
        (shelf, index) =>
          '<div class="shelf' +
          (index ? '' : ' s-main') +
          ' u"><div class="tiles">' +
          state.run.offers
            .map((offer, i) => (offer.shelf === shelf ? offerTile(offer, i) : ''))
            .join('') +
          (shelf === 'main'
            ? '<button class="b rr" data-a="reroll"' +
              (state.run.cash < CFG.shop.reroll ? ' disabled' : '') +
              '>New offers on this shelf · $' +
              CFG.shop.reroll +
              '</button>'
            : '') +
          '</div><div class="sl"><small>' +
          SHELF[shelf] +
          '</small></div></div>',
      )
      .join('') +
    '</div>'
  );
}
/* the counter, beside or under the shelves: the card of the tile that was tapped, or a line saying tiles open.
   The card is the offer's rarity, name and own text from the engine, and one button that takes it; when it can't be taken the button is off and the engine's reason shows above it. A bought offer shows its stamp */
function counterHTML() {
  const offer = state.card != null && state.run.offers[state.card],
    isNew = state.card !== state.cardWas;
  state.cardWas = state.card;
  if (!offer)
    return '<div class="counter u"><p class="cempty">' + engine.say.shelfEmpty() + '</p></div>';
  const text = engine.offerText(offer),
    opens = engine.OFFERS[offer.cat].opens,
    buyLine = engine.buyLine(state.run, offer);
  return (
    '<div class="counter u"><div class="ocard paper' +
    (text.line.length > LONG ? ' long' : '') +
    (isNew ? ' in' : '') +
    '" style="--rc:' +
    (opens ? BUNDLE : rarityColor(offer.tier)) +
    '"><button class="cx" data-a="cardx" aria-label="Close">×</button>' +
    '<div class="ct">' +
    (opens ? '' : rarityTag(offer.tier) + ' ') +
    '<b>' +
    text.name +
    '</b>' +
    (text.kind ? '<small class="kd k-' + offer.kind + '">' + text.kind + '</small>' : '') +
    '<small class="ln">' +
    text.line +
    '</small>' +
    (buyLine.why ? '<small class="why">' + buyLine.why + '</small>' : '') +
    '</div>' +
    '<div class="ca">' +
    (offer.sold
      ? '<span class="stamp">Bought</span>'
      : '<button class="b big buy" data-a="buy" data-i="' +
        state.card +
        '"' +
        (buyLine.ok ? '' : ' disabled') +
        '>' +
        buyLine.label +
        '</button>') +
    '</div></div></div>'
  );
}
/* after the shop is drawn, words that don't fit are set smaller, a step at a time and never under 11px:
   a tile's name, until its longest word fits across and it takes no more lines than its shelf allows (--lines);
   then the open card, until it fits the counter. A card that still doesn't fit scrolls inside the counter. A Posseman's name too wide for its poster is squeezed */
/* a spin's ledger with more lines than its part of the screen holds is set tighter, so its first line is not pushed out of view under the posse */
function fitLedger() {
  const scroller = app.querySelector('.res .zr>.scr'),
    ledger = scroller && scroller.querySelector('.ledger');
  if (ledger && scroller.scrollHeight > scroller.clientHeight + 1) ledger.classList.add('tight');
}
function fitSilas() {
  const panel = app.querySelector('.sil');
  if (!panel) return;
  let zoom = parseFloat(getComputedStyle(panel).zoom) || 1;
  while (zoom > 1 && panel.scrollHeight > panel.clientHeight + 1) {
    zoom = Math.max(1, zoom - 0.05);
    panel.style.zoom = zoom;
  }
} /* Silas's panel is set larger on a wide stage; when its words would not fit it steps back down until they do, so the last line (what to tap) is never cut off */
/* after the betting screen is drawn it is made to fit with nothing to scroll, a step at a time and only as far as needed.
   What must show (cut(1)): the slate's first row; or the question and the first row of spots, and every spot of a bet with up to 6.
   For that the boss rule is set a size smaller; on a wide stage the column's larger words are stepped down toward the stage's own size; the posse is put away while a spot is picked;
   and last the boss rule is folded to two lines, and a tap on it shows all of it over the wheel.
   While a bet with up to 12 spots still has some out of view (cut(2)), the posse is put away and a wide stage's words are stepped down for it too. Bets with more spots scroll their own rows.
   A card over the wheel keeps clear of Silas's panel, and the chamber on its card is drawn as large as leaves room for what its modifiers do */
function fitTable() {
  const betView = app.querySelector('.view.bet');
  if (!betView) return;
  const rightColumn = betView.querySelector('.rc'),
    main = rightColumn.querySelector('.main'),
    work = main.querySelector('.work'),
    boss = main.querySelector('.boss'),
    posse = main.querySelector('.ctx>.posse'),
    wide = app.classList.contains('wide');
  const overlay = betView.querySelector('.ovl'),
    silasPanel = overlay && betView.querySelector('.lc>.sil'),
    openCard = overlay && overlay.querySelector('.chcard');
  if (silasPanel) {
    const scale = +app.style.getPropertyValue('--k') || 1;
    overlay.style.bottom =
      Math.round(
        (betView.querySelector('.lc').getBoundingClientRect().bottom -
          silasPanel.getBoundingClientRect().top) /
          scale +
          4,
      ) + 'px';
  }
  if (openCard)
    for (let cardY = 172; cardY >= 124; cardY -= 8) {
      openCard.style.setProperty('--cy', cardY + 'px');
      if (
        openCard.scrollHeight <= openCard.clientHeight + 1 &&
        openCard.offsetHeight <= overlay.clientHeight - 14
      )
        break;
    } /* never under a size its slots read at: a long list of modifiers scrolls under it */
  const cut = (rows) => {
    if (main.scrollHeight > main.clientHeight + 1) return true;
    const layout = work.querySelector('.lay'),
      slate = work.querySelector('.slate');
    if (layout) {
      const buttons = layout.querySelectorAll('.grid>button'),
        last = buttons[buttons.length > 6 * rows ? 0 : buttons.length - 1];
      return !!last && last.offsetTop + last.offsetHeight > layout.clientHeight + 1;
    }
    const last = slate && slate.querySelector('.or>div,.msg');
    return !!last && last.offsetTop + last.offsetHeight > slate.clientHeight + 1;
  };
  const pick = betView.classList.contains('pick'),
    two = wide && betView.classList.contains('bossr');
  let zoom = 1.2;
  const less = (rows) => {
    while (zoom > 1.01 && cut(rows)) {
      zoom -= 0.05;
      rightColumn.style.zoom = zoom.toFixed(2);
      if (posse && two) posse.style.zoom = (1.008 / zoom).toFixed(3);
    }
  }; /* a wide stage's larger words, a step smaller. The posters stay at the stage's own size */
  if (cut(1)) {
    if (boss) boss.classList.add('sm');
    if (wide) less(1);
    if (pick && posse && !two && cut(1)) betView.classList.add('nop');
    if (boss && cut(1)) {
      boss.classList.add('fold');
      const text = boss.querySelector('.bt');
      if (text.scrollHeight > text.clientHeight + 1) boss.dataset.a = 'boss';
      else boss.classList.remove('fold');
    }
  }
  if (pick && cut(2)) {
    if (posse && !two) betView.classList.add('nop');
    if (wide) less(2);
  }
}
function fitShop() {
  const shelves = app.querySelector('.shelves');
  if (!shelves) return;
  const lines = +getComputedStyle(shelves).getPropertyValue('--lines') || 2;
  for (const nameEl of shelves.querySelectorAll('.tile>b')) {
    const computed = getComputedStyle(nameEl);
    let fontSize = parseFloat(computed.fontSize);
    const lineRatio = parseFloat(computed.lineHeight) / fontSize;
    while (
      fontSize > 11 &&
      (nameEl.scrollWidth > nameEl.clientWidth + 1 ||
        nameEl.offsetHeight > lines * fontSize * lineRatio + 2)
    ) {
      fontSize = Math.max(11, fontSize - 1);
      nameEl.style.fontSize = fontSize + 'px';
      if (fontSize < 13) nameEl.style.fontFamily = 'var(--txt)';
    }
  }
  const counter = app.querySelector('.counter'),
    offerCard = counter && counter.querySelector('.ocard');
  if (offerCard) {
    let fontSize = parseFloat(getComputedStyle(offerCard).fontSize);
    while (fontSize > 11 && counter.scrollHeight > counter.clientHeight + 1) {
      fontSize = Math.max(11, fontSize - 0.5);
      offerCard.style.fontSize = fontSize + 'px';
    }
  }
}
/* what opens over the shelves, with its way back at the top */
const backBtn = () => '<button class="b bk" data-a="shopback">Back to the shelves</button>';
const ownPanel = (title, body, className) =>
  '<div class="seat own' +
  (className ? ' ' + className : '') +
  ' u"><div class="oh"><small>' +
  title +
  '</small>' +
  backBtn() +
  '</div>' +
  body +
  '</div>';
/* the next pick an offer still needs, or null when it has them all */
const ASKKEY = { at: 'at', slot: 's', item: 'item' };
const nextAsk = () =>
  engine
    .asks(state.run.offers[state.buying.i], state.buying.a)
    .find((ask) => !(ASKKEY[ask] in state.buying.a));
/* one step of buying, in the shelves' place: show only what this step needs. A bundle first asks which item, then whatever that item asks */
function pickerShop() {
  const offer = state.run.offers[state.buying.i],
    text = engine.offerText(offer),
    ask = nextAsk(),
    picks = state.buying.a,
    item = offer.items && picks.item != null ? offer.items[picks.item] : offer,
    itemText = engine.offerText(item);
  let body = '',
    say = '';
  if (ask === 'item') {
    const left = offer.picks - offer.taken.length;
    say = offer.picks > 1 ? 'Pick ' + left + (left < offer.picks ? ' more' : '') : 'Pick 1';
    body =
      '<div class="cards">' +
      offer.items
        .map((choice, index) => {
          const choiceText = engine.offerText(choice),
            took = offer.taken.includes(index);
          return (
            '<button class="oc' +
            (took ? ' sold' : '') +
            '" style="--rc:' +
            rarityColor(choice.tier) +
            '" data-a="pick" data-k="item" data-v="' +
            index +
            '"' +
            (took ? ' disabled' : '') +
            '>' +
            cardIn(choice, choiceText, false, took ? 'Taken' : 'Pick') +
            '</button>'
          );
        })
        .join('') +
      '</div>';
  } else if (ask === 'at') {
    say =
      'Which pocket should your ' +
      item.num +
      (item.kind ? ' (' + engine.kindSay(item.kind, item.amount) + ')' : '') +
      ' replace? Shown in wheel order.';
    body =
      '<div class="grid gw">' +
      state.run.wheel
        .map((pocket, index) =>
          engine.isZero(pocket.num)
            ? '<button class="' +
              numClass(pocket.num) +
              '" disabled>' +
              pocket.num +
              "<small>can't replace</small></button>"
            : '<button class="nb ' +
              (pocket.red ? 'rd' : 'bk') +
              '" data-a="pick" data-k="at" data-v="' +
              index +
              '"' +
              (pocketKinds(pocket).length
                ? ' style="box-shadow:inset 0 0 0 3px ' + kindColor(pocketKinds(pocket)[0]) + '"'
                : '') +
              '>' +
              pocket.num +
              '<small>' +
              kindLabel(pocket) +
              '</small></button>',
        )
        .join('') +
      '</div>';
  } else if (ask === 'slot') {
    say = 'Pick a slot';
    body =
      '<div class="two">' +
      cylinderHTML('pick') +
      '<div>' +
      (item === offer ? '<p class="hint what">' + itemText.line + '</p>' : '') +
      modLegend() +
      '</div></div>';
  }
  const head = offer.open
    ? '<b style="color:#fff">' + text.name + '</b>' + (item !== offer ? ' · ' + itemText.name : '')
    : 'Buying: <b style="color:#fff">' + text.name + '</b> for $' + offer.cost;
  return (
    '<div class="seat own' +
    (ask === 'item' ? ' roomy' : '') +
    ' u"><div class="oh"><small>' +
    head +
    '</small>' +
    (!offer.open
      ? '<button class="b bk" data-a="cancel">Cancel</button>'
      : picks.item != null
        ? '<button class="b bk" data-a="back">Change pick</button>'
        : '') +
    '</div>' +
    (itemText.kind && ask !== 'item'
      ? '<p class="hint k-' + item.kind + '">' + itemText.kind + '</p>'
      : '') +
    (item !== offer && ask !== 'item' ? '<p class="hint">' + itemText.line + '</p>' : '') +
    '<p class="msg">' +
    say +
    '</p>' +
    body +
    '</div>'
  );
}
/* buy once every pick is in */
function tryBuy() {
  if (nextAsk()) return;
  const offer = state.run.offers[state.buying.i],
    text = engine.offerText(offer),
    item = offer.items ? offer.items[state.buying.a.item] : null;
  if (engine.buy(state.run, state.buying.i, state.buying.a)) {
    state.buys.push(
      'R' +
        state.run.round +
        ' ' +
        text.name +
        (item ? ' took ' + engine.offerText(item).name : '') +
        (state.buying.a.s != null ? ' on slot ' + (state.buying.a.s + 1) : ''),
    );
    save();
  }
  state.buying = null;
}
/* your chamber, opened: the cylinder, what its modifiers do, and moving a modifier from one slot to another */
function chamberPanel() {
  let body;
  const stop = '<div class="row"><button class="b" data-a="movecancel">Cancel</button></div>';
  if (state.moving && state.moving.from != null) {
    const mod = state.run.chamber[state.moving.from].mods[state.moving.k];
    body =
      '<p class="msg">Which slot gets the ' +
      CFG.mods[mod.id].name +
      ' modifier?</p><div class="two">' +
      cylinderHTML('to') +
      '<div>' +
      stop +
      '</div></div>';
  } else if (state.moving) {
    body =
      '<p class="msg">Pick a modifier to move</p><div class="pg">' +
      state.run.chamber
        .map((slot, slotIndex) =>
          slot.mods
            .map(
              (mod, modIndex) =>
                '<div class="it"><div>' +
                modDot(mod) +
                ' <b>' +
                CFG.mods[mod.id].name +
                '</b> <small>slot ' +
                (slotIndex + 1) +
                '</small><br><small>' +
                engine.modText(mod.id) +
                '</small></div><button class="b" data-a="movefrom" data-s="' +
                slotIndex +
                '" data-k="' +
                modIndex +
                '">Pick</button></div>',
            )
            .join(''),
        )
        .join('') +
      '</div>' +
      stop;
  } else {
    const any = state.run.chamber.some((slot) => slot.mods.length);
    body =
      '<div class="two">' +
      cylinderHTML() +
      '<div>' +
      modLegend() +
      (any
        ? '<div class="row"><button class="b" data-a="move"' +
          (state.run.cash < CFG.shop.move ? ' disabled' : '') +
          '>Move a modifier · $' +
          CFG.shop.move +
          '</button></div>'
        : '') +
      '</div></div>';
  }
  return ownPanel('Your chamber · slot ' + (state.run.slot + 1) + ' fires first next round', body);
}
/* your wheel at the end of a run, with its bonus pockets listed under it */
const wheelSeat = () =>
  '<div class="seat u"><small>Your wheel</small>' + wheelSVG() + pocketTiles() + '</div>';
/* your wheel, opened in the shop: as big as the screen lets it be, its bonus pockets listed beside it */
const wheelPanel = () =>
  '<div class="seat own wv' +
  (state.run.wheel.some((pocket) => pocketKinds(pocket).length) ? '' : ' bare') +
  ' u"><div class="ww">' +
  wheelSVG() +
  '</div><div class="wc"><div class="oh"><small>Your wheel</small>' +
  backBtn() +
  '</div>' +
  pocketTiles() +
  '</div></div>';
/* your pouch, opened in the shop: like chips on one row, with a Remove button that asks once more before it takes one out for good */
function pouchPanel() {
  const can = engine.canCut(state.run),
    cost = engine.cutCost(state.run),
    tag = cost ? ' · $' + cost : ' · free';
  return ownPanel(
    'Your pouch · ' +
      state.run.pouch.length +
      ' chips · you draw ' +
      engine.handSize(state.run) +
      ' each spin',
    '<div class="pg">' +
      pouchGroups()
        .map((group) =>
          chipRow(
            group.c,
            group.n,
            '<button class="b' +
              (state.selling === group.c.id ? ' on' : '') +
              '" data-a="cut" data-id="' +
              group.c.id +
              '"' +
              (can ? '' : ' disabled') +
              '>' +
              (state.selling === group.c.id ? 'Sure?' : 'Remove 1') +
              tag +
              '</button>',
          ),
        )
        .join('') +
      '</div><p class="hint">' +
      engine.say.cutRule(state.run) +
      '</p>',
    'roomy',
  );
}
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
document.body.insertAdjacentHTML(
  'beforeend',
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><image id="silimg" href="' +
    SILAS_ART +
    '" x="4" y="4" width="192" height="192"/></defs></svg>',
); /* the picture itself, in the page once */
/* the game's name, painted over the wall on the screens before a run */
const titleHTML = () =>
  '<div class="ttlw"><h1>Roulette builder</h1><p class="hint" data-a="debug" style="cursor:pointer">Build ' +
  BUILD +
  '</p></div>';
/* a new save is offered the tutorial before the start screen */
function offerScreen() {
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
/* start a tutorial run: a real run, saved and logged like any other, whose first floor is guided. It takes the place of a saved run that was waiting */
function startTutorial() {
  state.profile.tut.offered = true;
  keepProfile();
  state.held = null;
  state.run = engine.walk.start(state.profile);
  state.runId = 'run' + Date.now();
  state.started = new Date().toISOString();
  state.selected = state.buying = state.moving = state.card = state.own = state.selling = null;
  state.buys = [];
  state.fresh = [];
  state.lastPlaced = [];
  save();
}
/* a button as the tap the guiding is asked about */
const tapOf = (button) => ({
  a: button.dataset.a,
  id: +button.dataset.id,
  w: button.dataset.w,
  i: +button.dataset.i,
  k: button.dataset.k,
  v: button.dataset.v,
});
/* the guiding's panel: the step, Silas's line, the plain line, what to tap, and its own button when the beat has one */
function walkPanel() {
  const beat = engine.walk.beat(state.run, ui());
  return (
    '<div class="sil"><div class="in">' +
    silasSVG() +
    '<div class="tx"><div class="st0"><span>' +
    teach.stepOf(beat.step, beat.steps) +
    '</span><button class="lk' +
    (state.skipAsk ? ' on' : '') +
    '" data-a="tutskip">' +
    (state.skipAsk ? teach.leaveSure() : teach.leave()) +
    '</button></div>' +
    (beat.silas ? '<div class="q">"' + beat.silas + '"</div>' : '') +
    (beat.plain ? '<div class="pl">' + beat.plain + '</div>' : '') +
    (beat.cue ? '<div class="cue">' + beat.cue + '</div>' : '') +
    (beat.button
      ? '<button class="b big" data-a="' +
        (beat.real ? 'real' : 'ok') +
        '">' +
        beat.button +
        '</button>'
      : '') +
    '</div></div></div>'
  );
}
/* one of the tutorial's two cards (engine.cards), in the shelves' place: every chip type with what it covers, what it pays and the combos it is part of, over every combo's shape; or every chip ability with what it does.
   The ones this profile has not unlocked yet come last, dimmed, under a line that says so */
function guideCard(kind) {
  const cardData = engine.cards[kind](state.run),
    two = !!cardData.combos;
  const cell = (row) =>
    '<div class="gc' +
    (row.locked ? ' lk' : '') +
    '">' +
    (two ? '<i class="ic chip" style="' + chipVar(row.id) + '"></i>' : '') +
    '<div><b' +
    (two ? '' : ' class="gold"') +
    '>' +
    row.name +
    '</b><small>' +
    row.line +
    (row.combos && row.combos.length
      ? ' ' +
        cardData.combosWord +
        ': ' +
        row.combos
          .map(
            (comboId) =>
              '<span class="cb" style="color:' +
              CFG.combos[comboId].color +
              '">' +
              CFG.combos[comboId].name +
              '</span>',
          )
          .join(', ') +
        '.'
      : '') +
    '</small></div></div>';
  const grid = (rows) =>
      rows.length
        ? '<div class="gg' + (two ? '' : ' one') + '">' + rows.map(cell).join('') + '</div>'
        : '',
    open = cardData.rows.filter((row) => !row.locked),
    locked = cardData.rows.filter((row) => row.locked);
  return (
    '<div class="seat own gcard u"><div class="oh"><small>' +
    cardData.title +
    '</small></div>' +
    grid(open) +
    (locked.length ? '<div class="glk">' + cardData.lockedTag + '</div>' + grid(locked) : '') +
    (two
      ? '<div class="cstrip">' +
        cardData.combos
          .map(
            (combo) =>
              '<span class="cpill on" style="--cc:' +
              CFG.combos[combo.id].color +
              '"><b>' +
              combo.tag +
              '</b>' +
              combo.shape +
              '</span>',
          )
          .join('') +
        '</div>'
      : '') +
    '</div>'
  );
}
/* what the guiding lights up, by the names its beats use */
const LIT = {
  bar: '.bar',
  spins: '.spl',
  cash: '.cashv',
  down: '.chipc.on',
  box: '.slate',
  calc: '.calc',
  pay: '.payline',
  posse: '.posse',
  wheel: '.wheel,.zl .gun',
  result: '.ledger',
  card: '.tile.sel',
  gun: '.gunc',
  cham: '.cham',
  boss: '.boss',
};
const litSelector = (beat) =>
  beat.lit
    .concat(beat.show)
    .map((name) => LIT[name])
    .filter(Boolean)
    .join(',');
/* after a guided screen is drawn: the buttons this beat allows are marked, what it points at is lit, and everything else is dimmed.
   The screen's parts are the elements marked u */
function tutorialMark() {
  const beat = engine.walk.beat(state.run, ui()),
    lit = beat.lit
      .map((name) => LIT[name])
      .filter(Boolean)
      .join(','),
    show = beat.show
      .map((name) => LIT[name])
      .filter(Boolean)
      .join(','),
    now = ui();
  for (const element of app.querySelectorAll('.u')) {
    const buttons = [...element.querySelectorAll('[data-a]')];
    if (element.dataset.a) buttons.push(element);
    const ok = buttons.filter(
        (button) => !button.disabled && engine.walk.can(state.run, tapOf(button), now),
      ),
      litEls = lit
        ? [...element.querySelectorAll(lit)].concat(element.matches(lit) ? [element] : [])
        : [];
    litEls.forEach((target) => target.classList.add('tlit'));
    ok.forEach((button) => button.classList.add('tgo'));
    if (
      !ok.length &&
      !litEls.length &&
      !(show && (element.matches(show) || element.querySelector(show))) &&
      !element.classList.contains('gcard')
    )
      element.classList.add('tdim');
    else
      buttons.forEach((button) => {
        if (!ok.includes(button) && !button.closest('.tlit')) button.classList.add('tdim');
      });
  }
}
/* the panel's own button (Next, Got it) is not ready for a moment after its panel comes up: until then it is drawn as any button that cannot be tapped, then it is marked like every tap a beat allows */
function panelReady() {
  clearTimeout(state.readyTimer);
  const button = app.querySelector('.sil [data-a=ok],.sil [data-a=real]');
  if (!button) return;
  const left = state.playing ? CFG.pace.beat : CFG.pace.beat - (Date.now() - state.beatAt);
  button.disabled = left > 0;
  button.classList.toggle('tgo', left <= 0);
  if (left > 0 && !state.playing) state.readyTimer = setTimeout(panelReady, left);
}
/* Silas's panel never lies over what its beat lights, shows or asks for. It sits at the foot of its column; when something of the beat's is there (the cylinder and the landed pocket after a spin,
   the Your pouch button in the shop), it moves to the free part of the column, the lowest one that holds it, and is no taller than that part.
   Lengths set on the panel are in its own pixels: the stage is scaled (--k) and on a wide stage the panel is too (zoom) */
function panelClear() {
  const panel = app.querySelector('.sil');
  if (!panel || !guiding()) return;
  const column = panel.parentElement,
    selector = litSelector(engine.walk.beat(state.run, ui()));
  panel.style.bottom = panel.style.maxHeight = '';
  const scale = +app.style.getPropertyValue('--k') || 1,
    columnRect = column.getBoundingClientRect(),
    gap = 6 * scale;
  const keep = [...column.querySelectorAll((selector ? selector + ',' : '') + '.tgo')]
    .filter((target) => !panel.contains(target) && getComputedStyle(target).visibility !== 'hidden')
    .map((target) => target.getBoundingClientRect())
    .filter((rect) => rect.height > 0)
    .sort((a, b) => a.top - b.top);
  if (!keep.length) return;
  const bands = [];
  let top = columnRect.top;
  for (const rect of keep) {
    if (rect.top - top > gap * 2) bands.push([top, rect.top]);
    top = Math.max(top, rect.bottom);
  }
  if (columnRect.bottom - top > gap * 2) bands.push([top, columnRect.bottom]);
  if (!bands.length) return;
  const put = () => {
    const zoom = parseFloat(getComputedStyle(panel).zoom) || 1,
      height = panel.getBoundingClientRect().height,
      band =
        bands
          .slice()
          .reverse()
          .find((candidate) => candidate[1] - candidate[0] - gap * 2 >= height) ||
        bands.slice().sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
    panel.style.bottom = (columnRect.bottom - band[1] + gap) / scale / zoom + 'px';
    panel.style.maxHeight = (band[1] - band[0] - gap * 2) / scale / zoom + 'px';
  };
  put();
  fitSilas();
  put();
}
/* while a run is guided, what to tap (or what is lit) is scrolled into view in its own scrolling part. The stage is scaled, and on a wide stage so is the column, so screen pixels are divided by both */
function panelRoom() {
  if (!guiding()) return;
  const element =
      [...app.querySelectorAll('.tgo')].find((candidate) => !candidate.closest('.sil')) ||
      app.querySelector('.tlit'),
    scroller = element && element.closest('.scr');
  if (!scroller) return;
  const scale =
      (+app.style.getPropertyValue('--k') || 1) *
      (+getComputedStyle(scroller.closest('.zr,.rc') || scroller).zoom || 1),
    rect = element.getBoundingClientRect(),
    scrollerRect = scroller.getBoundingClientRect(),
    top = (rect.top - scrollerRect.top) / scale,
    bottom = (rect.bottom - scrollerRect.top) / scale;
  if (bottom > scroller.clientHeight) scroller.scrollTop += bottom - scroller.clientHeight + 8;
  else if (top < 0) scroller.scrollTop += top - 8;
}
/* the stage fills the screen: 640 by 360 scaled up or down to fit, wider or taller where the screen is (up to 1200 by 480: a phone inside an app can be over three times as wide as it is tall).
   A screen big enough to show it at over one and a half times its size (a laptop, a tablet on its side) gets a bigger stage up to that limit, not bigger words */
function fit() {
  const fitBox = document.getElementById('fit'),
    width = fitBox.clientWidth,
    height = fitBox.clientHeight;
  if (!width || !height) return;
  const baseScale = Math.min(height / 360, width / 640),
    scale = Math.min(baseScale, Math.max(1.5, height / 480, width / 1200));
  state.stageWidth = Math.min(width / scale, 1200);
  state.stageHeight = Math.min(height / scale, 480);
  app.style.setProperty('--k', scale);
  app.style.setProperty('--sw', state.stageWidth);
  app.style.setProperty('--sh', state.stageHeight);
  app.classList.toggle('wide', state.stageWidth >= 1000);
  app.classList.toggle('tall', state.stageHeight >= 440);
} /* wide: a stage with width to spare sets its words larger. tall: one with height to spare gives the shop's tiles and card more room */
addEventListener('resize', fit);
fit();
/* the stage is fitted to #fit, so it is fitted again whenever #fit changes size, and whenever the page comes back: a page opened from an iPhone's Home Screen gets its notch margins
   after it has loaded, and is handed stale sizes when it is turned or brought back from another app, with no resize sent. The page is also put back at its top: a stray scroll there leaves taps landing beside what is drawn */
function refit() {
  const scale = app.style.getPropertyValue('--k'),
    width = state.stageWidth,
    height = state.stageHeight;
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  fit();
  debugShow();
  if (
    (scale !== app.style.getPropertyValue('--k') ||
      width !== state.stageWidth ||
      height !== state.stageHeight) &&
    !state.roll &&
    !state.playing
  )
    render();
}
const refitSoon = () => [0, 120, 400, 900].forEach((delay) => setTimeout(refit, delay));
if (window.ResizeObserver) new ResizeObserver(refit).observe(document.getElementById('fit'));
['orientationchange', 'pageshow', 'focus'].forEach((eventName) =>
  addEventListener(eventName, refitSoon),
);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refitSoon();
});
if (window.visualViewport) visualViewport.addEventListener('resize', refit);
/* a fault finder, turned on and off by tapping the build number on the start screen (or ?debug in the address): a strip of what the browser says the screen is, and a dot where it says each tap landed */
try {
  state.DEBUG = /[?&]debug\b/.test(location.search) || localStorage.getItem('rb-debug') === '1';
} catch (error) {}
function debugShow() {
  let box = document.getElementById('dbg');
  if (!state.DEBUG) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'dbg';
    box.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;z-index:40;font:10px/1.25 monospace;color:#fff;background:#000c;padding:2px 6px;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(box);
  }
  const fitRect = document.getElementById('fit').getBoundingClientRect(),
    appRect = app.getBoundingClientRect(),
    viewport = window.visualViewport,
    round = (value) => Math.round(value);
  box.textContent =
    'build ' +
    BUILD +
    ' | window ' +
    innerWidth +
    'x' +
    innerHeight +
    ' | view ' +
    (viewport
      ? round(viewport.width) +
        'x' +
        round(viewport.height) +
        ' at ' +
        round(viewport.offsetLeft) +
        ',' +
        round(viewport.offsetTop) +
        ' zoom ' +
        viewport.scale.toFixed(2)
      : 'none') +
    ' | scroll ' +
    round(scrollX) +
    ',' +
    round(scrollY) +
    ' | frame ' +
    [fitRect.left, fitRect.top, fitRect.right, fitRect.bottom].map(round).join(',') +
    ' | stage ' +
    [appRect.left, appRect.top, appRect.right, appRect.bottom].map(round).join(',') +
    ' (' +
    round(state.stageWidth) +
    'x' +
    round(state.stageHeight) +
    ')' +
    ' | ' +
    (navigator.standalone ? 'home screen' : 'browser') +
    (state.roll ? ' | rolling' : '') +
    (state.playing ? ' | tally' : '') +
    (state.debugTap ? ' | tap ' + state.debugTap : '');
}
function debugDot(x, y, color) {
  const dotEl = document.createElement('i');
  dotEl.style.cssText =
    'position:fixed;z-index:41;width:14px;height:14px;margin:-7px;border-radius:50%;pointer-events:none;border:2px solid #fff;background:' +
    color +
    ';left:' +
    x +
    'px;top:' +
    y +
    'px';
  document.body.appendChild(dotEl);
  setTimeout(() => dotEl.remove(), 1200);
}
addEventListener(
  'touchstart',
  (event) => {
    if (!state.DEBUG) return;
    const touch = event.touches[0];
    debugDot(touch.clientX, touch.clientY, '#e33');
  },
  { passive: true, capture: true },
);
addEventListener(
  'click',
  (event) => {
    if (!state.DEBUG) return;
    const button = event.target.closest && event.target.closest('[data-a]');
    debugDot(event.clientX, event.clientY, '#3c6');
    state.debugTap =
      Math.round(event.clientX) +
      ',' +
      Math.round(event.clientY) +
      ' on ' +
      (button ? button.dataset.a : event.target.tagName.toLowerCase());
    setTimeout(debugShow, 0);
  },
  true,
);
function startScreen() {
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
function floorScreen() {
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
/* One ball of a spin, as the rows of the slate: where it stopped, each chip's win or loss, each bonus Score, each thing that changed the Mult, what was added after Mult, and the sum.
   A Posseman's row carries its name; one done a second time by a copier says so.
   Every row is also a step of the tally (data-st, counted in stepCounter.k across the balls), in the order the engine applied it. A step carries what the counters read once it has fired
   (data-s the Score so far, data-m the Mult so far, data-t the total once Score has met Mult) and the thing on screen that pops with it (data-pop: 'pk' and the ball for its pocket, 'slot', 'cash', 'p' and a place in the posse).
   Mult the way the engine works it out: everything added is added up, then the slot's multipliers (they add to each other), then the Possemen's (they multiply), then a boss cap */
function ballHTML(ball, ballIndex, ballCount, stepCounter) {
  const color = ball.pocket.red ? 'red' : engine.isZero(ball.pocket.num) ? 'green' : 'black',
    hit = ball.hits.length > 0,
    roundTo2 = (value) => +(+value).toFixed(2);
  let score = 0,
    mult = CFG.chamber.baseMult,
    total = null,
    add = 0,
    times = 1,
    posseTimes = 1;
  const at = (pop, after) =>
    ' data-st="' +
    stepCounter.k++ +
    '" data-s="' +
    score +
    '" data-m="' +
    mult +
    '"' +
    (total == null ? '' : ' data-t="' + total + '"') +
    (after ? ' data-aft="1"' : '') +
    (pop ? ' data-pop="' + pop + '"' : '');
  const row = (icon, left, right, pop, after) =>
    '<div class="it st"' +
    at(pop, after) +
    '>' +
    icon +
    '<div>' +
    left +
    '</div><b>' +
    right +
    '</b></div>';
  const iconTag = (className, tint) =>
      '<i class="ic ' + className + '" style="--c:' + tint + '"></i>',
    chipIcon = (hitChip) => '<i class="ic chip" style="' + chipVar(hitChip.type) + '"></i>',
    modIcon = (effect) => iconTag('', modColor(effect.mod)),
    posseIcon = (effect) => iconTag('pst', rarityColor(CFG.posse[effect.id].rarity));
  const multRow = (icon, left, amount, pop) => {
      add += amount;
      mult = roundTo2(add);
      return row(icon, left, '<span class="m">+' + amount + ' Mult</span>', pop);
    },
    posseName = (effect) =>
      effect.copy ? engine.say.copied(effect.id) : CFG.posse[effect.id].name;
  /* a Posseman's place in the posse as it is now (one that left has none) */
  const place = (effect) =>
      last.left.some((gone) => gone.k === effect.k)
        ? ''
        : 'p' + (effect.k - last.left.filter((gone) => gone.k < effect.k).length),
    last = state.run.last,
    pocketKey = 'pk' + ballIndex;
  let html =
    '<div class="lb"><div class="bh st"' +
    at(pocketKey) +
    '>' +
    pocketTile(ball.pocket) +
    '<small>' +
    (ballCount > 1 ? 'Ball ' + (ballIndex + 1) + ': ' : '') +
    (ball.missed.length
      ? (ballCount > 1 ? 'bounces' : 'The ball bounces') +
        ' off ' +
        engine.andJoin(ball.missed) +
        " (doesn't count) and lands on "
      : ballCount > 1
        ? 'lands on '
        : 'The ball lands on ') +
    color +
    ' ' +
    ball.pocket.num +
    '.</small></div>';
  if (hit)
    ball.hits.forEach((hitChip) => {
      score += hitChip.chips;
      html += row(
        chipIcon(hitChip),
        engine.betName(hitChip.type, hitChip.where) + ' wins',
        '<span class="c">+' + hitChip.chips + '</span>',
      );
    });
  else html += '<div class="bad st"' + at() + '>None of your chips cover it.</div>';
  const extra = ball.posseScore > 0;
  if (hit || ball.total || extra)
    ball.misses.forEach((missChip) => {
      score += missChip.chips;
      html += row(
        chipIcon(missChip),
        engine.betName(missChip.type, missChip.where) + ' loses',
        '<span class="bad">' + -missChip.chips + '</span>',
      );
    });
  if (ball.pocketChips) {
    score += ball.pocketChips;
    html += row(
      iconTag('', kindColor('chips')),
      CFG.kinds.chips.name + ' pocket',
      '<span class="c">+' + ball.pocketChips + '</span>',
      pocketKey,
    );
  }
  ball.slotBy
    .filter((effect) => effect.chips)
    .forEach((effect) => {
      score += effect.chips;
      html += row(
        modIcon(effect),
        CFG.mods[effect.mod].name + ' modifier',
        '<span class="c">+' + effect.chips + '</span>',
        'slot',
      );
    });
  ball.posseBy
    .filter((effect) => effect.score)
    .forEach((effect) => {
      score += effect.score;
      html += row(
        posseIcon(effect),
        posseName(effect),
        '<span class="c">+' + effect.score + '</span>',
        place(effect),
      );
    });
  if (ball.floorBy) {
    score = ball.chips;
    const floorIndex = state.run.posse.findIndex((posseman) => posseman.id === ball.floorBy);
    html += row(
      iconTag('pst', rarityColor(CFG.posse[ball.floorBy].rarity)),
      CFG.posse[ball.floorBy].name,
      '<span class="c">' + engine.say.atLeast(ball.chips) + '</span>',
      floorIndex < 0 ? '' : 'p' + floorIndex,
    );
  }
  score = ball.chips;
  if (!ball.total) {
    mult = ball.mult;
    total = ball.total;
    return (
      html +
      (hit || extra
        ? '<div class="bad st"' + at() + '>' + engine.say.noNet(hit) + '</div>'
        : '<i class="st"' + at() + '></i>') +
      '</div>'
    );
  }
  if (ball.chips > 0) {
    add = ball.slotMult;
    mult = roundTo2(add);
    html += row(
      '<i class="ic" style="--c:#51535e;box-shadow:0 0 0 1px #000,inset 0 0 0 2px var(--brass2)"></i>',
      'Slot ' + (ball.slot + 1) + ' fires',
      '<span class="m">x' + ball.slotMult + '</span>',
      'slot',
    );
    if (ball.pocketMult)
      html += multRow(
        iconTag('', kindColor('mult')),
        CFG.kinds.mult.name + ' pocket',
        ball.pocketMult,
        pocketKey,
      );
    ball.combos.forEach((combo) => {
      html += multRow(
        iconTag('dia', CFG.combos[combo.id].color),
        CFG.combos[combo.id].name,
        combo.mult,
      );
    });
    if (ball.abilityMult)
      html += multRow(iconTag('', kindColor('mult')), 'Chip abilities', ball.abilityMult);
    if (ball.heroMult)
      html += multRow('<i class="ic star"></i>', CFG.chars[state.run.char].name, ball.heroMult);
    ball.posseBy
      .filter((effect) => effect.mult)
      .forEach((effect) => {
        html += multRow(posseIcon(effect), posseName(effect), effect.mult, place(effect));
      });
    ball.slotBy
      .filter((effect) => effect.times !== 1)
      .forEach((effect) => {
        times += effect.times - 1;
        mult = roundTo2(add * times * posseTimes);
        html += row(
          modIcon(effect),
          CFG.mods[effect.mod].name + ' modifier',
          '<span class="m">Mult x' + effect.times + '</span>',
          'slot',
        );
      });
    ball.posseBy
      .filter((effect) => effect.times !== 1)
      .forEach((effect) => {
        posseTimes *= effect.times;
        mult = roundTo2(add * times * posseTimes);
        html += row(
          posseIcon(effect),
          posseName(effect),
          '<span class="m">Mult x' + effect.times + '</span>',
          place(effect),
        );
      });
    if (ball.cap != null) {
      mult = ball.cap;
      html += row(
        '<i class="ic sk"></i>',
        'Boss rule',
        '<span class="bad">Mult capped at ' + ball.cap + '</span>',
      );
    }
  }
  /* Score meets Mult: the total shows, then what is added after Mult goes on top of it */
  mult = ball.mult;
  total = ball.total - ball.after;
  html += '<i class="st"' + at() + '></i>';
  ball.posseBy
    .filter((effect) => effect.after)
    .forEach((effect) => {
      total += effect.after;
      html += row(
        posseIcon(effect),
        posseName(effect),
        '<span class="gold">+' + effect.after + ' after Mult</span>',
        place(effect),
        1,
      );
    });
  total = ball.total;
  const cash = [
    ball.pocketCash
      ? [CFG.kinds.cash.name + ' pocket', ball.pocketCash, iconTag('', kindColor('cash'))]
      : null,
  ]
    .concat(
      ball.slotBy
        .filter((effect) => effect.cash)
        .map((effect) => [CFG.mods[effect.mod].name + ' modifier', effect.cash, modIcon(effect)]),
      [
        ball.abilityCash
          ? ['Chip abilities', ball.abilityCash, iconTag('', kindColor('cash'))]
          : null,
      ],
    )
    .filter(Boolean);
  html += cash
    .map((entry) =>
      row(
        entry[2],
        entry[0],
        '<span class="k-cash">+$' + entry[1] + '</span>',
        'cash',
        ball.after ? 1 : 0,
      ),
    )
    .join('');
  return (
    html +
    (ballCount > 1
      ? '<div class="it st"' +
        at('', ball.after ? 1 : 0) +
        '><div></div><b>' +
        calcLine(ball) +
        ' = <span class="gold">' +
        formatNumber(ball.total) +
        '</span></b></div>'
      : '') +
    '</div>'
  );
}
/* a ball's sum: Score x Mult, plus what was added after Mult */
const calcLine = (ball) =>
  '<span class="c">' +
  ball.chips +
  ' Score</span> x <span class="m">' +
  ball.mult +
  ' Mult</span>' +
  (ball.after ? ' + <span class="gold">' + ball.after + '</span>' : '');
/* the same sum as the two counters under the slate: Score and Mult run while the tally plays, then the total shows */
const calcRun = (ball) =>
  '<span class="c"><b class="vs">' +
  ball.chips +
  '</b> Score</span> x <span class="m"><b class="vm">' +
  ball.mult +
  '</b> Mult</span><span class="tl">' +
  (ball.after ? '<span class="aft"> + <span class="gold">' + ball.after + '</span></span>' : '') +
  ' <span class="eq">= <span class="t">' +
  formatNumber(ball.total) +
  '</span></span></span>';
/* what each Posseman added over the balls of a spin, as short words, by its place in the posse as it is now (one that left the posse has no place) */
function gaveNow(result) {
  const sumBy = {};
  result.balls.forEach((ball) =>
    ball.posseBy.forEach((effect) => {
      const total = (sumBy[effect.k] = sumBy[effect.k] || {
        score: 0,
        mult: 0,
        times: 1,
        after: 0,
      });
      total.score += effect.score;
      total.mult += effect.mult;
      total.after += effect.after;
      total.times = Math.max(total.times, effect.times);
    }),
  );
  const out = {};
  Object.keys(sumBy).forEach((position) => {
    if (result.left.some((gone) => gone.k === +position)) return;
    out[+position - result.left.filter((gone) => gone.k < +position).length] = engine.say.gave(
      sumBy[position],
    );
  });
  return out;
}
/* after a spin, at Silas's table: your posse on the wall, the slate with every row of the tally, the chamber on the felt with the slot that fired at the top, the counters and the way on */
function resultScreen() {
  const result = state.run.last,
    done = state.run.score >= engine.target(state.run),
    ballCount = result.balls.length,
    firstBall = result.balls[0],
    stepCounter = { k: 0 };
  let html = result.balls
    .map((ball, ballIndex) => ballHTML(ball, ballIndex, ballCount, stepCounter))
    .join('');
  if (result.locked) html += '<p class="hint bad">' + engine.say.lockedBy(result.locked) + '</p>';
  if (result.kept) html += '<p class="hint gold">' + engine.say.kept(result.kept) + '</p>';
  if (result.back) html += '<p class="hint gold">' + engine.say.back(result.back) + '</p>';
  if (result.left.length)
    html += '<p class="hint bad">' + engine.say.left(result.left.map((gone) => gone.id)) + '</p>';
  const sum =
    ballCount === 1
      ? '<div class="calc u"><span>' + calcRun(firstBall) + '</span></div>'
      : '<div class="calc multi u"><span><span class="run">' +
        calcRun(result.balls[ballCount - 1]) +
        '</span><span class="fin">This spin: <span class="t">' +
        formatNumber(result.total) +
        '</span></span></span></div>';
  return {
    k: 'scn',
    cls: 'res',
    l:
      '<div class="gun">' +
      cylinderHTML(null, result.slot, {
        fired: true,
        flat: !!(result.boss && engine.BOSSES[result.boss].flat),
      }) +
      '<div class="land' +
      (ballCount > 2 ? ' many' : '') +
      '">' +
      result.balls
        .map((ball) =>
          pocketTile(
            ball.pocket,
            pocketKinds(ball.pocket).length ? '<small>' + kindLabel(ball.pocket) + '</small>' : '',
          ),
        )
        .join('') +
      '</div></div>',
    top: posseRow({ gave: gaveNow(result) }),
    r: posseCard() + '<div class="slate ledger u">' + html + '</div>',
    foot:
      sum +
      '<button class="b big u" data-a="next">' +
      (done
        ? state.run.round >= engine.roundsInRun()
          ? 'Target reached. See your win'
          : 'Target reached. Go to the shop'
        : state.run.spinsLeft
          ? 'Next spin'
          : 'Out of spins. See results') +
      '</button>',
  };
}
/* Play the tally: each step in turn shows its row, pops the thing that fired and moves the counters; then the total goes into the bar.
   The screen is already drawn finished; this hides it, replays it, and leaves it exactly as drawn. It runs on timers, about half a second a step (CFG.pace.tally),
   faster when there are many so the whole thing stays near six seconds. A tap anywhere ends it at once (playing.finish) */
function playTally() {
  const root = app.querySelector('.res');
  if (!root) return;
  const steps = [...root.querySelectorAll('[data-st]')],
    stepCount = steps.length,
    result = state.run.last,
    target = engine.target(state.run),
    scoreBefore = state.run.score - result.total;
  const calc = root.querySelector('.calc'),
    scoreValue = calc.querySelector('.vs'),
    multValue = calc.querySelector('.vm'),
    totalLine = calc.querySelector('.tl'),
    totalValue = totalLine.querySelector('.t'),
    afterEl = calc.querySelector('.aft');
  const top = app.querySelector('.top'),
    scoreBox = top.querySelector('.scw'),
    cashB = top.querySelector('.cashv b'),
    scroller = root.querySelector('.zr .scr');
  const final = {
      s: scoreValue.textContent,
      m: multValue.textContent,
      t: totalValue.textContent,
      scw: scoreBox.innerHTML,
      cash: cashB.textContent,
    },
    pace = CFG.pace.tally,
    duration = Math.max(pace.min, Math.min(pace.max, pace.whole / (stepCount + 1)));
  const tallyRun = (state.playing = { i: 0, timers: [], ghost: null, finish });
  const later = (action, delay) =>
    tallyRun.timers.push(
      setTimeout(() => {
        if (state.playing === tallyRun) action();
      }, delay),
    );
  const again = (element, className) => {
    if (!element) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  };
  /* a counter runs from what it reads to its new value in a few quick ticks */
  const countUp = (element, to) => {
    const from = +element.textContent;
    if (isNaN(from) || from === +to) {
      element.textContent = to;
      return;
    }
    again(element, 'bumpv');
    [0.4, 0.75].forEach((fraction, index) =>
      later(
        () => {
          element.textContent = Math.round(from + (to - from) * fraction);
        },
        duration * 0.18 * (index + 1),
      ),
    );
    later(() => {
      element.textContent = to;
    }, duration * 0.54);
  };
  let cash = state.run.cash - result.cash;
  root.classList.add('play');
  app.dataset.playing = '1';
  scoreBox.innerHTML =
    '<span class="sclab">' + CFG.kinds.chips.name + '</span>' + barIn(scoreBefore, target);
  cashB.textContent = '$' + cash;
  scoreValue.textContent = 0;
  multValue.textContent = CFG.chamber.baseMult;
  const lands = root.querySelectorAll('.land .ptile');
  function fire(element) {
    element.classList.add('shown');
    const data = element.dataset,
      pop = data.pop || '';
    if (element.classList.contains('bh') && +data.st > 0) {
      scoreValue.textContent = 0;
      multValue.textContent = data.m;
      totalLine.classList.remove('on');
      if (afterEl) afterEl.classList.remove('on');
    } /* the next ball starts over */
    countUp(scoreValue, data.s);
    countUp(multValue, data.m);
    if (data.t != null) {
      if (!totalLine.classList.contains('on')) {
        totalLine.classList.add('on');
        totalValue.textContent = formatNumber(+data.t);
        again(totalValue, 'bumpv');
      } else if (totalValue.textContent !== formatNumber(+data.t)) {
        totalValue.textContent = formatNumber(+data.t);
        again(totalValue, 'bumpv');
      }
      if (data.aft && afterEl) afterEl.classList.add('on');
    }
    if (pop === 'slot') again(root.querySelector('.gun .slot.up'), 'pop');
    else if (pop === 'cash') {
      const cashEl = element.querySelector('.k-cash');
      cash += cashEl ? +cashEl.textContent.replace(/\D/g, '') : 0;
      cashB.textContent = '$' + cash;
      again(top.querySelector('.cashv'), 'bump');
    } else if (pop[0] === 'p' && pop[1] === 'k') {
      const index = +pop.slice(2);
      again(root.querySelectorAll('.bh .ptile')[index], 'pop');
      if (lands[index]) {
        lands[index].classList.add('shown');
        again(lands[index], 'pop');
      }
    } else if (pop[0] === 'p') {
      const possemanEl = root.querySelector('.pm[data-k="' + pop.slice(1) + '"]');
      if (possemanEl) {
        possemanEl.classList.add('popd');
        again(possemanEl, 'pop');
      }
    }
    again(element.querySelector('.ic'), 'pop');
    if (scroller && element.offsetParent) {
      const bottom = element.offsetTop + element.offsetHeight + 6;
      if (bottom > scroller.scrollTop + scroller.clientHeight)
        scroller.scrollTop = bottom - scroller.clientHeight;
    }
  }
  function step() {
    if (tallyRun.i >= stepCount) {
      bank();
      return;
    }
    fire(steps[tallyRun.i++]);
    later(step, duration);
  }
  /* the total leaves the counters for the bar, and the bar fills */
  function bank() {
    scoreValue.textContent = final.s;
    multValue.textContent = final.m;
    totalValue.textContent = final.t;
    totalLine.classList.add('on');
    if (afterEl) afterEl.classList.add('on');
    root.classList.remove('play');
    const from = (root.querySelector('.calc .fin .t') || totalValue).getBoundingClientRect(),
      barRect = top.querySelector('.bar').getBoundingClientRect(),
      scale = +app.style.getPropertyValue('--k') || 1;
    if (!result.total || !from.width) {
      finish();
      return;
    }
    const ghost = (tallyRun.ghost = document.createElement('div'));
    ghost.className = 'ghost';
    ghost.textContent = '+' + formatNumber(result.total);
    ghost.style.fontSize = 24 * scale + 'px';
    ghost.style.transform = 'translate(' + from.left + 'px,' + from.top + 'px)';
    document.body.appendChild(ghost);
    void ghost.offsetWidth;
    ghost.style.transform =
      'translate(' +
      (barRect.left + barRect.width / 2 - from.width / 2) +
      'px,' +
      (barRect.top - 2 * scale) +
      'px) scale(.6)';
    ghost.style.opacity = '.4';
    later(finish, 430);
  }
  function finish() {
    if (state.playing !== tallyRun) return;
    state.playing = null;
    state.beatAt = Date.now();
    panelReady();
    tallyRun.timers.forEach(clearTimeout);
    if (tallyRun.ghost) tallyRun.ghost.remove();
    root.classList.remove('play');
    scoreValue.textContent = final.s;
    multValue.textContent = final.m;
    totalValue.textContent = final.t;
    totalLine.classList.add('on');
    if (afterEl) afterEl.classList.add('on');
    cashB.textContent = final.cash;
    const was = scoreBox.querySelector('.bar i');
    scoreBox.innerHTML = final.scw;
    const barEl = scoreBox.querySelector('.bar'),
      fill = barEl.querySelector('i'),
      percent = barEl.style.getPropertyValue('--p');
    if (result.total && was) {
      barEl.style.setProperty('--p', Math.min(1, scoreBefore / target));
      void fill.offsetWidth;
      barEl.style.setProperty('--p', percent);
      again(barEl, 'bump');
      if (state.run.score >= target && scoreBefore < target)
        again(scoreBox.querySelector('.tgt'), 'bump');
    }
    delete app.dataset.playing;
  }
  later(step, calm() ? 0 : 180);
}
/* the table: the wheel on the felt, and over it the slot that fires on this spin; beside it your posse, the boss rule, and the slate of what this spin can score; your hand and Spin on the near rail.
   Picking a spot for a chip takes the slate's place until it is done. A Posseman's card, the whole chamber and a folded boss rule are read over the wheel (options.over), so the column beside it stays as it is.
   A stage with room for it keeps the cylinder beside the slate as well (big). So does any stage for the tutorial beat that lights the cylinder (nothing is bet in that beat).
   A beat that only keeps the cylinder in view (the spin after it) keeps it where the stage is wide enough for the slate and the spot picker beside it (roomy); there it stays beside the picker too.
   On a narrower stage the table has its usual layout and the chamber strip above it shows the slot */
function placeScreen() {
  const placedCount = state.run.placed.length,
    act = engine.canAct(state.run),
    balls = engine.ballsOf(state.run, state.run.slot),
    fate = state.run.fate.slice(0, balls),
    flat = !!(engine.bossNow(state.run) && engine.BOSSES[engine.bossNow(state.run)].flat);
  const openRow =
      state.outcomeRow == null ||
      !(placedCount || state.run.held.some((heldBet) => !heldBet.locked))
        ? null
        : state.outcomeRow.split(':'),
    lit = openRow
      ? (engine.outcomes(state.run, state.run.placed, 4, +openRow[0])[+openRow[1]] || {}).pockets
      : null;
  const wheelBox =
    '<div class="wbox">' +
    wheelSVG({
      bets: betsNow(),
      combos: engine.combosAt(state.run),
      fate,
      land: lit || undefined,
      hub2: balls > 1 ? balls + ' balls' : '',
    }) +
    '</div>' +
    (fate.length ? '<p class="hint gold">' + engine.say.fate(fate.length) + '</p>' : '');
  const pick = state.selected != null && state.run.hand.some((chip) => chip.id === state.selected),
    guideBeat = guiding() ? engine.walk.beat(state.run, ui()) : null,
    roomy = state.stageWidth >= 760,
    shown =
      !!guideBeat && (guideBeat.lit.includes('gun') || (roomy && guideBeat.show.includes('gun'))),
    big = (state.stageHeight >= 440 && roomy) || shown,
    cham = state.chamberOpen;
  const key =
      state.posseOpen != null && state.run.posse[state.posseOpen]
        ? 'p'
        : state.bossOpen && engine.isBossRound(state.run.round)
          ? 'b'
          : cham
            ? 'c'
            : null,
    fresh = key !== state.overlayKey;
  state.overlayKey = key;
  const slate =
    '<div class="slate u" data-sk="s">' +
    (act === 'slot'
      ? '<p class="hint gold" style="margin-top:0">' + engine.say.actSlot() + '</p>'
      : '') +
    (placedCount || state.run.held.some((heldBet) => !heldBet.locked)
      ? outcomeBox()
      : '<p class="msg">' + engine.say.tapChip() + '</p>') +
    heldHTML() +
    comboStrip() +
    '<p class="hint" style="margin-bottom:0">Tap a chip you placed to take it back.</p></div>';
  return {
    k: 'tbl',
    cls: 'bet' + (pick ? ' pick' : '') + (engine.isBossRound(state.run.round) ? ' bossr' : ''),
    head: chamberLine({ act, flat, open: key === 'c' }),
    l: wheelBox,
    over:
      key === 'p'
        ? posseCard(fresh)
        : key === 'b'
          ? bossLine(true, fresh)
          : key === 'c'
            ? chamberCard(act, fresh)
            : '',
    r:
      '<div class="ctx">' +
      posseRow() +
      bossLine() +
      '</div><div class="work">' +
      (pick && !shown
        ? picker()
        : '<div class="plan">' +
          (big
            ? '<div class="gunc u">' +
              cylinderHTML(act === 'slot' ? 'act' : null, null, { turn: state.turned }) +
              '</div>'
            : '') +
          '<div class="pcol">' +
          (pick ? picker() : slate) +
          '</div></div>') +
      '</div>',
    foot:
      '<div class="fh">' +
      handHTML() +
      '<button class="b big u" data-a="spin"' +
      (placedCount || state.run.held.length ? '' : ' disabled') +
      '>Spin</button></div>',
  };
}
/* the shop, in the saloon. Silas on the left with your chamber and the note about what comes next under him; the shelves fill the right, every offer a card;
   along the bottom your posse, the way in to your pouch and your wheel, and the way on. The round's pay is the slip on the top rail, beside your cash.
   A buying step, your chamber, your pouch or your wheel opens in the whole right side with its way back; a Posseman's card opens in the shelves' place */
function shopScreen() {
  const cleared = state.run.cleared,
    nextRound = state.run.round + 1,
    nextFloor = engine.floorOf(nextRound),
    bossIn = nextFloor * (CFG.house.rounds + 1) - nextRound,
    newFloor = nextFloor !== engine.floorOf(state.run.round);
  if (!state.buying && engine.opened(state.run) >= 0)
    state.buying = { i: engine.opened(state.run), a: {} };
  if (state.buying) state.own = null;
  if (state.buying || (state.card != null && !state.run.offers[state.card])) state.card = null;
  const guideBeat = guiding() ? engine.walk.beat(state.run, ui()) : null;
  const open = state.moving || state.own === 'chamber';
  const under =
    '<div class="under"><button class="chb u" data-a="own" data-v="chamber" aria-label="Your chamber">' +
    cylinderHTML() +
    '</button>' +
    '<div class="ownb u">' +
    ['chamber', 'pouch', 'wheel']
      .map(
        (name) =>
          '<button class="b' +
          ((name === 'chamber' ? open : state.own === name) ? ' on' : '') +
          '" data-a="own" data-v="' +
          name +
          '"><span>Your ' +
          name +
          '</span></button>',
      )
      .join('') +
    '</div>' +
    '<div class="note paper u"><small class="bh">' +
    engine.say
      .bossAhead(bossIn)
      .split(' · ')
      .map((part, j) => (j ? '<i>' + part + '</i>' : part))
      .join(' ') +
    '</small><p>' +
    engine.bossText(engine.bossOf(state.run, nextFloor)) +
    '</p></div></div>';
  if (guideBeat && guideBeat.card)
    return { k: 'scn', cls: 'shp pick', l: under, r: guideCard(guideBeat.card) };
  if (state.buying) return { k: 'scn', cls: 'shp pick', l: under, r: pickerShop() };
  if (open) return { k: 'scn', cls: 'shp', l: under, r: chamberPanel() };
  if (state.own)
    return {
      k: 'scn',
      cls: 'shp',
      l: under,
      r: state.own === 'pouch' ? pouchPanel() : wheelPanel(),
    };
  const posseman = state.posseOpen != null && state.run.posse[state.posseOpen];
  const band =
    '<div class="band"><div class="pz u">' +
    posseRow({
      slots: true,
      cap:
        '<small>' +
        engine.say.posseTitle(state.run) +
        '</small><span class="hint">' +
        (state.run.posse.length ? engine.say.posseOrder() : engine.say.posseEmpty()) +
        '</span>',
    }) +
    (state.run.posse.length >= CFG.posseMax
      ? '<small class="ptab">' + engine.say.posseTitle(state.run) + '</small>'
      : '') +
    '</div>' +
    '<button class="b big u" data-a="round">' +
    (newFloor ? 'On to floor ' + nextFloor : 'Start round ' + nextRound) +
    '</button></div>';
  return {
    k: 'scn',
    cls: 'shp',
    l: under,
    r: posseman
      ? '<div class="seat own cardp u"><div class="oh">' +
        backBtn() +
        '</div>' +
        posseCard() +
        '</div>'
      : '<div class="shop2' +
        (state.run.posse.length >= CFG.posseMax ? ' full' : '') +
        '">' +
        shelfHTML() +
        counterHTML() +
        '</div>',
    foot: band,
  };
}
function overScreen() {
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
/* the rail across the top: the round, the Score gauge while there is a target to fill, spins left (a cartridge each) and cash. In the shop the round's pay is a slip on the rail, beside the cash it added to, and the next target has a plate of its own */
function topStrip() {
  const showBar =
      state.roll ||
      state.run.phase === 'place' ||
      state.run.phase === 'result' ||
      (state.run.phase === 'over' && state.run.over !== 'won'),
    boss = engine.isBossRound(state.run.round),
    left = state.roll ? state.roll.spins : state.run.spinsLeft;
  return (
    '<div class="top u' +
    (state.run.phase === 'shop' ? ' shp' : '') +
    '"><span class="rnd' +
    (boss ? ' boss' : '') +
    '">' +
    (boss ? '<b class="bad">Boss</b> · round' : 'Round') +
    ' <b>' +
    state.run.round +
    '</b> of ' +
    engine.roundsInRun() +
    '</span>' +
    (showBar
      ? '<span class="scw"><span class="sclab">' +
        CFG.kinds.chips.name +
        '</span>' +
        bar() +
        '</span>'
      : state.run.phase === 'shop'
        ? '<span class="payline paper">' +
          (state.run.cleared.boss
            ? 'Boss beaten'
            : 'Round ' + state.run.cleared.round + ' cleared') +
          ' with ' +
          formatNumber(state.run.cleared.score) +
          ' (target ' +
          formatNumber(state.run.cleared.target) +
          '). ' +
          engine.say.clearedPay(state.run.cleared) +
          (state.run.cleared.off ? ' ' + engine.say.bossOff(state.run.cleared.off) : '') +
          '</span><span class="nxt">Next target: <b>' +
          formatNumber(
            engine.floorOf(state.run.round + 1) !== engine.floorOf(state.run.round)
              ? engine.targetOf(state.run.round + 1, state.run.challenge)
              : engine.targetFor(state.run, state.run.round + 1),
          ) +
          '</b></span>'
        : '<span class="sp"></span>') +
    (state.run.phase === 'shop' || state.run.phase === 'floor' || state.run.phase === 'over'
      ? ''
      : '<span class="spl"><span>Spins left <b>' +
        left +
        '</b></span><span class="bul">' +
        Array.from(
          { length: Math.max(CFG.spins, left) },
          (unused, i) => '<i' + (i < left ? '' : ' class="x"') + '></i>',
        ).join('') +
        '</span></span>') +
    '<span class="cashv"><i class="coin"></i><span>Cash <b>$' +
    (state.roll ? state.roll.cash : state.run.cash) +
    '</b></span></span></div>'
  );
}
/* a screen under the rail. options.k 'tbl': the table, with the wheel (options.l) on the left, the rest (options.r) on the right and the near rail (options.foot) under it.
   options.k 'scn': the saloon behind everything, Silas's side on the left (options.l), then options.m when there is a middle part, then options.top pinned over options.r, and options.foot under it.
   panel: Silas's panel (a beat of the tutorial's guided floor), on the left over the wheel or under Silas */
function view(options, panel) {
  if (options.k === 'tbl')
    return (
      '<div class="view tbl' +
      (options.cls ? ' ' + options.cls : '') +
      '"><div class="lc">' +
      (options.head || '') +
      '<div class="wz"><div class="whl u">' +
      options.l +
      '</div>' +
      (options.over
        ? '<div class="ovl' + (panel ? ' hp' : '') + '" data-a="shut">' + options.over + '</div>'
        : '') +
      '</div>' +
      (panel || '') +
      '</div><div class="rc"><div class="scr main" data-sk="r">' +
      options.r +
      '</div>' +
      (options.foot != null ? '<div class="foot rail">' + options.foot + '</div>' : '') +
      '</div></div>'
    );
  return (
    '<div class="view scn ' +
    (options.cls || '') +
    (panel ? ' wp' : '') +
    '">' +
    sceneSVG() +
    '<div class="zl">' +
    (options.l || '') +
    (panel || '') +
    '</div>' +
    (options.m
      ? '<div class="zm"><div class="scr" data-sk="m">' + options.m + '</div></div>'
      : '') +
    '<div class="zr">' +
    (options.top || '') +
    '<div class="scr" data-sk="r">' +
    (options.r || '') +
    '</div>' +
    (options.foot ? '<div class="foot">' + options.foot + '</div>' : '') +
    '</div></div>'
  );
}
/* the ball rolling: the wheel with its ball and over it the slot that is firing, in words; the chamber with that slot at the top; and the posse as it was */
const rollScreen = () => ({
  k: 'tbl',
  head: chamberLine({ slot: state.roll.slot, flat: state.roll.flat }),
  l:
    '<div class="wbox">' +
    wheelSVG({
      wheel: state.roll.wheel,
      bets: state.roll.placed,
      fate: state.roll.fate,
      balls: state.roll.ends,
    }) +
    '</div>',
  r:
    posseRow({ ids: state.roll.crew, bare: true }) +
    '<div class="plan"><div class="gunc">' +
    cylinderHTML(null, state.roll.slot, { fired: true, fire: true, flat: state.roll.flat }) +
    '</div><div class="pcol"><div class="slate"><p class="msg">The ball is rolling.</p></div></div></div>',
  foot:
    '<div class="fh"><div class="hand" style="grid-template-columns:repeat(' +
    Math.max(state.roll.placed.length, CFG.hand) +
    ',1fr)">' +
    state.roll.placed
      .map(
        (bet) =>
          '<div class="chipc on" style="' +
          chipVar(bet.type) +
          '"><i class="tok"></i><b>' +
          CFG.types[bet.type].name +
          '</b><span class="w">' +
          engine.spotName(bet.type, bet.where) +
          '</span></div>',
      )
      .join('') +
    '</div><button class="b big" disabled>Spin</button></div>',
});
/* each scrolling part keeps its place from one draw to the next while the screen stays the same; a chip just picked starts its spots from the top */
function render() {
  keep();
  const key =
      (state.run ? state.run.phase : '') +
      (guiding() ? 't' : '') +
      (state.buying ? 'b' : '') +
      (state.moving ? 'm' : '') +
      (state.own || '') +
      (state.roll ? 'r' : ''),
    was = {};
  if (key === state.screenKey)
    app.querySelectorAll('[data-sk]').forEach((scrolled) => {
      was[scrolled.dataset.sk] = scrolled.scrollTop;
    });
  if (state.selected != null && state.selected !== state.selWas) {
    delete was.r;
    delete was.p;
  }
  state.selWas = state.selected;
  state.screenKey = key;
  if (!state.run) app.innerHTML = view(state.profile.tut.offered ? startScreen() : offerScreen());
  else if (state.roll) app.innerHTML = topStrip() + view(rollScreen());
  else {
    app.innerHTML =
      topStrip() +
      view(
        state.run.phase === 'floor'
          ? floorScreen()
          : state.run.phase === 'place'
            ? placeScreen()
            : state.run.phase === 'result'
              ? resultScreen()
              : state.run.phase === 'shop'
                ? shopScreen()
                : overScreen(),
        guiding() ? walkPanel() : '',
      );
    const play = state.tally && state.run.phase === 'result' && !calm();
    state.tally = false;
    state.turned = false;
    if (guiding()) tutorialMark();
    if (play) playTally();
  }
  app.querySelectorAll('[data-sk]').forEach((scrolled) => {
    if (was[scrolled.dataset.sk]) scrolled.scrollTop = was[scrolled.dataset.sk];
  });
  if (guiding()) {
    if (state.run.tutorial.at !== state.beatKey) {
      state.beatKey = state.run.tutorial.at;
      state.beatAt = Date.now();
    }
  } else state.beatKey = null;
  panelReady();
  fitNames();
  fitShop();
  fitSilas();
  fitTable();
  panelClear();
  fitLedger();
  const openCard = app.querySelector('.scr .pcard'),
    scroller = openCard && openCard.closest('.scr');
  if (scroller) {
    const bottom = openCard.offsetTop + openCard.offsetHeight + 8;
    if (bottom > scroller.scrollTop + scroller.clientHeight)
      scroller.scrollTop = bottom - scroller.clientHeight;
  } /* an open Posseman's card is scrolled into view */
  panelRoom();
}
/* The spin, shown: the wheel turns one way and slows; the ball runs the track the other way, loses speed, spirals in, hops once and settles in the pocket the engine chose, then rides the wheel as it coasts to rest.
   A ball that bounced off a pocket (a miss the slot rolled again) settles there first, then hops out and rolls on to the next. Several balls run together and land one after another.
   The engine has already decided all of it (result); this only shows it. Where everything is at a moment comes from the time since the start, so one loop draws it at the screen's own rate,
   moving the rotor and the balls with transform only; nothing is redrawn. The pocket lights and its number shows only once its ball has settled.
   A timer ends it as well, so it also finishes when frames are not being drawn (a hidden tab, the page check's instant timers). A tap ends it at the landed state (roll.skip).
   With less motion asked for, the balls are shown at rest at once */
function animate(result, placed, was) {
  const pocketCount = was.wheel.length,
    pocketAngle = 360 / pocketCount,
    still = calm(),
    mid = (index) => (index + 0.5) * pocketAngle,
    ease = (progress) => progress * progress * (3 - 2 * progress);
  const indexOf = (num) =>
    Math.max(
      0,
      was.wheel.findIndex((pocket) => pocket.num === num),
    );
  /* each ball's stops: the pockets it bounced off, then the one it lands on, and when it settles in each (seconds). It leaves the track 1.25s before its first stop */
  const balls = result.balls.map((ball, ballIndex) => {
    const stops = ball.missed.map(indexOf).concat([ball.index]),
      times = [CFG.pace.spin.settle + ballIndex * 0.3];
    for (let index = 1; index < stops.length; index++) times.push(times[index - 1] + 1.1);
    return {
      stops,
      t: times,
      turns: (CFG.pace.spin.ballTurns + ballIndex * 0.37) * 360 + ((ball.index * 47) % 120),
      q: 2.2,
      done: false,
    };
  });
  const tEnd = Math.max(...balls.map((ball) => ball.t[ball.t.length - 1])) + 0.6,
    turnDegrees =
      (CFG.pace.spin.wheelTurns + (tEnd > CFG.pace.spin.settle + 2 ? 1 : 0)) *
      360; /* the wheel comes to rest a little after the last ball has settled */
  state.roll = {
    ends: result.balls.map((ball) => ball.index),
    placed,
    score: was.score,
    spins: was.spins,
    slot: was.slot,
    cash: was.cash,
    wheel: was.wheel,
    flat: was.flat,
    crew: was.crew,
    fate: result.fate,
  };
  render();
  const wheel = app.querySelector('.wheel.spin'),
    rotor = wheel.querySelector('.rotor'),
    ballEls = [...wheel.querySelectorAll('.ball')],
    hub = wheel.querySelector('.hubt'),
    seen = {},
    rest = result.balls.map((ball) => {
      const nth = (seen[ball.index] = (seen[ball.index] || 0) + 1);
      return result.balls.filter((other) => other.index === ball.index).length > 1
        ? WHEEL_RADIUS.rest + 25 - nth * 16
        : WHEEL_RADIUS.rest;
    });
  /* the rotor: slows evenly to rest, ending where it stands on the table */
  const wheelAngle = (time) => (time >= tEnd ? 0 : -turnDegrees * Math.pow(1 - time / tEnd, 2));
  /* a ball's place at a moment: its angle against the rotor, and how far out it is */
  function ballPos(ball, ballIndex, time) {
    const times = ball.t,
      last = times.length - 1;
    if (time >= times[last]) return [mid(ball.stops[last]), rest[ballIndex]];
    if (time < times[0]) {
      const spinProgress = time / times[0],
        angle = mid(ball.stops[0]) + ball.turns * Math.pow(1 - spinProgress, ball.q),
        dropProgress = (time - (times[0] - 1.25)) / 1.25,
        end = last ? WHEEL_RADIUS.rest : rest[ballIndex];
      let drop = 0;
      if (dropProgress > 0)
        drop =
          dropProgress < 0.68
            ? Math.pow(dropProgress / 0.68, 2)
            : 1 -
              0.24 *
                Math.sin((Math.PI * (dropProgress - 0.68)) / 0.32) *
                (1 -
                  (dropProgress - 0.68) /
                    0.32); /* in to the pockets, then one hop that dies away */
      return [angle, WHEEL_RADIUS.track - (WHEEL_RADIUS.track - end) * drop];
    }
    let stop = 1;
    while (time >= times[stop])
      stop++; /* on its way from the stop before to this one: it sits a moment, then hops out and rolls on */
    const from = mid(ball.stops[stop - 1]),
      hopProgress = (time - times[stop - 1] - 0.22) / (times[stop] - times[stop - 1] - 0.22);
    if (hopProgress <= 0) return [from, WHEEL_RADIUS.rest];
    let turn = (((from - mid(ball.stops[stop])) % 360) + 360) % 360;
    if (turn > 180) turn -= 360;
    if (!turn) turn = 360; /* the short way round; back to the same pocket is once round */
    const end = stop === last ? rest[ballIndex] : WHEEL_RADIUS.rest,
      far = Math.min(1, Math.abs(turn) / 180);
    return [
      from - turn * ease(hopProgress),
      WHEEL_RADIUS.rest +
        (end - WHEEL_RADIUS.rest) * hopProgress +
        (34 + 44 * far) * Math.sin(Math.PI * hopProgress) * (1 - 0.3 * hopProgress),
    ];
  }
  const landed = (ballIndex) => {
    if (balls[ballIndex].done) return;
    balls[ballIndex].done = true;
    const pocketEl = wheel.querySelector('.pkh[data-i="' + result.balls[ballIndex].index + '"]');
    if (pocketEl) pocketEl.classList.add('hot');
    const got = result.balls
      .filter((ball, index) => balls[index].done)
      .map((ball) => ball.pocket.num);
    hub.textContent = got.join(' ');
    hub.style.fontSize = (got.length > 2 ? 24 : got.length > 1 ? 37 : 60) + 'px';
    wheel.classList.add('landed');
  };
  function draw(time) {
    const wheelDeg = wheelAngle(time);
    rotor.style.transform = 'rotate(' + wheelDeg.toFixed(2) + 'deg)';
    balls.forEach((ball, ballIndex) => {
      const position = ballPos(ball, ballIndex, time);
      ballEls[ballIndex].style.transform = ballAt(wheelDeg + position[0], position[1]);
      if (time >= ball.t[ball.t.length - 1]) landed(ballIndex);
    });
  }
  let frameId = 0,
    start = 0,
    ended = false;
  const done = () => {
    state.roll = null;
    state.lastPlaced = placed;
    state.tally = true;
    save();
    render();
  };
  const end = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(frameId);
    clearTimeout(state.timer);
    draw(tEnd);
    state.timer = setTimeout(done, still ? 900 : 450);
  };
  const frame = (now) => {
    if (ended) return;
    if (!start) start = now;
    const time = (now - start) / 1000;
    if (time >= tEnd) {
      end();
      return;
    }
    draw(time);
    frameId = requestAnimationFrame(frame);
  };
  state.roll.skip = end;
  if (still) {
    end();
    return;
  }
  draw(0);
  frameId = requestAnimationFrame(frame);
  state.timer = setTimeout(end, tEnd * 1000 + 150);
}
/* the table as it stands before a spin, for the ball animation */
const wasNow = () => {
  const flat = !!(engine.bossNow(state.run) && engine.BOSSES[engine.bossNow(state.run)].flat);
  return {
    score: state.run.score,
    spins: state.run.spinsLeft,
    slot: state.run.slot,
    cash: state.run.cash,
    flat,
    wheel: JSON.parse(JSON.stringify(state.run.wheel)),
    crew: state.run.posse.map((posseman) => posseman.id),
  };
};
document.addEventListener('click', (event) => {
  if (state.playing) {
    state.playing.finish();
    return;
  } /* a tap anywhere while the tally plays skips to its end */
  if (state.roll) {
    if (state.roll.skip) state.roll.skip();
    return;
  } /* a tap while the ball rolls shows it landed */
  const button = event.target.closest('[data-a]'),
    asked = state.skipAsk;
  if (asked && (!button || button.disabled || button.dataset.a !== 'tutskip'))
    state.skipAsk = false; /* a tap anywhere but on Sure? puts Skip the rest back */
  if (!button || button.disabled) {
    if (asked || state.howAsk || state.selling != null) {
      state.howAsk = false;
      state.selling = null;
      render();
    }
    return;
  } /* and so it does How to play and a chip's Remove */
  const action = button.dataset.a,
    phase = state.run && state.run.phase;
  if (action === 'copy') {
    copyRun(button);
    return;
  }
  if (action === 'debug') {
    state.DEBUG = !state.DEBUG;
    try {
      localStorage.setItem('rb-debug', state.DEBUG ? '1' : '0');
    } catch (error) {}
    debugShow();
    return;
  }
  /* the tutorial's own buttons. Learn to play and How to play start a tutorial run; How to play asks first when a saved run would be replaced. Skip (on the offer) goes to the start screen;
     Skip the rest (in a guided run) asks first, then ends the guiding: the run goes on as a normal run (the tutorial takes back its extra chip) */
  if (action !== 'how') state.howAsk = false;
  if (action === 'how' && state.held && !state.howAsk) {
    state.howAsk = true;
    render();
    return;
  }
  if (action === 'learn' || action === 'how') {
    state.howAsk = false;
    startTutorial();
    window.scrollTo(0, 0);
    render();
    return;
  }
  if (action === 'tutskip') {
    if (guiding()) {
      if (!state.skipAsk) {
        state.skipAsk = true;
        render();
        return;
      }
      state.skipAsk = false;
      engine.walk.skip(state.run);
      state.own = state.card = null;
      save();
    } else {
      state.profile.tut.offered = true;
      keepProfile();
    }
    window.scrollTo(0, 0);
    render();
    return;
  }
  /* a guided run: only the tap its beat waits for does anything. That tap is then done below, through the same actions as in any run, and the guiding is told (engine.walk.after).
     The panel's own buttons do nothing but move the guiding on */
  const guided = guiding(),
    tap = guided ? tapOf(button) : null,
    beatBefore = guided ? state.run.tutorial.at : null;
  if (guided) {
    if (!engine.walk.can(state.run, tap, ui())) {
      if (asked) render();
      return;
    }
    if (action === 'ok' || action === 'real') {
      if (Date.now() - state.beatAt < CFG.pace.beat) return;
      engine.walk.after(state.run, tap);
      render();
      return;
    }
  }
  if (action !== 'cut') state.selling = null;
  if (action !== 'possell') state.posseSell = null;
  if (!/^pos/.test(action)) state.posseOpen = null;
  if (action !== 'cham' && action !== 'act') state.chamberOpen = false;
  if (action !== 'boss') state.bossOpen = false;
  if (!/^(own|cut|move|movefrom|moveto|movecancel)$/.test(action))
    state.own = null; /* what is open over the shelves closes on any tap but its own */
  if (action !== 'orow') state.outcomeRow = null;
  if (action !== 'offer')
    state.card = null; /* a card on the counter is put away by any tap but one on a tile */
  if (action !== 'new') state.dropAsk = false;
  if (action === 'resetp') {
    if (state.resetAsk) {
      engine.resetProgress(state.profile);
      keepProfile();
    }
    state.resetAsk = !state.resetAsk;
    render();
    return;
  }
  state.resetAsk = false;
  if (action === 'char') {
    state.pickChar = button.dataset.v;
  } else if (action === 'chal') {
    state.pickChallenge = +button.dataset.v;
  } else if (action === 'again') {
    state.run = null;
    state.buying = state.moving = state.selected = null;
  } else if (action === 'resume') {
    if (state.held) {
      pickUp(state.held);
      state.selected = state.buying = state.moving = null;
      save();
    }
  } else if (action === 'new' && state.held && !state.dropAsk) {
    state.dropAsk = true;
  } else if (action === 'new') {
    state.held = null;
    state.dropAsk = false;
    state.run = engine.newRun({
      char: state.pickChar,
      challenge: state.pickChallenge,
      profile: state.profile,
    });
    state.runId = 'run' + Date.now();
    state.started = new Date().toISOString();
    state.selected = state.buying = state.moving = null;
    state.buys = [];
    state.fresh = [];
    state.lastPlaced = [];
    save();
  } else if (!state.run) return;
  else if (action === 'enter') {
    engine.enter(state.run);
  } else if (action === 'orow') {
    state.outcomeRow = state.outcomeRow === button.dataset.i ? null : button.dataset.i;
  } else if (action === 'cham') {
    state.chamberOpen = !state.chamberOpen;
  } /* the chamber strip: the whole chamber over the wheel, and away again. A tap on the card, or on anything else, puts it away (shut does nothing more) */
  else if (action === 'boss') {
    state.bossOpen = !state.bossOpen;
  } /* a folded boss rule: all of it over the wheel */
  else if (action === 'pos') {
    const position = +button.dataset.k;
    state.posseOpen = state.posseOpen === position ? null : position;
    if (state.posseOpen != null) state.selected = null;
    state.moving = null;
  } else if (action === 'own') {
    const value = button.dataset.v;
    state.own = state.own === value || (value === 'chamber' && state.moving) ? null : value;
    state.moving = null;
  } else if (action === 'shopback') {
    state.moving = null;
  } else if (action === 'posl' || action === 'posr') {
    const to = state.posseOpen + (action === 'posl' ? -1 : 1);
    if (engine.movePosse(state.run, state.posseOpen, to)) {
      state.posseOpen = to;
      save();
    }
  } else if (action === 'possell') {
    if (state.posseSell !== state.posseOpen) state.posseSell = state.posseOpen;
    else {
      const posseman = state.run.posse[state.posseOpen];
      if (posseman && engine.sell(state.run, state.posseOpen)) {
        state.buys.push('R' + state.run.round + ' sold ' + CFG.posse[posseman.id].name);
        save();
      }
      state.posseSell = state.posseOpen = null;
    }
  } else if (action === 'act') {
    engine.act(state.run, { s: +button.dataset.v });
  } else if (action === 'chip') {
    const id = +button.dataset.id;
    if (state.run.placed.some((placement) => placement.id === id)) {
      engine.unplace(state.run, id);
      state.selected = null;
    } else if (engine.room(state.run) > 0) state.selected = state.selected === id ? null : id;
  } else if (action === 'spot') {
    const chip = state.run.hand.find((candidate) => candidate.id === state.selected),
      where = chip && engine.spots(chip.type).find((spot) => String(spot) === button.dataset.w);
    if (chip && engine.place(state.run, state.selected, where)) state.selected = null;
  } else if (action === 'spin') {
    const placed = betsNow(),
      was = wasNow();
    const result = engine.spin(state.run, guided ? engine.walk.land(state.run) : undefined);
    if (result) {
      state.selected = null;
      if (guided) engine.walk.after(state.run, tap);
      save();
      animate(result, placed, was);
      return;
    }
  } /* a guided spin lands where its beat says */
  else if (action === 'next') {
    engine.next(state.run);
    state.buying = state.moving = null;
    if (state.run.over) bankRun();
    if (state.run.phase === 'shop' || state.run.phase === 'over') save();
  } else if (action === 'offer') {
    const i = +button.dataset.i;
    state.card = state.card === i ? null : i;
    state.moving = null;
  } /* a tile: its card goes on the counter, or comes off it */
  else if (action === 'buy') {
    state.moving = null;
    const index = +button.dataset.i,
      offer = state.run.offers[index];
    if (engine.OFFERS[offer.cat].opens && !offer.open) {
      if (!engine.open(state.run, index)) {
        render();
        return;
      }
      state.buys.push(
        'R' +
          state.run.round +
          ' opened ' +
          engine.offerText(offer).name +
          ': ' +
          offer.items.map((item) => engine.offerText(item).name).join(', '),
      );
      save();
    }
    state.buying = { i: index, a: {} };
    tryBuy();
  } else if (action === 'back' && state.buying) {
    state.buying.a = {};
  } else if (action === 'pick' && state.buying) {
    state.buying.a[button.dataset.k] = +button.dataset.v;
    tryBuy();
  } else if (action === 'cancel') {
    if (state.buying) state.card = state.buying.i;
    state.buying = null;
  } /* back to the shelves, with the card you were buying from still on the counter */
  else if (action === 'move') {
    state.moving = {};
    state.own = 'chamber';
  } else if (action === 'movefrom')
    state.moving = { from: +button.dataset.s, k: +button.dataset.k };
  else if (action === 'moveto' && state.moving) {
    const mod = state.run.chamber[state.moving.from].mods[state.moving.k];
    if (engine.moveMod(state.run, state.moving.from, state.moving.k, +button.dataset.v)) {
      state.buys.push(
        'R' +
          state.run.round +
          ' moved ' +
          CFG.mods[mod.id].name +
          ' from slot ' +
          (state.moving.from + 1) +
          ' to ' +
          (+button.dataset.v + 1),
      );
      save();
    }
    state.moving = null;
  } else if (action === 'movecancel') state.moving = null;
  else if (action === 'cut') {
    const id = +button.dataset.id,
      chip = state.run.pouch.find((candidate) => candidate.id === id);
    if (state.selling !== id) state.selling = id;
    else {
      if (chip && engine.cut(state.run, id)) {
        state.buys.push('R' + state.run.round + ' removed ' + chipTag(chip));
        save();
      }
      state.selling = null;
    }
  } else if (action === 'reroll') {
    if (engine.reroll(state.run)) state.buys.push('R' + state.run.round + ' new offers');
  } else if (action === 'round') {
    engine.nextRound(state.run);
    state.buying = state.moving = state.selected = null;
  }
  if (guided) {
    engine.walk.after(state.run, tap);
    if (state.run.tutorial.at !== beatBefore) state.own = null;
  } /* when the beat moves on, what of yours was open is put away */
  state.turned = phase === 'result' && !!state.run && state.run.phase === 'place';
  render();
});
/* load the profile, then the saved run. A run from an older build cannot be continued: it is kept aside under rb-run-old and the start screen says so, unless that run had already ended */
try {
  const raw = localStorage.getItem('rb-profile');
  if (raw) {
    let saved = null;
    try {
      saved = JSON.parse(raw);
    } catch (error) {}
    if (engine.canLoadProfile(saved)) {
      state.profile = saved;
      engine.settle(state.profile);
    }
  }
} catch (error) {} /* settle: a profile from an older build gets everything its counts already earn */
try {
  const raw = localStorage.getItem('rb-run');
  if (raw) {
    let saved = null;
    try {
      saved = JSON.parse(raw);
    } catch (error) {}
    if (saved && engine.canLoad(saved.R)) {
      if (saved.R.over) {
        pickUp(saved);
        bankRun();
      } else state.held = saved;
    } else {
      localStorage.setItem('rb-run-old', raw);
      state.oldSave = !(saved && saved.R && saved.R.over);
    }
  }
} catch (error) {}
if (state.held && !state.profile.tut.offered) {
  state.profile.tut.offered = true;
  keepProfile();
} /* a save with a run in progress is not a new one: it gets the start screen, where the run waits, not the tutorial's offer */
document.getElementById('rot').insertAdjacentHTML('afterbegin', silasSVG());
addEventListener('resize', () => {
  if (!state.roll && !state.playing) render();
});
render();
