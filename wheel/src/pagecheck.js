// Plays the built page (../index.html) in a phone-sized browser held sideways (the game is landscape only) on a fixed seed and records the text of every screen:
// the walkthrough a new save is offered, then normal runs with their hints, How to play, and Skip.
// Needs Playwright (preinstalled in Claude Code cloud sessions). Run: node pagecheck.js   save a new reference: node pagecheck.js --save
// Fails on any page error, on a screen whose columns are wider than the phone's (sideways scrolling), or (without --save) on any text that differs from page_ref.txt.
// A change meant to change words or screens: run with --save, read the diff, and say why in the commit.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const REF = path.join(__dirname, 'page_ref.txt'), PAGE = 'file://' + path.resolve(__dirname, '../index.html');
const W = 844, H = 390, STEPS = 1500;
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const st = window.setTimeout; window.setTimeout = (f) => st(f, 0); // the ball animation runs instantly
    // a stand-in for the artifact's database that only records what is written, so the check can tell a logged run from one that must not be
    window.__db = []; window.claude = { use: () => Promise.resolve({ doc: (path) => ({ set: () => { window.__db.push(path); return Promise.resolve(); } }) }) };
  });
  await page.goto(PAGE);
  const shots = [], wide = [];
  const snap = async (label) => { const t = (await page.evaluate(() => document.getElementById('app').innerText.replace(/\s+\n/g, '\n').trim())).replace(/Build [0-9a-f]{7}/, 'Build (stamp)'); const sw = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('.scr')].map((x) => x.scrollWidth - x.clientWidth))); if (sw > 1) wide.push(label + ' scrolls sideways by ' + sw + 'px'); if (shots[shots.length - 1] !== t) shots.push('### ' + label + '\n' + t); };
  const click = async (sel) => { const b = page.locator(sel + ':not([disabled])').first(); if (!(await b.count())) return false; await b.click(); await page.waitForFunction(() => (!document.querySelector('.wheel') || !/The ball is rolling/.test(document.body.innerText)) && !document.querySelector('#app[data-playing]')); return true; }; // the roll has ended and the tally has finished playing
  // one run, tapping through every screen. In the shop it opens every tile's card and buys what it can with the card's button (every pick flow), opens a bought tile's card once a run, asks for new offers once, opens your wheel, opens your pouch and removes a chip, and opens your chamber and moves a modifier.
  // Once a run it opens a Posseman's card at the table and moves him, and opens the chamber there; in each shop it opens a card, and once a run it sells one
  const has = async (sel) => (await page.locator(sel + ':not([disabled])').count()) > 0;
  const play = async (tag) => {
    let buys = 0, stuck = false, sold = false, moved = false, card = false, tableCard = false, tableCham = false, fired = false, bought = false, tried = new Set();
    // tiles by their place in the offers: the first that can be bought (a bundle, when asked), and the first whose card this shop has not shown yet
    const tiles = (sel) => page.$$eval('[data-a=offer]' + sel, (xs) => xs.map((x) => x.dataset.i));
    const open = async (i) => { tried.add(i); if (!(await page.locator('.tile.sel[data-i="' + i + '"]').count())) await click('[data-a=offer][data-i="' + i + '"]'); }; // (a second tap on a tile whose card is up would put the card away)
    for (let k = 0; k < STEPS; k++) {
      if (await has('[data-a=gotit]')) { await snap(tag + 'hint'); await click('[data-a=gotit]'); continue; } // a hint: read it, then Got it
      if (await has('[data-a=again]')) { await snap(tag + 'over'); return; }
      if (await has('[data-a=enter]')) { await snap(tag + 'floor'); await click('[data-a=enter]'); continue; }
      if (await has('[data-a=next]')) { await snap(tag + 'result'); await click('[data-a=next]'); buys = 0; sold = moved = card = false; tried = new Set(); continue; }
      if (await page.locator('[data-a=spin]').count()) {
        await snap(tag + 'place');
        if (await has('.cham.act')) { await click('[data-a=cham]'); await snap(tag + 'place, chamber for the action'); await click('[data-a=act]'); await snap(tag + 'acted'); await click('[data-a=cham]'); continue; } // the character's once-a-round action: the chamber strip is rimmed, a tap shows the chamber over the wheel, and a slot there is tapped
        if (!tableCham) { tableCham = true; await click('[data-a=cham]'); await snap(tag + 'place, chamber'); await click('[data-a=cham]'); continue; } // once a run: the whole chamber over the wheel, and away again
        if (!tableCard && (await has('[data-a=pos]'))) { tableCard = true; await click('[data-a=pos]'); await snap(tag + 'place, Posseman card'); if (await click('[data-a=posr]')) await snap(tag + 'place, Posseman moved'); await click('.pm.sel'); continue; }
        // place up to 3 chips on the first spot each offers, then spin
        if (!stuck && (await page.locator('.chipc.on').count()) < 3 && (await page.locator('.chipc:not(.on):not(.dim)').count())) { await click('.chipc:not(.on):not(.dim)'); await snap(tag + 'picker'); if (!(await click('[data-a=spot]:not(.dead)'))) { await click('.chipc.sel'); stuck = true; } continue; }
        stuck = false; await click('[data-a=spin]'); continue;
      }
      if (await page.locator('.view.shp').count()) { // the shop. Your pouch, your wheel and your chamber open over the shelves from their own buttons, each with a Back button
        await snap(tag + 'shop');
        if (await page.locator('[data-a=cancel], [data-a=pick], [data-a=back]').count()) { if (!(await click('[data-a=pick]'))) if (!(await click('[data-a=cancel]'))) await click('[data-a=back]'); continue; } // a picking step (an opened bundle has no Cancel)
        if (await page.locator('[data-a=movecancel]').count()) { if (!(await click('[data-a=movefrom]'))) if (!(await click('[data-a=moveto]'))) await click('[data-a=movecancel]'); continue; } // moving a modifier: which one, then where
        // buying is two taps: a tile lays its card on the counter, then the card's button takes it. It buys what the old one-tap shop bought, in the same order: a bundle first while there is cash for it, then the first tile that can be bought, up to 5
        if (buys < 5) { const can = ':not(.sold):not(.cant)', i = (buys === 0 && (await tiles('.bun' + can))[0]) || (await tiles(can))[0]; if (i != null) { await open(i); await snap(tag + 'shop, a card'); await click('[data-a=buy]'); buys++; continue; } }
        // then every card this shop has not shown yet is opened, so its words (and why it can't be bought) are read by the snap at the top of the next pass
        { const i = (await tiles(':not(.sold)')).find((x) => !tried.has(x)); if (i != null) { await open(i); continue; } } // (New offers empties the list, so the new tiles are read too)
        if (!bought && (await page.locator('.tile.sold').count())) { bought = true; await click('.tile.sold'); await snap(tag + 'shop, a bought card'); await click('[data-a=cardx]'); continue; } // once a run: a bought tile still opens, and the close control puts it away
        if (buys < 6 && (await click('[data-a=reroll]'))) { buys = 6; tried = new Set(); continue; }
        if (await has('[data-a=shopback]') && !(await has('[data-a=pos]'))) { await click('[data-a=shopback]'); continue; } // something of yours is still open: back to the shelves
        if (!sold) { sold = true; if (await click('[data-a=own][data-v=wheel]')) { await snap(tag + 'shop, your wheel'); await click('[data-a=shopback]'); } if (await click('[data-a=own][data-v=pouch]')) { await snap(tag + 'shop, your pouch'); if (await click('[data-a=cut]')) { await snap(tag + 'removing a chip'); await click('[data-a=cut].on'); } continue; } }
        if (!card && (await has('[data-a=pos]'))) { card = true; await click('[data-a=pos]'); await snap(tag + 'shop, Posseman card'); if (!fired && (await page.locator('[data-a=pos]').count()) >= 3 && (await click('[data-a=possell]'))) { fired = true; await snap(tag + 'selling a Posseman'); await click('[data-a=possell].on'); } else await click('.pm.sel'); continue; }
        if (!moved) { moved = true; if (await click('[data-a=own][data-v=chamber]')) { await snap(tag + 'shop, your chamber'); await click('[data-a=move]'); continue; } }
        await click('[data-a=round]'); continue;
      }
    }
    errors.push(tag + 'run did not finish in ' + STEPS + ' steps');
  };
  // a new save is offered the walkthrough. Play all of it by tapping what each step lights up; nothing else on the screen may take a tap
  const logged = () => page.evaluate(() => ({ db: window.__db.length, run: localStorage.getItem('rb-run'), profile: JSON.parse(localStorage.getItem('rb-profile') || 'null') }));
  const walkthrough = async (tag) => {
    for (let k = 0; k < 80 && (await page.locator('.sil [data-a=tutskip]').count()); k++) {
      await snap(tag + 'walkthrough');
      const dead = page.locator('#app [data-a]:not(.tgo):not([disabled]):not([data-a=tutskip])');
      if (k % 3 === 0 && (await dead.count())) { const was = await page.evaluate(() => JSON.stringify(tut)); await dead.first().click({ force: true }); if (was !== (await page.evaluate(() => JSON.stringify(tut)))) errors.push(tag + 'walkthrough: a tap off the target did something'); }
      if (!(await click('.tgo'))) { errors.push(tag + 'walkthrough: nothing to tap'); return; }
    }
    if (!(await has('[data-a=new]'))) errors.push(tag + 'walkthrough did not end at the start screen');
  };
  await snap('offer'); await click('[data-a=learn]'); await walkthrough('');
  { const l = await logged(); if (l.db || l.run || !l.profile || !l.profile.tut.offered || Object.keys(l.profile.sum).length || l.profile.unlocked.length || l.profile.banked) errors.push('the walkthrough was logged, saved as a run or banked: ' + JSON.stringify(l)); }
  await snap('start'); await click('[data-a=char][data-v=desperado]'); await snap('start, Desperado picked'); await click('[data-a=new]');
  await play('');
  // a run on easy targets with spare cash, so every shop flow, all three floors and the win screen show up
  await page.evaluate(() => { RB.CFG.targets = RB.CFG.targets.map((f) => f.map(() => 1)); RB.CFG.cash.start = 25; });
  await click('[data-a=again]'); await snap('long start');
  // How to play starts the walkthrough again and every hint with it; Skip the rest leaves it
  { const before = await logged(); await click('[data-a=how]'); await snap('how to play'); await click('.tgo'); await snap('how to play, step 2'); await click('[data-a=tutskip]');
    const l = await logged(); if (l.db !== before.db || l.run || l.profile.tut.seen.some((id) => !/^w\d$/.test(id))) errors.push('How to play: logged something or kept old hints: ' + JSON.stringify(l)); }
  await click('[data-a=char][data-v=sheriff]'); await click('[data-a=new]');
  await play('long ');
  // the same with everything unlocked, as the Sharpshooter on a harder challenge
  await page.evaluate(() => { P = RB.fullProfile(); RB.CFG.offers.bundle.rareChance = 0.6; }); // more rare bundles, so pick 2 of 5 shows up
  await click('[data-a=again]'); await snap('offer, a profile that was never asked'); await click('[data-a=tutskip]'); // Skip goes straight to the start screen
  await snap('full start'); await click('[data-a=char][data-v=sharpshooter]'); await click('[data-a=chal][data-v="1"]'); await snap('full start, picked'); await click('[data-a=new]');
  await play('full ');
  // and the Quick Hand, left sitting at the table for the reload below
  await click('[data-a=again]'); await click('[data-a=char][data-v=quickhand]'); await click('[data-a=new]'); await click('[data-a=enter]'); await snap('quick hand place');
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
  // a saved run waits on the start screen: New run asks before it drops the run, Resume picks it up where it was
  if (!(await page.$('[data-a=resume]'))) errors.push('reload: the start screen does not offer the saved run');
  await snap('reloaded menu'); await click('[data-a=new]'); await snap('reloaded menu, new run asked'); await click('[data-a=char][data-v=quickhand]');
  if ((await page.evaluate(() => localStorage.getItem('rb-run'))) !== saved) errors.push('reload: the saved run was lost on the start screen');
  await click('[data-a=resume]');
  if (!(await page.evaluate(() => /Round \d+ of/.test(document.getElementById('app').innerText)))) errors.push('reload: the saved run did not come back');
  await snap('reloaded');
  { const l = await logged(); if (!l.db) errors.push('the stand-in database saw no run: real runs should be logged'); }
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
