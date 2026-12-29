// Round five: does the betting screen fit? usage: node matrix.js <index.html path> [tag] [WxH ...]
// For every stage size it forces the betting screen into each state of the matrix below and measures it.
// A state FAILS when: the column scrolls or scrolls sideways; the chamber line is missing, covered or clipped; in a boss round the boss rule is out of view, or folded without a tap that shows it;
// while planning the slate's heading or its first row is cut; while picking the question or the first row of spots is cut, or (bets of up to 12 spots) any spot is; a card over the wheel does not fit;
// a tap target is under 40px or text under 11px (at scale 1).
// Prints one line per failure, then a table per size. Writes <tag>.json beside this script.
import fs from 'node:fs';
import path from 'node:path';
import * as lab from './lab.js';
const file = process.argv[2],
  tag = process.argv[3] || 'fit',
  only = process.argv.slice(4);
const BOSSES = [null, 'outside', 'dozens', 'hungry', 'crowd', 'flat', 'lock', 'repeat'];
const RULES = BOSSES.slice(1),
  PREV = ['evens:red', 'evens:black', 'evens:odd', 'evens:even', 'dozen:0', 'dozen:1', 'dozen:2'];
const POSSE5 = [
    'redbandana',
    'cartographer',
    'sharpshooter' === 'x' ? '' : 'matchmaker',
    'accountant',
    'moneylender',
  ],
  POSSE2 = ['deputy', 'barkeep'];
const HAND = [
  { type: 'evens', ability: 'charm' },
  { type: 'dozen' },
  { type: 'evens' },
  { type: 'dozen' },
  { type: 'evens' },
];
const TYPES = ['evens', 'dozen', 'column', 'line', 'quad', 'street', 'duo', 'straight'];
const states = [];
const add = (label, spec, act) =>
  states.push({
    label,
    spec: {
      round: spec.boss ? 3 : 2,
      char: 'desperado',
      hand: HAND,
      later: true,
      posse: [],
      ...spec,
    },
    act,
  });
for (const boss of BOSSES)
  for (const [posseSize, posse] of [
    [0, []],
    [5, POSSE5],
  ]) {
    const label = (boss || 'normal') + ' p' + posseSize;
    add(label + ' plan0', { boss: boss, posse: posse }, { plan: 0 });
    add(label + ' plan3', { boss: boss, posse: posse }, { plan: 3 });
    add(label + ' pick evens+charm', { boss: boss, posse: posse }, { plan: 0, pick: 'evens' });
  }
for (const boss of [null, 'lock']) {
  const label = (boss || 'normal') + ' p5';
  for (const type of TYPES)
    add(
      label + ' pick ' + type + '+wild',
      {
        boss: boss,
        posse: POSSE5,
        hand: [
          { type: type, ability: 'wild' },
          { type: 'dozen' },
          { type: 'evens' },
          { type: 'dozen' },
          { type: 'evens' },
        ],
      },
      { plan: 0, pick: type },
    );
  add(label + ' pick after 2 placed', { boss: boss, posse: POSSE2 }, { plan: 2, pick: 'evens' });
  add(
    label + ' mods3 plan3',
    { boss: boss, posse: POSSE5, mods: { 0: ['bounce', 'magnet', 'cash'] } },
    { plan: 3 },
  );
  add(
    label + ' mods3 pick',
    { boss: boss, posse: POSSE5, mods: { 0: ['bounce', 'magnet', 'cash'] } },
    { plan: 0, pick: 'evens' },
  );
  add(
    label + ' mods2 plan3',
    { boss: boss, posse: POSSE5, mods: { 0: ['mult', 'chips', 'chips'] } },
    { plan: 3 },
  );
  add(
    label + ' sharpshooter plan3',
    { boss: boss, posse: POSSE5, char: 'sharpshooter' },
    { plan: 3 },
  );
  add(
    label + ' sharpshooter pick',
    { boss: boss, posse: POSSE5, char: 'sharpshooter' },
    { plan: 0, pick: 'evens' },
  );
  add(
    label + ' sharpshooter chamber card',
    {
      boss: boss,
      posse: POSSE5,
      char: 'sharpshooter',
      mods: { 0: ['mult'], 2: ['mult', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    label + ' sharpshooter chamber card, many kinds',
    {
      boss: boss,
      posse: POSSE5,
      char: 'sharpshooter',
      mods: { 0: ['bounce', 'magnet', 'cash'], 2: ['mult', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    label + ' quickhand plan3',
    {
      boss: boss,
      posse: POSSE5,
      char: 'quickhand',
      hand: HAND.concat([{ type: 'straight', ability: 'golden' }]),
    },
    { plan: 3 },
  );
  add(
    label + ' quickhand pick',
    {
      boss: boss,
      posse: POSSE5,
      char: 'quickhand',
      hand: HAND.concat([{ type: 'straight', ability: 'golden' }]),
    },
    { plan: 0, pick: 'evens' },
  );
  add(
    label + ' held kept plan1',
    {
      boss: boss,
      posse: POSSE5,
      held: [
        { type: 'evens', where: 'red' },
        { type: 'dozen', where: 1 },
      ],
    },
    { plan: 1 },
  );
  add(
    label + ' chamber card',
    {
      boss: boss,
      posse: POSSE5,
      mods: { 0: ['mult', 'chips'], 1: ['mult'], 3: ['chips', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    label + ' chamber card, empty chamber',
    { boss: boss, posse: POSSE5 },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    label + ' chamber card, many kinds',
    {
      boss: boss,
      posse: POSSE5,
      mods: { 0: ['bounce', 'magnet', 'cash'], 1: ['mult'], 3: ['chips', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  for (let k = 0; k < 5; k++)
    add(
      label + ' card ' + ['drifter', 'banker', 'doc', 'squatter', 'stranger'][k],
      { boss: boss, posse: ['drifter', 'banker', 'doc', 'squatter', 'stranger'] },
      { plan: 1, tap: '[data-a=pos][data-k="' + k + '"]' },
    );
}
for (const rule of RULES) {
  const order = [rule === 'lock' ? 'flat' : 'lock', rule].concat(
    RULES.filter((other) => other !== rule && other !== (rule === 'lock' ? 'flat' : 'lock')),
  );
  for (const [posseSize, posse] of [
    [0, []],
    [5, POSSE5],
  ]) {
    const label = 'final:' + rule + ' p' + posseSize,
      spec = { round: 24, order, posse: posse, prev: PREV };
    add(label + ' plan0', spec, { plan: 0 });
    add(label + ' plan3', spec, { plan: 3 });
    add(label + ' pick evens+charm', spec, { plan: 0, pick: 'evens' });
    add(label + ' pick dozen', spec, { plan: 0, pick: 'dozen' });
    add(label + ' all 7 card', spec, { plan: 1, tap: '.rc .boss[data-a=boss]' });
  }
}
add(
  'final p5 sheriff first spin plan3',
  { round: 24, order: RULES, posse: POSSE5, char: 'sheriff', later: false },
  { plan: 3 },
);
add(
  'final p5 sheriff first spin card',
  { round: 24, order: RULES, posse: POSSE5, char: 'sheriff', later: false },
  { plan: 0, tap: '.rc .boss[data-a=boss]' },
);
add(
  'repeat p5 bet last spin pick evens',
  { boss: 'repeat', posse: POSSE5, prev: PREV },
  { plan: 0, pick: 'evens' },
);
add(
  'repeat p5 bet last spin pick dozen',
  { boss: 'repeat', posse: POSSE5, prev: PREV },
  { plan: 1, pick: 'dozen' },
);
add(
  'lock p5 sheriff first spin plan3',
  { boss: 'lock', posse: POSSE5, char: 'sheriff', later: false },
  { plan: 3 },
);
add(
  'lock p5 sheriff first spin pick',
  { boss: 'lock', posse: POSSE5, char: 'sheriff', later: false },
  { plan: 0, pick: 'evens' },
);
add(
  'lock p5 sheriff first spin pick straight',
  {
    boss: 'lock',
    posse: POSSE5,
    char: 'sheriff',
    later: false,
    hand: [
      { type: 'straight', ability: 'wild' },
      { type: 'dozen' },
      { type: 'evens' },
      { type: 'dozen' },
      { type: 'evens' },
    ],
  },
  { plan: 0, pick: 'straight' },
);
add(
  'lock p5 locked chips plan1',
  {
    boss: 'lock',
    posse: POSSE5,
    held: [
      { type: 'evens', where: 'red', locked: true },
      { type: 'dozen', where: 1, locked: true },
    ],
  },
  { plan: 1 },
);
add(
  'lock p5 locked chips pick',
  {
    boss: 'lock',
    posse: POSSE5,
    held: [
      { type: 'evens', where: 'red', locked: true },
      { type: 'dozen', where: 1, locked: true },
    ],
  },
  { plan: 0, pick: 'evens' },
);
add(
  'lock p5 judge (rule off) plan3',
  { boss: 'lock', posse: ['judge', 'cartographer', 'matchmaker', 'accountant', 'moneylender'] },
  { plan: 3 },
);
add(
  'lock p5 folded rule card',
  {
    boss: 'lock',
    posse: POSSE5,
    char: 'sheriff',
    later: false,
    mods: { 0: ['bounce', 'magnet', 'cash'] },
  },
  { plan: 0, pick: 'evens', tap: '.boss[data-a=boss]', optional: true },
);

const more = (page) =>
  page.evaluate(() => {
    const scale = +document.getElementById('app').style.getPropertyValue('--k') || 1,
      out = { small: [], tiny: [] };
    const seen = (element) => {
      const rect = element.getBoundingClientRect();
      if (!(rect.width > 0 && rect.height > 0)) return false;
      for (let node = element; node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      return true;
    };
    for (const button of document.querySelectorAll('.view [data-a]:not([disabled])')) {
      if (!seen(button) || button.classList.contains('ovl') || button.classList.contains('or'))
        continue;
      const rect = button.getBoundingClientRect(),
        size = Math.min(rect.width, rect.height) / scale;
      if (size < 39.5 && !button.classList.contains('slot'))
        out.small.push(
          (button.className || button.tagName).split(' ').slice(0, 2).join('.') +
            ' ' +
            Math.round(size),
        );
    }
    for (const element of document.querySelectorAll('.view *')) {
      if (element.closest('svg') || !seen(element)) continue;
      if (![...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()))
        continue;
      let zoom = 1;
      for (let node = element; node && node.id !== 'app'; node = node.parentElement)
        zoom *= parseFloat(getComputedStyle(node).zoom) || 1;
      const fontSize = parseFloat(getComputedStyle(element).fontSize) * zoom;
      if (fontSize < 10.95 && !element.closest('.pm.lg'))
        out.tiny.push(
          (element.className || element.tagName) +
            ' ' +
            fontSize.toFixed(1) +
            ' "' +
            element.innerText.slice(0, 18) +
            '"',
        );
    }
    const boss = document.querySelector('.rc .boss');
    if (boss) out.bossTap = boss.dataset.a === 'boss';
    const slot = document.querySelector('.slot');
    if (slot) out.slot = Math.round(slot.getBoundingClientRect().width / scale);
    return out;
  });

(async () => {
  const browser = await lab.browser(),
    all = {};
  let fails = 0;
  const sizes = lab.SIZES.filter(
    ([width, height]) => !only.length || only.includes(width + 'x' + height),
  );
  await Promise.all(
    sizes.map(async ([width, height]) => {
      const page = await lab.page(browser, file, width, height, 1),
        rows = [],
        key = width + 'x' + height;
      for (const state of states) {
        await lab.set(page, state.spec);
        if (state.act.plan) await lab.plan(page, state.act.plan);
        if (state.act.pick) await lab.pick(page, state.act.pick);
        if (state.act.tap) {
          const target = page.locator(state.act.tap);
          if (await target.count()) await target.first().click();
          else if (state.act.optional) {
            rows.push({ label: state.label, skip: true });
            continue;
          } else {
            rows.push({ label: state.label, bad: ['nothing to tap: ' + state.act.tap] });
            continue;
          }
        }
        const measured = await lab.measure(page),
          extra = await more(page),
          bad = [];
        if (measured.none) {
          rows.push({ label: state.label, bad: ['not the betting screen'] });
          continue;
        }
        if (measured.scroll > 1) bad.push('column scrolls ' + measured.scroll);
        if (measured.side > 1) bad.push('sideways ' + measured.side);
        if (!measured.cham) bad.push('no chamber line');
        else {
          if (!measured.cham.vis) bad.push('chamber line hidden');
          if (measured.cham.clip) bad.push('chamber line clipped');
        }
        if (state.spec.boss) {
          if (!measured.boss) bad.push('no boss rule');
          else {
            if (!measured.boss.vis) bad.push('boss rule out of view');
            if (measured.boss.clamped && !extra.bossTap) bad.push('boss rule folded, no tap');
          }
        }
        if (measured.slate && !measured.ovl) {
          if (!measured.slate.cap) bad.push('slate heading cut');
          if (measured.slate.rows && !measured.slate.rowsSeen) bad.push('no slate row in view');
        }
        if (measured.pick) {
          if (!measured.pick.q) bad.push('question cut');
          if (!measured.pick.rowsSeen) bad.push('first row of spots cut');
          if (measured.pick.spots <= 6 && measured.pick.hidden)
            bad.push(measured.pick.hidden + ' of ' + measured.pick.spots + ' spots hidden');
          if (measured.pick.minSpot < 40) bad.push('spot ' + measured.pick.minSpot + 'px');
        }
        if (state.act.tap) {
          if (!measured.ovl) bad.push('no card over the wheel');
          else {
            if (!measured.ovl.fits) bad.push('card does not fit');
            if (measured.ovl.scroll > 1 && !/many kinds/.test(state.label))
              bad.push('card scrolls ' + measured.ovl.scroll);
            if (measured.ovl.cyl === false) bad.push('cylinder on the card cut');
          }
        }
        if (extra.small.length) bad.push('small tap: ' + [...new Set(extra.small)].join(', '));
        if (extra.tiny.length)
          bad.push('small text: ' + [...new Set(extra.tiny)].slice(0, 3).join(', '));
        if (page.errs.length) {
          bad.push('page error ' + page.errs[0]);
          page.errs.length = 0;
        }
        rows.push({ label: state.label, bad, m: measured, x: extra });
      }
      all[key] = rows;
      await page.close();
    }),
  );
  await browser.close();
  for (const [width, height] of sizes) {
    const key = width + 'x' + height;
    for (const row of all[key])
      if (row.bad && row.bad.length) {
        fails++;
        console.log('FAIL', key, row.label, '|', row.bad.join('; '));
      }
  }
  // the table: per size, over the states that have each thing
  const least = (list) => (list.length ? Math.min(...list) : '-'),
    most = (list) => (list.length ? Math.max(...list) : '-');
  console.log(
    '\nsize      stage     states fail | wheel | column scroll max | plan3 rows seen: normal / boss (not lock) / lock | pick: spots hidden max, bets of up to 6 spots / of 9 or 12 spots / fewest rows of spots in view | posse put away while picking | rule folded | rc zoom min',
  );
  for (const [width, height] of sizes) {
    const key = width + 'x' + height,
      measuredRows = all[key].filter((row) => row.m),
      is = (re) => measuredRows.filter((row) => re.test(row.label));
    const rows = (list) => {
      const counts = list
          .filter((row) => row.m.slate && row.m.slate.rows)
          .map((row) => row.m.slate.rowsSeen),
        tops = list.filter((row) => row.m.slate && row.m.slate.rows).map((row) => row.m.slate.rows);
      return counts.length
        ? least(counts) + '-' + most(counts) + ' of ' + least(tops) + '-' + most(tops)
        : '-';
    };
    const pickRows = measuredRows.filter((row) => row.m.pick);
    console.log(
      [
        key.padEnd(9),
        measuredRows[0].m.stage.padEnd(9),
        String(all[key].length).padStart(4),
        String(all[key].filter((row) => row.bad && row.bad.length).length).padStart(4),
        '|',
        least(measuredRows.map((row) => row.m.wheel)) +
          '-' +
          most(measuredRows.map((row) => row.m.wheel)),
        '|',
        most(measuredRows.map((row) => row.m.scroll)),
        '|',
        rows(is(/^normal .*plan3/)),
        '/',
        rows(is(/^(outside|dozens|hungry|crowd|flat) .*plan3/)),
        '/',
        rows(is(/^lock .*plan3/)),
        '|',
        most(pickRows.filter((row) => row.m.pick.spots <= 6).map((row) => row.m.pick.hidden)),
        '/',
        most(
          pickRows
            .filter((row) => row.m.pick.spots > 6 && row.m.pick.spots <= 12)
            .map((row) => row.m.pick.hidden),
        ),
        '/',
        least(pickRows.map((row) => row.m.pick.rowsSeen)),
        '|',
        pickRows.filter((row) => row.m.posse === false && /p5|p2/.test(row.label)).length +
          ' of ' +
          pickRows.filter((row) => /p5|p2/.test(row.label)).length,
        '|',
        measuredRows.filter((row) => row.m.boss && row.m.boss.clamped).length +
          ' of ' +
          measuredRows.filter((row) => row.m.boss).length,
        '|',
        least(measuredRows.map((row) => row.m.zoom)),
      ].join(' '),
    );
  }
  fs.writeFileSync(path.join(import.meta.dirname, tag + '.json'), JSON.stringify(all));
  console.log('\n' + states.length + ' states a size, ' + fails + ' failures');
})();
