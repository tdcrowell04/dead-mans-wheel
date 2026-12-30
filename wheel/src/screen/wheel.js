// The wheel: wheelSVG draws it in layers so it can spin, with your chips' marks, the bonus pockets and the balls. ballAt is where a ball sits on it.

import engine from '../engine.js';
import { CFG, state } from './state.js';
import { kindColor, chipColor, pocketKinds } from './pieces.js';

/* the wheel, in layers so it can spin: the bowl with the track the ball runs on (still); the rotor, which is everything that turns; then the balls, and the number a ball has landed on.
   The rotor, from its edge in: a band for your chips' marks, the ring of numbers, the pockets the ball rests in, the cone, the turret.
   Every pocket shows its number on the ring, upright when the wheel is at rest, always at the same size and brightness. A pocket with a bonus has a colored frame and its bonus written in the pocket.
   On the band outside a number, one bar in the chip's color for each chip of yours that covers it: the higher the pile, the more chips. options.combos: per pocket, the combo ids it would make (engine.combosAt);
   a pocket that makes one has its place on the band filled in that combo's color. With bets down, the pockets no bet covers have a darker fill.
   options.fate: the parts of the wheel the ball is known to land in (run.fate); each is marked with a gold arc on the cone's edge and the rest of the wheel is darker.
   options.land: pockets to light. options.balls: the pocket each ball of a spin comes to rest in (animate moves them; drawn here at rest). options.hub2: words on the turret */
export const WHEEL_RADIUS = {
  track: 205,
  rest: 115,
  ball: 15,
}; /* where a ball runs, where it rests, and its width, in the wheel's own units (the wheel is 452 across) */
export const ballAt = (degrees, radius) =>
  'rotate(' +
  degrees.toFixed(2) +
  'deg) translateY(' +
  ((-radius / WHEEL_RADIUS.ball) * 100).toFixed(1) +
  '%) rotate(' +
  (-degrees).toFixed(2) +
  'deg)'; /* turned back at the end so its shine stays toward the lamp */
export function wheelSVG(options) {
  options = options || {};
  const pockets = options.wheel || state.run.wheel,
    pocketCount = pockets.length,
    pocketAngle = 360 / pocketCount,
    land = options.land == null ? [] : [].concat(options.land),
    combos = options.combos || [],
    fate = [...new Set(options.fate || [])];
  const point = (radius, degrees) => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return [+(radius * Math.cos(angle)).toFixed(2), +(radius * Math.sin(angle)).toFixed(2)];
  };
  const arc = (radius, startDeg, endDeg) => {
    const [x0, y0] = point(radius, startDeg),
      [x1, y1] = point(radius, endDeg);
    return 'M' + x0 + ' ' + y0 + 'A' + radius + ' ' + radius + ' 0 0 1 ' + x1 + ' ' + y1;
  };
  const wedge = (radiusA, radiusB, startDeg, endDeg) => {
    const [x0, y0] = point(radiusB, startDeg),
      [x1, y1] = point(radiusB, endDeg),
      [x2, y2] = point(radiusA, endDeg),
      [x3, y3] = point(radiusA, startDeg);
    return (
      'M' +
      x0 +
      ' ' +
      y0 +
      'A' +
      radiusB +
      ' ' +
      radiusB +
      ' 0 0 1 ' +
      x1 +
      ' ' +
      y1 +
      'L' +
      x2 +
      ' ' +
      y2 +
      'A' +
      radiusA +
      ' ' +
      radiusA +
      ' 0 0 0 ' +
      x3 +
      ' ' +
      y3 +
      'Z'
    );
  };
  const viewBox = ' viewBox="-226 -226 452 452" aria-hidden="true"',
    bets = options.bets || [],
    dimOff = bets.length > 0,
    ring0 = 98,
    ring1 = 132,
    ring2 = 170,
    ring3 = 194; /* cone | pockets | numbers | marks | track */
  let bowl =
    '<svg class="wbowl"' +
    viewBox +
    '><defs><radialGradient id="wBowl" cx="50%" cy="32%" r="75%"><stop offset="0" stop-color="#9a6234"/><stop offset=".55" stop-color="#5e371d"/><stop offset="1" stop-color="#2e1a0e"/></radialGradient></defs>' +
    '<circle cy="6" r="218" fill="#000" fill-opacity=".45"/><circle r="218" fill="url(#wBowl)" stroke="#120a10" stroke-width="2.5"/><circle r="215" fill="none" stroke="#ffd58a" stroke-opacity=".3" stroke-width="1.5"/>' +
    '<circle r="205" fill="none" stroke="#1d1009" stroke-opacity=".62" stroke-width="19"/><circle r="213.5" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="2"/><circle r="199" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="5"/></svg>';
  let svg =
    '<svg class="rotor"' +
    viewBox +
    '><defs><radialGradient id="wHub" cx="42%" cy="30%" r="80%"><stop offset="0" stop-color="#7a4e2a"/><stop offset="1" stop-color="#24140b"/></radialGradient><radialGradient id="wCone" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#2a1a14"/><stop offset="1" stop-color="#0c080b"/></radialGradient></defs>' +
    '<circle r="' +
    (ring3 + 1.5) +
    '" fill="#dcaa48" stroke="#120a10" stroke-width="1.5"/><circle r="' +
    ring3 +
    '" fill="#150d0b"/><circle r="' +
    ring2 +
    '" fill="#0a0709"/>';
  const nums = [],
    over = [],
    hots = [];
  pockets.forEach((pocket, index) => {
    const startDeg = index * pocketAngle,
      endDeg = (index + 1) * pocketAngle,
      mid = startDeg + pocketAngle / 2,
      hot = land.includes(index),
      kinds = pocketKinds(pocket),
      flip = mid > 90.01 && mid < 269.99;
    const off =
      ((dimOff && !bets.some((bet) => engine.covers(bet.type, bet.where, pocket.num))) ||
        (fate.length && !fate.includes(engine.arcOf(state.run, index)))) &&
      !hot;
    svg +=
      '<path class="pk" d="' +
      wedge(ring0, ring2, startDeg, endDeg) +
      '" fill="' +
      (pocket.red ? '#b0262c' : engine.isZero(pocket.num) ? CFG.zeros.color : '#232026') +
      '" stroke="#120a10" stroke-width="1"' +
      (off ? ' fill-opacity=".42"' : '') +
      '/>';
    nums.push(
      '<text class="wn" text-anchor="middle" dominant-baseline="central" transform="rotate(' +
        (flip ? mid + 180 : mid).toFixed(2) +
        ') translate(0 ' +
        (flip ? 152.5 : -150.5) +
        ') scale(.8 1)">' +
        pocket.num +
        '</text>',
    );
    if (kinds.length) {
      const text = kinds
          .map(
            (kind) =>
              '<tspan fill="' +
              kindColor(kind) +
              '">' +
              engine.kindSay(kind, pocket[kind]).split(' ')[0] +
              '</tspan>',
          )
          .join(' '),
        length = kinds
          .map((kind) => engine.kindSay(kind, pocket[kind]).split(' ')[0])
          .join(' ').length,
        left = mid > 180;
      over.push(
        '<path d="' +
          wedge(ring0 + 1.5, ring2 - 1.5, startDeg + 0.5, endDeg - 0.5) +
          '" fill="none" stroke="' +
          kindColor(kinds[0]) +
          '" stroke-width="3"/><text class="wb" style="font-size:' +
          Math.min(16, Math.floor(50 / length)) +
          'px" stroke="#120a10" stroke-width="3" paint-order="stroke" text-anchor="middle" dominant-baseline="central" transform="rotate(' +
          (left ? mid + 90 : mid - 90).toFixed(2) +
          ') translate(' +
          (left ? -115 : 115) +
          ' 0)">' +
          text +
          '</text>',
      );
    }
    /* on the band: the combo's color fills the pocket's place, and each chip that covers the pocket is a bar, piled outward */
    if (combos[index] && combos[index].length) {
      const color = CFG.combos[combos[index][0]].color;
      over.push(
        '<path d="' +
          wedge(ring2 + 1, ring3 - 1, startDeg + 0.4, endDeg - 0.4) +
          '" fill="' +
          color +
          '" fill-opacity=".34"/><path d="' +
          arc(ring3 - 2.2, startDeg + 0.4, endDeg - 0.4) +
          '" fill="none" stroke="' +
          color +
          '" stroke-width="3.4"/>',
      );
    }
    const covering = bets.filter((bet) => engine.covers(bet.type, bet.where, pocket.num)),
      thickness = Math.min(6.5, (21 - (covering.length - 1) * 1.2) / Math.max(1, covering.length));
    covering.forEach((bet, layer) => {
      const ringRadius = ring2 + 2 + layer * (thickness + 1.2);
      over.push(
        '<path d="' +
          wedge(ringRadius, ringRadius + thickness, startDeg + 1.5, endDeg - 1.5) +
          '" fill="' +
          chipColor(bet.type)[0] +
          '" stroke="#120a10" stroke-width=".9"/>',
      );
    });
    hots.push(
      '<path class="pkh' +
        (hot ? ' hot' : '') +
        '" data-i="' +
        index +
        '" d="' +
        wedge(ring0 + 2, ring3 - 2, startDeg + 0.3, endDeg - 0.3) +
        '" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-width="4.5"/>',
    );
  });
  /* the pockets sit lower than the ring of numbers: darker, with a brass fret between each */
  svg +=
    '<circle r="' +
    (ring0 + ring1) / 2 +
    '" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="' +
    (ring1 - ring0) +
    '"/><circle r="' +
    ring1 +
    '" fill="none" stroke="#dcaa48" stroke-opacity=".75" stroke-width="1.2"/><circle r="' +
    ring2 +
    '" fill="none" stroke="#dcaa48" stroke-width="1.6"/>';
  for (let index = 0; index < pocketCount; index++) {
    const [x0, y0] = point(ring0, index * pocketAngle),
      [x1, y1] = point(ring1, index * pocketAngle),
      [x2, y2] = point(ring2, index * pocketAngle),
      [x3, y3] = point(ring3, index * pocketAngle);
    svg +=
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
  svg +=
    '<circle r="' +
    ring0 +
    '" fill="url(#wCone)" stroke="#dcaa48" stroke-width="2"/>' +
    nums.join('') +
    over.join('');
  fate.forEach((part) => {
    const indexes = pockets
        .map((pocket, i) => i)
        .filter((i) => engine.arcOf(state.run, i) === part),
      path = arc(
        ring0 - 5,
        indexes[0] * pocketAngle + 1,
        (indexes[indexes.length - 1] + 1) * pocketAngle - 1,
      );
    svg +=
      '<path d="' +
      path +
      '" fill="none" stroke="#ffe394" stroke-opacity=".4" stroke-width="11" stroke-linecap="round"/><path d="' +
      path +
      '" fill="none" stroke="#ffe394" stroke-width="5" stroke-linecap="round"/>';
  });
  svg += hots.join('');
  /* the turret: brass arms on a wooden cap */
  svg +=
    '<circle r="58" fill="url(#wHub)" stroke="#120a10" stroke-width="2"/><circle r="54" fill="none" stroke="#dcaa48" stroke-width="2.5"/>';
  if (!options.hub2) {
    for (let index = 0; index < 4; index++)
      svg +=
        '<path d="M-4 -46L4 -46L2.5 -14L-2.5 -14Z" fill="#dcaa48" stroke="#120a10" stroke-width="1.2" transform="rotate(' +
        (index * 90 + 45) +
        ')"/><circle cx="0" cy="-46" r="6.5" fill="#f3d382" stroke="#120a10" stroke-width="1.2" transform="rotate(' +
        (index * 90 + 45) +
        ')"/>';
    svg +=
      '<circle r="17" fill="#c2923a" stroke="#120a10" stroke-width="1.5"/><circle r="9.5" fill="#f3d382" stroke="#120a10" stroke-width="1.2"/><circle cx="-3" cy="-4" r="3" fill="#fff" fill-opacity=".6"/>';
  } else
    svg +=
      '<circle r="47" fill="#120a10" fill-opacity=".5"/><text class="wh2" text-anchor="middle" dominant-baseline="central">' +
      options.hub2 +
      '</text>';
  svg += '</svg>';
  /* the balls of a spin at rest in their pockets (two in one pocket sit one above the other), and the plate the landed number shows on */
  let balls = '';
  if (options.balls) {
    const seen = {};
    balls =
      options.balls
        .map((index) => {
          const nth = (seen[index] = (seen[index] || 0) + 1),
            many = options.balls.filter((other) => other === index).length > 1;
          return (
            '<i class="ball" style="transform:' +
            ballAt(
              (index + 0.5) * pocketAngle,
              many ? WHEEL_RADIUS.rest + 25 - nth * 16 : WHEEL_RADIUS.rest,
            ) +
            '"></i>'
          );
        })
        .join('') +
      '<svg class="hubn"' +
      viewBox +
      '><circle r="56" fill="#120a10" stroke="#ffe394" stroke-width="3"/><text class="whn hubt" text-anchor="middle" dominant-baseline="central"></text></svg>';
  }
  return (
    '<div class="wheel' + (options.balls ? ' spin' : '') + '">' + bowl + svg + balls + '</div>'
  );
}
