// What runs when the page opens, in the order it runs: the tools' handle, the database, the crash notice, the colors from CFG, Silas's picture, the stage's listeners,
// the fault finder, the tap listener, loading the saved profile and run, and the first draw. Nothing else in the screen code runs as it loads: the files in screen/ only declare things.
// build.js hands this file to the bundler, which follows the imports (the screen code in screen/, the rules through engine.js) and writes the page's one script.

import engine from './engine.js';
import { CFG, BUILD, state } from './screen/state.js';
import { save, warn, pickUp, keepProfile, bankRun } from './screen/saving.js';
import { kindColor } from './screen/pieces.js';
import { SILAS_ART, silasSVG } from './screen/saloon.js';
import { fit, refit, refitSoon, debugShow, debugDot } from './screen/stage.js';
import { render } from './screen/render.js';
import { handleTap } from './screen/taps.js';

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
/* the artifact's database, where there is one (the page on GitHub has none): once it has opened, the run is written to it */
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
/* a crash shows one line across the top, with the build and the run's id */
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
/* the colors of Score, Mult and cash, and of every pocket bonus, go into the page's styles from CFG */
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
/* the stage is fitted to the screen now, and again whenever the screen changes (stage.js) */
addEventListener('resize', fit);
fit();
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
/* every tap in the game goes to handleTap (taps.js) */
document.addEventListener('click', handleTap);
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
/* Silas's face on the notice that asks to turn the phone */
document.getElementById('rot').insertAdjacentHTML('afterbegin', silasSVG());
/* a new stage size draws the screen again, unless a roll or a tally is playing */
addEventListener('resize', () => {
  if (!state.roll && !state.playing) render();
});
/* the first draw */
render();
