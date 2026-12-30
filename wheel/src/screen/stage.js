// The stage: fit scales the play area to the screen, and refit does it again whenever the screen changes. Also the fault finder: a strip of what the browser says the screen is (debugShow)
// and a dot where it says a tap landed (debugDot). It is turned on by tapping the build number on the start screen.

import { app, BUILD, state } from './state.js';
import { render } from './render.js';

/* the stage fills the screen: 640 by 360 scaled up or down to fit, wider or taller where the screen is (up to 1200 by 480: a phone inside an app can be over three times as wide as it is tall).
   A screen big enough to show it at over one and a half times its size (a laptop, a tablet on its side) gets a bigger stage up to that limit, not bigger words */
export function fit() {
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
/* the stage is fitted to #fit, so it is fitted again whenever #fit changes size, and whenever the page comes back: a page opened from an iPhone's Home Screen gets its notch margins
   after it has loaded, and is handed stale sizes when it is turned or brought back from another app, with no resize sent. The page is also put back at its top: a stray scroll there leaves taps landing beside what is drawn */
export function refit() {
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
export const refitSoon = () => [0, 120, 400, 900].forEach((delay) => setTimeout(refit, delay));
export function debugShow() {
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
export function debugDot(x, y, color) {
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
