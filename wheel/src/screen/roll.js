// The ball's roll: the screen while it rolls (rollScreen) and animate, which shows a spin the rules have already decided. wasNow is the table as it stood before the spin.

import engine from '../engine.js';
import { CFG, app, state, calm } from './state.js';
import { save } from './saving.js';
import { chipVar, posseRow } from './pieces.js';
import { cylinderHTML, chamberLine } from './cylinder.js';
import { WHEEL_RADIUS, ballAt, wheelSVG } from './wheel.js';
import { render } from './render.js';

/* the ball rolling: the wheel with its ball and over it the slot that is firing, in words; the chamber with that slot at the top; and the posse as it was */
export const rollScreen = () => ({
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
/* The spin, shown: the wheel turns one way and slows; the ball runs the track the other way, loses speed, spirals in, hops once and settles in the pocket the engine chose, then rides the wheel as it coasts to rest.
   A ball that bounced off a pocket (a miss the slot rolled again) settles there first, then hops out and rolls on to the next. Several balls run together and land one after another.
   The engine has already decided all of it (result); this only shows it. Where everything is at a moment comes from the time since the start, so one loop draws it at the screen's own rate,
   moving the rotor and the balls with transform only; nothing is redrawn. The pocket lights and its number shows only once its ball has settled.
   A timer ends it as well, so it also finishes when frames are not being drawn (a hidden tab, the page check's instant timers). A tap ends it at the landed state (roll.skip).
   With less motion asked for, the balls are shown at rest at once */
export function animate(result, placed, was) {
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
export const wasNow = () => {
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
