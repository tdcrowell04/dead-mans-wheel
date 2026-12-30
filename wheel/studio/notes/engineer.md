# Engineer's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### The shape of the code

- The rules are ES modules (since 2026-12-29, step 4a). `wheel/src/engine.js` is the front door: it imports from the 19 files in `wheel/src/engine/` (one per topic; the table is in `wheel/src/README.md`) and exports one object, whose list of names and their order is what the page, the tests and the bots see. A new rule goes in its topic's file; `export` it there, `import` it where it is used, and add it to the door's list only if the page, a test or a bot needs it.
- Every script in the package is an ES module (`"type": "module"` in `wheel/package.json`): `import`, `export`, `import.meta.dirname`, `import.meta.main`. Node 22.18 or newer. The page's code is modules too (since 2026-12-30, step 4c).
- The screen's source in `wheel/src`: `page.html` (the shell), `page.css` (the styles), `page.js` (where the code starts) and `screen/` (the screen code, 15 files, one per screen or job; the table is in `wheel/src/README.md`). `build.js` hands `page.js` to esbuild 0.28.2 (pinned in `package.json`), which follows the imports through `screen/` and, through `engine.js`, the rules, and writes one script, not minified, inside one function. `build.js` puts it where the shell has `/*{{script}}*/` and the styles at `/*{{styles}}*/` (comments, so a formatter leaves them alone), then fills in `{{silas}}` (in `screen/saloon.js`), the typefaces and `{{build}}` (in `screen/state.js`). It refuses to build without esbuild or with another version, in one line.
- `page.js` is the only file of the screen code that does anything as it loads: 21 statements, in the order they have always run (the tools' handle, the database, the crash notice, the colors, the listeners, loading what is saved, the first draw). A file in `screen/` only declares functions and constants, and no constant there needs another screen file to get its value. So the files may import each other in any order and in a circle (`roll.js` and `render.js` do). Something new that must run at load goes in `page.js`, in its place in the order. The tap handler is `handleTap` in `screen/taps.js`; `page.js` adds it to the document.
- A screen file imports the rules as `import engine from '../engine.js'` and calls `engine.name`. `CFG` and `app` come from `screen/state.js`. No name of the page's code is a global (`RB` is gone); the one thing on `window` is `wheelTools`.
- The rules load in the order the imports need, not the order of the old file. That is safe because nothing is used across files while they load: every table is a literal whose functions run later. The one read at load across files is `posse.js` taking `NUMS` from `basics.js`. `random` is assigned only by `setRandom` beside it in `basics.js`; importers see the current one (a live binding).
- Every number is in `CFG`. Each kind of thing is one entry in a table (`OFFERS`, `MODS`, `ABILITIES`, `POSSE`, `BOSSES`, `CHARS`, and in `CFG` the bet types, combos, pocket kinds, rarities, unlocks, challenges).
- Text comes from the `say.*` builders, which read `CFG`. A test proves changing a number changes the words.
- One route for every calculation. `stakes` is what a chip bets, wins and loses; `scoreAt` is one ball on one pocket; `bossNow(run)` is the boss rule in force this spin.
- Names (since 2026-12-29): variables are whole words and one thing has one name in every file. `engine`, `CFG`, `run`, `profile`, `chip`, `bet`, `pocket`, `slot`, `posseman`, `actor`, `ball`, `result`. An id is the bare word (`type`, `boss`, `char`, `unlock`, `ability`); its row in a table is `typeEntry`, `bossEntry` and so on; a Posseman's numbers in `CFG.posse` are `numbers`. The list of old short names is under "Names" in `wheel/src/README.md`. Fields of saved or logged data kept their short names (`ball.R`, `ball.p`, `actor.me`, `actor.N`, `actor.k`, a tap's `a`, `w`, `i`, `k`, `v`): they are data, not variables.
- Everything the screen code changes while the page is open is a field of one object, `state`, declared in `screen/state.js` (since step 4b, 2026-12-29): 47 fields in seven groups, each with its starting value and a line saying what it is and who sets it. No file of the screen code has a top-level `let` (a module could not assign another module's variable anyway). A new variable that gets a new value later is a new field there, read and set as `state.name`; a value that never changes is a `const` beside its code. A test fails on a top-level `let` in any of the files, on a `state.` field the object does not declare, and on a declared field nothing uses.
- Scripts outside the page (`pagecheck.js`, `tools/fit/lab.js`, QA's scripts) read it through `window.wheelTools`, set up first of all in `page.js`: `run` and `profile` (copies, made when asked for), `stageWidth`, `stageHeight`, `rules` (the rules object itself, so a script can still change `CFG` or call `setRandom`), and `useProfile(profile)`, the one way in. Nothing else of the page can be read by name from a script (since step 4c): `RB`, `state`, `run`, `render` are all inside the bundle's one function. A script that says `RB.CFG` gets "RB is not defined"; it is `wheelTools.rules.CFG`.
- The rest of the contract is "What must remain true" in `wheel/ARCHITECTURE.md`.

### The checks

- Order: `node build.js`, `node test.js`, then the golden run if play changed, then `node pagecheck.js`. The build needs `npm ci` in `wheel/` once (esbuild, Prettier and ESLint, all pinned). Bots and tools need no install: they import the rules from the source. So do the tests, but for their last two checks.
- `test.js` stops at the first failure and prints `FAILED: name`. Fix them one at a time. Read the exit code, not just the last line.
- `test.js` fails with "index.html is stale" if the build is older than the source. That check is the last one. It and the ESLint check before it are the two that need the install; with no `node_modules` every other check runs, then it prints the count and one line ("2 checks could not run: ... ESLint is not installed. The bundler (esbuild) is not installed. In wheel/, run: npm ci") and exits 1.
- ESLint 10.17.0 (since 2026-12-30) reads every `.js` file under `wheel/` for a name that is used but never declared or imported, and for an import nothing uses. Nothing else catches a forgotten import: the page builds, and only throws when the line runs. `node test.js` runs it second to last ("every name the code uses is declared or imported, and every import is used") and prints each fault as file, line, column and name. `npm run lint` from `wheel/` runs it alone in under a second: use it while working. The settings are `wheel/eslint.config.js`. There are no style rules and no inline `eslint` comments anywhere; keep it so.
- The names the code takes from where it runs are listed by hand in `eslint.config.js`: 18 from the browser for `page.js` and `screen/`, `claude` for `page.js` only, `console` and `process` for every script, and six (`document`, `getComputedStyle`, `innerWidth`, `localStorage`, `wheelTools`, `window`) for `pagecheck.js` and `tools/fit/*.js`, whose `page.evaluate` functions run in the browser. The rules get none. A name the browser or Node gives that is new to the code fails the check until it is added to its list. That is meant: with every browser global allowed, a mistyped `name`, `event`, `status` or `length` would pass.
- The golden-run test fails whenever play changes. That is expected for a meant change: `node bots.js --save-golden` and a line in `GOLDEN.md`.
- `pagecheck.js --save` after a meant change to words or to which screens show, then run it again without `--save`.
- Never edit `src/` while a check runs. All of it takes about twelve minutes since 2026-12-29: `pagecheck.js` alone is close to six (it now plays a whole tutorial run as well), so give it a long timeout or run it in the background. `--save` and the check after it do not fit in one ten-minute command.
- `tools/fit/matrix.js` (betting screen fit at each phone size) writes `<tag>.json` beside itself. Delete it after. Two runs give the same measurements with the sizes in a different order in the file: compare them as data, not with `cmp`.
- The code is formatted with Prettier 3.10.3 (since 2026-12-29). From `wheel/`: `npm ci` once, then `npm run format` after editing code and before the checks; `npm run format:check` must come back clean. It covers every `.js` file in `src/` and `tools/`, `page.css` and `page.html`. Docs, the built page, the golden run, the page reference and the saves are in `.prettierignore`.

### The tutorial (since 2026-12-29)

- The tutorial is a real run: `engine.walk.start(profile)` makes it. Where the guiding has got to is in the run, `run.tutorial = { at, done, extra }`, so it saves and resumes with the run. `extra` is the bet types of the extra chips not yet removed. `null` in every other run. It stays (with `done: true`) after the guiding ends, and `runRow().tutorial` marks the run in the log.
- A tutorial state comes back from a save, so nothing trusts it. `guideOf(run)` (behind `walk.on`) puts it right before anything reads it: an `extra` that is not a list of bet types means nothing is owed, a remove beat with nothing owed is passed over, and an `at` that is not a beat of `WALK` ends the guiding. Always ask `walk.on(run)` before `walk.beat`, `needs`, `offer` or `land`. If you add a field to `run.tutorial`, add its missing and broken cases to the test "a tutorial state with a part missing or broken never locks the run".
- The engine's tutorial section only gates and sets. `walk.can(run, tap, ui)` says whether a tap may happen. `walk.land(run)` is where a guided ball stops. `walk.after(run, tap)` moves the beat on and sets the next guided hand or the guided shelves. The page does every guided tap through its normal handlers; there is no second copy of any action.
- `WALK` is the list of beats (data). `SILAS` and `LINES` are keyed by lesson id. `cards.types` and `cards.abilities` are the two cards. A test fails if a line belongs to no beat or a beat's lesson has no line.
- What the tutorial may set, and nothing else: where a guided ball lands, the hand of a guided spin, a guided shelf or bundle and its price (never above the usual price, lowered only when the cash would not cover it), what can be tapped, and the starting pouch (`WALK_RUN.extra`, one extra Even Money chip the player removes at the pouch beat, step 18 of 19).
- However the guiding ends (the last beat, Skip the rest, the run ending), `endGuide` takes back any extra chip still owed, free. A skipped run is a normal run.
- The page keeps Silas's panel off whatever its beat lights, shows or asks for: `panelClear()` moves it to the free part of its column. On a result screen that is above the cylinder and the landed pocket. `LIT` maps a beat's names to selectors; add to it and the rule follows.
- The panel's own button is not ready for `CFG.pace.beat` ms after a new beat's panel appears (and after a tally ends): `panelReady()` draws it disabled, then lights it (`.tgo`) on a timer. Any script that taps through the tutorial waits for `.sil button.tgo:not([disabled])` before tapping Next. Skip the rest asks first (`skipAsk`).
- The cylinder beside the table: a normal run has it only on a tall, wide stage (`state.stageHeight >= 440 && state.stageWidth >= 760`). The beat that lights it (`lit: ['gun']`, nothing is bet in it) has it at any size. A beat that only keeps it in view (`show: ['gun']`) has it only where `state.stageWidth >= 760` (so at 844x390, not at 734x372 or 640x360), because the slate and the spot picker do not fit beside it on a narrower stage.
- A button that asked "Sure?" is put back by a tap on nothing for Skip the rest, How to play and a chip's Remove (first lines of the click handler). New run, Reset unlocks and a Posseman's Sell are still only put back by another button.
- There are no hints. Nothing shows Silas's panel unless `engine.walk.on(run)`. `profile.tut` is only `{ offered }`.
- To change a beat, change its entry in `WALK` and its test. The step count on the panel comes from the list. To check the look, the play-through script is described in the 2026-12-29 log entry.

### Things that have bitten

- Tests that typed a number beside the rule broke every time the number changed. Read the number from `CFG` in the test (for example `CFG.posse.horseshoe.times`).
- Changing the unlock table breaks tests that assume which goal opens what. Those tests now read from `CFG.unlocks`; keep them that way.
- A chip kept on the table must be scored with its own spot: pass `where` to `stakes`. A kept chip once showed a full win under the same-spot boss because it was not.
- In the final boss's round the rule changes by spin. Use `bossNow(run)`, never the floor's boss directly.
- When the run's shape changes, bump `SAVE_V` and run `node saves/make.js`. A save on a difficulty that no longer exists is refused by `canLoad`.
- Unlock goals with `on: n` count only runs on difficulty n or higher. The profile keeps those counts as `stat@n`.
- A round's target is low next to what a guided spin scores. With the Sheriff's first-spin Mult and Red Bandana, any Stack that hits clears round 2 on its own, and a Mult or Score modifier on the firing slot clears it on the first spin. Work the sums out from `CFG` before ordering guided spins.
- Silas's panel is capped by `.sil{max-height}`. At 640x360 a long plain line plus a button ran past the old 66% cap and cut the button off. It is 82% now; measure the panel at 640x360 whenever a line gets longer.
- A test that looks for a piece of code in the source (the screen code, which `test.js` reads as `page.js` and every file in `screen/` joined into one text by `screenSource()`; the rules, as `ENGINE_FILES`) must allow for spacing: write `/tutorial:\s*!!run\.tutorial/`, not the code as one tight string. Such a test also goes quiet when the code it looks for is renamed: it finds nothing and, if it asserts an absence, passes. After any rename, check each one still finds its text, and for a "must not appear" test add the forbidden text for a moment and see it fail. Since step 4b the run in the screen code is `state.run`, so two of them look for `state.run.`. The formatter decides the spacing and the line breaks, and one test ("everything explains itself where it lives") still has four limits like `[\s\S]{0,400}` between two names, which a reformat could outgrow.
- A comment after a statement on the same line (`let own = null; /* ... */`) makes the formatter break the statement in odd places when the comment is long. Put a long comment on its own line above.
- A function handed to `page.evaluate`, `$$eval`, `addInitScript` or `waitForFunction` runs in the page, not in Node. A name inside it means the page's name, even when the Node script has its own variable of the same name in scope around it. Since step 4b the only page name such a function should use is `wheelTools` (plus what a browser gives: `document`, `localStorage`). A tool that renames by scope gets this wrong in both directions. To list what every browser-side function reads from the page, parse the script and print the free names of each function handed to those calls.
- `page.reload()` in Playwright runs the init script again: the seed, the stand-in database and any `wheelTools.rules.CFG` change made by `page.evaluate` are reset.
- `import` does not look on `NODE_PATH`, and Playwright here is a global install found only that way. `pagecheck.js` and `tools/fit/lab.js` load it with `createRequire(import.meta.url)('playwright')`. A scratch script outside `wheel/` is still CommonJS and can `require` it as before; to load the rules from one, use `await import('<path>/src/engine.js')` and take `.default`.
- The built page's script is esbuild's writing, not ours, the screen code included since step 4c: top-level `const` and `let` become `var`, most comments are dropped, a number like 1000 is printed `1e3`, the files come in import order, a name two files both use gets a number in one of them (`CFG2`, `chip2`, `teach2`), and a top-level declaration nothing uses is left out. Because `const` becomes `var`, a constant read too early in a circle of imports is `undefined` in the bundle where the browser loading the source files would throw: keep the rule that only `page.js` runs anything at load. The tests run the source, the page runs the bundle. The page check is what proves the bundle; to prove it harder, run the golden run on the bundle (see the 4a log entry).
- The source is strict mode (every module is), the rules and the screen code alike. The bundle in the page is not, as before. Nothing behaves differently between the two today (no `this`, `arguments`, or write to an undeclared name). Keep it so.
- A field of `state` read with a wrong name is `undefined`, where a wrong variable name was an error the page showed. The test "the screen code keeps everything that changes in one object" is what catches it now: keep it passing, and never build a field's name from pieces (`state['pick' + x]`), which it cannot see.
- A function kept in `state` and called as `state.thing()` would be handed `state` as `this`. No field is called that way today (`state.roll.skip()` and `state.playing.finish()` are calls on what the field holds). Keep it so.
- Three tests read the rules' source text: the `say` block (`engine/words.js`, `export const say = {` to the first `};` at the start of a line, entries at two spaces), the dash check (every file in `ENGINE_FILES`), and `teach.locked()`. Moving `say` or reindenting it breaks the first one loudly.

### Before a public release

`CFG.playtest` goes to false. That takes out Copy run and Reset unlocks. Triston's words: "ensure we take it out before deploying. Like to the public on itch or steam".

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up. The record of each change is in `wheel/DECISIONS.md` and the commit history.

### 2026-12-29, the tutorial is the guided first floor of a real run

Task: build the plan in `TUTORIAL.md` ("The plan from 2026-12-29"), remove hints from normal runs, and (added by Triston while I built) start the tutorial run with one extra chip that the player removes at beat 19.

What I changed:
- `engine.js`: `SAVE_V` 11. `newRun` declares `tutorial: null`. The hint system is gone (`LESSONS`, `moments`, `lesson*`, `LESSON_V`). New tutorial section: `SILAS`, `LINES`, `teach`, `cards`, `WALK_RUN`, `WALK`, `walk`. `P.tut` is `{ offered }`; `settle` drops an older profile's list of seen hints. `PROFILE_V` did not change.
- `page.html`: the `tut` and `hint` state is gone. A guided tap is checked with `E.walk.can`, then runs the normal handler, then `E.walk.after`. `guideCard` draws the two cards. `runRow` has `tutorial`. How to play asks first when a saved run waits. `.sil` max-height 82%.
- `test.js`: the seven tutorial tests became eight. `guide()` is a driver that plays the tutorial run the way the page does.
- `pagecheck.js`: plays the guided floor, then that same run to its end, checks it is logged as a tutorial run and banked, reloads mid-tutorial and resumes, skips the rest, and fails if Silas's panel shows in a run that is not guided.
- `saves/v11.json` from `node saves/make.js`. `tools/fit/lab.js`: took out its use of the removed `RB.LESSONS`.
- Golden run unchanged: normal bot runs do not touch any of this.

The beats as built (step, what is tapped, what is set):
1 bar (Next). 2 Even Money on Red, lands red. 3 hit (Next). 4 Mult and the Sheriff (Next spin). 5 any chip, lands on a miss. 6 Dozen on 1 to 12 and Even Money on Red, lands black 1 to 12. 7 the same two, lands red 1 to 12: Pair, round 1 cleared. 8 pay (Next). 9 cash (Next). 10 Red Bandana, Hire. 11 Cash modifier, Buy, the slot that fires next; Start round 2. 12 chamber (Next). 13 Even Money on Red, lands red: Red Bandana and the modifier work. 14 any chip, lands on a zero. 15 three Even Money on Red, lands red: Stack, round 2 cleared. 16 first Chip bundle, Open. 17 Chip types card (Next), pick any. 18 other Chip bundle, Open, Chip abilities card (Next), pick any. 19 pouch: Remove 1 on Even Money, Sure?; Start round 3. 20 boss strip (Next), Silas's last line (Got it). The boss round is the player's own.

What tripped me up:
- The plan had the Stack (14) before the zero (15) and free spins after. A Stack that hits always clears round 2, so the zero comes first and the Stack ends the round. Plan numbers 14 and 15 are swapped.
- A Mult or Score modifier in beat 11 cleared round 2 on its first spin, so the guided modifier is the Cash one.
- The chip types card overflowed at 640x360 with a tag on every locked row. Locked rows now sit together under one "Unlocked by playing" line.
- The chamber beat's Next button was cut off at 640x360 (see "Things that have bitten").

Where each removed hint's fact is now (the audit):
- hand: start screen "Betting: Each spin you draw 5 chips and place up to 3." and the pouch header. (Second pass: now the plain line of step 6, from `say.drawRule`.)
- char: beat 4; the floor bill; the start screen. boss and each boss rule: beat 20; the boss strip at the table; the floor bill; the shop's boss note.
- chamber: beat 12. box: beat 7. stack: beat 15 and the Stack pill. zero: beat 14. cancel: beat 6. modshelf: beat 11 and the slot picker. cut: beat 19 and the pouch panel. bundle: beat 16.
- sharpshooter: "Once a round: tap a slot to make it fire next." on the slate and the chamber card. quickhand: his line on the start screen and floor bill; the pouch header.
- card: "Tap a Posseman to see what it does." in the shop; "Sell" on his card. movemod: "Move a modifier" button in Your chamber.
- type-*, abilitychip, wild: the two cards (beats 17, 18) and each chip's own card. bounce, magnet: the modifier's card. copycat, twinguns, stranger, squatter: the Posseman's card.
- pocket: the pocket's card. (Corrected in the second pass: the wheel picker marks each zero "can't replace", so this is not a gap.)
- rarity: the tier tag on every card. "Rarer things show up less often, and rarer Possemen cost more" is said nowhere now. Gap.
- lost: the over screen says why. "Your next run starts over from round 1" is said nowhere now. Gap.
- unlocks, challenge: the start screen's unlock list and the over screen's "New unlocks". The one-sentence rule for challenges is gone. Small gap.

What the next person should know:
- Silas's lines `mult`, `cash`, `bundle`, `cut` and `end` are my stand-ins. Triston writes his lines.
- To look at the tutorial: a Playwright script that opens `index.html` on a fresh profile, taps `[data-a=learn]`, then taps the first `.tgo` until `.sil` is gone, with a screenshot each time. About 60 screens. Measure `.sil` scroll and `.gcard` overflow at 640x360, 734x372 and 844x390.
- Docs that still describe the old tutorial and hints: `TUTORIAL.md` ("as built" parts), `HANDOFF.md`, `ARCHITECTURE.md` (the tutorial items), `src/README.md`. I did not touch them.

### 2026-12-29, second pass on the tutorial after QA and the wording review

Task: nine defects from QA (A1 to A9) and the wording reviewer's lines, in the same worktree.

What I changed:
- Wording: every plain line the reviewer listed, in `LINES` and `teach`. Steps 8 and 9 are one beat, so the tutorial is 19 steps. `say.zeroRule` and Wild's text changed for every screen. `say.drawRule` is the first sentence of `say.betRule`, split out so step 6 and the start screen share it. `CHARS.sheriff.brief` is the scoring half of the Sheriff's text; `text` is built from it.
- A1: the pouch beat waits for the player's tap on Your pouch (`own` in `ui`), then the remove taps. The button is the only thing shown under the hidden shop corner (`.shp.wp .under .tgo`).
- A2: `endGuide` (see "What I know").
- A3: the old-run notice sits on a paper note, in the paper's dark red (4.5 to 1 or better), and does not show when the old run had already ended.
- A5: Skip the rest is a 40px target and asks "Sure?" first.
- A6: `panelClear`. The cylinder stays beside the table through the chamber beat and the spin after it, the spot picker included (`show: ['gun']`).
- A7: `CFG.pace.beat`.
- A9: a ledger that would scroll is set tighter (`fitLedger`, `.ledger.tight`). Seven lines now fit at all three phone sizes. Many more would still scroll.

What tripped me up:
- I first tracked the extra chip by id. The pouch's Remove button names whichever plain chip leads its row, not the extra one, so "owed" is a list of bet types and any plain chip of that type pays it.
- After the remove, the pouch stayed open over the shelves and hid Start round. What of yours is open is now put away when the beat moves on.
- A length set on Silas's panel is in the panel's own pixels: divide by the stage scale and by the panel's zoom, and set it again after `fitSil` changes the zoom.
- With the cylinder beside the spot picker at 640x360 the four Even Money spots are 40 to 48 pixels wide. That is the floor. Another column there will not fit. (Third pass: that was already too narrow. See the next entry.)
- My first audit called "a pocket can't replace a zero" a gap. It is on the wheel picker. Check the screen before calling something missing.

What the next person should know:
- `pagecheck.js` now waits for each panel button to be live (third pass; it was a fixed 450ms), checks a double tap, the skip confirm, the skipped pouch size and the old-run notice.
- Silas's lines changed without Triston: `chamber` ("Every slot gets its turn.") as the coordinator asked, `types` ("A new chip type. Mind what it covers.") by my reading of "chip type everywhere", and step 6 shows the old placeholder "Not every chip makes the table." All are placeholders for him to rewrite.

### 2026-12-29, third pass on the tutorial: four defects from QA's re-test

Task: four defects my second pass made, and nothing else.

What I changed:
- The cylinder at the table (`placeScreen` in `page.html`). The spin after the chamber beat kept the cylinder at every size. At 640x360 that left 200px for the score box and the spot picker: the heading ran into the Score and Mult heads and spot words wrapped to five lines. At 734x372 the heading fitted but most of the box was below its edge. Now that beat keeps the cylinder only where `SW>=760`, the width half of the game's own rule for it. Narrower stages get the usual table. 844x390 keeps it: the box is 293px, the heading is clear, spots are 66px.
- A broken tutorial state (`guideOf` in `engine.js`, and a new test). A save with no `extra` threw in `endGuide` and at the remove beat, and the page was left with nothing to tap. See "What I know".
- "Sure?" on a bare tap: one line in the click handler clears How to play's and Remove's along with Skip the rest's.
- The panel's Next: `panelReady()`. It is drawn disabled (the game's dimmed button) for the wait, then lit.
- `pagecheck.js` waits for the live button, and taps each panel button the moment it is live to see that the next panel's button (when the next beat has one) is not ready. No screen text changed, so the reference was not saved again.

Checks: build ok; `test.js` 113 passed, exit 0; golden unchanged; `pagecheck.js` 3249 screens identical, no save; fit matrix 0 failures of 183 at 640x360, 734x372 and 844x390; the two beats looked at in a browser at the three sizes.

What tripped me up:
- I had measured the second pass by "nothing overflows its screen". A box that is too narrow does not overflow the screen: its words wrap and its own content scrolls. Measure the width of the slate and the spots, and look at the shot.
- `CFG.types[t]` is truthy for `t = ['evens']` (the key is turned into a string) and for names like `constructor`. To ask "is this a bet type", use `Object.keys(CFG.types).includes(t)`.
- A check written as `node test.js | tail; echo $?` prints the exit code of `tail`. Run the test on its own line to read its code.

What the next person should know:
- The only pair of beats with a panel button one after the other is the boss beat and Silas's last line. That is where a double tap could have ended the tutorial unread, and where `pagecheck.js` checks the not-ready button without racing a clock.
- A missing `extra` with the extra chip still in the pouch leaves the chip there: nothing owed means nothing taken back. No shipped build wrote such a save.

### 2026-12-29, the readability pass, step 1: the page's source is three files

Task: split `page.html` into its three languages with no change to the built page. An overhaul step: no play change.

What I changed:
- `src/page.html` is the shell only. `src/page.css` is what was between `<style>` and `</style>`. `src/page.js` is what was after the engine in `<script>`. Not a character of either was changed.
- `build.js` joins them (see "What I know"). It stops with an error if one of the three lines is missing from the shell.
- `test.js`: the dash check reads all four source files; the two tests that look for words in the screen code read `page.js`.
- Docs that named `page.html` as the screen code: `src/README.md`, `HANDOFF.md`, `ARCHITECTURE.md` (a status note and one line), `TUTORIAL.md` (two pointers), `studio/README.md`.

Checks: the built `index.html` is byte for byte the one checked in (`cmp`, stamp c15d4ab); `test.js` 113 passed, exit 0; `pagecheck.js` 3249 screens identical, no save.

What tripped me up:
- `{{engine}}` on a line of its own is valid JavaScript (a block in a block), so a formatter rewrites it across five lines and the build no longer finds it. The three join points are comments for that reason. `'{{build}}'` and `'{{silas}}'` are inside strings and `url({{alfa}})` is inside `url()`: a formatter leaves all of those alone.

What the next person should know:
- I did not touch the role files in `.claude/agents/` (`engineer.md` lines 3 and 16, `ui-designer.md` line 3 still say `page.html`). Those are agent settings; the producer or Triston changes them.
- The old review in `ARCHITECTURE.md` (below "Still open") keeps its `page.html:NNN` line numbers. It is a record of the code on 2026-12-15.

### 2026-12-29, the readability pass, step 2: a standard formatter over all the code

Task: Prettier over the code with no change to behaviour, proven. An overhaul step: no play change.

What I changed:
- New at `wheel/`: `package.json` (Prettier 3.10.3 as the only dev dependency, `format` and `format:check`), `package-lock.json`, `.prettierrc.json` (`singleQuote: true`, `printWidth: 100`, nothing else), `.prettierignore`. `node_modules/` is in the repo's `.gitignore`.
- Formatted, by the tool only: `src/engine.js`, `page.js`, `page.css`, `page.html`, `test.js`, `bots.js`, `pagecheck.js`, `probe.js`, `build.js`, `saves/make.js`, and `tools/career.js`, `curve.js`, `one.js`, `fit/lab.js`, `fit/matrix.js`. No line was edited by hand after it.
- `test.js`, before formatting: two checks in "no hints" looked for screen code as a tight string. They now allow spacing. I ran the tests on the unformatted code with the new patterns first (113 passed), so they are the same checks.
- Docs: `src/README.md`, `HANDOFF.md` and `ARCHITECTURE.md` say how to run the formatter.

Checks (the new build is 10efd7c, 591,911 bytes, was 534,723):
- `test.js` 113 passed, exit 0. The golden run recomputed is byte for byte `golden.txt`, which was not saved again.
- `pagecheck.js` 3249 screens identical against the old reference, no save.
- Fit matrix: 0 failures of 183 at seven sizes, and every measurement equal to the one from before.
- Screenshots at 734x372, fixed seed, motion reduced, timers instant: 299 before and 299 after (the offer, all 58 screens of the guided floor with both cards, the rest of that run to its end screen, the start screen, a normal run to its end screen). All 299 match pixel for pixel. Two "before" sets also matched each other, so the comparison is not hiding noise. The "turn your phone" notice (372x734, touch) matches too.
- Beyond what was asked: each of the 13 scripts parses to the same program as before, comments included (acorn, positions and how a literal is typed left out); the browser reads the same 621 style rules and the same page elements from both builds; `curve.js`, `career.js`, `one.js` and `bots.js` print the same output on the same seed. `probe.js` was not run (20 minutes); it parses to the same program.

What tripped me up:
- The browser keeps a style value that uses `var()` exactly as typed, so the formatted rules did not compare equal as text until spacing beside commas, `*` and `/` and a leading `0.` were evened out on both sides.
- The build stamp is on the start screen. Any before and after picture of it differs unless the stamp's text is replaced first.
- I ran `node saves/make.js` while `pagecheck.js` was running. It wrote the same bytes and the page check does not read saves, but it broke the rule about not touching `src/` during a check.

What the next person should know:
- The scripts I used are in the scratch folder of this session and are not in the repo: `shots.js` (the screenshots), `cmpshots.py` (pixel compare), `astcmp.js` (same program?), `domcmp.js` (same style rules and elements?). Steps 3 and 4 will want the first two again; they are short and easy to rewrite from this entry.
- What the formatter could not help: 173 lines of `page.js` and 238 of `engine.js` are still over 100 characters. Nearly all are long comments and long strings of HTML or SVG, which a formatter never breaks. 23 lines of `page.js` and 7 of `engine.js` are still over 200.
- The ship skill does not run `npm run format:check` yet. Until it does, unformatted code can ship.

### 2026-12-29, the readability pass, step 3: the short names are spelled out

Task: rename every variable, parameter and helper a newcomer cannot read (`R`, `P`, `C`, `E`, `n`, `b`, `k`, `res`, `me`...) to whole words in the game's own language, with no change to play, to any screen, to the save or to the logs. Three parts, one local commit each, the gate after each.

What I changed:

- Part 1, `engine.js`: 794 names. Part 2, `page.js`: 637 names, 13 trailing comments moved to their own line above the declaration, and the outside readers of the page's variables (`pagecheck.js`, `tools/fit/lab.js`) and 14 source-text tests updated. Part 3, the rest (`test.js`, `bots.js`, `probe.js`, `pagecheck.js`, `build.js`, `saves/make.js`, `tools/`): 1189 names. Comments that named a renamed variable were rewritten to match.
- The glossary is "Names" in `wheel/src/README.md`.
- Nothing that is data was renamed: run and profile fields, `CFG` keys, table ids and fields, log keys, `data-a` values, CSS classes, element ids, the engine's exported names. `SAVE_V` is still 11. `golden.txt`, `page_ref.txt` and `saves/v11.json` were not re-saved and did not change. The built page of part 3 is byte-identical to part 2's (same stamp).

How it was done, for whoever does this again:

- Not find-and-replace. A script parsed each file, found every declaration and all its uses by scope, and spliced the new name in at each position. A shorthand property (`{ R }`) became `{ R: run }` so no property key changed. It refused any rename that would capture or be captured by another name, and reported new shadowing.
- A second, independent script (a different parser) then proved the before and after files are the same program apart from variable names: every identifier resolves to the same declaration, every property name, string and number is unchanged. It was shown able to fail by planting a wrong variable and a wrong property.
- The scripts were scratch files and are not in the repo. The idea is what matters: rename by scope, then prove sameness with a second tool.

What tripped me up:

- The first page check of part 2 failed: `R is not defined`. Four `page.evaluate` functions in `pagecheck.js` read the page's `R`, and my scope check missed them because `pagecheck.js` has its own `R` declared around them. See "Things that have bitten". I wrote a check for it (every browser-side function, every free name) and it is clean now.
- The test "bots only act through player actions" searches `bots.js` and `probe.js` for `R.something =`. With `R` renamed to `run` it would have passed while checking nothing. Its two patterns now say `run.`, and I showed they still catch a planted write and a planted push.
- 14 tests look for a piece of `page.js` text (`E.offerText(o)` and the like). Each was updated in the same commit as the rename it follows.
- Duplicate keys in a JavaScript object literal: the later one wins silently. My per-line rename list had one, and a name I had corrected came back.

What the next person should know:

- Docs outside `src/README.md` and this notebook still use the old short names in places (`ARCHITECTURE.md`, `HANDOFF.md`, `DECISIONS.md`, and the QA tester's notebook, which says the page's `R` and `P` can be read inside `page.evaluate`; they are `run` and `profile` now). I did not edit them. Told the producer.
- Left for step 4 (structure): the long functions (`ballHTML`, `wheelSVG`, `playTally`, `animate`, the click handler), block comments that trail a closing brace in `page.js` and now sit oddly after formatting, redundant `type: type` properties left by the rename, and the cryptic CSS class names (`.sil`, `.scr`, `.ovl`, `.cyl`, `.pm`...), which are read by `pagecheck.js`, the fit tools and QA's scripts as well as by `page.js`.
- Checks: tests 113 passed after each part; golden run unchanged; page check 3249 screens identical after each part; format clean; fit matrix 0 failures of 183 at seven sizes with every measurement equal to before; 262 screenshots at 734x372 and 262 at 640x360 pixel-identical to the build before; a run saved by either build resumes and plays to its end in the other with the same screens and the same banked profile, and the save has the same 138 key paths.

### 2026-12-29, the readability pass, step 4a: the rules are standard modules

Task: `engine.js` (3,731 lines) becomes a folder of ES modules, one per topic, bundled for the page by a pinned esbuild; no play change; the screen code untouched. Triston chose standard modules over joined files.

What I changed, in two local commits:

- `402f619`: every script is an ES module. `"type": "module"` in `package.json`; `require`, `module.exports`, `__dirname` and `require.main === module` became `import`, `export`, `import.meta.dirname` and `import.meta.main` in `test.js`, `bots.js`, `probe.js`, `pagecheck.js`, `build.js`, `saves/make.js` and the five tools. `engine.js` was still one file. The built page was byte-identical (c2a4e63).
- `a21deae`: the split. `engine.js` is the front door and `engine/` has 19 files: config, basics, profile, run, bets, landing, abilities, bosses, characters, posse, chamber, placing, combos, scoring, spin, shop, words, lessons, tutorial. Each is one unbroken slice of the old file, in the old order. `build.js` bundles with esbuild 0.28.2. The build is b35d844, 589,922 bytes (was 623,415).
- Then docs, and one change to `test.js`: the stale-build check moved to the very end, after the golden run, so a checkout with no install still runs every other check.

The calls I made:

- ES modules for the whole package, not CommonJS scripts that `require` an ES module. One rule ("this package is ES modules") is less to explain than two module systems and Node's rules for mixing them. The cost is the `createRequire` line for Playwright.
- `engine.js` stayed as the door, with the folder beside it, so no import path in any script changed.
- The door is `export default { ... }`, a plain object, because a module's own namespace lists its names in alphabetical order and cannot be added to; the page and the tests have always had a plain object in a set order.
- esbuild's `globalName: 'RB'` plus a footer `RB = RB.default;`. So `RB` is a `var` now, where it was a `const`.
- The tutorial is two files (its words, and its beats and driver) because one would be 720 lines.
- `engines: node >= 22.18` in `package.json`, for `import.meta.main`.

How it was done, for whoever splits `page.js`:

- Not by hand. A script parsed the old file, took each top-level statement's text with the comments above it and after it on its line, took two spaces of indent off (not inside a multi-line template literal), wrote it to its module, worked out from the scopes who reads what, and wrote the `import` and `export` lines from that. Prettier then formatted.
- A second script with a different parser proved it: each of the 178 declarations is in exactly one module, its parsed code is equal, and its tokens and comments are equal in order. It lists what differs: nine comment lines that said "below", "above" or "this section" and now name the file. It was shown to fail on a changed number, a changed string, a declaration planted twice, one removed, and the door's list reordered.
- Both scripts were scratch files (`gen.js`, `moved.js`) and are not in the repo.

What tripped me up:

- esbuild writes the path of each file in a comment, relative to where the build is run from. Set `absWorkingDir` or the stamp depends on the folder you typed the command in.
- The test for a `say` entry written twice finds the block by its indent. The block lost two spaces of indent in the move, so the test's three patterns changed with it.
- The no-install run of `test.js` stopped at the stale-build check with the golden run still to come. Moved that check last.
- I first wrote "This file and tutorial.js only: holds the words". Read a changed comment aloud.

Checks: 113 tests; golden run byte-identical from the source and from the bundled rules taken out of the built page; page check 3249 screens identical, no save; format clean; fit matrix 0 failures of 183 at seven sizes, every measurement equal; `RB` has the same 115 names in the same order and `CFG` and each of the 22 tables and values written out in full are equal; 299 screenshots at 734x372 and 262 at 640x360 pixel-identical to c2a4e63; a run saved by either build plays to its end in the other with the same screens and the same banked profile; `bots.js`, `curve.js`, `career.js`, `one.js` print the same output on a seed; a fresh clone with no install runs the bots, the tools and the tests (failing only the build check, with the line that says what to run), and after `npm ci` builds the committed page byte for byte.

What the next person should know:

- For 4b and 4c. `page.js` is a classic script in the same `<script>` as the bundle and is not strict; a module is. When it becomes modules the bundle's entry becomes the page, `globalName` and the footer go, and everything read from outside by name (`run`, `profile`, `stageWidth`, `stageHeight`, `RB`, in `pagecheck.js`, `tools/fit/lab.js` and QA's scripts) has to be put on `window` on purpose or those scripts changed. `page.js` has many reassigned top-level variables: a module cannot assign another module's variable, which is why 4b (one state object) comes first. The rules had exactly one, `random`.
- Seen and left: `pagecheck.js`'s and `README.md`'s descriptions still mention hints; `KINDS` and `RARITIES` are functions with constant-style names; `chip` and `pocket` in `basics.js` are makers named like the things they make; `SHARES`, `TIMES` and `PARTS` live in `bosses.js` but are words used by `words.js` and `posse.js`; `kindSay` and `kindLine` are words that live in `shop.js`; the long functions (`scoreAt`, `spin`, `walk.beat`) are as long as they were; there is no `npm test` or `npm run build`.
- Not mine to edit and now out of date: `.claude/agents/engineer.md` (rules "go in `engine.js`"; "`npm install` once"), `.claude/skills/ship/SKILL.md` ("The game itself needs no install; only the formatter does": the build needs it too), `.claude/agents/qa-tester.md` and QA's notebook (`require('./src/build.js').make().html` is now an `import`, and needs the install), and `DECISIONS.md` has no entry for this step yet.

### 2026-12-29, the readability pass, step 4b: the screen code's variables are one state object

Task: every top-level `let` of `page.js` that is given a new value becomes a field of one object; a deliberate handle on `window` for the tools; a clearer `node test.js` with no install; no play change. Local commits `eccd110` (the object, the handle, the tools, the tests), `2b73728` (the test message), then docs.

What I changed:

- `page.js`: `const state = { ... }` after `BUILD`, 47 fields in seven groups: the game's data (12: `run`, `runId`, `started`, `buys`, `lastPlaced`, `profile`, `fresh`, `held`, `oldSave`, `database`, `saving`, `dirty`), what is open or picked (11: `selected`, `pickChar`, `pickChallenge`, `buying`, `own`, `card`, `moving`, `posseOpen`, `chamberOpen`, `bossOpen`, `outcomeRow`), buttons tapped once (6: `selling`, `posseSell`, `howAsk`, `skipAsk`, `dropAsk`, `resetAsk`), what is playing (8: `roll`, `timer`, `tally`, `playing`, `turned`, `beatKey`, `beatAt`, `readyTimer`), what the last draw showed (4: `overlayKey`, `cardWas`, `screenKey`, `selWas`), the stage and things drawn once (4: `stageWidth`, `stageHeight`, `SCENE`, `silasCount`), the fault finder (2: `DEBUG`, `debugTap`). One flat object, field names unchanged. All 47 top-level `let`s were reassigned somewhere, so all 47 moved; the 63 top-level `const`s stayed.
- `window.wheelTools` under it (see "What I know"). `pagecheck.js` and `tools/fit/lab.js` read through it; they and `tools/fit/matrix.js` take `#app` from the document, not from the page's `app`.
- `test.js`: two source-text checks follow (`state.run.`), one new check guards the object, and the no-install message. 114 checks.
- Docs: `src/README.md` ("The screen code's state"), `ARCHITECTURE.md` (status, step 12).

The calls I made:

- The name `state`, and one flat object: seven groups of comments read better than `state.open.card`, and flat keeps every field name what it was.
- `wheelTools.run` and `.profile` are copies, not the live objects, so a script cannot change the game by writing to what it read. Not frozen: `rules.walk.on(run)` may put a broken tutorial state right in place, and would throw on a frozen copy once the rules are strict.
- `wheelTools.rules` is the live rules object, because the page check and QA change `CFG` and call `setRandom` on purpose.
- `wheelTools.useProfile(profile)`: the page check used to assign the page's `profile` to unlock everything. Doing that through storage and a reload would reset the seed and change `page_ref.txt`, so the handle has this one named way in. It only sets `state.profile`, as the assignment did.
- A new test for the object. It was not asked for; it is what stops a top-level `let` or a misspelt field coming back before 4c.

How it was done, for whoever does this again:

- A script (Babel) found every top-level `let`, and by binding every read and write of it, and spliced `state.` in at each position; a shorthand property (`{ runId }`) became `{ runId: state.runId }` so no saved key changed; the `let` statements were cut. It refused to run if `state` was already a name anywhere, and flagged a variable called as a function, a write through a pattern, or a `let` read inside another's starting value (none). 665 reads and writes, 8 shorthands, 27 statements cut. The block of fields and their comments I wrote by hand, from a list of who sets and reads each one.
- A second script (acorn and eslint-scope) proved it: it rewrites the OLD program the same way by binding and requires it to equal the NEW one statement for statement with the object and the handle set aside; checks the fields are the old variables with the old starting values; lists names that resolve to nothing and any write to one; lists comments in one file and not the other. It failed on all seven planted changes (a wrong field, a local wrongly rewritten, a changed starting value, a `let` left, a write to an undeclared name, a missed read, a changed string).
- Scratch scripts, not in the repo: `tostate.js`, `same.js`, `pagefree.js` (what each browser-side function reads from the page), `shots5.js`, `cross5.js`, `real7.js`.

What tripped me up:

- `[data-a=boss]` is drawn only in the final boss's round (round 24). A plain player on targets of 1 loses round 3 with a score of 0. To reach it, set the targets to 0.
- Motion on, real timers: a picture taken 250ms after the tally ended caught a pop half way and the panel's button before its timer. Wait for the panel's button to be ready and another 1.5 seconds. Even then two runs of the SAME build differed in 4 of 96 pictures by 2 to 11 pixels (the edge of the pulsing ring). Run each build twice so the noise is known before comparing.
- My first screenshot script read `run` from the page to name a tutorial beat. The new page has no `run`. A script meant for both builds reads the saved run from storage (`rb-run`).
- `node bots.js --golden` is not a flag: it starts a long default run. The golden run is `(await import('./bots.js')).golden()`.

Checks: build bafa629 (599,718 bytes, was 589,922). `test.js` 114 passed, exit 0. Format clean. Golden run recomputed equal to `golden.txt`, not saved. `pagecheck.js` 3249 screens identical, no save. Fit matrix 0 failures of 183 at seven sizes, every measurement equal (old tools on the old page, new on the new). Same program: 142 of 142 statements equal. No top-level `let` or `var` left; no write to an undeclared name; the page run as strict code plays the whole screenshot script with no error and the same 490 pictures. Screenshots against b35d844: 490 at 734x372 and 493 at 640x360, all pixel-identical, with `act` 3, `boss` 2 and 4, `back` 9, `movecancel` 19, `orow` 60 taps among them. Saves cross both ways at five phases: 100 checks. Real timers: 96 steps, saved run, profile and words equal in all four runs; the two runs of the new build and one of the old are byte-identical in all 96 pictures.

What the next person should know (4c):

- `page.js` becomes modules by making it the bundle's entry (it imports `./engine.js`; `globalName` and the footer go from `build.js`). A module is strict: the strict run above says the page is ready for that. `wheelTools.rules` is already what the tools use, so `RB` can go; QA's own scripts that say `RB.` need a line.
- Natural files, by the outline of top-level declarations (lines are rough): state and the handle 140; saving and loading (`runRow`, `save`, `keep`, `pickUp`, `copyRun`, `bankRun`, the two load blocks) 230; small shared pieces (colours, `formatNumber`, `pocketTile`, rarity tags, `posseRow`, `posseCard`, `chipRow`) 260; the cylinder (`cylinderHTML`, `miniCylinder`, `chamberLine`, `modLegend`) 200; the wheel (`wheelSVG`) 310; the saloon (`sceneSVG`, `silasSVG`) 500; the betting screen 560; the shop 640; the result and its tally (`ballHTML`, `playTally`) 560; the roll (`animate`, `rollScreen`) 240; start, floor and end screens 290; the tutorial's panel 260; the stage and the fault finder (`fit`, `refit`, `debugShow`) 150; `topStrip`, `view`, `render` 175; the tap handler 290.
- Shared by many: `state` (75 of the 144 top-level statements use it), `engine`/`CFG`/`app` (82), `formatNumber` (10), `cylinderHTML`, `kindColor`/`modColor`, `pocketKinds`, `guiding`/`ui` (8 each), the rarity tags (7), `chipColor` (6), `render`, `save` and `posseRow` (5 each).
- Order I would split in: first the entry change alone, with `page.js` still one file (one commit, proven). Then the leaves that draw and touch little state: the saloon, the wheel, the cylinder, the small pieces. Then saving, the stage. Then one screen at a time. `render` and the tap handler last: they import everything, and screens reach `render` only through `animate`, `refit` and the handler, so the circle is small.
- Seen and left: `plus` and `capitalize` in `page.js` are used by nothing; (the old review's "`timer` is set and never cleared" is no longer true: `animate()` clears it); `SCENE` and `DEBUG` are fields with constant-style names; `pagecheck.js`'s and the README's descriptions still mention hints and 390x844; the block comments that trail a closing brace.
- Not mine to edit and now out of date: QA's notebook ("Inside `page.evaluate` the page's own `run`, `profile` and `RB` can be read by name"; 113 checks; the fit lab now asks an old page for `wheelTools`; the no-install finding is fixed), `HANDOFF.md` (113 checks; "the screen code is steps 4b and 4c"), the `ship` skill (it could say what `node test.js` prints with no install), `.claude/agents/engineer.md` (nothing says a changing variable of the screen code is a field of `state`), and `DECISIONS.md` has no entry for this step.

### 2026-12-30, the readability pass, step 4c: the screen code is standard modules

Task: `page.js` (4,578 lines, one classic script) becomes ES modules, one file per screen or job, with the built page one bundled script; no play change; everything that runs at load in the same order. Local commits: `da1aeac` (the entry change alone), `917966a`, `04ea0bc`, `c90471f`, `6809ffa` (the split, in four groups), `240a0cd` (two unused helpers out), then docs.

What I changed:

- `page.js` is the entry: imports, then the 21 statements that run when the page opens, in their old order. `screen/` has 15 files: state, saving, pieces, cylinder, wheel, saloon, betting, shopping, result, roll, screens, guide, stage, render, taps. The longest is `result.js`, 593 lines.
- `build.js` bundles from `page.js`; `page.html` has one join line, `/*{{script}}*/`. `globalName` and the `RB = RB.default` footer are gone, and so is the global `RB`.
- `test.js`: `SCREEN_FILES` and `screenSource()`; the dash check, the two checks that look for words in the screen code, and the check on the state object read all 16 files. That last check now fails on a top-level `let` in any file (`export let` too) and wants exactly one `const state = {`.
- Docs: `src/README.md` (the file table, the module rules, the state section), `ARCHITECTURE.md` (status, step 12 done), `HANDOFF.md` ("Where things are" and step 1 of shipping), `tools/README.md` (a section on reading the page from a script), one comment in `engine.js` and the header of `build.js`.

The calls I made:

- The entry stayed `src/page.js` with the folder `src/screen/` beside it, the same shape as `engine.js` and `engine/`.
- The tap handler got a name (`handleTap`, an arrow function as before) so it could have its own file. Every other statement that runs at load is in `page.js` as it was.
- `window.wheelTools` is set in `page.js` (it runs at load), not in `state.js`.
- Files that share a topic with a rules file have another name, so no two files in the source are called the same: `shopping.js`, `guide.js`, `cylinder.js`, `roll.js`, `saving.js`.
- `pickOk` went to `cylinder.js`, beside its only caller, which leaves one circle of imports where there would have been two. `fitNames` went to `pieces.js` (it is for every screen's posters). `calm` and `teach` stayed with `state`.
- `RB` went: nothing in the repo read it.
- Seven statements of `page.js` got a one-line comment, because the comment that used to explain each sat above a declaration and went with it.

How it was done, for whoever does this again:

- The same way as 4a. A script (Babel) took each top-level statement's text with the comments above it and after it on its line, sent each declaration to the file a plan names, put `export` on what another file uses, and wrote the imports from who reads what. It can write any stage of the split (some files out, the rest still in `page.js`), which is how each of the four commits was made and checked.
- A second script (acorn) proved it against the `page.js` of `b2eac2e`: every declaration in exactly one file with the same code, tokens and comments; the 21 load statements the same code in the same order; no top-level statement in `screen/` that is not an import or a declaration; every import exported and used; no unused export; the circles; every name read across files at load. It was shown to fail on a planted listener and a planted early read.
- A third (`esmorder.js`) loads the source files in a browser with no bundle, each file imported first and alone, then the rest shuffled: it catches a file that does something at load, and a circle read too early.
- Each stage's page check ran on a copy of the tree in the scratch folder, so the worktree could be edited meanwhile. Before committing I checked the worktree's built page was byte for byte the copy's.
- Scratch scripts, not in the repo: `gen6.js`, `plan6.js`, `heads6.js`, `fixes6.js`, `moved6.js`, `esmorder.js`, `tmut6.js`, `shots6.js`, `cross6.js`, `aimed8.js`, `startup9.js`.

What tripped me up:

- The check on the state object read `./screen/state.js` in an import line as a field called `js`. The pattern now skips it.
- A comment about `fitShop` had sat above `fitLedger` for a long time. In one file nobody noticed; with the two functions in different files it would have described the wrong one. Read the comment above each declaration after a move.
- esbuild leaves out a top-level declaration nothing uses, so removing `plus` and `capitalize` did not change the built page by a byte. The stamp is no proof that source was not touched.
- My start-up comparison first failed on things that differ by design: the build's stamp inside the logged row and on the fault finder's strip, and the row's `updated` time. Mask them before comparing two builds.

Checks: build e055a95 (563,240 bytes, was 599,718). 114 tests, exit 0. Format clean. Golden run recomputed equal, not saved. Page check 3249 screens identical, no save, after each of the five code commits. Fit matrix 0 failures of 183 at seven sizes, measurements equal. Moved check: 124 names identical, 3 with only the comments above differing, 2 taken out; 21 of 21 load statements. 46 unbundled page loads, 0 failed. 15 planted changes caught by the source-reading tests. Screenshots against bafa629: 490 at 734x372 and 493 at 640x360, all pixel-identical, same taps (`act` 3, `boss` 2 and 4, `back` 9, `movecancel` 19, `orow` 60). Saves cross both ways at five phases: 100 checks. Start-up: 24 cases the same. Real timers, aimed: 16 records equal in two runs of each build, pictures byte-identical, times within 8ms. Real timers, a general play (13 spins, part of the tutorial, 4 shop visits): 96 steps with the same saved run, profile and words, and 96 pictures byte-identical. Fresh copy with nothing installed: the build refuses in one line, the tests print 113 passed and one line for the check that could not run, exit 1; after `npm ci` the build is the committed page byte for byte.

- A screenshot of a tutorial beat that lights the Spin button is not a settled picture: the button pulses for ever (`tgo`, 1.2s), so two runs of the same build can differ there by 2 parts in 255. One run of the old build against the new showed two such pictures; a second run of the old build differed from the first in the same two and matched the new build in all 96. Run the old build twice before reading a difference as real.

What the next person should know:

- The rule that only `page.js` runs anything at load is kept by habit and by my scratch checker, not by a test in the repo. A test for it would be worth having (a top-level line in `screen/` that starts with anything but `import`, `export`, `const`, `function` or a comment).
- The built page is no longer something to read: the screen code in it has lost its comments and some names carry a number (`CFG2`, `teach2`, `keep2`). Read the source.
- Seen and left: the long functions (`sceneSVG` 447 lines, `wheelSVG` 277, `ballHTML` 265, `handleTap` 285, `playTally` 189, `animate` 154, `startScreen` 122); three comments that sit above a neighbour of what they describe, in the same file (`rangeText` carries `outcomeBox`'s, `WHEEL_RADIUS` carries `wheelSVG`'s, `pickUp` carries `keep`'s); `render()` calls every fit function on every draw, whichever screen is up; `debugShow` has no comment of its own; `SCENE` and `DEBUG` are fields with constant-style names; `pagecheck.js`'s and the README's descriptions of the page check still mention hints and 390x844; `HANDOFF.md` "Next, in order" item 5 still says the screen code is steps 4b and 4c.
- Not mine to edit and now out of date: `.claude/agents/engineer.md` ("The screen is three files"; where a new screen function goes; nothing says only `page.js` runs at load), `.claude/agents/ui-designer.md` and `.claude/agents/qa-tester.md` if they name `page.js` as the screen code, the `ship` skill (no mention that the build is one bundle from `page.js`), QA's notebook (`RB.CFG`, `RB.POSSE`, `RB.setRandom` in four places are `wheelTools.rules.` now; the static proof "the page outside the rules byte for byte" no longer applies, since the screen code is bundled too), and `DECISIONS.md` has no entry for this step.

### 2026-12-30, the gate fails on a name that is used but not declared or imported

Task: close the hole QA found on step 4c. With `copyRun` deleted from the import in `screen/taps.js`, the build, the 114 tests and the page check all passed and the page threw on that tap. Tooling only; no file of the game changed. Local commit `cc46332`, then this notebook.

What I changed:

- `wheel/package.json` and the lock file: ESLint 10.17.0, exact, the third dev dependency; a `lint` script (`eslint .`); the description.
- `wheel/eslint.config.js`, new: `no-undef` as an error over every `.js` file under `wheel/`, a 12-line local rule for an import nothing uses, and the lists of names (see "The checks").
- `src/test.js`: one more check, second to last, which runs ESLint in the same process through its API. The no-install message now names both checks that could not run, in one line. 115 checks.
- Docs: `src/README.md` (the file list, the gate line, Installing, a new paragraph "Undeclared names"), `CODE_GUIDE.md` (three tools, the `node test.js` row), `HANDOFF.md` (How to work, step 5 of shipping).

The calls I made:

- The check is inside `node test.js`, not a fifth gate step. The gate stays four commands, so the hole is closed for anyone who runs the tests, whether or not the ship skill and the role files are updated. And it cannot use the wrong ESLint: `import('eslint')` only finds the one `npm ci` put in `wheel/node_modules`, where `npm run lint` takes whatever `eslint` is on the path (see below).
- The globals are listed by hand and not taken from a package of browser globals. That would have been a fourth dependency, and the full browser list has hundreds of everyday names that would hide a mistyped variable.
- Code inside `page.evaluate` runs in the browser. ESLint cannot be told about one function, only about a file, so the six names those functions use are allowed in the whole of `pagecheck.js` and `tools/fit/*.js`. I checked that every one of the 86 uses is inside a function handed to `evaluate`, `addInitScript` or `waitForFunction`.
- Unused imports: ESLint's own `no-unused-vars` cannot look at imports only. Over all variables it finds five, none an import: `cleared` in `screen/shopping.js:435`, and `man`, `num`, `spins`, `scored` in `test.js` (lines 64, 172, 2681, 3377 on main). Turning it on would have meant editing game code, so the imports-only half is a small rule in the config. There were no unused imports.

What tripped me up:

- This container has an ESLint 10.1.0 and a Prettier on the path (`/opt/node22/bin`). In a fresh clone with nothing installed `npm run lint` used that one and passed, and `npm run format:check` used that Prettier and listed two files. On a path without them, `npm run lint` says "sh: 1: eslint: not found", exit 127. Before judging either command in a fresh clone, run `npm ci`.
- Deleting an import changes the built page: esbuild leaves out what nothing imports, so `copyRun` went from the bundle and the stamp changed (f69966c). After planting a fault and restoring it, build again and `cmp` before committing.
- A missing import in the rules usually fails an earlier rule check first (a `ReferenceError` with the file and line), because `test.js` stops at the first failure. The ESLint check is the one that matters for the screen code, which the tests never run.

Checks: lint clean on the real code, 48 files, 0.8 seconds (`npm run lint`), 0.7 inside the tests. Planted and caught, each with file, line and name: `copyRun` out of the import in `screen/taps.js` (38:5); `totalVaule` for `totalValue` inside `playTally` in `screen/result.js` (536:5); `slotRoom` out of the import in `engine/shop.js` (170:16 and 175:55); an import nothing uses in `screen/wheel.js`; `document` and `process` in a rules file; `process` and `wheelTools` in a screen file. Format clean. Build e055a95, byte for byte main's page. `test.js` 115 passed, exit 0, 22 seconds. Page check 3249 screens identical, no save. A fresh clone: before `npm ci`, 113 passed and the one line, exit 1; after, all green and the same page.

What the next person should know:

- When ESLint says a name is not defined and the name is the browser's or Node's, add it to its list in `eslint.config.js`. Do not add an inline `/* global */` comment to a file of the game.
- What ESLint cannot see: a function handed to `page.evaluate` that reads a variable of the Node script around it (it resolves, and is `undefined` or an error in the page); a `state.` field with a wrong name (the state test catches that); a property with a wrong name (`engine.sya`).
- Seen and left: the five unused variables above; `ARCHITECTURE.md` "What must remain true" has no line for this check; `DECISIONS.md` has no entry.
- Not mine to edit and now out of date: `.claude/skills/ship/SKILL.md` step 0 and `.claude/agents/engineer.md` step 0 (they name two tools; the lines are in my report), QA's notebook (114 checks; "It does NOT catch a name a screen file uses without importing it").

