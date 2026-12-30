// The tap handler: the one click listener of the game (page.js adds it to the document). Every button carries data-a, the name of its action;
// handleTap does that action through the rules, tells the tutorial, and draws the screen again.

import engine from '../engine.js';
import { CFG, state, guiding, ui } from './state.js';
import { chipTag, save, pickUp, copyRun, keepProfile, bankRun } from './saving.js';
import { betsNow } from './betting.js';
import { tryBuy } from './shopping.js';
import { animate, wasNow } from './roll.js';
import { startTutorial, tapOf } from './guide.js';
import { debugShow } from './stage.js';
import { render } from './render.js';

export const handleTap = (event) => {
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
};
