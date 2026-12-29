// Plays the built page (../index.html) in a phone-sized browser held sideways (the game is landscape only) on a fixed seed and records the text of every screen:
// the tutorial run a new save is offered (its guided first floor, then the rest of that run), then normal runs, which show no hint, How to play, and Skip.
// What it needs from inside the page (the run, the rules, a profile with everything unlocked) goes through window.wheelTools, which page.js sets up near its top.
// Needs Playwright (preinstalled in Claude Code cloud sessions). Run: node pagecheck.js   save a new reference: node pagecheck.js --save
// Fails on any page error, on a screen whose columns are wider than the phone's (sideways scrolling), or (without --save) on any text that differs from page_ref.txt.
// A change meant to change words or screens: run with --save, read the diff, and say why in the commit.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
// Playwright is not one of this package's dependencies. It is loaded the way plain node finds it on this machine (a global install on NODE_PATH), and `import` does not look there.
const { chromium } = createRequire(import.meta.url)('playwright');
const REF = path.join(import.meta.dirname, 'page_ref.txt'),
  PAGE = 'file://' + path.resolve(import.meta.dirname, '../index.html');
const WIDTH = 844,
  HEIGHT = 390,
  STEPS = 1500;
(async () => {
  const browser = await chromium.launch(),
    page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    let seed = 12345;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
      return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
    const realTimeout = window.setTimeout;
    window.setTimeout = (fn) => realTimeout(fn, 0); // the ball animation runs instantly
    // a stand-in for the artifact's database that only records what is written, so the check can tell which runs were logged, and as what
    window.__db = [];
    window.__rows = {};
    window.claude = {
      use: () =>
        Promise.resolve({
          doc: (path) => ({
            set: (row) => {
              window.__db.push(path);
              window.__rows[path] = row;
              return Promise.resolve();
            },
          }),
        }),
    };
  });
  await page.goto(PAGE);
  const shots = [],
    wide = [];
  const snap = async (label) => {
    const text = (
      await page.evaluate(() =>
        document.getElementById('app').innerText.replace(/\s+\n/g, '\n').trim(),
      )
    ).replace(/Build [0-9a-f]{7}/, 'Build (stamp)');
    const scrollWidth = await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll('.scr')].map(
          (scroller) => scroller.scrollWidth - scroller.clientWidth,
        ),
      ),
    );
    if (scrollWidth > 1) wide.push(label + ' scrolls sideways by ' + scrollWidth + 'px');
    if (shots[shots.length - 1] !== text) shots.push('### ' + label + '\n' + text);
  };
  const click = async (selector) => {
    const button = page.locator(selector + ':not([disabled])').first();
    if (!(await button.count())) return false;
    await button.click();
    await page.waitForFunction(
      () =>
        (!document.querySelector('.wheel') ||
          !/The ball is rolling/.test(document.body.innerText)) &&
        !document.querySelector('#app[data-playing]'),
    );
    return true;
  }; // the roll has ended and the tally has finished playing
  // one run, tapping through every screen. In the shop it opens every tile's card and buys what it can with the card's button (every pick flow), opens a bought tile's card once a run, asks for new offers once, opens your wheel, opens your pouch and removes a chip, and opens your chamber and moves a modifier.
  // Once a run it opens a Posseman's card at the table and moves him, and opens the chamber there; in each shop it opens a card, and once a run it sells one
  const has = async (selector) => (await page.locator(selector + ':not([disabled])').count()) > 0;
  const play = async (tag) => {
    let buys = 0,
      stuck = false,
      sold = false,
      moved = false,
      card = false,
      tableCard = false,
      tableCham = false,
      fired = false,
      bought = false,
      tried = new Set();
    // tiles by their place in the offers: the first that can be bought (a bundle, when asked), and the first whose card this shop has not shown yet
    const tiles = (selector) =>
      page.$$eval('[data-a=offer]' + selector, (elements) =>
        elements.map((element) => element.dataset.i),
      );
    const open = async (index) => {
      tried.add(index);
      if (!(await page.locator('.tile.sel[data-i="' + index + '"]').count()))
        await click('[data-a=offer][data-i="' + index + '"]');
    }; // (a second tap on a tile whose card is up would put the card away)
    for (let step = 0; step < STEPS; step++) {
      if (await page.locator('.sil').count()) {
        errors.push(tag + "Silas's panel showed in a run that is not being guided");
        return;
      } // after the guided floor, no hint ever shows
      if (await has('[data-a=again]')) {
        await snap(tag + 'over');
        return;
      }
      if (await has('[data-a=enter]')) {
        await snap(tag + 'floor');
        await click('[data-a=enter]');
        continue;
      }
      if (await has('[data-a=next]')) {
        await snap(tag + 'result');
        await click('[data-a=next]');
        buys = 0;
        sold = moved = card = false;
        tried = new Set();
        continue;
      }
      if (await page.locator('[data-a=spin]').count()) {
        await snap(tag + 'place');
        if (await has('.cham.act')) {
          await click('[data-a=cham]');
          await snap(tag + 'place, chamber for the action');
          await click('[data-a=act]');
          await snap(tag + 'acted');
          await click('[data-a=cham]');
          continue;
        } // the character's once-a-round action: the chamber strip is rimmed, a tap shows the chamber over the wheel, and a slot there is tapped
        if (!tableCham) {
          tableCham = true;
          await click('[data-a=cham]');
          await snap(tag + 'place, chamber');
          await click('[data-a=cham]');
          continue;
        } // once a run: the whole chamber over the wheel, and away again
        if (!tableCard && (await has('[data-a=pos]'))) {
          tableCard = true;
          await click('[data-a=pos]');
          await snap(tag + 'place, Posseman card');
          if (await click('[data-a=posr]')) await snap(tag + 'place, Posseman moved');
          await click('.pm.sel');
          continue;
        }
        // place up to 3 chips on the first spot each offers, then spin
        if (
          !stuck &&
          (await page.locator('.chipc.on').count()) < 3 &&
          (await page.locator('.chipc:not(.on):not(.dim)').count())
        ) {
          await click('.chipc:not(.on):not(.dim)');
          await snap(tag + 'picker');
          if (!(await click('[data-a=spot]:not(.dead)'))) {
            await click('.chipc.sel');
            stuck = true;
          }
          continue;
        }
        stuck = false;
        await click('[data-a=spin]');
        continue;
      }
      if (await page.locator('.view.shp').count()) {
        // the shop. Your pouch, your wheel and your chamber open over the shelves from their own buttons, each with a Back button
        await snap(tag + 'shop');
        if (await page.locator('[data-a=cancel], [data-a=pick], [data-a=back]').count()) {
          if (!(await click('[data-a=pick]')))
            if (!(await click('[data-a=cancel]'))) await click('[data-a=back]');
          continue;
        } // a picking step (an opened bundle has no Cancel)
        if (await page.locator('[data-a=movecancel]').count()) {
          if (!(await click('[data-a=movefrom]')))
            if (!(await click('[data-a=moveto]'))) await click('[data-a=movecancel]');
          continue;
        } // moving a modifier: which one, then where
        // buying is two taps: a tile lays its card on the counter, then the card's button takes it. It buys what the old one-tap shop bought, in the same order: a bundle first while there is cash for it, then the first tile that can be bought, up to 5
        if (buys < 5) {
          const can = ':not(.sold):not(.cant)',
            i = (buys === 0 && (await tiles('.bun' + can))[0]) || (await tiles(can))[0];
          if (i != null) {
            await open(i);
            await snap(tag + 'shop, a card');
            await click('[data-a=buy]');
            buys++;
            continue;
          }
        }
        // then every card this shop has not shown yet is opened, so its words (and why it can't be bought) are read by the snap at the top of the next pass
        {
          const i = (await tiles(':not(.sold)')).find((index) => !tried.has(index));
          if (i != null) {
            await open(i);
            continue;
          }
        } // (New offers empties the list, so the new tiles are read too)
        if (!bought && (await page.locator('.tile.sold').count())) {
          bought = true;
          await click('.tile.sold');
          await snap(tag + 'shop, a bought card');
          await click('[data-a=cardx]');
          continue;
        } // once a run: a bought tile still opens, and the close control puts it away
        if (buys < 6 && (await click('[data-a=reroll]'))) {
          buys = 6;
          tried = new Set();
          continue;
        }
        if ((await has('[data-a=shopback]')) && !(await has('[data-a=pos]'))) {
          await click('[data-a=shopback]');
          continue;
        } // something of yours is still open: back to the shelves
        if (!sold) {
          sold = true;
          if (await click('[data-a=own][data-v=wheel]')) {
            await snap(tag + 'shop, your wheel');
            await click('[data-a=shopback]');
          }
          if (await click('[data-a=own][data-v=pouch]')) {
            await snap(tag + 'shop, your pouch');
            if (await click('[data-a=cut]')) {
              await snap(tag + 'removing a chip');
              await click('[data-a=cut].on');
            }
            continue;
          }
        }
        if (!card && (await has('[data-a=pos]'))) {
          card = true;
          await click('[data-a=pos]');
          await snap(tag + 'shop, Posseman card');
          if (
            !fired &&
            (await page.locator('[data-a=pos]').count()) >= 3 &&
            (await click('[data-a=possell]'))
          ) {
            fired = true;
            await snap(tag + 'selling a Posseman');
            await click('[data-a=possell].on');
          } else await click('.pm.sel');
          continue;
        }
        if (!moved) {
          moved = true;
          if (await click('[data-a=own][data-v=chamber]')) {
            await snap(tag + 'shop, your chamber');
            await click('[data-a=move]');
            continue;
          }
        }
        await click('[data-a=round]');
        continue;
      }
    }
    errors.push(tag + 'run did not finish in ' + STEPS + ' steps');
  };
  // a new save is offered the tutorial: a real run whose first floor is guided. Play the guided floor by tapping what each beat lights up; nothing else on the screen may take a tap
  const logged = () =>
    page.evaluate(() => ({
      db: window.__db.length,
      rows: Object.values(window.__rows).map((row) => ({ tutorial: row.tutorial, char: row.char })),
      run: JSON.parse(localStorage.getItem('rb-run') || 'null'),
      profile: JSON.parse(localStorage.getItem('rb-profile') || 'null'),
    }));
  const state = () =>
    page.evaluate(() => JSON.stringify(wheelTools.run) + document.getElementById('app').innerText);
  // The test browser writes storage to disk in batches, so a reload can come back before the save landed.
  // Retry only while storage is really empty after the reload; a save that is in storage but not loaded is a real failure.
  const reload = async (what) => {
    const saved = await page.evaluate(() => localStorage.getItem('rb-run'));
    for (let tries = 0; tries < 5; tries++) {
      await page.waitForTimeout(800);
      await page.reload();
      const back = await page.evaluate(() => localStorage.getItem('rb-run'));
      if (back === saved) break;
      if (back) {
        errors.push(what + ': storage holds a different run than was saved');
        break;
      }
    }
    return saved;
  };
  // the panel's own button (Next, Got it) is drawn not ready for a moment after its panel appears, then live
  const OWN = '.sil [data-a=ok],.sil [data-a=real]',
    LIVE = '.sil button.tgo:not([disabled])',
    at = () => page.evaluate(() => wheelTools.run.tutorial.at);
  const guided = async (tag, beats = 200) => {
    for (
      let step = 0;
      step < beats && (await page.locator('.sil [data-a=tutskip]').count());
      step++
    ) {
      await snap(tag + 'tutorial');
      const dead = page.locator(
        '#app [data-a]:not(.tgo):not([disabled]):not([data-a=tutskip]):not([data-a=copy]):not([data-a=debug])',
      );
      if (step % 3 === 0 && (await dead.count())) {
        const was = await state();
        await dead.first().click({ force: true });
        if (was !== (await state()))
          errors.push(tag + 'tutorial: a tap off the target did something at screen ' + step);
      }
      if (await page.locator(OWN).count()) {
        await page.waitForSelector(LIVE);
        // tapped the moment it is live: when the next beat has a panel button too, that one is not ready yet (seen in the same breath as the tap, so no clock is raced)
        const early = await page.evaluate(
          ([own, live]) => {
            document.querySelector(live).click();
            const button = document.querySelector(own);
            return !!button && (!button.disabled || button.classList.contains('tgo'));
          },
          [OWN, LIVE],
        );
        if (early)
          errors.push(
            tag +
              "tutorial: the next panel's button was live the moment it appeared, after screen " +
              step,
          );
      } else if (!(await click('.tgo'))) {
        errors.push(tag + 'tutorial: nothing to tap at screen ' + step);
        return;
      }
    }
  };
  await snap('offer');
  await click('[data-a=learn]');
  await guided('');
  // the guiding ended in the boss round of the same run, which is saved and logged like any run and marked as a tutorial run
  {
    const stored = await logged(),
      savedRun = stored.run && stored.run.R;
    if (
      !savedRun ||
      !savedRun.tutorial ||
      !savedRun.tutorial.done ||
      savedRun.over ||
      savedRun.round !== 3 ||
      savedRun.phase !== 'place' ||
      !savedRun.posse.length
    )
      errors.push(
        'the tutorial did not hand over its run in the boss round: ' +
          JSON.stringify(
            savedRun && [savedRun.tutorial, savedRun.round, savedRun.phase, savedRun.over],
          ),
      );
    if (!stored.db || stored.rows.length !== 1 || stored.rows[0].tutorial !== true)
      errors.push(
        'the tutorial run was not logged as a tutorial run: ' + JSON.stringify(stored.rows),
      );
    if (!stored.profile || !stored.profile.tut.offered)
      errors.push('the profile does not know the tutorial was offered');
  }
  await snap('tutorial run, guiding over');
  await play('tutorial run ');
  {
    const stored = await logged();
    if (
      !stored.profile.banked ||
      stored.profile.sum.runs !== 1 ||
      !(stored.profile.sum.roundsCleared >= 2)
    )
      errors.push(
        'the tutorial run was not banked like any run: ' + JSON.stringify(stored.profile),
      );
  }
  await click('[data-a=again]');
  await snap('start');
  await click('[data-a=char][data-v=desperado]');
  await snap('start, Desperado picked');
  await click('[data-a=new]');
  await play('');
  {
    const stored = await logged();
    if (stored.rows.length !== 2 || stored.rows.filter((row) => row.tutorial).length !== 1)
      errors.push(
        'a normal run was logged as a tutorial run, or not at all: ' + JSON.stringify(stored.rows),
      );
  }
  // How to play starts a tutorial run. Closed and opened again part way through, it waits on the start screen and resumes at the same beat; Skip the rest ends the guiding and the run goes on
  await click('[data-a=again]');
  await click('[data-a=how]');
  // a double tap on the panel's button moves one beat only: the second tap lands before the next panel's button is live
  {
    await page.waitForSelector(LIVE);
    const was = await at();
    await page.locator(LIVE).dblclick();
    const now = await at();
    if (now !== was + 1)
      errors.push('a double tap on Next moved the tutorial from beat ' + was + ' to beat ' + now);
  }
  await guided('how to play, ', 9);
  {
    const was = await page.evaluate(() => [
      wheelTools.run.tutorial.at,
      document.querySelector('.sil .st0 span').innerText,
    ]);
    await reload('tutorial reload');
    if (!(await page.$('[data-a=resume]')))
      errors.push('tutorial reload: the start screen does not offer the tutorial run');
    await snap('tutorial run waiting');
    await click('[data-a=resume]');
    await snap('tutorial run resumed');
    const now = await page.evaluate(() => [
      wheelTools.run.tutorial.at,
      (document.querySelector('.sil .st0 span') || {}).innerText,
    ]);
    if (JSON.stringify(was) !== JSON.stringify(now))
      errors.push(
        'tutorial reload: the guiding did not resume where it was: ' + JSON.stringify([was, now]),
      );
    await guided('resumed, ', 4);
    // Skip the rest asks first: a tap anywhere else puts it back, a second tap on it ends the guiding. Its tap target is a full 40 stage pixels tall
    {
      const box = await page.evaluate(() => {
        const rect = document.querySelector('.sil .lk').getBoundingClientRect(),
          scale = +document.getElementById('app').style.getPropertyValue('--k') || 1;
        return [rect.width / scale, rect.height / scale];
      });
      if (Math.min(...box) < 39.5)
        errors.push('Skip the rest is a small tap target: ' + box.map(Math.round).join('x'));
    }
    await click('[data-a=tutskip]');
    await snap('skip the rest, asked');
    if (!(await page.evaluate(() => wheelTools.rules.walk.on(wheelTools.run))))
      errors.push('Skip the rest ended the guiding on the first tap');
    await page.mouse.click(WIDTH / 2, 4);
    await snap('skip the rest, put back');
    if (
      (await page.locator('.sil .lk.on').count()) ||
      !(await page.evaluate(() => wheelTools.rules.walk.on(wheelTools.run)))
    )
      errors.push('a tap elsewhere did not put Skip the rest back');
    await click('[data-a=tutskip]');
    await click('[data-a=tutskip]');
    await snap('skipped the rest');
    const stored = await logged(),
      savedRun = stored.run && stored.run.R;
    if (
      (await page.locator('.sil').count()) ||
      !savedRun ||
      !savedRun.tutorial ||
      !savedRun.tutorial.done ||
      savedRun.over
    )
      errors.push(
        'Skip the rest did not leave the run going with no panel: ' +
          JSON.stringify(savedRun && savedRun.tutorial),
      );
    if (
      savedRun &&
      savedRun.pouch.length !== (await page.evaluate(() => wheelTools.rules.CFG.pouch.length))
    )
      errors.push(
        'a skipped tutorial run kept its extra chip: ' + savedRun.pouch.length + ' chips',
      );
  }
  // a run on easy targets with spare cash, so every shop flow, all three floors and the win screen show up. The skipped tutorial run waits on the start screen: New run asks before it drops it
  await reload('skipped reload');
  await page.evaluate(() => {
    const CFG = wheelTools.rules.CFG;
    CFG.targets = CFG.targets.map((floorTargets) => floorTargets.map(() => 1));
    CFG.cash.start = 25;
  });
  await snap('long start');
  await click('[data-a=char][data-v=sheriff]');
  await click('[data-a=new]');
  await click('[data-a=new]');
  await play('long ');
  // the same with everything unlocked, as the Sharpshooter on a harder challenge
  await page.evaluate(() => {
    wheelTools.useProfile(wheelTools.rules.fullProfile());
    wheelTools.rules.CFG.offers.bundle.rareChance = 0.6;
  }); // more rare bundles, so pick 2 of 5 shows up
  await click('[data-a=again]');
  await snap('offer, a profile that was never asked');
  await click('[data-a=tutskip]'); // Skip goes straight to the start screen
  await snap('full start');
  await click('[data-a=char][data-v=sharpshooter]');
  await click('[data-a=chal][data-v="1"]');
  await snap('full start, picked');
  await click('[data-a=new]');
  await play('full ');
  // and the Quick Hand, left sitting at the table for the reload below
  await click('[data-a=again]');
  await click('[data-a=char][data-v=quickhand]');
  await click('[data-a=new]');
  await click('[data-a=enter]');
  await snap('quick hand place');
  // reload mid-run: the saved run comes back
  const saved = await reload('reload');
  // a saved run waits on the start screen: New run and How to play ask before they drop the run, Resume picks it up where it was
  if (!(await page.$('[data-a=resume]')))
    errors.push('reload: the start screen does not offer the saved run');
  await snap('reloaded menu');
  await click('[data-a=new]');
  await snap('reloaded menu, new run asked');
  await click('[data-a=char][data-v=quickhand]');
  await click('[data-a=how]');
  await snap('reloaded menu, how to play asked');
  await click('[data-a=char][data-v=quickhand]');
  if ((await page.evaluate(() => localStorage.getItem('rb-run'))) !== saved)
    errors.push('reload: the saved run was lost on the start screen');
  await click('[data-a=resume]');
  if (!(await page.evaluate(() => /Round \d+ of/.test(document.getElementById('app').innerText))))
    errors.push('reload: the saved run did not come back');
  await snap('reloaded');
  {
    const stored = await logged();
    if (!stored.db) errors.push('the stand-in database saw no run: real runs should be logged');
  }
  // a saved run from an older version of the game cannot be continued: the start screen says so on a paper note, unless that run had already ended
  // (the start screen clears the saved run it could not load, so each case is written fresh; one plain reload, since a write that did not land shows up as a failure below)
  const last = await page.evaluate(() => localStorage.getItem('rb-run'));
  for (const over of [false, true]) {
    await page.evaluate(
      ([last, over]) => {
        const kept = JSON.parse(last);
        kept.R.v = 1;
        if (over) {
          kept.R.over = 'lost';
          kept.R.phase = 'over';
        }
        localStorage.setItem('rb-run', JSON.stringify(kept));
      },
      [last, over],
    );
    await page.waitForTimeout(800);
    await page.reload();
    await snap(
      over ? 'start, an old run that had ended' : 'start, an old run that cannot be continued',
    );
    if ((await page.locator('.paper.oldrun').count()) > 0 === over)
      errors.push(
        'the old-run notice ' + (over ? 'shows for a run that had already ended' : 'does not show'),
      );
  }
  await browser.close();
  const out = shots.join('\n\n') + '\n';
  if (errors.length) {
    console.error('PAGE ERRORS:\n' + errors.join('\n'));
    process.exit(1);
  }
  if (wide.length) {
    console.error('WIDER THAN A PHONE:\n' + wide.join('\n'));
    process.exit(1);
  }
  if (process.argv.includes('--save') || !fs.existsSync(REF)) {
    fs.writeFileSync(REF, out);
    console.log('page_ref.txt saved: ' + shots.length + ' screens');
    return;
  }
  const ref = fs.readFileSync(REF, 'utf8');
  if (ref === out) {
    console.log('page check passed: ' + shots.length + ' screens identical');
    return;
  }
  const refLines = ref.split('\n'),
    outLines = out.split('\n'),
    i = outLines.findIndex((line, index) => line !== refLines[index]);
  console.error(
    'page text changed at line ' + (i + 1) + '\n  was: ' + refLines[i] + '\n  now: ' + outLines[i],
  );
  process.exit(1);
})();
