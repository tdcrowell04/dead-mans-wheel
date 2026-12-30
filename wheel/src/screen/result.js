// The result screen and its tally: resultScreen draws a spin's slate finished, one ball at a time (ballHTML), and playTally replays it line by line right after a roll.
// fitLedger sets a slate with many lines tighter.

import engine from '../engine.js';
import { CFG, app, state, calm } from './state.js';
import {
  formatNumber,
  kindColor,
  modColor,
  chipVar,
  pocketKinds,
  kindLabel,
  pocketTile,
  barIn,
  rarityColor,
  posseRow,
  posseCard,
} from './pieces.js';
import { cylinderHTML } from './cylinder.js';
import { panelReady } from './guide.js';

/* a spin's ledger with more lines than its part of the screen holds is set tighter, so its first line is not pushed out of view under the posse */
export function fitLedger() {
  const scroller = app.querySelector('.res .zr>.scr'),
    ledger = scroller && scroller.querySelector('.ledger');
  if (ledger && scroller.scrollHeight > scroller.clientHeight + 1) ledger.classList.add('tight');
}
/* One ball of a spin, as the rows of the slate: where it stopped, each chip's win or loss, each bonus Score, each thing that changed the Mult, what was added after Mult, and the sum.
   A Posseman's row carries its name; one done a second time by a copier says so.
   Every row is also a step of the tally (data-st, counted in stepCounter.k across the balls), in the order the engine applied it. A step carries what the counters read once it has fired
   (data-s the Score so far, data-m the Mult so far, data-t the total once Score has met Mult) and the thing on screen that pops with it (data-pop: 'pk' and the ball for its pocket, 'slot', 'cash', 'p' and a place in the posse).
   Mult the way the engine works it out: everything added is added up, then the slot's multipliers (they add to each other), then the Possemen's (they multiply), then a boss cap */
function ballHTML(ball, ballIndex, ballCount, stepCounter) {
  const color = ball.pocket.red ? 'red' : engine.isZero(ball.pocket.num) ? 'green' : 'black',
    hit = ball.hits.length > 0,
    roundTo2 = (value) => +(+value).toFixed(2);
  let score = 0,
    mult = CFG.chamber.baseMult,
    total = null,
    add = 0,
    times = 1,
    posseTimes = 1;
  const at = (pop, after) =>
    ' data-st="' +
    stepCounter.k++ +
    '" data-s="' +
    score +
    '" data-m="' +
    mult +
    '"' +
    (total == null ? '' : ' data-t="' + total + '"') +
    (after ? ' data-aft="1"' : '') +
    (pop ? ' data-pop="' + pop + '"' : '');
  const row = (icon, left, right, pop, after) =>
    '<div class="it st"' +
    at(pop, after) +
    '>' +
    icon +
    '<div>' +
    left +
    '</div><b>' +
    right +
    '</b></div>';
  const iconTag = (className, tint) =>
      '<i class="ic ' + className + '" style="--c:' + tint + '"></i>',
    chipIcon = (hitChip) => '<i class="ic chip" style="' + chipVar(hitChip.type) + '"></i>',
    modIcon = (effect) => iconTag('', modColor(effect.mod)),
    posseIcon = (effect) => iconTag('pst', rarityColor(CFG.posse[effect.id].rarity));
  const multRow = (icon, left, amount, pop) => {
      add += amount;
      mult = roundTo2(add);
      return row(icon, left, '<span class="m">+' + amount + ' Mult</span>', pop);
    },
    posseName = (effect) =>
      effect.copy ? engine.say.copied(effect.id) : CFG.posse[effect.id].name;
  /* a Posseman's place in the posse as it is now (one that left has none) */
  const place = (effect) =>
      last.left.some((gone) => gone.k === effect.k)
        ? ''
        : 'p' + (effect.k - last.left.filter((gone) => gone.k < effect.k).length),
    last = state.run.last,
    pocketKey = 'pk' + ballIndex;
  let html =
    '<div class="lb"><div class="bh st"' +
    at(pocketKey) +
    '>' +
    pocketTile(ball.pocket) +
    '<small>' +
    (ballCount > 1 ? 'Ball ' + (ballIndex + 1) + ': ' : '') +
    (ball.missed.length
      ? (ballCount > 1 ? 'bounces' : 'The ball bounces') +
        ' off ' +
        engine.andJoin(ball.missed) +
        " (doesn't count) and lands on "
      : ballCount > 1
        ? 'lands on '
        : 'The ball lands on ') +
    color +
    ' ' +
    ball.pocket.num +
    '.</small></div>';
  if (hit)
    ball.hits.forEach((hitChip) => {
      score += hitChip.chips;
      html += row(
        chipIcon(hitChip),
        engine.betName(hitChip.type, hitChip.where) + ' wins',
        '<span class="c">+' + hitChip.chips + '</span>',
      );
    });
  else html += '<div class="bad st"' + at() + '>None of your chips cover it.</div>';
  const extra = ball.posseScore > 0;
  if (hit || ball.total || extra)
    ball.misses.forEach((missChip) => {
      score += missChip.chips;
      html += row(
        chipIcon(missChip),
        engine.betName(missChip.type, missChip.where) + ' loses',
        '<span class="bad">' + -missChip.chips + '</span>',
      );
    });
  if (ball.pocketChips) {
    score += ball.pocketChips;
    html += row(
      iconTag('', kindColor('chips')),
      CFG.kinds.chips.name + ' pocket',
      '<span class="c">+' + ball.pocketChips + '</span>',
      pocketKey,
    );
  }
  ball.slotBy
    .filter((effect) => effect.chips)
    .forEach((effect) => {
      score += effect.chips;
      html += row(
        modIcon(effect),
        CFG.mods[effect.mod].name + ' modifier',
        '<span class="c">+' + effect.chips + '</span>',
        'slot',
      );
    });
  ball.posseBy
    .filter((effect) => effect.score)
    .forEach((effect) => {
      score += effect.score;
      html += row(
        posseIcon(effect),
        posseName(effect),
        '<span class="c">+' + effect.score + '</span>',
        place(effect),
      );
    });
  if (ball.floorBy) {
    score = ball.chips;
    const floorIndex = state.run.posse.findIndex((posseman) => posseman.id === ball.floorBy);
    html += row(
      iconTag('pst', rarityColor(CFG.posse[ball.floorBy].rarity)),
      CFG.posse[ball.floorBy].name,
      '<span class="c">' + engine.say.atLeast(ball.chips) + '</span>',
      floorIndex < 0 ? '' : 'p' + floorIndex,
    );
  }
  score = ball.chips;
  if (!ball.total) {
    mult = ball.mult;
    total = ball.total;
    return (
      html +
      (hit || extra
        ? '<div class="bad st"' + at() + '>' + engine.say.noNet(hit) + '</div>'
        : '<i class="st"' + at() + '></i>') +
      '</div>'
    );
  }
  if (ball.chips > 0) {
    add = ball.slotMult;
    mult = roundTo2(add);
    html += row(
      '<i class="ic" style="--c:#51535e;box-shadow:0 0 0 1px #000,inset 0 0 0 2px var(--brass2)"></i>',
      'Slot ' + (ball.slot + 1) + ' fires',
      '<span class="m">x' + ball.slotMult + '</span>',
      'slot',
    );
    if (ball.pocketMult)
      html += multRow(
        iconTag('', kindColor('mult')),
        CFG.kinds.mult.name + ' pocket',
        ball.pocketMult,
        pocketKey,
      );
    ball.combos.forEach((combo) => {
      html += multRow(
        iconTag('dia', CFG.combos[combo.id].color),
        CFG.combos[combo.id].name,
        combo.mult,
      );
    });
    if (ball.abilityMult)
      html += multRow(iconTag('', kindColor('mult')), 'Chip abilities', ball.abilityMult);
    if (ball.heroMult)
      html += multRow('<i class="ic star"></i>', CFG.chars[state.run.char].name, ball.heroMult);
    ball.posseBy
      .filter((effect) => effect.mult)
      .forEach((effect) => {
        html += multRow(posseIcon(effect), posseName(effect), effect.mult, place(effect));
      });
    ball.slotBy
      .filter((effect) => effect.times !== 1)
      .forEach((effect) => {
        times += effect.times - 1;
        mult = roundTo2(add * times * posseTimes);
        html += row(
          modIcon(effect),
          CFG.mods[effect.mod].name + ' modifier',
          '<span class="m">Mult x' + effect.times + '</span>',
          'slot',
        );
      });
    ball.posseBy
      .filter((effect) => effect.times !== 1)
      .forEach((effect) => {
        posseTimes *= effect.times;
        mult = roundTo2(add * times * posseTimes);
        html += row(
          posseIcon(effect),
          posseName(effect),
          '<span class="m">Mult x' + effect.times + '</span>',
          place(effect),
        );
      });
    if (ball.cap != null) {
      mult = ball.cap;
      html += row(
        '<i class="ic sk"></i>',
        'Boss rule',
        '<span class="bad">Mult capped at ' + ball.cap + '</span>',
      );
    }
  }
  /* Score meets Mult: the total shows, then what is added after Mult goes on top of it */
  mult = ball.mult;
  total = ball.total - ball.after;
  html += '<i class="st"' + at() + '></i>';
  ball.posseBy
    .filter((effect) => effect.after)
    .forEach((effect) => {
      total += effect.after;
      html += row(
        posseIcon(effect),
        posseName(effect),
        '<span class="gold">+' + effect.after + ' after Mult</span>',
        place(effect),
        1,
      );
    });
  total = ball.total;
  const cash = [
    ball.pocketCash
      ? [CFG.kinds.cash.name + ' pocket', ball.pocketCash, iconTag('', kindColor('cash'))]
      : null,
  ]
    .concat(
      ball.slotBy
        .filter((effect) => effect.cash)
        .map((effect) => [CFG.mods[effect.mod].name + ' modifier', effect.cash, modIcon(effect)]),
      [
        ball.abilityCash
          ? ['Chip abilities', ball.abilityCash, iconTag('', kindColor('cash'))]
          : null,
      ],
    )
    .filter(Boolean);
  html += cash
    .map((entry) =>
      row(
        entry[2],
        entry[0],
        '<span class="k-cash">+$' + entry[1] + '</span>',
        'cash',
        ball.after ? 1 : 0,
      ),
    )
    .join('');
  return (
    html +
    (ballCount > 1
      ? '<div class="it st"' +
        at('', ball.after ? 1 : 0) +
        '><div></div><b>' +
        calcLine(ball) +
        ' = <span class="gold">' +
        formatNumber(ball.total) +
        '</span></b></div>'
      : '') +
    '</div>'
  );
}
/* a ball's sum: Score x Mult, plus what was added after Mult */
const calcLine = (ball) =>
  '<span class="c">' +
  ball.chips +
  ' Score</span> x <span class="m">' +
  ball.mult +
  ' Mult</span>' +
  (ball.after ? ' + <span class="gold">' + ball.after + '</span>' : '');
/* the same sum as the two counters under the slate: Score and Mult run while the tally plays, then the total shows */
const calcRun = (ball) =>
  '<span class="c"><b class="vs">' +
  ball.chips +
  '</b> Score</span> x <span class="m"><b class="vm">' +
  ball.mult +
  '</b> Mult</span><span class="tl">' +
  (ball.after ? '<span class="aft"> + <span class="gold">' + ball.after + '</span></span>' : '') +
  ' <span class="eq">= <span class="t">' +
  formatNumber(ball.total) +
  '</span></span></span>';
/* what each Posseman added over the balls of a spin, as short words, by its place in the posse as it is now (one that left the posse has no place) */
function gaveNow(result) {
  const sumBy = {};
  result.balls.forEach((ball) =>
    ball.posseBy.forEach((effect) => {
      const total = (sumBy[effect.k] = sumBy[effect.k] || {
        score: 0,
        mult: 0,
        times: 1,
        after: 0,
      });
      total.score += effect.score;
      total.mult += effect.mult;
      total.after += effect.after;
      total.times = Math.max(total.times, effect.times);
    }),
  );
  const out = {};
  Object.keys(sumBy).forEach((position) => {
    if (result.left.some((gone) => gone.k === +position)) return;
    out[+position - result.left.filter((gone) => gone.k < +position).length] = engine.say.gave(
      sumBy[position],
    );
  });
  return out;
}
/* after a spin, at Silas's table: your posse on the wall, the slate with every row of the tally, the chamber on the felt with the slot that fired at the top, the counters and the way on */
export function resultScreen() {
  const result = state.run.last,
    done = state.run.score >= engine.target(state.run),
    ballCount = result.balls.length,
    firstBall = result.balls[0],
    stepCounter = { k: 0 };
  let html = result.balls
    .map((ball, ballIndex) => ballHTML(ball, ballIndex, ballCount, stepCounter))
    .join('');
  if (result.locked) html += '<p class="hint bad">' + engine.say.lockedBy(result.locked) + '</p>';
  if (result.kept) html += '<p class="hint gold">' + engine.say.kept(result.kept) + '</p>';
  if (result.back) html += '<p class="hint gold">' + engine.say.back(result.back) + '</p>';
  if (result.left.length)
    html += '<p class="hint bad">' + engine.say.left(result.left.map((gone) => gone.id)) + '</p>';
  const sum =
    ballCount === 1
      ? '<div class="calc u"><span>' + calcRun(firstBall) + '</span></div>'
      : '<div class="calc multi u"><span><span class="run">' +
        calcRun(result.balls[ballCount - 1]) +
        '</span><span class="fin">This spin: <span class="t">' +
        formatNumber(result.total) +
        '</span></span></span></div>';
  return {
    k: 'scn',
    cls: 'res',
    l:
      '<div class="gun">' +
      cylinderHTML(null, result.slot, {
        fired: true,
        flat: !!(result.boss && engine.BOSSES[result.boss].flat),
      }) +
      '<div class="land' +
      (ballCount > 2 ? ' many' : '') +
      '">' +
      result.balls
        .map((ball) =>
          pocketTile(
            ball.pocket,
            pocketKinds(ball.pocket).length ? '<small>' + kindLabel(ball.pocket) + '</small>' : '',
          ),
        )
        .join('') +
      '</div></div>',
    top: posseRow({ gave: gaveNow(result) }),
    r: posseCard() + '<div class="slate ledger u">' + html + '</div>',
    foot:
      sum +
      '<button class="b big u" data-a="next">' +
      (done
        ? state.run.round >= engine.roundsInRun()
          ? 'Target reached. See your win'
          : 'Target reached. Go to the shop'
        : state.run.spinsLeft
          ? 'Next spin'
          : 'Out of spins. See results') +
      '</button>',
  };
}
/* Play the tally: each step in turn shows its row, pops the thing that fired and moves the counters; then the total goes into the bar.
   The screen is already drawn finished; this hides it, replays it, and leaves it exactly as drawn. It runs on timers, about half a second a step (CFG.pace.tally),
   faster when there are many so the whole thing stays near six seconds. A tap anywhere ends it at once (playing.finish) */
export function playTally() {
  const root = app.querySelector('.res');
  if (!root) return;
  const steps = [...root.querySelectorAll('[data-st]')],
    stepCount = steps.length,
    result = state.run.last,
    target = engine.target(state.run),
    scoreBefore = state.run.score - result.total;
  const calc = root.querySelector('.calc'),
    scoreValue = calc.querySelector('.vs'),
    multValue = calc.querySelector('.vm'),
    totalLine = calc.querySelector('.tl'),
    totalValue = totalLine.querySelector('.t'),
    afterEl = calc.querySelector('.aft');
  const top = app.querySelector('.top'),
    scoreBox = top.querySelector('.scw'),
    cashB = top.querySelector('.cashv b'),
    scroller = root.querySelector('.zr .scr');
  const final = {
      s: scoreValue.textContent,
      m: multValue.textContent,
      t: totalValue.textContent,
      scw: scoreBox.innerHTML,
      cash: cashB.textContent,
    },
    pace = CFG.pace.tally,
    duration = Math.max(pace.min, Math.min(pace.max, pace.whole / (stepCount + 1)));
  const tallyRun = (state.playing = { i: 0, timers: [], ghost: null, finish });
  const later = (action, delay) =>
    tallyRun.timers.push(
      setTimeout(() => {
        if (state.playing === tallyRun) action();
      }, delay),
    );
  const again = (element, className) => {
    if (!element) return;
    element.classList.remove(className);
    void element.offsetWidth;
    element.classList.add(className);
  };
  /* a counter runs from what it reads to its new value in a few quick ticks */
  const countUp = (element, to) => {
    const from = +element.textContent;
    if (isNaN(from) || from === +to) {
      element.textContent = to;
      return;
    }
    again(element, 'bumpv');
    [0.4, 0.75].forEach((fraction, index) =>
      later(
        () => {
          element.textContent = Math.round(from + (to - from) * fraction);
        },
        duration * 0.18 * (index + 1),
      ),
    );
    later(() => {
      element.textContent = to;
    }, duration * 0.54);
  };
  let cash = state.run.cash - result.cash;
  root.classList.add('play');
  app.dataset.playing = '1';
  scoreBox.innerHTML =
    '<span class="sclab">' + CFG.kinds.chips.name + '</span>' + barIn(scoreBefore, target);
  cashB.textContent = '$' + cash;
  scoreValue.textContent = 0;
  multValue.textContent = CFG.chamber.baseMult;
  const lands = root.querySelectorAll('.land .ptile');
  function fire(element) {
    element.classList.add('shown');
    const data = element.dataset,
      pop = data.pop || '';
    if (element.classList.contains('bh') && +data.st > 0) {
      scoreValue.textContent = 0;
      multValue.textContent = data.m;
      totalLine.classList.remove('on');
      if (afterEl) afterEl.classList.remove('on');
    } /* the next ball starts over */
    countUp(scoreValue, data.s);
    countUp(multValue, data.m);
    if (data.t != null) {
      if (!totalLine.classList.contains('on')) {
        totalLine.classList.add('on');
        totalValue.textContent = formatNumber(+data.t);
        again(totalValue, 'bumpv');
      } else if (totalValue.textContent !== formatNumber(+data.t)) {
        totalValue.textContent = formatNumber(+data.t);
        again(totalValue, 'bumpv');
      }
      if (data.aft && afterEl) afterEl.classList.add('on');
    }
    if (pop === 'slot') again(root.querySelector('.gun .slot.up'), 'pop');
    else if (pop === 'cash') {
      const cashEl = element.querySelector('.k-cash');
      cash += cashEl ? +cashEl.textContent.replace(/\D/g, '') : 0;
      cashB.textContent = '$' + cash;
      again(top.querySelector('.cashv'), 'bump');
    } else if (pop[0] === 'p' && pop[1] === 'k') {
      const index = +pop.slice(2);
      again(root.querySelectorAll('.bh .ptile')[index], 'pop');
      if (lands[index]) {
        lands[index].classList.add('shown');
        again(lands[index], 'pop');
      }
    } else if (pop[0] === 'p') {
      const possemanEl = root.querySelector('.pm[data-k="' + pop.slice(1) + '"]');
      if (possemanEl) {
        possemanEl.classList.add('popd');
        again(possemanEl, 'pop');
      }
    }
    again(element.querySelector('.ic'), 'pop');
    if (scroller && element.offsetParent) {
      const bottom = element.offsetTop + element.offsetHeight + 6;
      if (bottom > scroller.scrollTop + scroller.clientHeight)
        scroller.scrollTop = bottom - scroller.clientHeight;
    }
  }
  function step() {
    if (tallyRun.i >= stepCount) {
      bank();
      return;
    }
    fire(steps[tallyRun.i++]);
    later(step, duration);
  }
  /* the total leaves the counters for the bar, and the bar fills */
  function bank() {
    scoreValue.textContent = final.s;
    multValue.textContent = final.m;
    totalValue.textContent = final.t;
    totalLine.classList.add('on');
    if (afterEl) afterEl.classList.add('on');
    root.classList.remove('play');
    const from = (root.querySelector('.calc .fin .t') || totalValue).getBoundingClientRect(),
      barRect = top.querySelector('.bar').getBoundingClientRect(),
      scale = +app.style.getPropertyValue('--k') || 1;
    if (!result.total || !from.width) {
      finish();
      return;
    }
    const ghost = (tallyRun.ghost = document.createElement('div'));
    ghost.className = 'ghost';
    ghost.textContent = '+' + formatNumber(result.total);
    ghost.style.fontSize = 24 * scale + 'px';
    ghost.style.transform = 'translate(' + from.left + 'px,' + from.top + 'px)';
    document.body.appendChild(ghost);
    void ghost.offsetWidth;
    ghost.style.transform =
      'translate(' +
      (barRect.left + barRect.width / 2 - from.width / 2) +
      'px,' +
      (barRect.top - 2 * scale) +
      'px) scale(.6)';
    ghost.style.opacity = '.4';
    later(finish, 430);
  }
  function finish() {
    if (state.playing !== tallyRun) return;
    state.playing = null;
    state.beatAt = Date.now();
    panelReady();
    tallyRun.timers.forEach(clearTimeout);
    if (tallyRun.ghost) tallyRun.ghost.remove();
    root.classList.remove('play');
    scoreValue.textContent = final.s;
    multValue.textContent = final.m;
    totalValue.textContent = final.t;
    totalLine.classList.add('on');
    if (afterEl) afterEl.classList.add('on');
    cashB.textContent = final.cash;
    const was = scoreBox.querySelector('.bar i');
    scoreBox.innerHTML = final.scw;
    const barEl = scoreBox.querySelector('.bar'),
      fill = barEl.querySelector('i'),
      percent = barEl.style.getPropertyValue('--p');
    if (result.total && was) {
      barEl.style.setProperty('--p', Math.min(1, scoreBefore / target));
      void fill.offsetWidth;
      barEl.style.setProperty('--p', percent);
      again(barEl, 'bump');
      if (state.run.score >= target && scoreBefore < target)
        again(scoreBox.querySelector('.tgt'), 'bump');
    }
    delete app.dataset.playing;
  }
  later(step, calm() ? 0 : 180);
}
