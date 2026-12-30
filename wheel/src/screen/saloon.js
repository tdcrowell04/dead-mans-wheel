// Silas and the saloon: Silas's portrait (SILAS_ART, put in by build.js) with its eye layer (silasSVG), and the room behind the saloon's screens (sceneSVG), drawn once.

import { state } from './state.js';

export const SILAS_ART = '{{silas}}'; /* Silas, inlined by build.js from art/silas.png */
/* Silas's face is Triston's drawing with the eye layer on top: two pupils that look around, and lids that blink. Drawn in the picture's own 200 by 200 space */
const SILAS_EYES = [
  [84.8, 67.1],
  [118.3, 67.1],
];
const silasIn = () =>
  '<use href="#silimg"/><g class="pup">' +
  SILAS_EYES.map(
    (eye) =>
      '<circle cx="' +
      eye[0] +
      '" cy="' +
      eye[1] +
      '" r="2.8" fill="#fff" stroke="#000" stroke-width="1.1"/>',
  ).join('') +
  '</g><g class="lids">' +
  SILAS_EYES.map(
    (eye) => '<ellipse cx="' + eye[0] + '" cy="' + eye[1] + '" rx="4.5" ry="3" fill="#c9a78f"/>',
  ).join('') +
  '</g>';
/* his face in a brass ring, beside his lines where the saloon is not on screen */
/* each face has its own clip id: an id inside the hidden turn-your-phone notice would not clip */
export function silasSVG() {
  const id = 'silc' + state.silasCount++;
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
export function sceneSVG() {
  if (state.SCENE) return state.SCENE;
  const sceneWidth = 1200,
    sceneHeight = 480,
    tableY = 318,
    leftX = 182,
    ink = '#120a10';
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bottle = (x, baseY, height, width, color, label) => {
    const neckWidth = width * 0.38,
      top = baseY - height,
      shoulderY = baseY - height * 0.6;
    return (
      '<path d="M' +
      (x - width / 2) +
      ' ' +
      baseY +
      'V' +
      (shoulderY + 4) +
      'Q' +
      (x - width / 2) +
      ' ' +
      shoulderY +
      ' ' +
      (x - neckWidth / 2) +
      ' ' +
      (shoulderY - height * 0.1) +
      'V' +
      top +
      'H' +
      (x + neckWidth / 2) +
      'V' +
      (shoulderY - height * 0.1) +
      'Q' +
      (x + width / 2) +
      ' ' +
      shoulderY +
      ' ' +
      (x + width / 2) +
      ' ' +
      (shoulderY + 4) +
      'V' +
      baseY +
      'Z" fill="' +
      color +
      '" stroke="' +
      ink +
      '" stroke-width="1.5"/>' +
      '<rect x="' +
      (x - width / 2 + 1.6) +
      '" y="' +
      (shoulderY + 6) +
      '" width="' +
      width * 0.2 +
      '" height="' +
      (baseY - shoulderY - 9) +
      '" fill="#fff" fill-opacity=".3"/>' +
      (label
        ? '<rect x="' +
          (x - width / 2 + 0.8) +
          '" y="' +
          (baseY - height * 0.38) +
          '" width="' +
          (width - 1.6) +
          '" height="' +
          height * 0.2 +
          '" fill="#e9d8b0" stroke="' +
          ink +
          '" stroke-width=".8"/>'
        : '') +
      '<rect x="' +
      (x - neckWidth / 2 - 1) +
      '" y="' +
      (top - 3) +
      '" width="' +
      (neckWidth + 2) +
      '" height="4" fill="#b98a4a" stroke="' +
      ink +
      '" stroke-width=".8"/>'
    );
  };
  const stack = (x, baseY, count, color, mark) => {
    let shapes = '';
    for (let index = 0; index < count; index++)
      shapes +=
        '<ellipse cx="' +
        x +
        '" cy="' +
        (baseY - index * 4) +
        '" rx="11" ry="4.6" fill="' +
        (index === count - 1 ? color : mark) +
        '" stroke="' +
        ink +
        '" stroke-width="1.2"/><ellipse cx="' +
        x +
        '" cy="' +
        (baseY - index * 4 - 1.2) +
        '" rx="11" ry="4.6" fill="' +
        color +
        '" stroke="' +
        ink +
        '" stroke-width="1.2"/>';
    return (
      shapes +
      '<ellipse cx="' +
      x +
      '" cy="' +
      (baseY - (count - 1) * 4 - 1.2) +
      '" rx="6" ry="2.4" fill="none" stroke="' +
      mark +
      '" stroke-width="1.4"/>'
    );
  };
  const glass = ['#7a4a1e', '#2f6240', '#6a2c3c', '#3f556f', '#8a6a26', '#52406a', '#9a5a22'];
  let svg =
    '<svg class="scene" width="' +
    sceneWidth +
    '" height="' +
    sceneHeight +
    '" viewBox="0 0 ' +
    sceneWidth +
    ' ' +
    sceneHeight +
    '" aria-hidden="true"><defs>' +
    '<linearGradient id="sWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1629"/><stop offset="1" stop-color="#432338"/></linearGradient>' +
    '<pattern id="sPap" width="30" height="44" patternUnits="userSpaceOnUse"><path d="M15 3L24 22L15 41L6 22Z" fill="#7a467e" fill-opacity=".1" stroke="#8a548e" stroke-opacity=".32" stroke-width="1.2"/><circle cx="15" cy="22" r="2.4" fill="#a874d6" fill-opacity=".3"/><circle cx="0" cy="0" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="30" cy="0" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="0" cy="44" r="1.8" fill="#a874d6" fill-opacity=".24"/><circle cx="30" cy="44" r="1.8" fill="#a874d6" fill-opacity=".24"/></pattern>' +
    '<radialGradient id="sGlow" cx="' +
    leftX +
    '" cy="176" r="340" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc85e" stop-opacity=".6"/><stop offset=".3" stop-color="#f59f3c" stop-opacity=".3"/><stop offset="1" stop-color="#f59f3c" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="sVig" cx="' +
    leftX +
    '" cy="250" r="600" gradientUnits="userSpaceOnUse" gradientTransform="translate(' +
    leftX +
    ' 0) scale(1.34 1) translate(-' +
    leftX +
    ' 0)"><stop offset=".3" stop-color="#090407" stop-opacity="0"/><stop offset="1" stop-color="#090407" stop-opacity=".9"/></radialGradient>' +
    '<linearGradient id="sRail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a36a3a"/><stop offset=".45" stop-color="#6a4126"/><stop offset="1" stop-color="#2e1b10"/></linearGradient>' +
    '<linearGradient id="sFelt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c5440"/><stop offset="1" stop-color="#0f3329"/></linearGradient>' +
    '<radialGradient id="sPool" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#5fb98d" stop-opacity=".5"/><stop offset="1" stop-color="#5fb98d" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="sMir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d7388"/><stop offset=".5" stop-color="#3d3348"/><stop offset="1" stop-color="#241b2c"/></linearGradient></defs>';
  /* the wall: paper above the chair rail, boards below it, a beam where it meets the ceiling */
  svg +=
    '<rect width="' +
    sceneWidth +
    '" height="' +
    (tableY + 4) +
    '" fill="url(#sWall)"/><rect y="24" width="' +
    sceneWidth +
    '" height="222" fill="url(#sPap)"/><rect width="' +
    sceneWidth +
    '" height="22" fill="#24130d" stroke="' +
    ink +
    '" stroke-width="2"/><rect y="22" width="' +
    sceneWidth +
    '" height="4" fill="#5a3520"/>';
  svg +=
    '<rect y="250" width="' + sceneWidth + '" height="' + (tableY - 246) + '" fill="#452719"/>';
  for (let x = 20; x < sceneWidth; x += 40)
    svg +=
      '<path d="M' +
      x +
      ' 253V' +
      tableY +
      '" stroke="#1d100a" stroke-width="2"/><path d="M' +
      (x + 2.5) +
      ' 253V' +
      tableY +
      '" stroke="#fff" stroke-opacity=".06" stroke-width="1.5"/>';
  svg +=
    '<rect x="-2" y="242" width="' +
    (sceneWidth + 4) +
    '" height="11" fill="#7a4a2b" stroke="' +
    ink +
    '" stroke-width="1.6"/><rect y="243.5" width="' +
    sceneWidth +
    '" height="2.5" fill="#f0c088" fill-opacity=".5"/>';
  /* the back bar: a cabinet of two shelves and a mirror, along the wall to Silas's left as you look */
  svg +=
    '<rect x="262" y="96" width="' +
    (sceneWidth - 250) +
    '" height="' +
    (tableY - 90) +
    '" fill="#2c1810" stroke="' +
    ink +
    '" stroke-width="2"/><rect x="254" y="86" width="' +
    (sceneWidth - 240) +
    '" height="13" fill="#6a4026" stroke="' +
    ink +
    '" stroke-width="1.6"/><rect x="254" y="87.5" width="' +
    (sceneWidth - 240) +
    '" height="2.5" fill="#f0c088" fill-opacity=".45"/>';
  svg +=
    '<rect x="272" y="106" width="' +
    (sceneWidth - 272) +
    '" height="' +
    (tableY - 112) +
    '" fill="#3a2016"/><rect x="540" y="112" width="250" height="62" fill="url(#sMir)" stroke="#dcaa48" stroke-width="3"/><rect x="538" y="110" width="254" height="66" fill="none" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M560 172L610 114M580 172L620 126" stroke="#fff" stroke-opacity=".16" stroke-width="7"/>';
  svg +=
    '<rect x="930" y="112" width="190" height="62" fill="url(#sMir)" stroke="#dcaa48" stroke-width="3"/><rect x="928" y="110" width="194" height="66" fill="none" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M950 172L996 114M968 172L1004 128" stroke="#fff" stroke-opacity=".16" stroke-width="7"/>';
  [182, 244, 300].forEach((y, row) => {
    let x = 286;
    while (x < sceneWidth - 8) {
      if (row === 0 && x > 524 && x < 800) {
        x = 806;
        continue;
      }
      if (row === 0 && x > 914 && x < 1130) {
        x = 1136;
        continue;
      }
      const width = 12 + Math.floor(random() * 8),
        height = 30 + Math.floor(random() * 18);
      if (random() < 0.14) {
        x += width;
        continue;
      }
      svg += bottle(
        x + width / 2,
        y,
        height,
        width,
        glass[Math.floor(random() * glass.length)],
        random() < 0.6,
      );
      x += width + 5 + Math.floor(random() * 7);
    }
    svg +=
      '<rect x="262" y="' +
      y +
      '" width="' +
      (sceneWidth - 250) +
      '" height="7" fill="#6a4026" stroke="' +
      ink +
      '" stroke-width="1.5"/><rect x="263" y="' +
      (y + 1) +
      '" width="' +
      (sceneWidth - 252) +
      '" height="2" fill="#f0c088" fill-opacity=".4"/>';
  });
  /* Silas, and the shadow he throws on the wall behind him, away from the lamp */
  svg +=
    '<ellipse cx="74" cy="232" rx="82" ry="15" fill="#090407" fill-opacity=".36"/><path d="M-8 ' +
    tableY +
    'Q-6 244 40 238L112 236Q150 250 158 ' +
    tableY +
    'Z" fill="#090407" fill-opacity=".36"/>';
  svg +=
    '<svg x="34" y="180" width="144" height="144" viewBox="4 4 192 192">' + silasIn() + '</svg>';
  /* the table: its far rail, then the felt running toward you */
  svg +=
    '<rect y="' +
    (tableY + 14) +
    '" width="' +
    sceneWidth +
    '" height="' +
    (sceneHeight - tableY - 14) +
    '" fill="url(#sFelt)"/><ellipse cx="' +
    (leftX + 10) +
    '" cy="' +
    (tableY + 64) +
    '" rx="360" ry="120" fill="url(#sPool)"/>';
  svg +=
    '<path d="M-30 ' +
    (tableY + 70) +
    'Q260 ' +
    (tableY + 38) +
    ' 560 ' +
    (tableY + 62) +
    'M-30 ' +
    (tableY + 118) +
    'Q280 ' +
    (tableY + 78) +
    ' 620 ' +
    (tableY + 110) +
    'M70 ' +
    (tableY + 57) +
    'L20 ' +
    sceneHeight +
    'M190 ' +
    (tableY + 50) +
    'L176 ' +
    sceneHeight +
    'M310 ' +
    (tableY + 50) +
    'L340 ' +
    sceneHeight +
    'M430 ' +
    (tableY + 54) +
    'L510 ' +
    sceneHeight +
    'M560 ' +
    (tableY + 62) +
    'Q860 ' +
    (tableY + 86) +
    ' ' +
    (sceneWidth + 30) +
    ' ' +
    (tableY + 58) +
    'M620 ' +
    (tableY + 110) +
    'Q900 ' +
    (tableY + 140) +
    ' ' +
    (sceneWidth + 30) +
    ' ' +
    (tableY + 104) +
    'M560 ' +
    (tableY + 60) +
    'L680 ' +
    sceneHeight +
    'M700 ' +
    (tableY + 70) +
    'L860 ' +
    sceneHeight +
    'M850 ' +
    (tableY + 78) +
    'L1050 ' +
    sceneHeight +
    'M1010 ' +
    (tableY + 74) +
    'L1240 ' +
    sceneHeight +
    '" fill="none" stroke="#f2e6cb" stroke-opacity=".12" stroke-width="2"/>';
  svg +=
    '<rect x="-2" y="' +
    tableY +
    '" width="' +
    (sceneWidth + 4) +
    '" height="17" rx="5" fill="url(#sRail)" stroke="' +
    ink +
    '" stroke-width="2"/><rect y="' +
    (tableY + 2) +
    '" width="' +
    sceneWidth +
    '" height="2.5" fill="#ffd9a0" fill-opacity=".6"/><rect y="' +
    (tableY + 17) +
    '" width="' +
    sceneWidth +
    '" height="7" fill="#000" fill-opacity=".3"/>';
  /* on the table: his bottle and glass, and the House's chips */
  svg +=
    '<ellipse cx="226" cy="' +
    (tableY + 13) +
    '" rx="30" ry="5" fill="#000" fill-opacity=".35"/>' +
    bottle(212, tableY + 12, 66, 18, '#7a4a1e', true) +
    '<path d="M229 ' +
    (tableY - 8) +
    'H245L243 ' +
    (tableY + 13) +
    'H231Z" fill="#fff" fill-opacity=".16" stroke="#f2e6cb" stroke-opacity=".7" stroke-width="1.3"/><path d="M230.4 ' +
    (tableY + 3) +
    'H243.6L243 ' +
    (tableY + 12) +
    'H231.2Z" fill="#c9862e" fill-opacity=".85"/>';
  svg +=
    '<ellipse cx="22" cy="' +
    (tableY + 37) +
    '" rx="26" ry="6" fill="#000" fill-opacity=".35"/>' +
    stack(12, tableY + 34, 5, '#b0262c', '#f2e6cb') +
    stack(30, tableY + 38, 3, '#efe4c6', '#8a2f2a') +
    stack(-2, tableY + 42, 2, '#3f93c2', '#f2e6cb');
  /* the lamp, hanging in front of him, and its light over everything */
  svg +=
    '<rect width="' +
    sceneWidth +
    '" height="' +
    sceneHeight +
    '" fill="url(#sGlow)"/><path d="M' +
    leftX +
    ' 22V134" stroke="' +
    ink +
    '" stroke-width="3.5"/><path d="M' +
    leftX +
    ' 22V134" stroke="#c2923a" stroke-width="1.6" stroke-dasharray="3 3"/>';
  svg +=
    '<circle cx="' +
    leftX +
    '" cy="172" r="52" fill="#ffe9a8" fill-opacity=".16"/><circle cx="' +
    leftX +
    '" cy="172" r="29" fill="#ffe9a8" fill-opacity=".3"/>';
  svg +=
    '<path d="M' +
    (leftX - 24) +
    ' 152H' +
    (leftX + 24) +
    'L' +
    (leftX + 9) +
    ' 134H' +
    (leftX - 9) +
    'Z" fill="#8a6418" stroke="' +
    ink +
    '" stroke-width="1.6"/><path d="M' +
    (leftX - 20) +
    ' 150H' +
    (leftX - 2) +
    'L' +
    (leftX - 5) +
    ' 137H' +
    (leftX - 8) +
    'Z" fill="#f3d382" fill-opacity=".55"/>';
  svg +=
    '<path d="M' +
    (leftX - 11) +
    ' 152Q' +
    (leftX - 19) +
    ' 174 ' +
    (leftX - 8) +
    ' 192H' +
    (leftX + 8) +
    'Q' +
    (leftX + 19) +
    ' 174 ' +
    (leftX + 11) +
    ' 152Z" fill="#ffd56e" stroke="' +
    ink +
    '" stroke-width="1.6"/><ellipse cx="' +
    leftX +
    '" cy="176" rx="5" ry="11" fill="#fffbe6"/>';
  svg +=
    '<rect x="' +
    (leftX - 13) +
    '" y="191" width="26" height="7" rx="2" fill="#c2923a" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M' +
    (leftX - 6) +
    ' 198H' +
    (leftX + 6) +
    'L' +
    (leftX + 3) +
    ' 206H' +
    (leftX - 3) +
    'Z" fill="#8a6418" stroke="' +
    ink +
    '" stroke-width="1.3"/>';
  return (state.SCENE =
    svg +
    '<rect width="' +
    sceneWidth +
    '" height="' +
    sceneHeight +
    '" fill="url(#sVig)"/></svg>');
}
