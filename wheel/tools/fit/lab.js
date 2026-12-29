// The betting screen in a forced state. usage: const L=require('./lab'); const b=await L.browser(); const p=await L.page(b,file,W,H,dsf); await L.set(p,spec); await L.plan(p,n) / L.pick(p,type); await L.measure(p)
const { chromium } = require('playwright');
exports.SIZES = [
  [640, 360],
  [734, 372],
  [844, 390],
  [1100, 360],
  [1200, 360],
  [1280, 720],
  [1180, 820],
];
exports.browser = () => chromium.launch();
exports.page = async (b, file, W, H, dsf) => {
  const p = await b.newPage({
    viewport: { width: W, height: H },
    deviceScaleFactor: dsf || 1,
    reducedMotion: 'reduce',
  });
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(String(e)));
  await p.addInitScript(() => {
    let s = 7;
    Math.random = () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  });
  await p.goto('file://' + file);
  await p.locator('button:has-text("Skip")').click();
  await p.locator('[data-a=new]').click();
  await p.locator('[data-a=enter]').click();
  return p;
};
// spec: {round, boss, char, posse:[ids], mods:{slot:[ids]}, slot, hand:[{type,ability}], held:[{type,where,locked,ability}], later:true (not the first spin)}
exports.set = async (p, spec) => {
  await p.evaluate((s) => {
    const k = JSON.parse(localStorage.getItem('rb-run')),
      R = k.R,
      C = RB.CFG;
    if (s.char !== undefined) R.char = s.char;
    if (s.round) {
      R.round = s.round;
    }
    if (s.boss) R.bosses[RB.floorOf(R.round) - 1] = s.boss;
    if (s.order) R.bosses = s.order.concat('final');
    R.prev = s.prev || [];
    R.posse = (s.posse || []).map((id) => ({ id, v: 0, cost: 4 }));
    R.chamber.forEach((c, i) => {
      c.mods = ((s.mods || {})[i] || []).map((id) => ({ id }));
    });
    if (s.slot != null) R.slot = s.slot;
    R.placed = [];
    R.held = [];
    R.acted = !!s.acted;
    R.spinsLeft = s.later ? C.spins - 1 : C.spins;
    (s.hand || []).forEach((h, i) => {
      let c = R.hand[i];
      if (!c) {
        c = { id: R.nextId++, type: h.type };
        R.hand.push(c);
      }
      c.type = h.type;
      if (h.ability) c.ability = h.ability;
      else delete c.ability;
      const pc = R.pouch.find((x) => x.id === c.id);
      if (pc) {
        pc.type = c.type;
        if (h.ability) pc.ability = h.ability;
        else delete pc.ability;
      }
    });
    if (s.hand && R.hand.length > s.hand.length) R.hand.length = s.hand.length;
    if (s.handN) R.hand.length = Math.min(R.hand.length, s.handN);
    (s.held || []).forEach((h) => {
      R.held.push({
        chip: { id: R.nextId++, type: h.type, ...(h.ability ? { ability: h.ability } : {}) },
        where: h.where,
        locked: !!h.locked,
      });
    });
    const P = JSON.parse(localStorage.getItem('rb-profile'));
    P.unlocked = Object.keys(C.unlocks);
    localStorage.setItem('rb-profile', JSON.stringify(P));
    localStorage.setItem('rb-run', JSON.stringify(k));
  }, spec);
  await p.reload();
  await p.evaluate(() => document.fonts.ready);
  const rs = p.locator('[data-a=resume]');
  if (await rs.count()) await rs.click();
  for (let i = 0; i < 8; i++) {
    const g = p.locator('[data-a=gotit]');
    if (await g.count()) await g.click();
    else break;
  }
};
// place n chips on their first live spots (planning state)
exports.plan = async (p, n) => {
  for (let i = 0; i < n; i++) {
    const c = p.locator('.chipc:not(.on):not(.dim)').first();
    if (!(await c.count())) break;
    await c.click();
    const s = p.locator('[data-a=spot]:not(.dead)');
    if (!(await s.count())) break;
    await s.nth(Math.min(i, (await s.count()) - 1)).click();
  }
};
// pick the first unplaced chip of a type (picking state)
exports.pick = async (p, type) => {
  const id = await p.evaluate((t) => {
    const c = run.hand.find((x) => x.type === t && !run.placed.some((q) => q.id === x.id));
    return c ? c.id : null;
  }, type);
  if (id == null) return false;
  await p.locator('.chipc[data-id="' + id + '"]').click();
  return true;
};
exports.measure = (p) =>
  p.evaluate(() => {
    const main = document.querySelector('.rc .scr.main');
    if (!main) return { none: 1 };
    const mr = main.getBoundingClientRect(),
      vis = (e, pad) => {
        if (!e) return null;
        const r = e.getBoundingClientRect();
        return (
          r.height > 0 &&
          r.top >= mr.top - 1 &&
          r.bottom <= mr.bottom + 1 + (pad || 0) &&
          r.left >= mr.left - 1 &&
          r.right <= mr.right + 1
        );
      };
    const o = {
      stage: Math.round(stageWidth) + 'x' + Math.round(stageHeight),
      scroll: main.scrollHeight - main.clientHeight,
      side:
        document.documentElement.scrollWidth - innerWidth + (main.scrollWidth - main.clientWidth),
    };
    const lay = document.querySelector('.lay');
    if (lay) {
      const lr = lay.getBoundingClientRect(),
        sp = [...lay.querySelectorAll('[data-a=spot]')],
        q = lay.querySelector('small'),
        top = Math.max(lr.top, mr.top),
        bot = Math.min(lr.bottom, mr.bottom);
      const rows = [...new Set(sp.map((e) => Math.round(e.getBoundingClientRect().top)))].sort(
        (a, b) => a - b,
      );
      const seen = (e) => {
        const r = e.getBoundingClientRect();
        return r.top >= top - 1 && r.bottom <= bot + 1;
      };
      o.pick = {
        spots: sp.length,
        hidden: sp.filter((e) => !seen(e)).length,
        rows: rows.length,
        rowsSeen: rows.filter((t) =>
          sp.filter((e) => Math.round(e.getBoundingClientRect().top) === t).every(seen),
        ).length,
        q: seen(q),
        layScroll: lay.scrollHeight - lay.clientHeight,
        minSpot: Math.round(
          Math.min(
            ...sp.map((e) => {
              const r = e.getBoundingClientRect();
              return Math.min(r.width, r.height);
            }),
          ) / (+app.style.getPropertyValue('--k') || 1),
        ),
      };
    }
    const sl = document.querySelector('.slate');
    if (sl) {
      const sr = sl.getBoundingClientRect(),
        top = Math.max(sr.top, mr.top),
        bot = Math.min(sr.bottom, mr.bottom),
        rows = [...sl.querySelectorAll('.ob .or')],
        seen = (e) => {
          const c = [...e.children];
          const t = Math.min(...c.map((x) => x.getBoundingClientRect().top)),
            b = Math.max(...c.map((x) => x.getBoundingClientRect().bottom));
          return t >= top - 1 && b <= bot + 1;
        };
      const cap = sl.querySelector('.cap,.msg');
      o.slate = {
        h: Math.round(sr.height),
        vis: Math.round(Math.max(0, bot - top)),
        rows: rows.length,
        rowsSeen: rows.filter(seen).length,
        cap: cap
          ? cap.getBoundingClientRect().top >= top - 1 &&
            cap.getBoundingClientRect().bottom <= bot + 1
          : null,
        scroll: sl.scrollHeight - sl.clientHeight,
      };
    }
    const ch = document.querySelector('.cham');
    const K = +app.style.getPropertyValue('--k') || 1,
      wh = document.querySelector('.lc .wheel');
    o.wheel = wh ? Math.round(wh.getBoundingClientRect().width / K) : null;
    const lcr = document.querySelector('.lc').getBoundingClientRect(),
      inLc = (e) => {
        const r = e.getBoundingClientRect();
        if (!(
          r.height > 0 &&
          r.top >= lcr.top - 1 &&
          r.bottom <= lcr.bottom + 1 &&
          r.left >= lcr.left - 1 &&
          r.right <= lcr.right + 1
        ))
          return false;
        const t = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
        return !!t && (e.contains(t) || t === e);
      };
    o.cham = ch
      ? {
          vis: inLc(ch),
          h: Math.round(ch.getBoundingClientRect().height / K),
          text: ch.innerText.replace(/\s+/g, ' ').trim(),
          clip: ch.scrollHeight - ch.clientHeight > 1 || ch.scrollWidth - ch.clientWidth > 1,
        }
      : null;
    const cap = document.querySelector('.capm');
    if (cap) o.capm = cap.innerText;
    const bs = document.querySelector('.rc .boss');
    o.boss = bs
      ? {
          vis: vis(bs),
          h: Math.round(bs.getBoundingClientRect().height),
          clamped: bs.classList.contains('fold'),
          sm: bs.classList.contains('sm'),
        }
      : null;
    o.zoom = +getComputedStyle(document.querySelector('.rc')).zoom || 1;
    const ov = document.querySelector('.lc .ovl');
    if (ov) {
      const c = ov.firstElementChild,
        orr = ov.getBoundingClientRect(),
        cr = c.getBoundingClientRect();
      const cyl = c.querySelector('.cyl'),
        cq = cyl && cyl.getBoundingClientRect();
      o.ovl = {
        cyl: cyl ? cq.top >= orr.top - 12 && cq.bottom <= orr.bottom + 1 : null,
        cls: c.className.split(' ')[0],
        fits: cr.top >= orr.top - 1 && cr.bottom <= orr.bottom + 1,
        scroll: c.scrollHeight - c.clientHeight,
      };
    }
    const cy = document.querySelector('.rc .cyl');
    o.cyl = cy
      ? {
          vis: vis(cy),
          w: Math.round(
            cy.getBoundingClientRect().width / (+app.style.getPropertyValue('--k') || 1),
          ),
        }
      : null;
    const pc = document.querySelector('.rc .pcard');
    if (pc) o.pcard = { vis: vis(pc) };
    const ps = document.querySelector('.rc .posse');
    o.posse = ps ? vis(ps) : null;
    let mf = 99,
      who = '';
    for (const e of document.querySelectorAll('.rc *')) {
      if (e.closest('svg')) continue;
      if (
        [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) &&
        e.getBoundingClientRect().height > 0
      ) {
        const z = e.closest('.rc')
          ? parseFloat(getComputedStyle(document.querySelector('.rc')).zoom) || 1
          : 1;
        const f = parseFloat(getComputedStyle(e).fontSize) * z;
        if (f < mf) {
          mf = f;
          who = (e.className || e.tagName) + ':' + e.innerText.slice(0, 16);
        }
      }
    }
    o.minFont = Math.round(mf * 10) / 10 + ' ' + who;
    return o;
  });
