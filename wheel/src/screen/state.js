// What every file of the screen code shares: the numbers (CFG), the stage's element (app), the build's stamp, and state, the one object that holds everything the screen code changes.
// Also whether the run is being guided (guiding), what is open on the screen (ui), the tutorial's fixed words (teach) and whether the player asked for less motion (calm).

import engine from '../engine.js';

export const CFG = engine.CFG,
  app = document.getElementById('app');
/* stamped by build.js: a short hash of this page, so every logged run names its exact build */
export const BUILD = '{{build}}';
/* state: everything the screen code changes while the page is open, in one object. Every file of the screen code reads and sets it by field (state.run, state.selected and so on).
   A new variable that gets a new value later goes here, with its starting value and a line saying what it is and who sets it. A value that never changes is a const beside the code that uses it.
   None of this is saved as it stands: keep() writes the run to storage and keepProfile() the profile. The rules never see this object; they are handed state.run or state.profile.
   "The tap handler" is the one click listener near the end of page.js */
export const state = {
  /* THE GAME'S DATA: the run being played, the progress between runs, and where they are kept */
  /* the run being played, the one object the rules work on; null on the start screen. Set by the tap handler (New run, Play again), startTutorial() and pickUp() */
  run: null,
  /* the run's id: the name of its row in the log. Set wherever run is */
  runId: null,
  /* when the run began, as text, for the log. Set wherever run is */
  started: null,
  /* every purchase, sale and move of the run, by round, for the log. Added to by the tap handler and tryBuy(); started again wherever run is set */
  buys: [],
  /* the bets of the last spin, saved with the run (as lp). Set by animate() when the ball has landed, and wherever run is set */
  lastPlaced: [],
  /* progress between runs: what is unlocked and the counts toward the rest. Set when the page loads a saved one (and by wheelTools.useProfile); the rules change it in place */
  profile: engine.newProfile(),
  /* what the run that just ended unlocked. Set by bankRun(); emptied wherever run is set */
  fresh: [],
  /* a run found saved when the page opened, waiting on the start screen, as it was saved. Set when the page loads; cleared by pickUp(), startTutorial() and the tap handler (New run) */
  held: null,
  /* a run from an older build was found and kept aside (rb-run-old): the start screen says so. Set when the page loads */
  oldSave: false,
  /* the artifact's database once it has opened, or null. Set when it opens (page.js) */
  database: null,
  /* a row is being written to the database. Set by save() */
  saving: false,
  /* the run changed while a row was being written, so save() writes once more. Set by save() */
  dirty: false,

  /* WHAT IS OPEN OR PICKED on the screen. Set by the tap handler unless a line says more */
  /* at the table, the chip picked up from the hand (its id), or null. Also cleared by startTutorial() */
  selected: null,
  /* the start screen's choice of character. Also set by startScreen(), when the one chosen is not open */
  pickChar: null,
  /* the start screen's choice of difficulty. Also set by startScreen(), when the one chosen is not open */
  pickChallenge: 0,
  /* the shop offer being bought and the picks made so far: { i, a }. The picks it needs come from engine.asks(offer, picks). Also set by tryBuy(), shopScreen() and startTutorial() */
  buying: null,
  /* in the shop, what of yours is open over the shelves: null, 'chamber', 'pouch' or 'wheel'. Also cleared by shopScreen() and startTutorial() */
  own: null,
  /* in the shop, the offer whose card is on the counter (its place in run.offers), or null. Also cleared by shopScreen() and startTutorial() */
  card: null,
  /* moving a chamber modifier: null, {} while picking which one, { from, k } while picking where to. Also cleared by startTutorial() */
  moving: null,
  /* the Posseman whose card is open (its place in the posse), or null */
  posseOpen: null,
  /* at the table: the whole chamber is shown over the wheel */
  chamberOpen: false,
  /* at the table: a folded boss rule is shown in full over the wheel */
  bossOpen: false,
  /* the outcome row tapped: its pockets light up on the wheel. Any other tap clears it */
  outcomeRow: null,

  /* BUTTONS TAPPED ONCE that ask before they act: the second tap does it, a tap elsewhere puts the button back. All set by the tap handler */
  /* the chip whose Remove button was tapped once. Also cleared by startTutorial() */
  selling: null,
  /* the Posseman whose Sell button was tapped once */
  posseSell: null,
  /* How to play was tapped once while a saved run waits: the tutorial run would take its place */
  howAsk: false,
  /* Skip the rest was tapped once: the next tap on it ends the guiding */
  skipAsk: false,
  /* New run was tapped once while a saved run waits: the new run would take its place */
  dropAsk: false,
  /* Reset unlocks was tapped once */
  resetAsk: false,

  /* WHAT IS PLAYING, and the timers behind it */
  /* the ball being shown rolling: the table as it stood before the spin, where each ball ends, and skip() to end it now; null when no ball is rolling. Set by animate() */
  roll: null,
  /* the timeout that ends the ball's roll when no frame is being drawn. Set by animate() */
  timer: null,
  /* the result screen is about to be shown for the first time: its tally plays, once. Any later draw of the same result shows it finished. Set by animate(), cleared by render() */
  tally: false,
  /* the tally being played, or null. Set by playTally() */
  playing: null,
  /* the table is being shown right after a result: the chamber turns to its next slot, once. Set by the tap handler, cleared by render() */
  turned: false,
  /* the tutorial beat whose panel is up. Set by render() */
  beatKey: null,
  /* when that panel came up: its own button waits a moment (CFG.pace.beat), so a double tap cannot pass a beat unread. Set by render(), and by playTally() when the tally ends */
  beatAt: 0,
  /* the timeout that makes the panel's own button ready. Set by panelReady() */
  readyTimer: null,

  /* WHAT THE LAST DRAW SHOWED, so the next one can tell what is new */
  /* which card lay over the wheel at the last draw of the table. Set by placeScreen() */
  overlayKey: null,
  /* the offer whose card was on the counter at the last draw of the shop. Set by counterHTML() */
  cardWas: null,
  /* which screen the last draw was: each scrolling part keeps its place while it stays the same. Set by render() */
  screenKey: null,
  /* the chip that was picked up at the last draw: one just picked starts its spots from the top. Set by render() */
  selWas: null,

  /* THE STAGE, and things drawn once */
  /* the stage's width at scale 1. Set by fit() */
  stageWidth: 640,
  /* the stage's height at scale 1. Set by fit() */
  stageHeight: 360,
  /* the saloon's picture, made the first time it is needed. Set by sceneSVG() */
  SCENE: null,
  /* how many of Silas's faces have been drawn, so each gets its own id. Set by silasSVG() */
  silasCount: 0,

  /* THE FAULT FINDER (see debugShow) */
  /* the fault finder is on. Set when the page loads (?debug in the address, or rb-debug in storage) and by a tap on the build number */
  DEBUG: false,
  /* where the browser says the last tap landed. Set by the fault finder's own click listener */
  debugTap: '',
};
/* a tutorial run is a real run whose first floor is guided (engine.walk; where the guiding has got to is in the run, run.tutorial). guiding: is this run being guided right now.
   ui: what is open on the screen, so the guiding can tell which tap comes next: the chip picked up, the card on the counter, the offer whose slot is being picked, the chip whose Remove was tapped once,
   what of yours is open in the shop */
export const guiding = () => engine.walk.on(state.run),
  ui = () => ({
    sel: state.selected,
    card: state.card,
    buying: state.buying ? state.buying.i : null,
    selling: state.selling,
    own: state.own,
  });
export const teach = engine.teach;
/* the player asked for less motion: nothing plays, results show finished */
export const calm = () =>
  !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
