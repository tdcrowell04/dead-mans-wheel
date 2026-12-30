// Saving: the run as one row of the log (runRow), writing it to the database (save) and to the browser's storage (keep), picking a saved run up, Copy run,
// keeping the profile and banking a finished run into it. Also warn, the one-line notice across the top.

import engine from '../engine.js';
import { CFG, BUILD, state } from './state.js';
import { pocketKinds } from './pieces.js';

export const chipTag = (chip) =>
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
export function save() {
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
export function warn(message) {
  if (document.getElementById('warn')) return;
  document.body.insertAdjacentHTML(
    'afterbegin',
    '<div id="warn" style="position:fixed;left:0;right:0;top:0;z-index:30;background:#5a1a1d;color:#fff;font-size:13px;padding:6px 10px">' +
      message +
      '</div>',
  );
}
/* save the run. A spin is saved the moment it resolves, before the ball animation, so closing the page mid-roll cannot undo it */
/* every draw saves the run, so it is saved after every action. A run found saved when the page opens waits on the start screen (held): Resume picks it up, a new run replaces it.
   A finished run is not held: it opens on its own last screen */
export function pickUp(saved) {
  state.run = saved.R;
  state.runId = saved.runId;
  state.started = saved.started;
  state.buys = saved.buys || [];
  state.fresh = saved.fresh || [];
  state.lastPlaced = saved.lp || [];
  state.held = null;
}
export function keep() {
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
export const lastRun = () => {
  try {
    return CFG.playtest ? localStorage.getItem('rb-last') : null;
  } catch (error) {
    return null;
  }
};
export function copyRun(button) {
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
export const keepProfile = () => {
  try {
    localStorage.setItem('rb-profile', JSON.stringify(state.profile));
  } catch (error) {}
};
/* a finished run's counts go into the profile, once; what it unlocked is kept to show */
export function bankRun() {
  if (!state.run || !state.run.over) return;
  const got = engine.bank(state.profile, state.run, state.runId);
  if (got.length) state.fresh = got;
  keepProfile();
}
