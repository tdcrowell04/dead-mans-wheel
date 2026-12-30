// The screen code: what is drawn and what a tap does. build.js hands this file to the bundler, which follows the imports and writes the page's one script.
// It is being split into the files in screen/, one per screen or job. What is still here is in its old order.

import engine from './engine.js';
import { CFG, app, BUILD, state, guiding, ui, calm } from './screen/state.js';
import {
  chipTag,
  save,
  warn,
  pickUp,
  keep,
  copyRun,
  keepProfile,
  bankRun,
} from './screen/saving.js';
import { formatNumber, kindColor, chipVar, bar, posseRow, fitNames } from './screen/pieces.js';
import { cylinderHTML, chamberLine } from './screen/cylinder.js';
import { WHEEL_RADIUS, ballAt, wheelSVG } from './screen/wheel.js';
import { SILAS_ART, silasSVG, sceneSVG } from './screen/saloon.js';
import { betsNow, fitTable, placeScreen } from './screen/betting.js';
import { fitShop, tryBuy, shopScreen } from './screen/shopping.js';
import { fitLedger, resultScreen, playTally } from './screen/result.js';
import { offerScreen, startScreen, floorScreen, overScreen } from './screen/screens.js';
import {
  fitSilas,
  startTutorial,
  tapOf,
  walkPanel,
  tutorialMark,
  panelReady,
  panelClear,
  panelRoom,
} from './screen/guide.js';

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
document.body.insertAdjacentHTML(
  'beforeend',
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><image id="silimg" href="' +
    SILAS_ART +
    '" x="4" y="4" width="192" height="192"/></defs></svg>',
); /* the picture itself, in the page once */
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
