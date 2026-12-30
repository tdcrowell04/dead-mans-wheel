// The betting screen (placeScreen): the spots of the chip picked up, the slate of what this spin can bring, the combos, your hand, the chips kept on the table and the boss rule.
// fitTable makes it fit with nothing to scroll after it is drawn.

import engine from '../engine.js';
import { CFG, app, state, guiding, ui } from './state.js';
import { formatNumber, chipVar, posseRow, posseCard } from './pieces.js';
import { cylinderHTML, chamberLine, chamberCard } from './cylinder.js';
import { wheelSVG } from './wheel.js';

/* the bets on the table right now, as { type, where }, for the wheel's pips */
export const betsNow = () =>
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
/* after the betting screen is drawn it is made to fit with nothing to scroll, a step at a time and only as far as needed.
   What must show (cut(1)): the slate's first row; or the question and the first row of spots, and every spot of a bet with up to 6.
   For that the boss rule is set a size smaller; on a wide stage the column's larger words are stepped down toward the stage's own size; the posse is put away while a spot is picked;
   and last the boss rule is folded to two lines, and a tap on it shows all of it over the wheel.
   While a bet with up to 12 spots still has some out of view (cut(2)), the posse is put away and a wide stage's words are stepped down for it too. Bets with more spots scroll their own rows.
   A card over the wheel keeps clear of Silas's panel, and the chamber on its card is drawn as large as leaves room for what its modifiers do */
export function fitTable() {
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
/* the table: the wheel on the felt, and over it the slot that fires on this spin; beside it your posse, the boss rule, and the slate of what this spin can score; your hand and Spin on the near rail.
   Picking a spot for a chip takes the slate's place until it is done. A Posseman's card, the whole chamber and a folded boss rule are read over the wheel (options.over), so the column beside it stays as it is.
   A stage with room for it keeps the cylinder beside the slate as well (big). So does any stage for the tutorial beat that lights the cylinder (nothing is bet in that beat).
   A beat that only keeps the cylinder in view (the spin after it) keeps it where the stage is wide enough for the slate and the spot picker beside it (roomy); there it stays beside the picker too.
   On a narrower stage the table has its usual layout and the chamber strip above it shows the slot */
export function placeScreen() {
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
