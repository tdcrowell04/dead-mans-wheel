const E = RB,
  C = E.CFG,
  app = document.getElementById('app');
const BUILD =
  '{{build}}'; /* stamped by build.js: a short hash of this page, so every logged run names its exact build */
let R = null,
  runId = null,
  started = null,
  sel = null,
  roll = null,
  timer = null,
  buys = [],
  lastPlaced = [];
let P = E.newProfile(); /* progress between runs: what is unlocked and the counts toward the rest */
let fresh = []; /* what the run that just ended unlocked */
let pickChar = null,
  pickChal = 0; /* the start screen's choices */
/* buying: the shop offer being bought and the picks made so far. The picks it needs come from E.asks(offer, picks) */
let buying = null;
let own =
  null; /* in the shop, what of yours is open over the shelves: null, 'chamber', 'pouch' or 'wheel' */
let card =
  null; /* in the shop, the offer whose card is on the counter (its place in R.offers), or null */
let moving =
  null; /* moving a chamber modifier: null, {} while picking which one, { from, k } while picking where to */
let selling = null; /* the chip whose Remove button was tapped once */
let posOpen = null,
  posSell =
    null; /* the Posseman whose card is open (its place in the posse), and the one whose Sell button was tapped once */
let tally = false; /* the result screen is being shown for the first time: its tally plays, once. Any later draw of the same result shows it finished */
let playing = null; /* the tally being played (playTally), or null */
let turned = false; /* the table is being shown right after a result: the chamber turns to its next slot, once */
let chamOpen = false,
  bossOpen = false,
  ovKey =
    null; /* at the table: the whole chamber is shown over the wheel; a folded boss rule is shown in full there; which card lay over the wheel at the last draw */
let orow =
  null; /* the outcome row tapped: its pockets light up on the wheel. Any other tap clears it */
let howAsk = false; /* How to play was tapped once while a saved run waits: the tutorial run would take its place */
let skipAsk = false; /* Skip the rest was tapped once: the next tap on it ends the guiding, a tap anywhere else puts it back */
let beatKey = null,
  beatAt = 0,
  readyT =
    null; /* the beat whose panel is up, and when it came up: the panel's own button waits a moment (CFG.pace.beat), so a double tap cannot pass a beat unread */
/* a tutorial run is a real run whose first floor is guided (E.walk; where the guiding has got to is in the run, R.tutorial). guiding: is this run being guided right now.
   ui: what is open on the screen, so the guiding can tell which tap comes next: the chip picked up, the card on the counter, the offer whose slot is being picked, the chip whose Remove was tapped once,
   what of yours is open in the shop */
const guiding = () => E.walk.on(R),
  ui = () => ({ sel, card, buying: buying ? buying.i : null, selling, own });
let SW = 640,
  SH = 360; /* the stage's size at scale 1, set by fit() */
const SILAS_ART = '{{silas}}'; /* Silas, inlined by build.js from art/silas.png */
const TS = E.teach;
const calm = () =>
  !!(
    window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches
  ); /* the player asked for less motion: nothing plays, results show finished */
let DB = null,
  saving = false,
  dirty = false;
try {
  if (window.claude && claude.use)
    claude
      .use('db')
      .then((d) => {
        DB = d;
        save();
      })
      .catch(() => {});
} catch (e) {}
const chipTag = (c) =>
  C.types[c.type].name + (c.ability ? ' (' + C.abilities[c.ability].name + ')' : '');
const modTag = (m) => C.mods[m.id].name;
/* the run, as one row: what the artifact's database gets, and what Copy run copies */
const runRow = () => ({
  id: runId,
  started,
  updated: new Date().toISOString(),
  build: 'wheel-' + BUILD,
  over: R.over,
  round: R.round,
  cash: R.cash,
  char: R.char,
  tutorial: !!R.tutorial,
  challenge: C.challenges[R.challenge].name,
  bosses: R.bosses.join(' '),
  unlocked: R.unlocked.join(' '),
  pouch: R.pouch.map(chipTag).join(', '),
  posse: R.posse.map((m) => C.posse[m.id].name + (m.v ? ' ' + m.v : '')).join(', '),
  chamber: R.chamber.map((s) => s.mods.map(modTag).join('+') || '-').join(' | '),
  wheel: R.wheel
    .filter((p) => pks(p).length)
    .map(
      (p) =>
        p.num +
        ' ' +
        pks(p)
          .map((k) => k + p[k])
          .join('/'),
    )
    .join(', '),
  counts: (() => {
    const c = {};
    R.wheel.forEach((p) => (c[p.num] = (c[p.num] || 0) + 1));
    return Object.keys(c)
      .filter((k) => c[k] > 1)
      .map((k) => k + 'x' + c[k])
      .join(' ');
  })(),
  best: R.stats.max.bestSpin,
  buys: buys.join(' | '),
  spins: JSON.parse(JSON.stringify(R.log)),
});
function save() {
  if (!DB || !R || !runId) return;
  if (saving) {
    dirty = true;
    return;
  }
  saving = true;
  let p;
  try {
    p = DB.doc('runs/' + runId).set(runRow());
  } catch (e) {
    p = Promise.resolve();
  }
  Promise.resolve(p)
    .catch(() => {})
    .then(() => {
      saving = false;
      if (dirty) {
        dirty = false;
        save();
      }
    });
}
/* a one-line notice across the top, shown once: a crash, or a browser that will not save */
function warn(msg) {
  if (document.getElementById('warn')) return;
  document.body.insertAdjacentHTML(
    'afterbegin',
    '<div id="warn" style="position:fixed;left:0;right:0;top:0;z-index:30;background:#5a1a1d;color:#fff;font-size:13px;padding:6px 10px">' +
      msg +
      '</div>',
  );
}
window.onerror = (m) => {
  warn('Something went wrong: ' + m + '. Build ' + BUILD + (runId ? ', ' + runId : '') + '.');
};
/* save the run. A spin is saved the moment it resolves, before the ball animation, so closing the page mid-roll cannot undo it */
/* every draw saves the run, so it is saved after every action. A run found saved when the page opens waits on the start screen (held): Resume picks it up, a new run replaces it.
   A finished run is not held: it opens on its own last screen */
let held = null,
  dropAsk = false,
  resetAsk = false;
function pickUp(k) {
  R = k.R;
  runId = k.runId;
  started = k.started;
  buys = k.buys || [];
  fresh = k.fresh || [];
  lastPlaced = k.lp || [];
  held = null;
}
function keep() {
  try {
    if (!R) {
      if (!held) localStorage.removeItem('rb-run');
    } else if (!roll || !roll.kept) {
      localStorage.setItem(
        'rb-run',
        JSON.stringify({ R, runId, started, buys, fresh, lp: roll ? roll.placed : lastPlaced }),
      );
      if (roll) roll.kept = true;
      if (C.playtest && R.log.length) localStorage.setItem('rb-last', JSON.stringify(runRow()));
    }
  } catch (e) {
    warn("This browser isn't saving your run. If you close the page, you'll lose it.");
  }
}
/* playtest only (CFG.playtest): the run as text on the clipboard, to paste in a message. In a run it is that run; on the start screen it is the last run that had a spin (rb-last) */
const lastRun = () => {
  try {
    return C.playtest ? localStorage.getItem('rb-last') : null;
  } catch (e) {
    return null;
  }
};
function copyRun(b) {
  const t = R ? JSON.stringify(runRow()) : lastRun();
  if (!t) return;
  if (!b.dataset.l) b.dataset.l = b.textContent;
  const done = (ok) => {
    b.textContent = ok ? E.say.copyDone() : E.say.copyFail();
    setTimeout(() => {
      if (b.isConnected) b.textContent = b.dataset.l;
    }, 1600);
  };
  const old = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, t.length);
      const ok = document.execCommand('copy');
      ta.remove();
      done(ok);
    } catch (e) {
      done(false);
    }
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(t).then(() => done(true), old);
    else old();
  } catch (e) {
    old();
  }
}
const keepProfile = () => {
  try {
    localStorage.setItem('rb-profile', JSON.stringify(P));
  } catch (e) {}
};
/* a finished run's counts go into the profile, once; what it unlocked is kept to show */
function bankRun() {
  if (!R || !R.over) return;
  const got = E.bank(P, R, runId);
  if (got.length) fresh = got;
  keepProfile();
}
const num = (n) => n.toLocaleString('en-US');
/* colors come from CFG: each pocket kind and each chamber modifier carries its own, so the page names none of them. Score, Mult and cash are the three pocket kinds */
const KC = (k) => C.kinds[k].color,
  MC = (m) => (C.mods[m] && C.mods[m].color) || '#fff';
document.head.insertAdjacentHTML(
  'beforeend',
  '<style>:root{--sc:' +
    KC('chips') +
    ';--mu:' +
    KC('mult') +
    ';--ca:' +
    KC('cash') +
    '}' +
    Object.keys(C.kinds)
      .map((k) => '.k-' + k + ',#app small.kd.k-' + k + '{color:' + KC(k) + '}')
      .join('') +
    '</style>',
);
/* a chip's color: one per bet type, by its place in CFG.types (layout, not a rule: a new bet type takes the next color). [body, edge marks] */
const CHIPK = [
  ['#efe4c6', '#8a2f2a'],
  ['#3f93c2', '#f2e6cb'],
  ['#56a868', '#f2e6cb'],
  ['#e0912f', '#2c1a10'],
  ['#cf5b83', '#f2e6cb'],
  ['#9a66c9', '#f2e6cb'],
  ['#8fa0b5', '#2c1a10'],
  ['#2b2b33', '#dcaa48'],
];
const chipCol = (t) => CHIPK[Math.max(0, Object.keys(C.types).indexOf(t)) % CHIPK.length],
  chipVar = (t) => '--ck:' + chipCol(t)[0] + ';--ci:' + chipCol(t)[1] + ';--c:' + chipCol(t)[0];
/* a pocket's bonuses: which kinds it carries */
const pks = (p) => Object.keys(C.kinds).filter((k) => p[k]);
const plus = (t) => (t[0] === '+' ? t : '+' + t);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
/* a number button's color: red, black, or the house's green for a zero */
const nbc = (n) =>
  E.isZero(n) ? 'nb" style="background:' + C.zeros.color : 'nb ' + (E.REDS.has(n) ? 'rd' : 'bk');
const klab = (p) =>
  pks(p)
    .map((k) => '<span class="k-' + k + '">' + E.kindSay(k, p[k]) + '</span>')
    .join(' ');
/* a pocket as a small tile: its number on its color, framed in its first bonus's color */
const ptile = (p, more) =>
  '<span class="ptile' +
  (p.red ? ' rd' : '') +
  '" style="' +
  (E.isZero(p.num) ? 'background:' + C.zeros.color + ';' : '') +
  (pks(p).length ? 'border-color:' + KC(pks(p)[0]) : '') +
  '"><b>' +
  p.num +
  '</b>' +
  (more || '') +
  '</span>';
/* a slot's modifiers as dots, one per modifier */
const modDots = (s) =>
  '<span class="fin">' +
  s.mods.map((m) => '<i style="background:' + MC(m.id) + '"></i>').join('') +
  '</span>';
const dot = (m) => '<i class="dot" style="background:' + MC(m.id) + '"></i>';
/* the chamber, drawn as a revolver cylinder seen from behind: its slots in a ring, the one that fires next at the top under the hammer.
   mode: 'pick' each slot with room is a button for a shop pick, 'act' each slot is a button for the character's action, 'to' a slot to move a modifier to.
   upSlot: the slot to show at the top (default: the one that fires next). o.fired: that slot has just fired, so it carries no "next" tag. o.turn: the cylinder turns into place. o.flat: slots show the Mult a boss holds them to */
function cylBody(n) {
  let s =
    '<svg class="cylb" viewBox="-50 -50 100 100" aria-hidden="true"><defs><radialGradient id="cylG" cx="36%" cy="28%" r="85%"><stop offset="0" stop-color="#9a9ca8"/><stop offset=".5" stop-color="#51535e"/><stop offset="1" stop-color="#22232a"/></radialGradient><clipPath id="cylC"><circle r="49"/></clipPath></defs><circle r="49" fill="url(#cylG)" stroke="#0c0a0d" stroke-width="1.6"/><g clip-path="url(#cylC)">';
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) * 2 * Math.PI) / n;
    s +=
      '<circle cx="' +
      (54 * Math.sin(t)).toFixed(1) +
      '" cy="' +
      (-54 * Math.cos(t)).toFixed(1) +
      '" r="10.5" fill="#0c0a0d" fill-opacity=".72"/>';
  }
  return (
    s +
    '</g><circle r="47.4" fill="none" stroke="#fff" stroke-opacity=".16"/><circle r="9.5" fill="#2a2b33" stroke="#0c0a0d"/><circle r="4.2" fill="#dcaa48" stroke="#0c0a0d" stroke-width=".8"/></svg>'
  );
}
function cylHTML(mode, upSlot, o) {
  o = o || {};
  const flat =
      o.flat != null ? o.flat : R.phase === 'place' && E.bossNow(R) && E.BOSSES[E.bossNow(R)].flat,
    n = R.chamber.length,
    top = upSlot == null ? R.slot : upSlot,
    live = R.phase !== 'over' && !o.fired;
  return (
    '<div class="cyl' +
    (mode === 'pick' || mode === 'to' ? ' xl' : '') +
    (o.turn ? ' turn' : '') +
    (o.fire ? ' fire' : '') +
    '"><div class="ring">' +
    cylBody(n) +
    R.chamber
      .map((s, i) => {
        const face = '<b>x' + E.slotMult(R, i, !!flat) + '</b>' + modDots(s),
          up = i === top,
          full = E.slotRoom(R, i) <= 0,
          st = ' style="--a:' + ((i - top) * 360) / n + 'deg"',
          no = '<i class="sn"' + st + '>' + (i + 1) + '</i>';
        if (mode === 'pick' || mode === 'to') {
          const ok = mode === 'to' ? !full && i !== moving.from : pickOk({ s: i });
          return (
            '<button class="slot" data-a="' +
            (mode === 'to' ? 'moveto' : 'pick') +
            '" data-k="s" data-v="' +
            i +
            '"' +
            st +
            (ok ? '' : ' disabled') +
            '>' +
            face +
            (full ? '<small>full</small>' : '') +
            '</button>' +
            no
          );
        }
        if (mode === 'act')
          return (
            '<button class="slot' +
            (up ? ' up' : '') +
            '" data-a="act" data-v="' +
            i +
            '"' +
            st +
            (up ? ' disabled' : '') +
            '>' +
            face +
            '</button>' +
            no
          );
        return (
          '<div class="slot' +
          (up && R.phase !== 'over' ? ' up' : '') +
          '"' +
          st +
          '>' +
          face +
          '</div>' +
          no
        );
      })
      .join('') +
    '</div>' +
    (live && mode !== 'pick' && mode !== 'to'
      ? '<em class="nx">' + E.say.slotTag(R.phase === 'place') + '</em>'
      : '') +
    '</div>'
  );
}
/* the chamber as a small mark: its slots in a ring, the one that fires on this spin lit at the top, and a dot in each slot that carries a modifier */
function miniCyl(top, turn) {
  const n = R.chamber.length;
  let s =
    '<svg class="mcyl' +
    (turn ? ' turn' : '') +
    '" viewBox="-20 -20 40 40" aria-hidden="true"><circle r="19" fill="#565862" stroke="#0c0a0d" stroke-width="1.5"/><circle r="17.5" fill="none" stroke="#fff" stroke-opacity=".2"/>';
  for (let i = 0; i < n; i++) {
    const t = (i * 2 * Math.PI) / n,
      x = (11.6 * Math.sin(t)).toFixed(1),
      y = (-11.6 * Math.cos(t)).toFixed(1),
      m = R.chamber[(top + i) % n].mods[0];
    s +=
      '<circle cx="' +
      x +
      '" cy="' +
      y +
      '" r="4.6" fill="' +
      (i ? '#0c0a0d' : '#4a3414') +
      '" stroke="' +
      (i ? '#a07628' : '#ffe394') +
      '" stroke-width="' +
      (i ? 1 : 1.7) +
      '"/>' +
      (m ? '<circle cx="' + x + '" cy="' + y + '" r="2.1" fill="' + MC(m.id) + '"/>' : '');
  }
  return s + '<circle r="2.6" fill="#dcaa48" stroke="#0c0a0d" stroke-width=".7"/></svg>';
}
/* the slot that fires on this spin, in words (E.slotNow): its number, the Mult it fires with, and what each kind of modifier on it does, each behind its dot. An empty slot says so.
   It sits over the wheel the whole time you bet. A tap shows the whole chamber over the wheel (chamCard). While the character's slot action can be used it is rimmed in white, like a slot that can be tapped: the action is done on the card.
   o.slot: the slot to tell of, while the ball rolls (the one that fired); it is not a button then */
function chamLine(o) {
  o = o || {};
  const roll = o.slot != null,
    top = roll ? o.slot : R.slot,
    N = E.slotNow(R, top, !!o.flat),
    tag = roll ? 'div' : 'button';
  return (
    '<' +
    tag +
    ' class="cham' +
    (roll ? '' : ' u') +
    (o.open ? ' on' : '') +
    (o.act === 'slot' ? ' act' : '') +
    '"' +
    (roll ? '' : ' data-a="cham"') +
    '>' +
    miniCyl(top, !roll && turned) +
    '<span><b class="sg">' +
    E.say.slotHead(N.slot) +
    '</b> · <span class="sg m">' +
    (N.flat
      ? ''
      : N.mods
          .filter((m) => !m.text)
          .map(dot)
          .join('')) +
    (N.flat ? E.say.slotMultFlat(N.mult) : E.say.slotMult(N.mult)) +
    '</span>' +
    (N.bare
      ? ' · <span class="sg">' + E.say.slotBare() + '</span>'
      : N.mods
          .filter((m) => m.text)
          .map((m) => ' · <span class="sg">' + dot(m) + m.text + '</span>')
          .join('')) +
    '</span></' +
    tag +
    '>'
  );
}
/* the whole chamber, over the wheel: the cylinder with every slot's Mult and modifiers, and what each modifier in it does */
function chamCard(act, fresh) {
  return (
    '<div class="chcard u' +
    (fresh ? ' in' : '') +
    '">' +
    cylHTML(act === 'slot' ? 'act' : null, null, { turn: turned }) +
    (act === 'slot' ? '<p class="hint gold">' + E.say.actSlot() + '</p>' : '') +
    modLegend() +
    '</div>'
  );
}
/* what each modifier in the chamber does, one line each, for the modifiers in play */
function modLegend() {
  const seen = {},
    rows = [];
  R.chamber.forEach((s) =>
    s.mods.forEach((m) => {
      if (!seen[m.id]) {
        seen[m.id] = 1;
        rows.push(dot(m) + ' <b>' + C.mods[m.id].name + ':</b> ' + E.modText(m.id));
      }
    }),
  );
  return rows.length ? '<div class="hint">' + rows.join('<br>') + '</div>' : '';
}
/* the wheel, in layers so it can spin: the bowl with the track the ball runs on (still); the rotor, which is everything that turns; then the balls, and the number a ball has landed on.
   The rotor, from its edge in: a band for your chips' marks, the ring of numbers, the pockets the ball rests in, the cone, the turret.
   Every pocket shows its number on the ring, upright when the wheel is at rest, always at the same size and brightness. A pocket with a bonus has a colored frame and its bonus written in the pocket.
   On the band outside a number, one bar in the chip's color for each chip of yours that covers it: the higher the pile, the more chips. o.combos: per pocket, the combo ids it would make (E.combosAt);
   a pocket that makes one has its place on the band filled in that combo's color. With bets down, the pockets no bet covers have a darker fill.
   o.fate: the parts of the wheel the ball is known to land in (R.fate); each is marked with a gold arc on the cone's edge and the rest of the wheel is darker.
   o.land: pockets to light. o.balls: the pocket each ball of a spin comes to rest in (animate moves them; drawn here at rest). o.hub2: words on the turret */
const WR = {
  track: 205,
  rest: 115,
  ball: 15,
}; /* where a ball runs, where it rests, and its width, in the wheel's own units (the wheel is 452 across) */
const ballAt = (deg, r) =>
  'rotate(' +
  deg.toFixed(2) +
  'deg) translateY(' +
  ((-r / WR.ball) * 100).toFixed(1) +
  '%) rotate(' +
  (-deg).toFixed(2) +
  'deg)'; /* turned back at the end so its shine stays toward the lamp */
function wheelSVG(o) {
  o = o || {};
  const W = o.wheel || R.wheel,
    n = W.length,
    a = 360 / n,
    land = o.land == null ? [] : [].concat(o.land),
    cmb = o.combos || [],
    fate = [...new Set(o.fate || [])];
  const pt = (r, d) => {
    const t = ((d - 90) * Math.PI) / 180;
    return [+(r * Math.cos(t)).toFixed(2), +(r * Math.sin(t)).toFixed(2)];
  };
  const arc = (r, d0, d1) => {
    const [x0, y0] = pt(r, d0),
      [x1, y1] = pt(r, d1);
    return 'M' + x0 + ' ' + y0 + 'A' + r + ' ' + r + ' 0 0 1 ' + x1 + ' ' + y1;
  };
  const wedge = (ra, rb, d0, d1) => {
    const [x0, y0] = pt(rb, d0),
      [x1, y1] = pt(rb, d1),
      [x2, y2] = pt(ra, d1),
      [x3, y3] = pt(ra, d0);
    return (
      'M' +
      x0 +
      ' ' +
      y0 +
      'A' +
      rb +
      ' ' +
      rb +
      ' 0 0 1 ' +
      x1 +
      ' ' +
      y1 +
      'L' +
      x2 +
      ' ' +
      y2 +
      'A' +
      ra +
      ' ' +
      ra +
      ' 0 0 0 ' +
      x3 +
      ' ' +
      y3 +
      'Z'
    );
  };
  const VB = ' viewBox="-226 -226 452 452" aria-hidden="true"',
    bets = o.bets || [],
    dimOff = bets.length > 0,
    r0 = 98,
    r1 = 132,
    r2 = 170,
    r3 = 194; /* cone | pockets | numbers | marks | track */
  let bowl =
    '<svg class="wbowl"' +
    VB +
    '><defs><radialGradient id="wBowl" cx="50%" cy="32%" r="75%"><stop offset="0" stop-color="#9a6234"/><stop offset=".55" stop-color="#5e371d"/><stop offset="1" stop-color="#2e1a0e"/></radialGradient></defs>' +
    '<circle cy="6" r="218" fill="#000" fill-opacity=".45"/><circle r="218" fill="url(#wBowl)" stroke="#120a10" stroke-width="2.5"/><circle r="215" fill="none" stroke="#ffd58a" stroke-opacity=".3" stroke-width="1.5"/>' +
    '<circle r="205" fill="none" stroke="#1d1009" stroke-opacity=".62" stroke-width="19"/><circle r="213.5" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="2"/><circle r="199" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="5"/></svg>';
  let s =
    '<svg class="rotor"' +
    VB +
    '><defs><radialGradient id="wHub" cx="42%" cy="30%" r="80%"><stop offset="0" stop-color="#7a4e2a"/><stop offset="1" stop-color="#24140b"/></radialGradient><radialGradient id="wCone" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#2a1a14"/><stop offset="1" stop-color="#0c080b"/></radialGradient></defs>' +
    '<circle r="' +
    (r3 + 1.5) +
    '" fill="#dcaa48" stroke="#120a10" stroke-width="1.5"/><circle r="' +
    r3 +
    '" fill="#150d0b"/><circle r="' +
    r2 +
    '" fill="#0a0709"/>';
  const nums = [],
    over = [],
    hots = [];
  W.forEach((p, i) => {
    const d0 = i * a,
      d1 = (i + 1) * a,
      mid = d0 + a / 2,
      hot = land.includes(i),
      ks = pks(p),
      flip = mid > 90.01 && mid < 269.99;
    const off =
      ((dimOff && !bets.some((b) => E.covers(b.type, b.where, p.num))) ||
        (fate.length && !fate.includes(E.arcOf(R, i)))) &&
      !hot;
    s +=
      '<path class="pk" d="' +
      wedge(r0, r2, d0, d1) +
      '" fill="' +
      (p.red ? '#b0262c' : E.isZero(p.num) ? C.zeros.color : '#232026') +
      '" stroke="#120a10" stroke-width="1"' +
      (off ? ' fill-opacity=".42"' : '') +
      '/>';
    nums.push(
      '<text class="wn" text-anchor="middle" dominant-baseline="central" transform="rotate(' +
        (flip ? mid + 180 : mid).toFixed(2) +
        ') translate(0 ' +
        (flip ? 152.5 : -150.5) +
        ') scale(.8 1)">' +
        p.num +
        '</text>',
    );
    if (ks.length) {
      const t = ks
          .map(
            (k) => '<tspan fill="' + KC(k) + '">' + E.kindSay(k, p[k]).split(' ')[0] + '</tspan>',
          )
          .join(' '),
        len = ks.map((k) => E.kindSay(k, p[k]).split(' ')[0]).join(' ').length,
        left = mid > 180;
      over.push(
        '<path d="' +
          wedge(r0 + 1.5, r2 - 1.5, d0 + 0.5, d1 - 0.5) +
          '" fill="none" stroke="' +
          KC(ks[0]) +
          '" stroke-width="3"/><text class="wb" style="font-size:' +
          Math.min(16, Math.floor(50 / len)) +
          'px" stroke="#120a10" stroke-width="3" paint-order="stroke" text-anchor="middle" dominant-baseline="central" transform="rotate(' +
          (left ? mid + 90 : mid - 90).toFixed(2) +
          ') translate(' +
          (left ? -115 : 115) +
          ' 0)">' +
          t +
          '</text>',
      );
    }
    /* on the band: the combo's color fills the pocket's place, and each chip that covers the pocket is a bar, piled outward */
    if (cmb[i] && cmb[i].length) {
      const col = C.combos[cmb[i][0]].color;
      over.push(
        '<path d="' +
          wedge(r2 + 1, r3 - 1, d0 + 0.4, d1 - 0.4) +
          '" fill="' +
          col +
          '" fill-opacity=".34"/><path d="' +
          arc(r3 - 2.2, d0 + 0.4, d1 - 0.4) +
          '" fill="none" stroke="' +
          col +
          '" stroke-width="3.4"/>',
      );
    }
    const on = bets.filter((b) => E.covers(b.type, b.where, p.num)),
      th = Math.min(6.5, (21 - (on.length - 1) * 1.2) / Math.max(1, on.length));
    on.forEach((b, k) => {
      const rr = r2 + 2 + k * (th + 1.2);
      over.push(
        '<path d="' +
          wedge(rr, rr + th, d0 + 1.5, d1 - 1.5) +
          '" fill="' +
          chipCol(b.type)[0] +
          '" stroke="#120a10" stroke-width=".9"/>',
      );
    });
    hots.push(
      '<path class="pkh' +
        (hot ? ' hot' : '') +
        '" data-i="' +
        i +
        '" d="' +
        wedge(r0 + 2, r3 - 2, d0 + 0.3, d1 - 0.3) +
        '" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-width="4.5"/>',
    );
  });
  /* the pockets sit lower than the ring of numbers: darker, with a brass fret between each */
  s +=
    '<circle r="' +
    (r0 + r1) / 2 +
    '" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="' +
    (r1 - r0) +
    '"/><circle r="' +
    r1 +
    '" fill="none" stroke="#dcaa48" stroke-opacity=".75" stroke-width="1.2"/><circle r="' +
    r2 +
    '" fill="none" stroke="#dcaa48" stroke-width="1.6"/>';
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pt(r0, i * a),
      [x1, y1] = pt(r1, i * a),
      [x2, y2] = pt(r2, i * a),
      [x3, y3] = pt(r3, i * a);
    s +=
      '<path d="M' +
      x0 +
      ' ' +
      y0 +
      'L' +
      x1 +
      ' ' +
      y1 +
      '" stroke="#dcaa48" stroke-width="2"/><path d="M' +
      x2 +
      ' ' +
      y2 +
      'L' +
      x3 +
      ' ' +
      y3 +
      '" stroke="#dcaa48" stroke-opacity=".3" stroke-width="1"/>';
  }
  s +=
    '<circle r="' +
    r0 +
    '" fill="url(#wCone)" stroke="#dcaa48" stroke-width="2"/>' +
    nums.join('') +
    over.join('');
  fate.forEach((f) => {
    const ix = W.map((p, i) => i).filter((i) => E.arcOf(R, i) === f),
      d = arc(r0 - 5, ix[0] * a + 1, (ix[ix.length - 1] + 1) * a - 1);
    s +=
      '<path d="' +
      d +
      '" fill="none" stroke="#ffe394" stroke-opacity=".4" stroke-width="11" stroke-linecap="round"/><path d="' +
      d +
      '" fill="none" stroke="#ffe394" stroke-width="5" stroke-linecap="round"/>';
  });
  s += hots.join('');
  /* the turret: brass arms on a wooden cap */
  s +=
    '<circle r="58" fill="url(#wHub)" stroke="#120a10" stroke-width="2"/><circle r="54" fill="none" stroke="#dcaa48" stroke-width="2.5"/>';
  if (!o.hub2) {
    for (let k = 0; k < 4; k++)
      s +=
        '<path d="M-4 -46L4 -46L2.5 -14L-2.5 -14Z" fill="#dcaa48" stroke="#120a10" stroke-width="1.2" transform="rotate(' +
        (k * 90 + 45) +
        ')"/><circle cx="0" cy="-46" r="6.5" fill="#f3d382" stroke="#120a10" stroke-width="1.2" transform="rotate(' +
        (k * 90 + 45) +
        ')"/>';
    s +=
      '<circle r="17" fill="#c2923a" stroke="#120a10" stroke-width="1.5"/><circle r="9.5" fill="#f3d382" stroke="#120a10" stroke-width="1.2"/><circle cx="-3" cy="-4" r="3" fill="#fff" fill-opacity=".6"/>';
  } else
    s +=
      '<circle r="47" fill="#120a10" fill-opacity=".5"/><text class="wh2" text-anchor="middle" dominant-baseline="central">' +
      o.hub2 +
      '</text>';
  s += '</svg>';
  /* the balls of a spin at rest in their pockets (two in one pocket sit one above the other), and the plate the landed number shows on */
  let balls = '';
  if (o.balls) {
    const seen = {};
    balls =
      o.balls
        .map((i) => {
          const k = (seen[i] = (seen[i] || 0) + 1),
            many = o.balls.filter((x) => x === i).length > 1;
          return (
            '<i class="ball" style="transform:' +
            ballAt((i + 0.5) * a, many ? WR.rest + 25 - k * 16 : WR.rest) +
            '"></i>'
          );
        })
        .join('') +
      '<svg class="hubn"' +
      VB +
      '><circle r="56" fill="#120a10" stroke="#ffe394" stroke-width="3"/><text class="whn hubt" text-anchor="middle" dominant-baseline="central"></text></svg>';
  }
  return '<div class="wheel' + (o.balls ? ' spin' : '') + '">' + bowl + s + balls + '</div>';
}
/* a wheel's bonus pockets as tiles under it, for a wheel drawn too small to read the bonuses on */
const pocketTiles = () => {
  const b = R.wheel.filter((p) => pks(p).length);
  return b.length
    ? '<div class="ptiles">' +
        b.map((p) => ptile(p, '<small>' + klab(p) + '</small>')).join('') +
        '</div>'
    : '';
};
/* the bets on the table right now, as { type, where }, for the wheel's pips */
const betsNow = () => E.table(R).map((b) => ({ type: b.chip.type, where: b.where }));
/* the Score gauge: how far this round's Score is toward its target, and the target at its end. It fills in the Score color and turns green when the target is reached */
const tgtSVG = (done) =>
  '<svg class="tgt" viewBox="-12 -12 24 24" aria-hidden="true"><circle r="11" fill="' +
  (done ? '#2b7d3c' : '#f2e6cb') +
  '" stroke="#120a10" stroke-width="1.5"/>' +
  (done
    ? '<path d="M-5.5 0L-1.5 4.5L6 -4.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<circle r="7.2" fill="#b0262c"/><circle r="4" fill="#f2e6cb"/><circle r="1.6" fill="#b0262c"/>') +
  '</svg>';
const barIn = (sc, t) =>
  '<div class="bar' +
  (sc >= t ? ' done' : '') +
  '" style="--p:' +
  Math.min(1, sc / t) +
  '"><i></i><span>' +
  num(sc) +
  ' of ' +
  num(t) +
  '</span></div>' +
  tgtSVG(sc >= t);
function bar() {
  return barIn(roll ? roll.score : R.score, E.target(R));
}
/* a spot button: live odds from the engine (E.odds), what the chip wins there (E.stakes), and the best bonus of each kind the spot covers */
function spotBtn(c, w, before) {
  const o = E.odds(R, c.type, w),
    cg = E.comboGain(R, c.id, w, R.placed, before),
    s = E.stakes(R, c, undefined, undefined, w),
    tight = C.types[c.type].covers === 1,
    ks = Object.keys(C.kinds).filter((k) => o.top[k]),
    on =
      R.placed.filter((p) => p.where === w && R.hand.find((x) => x.id === p.id).type === c.type)
        .length + R.held.filter((h) => !h.locked && h.where === w && h.chip.type === c.type).length;
  return (
    '<button class="b' +
    (w === 'red' ? ' rd' : w === 'black' ? ' bk' : '') +
    (o.n ? '' : ' dead') +
    '" data-a="spot" data-w="' +
    w +
    '"' +
    (E.isZero(w) ? ' style="background:' + C.zeros.color + '"' : '') +
    '>' +
    E.spotName(c.type, w) +
    '<small class="od">' +
    o.pct +
    '%' +
    (tight ? '' : ' to hit') +
    '</small><small class="win">' +
    (tight ? '+' + s.win : 'win ' + s.win) +
    '</small>' +
    (on ? '<small class="od">' + on + (on > 1 ? ' chips' : ' chip') + ' here</small>' : '') +
    (E.betLast(R, c.type, w) ? '<small class="lastb">' + E.say.betLast() + '</small>' : '') +
    (ks.length
      ? '<small>' +
        ks
          .map(
            (k) =>
              '<span class="k-' +
              k +
              '">' +
              (tight ? '' : 'up to ') +
              E.kindSay(k, o.top[k]) +
              '</span>',
          )
          .join(' ') +
        '</small>'
      : '') +
    cg
      .map(
        (k) =>
          '<small class="cb" style="color:' +
          C.combos[k].color +
          '">' +
          E.say.comboTag(k) +
          '</small>',
      )
      .join('') +
    '</button>'
  );
}
/* what the chips down can bring this spin (E.outcomes): one row per result, with its chance, Score and Mult. No total: the player sees that when the ball lands.
   When the balls of a spin are known to land in different parts of the wheel, each ball gets its own box */
const rng = (a, pre) =>
  a[0] === a[1]
    ? pre + num(a[0])
    : pre +
      num(a[0]) +
      '-' +
      pre +
      num(a[1]); /* a range in the box: 5-10, x1-x3 (a plain hyphen) */
function outBox() {
  const balls = E.ballsOf(R, R.slot),
    fs = R.fate.slice(0, balls),
    split = new Set(fs).size > 1,
    list = split ? fs.map((f, b) => b) : [0];
  return (
    list
      .map(
        (b) =>
          '<small class="cap">' +
          (split
            ? 'Ball ' + (b + 1) + ' can score'
            : balls > 1
              ? 'Each ball can score'
              : 'This spin can score') +
          '</small><div class="ob"><span></span><small>Score</small><small>Mult</small>' +
          E.outcomes(R, R.placed, 4, b)
            .map(
              (o, i) =>
                '<span class="or' +
                (orow === b + ':' + i ? ' on' : '') +
                '" data-a="orow" data-i="' +
                b +
                ':' +
                i +
                '"><div><span>' +
                o.pct +
                '% chance</span><small>' +
                o.say +
                (o.after[1] ? ' · ' + E.say.afterMult(o.after) : '') +
                '</small></div>' +
                (o.none
                  ? '<span class="none">nothing</span>'
                  : '<b class="c">' +
                    rng(o.chips, '') +
                    '</b><b class="m">' +
                    rng(o.mult, 'x') +
                    '</b>') +
                '</span>',
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '<small style="display:block;margin-top:5px">' +
    E.say.tapRow() +
    '</small>' +
    E.comboHints(R)
      .map(
        (h) =>
          '<small class="cb" style="display:block;margin-top:4px;color:' +
          C.combos[h.id].color +
          '">' +
          E.say.comboHint(h, R) +
          '</small>',
      )
      .join('') +
    (balls > 1
      ? '<small style="display:block;margin-top:4px">' + E.say.balls(balls) + '</small>'
      : '')
  );
}
/* the combo strip: every combo your chips can make, in its color. Lit when the chips down can make it */
function comboStrip() {
  const can = E.combosCan(R),
    ids = E.combosOwned(R);
  if (!ids.length) return '';
  return (
    '<div class="cstrip">' +
    ids
      .map(
        (k) =>
          '<span class="cpill' +
          (can[k] ? ' on' : '') +
          '" style="--cc:' +
          C.combos[k].color +
          '"><b>' +
          E.say.comboTag(k) +
          '</b>' +
          E.say.comboShape(k, R) +
          '</span>',
      )
      .join('') +
    '</div>'
  );
}
/* the betting layout for the chip picked: one cell per spot it can go on */
function picker() {
  const c = R.hand.find((x) => x.id === sel);
  if (!c) return '';
  const sp = E.spots(c.type),
    n = sp.length,
    g =
      n <= 3
        ? 'g' + n
        : n === 4
          ? 'g4'
          : n <= 6
            ? 'g3'
            : n <= 12
              ? 'g4'
              : 'g6'; /* grid columns from how many spots the bet has. Four sit on one row, so none hides under the hand */
  return (
    '<div class="lay u" data-sk="p"><small>Where does your ' +
    C.types[c.type].name +
    ' chip go?' +
    (c.ability
      ? ' <span class="ab"><span class="gold">' +
        C.abilities[c.ability].name +
        ':</span> ' +
        E.abilityText(c.ability) +
        '</span>'
      : '') +
    '</small><div class="grid ' +
    g +
    (n > +g.slice(1) ? ' rows' : '') +
    '">' +
    ((b) => sp.map((w) => spotBtn(c, w, b)).join(''))(E.combosCan(R)) +
    '</div></div>'
  );
}
/* a chip in your hand: the chip on its card, what it is, and once it is down, where it sits and what it wins or loses. More chips than fit on one row take two */
function handHTML() {
  const n = R.hand.length,
    one = SW >= 760 ? 7 : 5,
    cols = n > one ? Math.ceil(n / 2) : Math.max(n, C.hand);
  return (
    '<div class="hand u' +
    (n > one ? ' h2' : '') +
    '" style="grid-template-columns:repeat(' +
    cols +
    ',1fr)">' +
    R.hand
      .map((c) => {
        const pl = R.placed.find((p) => p.id === c.id),
          full = E.room(R) <= 0 && !pl,
          s = E.stakes(R, c, undefined, undefined, pl ? pl.where : null);
        return (
          '<button class="chipc' +
          (pl ? ' on' : '') +
          (sel === c.id ? ' sel' : '') +
          (full ? ' dim' : '') +
          '" data-a="chip" data-id="' +
          c.id +
          '" style="' +
          chipVar(c.type) +
          '"><i class="tok"></i><b>' +
          C.types[c.type].name +
          '</b>' +
          (c.ability ? '<em>' + C.abilities[c.ability].name + '</em>' : '') +
          (pl
            ? '<span class="w">' +
              E.spotName(c.type, pl.where) +
              '</span><small class="win">win ' +
              s.win +
              '</small><small class="lose">lose ' +
              s.lose +
              '</small>'
            : '<small>pays</small><span class="w">' +
              E.say.odds(C.types[c.type].odds) +
              '</span><small>bets ' +
              s.bet +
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
  const lock = R.held.filter((h) => h.locked),
    kept = R.held.filter((h) => !h.locked),
    names = (a) => a.map((h) => E.betName(h.chip.type, h.where)).join(', ');
  return (
    (lock.length
      ? '<p class="hint bad">' + E.say.lockedNow(lock.length) + ' ' + names(lock) + '.</p>'
      : '') +
    (kept.length
      ? '<p class="hint gold">' +
        E.say.keptNow(kept.length) +
        ' ' +
        kept
          .map(
            (h) =>
              E.betName(h.chip.type, h.where) +
              ' (' +
              E.say.winLose(E.stakes(R, h.chip, undefined, undefined, h.where)) +
              ')',
          )
          .join(', ') +
        '.</p>'
      : '')
  );
}
/* the boss rule for this round, under its label, and whether this spin is kept clear of it. It stays in view the whole time you bet. full: the card that shows all of a folded rule over the wheel */
function bossLine(full, fresh) {
  if (!E.isBossRound(R.round)) return '';
  const b = E.bossOf(R, E.floorOf(R.round)),
    safe = R.phase === 'place' && !E.bossNow(R),
    t = E.bossTurn(R),
    sh = safe ? '<small>' + E.say.shielded() + '</small>' : '';
  if (t) {
    const all = R.bosses.filter(
      (x) => !E.BOSSES[x].final,
    ); /* the final boss: the rule of the coming spin; a tap lays every spin's rule over the wheel */
    if (full)
      return (
        '<div class="boss fin u' +
        (fresh ? ' in' : '') +
        '"><div class="bw"><div class="bt"><small>' +
        E.say.finalTurn(t) +
        '</small></div></div><ol>' +
        all
          .map(
            (id, k) =>
              '<li' +
              (k === t.n - 1 ? ' class="on"' : k < t.n - 1 ? ' class="done"' : '') +
              '>' +
              E.bossText(id) +
              '</li>',
          )
          .join('') +
        '</ol></div>'
      ); /* the strip beside it keeps the note that the rule is off */
    return (
      '<div class="boss fin u" data-a="boss"><div class="bw"><div class="bt"><small>' +
      E.say.finalTurn(t) +
      '</small> ' +
      E.bossText(t.id) +
      '</div><em class="mr">' +
      E.say.ruleAll(all.length) +
      '</em></div>' +
      sh +
      '</div>'
    );
  }
  return (
    '<div class="boss u' +
    (fresh ? ' in' : '') +
    '"><div class="bw"><div class="bt"><small>Boss rule</small> ' +
    E.bossText(b) +
    '</div>' +
    (full ? '' : '<em class="mr">' + E.say.ruleMore() + '</em>') +
    '</div>' +
    sh +
    '</div>'
  );
}
/* ---------- shop ---------- */
/* rarity shows by color: the label above an item's name, and the band across a Posseman's poster */
const RC = (t) => (C.rarity[t] || C.rarity.common).color,
  rtag = (t) => '<small class="rar" style="--rc:' + RC(t) + '">' + C.rarity[t].name + '</small>',
  rlab = (t) => rtag(t) + '<br>';
/* ---------- the posse ---------- */
/* your Possemen as posters in a row, left to right, each banded in its rarity's color with what it stands at. Tap one to open its card.
   o.slots: also show the empty places. o.cap: the empty places as one cell holding this (the shop's title and hint). o.ids: show these instead (the posse as it was). o.bare: names only, no taps. o.gave: what each added to the spin, by place */
function posseRow(o) {
  o = o || {};
  const ids = o.ids || R.posse.map((m) => m.id),
    n = o.cap ? ids.length : o.slots ? C.posseMax : ids.length;
  if (!n && !o.cap) return '';
  let h =
    '<div class="posse' +
    (o.slots ? ' wrap' : o.in ? '' : ' u') +
    '" style="--pn:' +
    C.posseMax +
    '">';
  for (let k = 0; k < n; k++) {
    const id = ids[k];
    if (!id) {
      h += '<div class="pm empty"></div>';
      continue;
    }
    const g = o.gave && o.gave[k],
      v = o.bare ? '' : E.posseValue(R, k);
    h +=
      '<button class="pm' +
      (posOpen === k && !o.bare ? ' sel' : '') +
      (/^\S{11,}$/.test(C.posse[id].name) ? ' lg' : '') +
      '" style="--rc:' +
      RC(C.posse[id].rarity) +
      '" data-a="pos" data-k="' +
      k +
      '"' +
      (o.bare ? ' disabled' : '') +
      '><b>' +
      C.posse[id].name +
      '</b>' +
      (v ? '<small>' + v + '</small>' : '') +
      (g ? '<span class="gv">' + g + '</span>' : '') +
      '</button>';
  }
  return (
    h +
    (o.cap && n < C.posseMax
      ? '<div class="pcap" style="grid-column:' + (n + 1) + '/-1">' + o.cap + '</div>'
      : '') +
    '</div>'
  );
}
/* the open Posseman's card, a poster: rarity, name, what it does, what it stands at. In the shop and while placing it can be moved; in the shop it can be sold (two taps) */
function posCard(fresh) {
  const me = posOpen == null ? null : R.posse[posOpen];
  if (!me) return '';
  const N = C.posse[me.id],
    v = E.posseValue(R, posOpen),
    can = R.phase === 'shop' || R.phase === 'place';
  return (
    '<div class="pcard paper' +
    (R.phase === 'shop' ? '' : ' u') +
    (fresh ? ' in' : '') +
    '" style="--rc:' +
    RC(N.rarity) +
    '">' +
    rlab(N.rarity) +
    '<b>' +
    N.name +
    '</b><br><small>' +
    E.posseText(me.id) +
    '</small>' +
    (v ? '<br><small class="sv">' + v + '</small>' : '') +
    (can
      ? '<div class="row"><button class="b" data-a="posl"' +
        (posOpen > 0 ? '' : ' disabled') +
        '>◀ Move left</button><button class="b" data-a="posr"' +
        (posOpen < R.posse.length - 1 ? '' : ' disabled') +
        '>Move right ▶</button>' +
        (R.phase === 'shop'
          ? '<button class="b' +
            (posSell === posOpen ? ' on' : '') +
            '" data-a="possell">' +
            (posSell === posOpen ? 'Sure? · +$' : 'Sell · +$') +
            E.sellPrice(me) +
            '</button>'
          : '') +
        '</div>'
      : '') +
    '</div>'
  );
}
/* the pouch, like chips together: [{ c: one chip of the group, n: how many }], widest bets first */
const pouchGroups = () => {
  const g = {};
  R.pouch.forEach((c) => {
    const k = c.type + '|' + (c.ability || '');
    (g[k] = g[k] || { c, n: 0 }).n++;
  });
  return Object.values(g).sort(
    (a, b) =>
      C.types[b.c.type].covers - C.types[a.c.type].covers ||
      (a.c.ability || '').localeCompare(b.c.ability || ''),
  );
};
const chipRow = (c, n, btn) =>
  '<div class="it"><i class="ic chip" style="' +
  chipVar(c.type) +
  ';width:20px;height:20px"></i><div style="flex:1"><b>' +
  C.types[c.type].name +
  '</b>' +
  (n > 1 ? ' <b class="gold">x' + n + '</b>' : '') +
  ' <small>pays ' +
  E.say.odds(C.types[c.type].odds) +
  '</small>' +
  (c.ability
    ? '<br><small><span class="gold">' +
      C.abilities[c.ability].name +
      ':</span> ' +
      E.abilityText(c.ability) +
      '</small>'
    : '') +
  '</div>' +
  (btn || '') +
  '</div>';
/* would the offer being bought take this pick? Asked of the engine, so the page never decides what fits */
const pickOk = (more) => {
  const o = R.offers[buying.i];
  return E.OFFERS[o.cat].ok(R, o, Object.assign({}, buying.a, more));
};
const SHELF = {
  main: 'Main shelf: Possemen to hire',
  chamber: 'Chamber shelf: modifiers',
  bundles: 'Bundles: pay to open',
};
/* an offer as a card: its rarity (a bundle shows none: what's inside is hidden), its name and its own text from the engine */
const cardIn = (o, t, bare, tag) =>
  '<span class="rb' +
  (bare ? ' bare' : '') +
  '"><span class="tag">' +
  tag +
  '</span>' +
  (bare ? '' : '<span class="rw">' + C.rarity[o.tier].name + '</span>') +
  '</span><span class="tx"><b>' +
  t.name +
  '</b>' +
  (t.kind ? '<small class="kd k-' + o.kind + '">' + t.kind + '</small>' : '') +
  '<small>' +
  t.line +
  '</small></span>';
const LONG = 140; /* an offer with more letters than this has its card set a size smaller */
const BUNDLE = '#8a6a3c'; /* the band on a bundle: plain wrapping, since it has no rarity to show */
/* how wide a tile wants to be next to the others on its row: room for its longest word, and for its name on two lines */
const tileW = (t) =>
  Math.max(Math.ceil(t.name.length / 2), ...t.name.split(' ').map((w) => w.length)) + 2;
/* an offer on its shelf is a tile: its rarity's color, its name, its price on a tag. Tapping it lays its card on the counter (card). One that can't be taken right now gets a dull tag */
function offerTile(o, i) {
  const t = E.offerText(o),
    opens = E.OFFERS[o.cat].opens,
    cant = !o.sold && !E.buyLine(R, o).ok;
  return (
    '<button class="tile' +
    (opens ? ' bun' : o.cat === 'mod' ? ' tmod' : '') +
    (o.sold ? ' sold' : '') +
    (cant ? ' cant' : '') +
    (card === i ? ' sel' : '') +
    '" style="--w:' +
    tileW(t) +
    ';--rc:' +
    (opens ? BUNDLE : RC(o.tier)) +
    '" data-a="offer" data-i="' +
    i +
    '" aria-expanded="' +
    (card === i) +
    '"><span class="tag">' +
    (o.sold ? 'Bought' : (opens ? 'Open · $' : '$') + o.cost) +
    '</span><b>' +
    t.name +
    '</b></button>'
  );
}
/* the shelves: one per section, its tiles side by side on a plank that carries the shelf's name. New offers refreshes the main shelf */
function shelfHTML() {
  const shs = Object.keys(C.shelves),
    of = (sh) => R.offers.filter((o) => o.shelf === sh),
    wOf = (sh) => of(sh).reduce((a, o) => a + tileW(E.offerText(o)), 0) || 1;
  return (
    '<div class="shelves" style="--cols:' +
    shs
      .slice(1)
      .map((sh) => 'minmax(0,' + wOf(sh) + 'fr)')
      .join(' ') +
    '">' +
    shs
      .map(
        (sh, k) =>
          '<div class="shelf' +
          (k ? '' : ' s-main') +
          ' u"><div class="tiles">' +
          R.offers.map((o, i) => (o.shelf === sh ? offerTile(o, i) : '')).join('') +
          (sh === 'main'
            ? '<button class="b rr" data-a="reroll"' +
              (R.cash < C.shop.reroll ? ' disabled' : '') +
              '>New offers on this shelf · $' +
              C.shop.reroll +
              '</button>'
            : '') +
          '</div><div class="sl"><small>' +
          SHELF[sh] +
          '</small></div></div>',
      )
      .join('') +
    '</div>'
  );
}
/* the counter, beside or under the shelves: the card of the tile that was tapped, or a line saying tiles open.
   The card is the offer's rarity, name and own text from the engine, and one button that takes it; when it can't be taken the button is off and the engine's reason shows above it. A bought offer shows its stamp */
let cardWas = null;
function counterHTML() {
  const o = card != null && R.offers[card],
    isNew = card !== cardWas;
  cardWas = card;
  if (!o) return '<div class="counter u"><p class="cempty">' + E.say.shelfEmpty() + '</p></div>';
  const t = E.offerText(o),
    opens = E.OFFERS[o.cat].opens,
    B = E.buyLine(R, o);
  return (
    '<div class="counter u"><div class="ocard paper' +
    (t.line.length > LONG ? ' long' : '') +
    (isNew ? ' in' : '') +
    '" style="--rc:' +
    (opens ? BUNDLE : RC(o.tier)) +
    '"><button class="cx" data-a="cardx" aria-label="Close">×</button>' +
    '<div class="ct">' +
    (opens ? '' : rtag(o.tier) + ' ') +
    '<b>' +
    t.name +
    '</b>' +
    (t.kind ? '<small class="kd k-' + o.kind + '">' + t.kind + '</small>' : '') +
    '<small class="ln">' +
    t.line +
    '</small>' +
    (B.why ? '<small class="why">' + B.why + '</small>' : '') +
    '</div>' +
    '<div class="ca">' +
    (o.sold
      ? '<span class="stamp">Bought</span>'
      : '<button class="b big buy" data-a="buy" data-i="' +
        card +
        '"' +
        (B.ok ? '' : ' disabled') +
        '>' +
        B.label +
        '</button>') +
    '</div></div></div>'
  );
}
/* after the shop is drawn, words that don't fit are set smaller, a step at a time and never under 11px:
   a tile's name, until its longest word fits across and it takes no more lines than its shelf allows (--lines);
   then the open card, until it fits the counter. A card that still doesn't fit scrolls inside the counter. A Posseman's name too wide for its poster is squeezed */
/* a spin's ledger with more lines than its part of the screen holds is set tighter, so its first line is not pushed out of view under the posse */
function fitLedger() {
  const sc = app.querySelector('.res .zr>.scr'),
    lg = sc && sc.querySelector('.ledger');
  if (lg && sc.scrollHeight > sc.clientHeight + 1) lg.classList.add('tight');
}
function fitSil() {
  const s = app.querySelector('.sil');
  if (!s) return;
  let z = parseFloat(getComputedStyle(s).zoom) || 1;
  while (z > 1 && s.scrollHeight > s.clientHeight + 1) {
    z = Math.max(1, z - 0.05);
    s.style.zoom = z;
  }
} /* Silas's panel is set larger on a wide stage; when its words would not fit it steps back down until they do, so the last line (what to tap) is never cut off */
/* after the betting screen is drawn it is made to fit with nothing to scroll, a step at a time and only as far as needed.
   What must show (cut(1)): the slate's first row; or the question and the first row of spots, and every spot of a bet with up to 6.
   For that the boss rule is set a size smaller; on a wide stage the column's larger words are stepped down toward the stage's own size; the posse is put away while a spot is picked;
   and last the boss rule is folded to two lines, and a tap on it shows all of it over the wheel.
   While a bet with up to 12 spots still has some out of view (cut(2)), the posse is put away and a wide stage's words are stepped down for it too. Bets with more spots scroll their own rows.
   A card over the wheel keeps clear of Silas's panel, and the chamber on its card is drawn as large as leaves room for what its modifiers do */
function fitTable() {
  const v = app.querySelector('.view.bet');
  if (!v) return;
  const rc = v.querySelector('.rc'),
    m = rc.querySelector('.main'),
    work = m.querySelector('.work'),
    boss = m.querySelector('.boss'),
    posse = m.querySelector('.ctx>.posse'),
    wide = app.classList.contains('wide');
  const ov = v.querySelector('.ovl'),
    sp = ov && v.querySelector('.lc>.sil'),
    cc = ov && ov.querySelector('.chcard');
  if (sp) {
    const k = +app.style.getPropertyValue('--k') || 1;
    ov.style.bottom =
      Math.round(
        (v.querySelector('.lc').getBoundingClientRect().bottom - sp.getBoundingClientRect().top) /
          k +
          4,
      ) + 'px';
  }
  if (cc)
    for (let d = 172; d >= 124; d -= 8) {
      cc.style.setProperty('--cy', d + 'px');
      if (cc.scrollHeight <= cc.clientHeight + 1 && cc.offsetHeight <= ov.clientHeight - 14) break;
    } /* never under a size its slots read at: a long list of modifiers scrolls under it */
  const cut = (n) => {
    if (m.scrollHeight > m.clientHeight + 1) return true;
    const lay = work.querySelector('.lay'),
      sl = work.querySelector('.slate');
    if (lay) {
      const bs = lay.querySelectorAll('.grid>button'),
        x = bs[bs.length > 6 * n ? 0 : bs.length - 1];
      return !!x && x.offsetTop + x.offsetHeight > lay.clientHeight + 1;
    }
    const x = sl && sl.querySelector('.or>div,.msg');
    return !!x && x.offsetTop + x.offsetHeight > sl.clientHeight + 1;
  };
  const pick = v.classList.contains('pick'),
    two = wide && v.classList.contains('bossr');
  let z = 1.2;
  const less = (n) => {
    while (z > 1.01 && cut(n)) {
      z -= 0.05;
      rc.style.zoom = z.toFixed(2);
      if (posse && two) posse.style.zoom = (1.008 / z).toFixed(3);
    }
  }; /* a wide stage's larger words, a step smaller. The posters stay at the stage's own size */
  if (cut(1)) {
    if (boss) boss.classList.add('sm');
    if (wide) less(1);
    if (pick && posse && !two && cut(1)) v.classList.add('nop');
    if (boss && cut(1)) {
      boss.classList.add('fold');
      const t = boss.querySelector('.bt');
      if (t.scrollHeight > t.clientHeight + 1) boss.dataset.a = 'boss';
      else boss.classList.remove('fold');
    }
  }
  if (pick && cut(2)) {
    if (posse && !two) v.classList.add('nop');
    if (wide) less(2);
  }
}
/* a poster's name with a word wider than the poster is squeezed to fit, never broken, on every screen */
function fitNames() {
  for (const b of app.querySelectorAll('.pm>b')) {
    const w = b.clientWidth,
      over = b.scrollWidth - w;
    if (w && over > 1) {
      b.style.transform = 'scaleX(' + Math.max(0.72, w / (w + over)) + ')';
      b.style.margin = '0 ' + -over / 2 + 'px';
    }
  }
}
function fitShop() {
  const sh = app.querySelector('.shelves');
  if (!sh) return;
  const lines = +getComputedStyle(sh).getPropertyValue('--lines') || 2;
  for (const b of sh.querySelectorAll('.tile>b')) {
    const cs = getComputedStyle(b);
    let f = parseFloat(cs.fontSize);
    const r = parseFloat(cs.lineHeight) / f;
    while (f > 11 && (b.scrollWidth > b.clientWidth + 1 || b.offsetHeight > lines * f * r + 2)) {
      f = Math.max(11, f - 1);
      b.style.fontSize = f + 'px';
      if (f < 13) b.style.fontFamily = 'var(--txt)';
    }
  }
  const c = app.querySelector('.counter'),
    k = c && c.querySelector('.ocard');
  if (k) {
    let f = parseFloat(getComputedStyle(k).fontSize);
    while (f > 11 && c.scrollHeight > c.clientHeight + 1) {
      f = Math.max(11, f - 0.5);
      k.style.fontSize = f + 'px';
    }
  }
}
/* what opens over the shelves, with its way back at the top */
const backBtn = () => '<button class="b bk" data-a="shopback">Back to the shelves</button>';
const ownPanel = (title, body, cls) =>
  '<div class="seat own' +
  (cls ? ' ' + cls : '') +
  ' u"><div class="oh"><small>' +
  title +
  '</small>' +
  backBtn() +
  '</div>' +
  body +
  '</div>';
/* the next pick an offer still needs, or null when it has them all */
const ASKKEY = { at: 'at', slot: 's', item: 'item' };
const nextAsk = () => E.asks(R.offers[buying.i], buying.a).find((q) => !(ASKKEY[q] in buying.a));
/* one step of buying, in the shelves' place: show only what this step needs. A bundle first asks which item, then whatever that item asks */
function pickerShop() {
  const o = R.offers[buying.i],
    t = E.offerText(o),
    q = nextAsk(),
    a = buying.a,
    it = o.items && a.item != null ? o.items[a.item] : o,
    itT = E.offerText(it);
  let body = '',
    say = '';
  if (q === 'item') {
    const left = o.picks - o.taken.length;
    say = o.picks > 1 ? 'Pick ' + left + (left < o.picks ? ' more' : '') : 'Pick 1';
    body =
      '<div class="cards">' +
      o.items
        .map((x, k) => {
          const xt = E.offerText(x),
            took = o.taken.includes(k);
          return (
            '<button class="oc' +
            (took ? ' sold' : '') +
            '" style="--rc:' +
            RC(x.tier) +
            '" data-a="pick" data-k="item" data-v="' +
            k +
            '"' +
            (took ? ' disabled' : '') +
            '>' +
            cardIn(x, xt, false, took ? 'Taken' : 'Pick') +
            '</button>'
          );
        })
        .join('') +
      '</div>';
  } else if (q === 'at') {
    say =
      'Which pocket should your ' +
      it.num +
      (it.kind ? ' (' + E.kindSay(it.kind, it.amount) + ')' : '') +
      ' replace? Shown in wheel order.';
    body =
      '<div class="grid gw">' +
      R.wheel
        .map((p, i) =>
          E.isZero(p.num)
            ? '<button class="' +
              nbc(p.num) +
              '" disabled>' +
              p.num +
              "<small>can't replace</small></button>"
            : '<button class="nb ' +
              (p.red ? 'rd' : 'bk') +
              '" data-a="pick" data-k="at" data-v="' +
              i +
              '"' +
              (pks(p).length ? ' style="box-shadow:inset 0 0 0 3px ' + KC(pks(p)[0]) + '"' : '') +
              '>' +
              p.num +
              '<small>' +
              klab(p) +
              '</small></button>',
        )
        .join('') +
      '</div>';
  } else if (q === 'slot') {
    say = 'Pick a slot';
    body =
      '<div class="two">' +
      cylHTML('pick') +
      '<div>' +
      (it === o ? '<p class="hint what">' + itT.line + '</p>' : '') +
      modLegend() +
      '</div></div>';
  }
  const head = o.open
    ? '<b style="color:#fff">' + t.name + '</b>' + (it !== o ? ' · ' + itT.name : '')
    : 'Buying: <b style="color:#fff">' + t.name + '</b> for $' + o.cost;
  return (
    '<div class="seat own' +
    (q === 'item' ? ' roomy' : '') +
    ' u"><div class="oh"><small>' +
    head +
    '</small>' +
    (!o.open
      ? '<button class="b bk" data-a="cancel">Cancel</button>'
      : a.item != null
        ? '<button class="b bk" data-a="back">Change pick</button>'
        : '') +
    '</div>' +
    (itT.kind && q !== 'item' ? '<p class="hint k-' + it.kind + '">' + itT.kind + '</p>' : '') +
    (it !== o && q !== 'item' ? '<p class="hint">' + itT.line + '</p>' : '') +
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
  const o = R.offers[buying.i],
    t = E.offerText(o),
    it = o.items ? o.items[buying.a.item] : null;
  if (E.buy(R, buying.i, buying.a)) {
    buys.push(
      'R' +
        R.round +
        ' ' +
        t.name +
        (it ? ' took ' + E.offerText(it).name : '') +
        (buying.a.s != null ? ' on slot ' + (buying.a.s + 1) : ''),
    );
    save();
  }
  buying = null;
}
/* your chamber, opened: the cylinder, what its modifiers do, and moving a modifier from one slot to another */
function chamberPanel() {
  let body;
  const stop = '<div class="row"><button class="b" data-a="movecancel">Cancel</button></div>';
  if (moving && moving.from != null) {
    const m = R.chamber[moving.from].mods[moving.k];
    body =
      '<p class="msg">Which slot gets the ' +
      C.mods[m.id].name +
      ' modifier?</p><div class="two">' +
      cylHTML('to') +
      '<div>' +
      stop +
      '</div></div>';
  } else if (moving) {
    body =
      '<p class="msg">Pick a modifier to move</p><div class="pg">' +
      R.chamber
        .map((s, i) =>
          s.mods
            .map(
              (m, k) =>
                '<div class="it"><div>' +
                dot(m) +
                ' <b>' +
                C.mods[m.id].name +
                '</b> <small>slot ' +
                (i + 1) +
                '</small><br><small>' +
                E.modText(m.id) +
                '</small></div><button class="b" data-a="movefrom" data-s="' +
                i +
                '" data-k="' +
                k +
                '">Pick</button></div>',
            )
            .join(''),
        )
        .join('') +
      '</div>' +
      stop;
  } else {
    const any = R.chamber.some((s) => s.mods.length);
    body =
      '<div class="two">' +
      cylHTML() +
      '<div>' +
      modLegend() +
      (any
        ? '<div class="row"><button class="b" data-a="move"' +
          (R.cash < C.shop.move ? ' disabled' : '') +
          '>Move a modifier · $' +
          C.shop.move +
          '</button></div>'
        : '') +
      '</div></div>';
  }
  return ownPanel('Your chamber · slot ' + (R.slot + 1) + ' fires first next round', body);
}
/* your wheel at the end of a run, with its bonus pockets listed under it */
const wheelSeat = () =>
  '<div class="seat u"><small>Your wheel</small>' + wheelSVG() + pocketTiles() + '</div>';
/* your wheel, opened in the shop: as big as the screen lets it be, its bonus pockets listed beside it */
const wheelPanel = () =>
  '<div class="seat own wv' +
  (R.wheel.some((p) => pks(p).length) ? '' : ' bare') +
  ' u"><div class="ww">' +
  wheelSVG() +
  '</div><div class="wc"><div class="oh"><small>Your wheel</small>' +
  backBtn() +
  '</div>' +
  pocketTiles() +
  '</div></div>';
/* your pouch, opened in the shop: like chips on one row, with a Remove button that asks once more before it takes one out for good */
function pouchPanel() {
  const can = E.canCut(R),
    cost = E.cutCost(R),
    tag = cost ? ' · $' + cost : ' · free';
  return ownPanel(
    'Your pouch · ' + R.pouch.length + ' chips · you draw ' + E.handSize(R) + ' each spin',
    '<div class="pg">' +
      pouchGroups()
        .map((g) =>
          chipRow(
            g.c,
            g.n,
            '<button class="b' +
              (selling === g.c.id ? ' on' : '') +
              '" data-a="cut" data-id="' +
              g.c.id +
              '"' +
              (can ? '' : ' disabled') +
              '>' +
              (selling === g.c.id ? 'Sure?' : 'Remove 1') +
              tag +
              '</button>',
          ),
        )
        .join('') +
      '</div><p class="hint">' +
      E.say.cutRule(R) +
      '</p>',
    'roomy',
  );
}
/* the build, for the end of a run: posse, chamber, pouch and wheel */
function buildHTML() {
  return (
    (R.posse.length
      ? '<div class="seat"><small>' +
        E.say.posseTitle(R) +
        '</small>' +
        posseRow({ in: 1 }) +
        posCard() +
        '</div>'
      : '') +
    '<div class="seat"><small>Your chamber</small>' +
    cylHTML() +
    modLegend() +
    '</div><div class="seat"><small>Your pouch · ' +
    R.pouch.length +
    ' chips</small>' +
    pouchGroups()
      .map((g) => chipRow(g.c, g.n))
      .join('') +
    '</div>' +
    wheelSeat()
  );
}
/* one unlock that was just opened: its rarity if it has one, its name and what it does */
function unlockRow(u) {
  const x = E.say.unlock(u),
    U = C.unlocks[u],
    r = U.kind === 'posse' ? C.posse[U.id].rarity : null;
  return (
    '<div class="it"><div>' +
    (r ? rlab(r) : '') +
    '<b class="gold">' +
    x.name +
    '</b><br><small>' +
    x.what +
    '</small></div></div>'
  );
}
/* what is still locked, one row per goal: the goal, how far along it is, and the names it opens */
function goalRows(locked) {
  const g = {};
  locked.forEach((u) => {
    const x = E.say.unlock(u);
    (g[x.how] = g[x.how] || {
      how: x.how,
      p: E.progress(P, u),
      acute: C.unlocks[u].acute,
      names: [],
    }).names.push(x.name);
  });
  return Object.values(g)
    .map(
      (q) =>
        '<div class="it"><div><b class="gold">' +
        q.how +
        (q.p.need > 1 && !q.acute ? ' (' + num(q.p.have) + ' of ' + num(q.p.need) + ')' : '') +
        '</b><br><small>' +
        q.names.join(', ') +
        '</small></div></div>',
    )
    .join('');
}
function freshHTML() {
  return fresh.length
    ? '<div class="seat gold"><b class="gold">New unlocks</b>' +
        fresh.map((u) => unlockRow(u)).join('') +
        '</div>'
    : '';
}
/* ---------- Silas and the saloon ---------- */
/* Silas's face is Triston's drawing with the eye layer on top: two pupils that look around, and lids that blink. Drawn in the picture's own 200 by 200 space */
const SIL_EYES = [
  [84.8, 67.1],
  [118.3, 67.1],
];
document.body.insertAdjacentHTML(
  'beforeend',
  '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><image id="silimg" href="' +
    SILAS_ART +
    '" x="4" y="4" width="192" height="192"/></defs></svg>',
); /* the picture itself, in the page once */
const silasIn = () =>
  '<use href="#silimg"/><g class="pup">' +
  SIL_EYES.map(
    (q) =>
      '<circle cx="' +
      q[0] +
      '" cy="' +
      q[1] +
      '" r="2.8" fill="#fff" stroke="#000" stroke-width="1.1"/>',
  ).join('') +
  '</g><g class="lids">' +
  SIL_EYES.map(
    (q) => '<ellipse cx="' + q[0] + '" cy="' + q[1] + '" rx="4.5" ry="3" fill="#c9a78f"/>',
  ).join('') +
  '</g>';
/* his face in a brass ring, beside his lines where the saloon is not on screen */
let silN = 0; /* each face has its own clip id: an id inside the hidden turn-your-phone notice would not clip */
function silasSVG() {
  const id = 'silc' + silN++;
  return (
    '<svg class="silf" viewBox="0 0 200 200" aria-hidden="true"><defs><clipPath id="' +
    id +
    '"><circle cx="100" cy="100" r="94"/></clipPath></defs><g clip-path="url(#' +
    id +
    ')"><rect width="200" height="200" fill="#4a2a44"/><circle cx="150" cy="40" r="110" fill="#f09a3a" fill-opacity=".3"/>' +
    silasIn() +
    '</g><circle cx="100" cy="100" r="94" fill="none" stroke="#120a10" stroke-width="9"/><circle cx="100" cy="100" r="94" fill="none" stroke="#dcaa48" stroke-width="5"/></svg>'
  );
}
/* The saloon, drawn once: Silas across the table from you, by the light of the one lamp that hangs over it.
   Back to front: the wall (paper above, boards below) and the back bar's shelves; Silas and the shadow he throws on the wall; the table's far rail and its felt, with what stands on it;
   the lamp and its light; the dark at the edges. The lamp is up and to his left as you look, so everything is lit from there.
   It is 1200 by 480, pinned to the stage's bottom left corner and never scaled: a wider or taller stage shows more wall, and Silas stays where he is. No sign, no words */
let SCENE = null;
function sceneSVG() {
  if (SCENE) return SCENE;
  const W = 1200,
    H = 480,
    TY = 318,
    LX = 182,
    ink = '#120a10';
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bottle = (x, by, h, w, col, lab) => {
    const nw = w * 0.38,
      top = by - h,
      sy = by - h * 0.6;
    return (
      '<path d="M' +
      (x - w / 2) +
      ' ' +
      by +
      'V' +
      (sy + 4) +
      'Q' +
      (x - w / 2) +
      ' ' +
      sy +
      ' ' +
      (x - nw / 2) +
      ' ' +
      (sy - h * 0.1) +
      'V' +
      top +
      'H' +
      (x + nw / 2) +
      'V' +
      (sy - h * 0.1) +
      'Q' +
      (x + w / 2) +
      ' ' +
      sy +
      ' ' +
      (x + w / 2) +
      ' ' +
      (sy + 4) +
      'V' +
      by +
      'Z" fill="' +
      col +
      '" stroke="' +
      ink +
      '" stroke-width="1.5"/>' +
      '<rect x="' +
      (x - w / 2 + 1.6) +
      '" y="' +
      (sy + 6) +
      '" width="' +
      w * 0.2 +
      '" height="' +
      (by - sy - 9) +
      '" fill="#fff" fill-opacity=".3"/>' +
      (lab
        ? '<rect x="' +
          (x - w / 2 + 0.8) +
          '" y="' +
          (by - h * 0.38) +
          '" width="' +
          (w - 1.6) +
          '" height="' +
          h * 0.2 +
          '" fill="#e9d8b0" stroke="' +
          ink +
          '" stroke-width=".8"/>'
        : '') +
      '<rect x="' +
      (x - nw / 2 - 1) +
      '" y="' +
      (top - 3) +
      '" width="' +
      (nw + 2) +
      '" height="4" fill="#b98a4a" stroke="' +
      ink +
      '" stroke-width=".8"/>'
    );
  };
  const stack = (x, by, n, col, mark) => {
    let t = '';
    for (let k = 0; k < n; k++)
      t +=
        '<ellipse cx="' +
        x +
        '" cy="' +
        (by - k * 4) +
        '" rx="11" ry="4.6" fill="' +
        (k === n - 1 ? col : mark) +
        '" stroke="' +
        ink +
        '" stroke-width="1.2"/><ellipse cx="' +
        x +
        '" cy="' +
        (by - k * 4 - 1.2) +
        '" rx="11" ry="4.6" fill="' +
        col +
        '" stroke="' +
        ink +
        '" stroke-width="1.2"/>';
    return (
      t +
      '<ellipse cx="' +
      x +
      '" cy="' +
      (by - (n - 1) * 4 - 1.2) +
      '" rx="6" ry="2.4" fill="none" stroke="' +
      mark +
      '" stroke-width="1.4"/>'
    );
  };
  const glass = ['#7a4a1e', '#2f6240', '#6a2c3c', '#3f556f', '#8a6a26', '#52406a', '#9a5a22'];
  let s =
    '<svg class="scene" width="' +
    W +
    '" height="' +
    H +
    '" viewBox="0 0 ' +
    W +
    ' ' +
    H +
    '" aria-hidden="true"><defs>' +
    '<linearGradient id="sWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1629"/><stop offset="1" stop-color="#432338"/></linearGradient>' +
    '<pattern id="sPap" width="30" height="44" patternUnits="userSpaceOnUse"><path d="M15 3L24 22L15 41L6 22Z" fill="#7a467e" fill-opacity=".1" stroke="#8a548e" stroke-opacity=".32" stroke-width="1.2"/><circle cx="15" cy="22" r="2.4" fill="#a874d6" fill-opacity=".3"/><circle cx="0" cy="0" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="30" cy="0" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="0" cy="44" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="30" cy="44" r="1.8" fill="#a874d6" fill-opacity=".24"/></pattern>' +
    '<radialGradient id="sGlow" cx="' +
    LX +
    '" cy="176" r="340" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc85e" stop-opacity=".6"/><stop offset=".3" stop-color="#f59f3c" stop-opacity=".3"/><stop offset="1" stop-color="#f59f3c" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sVig" cx="' +
    LX +
    '" cy="250" r="600" gradientUnits="userSpaceOnUse" gradientTransform="translate(' +
    LX +
    ' 0) scale(1.34 1) translate(-' +
    LX +
    ' 0)"><stop offset=".3" stop-color="#090407" stop-opacity="0"/><stop offset="1" stop-color="#090407" stop-opacity=".9"/></radialGradient>' +
    '<linearGradient id="sRail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a36a3a"/><stop offset=".45" stop-color="#6a4126"/><stop offset="1" stop-color="#2e1b10"/></linearGradient>' +
    '<linearGradient id="sFelt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c5440"/><stop offset="1" stop-color="#0f3329"/></linearGradient>' +
    '<radialGradient id="sPool" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#5fb98d" stop-opacity=".5"/><stop offset="1" stop-color="#5fb98d" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sMir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d7388"/><stop offset=".5" stop-color="#3d3348"/><stop offset="1" stop-color="#241b2c"/></linearGradient></defs>';
  /* the wall: paper above the chair rail, boards below it, a beam where it meets the ceiling */
  s +=
    '<rect width="' +
    W +
    '" height="' +
    (TY + 4) +
    '" fill="url(#sWall)"/><rect y="24" width="' +
    W +
    '" height="222" fill="url(#sPap)"/><rect width="' +
    W +
    '" height="22" fill="#24130d" stroke="' +
    ink +
    '" stroke-width="2"/><rect y="22" width="' +
    W +
    '" height="4" fill="#5a3520"/>';
  s += '<rect y="250" width="' + W + '" height="' + (TY - 246) + '" fill="#452719"/>';
  for (let x = 20; x < W; x += 40)
    s +=
      '<path d="M' +
      x +
      ' 253V' +
      TY +
      '" stroke="#1d100a" stroke-width="2"/><path d="M' +
      (x + 2.5) +
      ' 253V' +
      TY +
      '" stroke="#fff" stroke-opacity=".06" stroke-width="1.5"/>';
  s +=
    '<rect x="-2" y="242" width="' +
    (W + 4) +
    '" height="11" fill="#7a4a2b" stroke="' +
    ink +
    '" stroke-width="1.6"/><rect y="243.5" width="' +
    W +
    '" height="2.5" fill="#f0c088" fill-opacity=".5"/>';
  /* the back bar: a cabinet of two shelves and a mirror, along the wall to Silas's left as you look */
  s +=
    '<rect x="262" y="96" width="' +
    (W - 250) +
    '" height="' +
    (TY - 90) +
    '" fill="#2c1810" stroke="' +
    ink +
    '" stroke-width="2"/><rect x="254" y="86" width="' +
    (W - 240) +
    '" height="13" fill="#6a4026" stroke="' +
    ink +
    '" stroke-width="1.6"/><rect x="254" y="87.5" width="' +
    (W - 240) +
    '" height="2.5" fill="#f0c088" fill-opacity=".45"/>';
  s +=
    '<rect x="272" y="106" width="' +
    (W - 272) +
    '" height="' +
    (TY - 112) +
    '" fill="#3a2016"/><rect x="540" y="112" width="250" height="62" fill="url(#sMir)" stroke="#dcaa48" stroke-width="3"/><rect x="538" y="110" width="254" height="66" fill="none" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M560 172L610 114M580 172L620 126" stroke="#fff" stroke-opacity=".16" stroke-width="7"/>';
  s +=
    '<rect x="930" y="112" width="190" height="62" fill="url(#sMir)" stroke="#dcaa48" stroke-width="3"/><rect x="928" y="110" width="194" height="66" fill="none" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M950 172L996 114M968 172L1004 128" stroke="#fff" stroke-opacity=".16" stroke-width="7"/>';
  [182, 244, 300].forEach((y, r) => {
    let x = 286;
    while (x < W - 8) {
      if (r === 0 && x > 524 && x < 800) {
        x = 806;
        continue;
      }
      if (r === 0 && x > 914 && x < 1130) {
        x = 1136;
        continue;
      }
      const w = 12 + Math.floor(rnd() * 8),
        h = 30 + Math.floor(rnd() * 18);
      if (rnd() < 0.14) {
        x += w;
        continue;
      }
      s += bottle(x + w / 2, y, h, w, glass[Math.floor(rnd() * glass.length)], rnd() < 0.6);
      x += w + 5 + Math.floor(rnd() * 7);
    }
    s +=
      '<rect x="262" y="' +
      y +
      '" width="' +
      (W - 250) +
      '" height="7" fill="#6a4026" stroke="' +
      ink +
      '" stroke-width="1.5"/><rect x="263" y="' +
      (y + 1) +
      '" width="' +
      (W - 252) +
      '" height="2" fill="#f0c088" fill-opacity=".4"/>';
  });
  /* Silas, and the shadow he throws on the wall behind him, away from the lamp */
  s +=
    '<ellipse cx="74" cy="232" rx="82" ry="15" fill="#090407" fill-opacity=".36"/><path d="M-8 ' +
    TY +
    'Q-6 244 40 238L112 236Q150 250 158 ' +
    TY +
    'Z" fill="#090407" fill-opacity=".36"/>';
  s += '<svg x="34" y="180" width="144" height="144" viewBox="4 4 192 192">' + silasIn() + '</svg>';
  /* the table: its far rail, then the felt running toward you */
  s +=
    '<rect y="' +
    (TY + 14) +
    '" width="' +
    W +
    '" height="' +
    (H - TY - 14) +
    '" fill="url(#sFelt)"/><ellipse cx="' +
    (LX + 10) +
    '" cy="' +
    (TY + 64) +
    '" rx="360" ry="120" fill="url(#sPool)"/>';
  s +=
    '<path d="M-30 ' +
    (TY + 70) +
    'Q260 ' +
    (TY + 38) +
    ' 560 ' +
    (TY + 62) +
    'M-30 ' +
    (TY + 118) +
    'Q280 ' +
    (TY + 78) +
    ' 620 ' +
    (TY + 110) +
    'M70 ' +
    (TY + 57) +
    'L20 ' +
    H +
    'M190 ' +
    (TY + 50) +
    'L176 ' +
    H +
    'M310 ' +
    (TY + 50) +
    'L340 ' +
    H +
    'M430 ' +
    (TY + 54) +
    'L510 ' +
    H +
    'M560 ' +
    (TY + 62) +
    'Q860 ' +
    (TY + 86) +
    ' ' +
    (W + 30) +
    ' ' +
    (TY + 58) +
    'M620 ' +
    (TY + 110) +
    'Q900 ' +
    (TY + 140) +
    ' ' +
    (W + 30) +
    ' ' +
    (TY + 104) +
    'M560 ' +
    (TY + 60) +
    'L680 ' +
    H +
    'M700 ' +
    (TY + 70) +
    'L860 ' +
    H +
    'M850 ' +
    (TY + 78) +
    'L1050 ' +
    H +
    'M1010 ' +
    (TY + 74) +
    'L1240 ' +
    H +
    '" fill="none" stroke="#f2e6cb" stroke-opacity=".12" stroke-width="2"/>';
  s +=
    '<rect x="-2" y="' +
    TY +
    '" width="' +
    (W + 4) +
    '" height="17" rx="5" fill="url(#sRail)" stroke="' +
    ink +
    '" stroke-width="2"/><rect y="' +
    (TY + 2) +
    '" width="' +
    W +
    '" height="2.5" fill="#ffd9a0" fill-opacity=".6"/><rect y="' +
    (TY + 17) +
    '" width="' +
    W +
    '" height="7" fill="#000" fill-opacity=".3"/>';
  /* on the table: his bottle and glass, and the House's chips */
  s +=
    '<ellipse cx="226" cy="' +
    (TY + 13) +
    '" rx="30" ry="5" fill="#000" fill-opacity=".35"/>' +
    bottle(212, TY + 12, 66, 18, '#7a4a1e', true) +
    '<path d="M229 ' +
    (TY - 8) +
    'H245L243 ' +
    (TY + 13) +
    'H231Z" fill="#fff" fill-opacity=".16" stroke="#f2e6cb" stroke-opacity=".7" stroke-width="1.3"/><path d="M230.4 ' +
    (TY + 3) +
    'H243.6L243 ' +
    (TY + 12) +
    'H231.2Z" fill="#c9862e" fill-opacity=".85"/>';
  s +=
    '<ellipse cx="22" cy="' +
    (TY + 37) +
    '" rx="26" ry="6" fill="#000" fill-opacity=".35"/>' +
    stack(12, TY + 34, 5, '#b0262c', '#f2e6cb') +
    stack(30, TY + 38, 3, '#efe4c6', '#8a2f2a') +
    stack(-2, TY + 42, 2, '#3f93c2', '#f2e6cb');
  /* the lamp, hanging in front of him, and its light over everything */
  s +=
    '<rect width="' +
    W +
    '" height="' +
    H +
    '" fill="url(#sGlow)"/><path d="M' +
    LX +
    ' 22V134" stroke="' +
    ink +
    '" stroke-width="3.5"/><path d="M' +
    LX +
    ' 22V134" stroke="#c2923a" stroke-width="1.6" stroke-dasharray="3 3"/>';
  s +=
    '<circle cx="' +
    LX +
    '" cy="172" r="52" fill="#ffe9a8" fill-opacity=".16"/><circle cx="' +
    LX +
    '" cy="172" r="29" fill="#ffe9a8" fill-opacity=".3"/>';
  s +=
    '<path d="M' +
    (LX - 24) +
    ' 152H' +
    (LX + 24) +
    'L' +
    (LX + 9) +
    ' 134H' +
    (LX - 9) +
    'Z" fill="#8a6418" stroke="' +
    ink +
    '" stroke-width="1.6"/><path d="M' +
    (LX - 20) +
    ' 150H' +
    (LX - 2) +
    'L' +
    (LX - 5) +
    ' 137H' +
    (LX - 8) +
    'Z" fill="#f3d382" fill-opacity=".55"/>';
  s +=
    '<path d="M' +
    (LX - 11) +
    ' 152Q' +
    (LX - 19) +
    ' 174 ' +
    (LX - 8) +
    ' 192H' +
    (LX + 8) +
    'Q' +
    (LX + 19) +
    ' 174 ' +
    (LX + 11) +
    ' 152Z" fill="#ffd56e" stroke="' +
    ink +
    '" stroke-width="1.6"/><ellipse cx="' +
    LX +
    '" cy="176" rx="5" ry="11" fill="#fffbe6"/>';
  s +=
    '<rect x="' +
    (LX - 13) +
    '" y="191" width="26" height="7" rx="2" fill="#c2923a" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M' +
    (LX - 6) +
    ' 198H' +
    (LX + 6) +
    'L' +
    (LX + 3) +
    ' 206H' +
    (LX - 3) +
    'Z" fill="#8a6418" stroke="' +
    ink +
    '" stroke-width="1.3"/>';
  return (SCENE = s + '<rect width="' + W + '" height="' + H + '" fill="url(#sVig)"/></svg>');
}
/* the game's name, painted over the wall on the screens before a run */
const titleHTML = () =>
  '<div class="ttlw"><h1>Roulette builder</h1><p class="hint" data-a="debug" style="cursor:pointer">Build ' +
  BUILD +
  '</p></div>';
/* ---------- the tutorial ---------- */
/* a new save is offered the tutorial before the start screen */
function offerScreen() {
  return {
    k: 'scn',
    l: titleHTML(),
    r:
      '<div class="seat"><p class="msg">' +
      TS.offer() +
      '</p><button class="b big" data-a="learn">' +
      TS.learn() +
      '</button><div class="row"><button class="b" data-a="tutskip">' +
      TS.skip() +
      '</button></div><p class="hint">' +
      TS.offerNote() +
      '</p></div>',
  };
}
/* start a tutorial run: a real run, saved and logged like any other, whose first floor is guided. It takes the place of a saved run that was waiting */
function startTut() {
  P.tut.offered = true;
  keepProfile();
  held = null;
  R = E.walk.start(P);
  runId = 'run' + Date.now();
  started = new Date().toISOString();
  sel = buying = moving = card = own = selling = null;
  buys = [];
  fresh = [];
  lastPlaced = [];
  save();
}
/* a button as the tap the guiding is asked about */
const tapOf = (b) => ({
  a: b.dataset.a,
  id: +b.dataset.id,
  w: b.dataset.w,
  i: +b.dataset.i,
  k: b.dataset.k,
  v: b.dataset.v,
});
/* the guiding's panel: the step, Silas's line, the plain line, what to tap, and its own button when the beat has one */
function walkPanel() {
  const B = E.walk.beat(R, ui());
  return (
    '<div class="sil"><div class="in">' +
    silasSVG() +
    '<div class="tx"><div class="st0"><span>' +
    TS.stepOf(B.step, B.steps) +
    '</span><button class="lk' +
    (skipAsk ? ' on' : '') +
    '" data-a="tutskip">' +
    (skipAsk ? TS.leaveSure() : TS.leave()) +
    '</button></div>' +
    (B.silas ? '<div class="q">"' + B.silas + '"</div>' : '') +
    (B.plain ? '<div class="pl">' + B.plain + '</div>' : '') +
    (B.cue ? '<div class="cue">' + B.cue + '</div>' : '') +
    (B.button
      ? '<button class="b big" data-a="' + (B.real ? 'real' : 'ok') + '">' + B.button + '</button>'
      : '') +
    '</div></div></div>'
  );
}
/* one of the tutorial's two cards (E.cards), in the shelves' place: every chip type with what it covers, what it pays and the combos it is part of, over every combo's shape; or every chip ability with what it does.
   The ones this profile has not unlocked yet come last, dimmed, under a line that says so */
function guideCard(kind) {
  const K = E.cards[kind](R),
    two = !!K.combos;
  const cell = (r) =>
    '<div class="gc' +
    (r.locked ? ' lk' : '') +
    '">' +
    (two ? '<i class="ic chip" style="' + chipVar(r.id) + '"></i>' : '') +
    '<div><b' +
    (two ? '' : ' class="gold"') +
    '>' +
    r.name +
    '</b><small>' +
    r.line +
    (r.combos && r.combos.length
      ? ' ' +
        K.combosWord +
        ': ' +
        r.combos
          .map(
            (k) =>
              '<span class="cb" style="color:' +
              C.combos[k].color +
              '">' +
              C.combos[k].name +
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
    open = K.rows.filter((r) => !r.locked),
    locked = K.rows.filter((r) => r.locked);
  return (
    '<div class="seat own gcard u"><div class="oh"><small>' +
    K.title +
    '</small></div>' +
    grid(open) +
    (locked.length ? '<div class="glk">' + K.lockedTag + '</div>' + grid(locked) : '') +
    (two
      ? '<div class="cstrip">' +
        K.combos
          .map(
            (c) =>
              '<span class="cpill on" style="--cc:' +
              C.combos[c.id].color +
              '"><b>' +
              c.tag +
              '</b>' +
              c.shape +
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
const litSel = (B) =>
  B.lit
    .concat(B.show)
    .map((k) => LIT[k])
    .filter(Boolean)
    .join(',');
/* after a guided screen is drawn: the buttons this beat allows are marked, what it points at is lit, and everything else is dimmed.
   The screen's parts are the elements marked u */
function tutMark() {
  const B = E.walk.beat(R, ui()),
    lit = B.lit
      .map((k) => LIT[k])
      .filter(Boolean)
      .join(','),
    show = B.show
      .map((k) => LIT[k])
      .filter(Boolean)
      .join(','),
    now = ui();
  for (const el of app.querySelectorAll('.u')) {
    const bs = [...el.querySelectorAll('[data-a]')];
    if (el.dataset.a) bs.push(el);
    const ok = bs.filter((b) => !b.disabled && E.walk.can(R, tapOf(b), now)),
      on = lit ? [...el.querySelectorAll(lit)].concat(el.matches(lit) ? [el] : []) : [];
    on.forEach((x) => x.classList.add('tlit'));
    ok.forEach((b) => b.classList.add('tgo'));
    if (
      !ok.length &&
      !on.length &&
      !(show && (el.matches(show) || el.querySelector(show))) &&
      !el.classList.contains('gcard')
    )
      el.classList.add('tdim');
    else
      bs.forEach((b) => {
        if (!ok.includes(b) && !b.closest('.tlit')) b.classList.add('tdim');
      });
  }
}
/* the panel's own button (Next, Got it) is not ready for a moment after its panel comes up: until then it is drawn as any button that cannot be tapped, then it is marked like every tap a beat allows */
function panelReady() {
  clearTimeout(readyT);
  const b = app.querySelector('.sil [data-a=ok],.sil [data-a=real]');
  if (!b) return;
  const left = playing ? C.pace.beat : C.pace.beat - (Date.now() - beatAt);
  b.disabled = left > 0;
  b.classList.toggle('tgo', left <= 0);
  if (left > 0 && !playing) readyT = setTimeout(panelReady, left);
}
/* Silas's panel never lies over what its beat lights, shows or asks for. It sits at the foot of its column; when something of the beat's is there (the cylinder and the landed pocket after a spin,
   the Your pouch button in the shop), it moves to the free part of the column, the lowest one that holds it, and is no taller than that part.
   Lengths set on the panel are in its own pixels: the stage is scaled (--k) and on a wide stage the panel is too (zoom) */
function panelClear() {
  const s = app.querySelector('.sil');
  if (!s || !guiding()) return;
  const col = s.parentElement,
    sel = litSel(E.walk.beat(R, ui()));
  s.style.bottom = s.style.maxHeight = '';
  const k = +app.style.getPropertyValue('--k') || 1,
    cr = col.getBoundingClientRect(),
    gap = 6 * k;
  const keep = [...col.querySelectorAll((sel ? sel + ',' : '') + '.tgo')]
    .filter((x) => !s.contains(x) && getComputedStyle(x).visibility !== 'hidden')
    .map((x) => x.getBoundingClientRect())
    .filter((r) => r.height > 0)
    .sort((p, q) => p.top - q.top);
  if (!keep.length) return;
  const bands = [];
  let top = cr.top;
  for (const r of keep) {
    if (r.top - top > gap * 2) bands.push([top, r.top]);
    top = Math.max(top, r.bottom);
  }
  if (cr.bottom - top > gap * 2) bands.push([top, cr.bottom]);
  if (!bands.length) return;
  const put = () => {
    const z = parseFloat(getComputedStyle(s).zoom) || 1,
      h = s.getBoundingClientRect().height,
      band =
        bands
          .slice()
          .reverse()
          .find((q) => q[1] - q[0] - gap * 2 >= h) ||
        bands.slice().sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0];
    s.style.bottom = (cr.bottom - band[1] + gap) / k / z + 'px';
    s.style.maxHeight = (band[1] - band[0] - gap * 2) / k / z + 'px';
  };
  put();
  fitSil();
  put();
}
/* while a run is guided, what to tap (or what is lit) is scrolled into view in its own scrolling part. The stage is scaled, and on a wide stage so is the column, so screen pixels are divided by both */
function panelRoom() {
  if (!guiding()) return;
  const el =
      [...app.querySelectorAll('.tgo')].find((x) => !x.closest('.sil')) ||
      app.querySelector('.tlit'),
    sc = el && el.closest('.scr');
  if (!sc) return;
  const k =
      (+app.style.getPropertyValue('--k') || 1) *
      (+getComputedStyle(sc.closest('.zr,.rc') || sc).zoom || 1),
    r = el.getBoundingClientRect(),
    s = sc.getBoundingClientRect(),
    t = (r.top - s.top) / k,
    b = (r.bottom - s.top) / k;
  if (b > sc.clientHeight) sc.scrollTop += b - sc.clientHeight + 8;
  else if (t < 0) sc.scrollTop += t - 8;
}
/* the stage fills the screen: 640 by 360 scaled up or down to fit, wider or taller where the screen is (up to 1200 by 480: a phone inside an app can be over three times as wide as it is tall).
   A screen big enough to show it at over one and a half times its size (a laptop, a tablet on its side) gets a bigger stage up to that limit, not bigger words */
function fit() {
  const f = document.getElementById('fit'),
    w = f.clientWidth,
    h = f.clientHeight;
  if (!w || !h) return;
  const k0 = Math.min(h / 360, w / 640),
    k = Math.min(k0, Math.max(1.5, h / 480, w / 1200));
  SW = Math.min(w / k, 1200);
  SH = Math.min(h / k, 480);
  app.style.setProperty('--k', k);
  app.style.setProperty('--sw', SW);
  app.style.setProperty('--sh', SH);
  app.classList.toggle('wide', SW >= 1000);
  app.classList.toggle('tall', SH >= 440);
} /* wide: a stage with width to spare sets its words larger. tall: one with height to spare gives the shop's tiles and card more room */
addEventListener('resize', fit);
fit();
/* the stage is fitted to #fit, so it is fitted again whenever #fit changes size, and whenever the page comes back: a page opened from an iPhone's Home Screen gets its notch margins
   after it has loaded, and is handed stale sizes when it is turned or brought back from another app, with no resize sent. The page is also put back at its top: a stray scroll there leaves taps landing beside what is drawn */
function refit() {
  const k = app.style.getPropertyValue('--k'),
    w = SW,
    h = SH;
  if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  fit();
  dbgShow();
  if ((k !== app.style.getPropertyValue('--k') || w !== SW || h !== SH) && !roll && !playing)
    render();
}
const refitSoon = () => [0, 120, 400, 900].forEach((ms) => setTimeout(refit, ms));
if (window.ResizeObserver) new ResizeObserver(refit).observe(document.getElementById('fit'));
['orientationchange', 'pageshow', 'focus'].forEach((ev) => addEventListener(ev, refitSoon));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refitSoon();
});
if (window.visualViewport) visualViewport.addEventListener('resize', refit);
/* a fault finder, turned on and off by tapping the build number on the start screen (or ?debug in the address): a strip of what the browser says the screen is, and a dot where it says each tap landed */
let DBG = false,
  dbgTap = '';
try {
  DBG = /[?&]debug\b/.test(location.search) || localStorage.getItem('rb-debug') === '1';
} catch (e) {}
function dbgShow() {
  let d = document.getElementById('dbg');
  if (!DBG) {
    if (d) d.remove();
    return;
  }
  if (!d) {
    d = document.createElement('div');
    d.id = 'dbg';
    d.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;z-index:40;font:10px/1.25 monospace;color:#fff;background:#000c;padding:2px 6px;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(d);
  }
  const f = document.getElementById('fit').getBoundingClientRect(),
    a = app.getBoundingClientRect(),
    v = window.visualViewport,
    r = (x) => Math.round(x);
  d.textContent =
    'build ' +
    BUILD +
    ' | window ' +
    innerWidth +
    'x' +
    innerHeight +
    ' | view ' +
    (v
      ? r(v.width) +
        'x' +
        r(v.height) +
        ' at ' +
        r(v.offsetLeft) +
        ',' +
        r(v.offsetTop) +
        ' zoom ' +
        v.scale.toFixed(2)
      : 'none') +
    ' | scroll ' +
    r(scrollX) +
    ',' +
    r(scrollY) +
    ' | frame ' +
    [f.left, f.top, f.right, f.bottom].map(r).join(',') +
    ' | stage ' +
    [a.left, a.top, a.right, a.bottom].map(r).join(',') +
    ' (' +
    r(SW) +
    'x' +
    r(SH) +
    ')' +
    ' | ' +
    (navigator.standalone ? 'home screen' : 'browser') +
    (roll ? ' | rolling' : '') +
    (playing ? ' | tally' : '') +
    (dbgTap ? ' | tap ' + dbgTap : '');
}
function dbgDot(x, y, c) {
  const o = document.createElement('i');
  o.style.cssText =
    'position:fixed;z-index:41;width:14px;height:14px;margin:-7px;border-radius:50%;pointer-events:none;border:2px solid #fff;background:' +
    c +
    ';left:' +
    x +
    'px;top:' +
    y +
    'px';
  document.body.appendChild(o);
  setTimeout(() => o.remove(), 1200);
}
addEventListener(
  'touchstart',
  (e) => {
    if (!DBG) return;
    const t = e.touches[0];
    dbgDot(t.clientX, t.clientY, '#e33');
  },
  { passive: true, capture: true },
);
addEventListener(
  'click',
  (e) => {
    if (!DBG) return;
    const b = e.target.closest && e.target.closest('[data-a]');
    dbgDot(e.clientX, e.clientY, '#3c6');
    dbgTap =
      Math.round(e.clientX) +
      ',' +
      Math.round(e.clientY) +
      ' on ' +
      (b ? b.dataset.a : e.target.tagName.toLowerCase());
    setTimeout(dbgShow, 0);
  },
  true,
);
/* ---------- screens ---------- */
function startScreen() {
  const chars = Object.keys(E.CHARS).filter((c) => C.chars[c]),
    open = (c) => E.openWith(P.unlocked, 'char', c);
  if (!pickChar || !open(pickChar)) pickChar = chars.find(open);
  const chals = C.challenges.map((x, k) => k).filter((k) => E.openWith(P.unlocked, 'challenge', k));
  if (!chals.includes(pickChal)) pickChal = 0;
  const locked = Object.keys(C.unlocks).filter(
    (u) => !P.unlocked.includes(u) && chals.includes(E.needsLevel(u)),
  ); /* a goal for a challenge that is not open yet stays out of the list */
  let h = oldSave
    ? '<div class="paper oldrun"><p class="bad">Your last run is from an older version of the game, so it can\'t be continued.</p></div>'
    : ''; /* on paper, like the rules under it, so it reads against the shelf */
  h +=
    '<div class="seat whos"><small>Who do you play as?</small>' +
    chars
      .map(
        (c) =>
          '<button class="b who' +
          (pickChar === c ? ' on' : '') +
          '" data-a="char" data-v="' +
          c +
          '"' +
          (open(c) ? '' : ' disabled') +
          '><b>' +
          C.chars[c].name +
          '</b><small>' +
          E.charText(c) +
          (open(c) ? '' : ' Unlock: ' + E.say.unlock(E.lockOf('char', c)).how + '.') +
          '</small></button>',
      )
      .join('') +
    '</div>';
  if (chals.length > 1)
    h +=
      '<div class="seat"><small>Challenge</small><div class="grid g' +
      Math.min(4, chals.length) +
      '">' +
      chals
        .map(
          (k) =>
            '<button class="b' +
            (pickChal === k ? ' on' : '') +
            '" data-a="chal" data-v="' +
            k +
            '">' +
            C.challenges[k].name +
            (k ? '<small>targets x' + C.challenges[k].targets + '</small>' : '') +
            '</button>',
        )
        .join('') +
      '</div></div>';
  h +=
    '<div class="paper rules"><p><b>Betting:</b> ' +
    E.say.betRule() +
    '</p><p><b>Scoring:</b> ' +
    E.say.scoreRule() +
    '</p><p><b>Combos:</b> ' +
    Object.keys(C.combos)
      .map((k) => '<span class="m">' + C.combos[k].name + '.</span> ' + E.say.comboRule(k))
      .join(' ') +
    '</p><p><b>The chamber:</b> ' +
    E.say.chamberRule() +
    '</p><p><b>The posse:</b> ' +
    E.say.posseRule() +
    '</p><p><b>The zeros:</b> ' +
    E.say.zeroRule() +
    '</p><p><b>The run:</b> ' +
    E.say.runRule() +
    '</p></div>';
  h +=
    '<div class="seat"><small>Unlocks · ' +
    P.unlocked.length +
    ' of ' +
    Object.keys(C.unlocks).length +
    ' · reach goals to unlock more</small>' +
    (locked.length ? goalRows(locked) : '<p class="hint">Everything is unlocked.</p>') +
    '</div>';
  return {
    k: 'scn',
    l:
      titleHTML() +
      '<button class="b how' +
      (howAsk ? ' on' : '') +
      '" data-a="how">' +
      (howAsk ? TS.howSure() : TS.how()) +
      '</button>' +
      (lastRun() ? '<button class="b how" data-a="copy">' + E.say.copyLast() + '</button>' : '') +
      (C.playtest
        ? '<button class="b how' +
          (resetAsk ? ' on' : '') +
          '" data-a="resetp">' +
          (resetAsk ? E.say.resetSure() : E.say.resetAll()) +
          '</button>'
        : ''),
    r: h,
    foot: held
      ? '<div class="svd"><small>' +
        E.say.savedRun(held.R) +
        '</small><div class="row"><button class="b' +
        (dropAsk ? ' on' : '') +
        '" data-a="new">' +
        (dropAsk ? E.say.newRunSure() : E.say.newRun()) +
        '</button><button class="b big" data-a="resume">' +
        E.say.resumeRun() +
        '</button></div></div>'
      : '<button class="b big" data-a="new">Sit down</button>',
  };
}
/* the floor's bill, posted where you can read it before you play: every round's target, and the boss with its rule */
function floorScreen() {
  const f = E.floorOf(R.round),
    plan = E.floorPlan(R);
  return {
    k: 'scn',
    cls: 'flr',
    r:
      '<div class="paper bill u"><h1>' +
      E.say.floorTitle(f) +
      '</h1>' +
      plan
        .map(
          (p) =>
            '<div class="it' +
            (p.boss ? ' bossr' : '') +
            '"><div>' +
            (p.boss
              ? '<b class="bad">' +
                E.say.bossName(p.boss) +
                '</b><br><small>' +
                E.bossText(p.boss) +
                '</small>'
              : 'Round ' + p.round) +
            '</div><b>' +
            num(p.target) +
            '</b></div>',
        )
        .join('') +
      '<p class="hint">' +
      E.say.floorRule() +
      '</p><p class="hint"><b>' +
      C.chars[R.char].name +
      ':</b> ' +
      E.charText(R.char) +
      '</p></div>',
    foot: '<button class="b big" data-a="enter">Start floor ' + f + '</button>',
  };
}
/* ---------- the tally ---------- */
/* One ball of a spin, as the rows of the slate: where it stopped, each chip's win or loss, each bonus Score, each thing that changed the Mult, what was added after Mult, and the sum.
   A Posseman's row carries its name; one done a second time by a copier says so.
   Every row is also a step of the tally (data-st, counted in T.k across the balls), in the order the engine applied it. A step carries what the counters read once it has fired
   (data-s the Score so far, data-m the Mult so far, data-t the total once Score has met Mult) and the thing on screen that pops with it (data-pop: 'pk' and the ball for its pocket, 'slot', 'cash', 'p' and a place in the posse).
   Mult the way the engine works it out: everything added is added up, then the slot's multipliers (they add to each other), then the Possemen's (they multiply), then a boss cap */
function ballHTML(L, k, n, T) {
  const col = L.pocket.red ? 'red' : E.isZero(L.pocket.num) ? 'green' : 'black',
    hit = L.hits.length > 0,
    fx = (x) => +(+x).toFixed(2);
  let s = 0,
    m = C.chamber.baseMult,
    t = null,
    add = 0,
    tm = 1,
    pt = 1;
  const at = (pop, aft) =>
    ' data-st="' +
    T.k++ +
    '" data-s="' +
    s +
    '" data-m="' +
    m +
    '"' +
    (t == null ? '' : ' data-t="' + t + '"') +
    (aft ? ' data-aft="1"' : '') +
    (pop ? ' data-pop="' + pop + '"' : '');
  const row = (ic, l, r, pop, aft) =>
    '<div class="it st"' + at(pop, aft) + '>' + ic + '<div>' + l + '</div><b>' + r + '</b></div>';
  const I = (cls, c) => '<i class="ic ' + cls + '" style="--c:' + c + '"></i>',
    chipI = (x) => '<i class="ic chip" style="' + chipVar(x.type) + '"></i>',
    modI = (e) => I('', MC(e.mod)),
    posI = (e) => I('pst', RC(C.posse[e.id].rarity));
  const mrow = (ic, l, x, pop) => {
      add += x;
      m = fx(add);
      return row(ic, l, '<span class="m">+' + x + ' Mult</span>', pop);
    },
    pn = (e) => (e.copy ? E.say.copied(e.id) : C.posse[e.id].name);
  /* a Posseman's place in the posse as it is now (one that left has none) */
  const place = (e) =>
      L0.left.some((x) => x.k === e.k) ? '' : 'p' + (e.k - L0.left.filter((x) => x.k < e.k).length),
    L0 = R.last,
    pk = 'pk' + k;
  let h =
    '<div class="lb"><div class="bh st"' +
    at(pk) +
    '>' +
    ptile(L.pocket) +
    '<small>' +
    (n > 1 ? 'Ball ' + (k + 1) + ': ' : '') +
    (L.missed.length
      ? (n > 1 ? 'bounces' : 'The ball bounces') +
        ' off ' +
        E.andJoin(L.missed) +
        " (doesn't count) and lands on "
      : n > 1
        ? 'lands on '
        : 'The ball lands on ') +
    col +
    ' ' +
    L.pocket.num +
    '.</small></div>';
  if (hit)
    L.hits.forEach((x) => {
      s += x.chips;
      h += row(
        chipI(x),
        E.betName(x.type, x.where) + ' wins',
        '<span class="c">+' + x.chips + '</span>',
      );
    });
  else h += '<div class="bad st"' + at() + '>None of your chips cover it.</div>';
  const extra = L.posseScore > 0;
  if (hit || L.total || extra)
    L.misses.forEach((x) => {
      s += x.chips;
      h += row(
        chipI(x),
        E.betName(x.type, x.where) + ' loses',
        '<span class="bad">' + -x.chips + '</span>',
      );
    });
  if (L.pocketChips) {
    s += L.pocketChips;
    h += row(
      I('', KC('chips')),
      C.kinds.chips.name + ' pocket',
      '<span class="c">+' + L.pocketChips + '</span>',
      pk,
    );
  }
  L.slotBy
    .filter((e) => e.chips)
    .forEach((e) => {
      s += e.chips;
      h += row(
        modI(e),
        C.mods[e.mod].name + ' modifier',
        '<span class="c">+' + e.chips + '</span>',
        'slot',
      );
    });
  L.posseBy
    .filter((e) => e.score)
    .forEach((e) => {
      s += e.score;
      h += row(posI(e), pn(e), '<span class="c">+' + e.score + '</span>', place(e));
    });
  if (L.floorBy) {
    s = L.chips;
    const fk = R.posse.findIndex((x) => x.id === L.floorBy);
    h += row(
      I('pst', RC(C.posse[L.floorBy].rarity)),
      C.posse[L.floorBy].name,
      '<span class="c">' + E.say.atLeast(L.chips) + '</span>',
      fk < 0 ? '' : 'p' + fk,
    );
  }
  s = L.chips;
  if (!L.total) {
    m = L.mult;
    t = L.total;
    return (
      h +
      (hit || extra
        ? '<div class="bad st"' + at() + '>' + E.say.noNet(hit) + '</div>'
        : '<i class="st"' + at() + '></i>') +
      '</div>'
    );
  }
  if (L.chips > 0) {
    add = L.slotMult;
    m = fx(add);
    h += row(
      '<i class="ic" style="--c:#51535e;box-shadow:0 0 0 1px #000,inset 0 0 0 2px var(--brass2)"></i>',
      'Slot ' + (L.slot + 1) + ' fires',
      '<span class="m">x' + L.slotMult + '</span>',
      'slot',
    );
    if (L.pocketMult) h += mrow(I('', KC('mult')), C.kinds.mult.name + ' pocket', L.pocketMult, pk);
    L.combos.forEach((c) => {
      h += mrow(I('dia', C.combos[c.id].color), C.combos[c.id].name, c.mult);
    });
    if (L.abilityMult) h += mrow(I('', KC('mult')), 'Chip abilities', L.abilityMult);
    if (L.heroMult) h += mrow('<i class="ic star"></i>', C.chars[R.char].name, L.heroMult);
    L.posseBy
      .filter((e) => e.mult)
      .forEach((e) => {
        h += mrow(posI(e), pn(e), e.mult, place(e));
      });
    L.slotBy
      .filter((e) => e.times !== 1)
      .forEach((e) => {
        tm += e.times - 1;
        m = fx(add * tm * pt);
        h += row(
          modI(e),
          C.mods[e.mod].name + ' modifier',
          '<span class="m">Mult x' + e.times + '</span>',
          'slot',
        );
      });
    L.posseBy
      .filter((e) => e.times !== 1)
      .forEach((e) => {
        pt *= e.times;
        m = fx(add * tm * pt);
        h += row(posI(e), pn(e), '<span class="m">Mult x' + e.times + '</span>', place(e));
      });
    if (L.cap != null) {
      m = L.cap;
      h += row(
        '<i class="ic sk"></i>',
        'Boss rule',
        '<span class="bad">Mult capped at ' + L.cap + '</span>',
      );
    }
  }
  /* Score meets Mult: the total shows, then what is added after Mult goes on top of it */
  m = L.mult;
  t = L.total - L.after;
  h += '<i class="st"' + at() + '></i>';
  L.posseBy
    .filter((e) => e.after)
    .forEach((e) => {
      t += e.after;
      h += row(
        posI(e),
        pn(e),
        '<span class="gold">+' + e.after + ' after Mult</span>',
        place(e),
        1,
      );
    });
  t = L.total;
  const cash = [
    L.pocketCash ? [C.kinds.cash.name + ' pocket', L.pocketCash, I('', KC('cash'))] : null,
  ]
    .concat(
      L.slotBy
        .filter((e) => e.cash)
        .map((e) => [C.mods[e.mod].name + ' modifier', e.cash, modI(e)]),
      [L.abilityCash ? ['Chip abilities', L.abilityCash, I('', KC('cash'))] : null],
    )
    .filter(Boolean);
  h += cash
    .map((x) =>
      row(x[2], x[0], '<span class="k-cash">+$' + x[1] + '</span>', 'cash', L.after ? 1 : 0),
    )
    .join('');
  return (
    h +
    (n > 1
      ? '<div class="it st"' +
        at('', L.after ? 1 : 0) +
        '><div></div><b>' +
        calcLine(L) +
        ' = <span class="gold">' +
        num(L.total) +
        '</span></b></div>'
      : '') +
    '</div>'
  );
}
/* a ball's sum: Score x Mult, plus what was added after Mult */
const calcLine = (L) =>
  '<span class="c">' +
  L.chips +
  ' Score</span> x <span class="m">' +
  L.mult +
  ' Mult</span>' +
  (L.after ? ' + <span class="gold">' + L.after + '</span>' : '');
/* the same sum as the two counters under the slate: Score and Mult run while the tally plays, then the total shows */
const calcRun = (L) =>
  '<span class="c"><b class="vs">' +
  L.chips +
  '</b> Score</span> x <span class="m"><b class="vm">' +
  L.mult +
  '</b> Mult</span><span class="tl">' +
  (L.after ? '<span class="aft"> + <span class="gold">' + L.after + '</span></span>' : '') +
  ' <span class="eq">= <span class="t">' +
  num(L.total) +
  '</span></span></span>';
/* what each Posseman added over the balls of a spin, as short words, by its place in the posse as it is now (one that left the posse has no place) */
function gaveNow(L) {
  const sumBy = {};
  L.balls.forEach((b) =>
    b.posseBy.forEach((e) => {
      const s = (sumBy[e.k] = sumBy[e.k] || { score: 0, mult: 0, times: 1, after: 0 });
      s.score += e.score;
      s.mult += e.mult;
      s.after += e.after;
      s.times = Math.max(s.times, e.times);
    }),
  );
  const out = {};
  Object.keys(sumBy).forEach((k) => {
    if (L.left.some((x) => x.k === +k)) return;
    out[+k - L.left.filter((x) => x.k < +k).length] = E.say.gave(sumBy[k]);
  });
  return out;
}
/* after a spin, at Silas's table: your posse on the wall, the slate with every row of the tally, the chamber on the felt with the slot that fired at the top, the counters and the way on */
function resultScreen() {
  const L = R.last,
    done = R.score >= E.target(R),
    n = L.balls.length,
    one = L.balls[0],
    T = { k: 0 };
  let h = L.balls.map((b, k) => ballHTML(b, k, n, T)).join('');
  if (L.locked) h += '<p class="hint bad">' + E.say.lockedBy(L.locked) + '</p>';
  if (L.kept) h += '<p class="hint gold">' + E.say.kept(L.kept) + '</p>';
  if (L.back) h += '<p class="hint gold">' + E.say.back(L.back) + '</p>';
  if (L.left.length) h += '<p class="hint bad">' + E.say.left(L.left.map((x) => x.id)) + '</p>';
  const sum =
    n === 1
      ? '<div class="calc u"><span>' + calcRun(one) + '</span></div>'
      : '<div class="calc multi u"><span><span class="run">' +
        calcRun(L.balls[n - 1]) +
        '</span><span class="fin">This spin: <span class="t">' +
        num(L.total) +
        '</span></span></span></div>';
  return {
    k: 'scn',
    cls: 'res',
    l:
      '<div class="gun">' +
      cylHTML(null, L.slot, { fired: true, flat: !!(L.boss && E.BOSSES[L.boss].flat) }) +
      '<div class="land' +
      (n > 2 ? ' many' : '') +
      '">' +
      L.balls
        .map((b) =>
          ptile(b.pocket, pks(b.pocket).length ? '<small>' + klab(b.pocket) + '</small>' : ''),
        )
        .join('') +
      '</div></div>',
    top: posseRow({ gave: gaveNow(L) }),
    r: posCard() + '<div class="slate ledger u">' + h + '</div>',
    foot:
      sum +
      '<button class="b big u" data-a="next">' +
      (done
        ? R.round >= E.roundsInRun()
          ? 'Target reached. See your win'
          : 'Target reached. Go to the shop'
        : R.spinsLeft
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
    N = steps.length,
    L = R.last,
    tg = E.target(R),
    pre = R.score - L.total;
  const calc = root.querySelector('.calc'),
    vs = calc.querySelector('.vs'),
    vm = calc.querySelector('.vm'),
    tl = calc.querySelector('.tl'),
    vt = tl.querySelector('.t'),
    aft = calc.querySelector('.aft');
  const top = app.querySelector('.top'),
    scw = top.querySelector('.scw'),
    cashB = top.querySelector('.cashv b'),
    sc = root.querySelector('.zr .scr');
  const fin = {
      s: vs.textContent,
      m: vm.textContent,
      t: vt.textContent,
      scw: scw.innerHTML,
      cash: cashB.textContent,
    },
    P = C.pace.tally,
    dur = Math.max(P.min, Math.min(P.max, P.whole / (N + 1)));
  const me = (playing = { i: 0, timers: [], ghost: null, finish });
  const later = (f, ms) =>
    me.timers.push(
      setTimeout(() => {
        if (playing === me) f();
      }, ms),
    );
  const again = (el, cls) => {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  };
  /* a counter runs from what it reads to its new value in a few quick ticks */
  const run = (el, to) => {
    const from = +el.textContent;
    if (isNaN(from) || from === +to) {
      el.textContent = to;
      return;
    }
    again(el, 'bumpv');
    [0.4, 0.75].forEach((f, j) =>
      later(
        () => {
          el.textContent = Math.round(from + (to - from) * f);
        },
        dur * 0.18 * (j + 1),
      ),
    );
    later(() => {
      el.textContent = to;
    }, dur * 0.54);
  };
  let cash = R.cash - L.cash;
  root.classList.add('play');
  app.dataset.playing = '1';
  scw.innerHTML = '<span class="sclab">' + C.kinds.chips.name + '</span>' + barIn(pre, tg);
  cashB.textContent = '$' + cash;
  vs.textContent = 0;
  vm.textContent = C.chamber.baseMult;
  const lands = root.querySelectorAll('.land .ptile');
  function fire(el) {
    el.classList.add('shown');
    const d = el.dataset,
      pop = d.pop || '';
    if (el.classList.contains('bh') && +d.st > 0) {
      vs.textContent = 0;
      vm.textContent = d.m;
      tl.classList.remove('on');
      if (aft) aft.classList.remove('on');
    } /* the next ball starts over */
    run(vs, d.s);
    run(vm, d.m);
    if (d.t != null) {
      if (!tl.classList.contains('on')) {
        tl.classList.add('on');
        vt.textContent = num(+d.t);
        again(vt, 'bumpv');
      } else if (vt.textContent !== num(+d.t)) {
        vt.textContent = num(+d.t);
        again(vt, 'bumpv');
      }
      if (d.aft && aft) aft.classList.add('on');
    }
    if (pop === 'slot') again(root.querySelector('.gun .slot.up'), 'pop');
    else if (pop === 'cash') {
      const b = el.querySelector('.k-cash');
      cash += b ? +b.textContent.replace(/\D/g, '') : 0;
      cashB.textContent = '$' + cash;
      again(top.querySelector('.cashv'), 'bump');
    } else if (pop[0] === 'p' && pop[1] === 'k') {
      const j = +pop.slice(2);
      again(root.querySelectorAll('.bh .ptile')[j], 'pop');
      if (lands[j]) {
        lands[j].classList.add('shown');
        again(lands[j], 'pop');
      }
    } else if (pop[0] === 'p') {
      const pm = root.querySelector('.pm[data-k="' + pop.slice(1) + '"]');
      if (pm) {
        pm.classList.add('popd');
        again(pm, 'pop');
      }
    }
    again(el.querySelector('.ic'), 'pop');
    if (sc && el.offsetParent) {
      const b = el.offsetTop + el.offsetHeight + 6;
      if (b > sc.scrollTop + sc.clientHeight) sc.scrollTop = b - sc.clientHeight;
    }
  }
  function step() {
    if (me.i >= N) {
      bank();
      return;
    }
    fire(steps[me.i++]);
    later(step, dur);
  }
  /* the total leaves the counters for the bar, and the bar fills */
  function bank() {
    vs.textContent = fin.s;
    vm.textContent = fin.m;
    vt.textContent = fin.t;
    tl.classList.add('on');
    if (aft) aft.classList.add('on');
    root.classList.remove('play');
    const from = (root.querySelector('.calc .fin .t') || vt).getBoundingClientRect(),
      to = top.querySelector('.bar').getBoundingClientRect(),
      k = +app.style.getPropertyValue('--k') || 1;
    if (!L.total || !from.width) {
      finish();
      return;
    }
    const g = (me.ghost = document.createElement('div'));
    g.className = 'ghost';
    g.textContent = '+' + num(L.total);
    g.style.fontSize = 24 * k + 'px';
    g.style.transform = 'translate(' + from.left + 'px,' + from.top + 'px)';
    document.body.appendChild(g);
    void g.offsetWidth;
    g.style.transform =
      'translate(' +
      (to.left + to.width / 2 - from.width / 2) +
      'px,' +
      (to.top - 2 * k) +
      'px) scale(.6)';
    g.style.opacity = '.4';
    later(finish, 430);
  }
  function finish() {
    if (playing !== me) return;
    playing = null;
    beatAt = Date.now();
    panelReady();
    me.timers.forEach(clearTimeout);
    if (me.ghost) me.ghost.remove();
    root.classList.remove('play');
    vs.textContent = fin.s;
    vm.textContent = fin.m;
    vt.textContent = fin.t;
    tl.classList.add('on');
    if (aft) aft.classList.add('on');
    cashB.textContent = fin.cash;
    const was = scw.querySelector('.bar i');
    scw.innerHTML = fin.scw;
    const b = scw.querySelector('.bar'),
      i = b.querySelector('i'),
      p = b.style.getPropertyValue('--p');
    if (L.total && was) {
      b.style.setProperty('--p', Math.min(1, pre / tg));
      void i.offsetWidth;
      b.style.setProperty('--p', p);
      again(b, 'bump');
      if (R.score >= tg && pre < tg) again(scw.querySelector('.tgt'), 'bump');
    }
    delete app.dataset.playing;
  }
  later(step, calm() ? 0 : 180);
}
/* the table: the wheel on the felt, and over it the slot that fires on this spin; beside it your posse, the boss rule, and the slate of what this spin can score; your hand and Spin on the near rail.
   Picking a spot for a chip takes the slate's place until it is done. A Posseman's card, the whole chamber and a folded boss rule are read over the wheel (o.over), so the column beside it stays as it is.
   A stage with room for it keeps the cylinder beside the slate as well (big). So does any stage for the tutorial beat that lights the cylinder (nothing is bet in that beat).
   A beat that only keeps the cylinder in view (the spin after it) keeps it where the stage is wide enough for the slate and the spot picker beside it (roomy); there it stays beside the picker too.
   On a narrower stage the table has its usual layout and the chamber strip above it shows the slot */
function placeScreen() {
  const k = R.placed.length,
    act = E.canAct(R),
    balls = E.ballsOf(R, R.slot),
    fate = R.fate.slice(0, balls),
    flat = !!(E.bossNow(R) && E.BOSSES[E.bossNow(R)].flat);
  const ow = orow == null || !(k || R.held.some((x) => !x.locked)) ? null : orow.split(':'),
    lit = ow ? (E.outcomes(R, R.placed, 4, +ow[0])[+ow[1]] || {}).pockets : null;
  const w =
    '<div class="wbox">' +
    wheelSVG({
      bets: betsNow(),
      combos: E.combosAt(R),
      fate,
      land: lit || undefined,
      hub2: balls > 1 ? balls + ' balls' : '',
    }) +
    '</div>' +
    (fate.length ? '<p class="hint gold">' + E.say.fate(fate.length) + '</p>' : '');
  const pick = sel != null && R.hand.some((x) => x.id === sel),
    gb = guiding() ? E.walk.beat(R, ui()) : null,
    roomy = SW >= 760,
    shown = !!gb && (gb.lit.includes('gun') || (roomy && gb.show.includes('gun'))),
    big = (SH >= 440 && roomy) || shown,
    cham = chamOpen;
  const key =
      posOpen != null && R.posse[posOpen]
        ? 'p'
        : bossOpen && E.isBossRound(R.round)
          ? 'b'
          : cham
            ? 'c'
            : null,
    fresh = key !== ovKey;
  ovKey = key;
  const slate =
    '<div class="slate u" data-sk="s">' +
    (act === 'slot'
      ? '<p class="hint gold" style="margin-top:0">' + E.say.actSlot() + '</p>'
      : '') +
    (k || R.held.some((x) => !x.locked) ? outBox() : '<p class="msg">' + E.say.tapChip() + '</p>') +
    heldHTML() +
    comboStrip() +
    '<p class="hint" style="margin-bottom:0">Tap a chip you placed to take it back.</p></div>';
  return {
    k: 'tbl',
    cls: 'bet' + (pick ? ' pick' : '') + (E.isBossRound(R.round) ? ' bossr' : ''),
    head: chamLine({ act, flat, open: key === 'c' }),
    l: w,
    over:
      key === 'p'
        ? posCard(fresh)
        : key === 'b'
          ? bossLine(true, fresh)
          : key === 'c'
            ? chamCard(act, fresh)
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
              cylHTML(act === 'slot' ? 'act' : null, null, { turn: turned }) +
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
      (k || R.held.length ? '' : ' disabled') +
      '>Spin</button></div>',
  };
}
/* the shop, in the saloon. Silas on the left with your chamber and the note about what comes next under him; the shelves fill the right, every offer a card;
   along the bottom your posse, the way in to your pouch and your wheel, and the way on. The round's pay is the slip on the top rail, beside your cash.
   A buying step, your chamber, your pouch or your wheel opens in the whole right side with its way back; a Posseman's card opens in the shelves' place */
function shopScreen() {
  const cl = R.cleared,
    nextR = R.round + 1,
    nf = E.floorOf(nextR),
    bossIn = nf * (C.house.rounds + 1) - nextR,
    newFloor = nf !== E.floorOf(R.round);
  if (!buying && E.opened(R) >= 0) buying = { i: E.opened(R), a: {} };
  if (buying) own = null;
  if (buying || (card != null && !R.offers[card])) card = null;
  const tb = guiding() ? E.walk.beat(R, ui()) : null;
  const open = moving || own === 'chamber';
  const under =
    '<div class="under"><button class="chb u" data-a="own" data-v="chamber" aria-label="Your chamber">' +
    cylHTML() +
    '</button>' +
    '<div class="ownb u">' +
    ['chamber', 'pouch', 'wheel']
      .map(
        (v) =>
          '<button class="b' +
          ((v === 'chamber' ? open : own === v) ? ' on' : '') +
          '" data-a="own" data-v="' +
          v +
          '"><span>Your ' +
          v +
          '</span></button>',
      )
      .join('') +
    '</div>' +
    '<div class="note paper u"><small class="bh">' +
    E.say
      .bossAhead(bossIn)
      .split(' · ')
      .map((x, j) => (j ? '<i>' + x + '</i>' : x))
      .join(' ') +
    '</small><p>' +
    E.bossText(E.bossOf(R, nf)) +
    '</p></div></div>';
  if (tb && tb.card) return { k: 'scn', cls: 'shp pick', l: under, r: guideCard(tb.card) };
  if (buying) return { k: 'scn', cls: 'shp pick', l: under, r: pickerShop() };
  if (open) return { k: 'scn', cls: 'shp', l: under, r: chamberPanel() };
  if (own)
    return { k: 'scn', cls: 'shp', l: under, r: own === 'pouch' ? pouchPanel() : wheelPanel() };
  const me = posOpen != null && R.posse[posOpen];
  const band =
    '<div class="band"><div class="pz u">' +
    posseRow({
      slots: true,
      cap:
        '<small>' +
        E.say.posseTitle(R) +
        '</small><span class="hint">' +
        (R.posse.length ? E.say.posseOrder() : E.say.posseEmpty()) +
        '</span>',
    }) +
    (R.posse.length >= C.posseMax
      ? '<small class="ptab">' + E.say.posseTitle(R) + '</small>'
      : '') +
    '</div>' +
    '<button class="b big u" data-a="round">' +
    (newFloor ? 'On to floor ' + nf : 'Start round ' + nextR) +
    '</button></div>';
  return {
    k: 'scn',
    cls: 'shp',
    l: under,
    r: me
      ? '<div class="seat own cardp u"><div class="oh">' +
        backBtn() +
        '</div>' +
        posCard() +
        '</div>'
      : '<div class="shop2' +
        (R.posse.length >= C.posseMax ? ' full' : '') +
        '">' +
        shelfHTML() +
        counterHTML() +
        '</div>',
    foot: band,
  };
}
function overScreen() {
  const won = R.over === 'won',
    best = R.stats.max.bestSpin;
  let h = won
    ? '<div class="paper bill"><h1 style="text-align:center">You beat the house</h1><p class="msg good" style="text-align:center">You cleared all ' +
      C.house.floors +
      ' floors as ' +
      C.chars[R.char].name +
      (R.challenge ? ', on ' + C.challenges[R.challenge].name : '') +
      '.</p></div>'
    : '<div class="paper bill"><p class="msg bad" style="margin:0">Out of spins on ' +
      (E.isBossRound(R.round) ? 'the boss of floor ' + E.floorOf(R.round) : 'round ' + R.round) +
      '. You scored ' +
      num(R.score) +
      ' (target ' +
      num(E.target(R)) +
      ').</p></div>';
  h +=
    '<div class="seat' +
    (won ? ' gold' : '') +
    '" style="text-align:center"><small>Biggest spin</small><div class="calc"><span class="t">' +
    num(best) +
    '</span></div></div>' +
    freshHTML();
  const r = (won ? '<p class="msg" style="margin-top:0">Your build</p>' : '') + buildHTML();
  return {
    k: 'scn',
    foot: C.playtest
      ? '<div class="svd"><div class="row"><button class="b" data-a="copy">' +
        E.say.copyRun() +
        '</button><button class="b big" data-a="again">Play again</button></div></div>'
      : '<button class="b big" data-a="again">Play again</button>',
    r:
      h +
      r +
      '<div class="seat"><small>The run</small><table><tr><th>Rd</th><th>Bets</th><th>Landed</th><th>Score</th><th>Mult</th><th>Total</th></tr>' +
      R.log
        .map(
          (l) =>
            '<tr><td>' +
            l.round +
            '</td><td>' +
            l.placed +
            '</td><td>' +
            l.landed +
            '</td><td>' +
            l.chips +
            '</td><td>x' +
            String(l.mult).replace(/ /g, ', x') +
            '</td><td>' +
            num(l.total) +
            '</td></tr>',
        )
        .join('') +
      '</table></div>',
  };
}
/* the rail across the top: the round, the Score gauge while there is a target to fill, spins left (a cartridge each) and cash. In the shop the round's pay is a slip on the rail, beside the cash it added to, and the next target has a plate of its own */
function topStrip() {
  const b =
      roll ||
      R.phase === 'place' ||
      R.phase === 'result' ||
      (R.phase === 'over' && R.over !== 'won'),
    boss = E.isBossRound(R.round),
    left = roll ? roll.spins : R.spinsLeft;
  return (
    '<div class="top u' +
    (R.phase === 'shop' ? ' shp' : '') +
    '"><span class="rnd' +
    (boss ? ' boss' : '') +
    '">' +
    (boss ? '<b class="bad">Boss</b> · round' : 'Round') +
    ' <b>' +
    R.round +
    '</b> of ' +
    E.roundsInRun() +
    '</span>' +
    (b
      ? '<span class="scw"><span class="sclab">' +
        C.kinds.chips.name +
        '</span>' +
        bar() +
        '</span>'
      : R.phase === 'shop'
        ? '<span class="payline paper">' +
          (R.cleared.boss ? 'Boss beaten' : 'Round ' + R.cleared.round + ' cleared') +
          ' with ' +
          num(R.cleared.score) +
          ' (target ' +
          num(R.cleared.target) +
          '). ' +
          E.say.clearedPay(R.cleared) +
          (R.cleared.off ? ' ' + E.say.bossOff(R.cleared.off) : '') +
          '</span><span class="nxt">Next target: <b>' +
          num(
            E.floorOf(R.round + 1) !== E.floorOf(R.round)
              ? E.targetOf(R.round + 1, R.challenge)
              : E.targetFor(R, R.round + 1),
          ) +
          '</b></span>'
        : '<span class="sp"></span>') +
    (R.phase === 'shop' || R.phase === 'floor' || R.phase === 'over'
      ? ''
      : '<span class="spl"><span>Spins left <b>' +
        left +
        '</b></span><span class="bul">' +
        Array.from(
          { length: Math.max(C.spins, left) },
          (x, i) => '<i' + (i < left ? '' : ' class="x"') + '></i>',
        ).join('') +
        '</span></span>') +
    '<span class="cashv"><i class="coin"></i><span>Cash <b>$' +
    (roll ? roll.cash : R.cash) +
    '</b></span></span></div>'
  );
}
/* a screen under the rail. o.k 'tbl': the table, with the wheel (o.l) on the left, the rest (o.r) on the right and the near rail (o.foot) under it.
   o.k 'scn': the saloon behind everything, Silas's side on the left (o.l), then o.m when there is a middle part, then o.top pinned over o.r, and o.foot under it.
   panel: Silas's panel (a beat of the tutorial's guided floor), on the left over the wheel or under Silas */
function view(o, panel) {
  if (o.k === 'tbl')
    return (
      '<div class="view tbl' +
      (o.cls ? ' ' + o.cls : '') +
      '"><div class="lc">' +
      (o.head || '') +
      '<div class="wz"><div class="whl u">' +
      o.l +
      '</div>' +
      (o.over
        ? '<div class="ovl' + (panel ? ' hp' : '') + '" data-a="shut">' + o.over + '</div>'
        : '') +
      '</div>' +
      (panel || '') +
      '</div><div class="rc"><div class="scr main" data-sk="r">' +
      o.r +
      '</div>' +
      (o.foot != null ? '<div class="foot rail">' + o.foot + '</div>' : '') +
      '</div></div>'
    );
  return (
    '<div class="view scn ' +
    (o.cls || '') +
    (panel ? ' wp' : '') +
    '">' +
    sceneSVG() +
    '<div class="zl">' +
    (o.l || '') +
    (panel || '') +
    '</div>' +
    (o.m ? '<div class="zm"><div class="scr" data-sk="m">' + o.m + '</div></div>' : '') +
    '<div class="zr">' +
    (o.top || '') +
    '<div class="scr" data-sk="r">' +
    (o.r || '') +
    '</div>' +
    (o.foot ? '<div class="foot">' + o.foot + '</div>' : '') +
    '</div></div>'
  );
}
/* the ball rolling: the wheel with its ball and over it the slot that is firing, in words; the chamber with that slot at the top; and the posse as it was */
const rollScreen = () => ({
  k: 'tbl',
  head: chamLine({ slot: roll.slot, flat: roll.flat }),
  l:
    '<div class="wbox">' +
    wheelSVG({ wheel: roll.wheel, bets: roll.placed, fate: roll.fate, balls: roll.ends }) +
    '</div>',
  r:
    posseRow({ ids: roll.crew, bare: true }) +
    '<div class="plan"><div class="gunc">' +
    cylHTML(null, roll.slot, { fired: true, fire: true, flat: roll.flat }) +
    '</div><div class="pcol"><div class="slate"><p class="msg">The ball is rolling.</p></div></div></div>',
  foot:
    '<div class="fh"><div class="hand" style="grid-template-columns:repeat(' +
    Math.max(roll.placed.length, C.hand) +
    ',1fr)">' +
    roll.placed
      .map(
        (b) =>
          '<div class="chipc on" style="' +
          chipVar(b.type) +
          '"><i class="tok"></i><b>' +
          C.types[b.type].name +
          '</b><span class="w">' +
          E.spotName(b.type, b.where) +
          '</span></div>',
      )
      .join('') +
    '</div><button class="b big" disabled>Spin</button></div>',
});
/* each scrolling part keeps its place from one draw to the next while the screen stays the same; a chip just picked starts its spots from the top */
let scrKey = null,
  selWas = null;
function render() {
  keep();
  const key =
      (R ? R.phase : '') +
      (guiding() ? 't' : '') +
      (buying ? 'b' : '') +
      (moving ? 'm' : '') +
      (own || '') +
      (roll ? 'r' : ''),
    was = {};
  if (key === scrKey)
    app.querySelectorAll('[data-sk]').forEach((x) => {
      was[x.dataset.sk] = x.scrollTop;
    });
  if (sel != null && sel !== selWas) {
    delete was.r;
    delete was.p;
  }
  selWas = sel;
  scrKey = key;
  if (!R) app.innerHTML = view(P.tut.offered ? startScreen() : offerScreen());
  else if (roll) app.innerHTML = topStrip() + view(rollScreen());
  else {
    app.innerHTML =
      topStrip() +
      view(
        R.phase === 'floor'
          ? floorScreen()
          : R.phase === 'place'
            ? placeScreen()
            : R.phase === 'result'
              ? resultScreen()
              : R.phase === 'shop'
                ? shopScreen()
                : overScreen(),
        guiding() ? walkPanel() : '',
      );
    const play = tally && R.phase === 'result' && !calm();
    tally = false;
    turned = false;
    if (guiding()) tutMark();
    if (play) playTally();
  }
  app.querySelectorAll('[data-sk]').forEach((x) => {
    if (was[x.dataset.sk]) x.scrollTop = was[x.dataset.sk];
  });
  if (guiding()) {
    if (R.tutorial.at !== beatKey) {
      beatKey = R.tutorial.at;
      beatAt = Date.now();
    }
  } else beatKey = null;
  panelReady();
  fitNames();
  fitShop();
  fitSil();
  fitTable();
  panelClear();
  fitLedger();
  const pc = app.querySelector('.scr .pcard'),
    ps = pc && pc.closest('.scr');
  if (ps) {
    const b = pc.offsetTop + pc.offsetHeight + 8;
    if (b > ps.scrollTop + ps.clientHeight) ps.scrollTop = b - ps.clientHeight;
  } /* an open Posseman's card is scrolled into view */
  panelRoom();
}
/* The spin, shown: the wheel turns one way and slows; the ball runs the track the other way, loses speed, spirals in, hops once and settles in the pocket the engine chose, then rides the wheel as it coasts to rest.
   A ball that bounced off a pocket (a miss the slot rolled again) settles there first, then hops out and rolls on to the next. Several balls run together and land one after another.
   The engine has already decided all of it (res); this only shows it. Where everything is at a moment comes from the time since the start, so one loop draws it at the screen's own rate,
   moving the rotor and the balls with transform only; nothing is redrawn. The pocket lights and its number shows only once its ball has settled.
   A timer ends it as well, so it also finishes when frames are not being drawn (a hidden tab, the page check's instant timers). A tap ends it at the landed state (roll.skip).
   With less motion asked for, the balls are shown at rest at once */
function animate(res, placed, was) {
  const n = was.wheel.length,
    deg = 360 / n,
    still = calm(),
    mid = (i) => (i + 0.5) * deg,
    ease = (x) => x * x * (3 - 2 * x);
  const idx = (num) =>
    Math.max(
      0,
      was.wheel.findIndex((p) => p.num === num),
    );
  /* each ball's stops: the pockets it bounced off, then the one it lands on, and when it settles in each (seconds). It leaves the track 1.25s before its first stop */
  const B = res.balls.map((b, j) => {
    const stops = b.missed.map(idx).concat([b.index]),
      t = [C.pace.spin.settle + j * 0.3];
    for (let k = 1; k < stops.length; k++) t.push(t[k - 1] + 1.1);
    return {
      stops,
      t,
      turns: (C.pace.spin.ballTurns + j * 0.37) * 360 + ((b.index * 47) % 120),
      q: 2.2,
      done: false,
    };
  });
  const tEnd = Math.max(...B.map((b) => b.t[b.t.length - 1])) + 0.6,
    A =
      (C.pace.spin.wheelTurns + (tEnd > C.pace.spin.settle + 2 ? 1 : 0)) *
      360; /* the wheel comes to rest a little after the last ball has settled */
  roll = {
    ends: res.balls.map((b) => b.index),
    placed,
    score: was.score,
    spins: was.spins,
    slot: was.slot,
    cash: was.cash,
    wheel: was.wheel,
    flat: was.flat,
    crew: was.crew,
    fate: res.fate,
  };
  render();
  const wheel = app.querySelector('.wheel.spin'),
    rotor = wheel.querySelector('.rotor'),
    ballEls = [...wheel.querySelectorAll('.ball')],
    hub = wheel.querySelector('.hubt'),
    seen = {},
    rest = res.balls.map((b) => {
      const k = (seen[b.index] = (seen[b.index] || 0) + 1);
      return res.balls.filter((x) => x.index === b.index).length > 1
        ? WR.rest + 25 - k * 16
        : WR.rest;
    });
  const phi = (t) =>
    t >= tEnd
      ? 0
      : -A *
        Math.pow(
          1 - t / tEnd,
          2,
        ); /* the rotor: slows evenly to rest, ending where it stands on the table */
  /* a ball's place at a moment: its angle against the rotor, and how far out it is */
  function ballPos(b, j, t) {
    const T = b.t,
      last = T.length - 1;
    if (t >= T[last]) return [mid(b.stops[last]), rest[j]];
    if (t < T[0]) {
      const u = t / T[0],
        psi = mid(b.stops[0]) + b.turns * Math.pow(1 - u, b.q),
        s = (t - (T[0] - 1.25)) / 1.25,
        end = last ? WR.rest : rest[j];
      let f = 0;
      if (s > 0)
        f =
          s < 0.68
            ? Math.pow(s / 0.68, 2)
            : 1 -
              0.24 *
                Math.sin((Math.PI * (s - 0.68)) / 0.32) *
                (1 - (s - 0.68) / 0.32); /* in to the pockets, then one hop that dies away */
      return [psi, WR.track - (WR.track - end) * f];
    }
    let k = 1;
    while (t >= T[k])
      k++; /* on its way from stop k-1 to stop k: it sits a moment, then hops out and rolls on */
    const from = mid(b.stops[k - 1]),
      s = (t - T[k - 1] - 0.22) / (T[k] - T[k - 1] - 0.22);
    if (s <= 0) return [from, WR.rest];
    let d = (((from - mid(b.stops[k])) % 360) + 360) % 360;
    if (d > 180) d -= 360;
    if (!d) d = 360; /* the short way round; back to the same pocket is once round */
    const end = k === last ? rest[j] : WR.rest,
      far = Math.min(1, Math.abs(d) / 180);
    return [
      from - d * ease(s),
      WR.rest + (end - WR.rest) * s + (34 + 44 * far) * Math.sin(Math.PI * s) * (1 - 0.3 * s),
    ];
  }
  const landed = (j) => {
    if (B[j].done) return;
    B[j].done = true;
    const p = wheel.querySelector('.pkh[data-i="' + res.balls[j].index + '"]');
    if (p) p.classList.add('hot');
    const got = res.balls.filter((b, k) => B[k].done).map((b) => b.pocket.num);
    hub.textContent = got.join(' ');
    hub.style.fontSize = (got.length > 2 ? 24 : got.length > 1 ? 37 : 60) + 'px';
    wheel.classList.add('landed');
  };
  function draw(t) {
    const f = phi(t);
    rotor.style.transform = 'rotate(' + f.toFixed(2) + 'deg)';
    B.forEach((b, j) => {
      const p = ballPos(b, j, t);
      ballEls[j].style.transform = ballAt(f + p[0], p[1]);
      if (t >= b.t[b.t.length - 1]) landed(j);
    });
  }
  let raf = 0,
    start = 0,
    ended = false;
  const done = () => {
    roll = null;
    lastPlaced = placed;
    tally = true;
    save();
    render();
  };
  const end = () => {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    draw(tEnd);
    timer = setTimeout(done, still ? 900 : 450);
  };
  const frame = (now) => {
    if (ended) return;
    if (!start) start = now;
    const t = (now - start) / 1000;
    if (t >= tEnd) {
      end();
      return;
    }
    draw(t);
    raf = requestAnimationFrame(frame);
  };
  roll.skip = end;
  if (still) {
    end();
    return;
  }
  draw(0);
  raf = requestAnimationFrame(frame);
  timer = setTimeout(end, tEnd * 1000 + 150);
}
/* the table as it stands before a spin, for the ball animation */
const wasNow = () => {
  const flat = !!(E.bossNow(R) && E.BOSSES[E.bossNow(R)].flat);
  return {
    score: R.score,
    spins: R.spinsLeft,
    slot: R.slot,
    cash: R.cash,
    flat,
    wheel: JSON.parse(JSON.stringify(R.wheel)),
    crew: R.posse.map((m) => m.id),
  };
};
document.addEventListener('click', (e) => {
  if (playing) {
    playing.finish();
    return;
  } /* a tap anywhere while the tally plays skips to its end */
  if (roll) {
    if (roll.skip) roll.skip();
    return;
  } /* a tap while the ball rolls shows it landed */
  const b = e.target.closest('[data-a]'),
    asked = skipAsk;
  if (asked && (!b || b.disabled || b.dataset.a !== 'tutskip'))
    skipAsk = false; /* a tap anywhere but on Sure? puts Skip the rest back */
  if (!b || b.disabled) {
    if (asked || howAsk || selling != null) {
      howAsk = false;
      selling = null;
      render();
    }
    return;
  } /* and so it does How to play and a chip's Remove */
  const a = b.dataset.a,
    ph = R && R.phase;
  if (a === 'copy') {
    copyRun(b);
    return;
  }
  if (a === 'debug') {
    DBG = !DBG;
    try {
      localStorage.setItem('rb-debug', DBG ? '1' : '0');
    } catch (e) {}
    dbgShow();
    return;
  }
  /* the tutorial's own buttons. Learn to play and How to play start a tutorial run; How to play asks first when a saved run would be replaced. Skip (on the offer) goes to the start screen;
     Skip the rest (in a guided run) asks first, then ends the guiding: the run goes on as a normal run (the tutorial takes back its extra chip) */
  if (a !== 'how') howAsk = false;
  if (a === 'how' && held && !howAsk) {
    howAsk = true;
    render();
    return;
  }
  if (a === 'learn' || a === 'how') {
    howAsk = false;
    startTut();
    window.scrollTo(0, 0);
    render();
    return;
  }
  if (a === 'tutskip') {
    if (guiding()) {
      if (!skipAsk) {
        skipAsk = true;
        render();
        return;
      }
      skipAsk = false;
      E.walk.skip(R);
      own = card = null;
      save();
    } else {
      P.tut.offered = true;
      keepProfile();
    }
    window.scrollTo(0, 0);
    render();
    return;
  }
  /* a guided run: only the tap its beat waits for does anything. That tap is then done below, through the same actions as in any run, and the guiding is told (E.walk.after).
     The panel's own buttons do nothing but move the guiding on */
  const g = guiding(),
    tap = g ? tapOf(b) : null,
    at0 = g ? R.tutorial.at : null;
  if (g) {
    if (!E.walk.can(R, tap, ui())) {
      if (asked) render();
      return;
    }
    if (a === 'ok' || a === 'real') {
      if (Date.now() - beatAt < C.pace.beat) return;
      E.walk.after(R, tap);
      render();
      return;
    }
  }
  if (a !== 'cut') selling = null;
  if (a !== 'possell') posSell = null;
  if (!/^pos/.test(a)) posOpen = null;
  if (a !== 'cham' && a !== 'act') chamOpen = false;
  if (a !== 'boss') bossOpen = false;
  if (!/^(own|cut|move|movefrom|moveto|movecancel)$/.test(a))
    own = null; /* what is open over the shelves closes on any tap but its own */
  if (a !== 'orow') orow = null;
  if (a !== 'offer')
    card = null; /* a card on the counter is put away by any tap but one on a tile */
  if (a !== 'new') dropAsk = false;
  if (a === 'resetp') {
    if (resetAsk) {
      E.resetProgress(P);
      keepProfile();
    }
    resetAsk = !resetAsk;
    render();
    return;
  }
  resetAsk = false;
  if (a === 'char') {
    pickChar = b.dataset.v;
  } else if (a === 'chal') {
    pickChal = +b.dataset.v;
  } else if (a === 'again') {
    R = null;
    buying = moving = sel = null;
  } else if (a === 'resume') {
    if (held) {
      pickUp(held);
      sel = buying = moving = null;
      save();
    }
  } else if (a === 'new' && held && !dropAsk) {
    dropAsk = true;
  } else if (a === 'new') {
    held = null;
    dropAsk = false;
    R = E.newRun({ char: pickChar, challenge: pickChal, profile: P });
    runId = 'run' + Date.now();
    started = new Date().toISOString();
    sel = buying = moving = null;
    buys = [];
    fresh = [];
    lastPlaced = [];
    save();
  } else if (!R) return;
  else if (a === 'enter') {
    E.enter(R);
  } else if (a === 'orow') {
    orow = orow === b.dataset.i ? null : b.dataset.i;
  } else if (a === 'cham') {
    chamOpen = !chamOpen;
  } /* the chamber strip: the whole chamber over the wheel, and away again. A tap on the card, or on anything else, puts it away (shut does nothing more) */
  else if (a === 'boss') {
    bossOpen = !bossOpen;
  } /* a folded boss rule: all of it over the wheel */
  else if (a === 'pos') {
    const k = +b.dataset.k;
    posOpen = posOpen === k ? null : k;
    if (posOpen != null) sel = null;
    moving = null;
  } else if (a === 'own') {
    const v = b.dataset.v;
    own = own === v || (v === 'chamber' && moving) ? null : v;
    moving = null;
  } else if (a === 'shopback') {
    moving = null;
  } else if (a === 'posl' || a === 'posr') {
    const to = posOpen + (a === 'posl' ? -1 : 1);
    if (E.movePosse(R, posOpen, to)) {
      posOpen = to;
      save();
    }
  } else if (a === 'possell') {
    if (posSell !== posOpen) posSell = posOpen;
    else {
      const me = R.posse[posOpen];
      if (me && E.sell(R, posOpen)) {
        buys.push('R' + R.round + ' sold ' + C.posse[me.id].name);
        save();
      }
      posSell = posOpen = null;
    }
  } else if (a === 'act') {
    E.act(R, { s: +b.dataset.v });
  } else if (a === 'chip') {
    const id = +b.dataset.id;
    if (R.placed.some((p) => p.id === id)) {
      E.unplace(R, id);
      sel = null;
    } else if (E.room(R) > 0) sel = sel === id ? null : id;
  } else if (a === 'spot') {
    const c = R.hand.find((x) => x.id === sel),
      w = c && E.spots(c.type).find((x) => String(x) === b.dataset.w);
    if (c && E.place(R, sel, w)) sel = null;
  } else if (a === 'spin') {
    const placed = betsNow(),
      was = wasNow();
    const res = E.spin(R, g ? E.walk.land(R) : undefined);
    if (res) {
      sel = null;
      if (g) E.walk.after(R, tap);
      save();
      animate(res, placed, was);
      return;
    }
  } /* a guided spin lands where its beat says */
  else if (a === 'next') {
    E.next(R);
    buying = moving = null;
    if (R.over) bankRun();
    if (R.phase === 'shop' || R.phase === 'over') save();
  } else if (a === 'offer') {
    const i = +b.dataset.i;
    card = card === i ? null : i;
    moving = null;
  } /* a tile: its card goes on the counter, or comes off it */
  else if (a === 'buy') {
    moving = null;
    const i = +b.dataset.i,
      o = R.offers[i];
    if (E.OFFERS[o.cat].opens && !o.open) {
      if (!E.open(R, i)) {
        render();
        return;
      }
      buys.push(
        'R' +
          R.round +
          ' opened ' +
          E.offerText(o).name +
          ': ' +
          o.items.map((x) => E.offerText(x).name).join(', '),
      );
      save();
    }
    buying = { i, a: {} };
    tryBuy();
  } else if (a === 'back' && buying) {
    buying.a = {};
  } else if (a === 'pick' && buying) {
    buying.a[b.dataset.k] = +b.dataset.v;
    tryBuy();
  } else if (a === 'cancel') {
    if (buying) card = buying.i;
    buying = null;
  } /* back to the shelves, with the card you were buying from still on the counter */
  else if (a === 'move') {
    moving = {};
    own = 'chamber';
  } else if (a === 'movefrom') moving = { from: +b.dataset.s, k: +b.dataset.k };
  else if (a === 'moveto' && moving) {
    const m = R.chamber[moving.from].mods[moving.k];
    if (E.moveMod(R, moving.from, moving.k, +b.dataset.v)) {
      buys.push(
        'R' +
          R.round +
          ' moved ' +
          C.mods[m.id].name +
          ' from slot ' +
          (moving.from + 1) +
          ' to ' +
          (+b.dataset.v + 1),
      );
      save();
    }
    moving = null;
  } else if (a === 'movecancel') moving = null;
  else if (a === 'cut') {
    const id = +b.dataset.id,
      c = R.pouch.find((x) => x.id === id);
    if (selling !== id) selling = id;
    else {
      if (c && E.cut(R, id)) {
        buys.push('R' + R.round + ' removed ' + chipTag(c));
        save();
      }
      selling = null;
    }
  } else if (a === 'reroll') {
    if (E.reroll(R)) buys.push('R' + R.round + ' new offers');
  } else if (a === 'round') {
    E.nextRound(R);
    buying = moving = sel = null;
  }
  if (g) {
    E.walk.after(R, tap);
    if (R.tutorial.at !== at0) own = null;
  } /* when the beat moves on, what of yours was open is put away */
  turned = ph === 'result' && !!R && R.phase === 'place';
  render();
});
/* load the profile, then the saved run. A run from an older build cannot be continued: it is kept aside under rb-run-old and the start screen says so, unless that run had already ended */
let oldSave = false;
try {
  const raw = localStorage.getItem('rb-profile');
  if (raw) {
    let k = null;
    try {
      k = JSON.parse(raw);
    } catch (e) {}
    if (E.canLoadProfile(k)) {
      P = k;
      E.settle(P);
    }
  }
} catch (e) {} /* settle: a profile from an older build gets everything its counts already earn */
try {
  const raw = localStorage.getItem('rb-run');
  if (raw) {
    let k = null;
    try {
      k = JSON.parse(raw);
    } catch (e) {}
    if (k && E.canLoad(k.R)) {
      if (k.R.over) {
        pickUp(k);
        bankRun();
      } else held = k;
    } else {
      localStorage.setItem('rb-run-old', raw);
      oldSave = !(k && k.R && k.R.over);
    }
  }
} catch (e) {}
if (held && !P.tut.offered) {
  P.tut.offered = true;
  keepProfile();
} /* a save with a run in progress is not a new one: it gets the start screen, where the run waits, not the tutorial's offer */
document.getElementById('rot').insertAdjacentHTML('afterbegin', silasSVG());
addEventListener('resize', () => {
  if (!roll && !playing) render();
});
render();
