// The tutorial on screen: starting the tutorial run, Silas's panel (walkPanel) and its two cards (guideCard), what a beat lights and dims (tutorialMark),
// and keeping the panel off whatever the beat points at (panelClear, panelRoom). The beats themselves are rules: engine/tutorial.js.

import engine from '../engine.js';
import { CFG, app, state, guiding, ui, teach } from './state.js';
import { save, keepProfile } from './saving.js';
import { chipVar } from './pieces.js';
import { silasSVG } from './saloon.js';

export function fitSilas() {
  const panel = app.querySelector('.sil');
  if (!panel) return;
  let zoom = parseFloat(getComputedStyle(panel).zoom) || 1;
  while (zoom > 1 && panel.scrollHeight > panel.clientHeight + 1) {
    zoom = Math.max(1, zoom - 0.05);
    panel.style.zoom = zoom;
  }
} /* Silas's panel is set larger on a wide stage; when its words would not fit it steps back down until they do, so the last line (what to tap) is never cut off */
/* start a tutorial run: a real run, saved and logged like any other, whose first floor is guided. It takes the place of a saved run that was waiting */
export function startTutorial() {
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
export const tapOf = (button) => ({
  a: button.dataset.a,
  id: +button.dataset.id,
  w: button.dataset.w,
  i: +button.dataset.i,
  k: button.dataset.k,
  v: button.dataset.v,
});
/* the guiding's panel: the step, Silas's line, the plain line, what to tap, and its own button when the beat has one */
export function walkPanel() {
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
export function guideCard(kind) {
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
export function tutorialMark() {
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
export function panelReady() {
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
export function panelClear() {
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
export function panelRoom() {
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
