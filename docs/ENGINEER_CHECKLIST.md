# Dead Man's Wheel v188: acceptance checklist for full sign-off

Read-only pass. Nothing under `src`, `tests`, `sim`, `release` or the built file was changed. Scratch work and probe scripts are in `/tmp/p/rr2/`.

**Read this first.** The source changed under me while I was reviewing. Between 14:34 and 14:39 the built file changed twice and the backups moved to `archive/`, all still labelled v188. I reviewed a frozen copy taken at 14:39 (`/tmp/p/rr2/snap`, built as `/tmp/p/rr2/built2.html`). That copy already has some leftovers removed and some bot actions moved into game code, and its bot output no longer matches the saved reference (work in progress, not yet re-saved). Three different builds carried the name "v188" in five minutes. That is item 1 on the list.

**Short answer.** No reservations is a higher bar than "safe for itch", and the code is not there yet. The gap is 21 required items: 11 small, 3 small to medium, 5 medium, 2 large. The five structural items you asked about (17 to 21) are on the required list: two large, two medium, one small to medium. My reasons are in section 3.

## 1. Verification of the claimed changes

| Claim | Result | Evidence |
|---|---|---|
| Switch replay keeps the live random position, with a test | Confirmed | `16-spin-resolve.js` `switchFlip` saves `liveRng` and restores it. `tests/switchtest.js` passes: first try 6,5,9,9,1, replay 5,12,1,11,6. |
| Heat forecast shares `grudgeX()` and `heatSpinCap()` | Confirmed as worded, but the forecast is still a second copy of the formula and still disagrees | My probe (`heatfc.js`): on the nudge screen, 434 of 1,935 forecasts differ from the Heat then applied. Main cause: the forecast ignores a brag once the ball is out (forecast 31, real 51). The Heat bar preview in `20-walkthrough-render.js:331` adds the Magnet without `grudgeX()`. |
| `upgradeRun` drops unknown relics and shop items | Confirmed | `06-save-log.js:36-42`; fixtures `run_v2_unknown_relic`, `run_v1_shop_unknown_items` pass. |
| Progress has `META_UPGRADES`, unreadable progress kept aside | Confirmed | `04-progress.js:24-37`; `meta_future_v7` passes. |
| `tests/saves.js` shop step and rule handling fixed | Confirmed | It now walks the three shop tabs, starts the next night, and bets around house rules instead of deleting them. 10 of 10 pass. It still never buys anything. |
| About 30 more tunables in CFG; repeated sentences rewired | Mostly confirmed | `start`, `brag`, `lucky`, `sleight` blocks exist. Still typed: see section 2, item 5. |
| `tests/typed.js` allowlist fails on new typed numbers | Confirmed, with a hole | Passes (88 lines). But about 14 of the 88 allowed lines are balance numbers that were waved through as "fixed facts". |
| `run.sh` detects build failure and smoke crash; new checks | Confirmed by reading | Build failure exits at once; smoke needs "page errors []". `release_check.py` says it plays a spin. It does not: it only clicks opening screens. |
| Three mislabelled `reportErr` sites reverted | Confirmed | `05-classes-tools.js`, `10-audio.js`, `17-shop-flow.js:rollShop` are plain storage catches again. |
| Bots skip drawing, identical results | Confirmed, independently | I ran the bots with and without the draw stub on two start relics, 12 runs each: byte-identical, 2.5 times faster. |
| Buy-again within the nightly limit | Confirmed, one exploit found | Limits, rising price, free tools and Heavy Hands all behave. One-of-a-kind relics can be doubled (section 2, item 1). |
| "Still not done" list | Confirmed | 151 `has` and 94 `cnt` checks; 48 inside `resolve()`; `receipt()` still empties `G.relics`, `G.heat`, `G.spec`; 92 night-number comparisons. In my snapshot `HONEST_WIN`, `cut`, `gross`, `applyKit` and old bot files are already gone. |

## 2. New problems since v186

1. **A one-of-a-kind relic can be owned twice.** The shop offers one, you get the same relic from the peddler's trade, and the shop copy is still for sale. Reproduced through the real functions (`uniq.js`): "traded for Tin Star then bought the shop copy: copies 2, paid 105". `buyRelic` never asks whether you already own a unique. The buy-again change did not create this, but it removed the last thing hiding it and nothing tests it.
2. **A save naming a house rule or boss rule the game no longer has crashes Continue.** Same class of bug as the relic one you fixed, one table over. My damaged-save probe (`hostile.js`): 9 of 26 cases throw, including unknown house rule, unknown boss rule, shop with no tools list, and a nudge save with no ball. The first update that renames a house rule will hit this.
3. **One version name, several builds.** See the note at the top. A bug report that says "v188" cannot be traced to a build.
4. **The buy-again feature has no test.** No check in the gate buys anything except the Grinder bot. I wrote a probe (`shopprobe.js`) and the behaviour is right today: relic price 35, then 70, then refused at the limit; tricks 10, 15, refused; free tools do not count against the limit; Heavy Hands gives two uses per purchase; Hardware gives three buys. Nothing keeps it right.
5. **Settings move is incomplete, and the allowlist hides part of it.** Still typed in code and text: Consolation Prize 3 misses, Encore streak 3, Spread Thin 3 bets and its 15 chip floor, class kit chips 25 and 40, House phases at 66% and 33%, Sore Loser cap `Math.min(G.lstreak, 5)` beside `RV.sorecap`, "Silas is watching" at `heat >= 50` in four places beside `HEAT.watch`, Heat tier marks 25 and 50, "/100" twice, `ha >= 100`. The header of `02-settings.js` still says every tunable lives there.
6. **Buy-again changes balance and the reference was re-saved.** Two copies of one relic on night 1 is now possible. That is the owner's design call, but the balance figures from before 14:30 no longer describe the game.
7. **Small.** A free tool's card says "Bought 1 tonight". Saving can fail without telling the player (`saveGame` ignores the result of `store.set`). Only 38 of the 102 fields a run ends up with are declared in `freshRun()`.

Not a problem: saves made mid-shop. I saved and reloaded before every single action (bets, spins, nudges, fines, every purchase, restock) across 8 seeded runs, one per class, and each run matched its never-saved twin exactly (`rt.js`). Largest save: 15 KB.

## 3. The checklist

Sizes: small is under half a day, medium is one to two days, large is several days. Every item can ship alone. The order matters: items 1 to 6 build the safety net that makes the large items provable.

### Required for sign-off

**Safety net first**

**1. One version name means one build.** (small)
- Do: the build stamps a short fingerprint of its own contents beside the version. Show it on the settings screen and send it with run reports. `ship.sh` refuses to ship if that version name already exists in `archive/` with a different fingerprint.
- Why: a paying player's bug report must point at exactly one file.
- Done when: building twice from the same source gives the same fingerprint; changing one character changes it; `ship.sh` run twice with a source change and no version bump prints "NOT SHIPPED".

**2. Reference changes must be explained.** (small)
- Do: add `tests/REFERENCE_LOG.md`. Each line: date, version, fingerprint of `golden_ref.txt`, one sentence saying what gameplay changed and why. The gate fails if the current reference's fingerprint is not the last line.
- Why: `NEWREF=1` today accepts any change silently. That is how an accidental gameplay change gets blessed.
- Done when: re-saving the reference without adding a line makes `run.sh` fail.

**3. Widen the reference before any structural work.** (medium)
- Do: keep today's quick reference in the gate. Add a second, slower "sweep" reference run on demand (`tests/sweep.sh`): every class, at least one trick-heavy and one wheel-building strategy, and every relic held once and twice for a few seeded runs each. Its output must include, per spin: chips, Heat, House health, and the receipt lines.
- Why: today's reference is one cautious strategy. It barely touches tricks, tools, or most relics, so it cannot prove a refactor of those is harmless.
- Done when: `tests/sweep.sh` runs twice with identical output; every relic id and every class id appears in the output; the file is saved as `tests/sweep_ref.txt` BEFORE items 17 to 20 start.

**4. Save and reload must be invisible, and stay that way.** (small)
- Do: add my round-trip test to the gate (`/tmp/p/rr2/rt.js` is a working version): a seeded run that is saved and reloaded before every action must match one that never was.
- Why: it passes today. It protects every future feature that adds a field.
- Done when: gate step prints 8 of 8 classes identical.

**5. Shop test.** (small)
- Do: a gate test that buys through the real functions and asserts: nightly limits hold for relics, wheel tools and tricks; repeat price never goes down; a free tool does not count against the limit and is free exactly as many times as shown; Heavy Hands gives the stated number of uses per purchase; a one-of-a-kind relic can never be held twice by any route (shop, trade, Lucky Draw); restock keeps the night's purchase count.
- Why: the feature the owner just asked for has no test at all.
- Done when: the test fails on today's build for the duplicate unique, then passes after item 7.

**6. The text check must prove it can fail.** (small)
- Do: the gate builds a deliberately wrong copy (change trick lock, pardon Heat, Tell chance, watch level, Sore Loser cap, Consolation Prize count) and requires the text check to FAIL on it, or to show every changed number in the dumped text. The dump must include dialogs, notes, tips, toasts and the walkthrough, not only cards and sheets.
- Why: last time I proved the check passes while 7 sentences were wrong. A check that cannot fail protects nothing.
- Done when: `run.sh` prints a line such as "text check catches planted drift: yes".

**Things a paying player can hit**

**7. One rule for "can I own this".** (small)
- Do: a single `canOwn(id)` used by the shop roll, `buyRelic`, the trade pool and the Lucky Draw. A shop offer for a unique you now own shows as Sold.
- Why: problem 1 above.
- Done when: item 5 passes; `uniq.js` prints "route not reproduced".

**8. Continue can never crash.** (small to medium)
- Do: one `checkRun(g)` step after `upgradeRun` that validates everything a save points at: relics, tools, class, house rules, boss rules, curses, wheel pockets, shop lists, balls for a spin in progress. Unknown things are dropped or replaced with the fresh default. If the run still cannot be opened, the raw save is kept aside under another key and the player is told in one plain sentence and offered a new run.
- Why: problem 2 above. An update must never cost a player their run without a word.
- Done when: `hostile.js` (26 cases, add it to the gate) shows zero throws, each case either plays on or is rejected with the save kept aside; a random-damage test (delete or corrupt one random field, 500 times, seeded) shows zero throws.

**9. No dead screens.** (small)
- Do: wrap the tap handler and the draw step. On an unexpected error: report it, show "Something went wrong. Your run is saved up to your last action." with a Reload button, and do not overwrite the last good save with the broken state.
- Why: today an error in a tap leaves a frozen screen and the player guesses.
- Done when: a browser test replaces one game function with one that throws, taps, and sees the message; after reload the run continues from the last good save.

**10. Tell the player when saving does not work.** (small)
- Do: if a save write fails, show a one-time notice. Check storage inside the itch frame on a real iPhone (Safari) and a real Android phone by hand, and write the result in the README.
- Why: private browsing and some embedded frames block storage. A player who loses a two-hour run with no warning asks for a refund.
- Done when: a browser test with storage blocked sees the notice; the README has the two phone results with dates.

**11. Declare every run field.** (small to medium)
- Do: `freshRun()` lists all fields with defaults and a few words each. Screen-only scratch values move out of the saved run into a separate object.
- Why: 64 of 102 fields appear on demand today. Nobody can say what a save contains, and old saves are filled in from a list that is two thirds empty.
- Done when: a gate test plays the 8 seeded runs and asserts no key exists on the run that `freshRun()` does not declare.

**12. Finish the settings move, and stop the allowlist hiding it.** (medium)
- Do: move the numbers in section 2, item 5 into CFG and generate their sentences. Remove every balance number from `typed_allow.txt`; what may stay is true fixed facts (bet names, "2 or 4 numbers", achievement names). Add a second lint for the rule files: any number other than 0, 1, 2, 5, 100 and 0.5 typed in `07`, `08`, `09`, `11`, `12`, `14`, `16`, `17` must be on a reviewed list with a reason. My count today is about 225 (`numlint.js`).
- Why: this is the drift bug class from the first review. Each leftover is a future sentence that lies to the player.
- Done when: both lints pass; the planted-drift check in item 6 passes; the header of `02-settings.js` is true.

**13. Test the files customers actually get.** (medium)
- Do: `release_check.py` must play the squeezed full and demo files by real taps: place a bet, spin, finish a night, buy something, reload the page, Continue, spin again. Assert the release files carry the same version and fingerprint as the working build. Assert the demo ends after night 4 and its buy link is present.
- Why: every other test runs the readable file. The squeezed file is a different program until proven otherwise, and today's check stops at the opening screens.
- Done when: the step prints both files played with zero page errors, and fails if `release/` is older than the working build.

**14. Three browser engines.** (small)
- Do: run `browser_run.py` and the seed comparison in Chromium, Firefox and WebKit (Playwright can drive all three).
- Why: "same seed, same run" and "no errors" are proven for Chrome only. Every iPhone player is on Safari's engine.
- Done when: the gate prints 8 of 8 runs per engine and one identical seeded run across all three.

**15. Reporting can be proven off.** (small)
- Do: a browser test turns reporting off, plays a full run, and counts network requests.
- Why: the game sends the player's name and run data. If the off switch ever breaks, that is a privacy problem, not a bug.
- Done when: zero requests with reporting off; at least one with it on. The wording itself is the owner's decision (see owner decisions).

**16. Clear out the leftovers.** (small)
- Do: delete or wire the dead `HEAT.bet` and `HEAT.streak` paths; replace the placeholder brag lines or remove the "placeholder" comment once the owner has written them; remove `tools/split.py` and `tools/split_resolve.js`; make the build fail if a file in `src/js` is missing from `ORDER.txt`; make the README list match `run.sh`.
- Why: dead wiring is where the next person wastes a day.
- Done when: grep for `betHeat`, `streakHeat` shows live use or nothing; a stray file in `src/js` makes the build exit non-zero.

**Structure. Required, because each one is the root of a bug I have now found more than once.**

My honest position: I would not block an itch launch on these. I do require them to say "I would ship this as my own product", because you plan to keep adding content, and three reviews in a row have found the same two bug families: text or preview that disagrees with the real rule, and a new thing that needs edits in four places with nothing checking all four were made. Proof I will accept for all five: the quick reference and the sweep reference from item 3 stay byte-identical with no `NEWREF`, after every batch, plus the specific test named in each item.

**17. Spin maths that does not touch the game, used by both the real spin and every preview.** (large)
- Minimum design: `calcSpin(run, landing, randomStream)` returns one plain result record (chips change, Heat change with its breakdown, House damage, receipt lines, notes, what was consumed). It does not write to the run, the screen, sound or the log. `applySpin(result)` is the only place that writes. `showSpin(result)` is the only place that draws. The 28 shared variables become named fields of that one record. The stages may stay as 11 functions; they must take the record in and hand it back, not share hidden variables. The "what if it lands here" numbers on the wheel, the Heat forecast, the catch warning and the bots' value estimates all call `calcSpin` with a pretend landing. `heatIf`, `heatPlan` and the bar preview stop being separate formulas.
- Why: the forecast has now been wrong in two different ways in two reviews. One formula cannot disagree with itself.
- Done when: (a) a test freezes the whole run (deep `Object.freeze`), calls `calcSpin` for every pocket, and nothing throws; (b) a test checks on every spin of the sweep that the forecast shown before the ball settled equals the Heat applied, zero mismatches (today: 434 of 1,935); (c) `resolve()` contains no direct `G.x = ` writes outside `applySpin`.

**18. The receipt is written by the maths, not reverse-engineered from it.** (medium, falls out of 17)
- Minimum design: each step that changes the payout adds its own labelled line as it runs. `receipt()` stops emptying `G.relics`, zeroing `G.heat` and clearing `G.spec`. `weakBonus` stops swapping `G.bets`. Black Cat Bone stops swapping house rules.
- Why: borrowing live state is safe only until someone adds an early return or an await. Then a player's relics vanish mid-spin.
- Done when: the frozen-run test from 17(a) also covers `receipt`, `weakBonus` and the Black Cat Bone path; on every spin of the sweep the receipt lines add up exactly to the chips change.

**19. Relic effects live with the relic.** (large)
- Minimum design: a fixed, short list of hook points, written down in one place with their order: pay multiplier, flat pay, Heat gain, spin start, after win, after loss, night start, shop roll, status chip, help-sheet line, stacked text. Each relic's entry (or a table beside it keyed by id) supplies the hooks it uses and reads its numbers from CFG. Core code runs the hooks and never names a relic. `WIN_MULTS` is already this idea for one hook; extend it.
- Scope I will accept: zero relic names in `resolve()` (48 today), payout and odds, Heat, `activeMods` (31), `SHEETS` (28) and the stacked text table. Elsewhere a relic may be named only where the code IS that relic's own button or dialog (Silas's Tell, Last Word). Those go on a counted list that the gate only lets shrink.
- Why: a new relic is 4 required edits in 4 files today, and nothing fails if you do three.
- Done when: (a) the grep count of `has('...')` and `cnt('...')` in those areas is zero and the counted list for the rest is at or below its saved number; (b) a "one place" test adds a made-up relic as a single data entry at test time and sees it pay, show on its card, show stacked text, show a status chip and appear on the receipt; (c) references identical after each batch of relics moved. Move them 10 to 15 at a time.

**20. Night numbers have names.** (medium)
- Minimum design: one schedule block in CFG named by meaning, not by number: catching starts, House number starts, curses start, two rules from, the closed-bet night, the House night, cosmic stock from, and so on. "Last night" comes from the mode. No "SEVEN = 7".
- Why: 92 comparisons against a typed night number today, 24 of them night 7 or 8. Endless and daily modes are exactly the features that will trip on these.
- Done when: a lint finds no comparison of a night against a typed number outside settings; a test build that moves two schedule entries by one night (for example curses from night 4, two rules from night 5) plays the 8 seeded runs with zero errors and the dumped text shows the new nights.

**21. Bots can only do what a player can do.** (small to medium; partly done in my snapshot)
- Minimum design: every bot action is a call to a function the tap handler also calls. Still by hand at 14:39: setting the Magnet pocket and extra ball, leaving the table, moving to the next night (skips the free-tool warning and `logRun`), arming a tool. The 22 "am I a test" branches inside the game shrink to two kinds: skip animation and sound, and supply the timing result. The ones that change behaviour (skipping the pocket picker and Chisel dialog, `14-betting.js:314`, `16-spin-resolve.js:297`, `21-input.js:359`) get a comment each or go.
- Why: balance numbers are only as honest as the bot's obedience to the rules.
- Done when: a lint finds no assignment to run fields in `sim/bots.js` outside a marked "experiment knobs" block; the count of test branches in `src/js` is saved and only allowed to shrink.

### Owner decisions that I need written down, not engineering work

- **"Playtest build" wording and the data notice.** Pending with the owner. I need the final words in the release file and the same statement on the store page.
- **The free demo contains the whole game behind one switch.** Both release files are the same size to the byte (840,556). Anyone who edits one word in the free file has the full game. Stripping nights 5 to 8 from the demo is real work (medium to large). It is a business risk, not a quality risk, so it is the owner's call. I only ask that it is a decision and not an accident.
- **Buy-again balance.** Run the bot balance pass again on the final build and accept the numbers in writing.

### Nice to have (not required)

- Count the remaining 65 silent catches in a file the gate only lets shrink, each tagged screen, sound or storage.
- A "copy my save" and "paste a save" button, so a player can move a run between devices and send you a broken one.
- Gate runtime printed per step, with a target under 10 minutes on two cores so people keep running it.

### Taste, left off on purpose

- Splitting `19-render.js` (1,955 lines) or `21-input.js`. They are long, not risky.
- Replacing the full redraw. It works and is cheap.
- A module system or a framework. One built file is right for this game.
- Renaming short variable names across the code. Only do it inside functions you are already rewriting for items 17 to 19.
- Separate random streams per subsystem. One seeded stream is enough until daily mode exists.

## 4. What I will do at the final review

On a frozen tree (I will check that file times do not move while I work):

1. `tests/run.sh` with no `NEWREF`. Sign-off needs "ALL CHECKS PASSED", and the output must show every new step from items 1 to 15 by name.
2. `tests/sweep.sh` and compare with `tests/sweep_ref.txt`. Must be identical, and `tests/REFERENCE_LOG.md` must explain every reference change since today.
3. My own probes from `/tmp/p/rr2/`, unchanged, against a build I make myself: `uniq.js` (must print "route not reproduced"), `hostile.js` (zero throws), `rt.js` (8 of 8 identical), `heatfc.js` (zero mismatches), `shopprobe.js` (limits hold), `numlint.js` (only reviewed numbers).
4. The planted-drift build from my last review. The text check must fail on it.
5. Greps: relic names in the areas listed in item 19 (zero); night against a typed number (zero); writes to the run inside `receipt`, `weakBonus` and the calculation half of the spin (zero); run-field writes in `bots.js` outside the knobs block (zero).
6. The made-up relic test from item 19 and the moved-schedule build from item 20.
7. I will play the squeezed full file and the demo by hand in a browser for one full run each, and read the phone results in the README.

Sign-off means all of 1 to 6 pass exactly as stated and 7 shows nothing wrong. If any required item is missing I will say which, and the answer stays "not yet". There is no partial sign-off for the structural items: either the proofs pass or they do not.
