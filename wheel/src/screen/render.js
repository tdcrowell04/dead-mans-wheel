// Drawing: render saves the run, works out which screen it is on, draws that screen under the top rail (topStrip) in one of the two layouts (view),
// plays the tally when the result is new, and fits what it drew. The tap handler, the end of a roll and a change of the stage's size each end by calling render().

import engine from '../engine.js';
import { CFG, app, state, guiding, calm } from './state.js';
import { keep } from './saving.js';
import { formatNumber, bar, fitNames } from './pieces.js';
import { sceneSVG } from './saloon.js';
import { fitTable, placeScreen } from './betting.js';
import { fitShop, shopScreen } from './shopping.js';
import { fitLedger, resultScreen, playTally } from './result.js';
import { rollScreen } from './roll.js';
import { offerScreen, startScreen, floorScreen, overScreen } from './screens.js';
import { fitSilas, walkPanel, tutorialMark, panelReady, panelClear, panelRoom } from './guide.js';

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
/* each scrolling part keeps its place from one draw to the next while the screen stays the same; a chip just picked starts its spots from the top */
export function render() {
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
