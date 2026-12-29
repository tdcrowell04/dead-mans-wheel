// Round five: does the betting screen fit? usage: node matrix.js <index.html path> [tag] [WxH ...]
// For every stage size it forces the betting screen into each state of the matrix below and measures it.
// A state FAILS when: the column scrolls or scrolls sideways; the chamber line is missing, covered or clipped; in a boss round the boss rule is out of view, or folded without a tap that shows it;
// while planning the slate's heading or its first row is cut; while picking the question or the first row of spots is cut, or (bets of up to 12 spots) any spot is; a card over the wheel does not fit;
// a tap target is under 40px or text under 11px (at scale 1).
// Prints one line per failure, then a table per size. Writes <tag>.json beside this script.
const L = require('./lab'),
  fs = require('fs'),
  path = require('path');
const file = process.argv[2],
  tag = process.argv[3] || 'fit',
  only = process.argv.slice(4);
const BOSSES = [null, 'outside', 'dozens', 'hungry', 'crowd', 'flat', 'lock', 'repeat'];
const RULES = BOSSES.slice(1),
  PREV = ['evens:red', 'evens:black', 'evens:odd', 'evens:even', 'dozen:0', 'dozen:1', 'dozen:2'];
const P5 = [
    'redbandana',
    'cartographer',
    'sharpshooter' === 'x' ? '' : 'matchmaker',
    'accountant',
    'moneylender',
  ],
  P2 = ['deputy', 'barkeep'];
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
for (const b of BOSSES)
  for (const [pn, ps] of [
    [0, []],
    [5, P5],
  ]) {
    const n = (b || 'normal') + ' p' + pn;
    add(n + ' plan0', { boss: b, posse: ps }, { plan: 0 });
    add(n + ' plan3', { boss: b, posse: ps }, { plan: 3 });
    add(n + ' pick evens+charm', { boss: b, posse: ps }, { plan: 0, pick: 'evens' });
  }
for (const b of [null, 'lock']) {
  const n = (b || 'normal') + ' p5';
  for (const t of TYPES)
    add(
      n + ' pick ' + t + '+wild',
      {
        boss: b,
        posse: P5,
        hand: [
          { type: t, ability: 'wild' },
          { type: 'dozen' },
          { type: 'evens' },
          { type: 'dozen' },
          { type: 'evens' },
        ],
      },
      { plan: 0, pick: t },
    );
  add(n + ' pick after 2 placed', { boss: b, posse: P2 }, { plan: 2, pick: 'evens' });
  add(
    n + ' mods3 plan3',
    { boss: b, posse: P5, mods: { 0: ['bounce', 'magnet', 'cash'] } },
    { plan: 3 },
  );
  add(
    n + ' mods3 pick',
    { boss: b, posse: P5, mods: { 0: ['bounce', 'magnet', 'cash'] } },
    { plan: 0, pick: 'evens' },
  );
  add(
    n + ' mods2 plan3',
    { boss: b, posse: P5, mods: { 0: ['mult', 'chips', 'chips'] } },
    { plan: 3 },
  );
  add(n + ' sharpshooter plan3', { boss: b, posse: P5, char: 'sharpshooter' }, { plan: 3 });
  add(
    n + ' sharpshooter pick',
    { boss: b, posse: P5, char: 'sharpshooter' },
    { plan: 0, pick: 'evens' },
  );
  add(
    n + ' sharpshooter chamber card',
    { boss: b, posse: P5, char: 'sharpshooter', mods: { 0: ['mult'], 2: ['mult', 'chips'] } },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    n + ' sharpshooter chamber card, many kinds',
    {
      boss: b,
      posse: P5,
      char: 'sharpshooter',
      mods: { 0: ['bounce', 'magnet', 'cash'], 2: ['mult', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    n + ' quickhand plan3',
    {
      boss: b,
      posse: P5,
      char: 'quickhand',
      hand: HAND.concat([{ type: 'straight', ability: 'golden' }]),
    },
    { plan: 3 },
  );
  add(
    n + ' quickhand pick',
    {
      boss: b,
      posse: P5,
      char: 'quickhand',
      hand: HAND.concat([{ type: 'straight', ability: 'golden' }]),
    },
    { plan: 0, pick: 'evens' },
  );
  add(
    n + ' held kept plan1',
    {
      boss: b,
      posse: P5,
      held: [
        { type: 'evens', where: 'red' },
        { type: 'dozen', where: 1 },
      ],
    },
    { plan: 1 },
  );
  add(
    n + ' chamber card',
    { boss: b, posse: P5, mods: { 0: ['mult', 'chips'], 1: ['mult'], 3: ['chips', 'chips'] } },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    n + ' chamber card, empty chamber',
    { boss: b, posse: P5 },
    { plan: 1, tap: '[data-a=cham]' },
  );
  add(
    n + ' chamber card, many kinds',
    {
      boss: b,
      posse: P5,
      mods: { 0: ['bounce', 'magnet', 'cash'], 1: ['mult'], 3: ['chips', 'chips'] },
    },
    { plan: 1, tap: '[data-a=cham]' },
  );
  for (let k = 0; k < 5; k++)
    add(
      n + ' card ' + ['drifter', 'banker', 'doc', 'squatter', 'stranger'][k],
      { boss: b, posse: ['drifter', 'banker', 'doc', 'squatter', 'stranger'] },
      { plan: 1, tap: '[data-a=pos][data-k="' + k + '"]' },
    );
}
for (const r of RULES) {
  const order = [r === 'lock' ? 'flat' : 'lock', r].concat(
    RULES.filter((x) => x !== r && x !== (r === 'lock' ? 'flat' : 'lock')),
  );
  for (const [pn, ps] of [
    [0, []],
    [5, P5],
  ]) {
    const n = 'final:' + r + ' p' + pn,
      sp = { round: 24, order, posse: ps, prev: PREV };
    add(n + ' plan0', sp, { plan: 0 });
    add(n + ' plan3', sp, { plan: 3 });
    add(n + ' pick evens+charm', sp, { plan: 0, pick: 'evens' });
    add(n + ' pick dozen', sp, { plan: 0, pick: 'dozen' });
    add(n + ' all 7 card', sp, { plan: 1, tap: '.rc .boss[data-a=boss]' });
  }
}
add(
  'final p5 sheriff first spin plan3',
  { round: 24, order: RULES, posse: P5, char: 'sheriff', later: false },
  { plan: 3 },
);
add(
  'final p5 sheriff first spin card',
  { round: 24, order: RULES, posse: P5, char: 'sheriff', later: false },
  { plan: 0, tap: '.rc .boss[data-a=boss]' },
);
add(
  'repeat p5 bet last spin pick evens',
  { boss: 'repeat', posse: P5, prev: PREV },
  { plan: 0, pick: 'evens' },
);
add(
  'repeat p5 bet last spin pick dozen',
  { boss: 'repeat', posse: P5, prev: PREV },
  { plan: 1, pick: 'dozen' },
);
add(
  'lock p5 sheriff first spin plan3',
  { boss: 'lock', posse: P5, char: 'sheriff', later: false },
  { plan: 3 },
);
add(
  'lock p5 sheriff first spin pick',
  { boss: 'lock', posse: P5, char: 'sheriff', later: false },
  { plan: 0, pick: 'evens' },
);
add(
  'lock p5 sheriff first spin pick straight',
  {
    boss: 'lock',
    posse: P5,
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
    posse: P5,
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
    posse: P5,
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
    posse: P5,
    char: 'sheriff',
    later: false,
    mods: { 0: ['bounce', 'magnet', 'cash'] },
  },
  { plan: 0, pick: 'evens', tap: '.boss[data-a=boss]', optional: true },
);

const more = (p) =>
  p.evaluate(() => {
    const K = +app.style.getPropertyValue('--k') || 1,
      o = { small: [], tiny: [] };
    const seen = (e) => {
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return false;
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.display === 'none' || s.visibility === 'hidden') return false;
      }
      return true;
    };
    for (const b of document.querySelectorAll('.view [data-a]:not([disabled])')) {
      if (!seen(b) || b.classList.contains('ovl') || b.classList.contains('or')) continue;
      const r = b.getBoundingClientRect(),
        z = Math.min(r.width, r.height) / K;
      if (z < 39.5 && !b.classList.contains('slot'))
        o.small.push(
          (b.className || b.tagName).split(' ').slice(0, 2).join('.') + ' ' + Math.round(z),
        );
    }
    for (const e of document.querySelectorAll('.view *')) {
      if (e.closest('svg') || !seen(e)) continue;
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      let z = 1;
      for (let a = e; a && a.id !== 'app'; a = a.parentElement)
        z *= parseFloat(getComputedStyle(a).zoom) || 1;
      const f = parseFloat(getComputedStyle(e).fontSize) * z;
      if (f < 10.95 && !e.closest('.pm.lg'))
        o.tiny.push(
          (e.className || e.tagName) + ' ' + f.toFixed(1) + ' "' + e.innerText.slice(0, 18) + '"',
        );
    }
    const boss = document.querySelector('.rc .boss');
    if (boss) o.bossTap = boss.dataset.a === 'boss';
    const sl = document.querySelector('.slot');
    if (sl) o.slot = Math.round(sl.getBoundingClientRect().width / K);
    return o;
  });

(async () => {
  const b = await L.browser(),
    all = {};
  let fails = 0;
  const sizes = L.SIZES.filter(([W, H]) => !only.length || only.includes(W + 'x' + H));
  await Promise.all(
    sizes.map(async ([W, H]) => {
      const p = await L.page(b, file, W, H, 1),
        rows = [],
        key = W + 'x' + H;
      for (const s of states) {
        await L.set(p, s.spec);
        if (s.act.plan) await L.plan(p, s.act.plan);
        if (s.act.pick) await L.pick(p, s.act.pick);
        if (s.act.tap) {
          const t = p.locator(s.act.tap);
          if (await t.count()) await t.first().click();
          else if (s.act.optional) {
            rows.push({ label: s.label, skip: true });
            continue;
          } else {
            rows.push({ label: s.label, bad: ['nothing to tap: ' + s.act.tap] });
            continue;
          }
        }
        const m = await L.measure(p),
          x = await more(p),
          bad = [];
        if (m.none) {
          rows.push({ label: s.label, bad: ['not the betting screen'] });
          continue;
        }
        if (m.scroll > 1) bad.push('column scrolls ' + m.scroll);
        if (m.side > 1) bad.push('sideways ' + m.side);
        if (!m.cham) bad.push('no chamber line');
        else {
          if (!m.cham.vis) bad.push('chamber line hidden');
          if (m.cham.clip) bad.push('chamber line clipped');
        }
        if (s.spec.boss) {
          if (!m.boss) bad.push('no boss rule');
          else {
            if (!m.boss.vis) bad.push('boss rule out of view');
            if (m.boss.clamped && !x.bossTap) bad.push('boss rule folded, no tap');
          }
        }
        if (m.slate && !m.ovl) {
          if (!m.slate.cap) bad.push('slate heading cut');
          if (m.slate.rows && !m.slate.rowsSeen) bad.push('no slate row in view');
        }
        if (m.pick) {
          if (!m.pick.q) bad.push('question cut');
          if (!m.pick.rowsSeen) bad.push('first row of spots cut');
          if (m.pick.spots <= 6 && m.pick.hidden)
            bad.push(m.pick.hidden + ' of ' + m.pick.spots + ' spots hidden');
          if (m.pick.minSpot < 40) bad.push('spot ' + m.pick.minSpot + 'px');
        }
        if (s.act.tap) {
          if (!m.ovl) bad.push('no card over the wheel');
          else {
            if (!m.ovl.fits) bad.push('card does not fit');
            if (m.ovl.scroll > 1 && !/many kinds/.test(s.label))
              bad.push('card scrolls ' + m.ovl.scroll);
            if (m.ovl.cyl === false) bad.push('cylinder on the card cut');
          }
        }
        if (x.small.length) bad.push('small tap: ' + [...new Set(x.small)].join(', '));
        if (x.tiny.length) bad.push('small text: ' + [...new Set(x.tiny)].slice(0, 3).join(', '));
        if (p.errs.length) {
          bad.push('page error ' + p.errs[0]);
          p.errs.length = 0;
        }
        rows.push({ label: s.label, bad, m, x });
      }
      all[key] = rows;
      await p.close();
    }),
  );
  await b.close();
  for (const [W, H] of sizes) {
    const key = W + 'x' + H;
    for (const r of all[key])
      if (r.bad && r.bad.length) {
        fails++;
        console.log('FAIL', key, r.label, '|', r.bad.join('; '));
      }
  }
  // the table: per size, over the states that have each thing
  const mn = (a) => (a.length ? Math.min(...a) : '-'),
    mx = (a) => (a.length ? Math.max(...a) : '-');
  console.log(
    '\nsize      stage     states fail | wheel | column scroll max | plan3 rows seen: normal / boss (not lock) / lock | pick: spots hidden max, bets of up to 6 spots / of 9 or 12 spots / fewest rows of spots in view | posse put away while picking | rule folded | rc zoom min',
  );
  for (const [W, H] of sizes) {
    const key = W + 'x' + H,
      R = all[key].filter((r) => r.m),
      is = (re) => R.filter((r) => re.test(r.label));
    const rows = (rs) => {
      const a = rs.filter((r) => r.m.slate && r.m.slate.rows).map((r) => r.m.slate.rowsSeen),
        t = rs.filter((r) => r.m.slate && r.m.slate.rows).map((r) => r.m.slate.rows);
      return a.length ? mn(a) + '-' + mx(a) + ' of ' + mn(t) + '-' + mx(t) : '-';
    };
    const pk = R.filter((r) => r.m.pick);
    console.log(
      [
        key.padEnd(9),
        R[0].m.stage.padEnd(9),
        String(all[key].length).padStart(4),
        String(all[key].filter((r) => r.bad && r.bad.length).length).padStart(4),
        '|',
        mn(R.map((r) => r.m.wheel)) + '-' + mx(R.map((r) => r.m.wheel)),
        '|',
        mx(R.map((r) => r.m.scroll)),
        '|',
        rows(is(/^normal .*plan3/)),
        '/',
        rows(is(/^(outside|dozens|hungry|crowd|flat) .*plan3/)),
        '/',
        rows(is(/^lock .*plan3/)),
        '|',
        mx(pk.filter((r) => r.m.pick.spots <= 6).map((r) => r.m.pick.hidden)),
        '/',
        mx(
          pk.filter((r) => r.m.pick.spots > 6 && r.m.pick.spots <= 12).map((r) => r.m.pick.hidden),
        ),
        '/',
        mn(pk.map((r) => r.m.pick.rowsSeen)),
        '|',
        pk.filter((r) => r.m.posse === false && /p5|p2/.test(r.label)).length +
          ' of ' +
          pk.filter((r) => /p5|p2/.test(r.label)).length,
        '|',
        R.filter((r) => r.m.boss && r.m.boss.clamped).length +
          ' of ' +
          R.filter((r) => r.m.boss).length,
        '|',
        mn(R.map((r) => r.m.zoom)),
      ].join(' '),
    );
  }
  fs.writeFileSync(path.join(__dirname, tag + '.json'), JSON.stringify(all));
  console.log('\n' + states.length + ' states a size, ' + fails + ' failures');
})();
