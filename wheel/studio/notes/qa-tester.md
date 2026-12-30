# QA tester's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### Who plays this and how

- Triston plays on an iPhone held sideways, in Chrome and as a Home Screen app, mostly on the GitHub copy. His friends play on the GitHub link.
- His friends' first reaction: fun, but confusing. They thought cash was what they were betting with and did not know what the score was. Anything that could confuse a newcomer is worth reporting.

### What the automatic checks already cover

- `node test.js`: the rules, 114 checks on 2026-12-30 (build e055a95), and the golden run (seeded bots, every spin and shop). It does NOT catch a name a screen file uses without importing it: I took `copyRun` out of the import line of `screen/taps.js` and the build, the 114 checks and (since the page check never taps Copy) the whole gate still pass, while the page throws on that tap. My `free.js` (see the log of 2026-12-30, step 4c) catches it in a second.
- `node pagecheck.js`: plays the built page on a fixed seed and compares the text of every screen with a saved copy (3,249 screens, close to six minutes, so run it in the background). Since 2026-12-29 it also plays a whole tutorial run, reloads in the middle of it, checks a double tap on Next, the "Sure?" on Skip the rest, the pouch size after a skip and the old-run notice, and fails if Silas's panel shows in a run that is not guided. It catches changed words and page errors. It does not look at the screen.
- `tools/fit/matrix.js`: the betting screen only, every state at seven sizes. It writes `<tag>.json` beside itself, so run it from a copy of the tools in the scratch folder (`git archive HEAD wheel | tar -x -C scratch`) to leave the tree clean; the page it measures is the path you give it.

So the gaps are mine: how a screen looks, screens other than the betting screen, saving and reloading, a new profile against a full one, and anything that takes more than one step to reach.

### Getting around the page

- Open `wheel/index.html` as a `file://` page with Playwright.
- A new save is offered the tutorial: `[data-a=learn]` starts a tutorial run, `[data-a=tutskip]` skips to the start screen. There `[data-a=new]` starts a run and `[data-a=enter]` enters the floor; `[data-a=how]` starts a tutorial run (it asks first when a saved run waits: tap it twice).
- The tutorial (since 2026-12-29) is a real run whose first floor is guided. `R.tutorial` is `{ at, done, extra }` (`extra`: the bet types of the tutorial's extra chips not removed yet); `null` in any other run. Silas's panel is `.sil`. The one thing a beat lets you tap carries the class `.tgo`, so "tap the first `.tgo` until `.sil` is gone" plays it: 19 steps, 60 taps, ending at the round 3 table with $6, 14 chips, Red Bandana and a Cash modifier on slot 5. The same every time, whatever the seed. The panel's own button (Next, Got it) is drawn dimmed and `disabled`, without `.tgo`, for 400ms after its panel appears or a tally ends, and `Date.now` is not sped up by instant timers: before each tap wait for an enabled `.tgo` (`waitForFunction`), or the loop finds nothing to tap and stalls at step 1. A layout check that runs sooner than 400ms after a tap will say "nothing tappable" on those beats; that is the wait, not a defect. `.sil [data-a=tutskip]` is Skip the rest: it reads "Sure?" after one tap and skips on the second. Tap 54 is "Tap Your pouch", 55 and 56 the Remove and its "Sure?". There are no hints any more: `.sil` in a run that is not guided is a defect.
- To test "only that can be tapped": on every screen call `.click()` on every `[data-a]` that is not `.tgo` (with `disabled` lifted) and compare `JSON.stringify(R)` and the screen's text before and after.
- Buttons carry a `data-a` name. Use those, not positions.
- Make the page repeatable by replacing `Math.random` with a seeded one in an init script. The engine takes `Math.random` when the page loads, so replacing it later does nothing: to make a spin land where you want in a live page, call `wheelTools.rules.setRandom(() => (i + 0.5) / run.wheel.length)` with `i` the pocket's place on the wheel (`RB.setRandom` until build bafa629). `tools/fit/lab.js` shows how, and can force the betting screen into a given state.
- The start screen has playtest buttons: Copy last run, and Reset unlocks (which asks first).
- Progress between runs is a profile kept in the browser's storage. A fresh browser context is a new profile.
- Inside `page.evaluate`, since build e055a95 (2026-12-30, the screen code as modules): NO name of the page is a global. `RB`, `state`, `run`, `profile`, `render` are all `undefined` by name and `window.RB` is gone. The only way in is `window.wheelTools`: `wheelTools.run` and `wheelTools.profile` (copies made when asked for; `run` is `null` on the start screen), `wheelTools.stageWidth` and `wheelTools.stageHeight`, `wheelTools.rules` (the rules object, what older notes call `RB`: `wheelTools.rules.CFG`, `.POSSE`, `.setRandom`, `.bossNow`, `.fullProfile()`), and `wheelTools.useProfile(profile)`. Wherever a line of this notebook says `RB.x`, read `wheelTools.rules.x`. "Is the ball rolling" and "is the tally playing" can no longer be read from `state`; read them from the page: the ball rolls while `#app .wheel.spin` exists, the tally plays while `#app` has `data-playing` (`document.getElementById('app').dataset.playing != null`). Checked against `state.roll` and `state.playing` on build bafa629: 0 disagreements in 1,706 reads. To read any other field of `state` (the "Sure?" flags, `turned`, `DEBUG`), make a copy of the built page with `window.__state = state; ` put in front of `window.wheelTools = Object.freeze(` and say in the report that the copy was used. Older builds: bafa629 had `state` and `RB` by name next to `wheelTools`; c2a4e63 to b35d844 read `run`, `profile`, `roll`, `playing`, `stageWidth`, `stageHeight` by name; until c2a4e63 (2026-12-29) they were `R` and `P`, `SW` and `SH`. `wheelTools` exists from bafa629 on, so one script drives bafa629 and anything later with the same lines. Fields inside the run and the profile kept their names, and the saved run's wrapper still has the key `R`. Storage keys: `rb-profile`, `rb-run` (the saved run, with `runId` and `fresh`), `rb-last`.
- The goal list is the last `.seat` in the start screen's right column (`.scr`). It starts about 700 to 800px down, under the characters and the rules, so a screenshot of the start screen shows none of it: scroll that seat into view first.
- Fast play: in an init script make `setTimeout` fire at once (pagecheck.js does this). To see many shops, set `wheelTools.rules.CFG.targets` to 1 and raise `wheelTools.rules.CFG.cash.start` on the live page. Both are lost on reload, so set them again after every reload. Say in the report that the knob was used.
- Spin is off until a chip is down. To lose on purpose, raise `wheelTools.rules.CFG.targets` to a huge number and play normally.
- An older build to make an honest old profile or old saved run with: `git show <commit>:wheel/index.html > scratch/old.html`, play it, read its localStorage, and put that into today's page. Check the build stamp on screen first: HEAD moves while you work.
- Putting storage into a page. The sure way (2026-12-30): do it in the init script itself, before the page's script runs (`addInitScript(({ store }) => { localStorage.clear(); for (const k in store) localStorage.setItem(k, store[k]); }, { store })`, then `goto`); it runs again on every reload, so use it for a page that is opened once. The older way: open the page, `localStorage.setItem`, wait about 400ms, reload, then check it took. Two traps cost me an hour on 2026-12-28. Headless Chromium sometimes hands a reloaded `file://` page an empty sessionStorage, so never use a sessionStorage flag to mean "already seeded". And a `setItem` followed at once by reload is sometimes not seen by the reloaded page. Both are the browser here, not the game: the same flow with a pause passes every time.
- A play loop that seems to hang is on a screen it does not know. Wrap it in a timeout that prints the buttons on screen. Two that caught mine: the pouch screen needs `[data-a=shopback]`, and tapping a chip that is already picked up puts it down again.
- Screenshots: wait about 350ms after a tap. With timers made instant, a shot taken at once catches the result screen half drawn (the panel faint, the cylinder showing through it) and looks like a defect that is not there. `page.reload()` runs the init script again, so the seed and any `wheelTools.rules.CFG` knob are reset.
- To look at 60 screenshots, lay six to a sheet: write an HTML file of `<img>` tags beside them, open it as a `file://` page and screenshot the body. (`setContent` cannot load `file://` pictures.)
- A real click on a `disabled` button never reaches the page (no click event), in Chromium and on a phone alike. So "a tap elsewhere cancels" has three cases to try: bare background, another live button, and a greyed button. `el.click()` in the page skips disabled buttons too.
- To see that nothing else moved between two builds, play the same seed and diff the transcripts (`diff` on the text of every screen). Pixels can be compared too, but only this way (worked on 2026-12-29, 1,666 shots with no difference): motion reduced, timers instant, device scale 1, the two pages open side by side in one script and tapped at the same coordinates, and the build stamp made the same in both (copy each page with its stamp replaced by `0000000`; the stamp is in the page once). At 1180x820, and with motion on after a spin, Chromium's own painting differs between two copies of the SAME page (bottle edges in the right-hand strip, the rim of the cylinder; up to 950 pixels, 40 levels). So always run a same-against-same control before calling a pixel difference a defect.
- Since 2026-12-30 (build e055a95) the page's source is `src/page.html` (the shell), `src/page.css`, `src/page.js` (164 lines: only what runs when the page opens) and 15 files in `src/screen/` (the screen code, ES modules), bundled with the rules by `build.js`. All of it is formatted by Prettier, so a check that reads source text must allow for line breaks and spaces.
- Since build b35d844 (2026-12-29) the rules are 19 ES modules in `src/engine/`, with `src/engine.js` the front door, and `build.js` has esbuild join them into the page's rules script. In the built page that script has no comment block at its head, its top-level `const` are `var`, a local that would hide a top-level name is renamed (`chip2`, `pocket2`), and `RB` is a `var`, so `window.RB` exists (builds b35d844 to bafa629 only; from e055a95 there is no `RB` at all). The screen code follows it unchanged. To split a built page of builds b35d844 to bafa629: the one `<script>` holds the rules up to the line `RB = RB.default;` and the screen code after it. From build e055a95 the one `<script>` is one bundle inside one function (rules first, then `screen/state.js` and the other screen files, `page.js` last), there is no such line, and a name two files both use has a number added (`CFG2`). It is a classic script with no `"use strict"` in it, so the page's code is not strict in the browser even though every source file is a module. Every script in the package is an ES module: a scratch script that uses `require` must live outside `wheel/` (the scratch folder is fine) and load the source with `import()`.
- Real timers are slow: the ball rolls 4.7 seconds and the tally can take 5 more. A tutorial run at real speed is over a minute, so anything that needs many of them goes in the background. Silas's panel is not in the page while the ball rolls and is hidden while the tally plays, and a tap then only ends the roll or the tally. A helper that waits for the spin to end (my `settle`) hides all of that: to tap in the middle of a spin, click with the mouse and do not wait. To reach a late beat at real speed, play to it with instant timers in one page, copy `rb-run` and `rb-profile` into a page with real timers, and Resume.
- Check that the page you tested is the page the source builds, before you report: `(await import('./src/build.js')).make().html` against `index.html` (it needs `npm ci` in `wheel/` once; until build c2a4e63 it was `require`). Other roles work in the same folder at the same time.

- The portrait notice (`#rot`) shows only under `(orientation: portrait) and (pointer: coarse)`. Open the context with `hasTouch: true, isMobile: true` to see it; in a plain narrow window it is `display: none` and a "portrait" comparison compares nothing.
- A plain player that puts down three random chips often scores 0 ("Your losses cancel your wins") and loses round 2 even with the targets at 1. To walk a run to the end, set the targets to 0: any spin clears the round. To play a whole boss round, set only that floor's last target huge. `run.bosses` is the order of the boss rules; swapping one to the front in the saved run (`rb-run`, key `R`) and reloading brings that rule to round 3. The final boss puts one of the other rules in force each spin, so `wheelTools.rules.bossNow(run)` never says `final`.
- The challenge buttons (`[data-a=chal][data-v="1"]` Hard, `"2"` Harder) sit far down the start screen's right column: scroll one into view (`scrollIntoView({ block: 'center' })`) before tapping it, or the tap lands on nothing. That is why Hard was missed in three passes.
- The five buttons a plain player never finds (found 2026-12-30). `orow` (an outcome row, on the table once a chip is down) is `display: contents`, so its own box is 0x0: take the box of its first child. `act` (the Sharpshooter's action): choose Sharpshooter on a full profile, at the table tap `cham`, then a slot that is not the one up. `boss` (the boss card) is a button only on the final boss (round 24; targets at 0 walk there in about 230 taps) or where the rule's text is cut off. `back` is "Change pick" in an opened bundle after the first pick, when a second pick is still asked. `movecancel`: in the shop `own` (chamber), `movefrom`, then Cancel.
- A chip on the table is still a `[data-a=chip]` in the hand, and a tap on it takes it back. To place several, tap the chips whose `data-id` is not in `run.placed`; "the first chip" twice places one and removes it.
- The chamber's turn after a result (`state.turned`) is only drawn where the cylinder is at the table: a large stage (1180x820), as the animation `cturn` on `svg.mcyl.turn`, 450ms, once. At phone sizes nothing shows it.
- A reload while the ball rolls or the tally plays comes back, after Resume, on the finished result: the spin is saved at the tap on Spin.
- Do not use the targets knob in a tutorial run: the round clears early, the beats no longer fit and the panel has nothing to tap.
- To put any Posseman, modifier or ability chip into a run: edit the saved run and reload. A Posseman is `{ id, v: wheelTools.rules.POSSE[id].start ? wheelTools.rules.POSSE[id].start() : 0, cost }`, a modifier is `{ id }` in `chamber[i].mods`, a chip is `{ id, type, ability }` in `pouch`.

### Defects found before, worth trying again on any change near them

- A chip kept on the table showed the wrong win under the same-spot boss.
- Two start-screen goals said the same thing in different words ("Win a run" and "Win a run on Normal").
- A hint's "Got it" button did nothing on his iPhone, and taps froze. The cause was never confirmed. Hints are gone since 2026-12-29, but Silas's panel is the same kind of layer, so still report anything that could block a tap: an invisible layer over a button, a button under another. (For each target, `document.elementFromPoint` at its centre must be the target.)
- Closing and reopening once left the stage drawn too big. Saving on every action and a main menu with Resume came out of that.
- Moving something that was open from the start behind a goal takes it away from every existing profile whose counts do not meet the goal (2026-12-28: Gambler, Horseshoe, Squatter, Wrangler, Doc). Nothing on screen says so. Check an older profile on any change to `CFG.unlocks`.
- A run takes its list of unlocks when it starts. So Reset unlocks does not touch a saved run (Resume still offers everything), and a run saved by an older build keeps its hired Possemen and its shelf but its next shelves follow the new table.

### What I can never check here

A real iPhone. Touch, the Home Screen app, safe areas, and Chrome on iOS. Say so in every report. Nothing since the kind-line colour fix has been seen on a real iPhone.

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up.

### 2026-12-28, the swap of starting uncommons (build d592fa4)

Task: a new profile starts with Drifter, Banker, Moneylender, Scout, Matchmaker, Cartographer, Hoarder; ten other uncommons sit behind goals.

What I tried:

- Engine in Node: the table (40 unlocks, the ten goals, the seven open), 400 seeded bot runs on a new profile with rerolls, each of the ten goals one short and then met through `bank`, a full posse of starting uncommons in the shop, `resetProgress` against `newProfile`.
- The real page, real taps, 734x372, 844x390, 640x360: 14 runs on a new profile on easy targets (about 1,300 shop reads), the start screen's goal list and every button, the end screen's notice, save and reload at the table, in the shop and on the end screen, goals met from one short (Doc, Squatter, Bounty Hunter) and then found on the next run's shelf, the cards of Horseshoe, Doc, Wrangler and Squatter.
- Older profiles: four hand-made ones, and an honest one made by playing the build before the swap (8fb1ff5's page, stamp dc53ee8) with a run saved in its shop holding Gambler, Squatter and Doc and a Wrangler on the shelf.
- Reset unlocks: asks first, a tap elsewhere cancels, the result equals a new profile; also with a saved run waiting.
- `node test.js` (110 passed), `node pagecheck.js` (2,255 screens identical), and the source builds to the page that is checked in.

What I found:

1. An existing profile loses Possemen it could hire the day before: Gambler, Horseshoe, Squatter, Wrangler, and Doc if it has beaten fewer than 2 bosses. They were open from the start, so they were never in its unlocked list and are not kept. No notice.
2. Reset unlocks leaves a saved run alone: Resume run still offers everything. Older than this change.
3. The goal list is two to three screens down the start screen. Older than this change.

Everything else passed. No page errors anywhere.

Not checked: a real iPhone; Hard and Harder on the page; the six highest goals met by real play (engine and old-profile checks only); whether a first run now stalls (the balance designer's call); the fit matrix (the betting screen was not touched).

Tricks: all added under "Getting around the page" above.

### 2026-12-29, the tutorial as the guided first floor of a real run (build 14d8c11, not committed)

Task: the tutorial rebuilt as a real run guided through floor 1, two new cards (chip types, chip abilities), one extra chip to remove, hints taken out of every other run, save version 11.

What I tried:

- The whole tutorial from a new save by real mouse taps at 734x372, 844x390, 640x360, and also 568x320, 1280x720 and 1180x820. A screenshot of every one of the 61 screens: all looked at at 734x372 and 640x360, 36 of them at 844x390, a handful at the other sizes. Measured on every screen: page scroll, panel scroll, panel over the target, target off screen, target under another element.
- On every screen, every button the beat does not allow, at three sizes. Double taps on every target. A turn of the phone to upright and back at nine beats.
- Every line read against what the game did: target, bets, wins, the Sheriff's Mult, the pay ($4 + $1 a spin), prices ($4 hire, $2 modifier, $4 bundles, $1 remove), the slot that fires, Pair, Stack, the zero.
- Reload after each of the 60 taps (card open, slot pick, open bundle, "Sure?", last beat), and at real speed while the ball rolls and while the tally plays on all seven guided spins. Each time played on to the end and compared with a run that never reloaded.
- Skip the rest at 22 beats, then played on; and Skip the rest followed by a reload.
- The run after the guiding: the boss round by a plain player on three seeds, to the end of the run, the log row, the bank, a reload on the end screen, then the next run.
- Skip on a new save: an honest run and a run with targets at 1 and $60 (the knob) through 69 shop screens, 27 bundles and boss rounds, at two sizes.
- How to play with nothing saved, with a tutorial run waiting, with a normal run waiting; a profile with everything unlocked with Quick Hand and Harder picked.
- An honest older profile and a save from the build at f147bb0 (its page says d592fa4, save version 10): in a shop mid-run, on the end screen, with broken text, and with the tutorial never offered.
- The boss beat under all eight boss rules at 640x360 and 734x372.
- `node test.js` (111 passed), `node pagecheck.js` (3,245 screens identical), `fit/matrix.js` (183 states at seven sizes, 0 failures).

What I found (none stops play):

1. The pouch beat opens the pouch for the player. In every shop beat the Your chamber, Your pouch and Your wheel buttons are under Silas's panel, so the tutorial never shows where the pouch is opened.
2. Skip the rest before step 19 leaves the extra Even Money chip in the pouch for the whole run (13 chips, not 12). Nothing says so.
3. The old-run notice is red text straight on the bottle shelf, hard to read. The version bump shows it to everyone with a saved run. It also says "can't be continued" about a run that had ended.
4. Step 13 says "Its card shows how much". The amount is on his tile, and his card cannot be opened during that beat.
5. Skip the rest is an 86x27 link and ends the guiding in one tap with no "Sure?".
6. On result beats with a lesson the panel covers the chamber cylinder and the landed pocket.
7. A double tap on Next jumps over step 9, and over Silas's last line at step 20.
8. "You draw 5 and place up to 3" is never said in the tutorial (the engineer's own list has it). At the table the spare chips only dim.

Older than this change, seen on the way: with seven or more lines the result ledger is left scrolled to its end, so "The ball lands on" is cut under the Posseman tile (step 15, and the same in a run that is not guided). A saved run from an older build is dropped without banking what it had earned.

Everything else passed: no break-out, nothing stuck, every reload resumed at the same beat with nothing paid or banked twice, no page errors anywhere.

Not checked: a real iPhone (touch, Home Screen app, Chrome on iOS, safe areas); the tutorial at real speed beyond the seven spins; Silas's stand-in lines as writing; whether a tutorial run's free progress matters to balance; a guided shelf priced down for low cash (the guided floor always arrives with $11 and $15, so that path cannot be reached by play).

Tricks: all added under "Getting around the page" above.

### 2026-12-29, re-test of the tutorial after the engineer's second pass (build c7355b5, not committed)

Task: the engineer's answer to my eight findings and the wording review. Ten claims to test, plus new ways the fixes could break.

What I tried:

- The whole tutorial from a new save by real taps at 734x372, 640x360 and 844x390. Every screenshot looked at at 734x372 and 640x360 (62 each), 12 of 62 at 844x390. Measured on every screen: the step counter, page scroll, the panel over anything lit, shown or to be tapped, target size, the Skip link's height, every button the beat does not allow.
- Every plain line read again against the screen. The counter runs 1 to 19, none skipped, none out of order.
- Skip the rest (two taps) at each of the 60 taps: pouch, hand, chips on the table, cash, the piles, the save, then a reload and Resume, then played on by a plain player. With real timers: taps while the ball rolls and while the tally plays.
- "Sure?" on Skip the rest: size, a tap on bare background, on the lit chip, on a dimmed spot, a reload with it hanging.
- A double tap on all eight Next and Got it buttons; one tap at 150, 300, 400, 475 and 630ms after the panel appears at real speed; Next at the instant a tally ends by itself.
- The remove beat after each of the 9 pairs of bundle choices on a new profile and on a full one (18 runs, two sizes): the row the cue names, the row that is lit, every dimmed button pressed.
- The old-run notice with a save from the build at f147bb0: mid-run, ended, and with the tutorial never offered, at three sizes.
- How to play with a saved run at three sizes. The offer. The locked heading on both cards.
- A turn of the phone and four other sizes at 12 beats where the panel moves.
- A late normal run (round 14, five Possemen, three modifiers, chips with abilities): the result ledger with 8, 12 and 14 lines at three sizes.
- One play from a new save through the boss round and into floor 2 at 734x372 and 640x360, every screenshot looked at.
- A save as the first-pass build wrote it (version 11, no `extra`).
- `node test.js` (112 passed), `node pagecheck.js` (3,249 screens identical), `fit/matrix.js` (183 states at seven sizes, 0 failures). The built page is what the source builds.

My eight findings: all eight fixed. 1 Your pouch is lit and clear of the panel, and nothing else works until it is tapped. 2 A skip at any beat takes the extra chip back, free, from the draw or discard pile, never the hand or the table; a skipped run has 12 chips. 3 The notice is on paper and is not shown for a run that had ended. 4 The line now says the Posseman lights up and shows how much, which is what the tile does. 5 Skip the rest is 40 to 43px tall and asks "Sure?". 6 The panel sits clear of the cylinder and the landed pocket on every result beat. 7 A double tap moves one beat. 8 Step 6 says "Each spin you draw 5 chips and place up to 3."

What I found, new:

1. A save made by the first-pass build (same version 11, no `extra` in its tutorial state) loads, then breaks at step 18: page errors, nothing to tap, and Skip the rest, Sure? throws too. Only a reload and New run gets out. No shipped build wrote version 11, so this only bites whoever played the first-pass build in the browser they will play this one in.
2. 640x360, step 12 with the chip down: the cylinder kept beside the table squeezes the score box to 200px. Its heading "This spin can score" runs into the "Score" column heading, and half the box is below its edge. The four spots are 40 to 48px wide with their words on four or five lines. Readable, but the tightest screen in the tutorial. `play640/33.png`, `play640/34.png`.
3. How to play with a saved run: "Sure? This starts a new run and erases your saved one" stays up after a tap on bare background. Only a tap on another button puts it back. Remove and Sell have always behaved this way; Skip the rest does not.
4. The panel's button looks live during its 400ms wait. A tap then is dropped with no sign. I could not make that matter in play: nobody reads a panel that fast.

Older than this change, seen on the way: with 8 or more lines the result ledger still scrolls to its end and "The ball lands on" is out of view (it fits 7 now; a late run has 12 to 14). At 640x360 the four-line "Boss beaten" banner covers the price of the first tile on the main shelf.

Not checked: a real iPhone (touch, Home Screen app, Chrome on iOS, safe areas); 844x390 beyond 12 screenshots and the measurements; the whole tutorial at real speed (three spins only); Silas's lines as writing; Hard and Harder.

Tricks: added under "Getting around the page" above (the 460ms wait, the two-tap skip, `RB.setRandom`, tapping in the middle of a spin).

### 2026-12-29, short re-test after the engineer's third pass (build c15d4ab, not committed)

Task: the four new defects from my last report. About 15 minutes.

What I tried:

- The chamber beat and the three screens of the spin after it at 640x360, 734x372 and 844x390: measured (cylinder in view, score box width, words running into each other, spot widths) and looked at.
- 19 damaged tutorial states, each resumed and then both played on and skipped: `extra` missing, a string, junk values, a real type with no such chip, two owed, two types owed; `at` at 999, -3, a string, 2.5, missing; `tutorial` as a list, a string, an empty object; `done` as a string; and four states whose `at` is a real beat that does not fit where the run stands.
- "Sure?" on How to play and on Remove (a normal run's pouch, and the tutorial's remove beat) at three sizes: a tap on bare background at two places, on a greyed button, then two taps to see it still works.
- The panel's Next at real speed at three sizes: how it is drawn at 40, 200, 350, 480 and 700ms, a tap at 200ms and when lit; after a tally that ends by itself and one ended by a tap; the boss beat's Next and Got it under a double tap.
- One play of the whole tutorial at 734x372: all 62 screenshots looked at, the words of every screen the same as the last build's.

What I found:

1. Cylinder: fixed. At 640x360 and 734x372 the spin after the chamber beat has the usual table (spots 78 and 90px, nothing overlapping). At 844x390 the cylinder stays (box 317 screen pixels, spots 71). The chamber beat keeps the cylinder at all three.
2. Damaged states: no page error in any of the 38 runs, and Skip the rest gets out of every one. A missing or junk `extra` plays on to the end. A bad `at` ends the guiding. Five states still leave the panel up with nothing to tap until Skip the rest: `extra: ['straight']` at the remove beat (the cue reads "Tap Remove 1 next to Straight." and no such row exists), and the four where `at` does not fit the run (a shop beat at the table, a table beat in the shop, the remove beat at the table, a card beat at the table). No build writes such a save.
3. "Sure?": fixed for bare background, on How to play and on Remove. Left over: on the start screen a tap on a locked (greyed) character leaves How to play's "Sure?" up, because a disabled button swallows the tap.
4. Next: fixed. Dimmed (opacity 0.4, disabled) for the wait, lit by about 400ms, the same after a tally.

Nothing else moved in the play at 734x372. No page errors.

Not checked: a real iPhone; the whole tutorial at 640x360 and 844x390 on this build (the chamber screens only); `test.js`, `pagecheck.js` and the fit matrix (the producer ran the gate); skip at every beat again.

Tricks: added under "Getting around the page" (wait for an enabled `.tgo`; a real click on a disabled button; diff the transcripts).

### 2026-12-29, the source split into three files and formatted (commits 4740219 and e22cf7d, build 10efd7c)

Task: prove or disprove that the split of `page.html` into shell, CSS and JS, and the Prettier pass over everything, changed nothing for a player. Before: the live page, build c15d4ab. After: `wheel/index.html` in worktree `agent-aef13cfafe39f2f00`.

What I compared, and the result:

- `git show 4740219:wheel/index.html` against the live page: byte-identical.
- The program. Parsed the one script of each built page (engine and screen code) with acorn and compared the syntax trees, ignoring only positions, comments and how a literal is written: 170 top-level statements, the same tree, the one difference being the build stamp string. Every string and template is the same character for character. The same for engine.js, page.js, build.js, pagecheck.js, bots.js, probe.js, saves/make.js and the five tools. `test.js` is not the same tree: two checks that read source text were changed to allow for spaces (`tutorial:\s*!!R\.tutorial`, and the `guiding() ? walkPanel() : ''` check). Fair, but it is a change.
- The styles as Chromium holds them: 707 rules in both, 667 the same text. The other 40 all hold `var()` (which the browser keeps as typed) and differ only by a space after a comma, at a bracket's edge or around `*` in `calc()`, and one `.84em` written `0.84em`.
- The shell outside script and style: now has line breaks between the tags in head and body (white-space text nodes in `body` and `#rot`), `<!doctype html>` in lower case. No effect seen. (Correction, same day: the portrait notice was NOT on screen in that pass. It needs `(pointer: coarse)`, so a plain 372x734 window never shows it. Checked later on an emulated touch phone, c15d4ab against 10efd7c: identical.)
- Side by side, same seed, same taps, after every tap: every element's box and 19 computed style values, every text node's box, the pseudo-elements, the page text, all of storage (`rb-run`, `rb-profile`, `rb-last`, the stand-in database) and the live `R` and `P`, and the pixels. Motion reduced, instant timers: 640x360 683 steps, 844x390 797, 932x430 168, portrait 372x734 18: 1,666 steps, all identical, pixels included. The tutorial (60 taps, with the "Sure?" on Skip the rest), a new profile and a full one, runs with the targets-at-1 knob (shops) and without (lost runs), the start screen scrolled in four places. 1180x820: 450 steps, boxes, text and storage identical; 13 shots differed by up to 958 pixels of at most 11 levels on bottle edges in the right-hand 160px, and after-against-after and before-against-before did the same, so it is Chromium's painting.
- Saves swapped between the two pages and reloaded, both ways at once: 26 swaps, 2 of them with the real build stamps. Both pages resume the other's save and stay identical afterwards.
- Motion not reduced: 139 steps that count (640x360 51, the tutorial at 844x390 66, and 22 at 844x390 with real timers; 234 earlier steps were spoiled by my own sampling, see Tricks), each animation brought to a fixed moment before looking (finite ones finished, endless ones at their first frame). Boxes, styles, the list of running animations with their timings, text and storage identical. Pixels differ in a few shots after a spin along the cylinder's rim; the same-page control does the same.
- A deliberate mutant (the cash coin 1px wider) was caught at once: 57 differences in 70 steps.
- `node test.js` 113 passed. `node pagecheck.js` 3,249 screens identical. Fit matrix on the after page: 183 states at seven sizes, 0 failures, and its 1,281 measurements are the same as the before page's, size by size.
- Page errors: none in either page in any run.

Found: no difference a player could see or feel. Nothing to report as a defect.

Not checked: a real iPhone, and no WebKit or Firefox at all (neither is installed here), so how Safari treats the new white space in the shell is unseen; the winning end screen in the pixel comparison (pagecheck covers its text); every boss; real-timer play beyond 22 steps.

Tricks:
- My two mistakes looked like defects. Scrolling each page by its own random number (use one number for both), and sampling one page before the other with motion on (wait on both together, and longer than the longest short animation, 500ms).
- With motion on the eyes and pupils of Silas (`scBlink`, `g.pup`) never stop, so boxes differ by time until the animations are frozen: `document.getAnimations()`, `finish()` the finite ones, `pause()` and `currentTime = 0` for the endless ones.
- `style.cssText` of a rule that uses `var()` is kept as typed, so a formatter shows up there as text differences that mean nothing. Normalise the spaces before comparing.
- The fit matrix writes its sizes into the JSON in the order they finish: compare two result files size by size, not as text.
- The scripts were in the scratch folder (`qa3/pair.js`, `ast.js`) and are gone with it; the method above is enough to write them again in half an hour.

### 2026-12-29, the short names spelled out (commits ec1d263, 5aaeab3, 1241a82; build c2a4e63)

Task: prove or disprove that renaming about 2,600 variables, parameters and internal functions changed nothing for a player. Before: the live page, build 10efd7c. After: `wheel/index.html` in worktree `agent-aa8715881710adec1`.

What I compared, and the result:

- The program, statically. Parsed the script of each built page (acorn), resolved every identifier to its declaration (eslint-scope), and walked the two trees together: an identifier pair must either both be variables, each always paired with the same partner, or both be something else (a field, an outside name) with the same spelling; every string, template, number and regex must be equal. Result: 44,897 nodes, 17,992 identifiers, 2,327 variables paired one to one (1,431 renamed), 5,083 literals, 32 outside names the same; the one difference is the build stamp. So no field name, storage key, `data-a` value or string changed, 13 shorthand fields were written out correctly (`{ res }` to `{ res: result }`), and no renamed name hides another (that would show as a variable with two partners). The page outside its script is byte-identical. The same holds for engine.js, page.js, build.js, bots.js, probe.js, saves/make.js, career.js, curve.js, one.js and matrix.js. Not pure renames, as expected: test.js (17 strings and regexes that read source text), pagecheck.js and lab.js (they read the page's `run`, `profile`, `stageWidth`, `stageHeight` by name).
- No top-level name of the page (177, none of them `var`) is a name the browser window already has.
- Side by side, same seed and taps, after every tap: pixels, every element's box and styles, text, all of storage, the live run and profile, the rows sent to the log, the clipboard. 65 runs, 6,567 steps (844x390 3,793, 1024x768 2,231, 1180x820 426, 734x372 117), motion reduced, instant timers. Everything identical; 397 log rows and 20 clipboard copies the same; no page error in either page. Pixels: 6 shots at 1180x820 differed on the bottle edges (the painting noise found last time), and 12 shots taken in the moment after Copy differed and agreed after a repaint.
- Reached, all identical: each of the seven boss rules for a whole round to a loss, the final boss for a whole round (lost in round 24), two wins through all eight floors, the four characters on a full profile, the Harder challenge, every one of the 56 Possemen through six spins (Copycat beside them) and again in shops, the five modifiers with Bounce and Magnet firing, Charm, Golden and Wild chips scoring, pocket bundles bought and the wheel picked, a modifier moved, a Posseman moved and sold, Remove a chip, Reroll, Copy run (the clipboard way and the old way) and Copy last run, Reset unlocks, the old-save notice, the fault finder on, tapped, reloaded and off, the tutorial to its end at two sizes, reload and Resume on the floor screen, the table, the result, the shop and the end screen, the portrait notice on an emulated touch phone.
- `node test.js` 113 passed, `node pagecheck.js` 3,249 screens identical, `npm run format:check` clean, fit matrix 183 states at seven sizes with 0 failures and its 1,281 measurements equal to the before page's (old matrix on the old page, new on the new).

Found: no difference. Nothing to report as a defect.

Not reached or not checked: the Hard challenge (my tap missed its button; Harder was played); a save made by a really old build (I set the version number of a current save to 10); motion on and real timers (none this pass); how long the "copied" message stays; whether each Remove and each Sell tap completed (they were tapped 10 and 5 times, with the state equal after each); a real iPhone, WebKit, Firefox.

Tricks:
- For a rename, the static check is the proof and it takes a minute to run; the play is only there for what a parse cannot see. Write it again from the description above if the scratch copy (`qa4/alpha.js`) is gone. Parse as a module so that top-level names resolve.
- Reading the live run from a script that drives both an old and a new page: define the accessor in the init script with `new Function('return run')` or `'return R'` per page. When I pointed the old accessor at the new page by mistake, every step reported the live state as different, which is the proof that the comparison was looking at something.
- The first scenario list used a different seed per boss scenario, so the boss order differed and two scenarios met the same rule. One seed for all of them makes "boss k first" a clean walk through the seven rules.
- The new fit lab cannot measure an old page (it asks for `stageWidth`). To compare measurements, take the old `tools/fit/*.js` from git into the scratch folder and run that on the old page.

### 2026-12-29, the rules split into 19 modules and bundled (commits 402f619 to aa139c3; build b35d844)

Task: prove or disprove that splitting `engine.js` into 19 ES modules, bundling them with esbuild and making every script an ES module changed nothing for a player. Before: the live page, build c2a4e63. After: `wheel/index.html` in worktree `agent-a95a0a1c8cde1840a`. About 30 minutes.

What I compared, and the result:

- The built page in three parts. Outside the script: byte-identical (252,263 bytes). The screen code (4,454 lines, 206,027 bytes): identical but for the build stamp. The rules script: see the next two lines.
- The rules as a program. Parsed both rules scripts, paired the top-level declarations by name and walked each pair together with every identifier resolved to its declaration: 178 declarations and the exported object, 18,345 nodes, 5,173 identifiers, 2,231 literals, the same trees and the same bindings. What differs is what the bundler does: 124 `const` and 1 `let` at the top are `var`, 51 uses of 7 locals are renamed (`chip2`, `pocket2`, `pool2`, `odds2`, `table2`, `word2`, `room2`), 6 fields written `{ where: where }` are `{ where }`. The names used from outside are the same seven (Array, Boolean, Math, Number, Object, Set, String).
- Load order. In the bundle, every read of a top-level name made while the script loads (147 reads of 123 names) comes after that name is set; none is read early. Every exported value of `RB` compared deeply between the two pages: 115 exports in the same order, 1,835 values (990 plain values, 324 objects, 74 lists, 440 functions by name and arity), key order, property kind and shared objects included: no difference, nothing undefined.
- From source, a fresh node process each time: the front door first, each of the 19 files first, and 18 shuffled orders of all 19 (38 processes). None threw, no export was undefined, every export of every file serialised to the same text, what the front door hands out is the very same object each file exports, and the golden run equals `golden.txt` in all 38. No file uses a name it neither declares nor imports (328 imports, none unused; 178 top-level names, none declared twice).
- Side by side, same seed, same taps, compared after every tap (pixels, every box and style, text, all of storage, the live run and profile, log rows, clipboard): 53 runs, 4,212 steps (640x360 1,371, 844x390 1,948, 1024x768 822, 1180x820 71), motion reduced, instant timers, the seeded `Math.random` put in before the page loads. Identical throughout; 326 log rows and 10 clipboard copies the same; no page error in either page. Three shots differed by 83 to 107 pixels in the moment after Copy and agreed after a repaint (the old noise). The saves were swapped between the two pages at every reload: 101 swaps, 2 of them with the real build stamps.
- Reached, all identical: the tutorial to its end at 640x360 and 844x390, each of the seven boss rules for a whole round to a loss, the final boss to a loss in round 24, two wins through all eight floors, the four characters, Normal, Hard and Harder, all 56 Possemen in a run (Copycat beside them), the five modifiers, Charm, Golden and Wild chips, pocket bonuses on the wheel, shops with bundles, Reroll, Remove, Sell, moving a modifier and a Posseman, Copy run and Copy last run, Reset unlocks, the fault finder, the old-save notice, reloads on the start screen, the floor screen, the table, the result, the shop and the end screen.
- A deliberate mutant (one chip bets 11, not 10) was caught at once: 152 differences in a 25-tap run.
- `node test.js` 113 passed, `node pagecheck.js` 3,249 screens identical, `npm run format:check` clean, fit matrix 183 states at seven sizes with 0 failures and its 1,281 measurements equal to the before page's. `node bots.js 20 --seed 7`, `curve.js`, `career.js` and `one.js` on `SEED=12`: the same output as on main, byte for byte.
- A fresh copy of the tracked files, nothing installed: `node build.js` stops with "The bundler (esbuild) is not installed. In wheel/, run: npm ci" and leaves `index.html` alone; `node test.js` fails at the one check that needs a build. After `npm ci`: the build is byte-identical to the committed page, 113 checks pass, the format check is clean.

Found: no difference a player could see, feel, save or log. Two things to tell, neither a defect in play:

1. `RB` is now a property of `window` (it was a `const`, which is not). Nothing in the page reads `window.RB` or assigns `RB`, and nothing in the page has that id.
2. A newcomer who runs `node test.js` before `npm ci` sees one line starting "FAILED:", a stack trace and no count of what passed. The line about `npm ci` is in the trace. The README says so, but the screen reads as "the tests fail".

Not reached or not checked: five of the 39 button names were never tapped (`act`, the Sharpshooter's once-a-round action; `boss`, the boss card; `back`; `movecancel`; `orow`): my player did not find them tappable, in the batch or in a run aimed at them, and I ran out of time to see why. The rules behind them are in the static proof and the screen code is byte-identical. Also: motion on and real timers (none this pass); the portrait notice on an emulated touch phone; a save from a really old build (a current save with its version set to 10); 734x372; `probe.js` (20 minutes); a real iPhone, WebKit, Firefox.

Tricks:
- For a re-bundle the proof is in three static parts and takes five minutes: the page outside the rules byte for byte, the rules declaration by declaration with bindings resolved (pair by name, since the bundler reorders them), and a list of what each top-level statement reads while loading against where that name is set. With `var` in the bundle an early read is `undefined` and not an error, so the third part is the one that matters; a deep compare of `RB` only sees what is exported.
- A missing import in a source file may still work in the bundle (one scope) and fail in node. List each file's undeclared names with eslint-scope (`globalScope.through`) to catch it.
- `shuf --random-source=<(yes N)` gives nearly the same order every time. Shuffle with node.
- The scripts are in the scratch folder `qa5` (`ast2.js`, `ast.js`, `deep.js`, `first.mjs`, `free.js`, `paths.js`) and go with it; the description above is enough to write them again.

### 2026-12-30, the screen code's variables as one state object (commits eccd110, 2b73728, 29b9532; build bafa629)

Task: prove or disprove that moving the 47 top-level `let` variables of `page.js` into one object, `state`, and adding `window.wheelTools` for tools, changed nothing for a player. Before: the live page, build b35d844. After: `wheel/index.html` in worktree `agent-a67eee225ccb9fe1e` (it is what the source builds). About 30 minutes asked; it took about 70.

What I compared, and the result:

- The built page in three parts. Outside the script: byte-identical (252,263 bytes). The rules script: byte-identical (131,626 bytes). The screen code: see the next line.
- The screen code as a program. Parsed both, resolved every identifier to its declaration, took the 27 `let` statements out of the before tree and `state` and `wheelTools` out of the after tree, and walked the 142 statements left together: 21,232 nodes, 7,213 other identifiers, 2,809 literals. Each of the 665 reads and writes of a top-level `let` is `state.<same name>` in the same place (8 of them a `{ name }` written out as `{ name: state.name }`), and nothing else differs but the build stamp. No use of `state.<name>` stands where the before page had a local or a parameter. No other variable is called `state`, so nothing hides it. The 47 starting values are the same text; the only one that is not a plain value, `engine.newProfile()`, ran third before and runs third now. While the page loads, the only screen function called before the last `let` was declared is `fit()`, which reads the stage size and nothing else, so no "not yet declared" error turned into a silent `undefined`. No `eval`, `new Function`, string timer or inline handler names a variable. The names used from outside are the same 32.
- Side by side, same seed, same taps, compared after every tap (pixels, every box and style, text, all of storage, the live run and profile, log rows, clipboard): 60 runs, 5,031 steps (640x360 2,151, 844x390 2,051, 1180x820 829), motion reduced, instant timers. All identical; 373 log rows and 9 clipboard copies the same; saves swapped between the pages at every reload (129 swaps). The after page was read through `wheelTools.run` and `wheelTools.profile`, so the copies equal the before page's live objects at every step. Two shots at 1180x820 differed (422 and 671 pixels of at most 11 levels in the right-hand strip): the run repeated had none, and after-against-after shows the same strip noise.
- Reached, all identical: every one of the 41 button names, the five never tapped before among them (`act`, `boss`, `back`, `movecancel`, `orow`); the tutorial to its end at two sizes with reloads at taps 17, 41 and 55; each of the seven boss rules for a whole round; the final boss round with its card opened, to a loss in round 24; a win in round 24; four characters; Normal and Harder; all 56 Possemen and Copycat; five modifiers; Charm, Golden, Wild; bundles, Reroll, Remove, Sell, moving a modifier and a Posseman; Copy run and Copy last run; Reset unlocks; the fault finder (the button, `rb-debug`, `?debug`); reloads on the start screen, floor screen, table, result, shop and end screen.
- Start-up: 18 states of storage at two sizes (run text cut short, `null`, `{}`, empty `R`, no pouch, version 10 and 99, junk phase, no `runId`; profile cut short, `{}`, a list, `null`, version 0, missing; junk `rb-last`; `rb-debug` on; nothing at all), each then played on. Identical, down to one page error that both pages throw (below). The database absent (4 runs), present, slow to answer (2 runs) and failing every third write (2 runs).
- Motion on, real timers, 734x372 and 640x360, 98 settled moments each, compared on boxes, styles, the list of animations, text, storage and 42 of the 47 state fields read one by one: no difference. In it: a tap in the roll and a tap in the tally; a roll and tally left alone (roll 4.70 and 4.75s, roll and tally 7.72 and 7.77s); a reload mid-roll and mid-tally; upright and back mid-roll; the window resized mid-tally; taps where old buttons were while the ball rolls; Remove, New run, How to play, Reset unlocks and Skip the rest each tapped once and cleared by a bare tap; the fault finder's tap line.
- The panel button's 400ms wait at real speed, 34 taps of the tutorial on each page: live after 387, 397, 391ms before and 385, 383, 394ms after; 8 early taps dropped on both; the same path and the same save.
- The chamber's turn after a result, at 1180x820: `cturn` 450ms once, gone at the next draw, on both pages.
- Two deliberate mutants of the after page were caught (Skip the rest's "Sure?" not cleared: 13 differences; the turn never set: no `cturn`). The second was NOT caught by the 98-moment run, only by the check aimed at it.
- `node test.js` 114 passed, `node pagecheck.js` 3,249 screens identical, `npm run format:check` clean, fit matrix 183 states at seven sizes with 0 failures and its 1,281 measurements equal to the before page's.

`window.wheelTools`: frozen; assigning to `run` or `profile`, adding, deleting or redefining a field all throw in strict code. `run` and `profile` are fresh copies each time, equal to the live ones, and wrecking a copy changes nothing on screen, in the game or in storage. `rules` is `RB` itself, not frozen, as the README says. `useProfile(x)` makes `x` the live profile with no check of what it is; it is not saved until the game next saves the profile, so a reload undoes it unless a run was banked first; a run in progress keeps the unlock list it started with. It allows nothing new: on the before page a script or the console could already write `profile = RB.fullProfile()`, on the after page `state.profile = ...` still works by name, and writing `rb-profile` to storage does the same and lasts.

Found: no difference a player could see, feel, save or log. Three things to tell, none a defect in play:

1. `useProfile(undefined)` leaves `wheelTools.profile` throwing a SyntaxError (a copy of `undefined`). Tools only.
2. The `wheelTools` slot on `window` can itself be replaced (the object is frozen, the slot is not). Tools only.
3. Older than this change, the same on both pages: a saved run with no `pouch` is accepted and throws "Cannot read properties of undefined (reading 'concat')" on Resume; a saved run with a junk `phase` resumes to a screen with nothing to tap. Hand-damaged saves only.

Not reached or not checked: the Hard challenge (my tap on its button did not land again; Normal and Harder played); a save from a really old build (a current save with its version changed); the portrait notice on an emulated touch phone (a plain window was turned; the shell and styles are byte-identical); pixels with motion on (boxes, styles and animations instead); 734x372 in the instant-timer batch (it was the real-timer size); `probe.js`, the bots and the other tools; a real iPhone, WebKit, Firefox.

Tricks:
- For "variables moved into an object" the static walk is the proof and takes a minute (`qa6/stat.js`): pair each before-identifier that resolves to a top-level `let` with a `state.<name>` member in the same place, and require every other node equal. Add three questions a tree cannot answer: do the starting values run in the same order, does anything called while the page loads read a `let` declared further down (an error before, `undefined` after), and is any other variable called `state`.
- Two of my own scripts' mistakes cost 20 minutes and looked like the page: a wait written `typeof roll === 'undefined'` (true on the new page, so nothing waited), and "tap the first chip" twice (see "Getting around the page").
- A general real-timer run does not see every timer. Make one mutant per thing the task names (here the turn, a "Sure?") and check that something catches it; if nothing does, write the aimed check.
- Scripts, in the scratch folder `qa6` and gone with it: `stat.js`, `load.js`, `paths.js` (modes `five`, `final`, `startup` added, and the flags `nodb`, `slowdb`, `faildb`), `real.js`, `wait400.js`, `turn.js`, `tools.js`.

### 2026-12-30, the screen code split into modules (commits da1aeac to bdc802b; build e055a95)

Task: prove or disprove that splitting `page.js` (4,578 lines) into `page.js` (164 lines, what runs at load) and 15 ES modules in `src/screen/`, bundled into the page's one script, changed nothing for a player, a save or a tool. Before: the live page, build bafa629 (main at b2eac2e). After: `wheel/index.html` in worktree `agent-a2520f31fd127ecf5`, which is what the source builds. About an hour asked; it took about 80 minutes.

What I compared, and the result:

- The source as a program (`qa7/decl.js`, `more.js`). Every top-level declaration of the before file paired by name with the one in the after files and the trees compared: 130 before, 127 with the same tree in the same words (one, `state`, differs in a comment), 3 gone (`engine`, which is an import now, and `plus` and `capitalize`), 1 new (`handleTap`, whose tree is the before page's unnamed tap listener, node for node). The 21 statements that run at load: 20 the same tree in the same order, the 21st is `document.addEventListener('click', handleTap)`. `plus` and `capitalize` had no reference at all in b2eac2e: not in the code, not in a string, an inline handler, a test or a tool.
- Bare names (`qa7/free.js`). Each of the 16 files parsed as a module: 188 imports, each from the file that exports that name, under the same name, none unused, nothing exported that nobody imports; 203 uses of 31 outside names, every one a name a Chromium window really has (the list is taken from Chromium, not typed by me) or `claude`, read only behind `window.claude`. No name is declared in two files. One import circle (`render.js` and `roll.js`). The built script leaves no name on the page, assigns to no outside name and uses the same outside names (the before page's 32 less `RB`).
- Work done as the files load. Only `screen/state.js` does any: `document.getElementById('app')`, `engine.CFG`, `engine.newProfile()` (inside `state`), `engine.teach`. All four ran before the first load statement in the before page too, except `teach`, which ran after `wheelTools` was set; it is a plain read. No other file of `screen/` calls anything as it loads.
- Start-up, instrumented (`qa7/trace.js`): storage reads and writes, listeners, timers, observers, DOM writes, `Math.random`, `Date.now`, what goes on `window`, from before the script to 1.5s after. 54 cases at 734x372, and the same 54 again at 640x360 with motion on: nothing saved, a profile only, a save at the floor, the table, a chip down, the result, the shop, an open purchase and the end screen, each made by the before build and by the after build; nine damaged or old saves; the database absent, present, slow, failing, refusing and throwing; `?debug`. While the script itself runs: 2,481 trace lines on the after page, the same lines in the same order as the before page in all 54, at both sizes. Two differences, both expected: the tap listener has a name, and the before page sets `window.RB`. After the script ends, 5 cases had the same events in another order (the ResizeObserver's first call-back against the load event): the browser, not the code, since the before page against itself did the same in 13 of 54.
- Side by side, same seed, same taps, compared after every tap (pixels, every box and style, text, all of storage, the live run and profile, log rows, clipboard): 68 runs, 6,100 steps (640x360 2,170, 844x390 2,007, 932x430 1,923), motion reduced, instant timers. All identical: 424 log rows and 10 clipboard copies the same, saves swapped between the pages at every reload (145 swaps), no page error that the other page did not also throw (the old one for a save with no pouch). The only pixel differences were in the one run played with the real stamps: the build number in the fault finder's strip.
- Reached, all identical: every button name (41, and `real` in the tutorial); Hard and Harder, each with three characters (the first time Hard was reached); the tutorial to its end at three sizes with reloads at taps 17, 41 and 55; each of the seven boss rules for a whole round; the final boss with its card opened, to a loss in round 24; three wins in round 24; four characters; all 56 Possemen and Copycat; five modifiers; Charm, Golden, Wild; bundles, Reroll, Remove, Sell, moving a modifier and a Posseman; Copy run and Copy last run; Reset unlocks; the fault finder; 18 start-up states of storage at four sizes with the database present, absent, slow and failing.
- Motion on, real timers, both pages at once (`qa7/real.js`, the after page being a copy with `window.__state = state` added, so the state fields could still be read): 734x372 and 640x360, 129 settled moments each, no difference in boxes, styles, animations, text, storage or 42 state fields. New this time, a timeline: a MutationObserver lists every change under `<body>` with its time, the two lists must be the same events in the same order, and the gap for any one event is reported. Roll and tally left alone (100 events, gap 17ms), a two-ball spin with bounces (157 events, 9ms; the hub showed the first ball at 3.93s and the second at 4.74s on both), a tap 2.9s into a two-ball roll, a tap in the tally, Next into the shop with "Boss beaten", into the floor screen and the next table: same order every time, largest gap 33ms. The whole tutorial at real speed without the knob: 63 moments, 1,156 events in the same order, largest gap 35ms, 6 early taps on the waiting panel button dropped on both. Reload mid-roll and mid-tally, upright and back mid-roll, a resize mid-tally, taps on old buttons mid-roll, the "Sure?" buttons, the fault finder's tap line: no difference. The chamber's turn at 1180x820: `cturn` 450ms once, gone at the next draw, on both.
- Planted faults, all caught. `copyRun` taken out of an import: `free.js` names the file and line, the side-by-side run shows 8 differences and "copyRun is not defined". The roll's end pause made 650ms, not 450: the timeline shows one event 212ms apart. The turn never set: no `cturn`.
- The gate: `npm run format:check` clean; `node test.js` 114 passed, exit 0; `node pagecheck.js` 3,249 screens identical, exit 0; fit matrix 183 states at seven sizes, 0 failures, and its printed table is the same as the before page's, line for line (`qa7.json` deleted, the tree left clean). A fresh clone of the branch: `node test.js` before `npm ci` prints "113 checks passed" and one line naming `npm ci`, exit 1; `node build.js` refuses in one line; after `npm ci` the build is byte-identical to the worktree's `index.html` and 114 pass.
- `RB`: not in the built page, and no script in the repository reads it (`pagecheck.js`, `tools/`, `bots.js`, `probe.js` use `wheelTools.rules` or load the source). It was in this notebook's procedures; they are corrected above.

Found: no difference a player, a save or a tool that uses `wheelTools` would notice. Things to tell, none a defect in play:

1. The gate does not catch a missing import in a screen file. With `copyRun` un-imported the build succeeds, `node test.js` passes 114 and the page check never taps Copy, so all three pass while the page throws on that tap. (Before the split the same mistake was impossible: one file, one scope.)
2. The built page's script is a classic script with no `"use strict"`, so in the browser the page's code is not strict, the same as before. Fine for "nothing changed", but nobody should count on a module's strictness in the page.
3. A script that still reads `RB`, `state` or `window.RB` in the page gets a ReferenceError or `undefined`. None is in the repository.
4. Stale lines in docs: `.claude/agents/engineer.md` lines 3 and 16 ("the one `state` object in `page.js`", "The screen is three files"); `.claude/agents/ui-designer.md` line 3 and `wheel/studio/README.md` line 18 (the UI designer's files end at `page.js`); `wheel/TUTORIAL.md` line 159 ("`LIT` in `page.js`"; it is in `screen/guide.js`).

Not reached or not checked: pixels with motion on (boxes, styles, animations and the timeline instead); 734x372 in the instant-timer batch (eight screenshots there were byte-identical, and it was a real-timer size); the real-timer run under a boss rule's own spin with the timeline (the banner after it was seen); a save from a really old build (a current save with its version set to 10); the portrait notice on an emulated touch phone; `probe.js` and the bots; a real iPhone, WebKit, Firefox (Chromium only here, so how Safari runs the bundled script is unseen).

Tricks:
- A script of mine that samples something on a timer made a false difference again: the first animation recorder polled `document.getAnimations()` every 8ms and one page's poll fell on the other side of a redraw (2 animations against 4). Listen for `animationstart` and `transitionrun` on the document: exact, and no difference.
- The targets knob in a tutorial run leaves the panel with nothing to tap (already under "Getting around the page"); my real-timer script still did it once and reported a difference that was mine. Run the tutorial section with no knob.
- `pkill` on a script inside `( a; b; c ) &` kills `a` only; `b` and `c` then run beside whatever is started next and write the same log files. Kill the chain, or give each run its own log.
- Three real-timer scripts, a trace and the fit matrix at once put the load at 11 on 4 cores. Timing gaps stayed under 40ms, but do not trust a gap measured like that; run real-timer checks two at a time.
- Scripts, in the scratch folder `qa7` and gone with it: `decl.js`, `more.js`, `free.js` (with `globals.js`), `trace.js`, `paths.js` (DOM signals for busy, Hard scrolled into view), `real.js` (the timeline), `turn.js`, `sum.js`. The descriptions above are enough to write them again.
