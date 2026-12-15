// Plays the built page (../index.html) in a phone-sized browser on a fixed seed and records the text of every screen.
// Needs Playwright (preinstalled in Claude Code cloud sessions). Run: node pagecheck.js   save a new reference: node pagecheck.js --save
// Fails on any page error, on a screen wider than the phone, or (without --save) on any text that differs from page_ref.txt.
// A change meant to change words or screens: run with --save, read the diff, and say why in the commit.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const REF = path.join(__dirname, 'page_ref.txt'), PAGE = 'file://' + path.resolve(__dirname, '../index.html');
const W = 390, H = 844, STEPS = 600;
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const st = window.setTimeout; window.setTimeout = (f) => st(f, 0); // the ball animation runs instantly
  });
  await page.goto(PAGE);
  const shots = [], wide = [];
  const snap = async (label) => { const t = (await page.evaluate(() => document.getElementById('app').innerText.replace(/\s+\n/g, '\n').trim())).replace(/Build [0-9a-f]{7}/, 'Build (stamp)'); const sw = await page.evaluate(() => document.documentElement.scrollWidth); if (sw > W) wide.push(label + ' is ' + sw + 'px wide'); if (shots[shots.length - 1] !== t) shots.push('### ' + label + '\n' + t); };
  const click = async (sel) => { const b = page.locator(sel + ':not([disabled])').first(); if (!(await b.count())) return false; await b.click(); await page.waitForFunction(() => !document.querySelector('.wheel') || !/The ball is rolling/.test(document.body.innerText)); return true; };
  // one run, tapping through every screen. In the shop it buys what it can (every pick flow), rerolls once, swaps two balls
  const play = async (tag) => {
    for (let k = 0, buys = 0, stuck = false; k < STEPS; k++) {
      const txt = await page.evaluate(() => document.getElementById('app').innerText);
      if (await page.locator('[data-a=next]').count()) { await snap(tag + 'result'); await click('[data-a=next]'); buys = 0; continue; }
      if (await page.locator('[data-a=spin]').count()) {
        await snap(tag + 'place');
        // place up to 3 chips; a chip with no open spot (its bets are all taken) is put back and the spin goes ahead
        if (!stuck && (await page.locator('.chipc.on').count()) < 3 && (await page.locator('.chipc:not(.on):not(.dim)').count())) { await click('.chipc:not(.on):not(.dim)'); await snap(tag + 'picker'); if (!(await click('[data-a=spot]:not(.dead)'))) { await click('.chipc.sel'); stuck = true; } continue; }
        stuck = false; await click('[data-a=spin]'); continue;
      }
      if (await page.locator('[data-a=round]').count()) {
        await snap(tag + 'shop');
        if (await page.locator('[data-a=cancel], [data-a=pick]').count()) { if (!(await click('[data-a=pick]'))) await click('[data-a=cancel]'); continue; } // a picking step (an opened pack has no Cancel)
        if (buys < 8 && (await click('[data-a=offer]'))) { buys++; continue; }
        if (buys < 9 && (await click('[data-a=reroll]'))) { buys = 8; buys++; continue; }
        await click('[data-a=swap][data-v="0"]'); await click('[data-a=swap][data-v="1"]'); await snap(tag + 'swapped');
        buys = 0; await click('[data-a=round]'); continue;
      }
      if (/Play again/.test(txt)) { await snap(tag + 'over'); return; }
    }
  };
  await snap('start'); await click('[data-a=new]');
  await play('');
  // a long run on easy targets with spare cash, so every shop flow and the win screen show up
  await page.evaluate(() => { RB.CFG.targets = RB.CFG.targets.map(() => 1); RB.CFG.cash.start = 60; });
  await click('[data-a=new]');
  await play('long ');
  // reload mid-run: the saved run comes back
  // The test browser writes storage to disk in batches, so a reload can come back before the save landed.
  // Retry only while storage is really empty after the reload; a save that is in storage but not loaded is a real failure.
  const saved = await page.evaluate(() => localStorage.getItem('rb-run'));
  for (let k = 0; k < 5; k++) {
    await page.waitForTimeout(800); await page.reload();
    const back = await page.evaluate(() => localStorage.getItem('rb-run'));
    if (back === saved) break;
    if (back) { errors.push('reload: storage holds a different run than was saved'); break; }
  }
  if (!(await page.evaluate(() => /Round \d+ of/.test(document.getElementById('app').innerText)))) errors.push('reload: the saved run did not come back');
  await snap('reloaded');
  await browser.close();
  const out = shots.join('\n\n') + '\n';
  if (errors.length) { console.error('PAGE ERRORS:\n' + errors.join('\n')); process.exit(1); }
  if (wide.length) { console.error('WIDER THAN A PHONE:\n' + wide.join('\n')); process.exit(1); }
  if (process.argv.includes('--save') || !fs.existsSync(REF)) { fs.writeFileSync(REF, out); console.log('page_ref.txt saved: ' + shots.length + ' screens'); return; }
  const ref = fs.readFileSync(REF, 'utf8');
  if (ref === out) { console.log('page check passed: ' + shots.length + ' screens identical'); return; }
  const a = ref.split('\n'), b = out.split('\n'), i = b.findIndex((l, k) => l !== a[k]);
  console.error('page text changed at line ' + (i + 1) + '\n  was: ' + a[i] + '\n  now: ' + b[i]); process.exit(1);
})();
