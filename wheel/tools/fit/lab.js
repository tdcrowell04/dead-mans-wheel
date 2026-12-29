// The betting screen in a forced state. usage: import * as lab from './lab.js'; const browser=await lab.browser(); const page=await lab.page(browser,file,width,height,scaleFactor); await lab.set(page,spec); await lab.plan(page,count) / lab.pick(page,type); await lab.measure(page)
// What it reads inside the page (the run, the rules, the stage's size) comes from window.wheelTools, which page.js sets up near its top.
import { createRequire } from 'node:module';
// Playwright is not one of this package's dependencies. It is loaded the way plain node finds it on this machine (a global install on NODE_PATH), and `import` does not look there.
const { chromium } = createRequire(import.meta.url)('playwright');
export const SIZES = [
  [640, 360],
  [734, 372],
  [844, 390],
  [1100, 360],
  [1200, 360],
  [1280, 720],
  [1180, 820],
];
export const browser = () => chromium.launch();
export const page = async (browser, file, width, height, scaleFactor) => {
  const page = await browser.newPage({
    viewport: { width: width, height: height },
    deviceScaleFactor: scaleFactor || 1,
    reducedMotion: 'reduce',
  });
  page.errs = [];
  page.on('pageerror', (error) => page.errs.push(String(error)));
  await page.addInitScript(() => {
    let seed = 7;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  });
  await page.goto('file://' + file);
  await page.locator('button:has-text("Skip")').click();
  await page.locator('[data-a=new]').click();
  await page.locator('[data-a=enter]').click();
  return page;
};
// spec: {round, boss, char, posse:[ids], mods:{slot:[ids]}, slot, hand:[{type,ability}], held:[{type,where,locked,ability}], later:true (not the first spin)}
export const set = async (page, spec) => {
  await page.evaluate((spec) => {
    const kept = JSON.parse(localStorage.getItem('rb-run')),
      run = kept.R,
      rules = wheelTools.rules,
      CFG = rules.CFG;
    if (spec.char !== undefined) run.char = spec.char;
    if (spec.round) {
      run.round = spec.round;
    }
    if (spec.boss) run.bosses[rules.floorOf(run.round) - 1] = spec.boss;
    if (spec.order) run.bosses = spec.order.concat('final');
    run.prev = spec.prev || [];
    run.posse = (spec.posse || []).map((id) => ({ id, v: 0, cost: 4 }));
    run.chamber.forEach((slot, i) => {
      slot.mods = ((spec.mods || {})[i] || []).map((id) => ({ id }));
    });
    if (spec.slot != null) run.slot = spec.slot;
    run.placed = [];
    run.held = [];
    run.acted = !!spec.acted;
    run.spinsLeft = spec.later ? CFG.spins - 1 : CFG.spins;
    (spec.hand || []).forEach((want, i) => {
      let chip = run.hand[i];
      if (!chip) {
        chip = { id: run.nextId++, type: want.type };
        run.hand.push(chip);
      }
      chip.type = want.type;
      if (want.ability) chip.ability = want.ability;
      else delete chip.ability;
      const pouchChip = run.pouch.find((candidate) => candidate.id === chip.id);
      if (pouchChip) {
        pouchChip.type = chip.type;
        if (want.ability) pouchChip.ability = want.ability;
        else delete pouchChip.ability;
      }
    });
    if (spec.hand && run.hand.length > spec.hand.length) run.hand.length = spec.hand.length;
    if (spec.handN) run.hand.length = Math.min(run.hand.length, spec.handN);
    (spec.held || []).forEach((want) => {
      run.held.push({
        chip: {
          id: run.nextId++,
          type: want.type,
          ...(want.ability ? { ability: want.ability } : {}),
        },
        where: want.where,
        locked: !!want.locked,
      });
    });
    const profile = JSON.parse(localStorage.getItem('rb-profile'));
    profile.unlocked = Object.keys(CFG.unlocks);
    localStorage.setItem('rb-profile', JSON.stringify(profile));
    localStorage.setItem('rb-run', JSON.stringify(kept));
  }, spec);
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const resume = page.locator('[data-a=resume]');
  if (await resume.count()) await resume.click();
  for (let i = 0; i < 8; i++) {
    const gotIt = page.locator('[data-a=gotit]');
    if (await gotIt.count()) await gotIt.click();
    else break;
  }
};
// place `count` chips on their first live spots (planning state)
export const plan = async (page, count) => {
  for (let i = 0; i < count; i++) {
    const chip = page.locator('.chipc:not(.on):not(.dim)').first();
    if (!(await chip.count())) break;
    await chip.click();
    const spots = page.locator('[data-a=spot]:not(.dead)');
    if (!(await spots.count())) break;
    await spots.nth(Math.min(i, (await spots.count()) - 1)).click();
  }
};
// pick the first unplaced chip of a type (picking state)
export const pick = async (page, type) => {
  const id = await page.evaluate((type) => {
    const run = wheelTools.run,
      chip = run.hand.find(
        (candidate) =>
          candidate.type === type && !run.placed.some((placement) => placement.id === candidate.id),
      );
    return chip ? chip.id : null;
  }, type);
  if (id == null) return false;
  await page.locator('.chipc[data-id="' + id + '"]').click();
  return true;
};
export const measure = (page) =>
  page.evaluate(() => {
    const main = document.querySelector('.rc .scr.main');
    if (!main) return { none: 1 };
    const mainRect = main.getBoundingClientRect(),
      visible = (element, pad) => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return (
          rect.height > 0 &&
          rect.top >= mainRect.top - 1 &&
          rect.bottom <= mainRect.bottom + 1 + (pad || 0) &&
          rect.left >= mainRect.left - 1 &&
          rect.right <= mainRect.right + 1
        );
      };
    const out = {
      stage: Math.round(wheelTools.stageWidth) + 'x' + Math.round(wheelTools.stageHeight),
      scroll: main.scrollHeight - main.clientHeight,
      side:
        document.documentElement.scrollWidth - innerWidth + (main.scrollWidth - main.clientWidth),
    };
    const layout = document.querySelector('.lay');
    if (layout) {
      const layoutRect = layout.getBoundingClientRect(),
        spots = [...layout.querySelectorAll('[data-a=spot]')],
        small = layout.querySelector('small'),
        top = Math.max(layoutRect.top, mainRect.top),
        bottom = Math.min(layoutRect.bottom, mainRect.bottom);
      const rows = [
        ...new Set(spots.map((element) => Math.round(element.getBoundingClientRect().top))),
      ].sort((a, b) => a - b);
      const seen = (element) => {
        const rect = element.getBoundingClientRect();
        return rect.top >= top - 1 && rect.bottom <= bottom + 1;
      };
      out.pick = {
        spots: spots.length,
        hidden: spots.filter((element) => !seen(element)).length,
        rows: rows.length,
        rowsSeen: rows.filter((rowTop) =>
          spots
            .filter((element) => Math.round(element.getBoundingClientRect().top) === rowTop)
            .every(seen),
        ).length,
        q: seen(small),
        layScroll: layout.scrollHeight - layout.clientHeight,
        minSpot: Math.round(
          Math.min(
            ...spots.map((element) => {
              const rect = element.getBoundingClientRect();
              return Math.min(rect.width, rect.height);
            }),
          ) / (+document.getElementById('app').style.getPropertyValue('--k') || 1),
        ),
      };
    }
    const slate = document.querySelector('.slate');
    if (slate) {
      const slateRect = slate.getBoundingClientRect(),
        top = Math.max(slateRect.top, mainRect.top),
        bottom = Math.min(slateRect.bottom, mainRect.bottom),
        rows = [...slate.querySelectorAll('.ob .or')],
        seen = (element) => {
          const children = [...element.children];
          const childTop = Math.min(...children.map((child) => child.getBoundingClientRect().top)),
            childBottom = Math.max(
              ...children.map((child) => child.getBoundingClientRect().bottom),
            );
          return childTop >= top - 1 && childBottom <= bottom + 1;
        };
      const caption = slate.querySelector('.cap,.msg');
      out.slate = {
        h: Math.round(slateRect.height),
        vis: Math.round(Math.max(0, bottom - top)),
        rows: rows.length,
        rowsSeen: rows.filter(seen).length,
        cap: caption
          ? caption.getBoundingClientRect().top >= top - 1 &&
            caption.getBoundingClientRect().bottom <= bottom + 1
          : null,
        scroll: slate.scrollHeight - slate.clientHeight,
      };
    }
    const chamber = document.querySelector('.cham');
    const scale = +document.getElementById('app').style.getPropertyValue('--k') || 1,
      wheel = document.querySelector('.lc .wheel');
    out.wheel = wheel ? Math.round(wheel.getBoundingClientRect().width / scale) : null;
    const leftRect = document.querySelector('.lc').getBoundingClientRect(),
      inLc = (element) => {
        const rect = element.getBoundingClientRect();
        if (!(
          rect.height > 0 &&
          rect.top >= leftRect.top - 1 &&
          rect.bottom <= leftRect.bottom + 1 &&
          rect.left >= leftRect.left - 1 &&
          rect.right <= leftRect.right + 1
        ))
          return false;
        const top = document.elementFromPoint(
          (rect.left + rect.right) / 2,
          (rect.top + rect.bottom) / 2,
        );
        return !!top && (element.contains(top) || top === element);
      };
    out.cham = chamber
      ? {
          vis: inLc(chamber),
          h: Math.round(chamber.getBoundingClientRect().height / scale),
          text: chamber.innerText.replace(/\s+/g, ' ').trim(),
          clip:
            chamber.scrollHeight - chamber.clientHeight > 1 ||
            chamber.scrollWidth - chamber.clientWidth > 1,
        }
      : null;
    const caption = document.querySelector('.capm');
    if (caption) out.capm = caption.innerText;
    const boss = document.querySelector('.rc .boss');
    out.boss = boss
      ? {
          vis: visible(boss),
          h: Math.round(boss.getBoundingClientRect().height),
          clamped: boss.classList.contains('fold'),
          sm: boss.classList.contains('sm'),
        }
      : null;
    out.zoom = +getComputedStyle(document.querySelector('.rc')).zoom || 1;
    const overlay = document.querySelector('.lc .ovl');
    if (overlay) {
      const card = overlay.firstElementChild,
        overlayRect = overlay.getBoundingClientRect(),
        cardRect = card.getBoundingClientRect();
      const cardCylinder = card.querySelector('.cyl'),
        cylinderRect = cardCylinder && cardCylinder.getBoundingClientRect();
      out.ovl = {
        cyl: cardCylinder
          ? cylinderRect.top >= overlayRect.top - 12 &&
            cylinderRect.bottom <= overlayRect.bottom + 1
          : null,
        cls: card.className.split(' ')[0],
        fits: cardRect.top >= overlayRect.top - 1 && cardRect.bottom <= overlayRect.bottom + 1,
        scroll: card.scrollHeight - card.clientHeight,
      };
    }
    const cylinder = document.querySelector('.rc .cyl');
    out.cyl = cylinder
      ? {
          vis: visible(cylinder),
          w: Math.round(
            cylinder.getBoundingClientRect().width /
              (+document.getElementById('app').style.getPropertyValue('--k') || 1),
          ),
        }
      : null;
    const posseCard = document.querySelector('.rc .pcard');
    if (posseCard) out.pcard = { vis: visible(posseCard) };
    const posse = document.querySelector('.rc .posse');
    out.posse = posse ? visible(posse) : null;
    let minFont = 99,
      who = '';
    for (const element of document.querySelectorAll('.rc *')) {
      if (element.closest('svg')) continue;
      if (
        [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()) &&
        element.getBoundingClientRect().height > 0
      ) {
        const zoom = element.closest('.rc')
          ? parseFloat(getComputedStyle(document.querySelector('.rc')).zoom) || 1
          : 1;
        const fontSize = parseFloat(getComputedStyle(element).fontSize) * zoom;
        if (fontSize < minFont) {
          minFont = fontSize;
          who = (element.className || element.tagName) + ':' + element.innerText.slice(0, 16);
        }
      }
    }
    out.minFont = Math.round(minFont * 10) / 10 + ' ' + who;
    return out;
  });
