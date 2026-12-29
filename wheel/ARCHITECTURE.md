# Roulette builder: architecture review and what must remain true

Senior-engineer review of `wheel/src`, run read-only on 2026-12-15 at Triston's request. Nothing in the code was changed by the review.
Read this before any structural change. The "What must remain true" list is the contract every change keeps; the "Suggested order of work" is the plan, and Triston picks which steps run and when.
Standing rule: when a step below ships, mark it done here with the date, and move any invariant it makes testable from "aspirational" to the test that now enforces it.

## Status (updated 2026-12-29)

**The readability pass, step 1 (2026-12-29).** No play change. The page's source is three files, one per language: `page.html` (the shell), `page.css` (the styles) and `page.js` (the screen code). `build.js` replaces the shell's `/*{{styles}}*/`, `/*{{engine}}*/` and `/*{{screen}}*/` lines with those files and the engine, then fills in `{{silas}}`, the four typefaces and `{{build}}` as before. Proof: the built page was byte for byte the same (build c15d4ab). Where anything below says `page.html` with a line number or a function name, that code is now in `page.js` or `page.css`.

**The readability pass, step 2 (2026-12-29).** No play change. All of the code is formatted with Prettier 3.10.3 (`.prettierrc.json`: single quotes, lines up to 100): every `.js` file in `src/` and `tools/`, `page.css` and `page.html`. From `wheel/`: `npm install` once, then `npm run format`, and `npm run format:check` to see whether anything is off. Only the formatter needs the install; the game still builds and tests with plain `node`. Proof: every script parses to the same program as before, the browser reads the same style rules and the same page elements, 113 tests pass, the golden run and all 3,249 screens' text are identical, the fit check has 0 failures with the same measurements, and 299 screenshots at 734x372 match pixel for pixel. The built page is larger (about 592 KB, from 535 KB) because it now carries the indentation. Line numbers in the review below are from before both steps.

**The readability pass, step 3 (2026-12-29).** No play change. Short variable names are spelled out in every script (`R` is `run`, `P` is `profile`, `res` is `result`, and so on; the table is under "Names" in `src/README.md`). Nothing that is saved, logged or exported was renamed. The review below was written before this and still uses the short names; read it with that table.

**The tutorial build (2026-12-21).** Built from `TUTORIAL.md`. No rule of play changed: the golden run is identical and the save version is still 9. What was added:
- The engine's last section, "the tutorial". `moments(R)` names the moments the game is in, worked out from the run (`'place'`, `'landed:zero'`, `'see:mod:bounce'`, `'hired:copycat'`...). It holds no tutorial text and the rules above it never call it.
- Since 2026-12-29 there are no hints. The tutorial is the guided first floor of a real run: `WALK` is its list of beats, `LINES` the plain line for each lesson (built from `CFG` and the text functions), `SILAS` every Silas line by lesson id, `cards` the two reference cards, and `walk` the driver (`walk.can` says whether a tap is the one the beat waits for; the page then runs the normal handler and calls `walk.after`). A run carries `tutorial` (null in a normal run).
- `WALK` is the walkthrough as data (beats: the lesson, what is lit, the bets, the landing, the shelf) and `walk` plays it: `start`, `can(W, tap)`, `tap(W, tap)`, `beat(W)`. It acts only through `place`, `spin` (with a forced landing), `next`, `buy` and `nextRound`, on a run made with `newRun({ char: null })`. The page asks `walk.can` before every tap and calls `walk.tap`; the test plays it the same way. The hire beat takes two taps in order, `offer` (the tile; it sets `W.card` and buys nothing) and then `buy` (the card's button); the page copies `W.card` into its own `card` so the card shows, and the beat adds `card` to what is lit.
- A run can have no character (`R.char` null); `hero(R)` is the one place a character's hooks are read.
- The profile is `{ v, sum, max, unlocked, banked, tut: { offered } }`. `settle(P)` adds `tut` to an older profile and drops an older profile's list of hints seen, so `PROFILE_V` stayed 1.
- The page keeps the walkthrough in `tut` and its run in `R` while it lasts. `keep`, `save` and `bankRun` do nothing while `tut` is set.
- `build.js` inlines `art/silas.png` (the portrait) and four open-licensed typefaces (`art/rye.woff2` for titles, the big gold buttons, character names and card names; `art/alfa-slab-one.woff2` for numbers, labels and other buttons, `art/besley.woff2` for reading, `art/im-fell-english-italic.woff2` for Silas's lines) as well as the engine. Everything else on screen is drawn in SVG and CSS in the page's source (`page.js`, `page.css`).
- The page is landscape only: one stage, 640 by 360 at scale 1, scaled to fill the screen by `fit()` (wider up to 1200, taller up to 480). A screen that could show it at over 1.5 times its size (a laptop, a tablet on its side) gets a larger stage up to that limit, not larger words. A stage 1000 or wider gets the class `wide` on `#app`: the `.wide` rules set the right side of each screen in larger type (mostly `zoom` on that column) rather than stretching it. On a touch screen held upright, a notice asks to turn the phone. The stage is fitted to `#fit` (the screen less a phone's notch), on `resize` and whenever `#fit` itself changes size (a ResizeObserver): a page opened from an iPhone's Home Screen gets its notch margins after load with no resize.
- Screens (redesign, 2026-12-22). A rail across the top (`topStrip`: round, the Score gauge, spins left, cash). Under it `view()` draws one of two layouts. The table (`k:'tbl'`, placing and the roll): the wheel on the left; the chamber strip (`chamLine`) over the wheel on the left; on the right the posse and the boss rule, then the slate (`outBox`) or the spots of the chip being placed, then the near rail with the hand and Spin (see "The betting screen"). The saloon (`k:'scn'`, the tally, shop, floor's bill, start and end): `sceneSVG()` behind everything (Silas, the back bar, the lamp; drawn once, 1200 by 480, pinned bottom left and never scaled), Silas's side on the left and the screen's panels on the right. Scrolling parts carry `data-sk` and keep their place between draws. Silas's panel (`walkPanel`, `hintPanel`) is added to the left side of either layout.
- The betting screen (`placeScreen`, 2026-12-23 round five). Rule: nothing needed to bet may be out of view, and the right column (`.rc .main`) never scrolls. Left (`.lc`, a column): the chamber strip (`chamLine`: a small cylinder from `miniCyl`, and the live slot's words from `E.slotNow` and `say.slotHead`, `slotMult`, `slotMultFlat`, `slotBare`; a modifier's phrase is `MODS[m].now(n)`), then the wheel's zone (`.wz`). The strip is also drawn on the roll screen (not a button there) so the wheel keeps its size. Right: `.ctx` (the posse row and the boss rule, `bossLine`) then `.work`, which takes the rest: the slate (`.plan`), or the picker (`.lay`) while a chip is being placed. The slate and the picker scroll inside themselves. The big cylinder (`.gunc`) is drawn beside the slate only on a stage 440 tall and 760 wide or more, or while the chamber hint is up. Three cards open over the wheel (`.ovl` in `.wz`, above Silas's panel): a Posseman's (`posCard`), the whole chamber (`chamCard`, opened by the strip, `data-a="cham"`; it carries `modLegend` and the Sharpshooter's slots) and the whole boss rule (`bossLine(true)`, `data-a="boss"`). `fitTable()` runs after each draw and, only while something is cut, steps: the rule a size smaller (`.sm`), a wide stage's zoom down from 1.2, the posse row away while picking (`.nop`), the rule folded to two lines with a tap for the rest (`.fold`). On a wide stage in a boss round `.ctx` sits beside `.work`. More chips than one row holds (`.hand.h2`) are set as two rows of short cards. What was measured, and the numbers, are in `HANDOFF.md`.
- The shop (`shopScreen`, 2026-12-22 round four). Rail: round, the round's pay (`.payline`), next target, cash. Left, under Silas (`.under`): the cylinder beside the boss note and the Your chamber, Your pouch and Your wheel buttons; hidden while Silas's panel shows. Right: `.shop2`, which is the shelves (`shelfHTML`, one `.shelf` per entry in `CFG.shelves`, each offer an `offerTile` button with `data-a="offer"`: rarity color, name, price tag, no description) and the counter (`counterHTML`); under them the band (`posseRow` and Start round). The page state `card` is the index of the offer whose card is on the counter, or null. A tile tap sets or clears it; any other tap clears it; Cancel on a picking step sets it back. The card (`.ocard`) shows `E.offerText(o)` and one button with `data-a="buy"`, whose label and state come from `E.buyLine(R, o)` (`label`, `why` the sentence shown when it can't be taken, `ok`); `buy` is what starts a purchase or opens a bundle, as `offer` did before. An empty counter shows `say.shelfEmpty()`. Layout: the shelves are a strip across the top and the counter is the space under them; where the right side (`.zr`, a size container) is 740 or wider they sit side by side and the card is a poster. `#app.tall` (stage 440 or taller, set in `fit()`) gives taller tiles and a roomier card. After each draw `fitShop()` steps a tile name that does not fit, and then the open card, down in size (never under 11px), and `fitSil()` does the same for Silas's panel on a wide stage. The page state `own` (`chamber`, `pouch`, `wheel` or null) says which of your things is open; `buying`, `own` and `moving` each replace the shelves, the counter and the band with one panel (`pickerShop`, `chamberPanel`, `pouchPanel`, `wheelPanel`) that has its own way back (`data-a="shopback"`, `cancel`, `back`, `movecancel`). Bundle picks are still full cards (`.cards .oc`, `cardIn`). A Posseman's card replaces only the shelves and the counter.
- The wheel (`wheelSVG`) is layers: a still bowl, the rotor (an SVG of everything that turns), the balls and the landed number. `animate()` shows a spin the engine has already decided: one `requestAnimationFrame` loop works out the rotor's angle and each ball's place from the time since the start and sets `transform` on those nodes; nothing is redrawn. A timer ends it too, so it finishes with instant timers (pagecheck) or a hidden tab. `roll.skip` (a tap) ends it at the landed state. Reduced motion shows the landed state at once. How long a spin and a tally step take is `CFG.pace`; no rule reads it.
- The tally (`resultScreen`, `ballHTML`, `playTally`). The result screen is drawn finished; each row carries `data-st` (its step), the counters' values after it (`data-s`, `data-m`, `data-t`) and what pops with it (`data-pop`). `playTally()` hides it and replays it on timers, only right after a roll (`tally`), sets `#app[data-playing]` while it runs, and leaves the screen exactly as drawn. A tap, reduced motion or a redraw shows it finished. The spin is saved before the roll starts, as before.

The gate today: `node test.js` (105 checks), `node build.js`, `node pagecheck.js` (800 screens).

### Status as of 2026-12-17

**The Possemen build (2026-12-17).** Triston signed off `systems/POSSE.md`. Like the five systems build it is a declared play change that also moved structure, on his instruction. What changed in the model:
- A run has `posse: [{ id, v, cost }]` (v: the number a Posseman has saved), `fate` (the part of the wheel each ball of the next spin will land in, when a Posseman reads the wheel) and `off` (score taken off this floor's boss target). Save version 9.
- `POSSE` is a registry like `MODS`. An entry is a set of hooks, listed in the comment above it in `engine.js`: what it adds to a ball (`score`, `mult`, `times`, `after`, `floor`, `kind`), what it changes about a chip (`bet`, `win`, `lose`, `odds`), rules it bends (`allWin`, `combo`, `balls`, `stays`, `returns`, `noBoss`, `sees`, `freeCut`, `copies`), round pay (`pay`, `spare`, `bossCut`), and what it saves (`start`, `land`, `spun`, `cleared`, `bought`). Its name, rarity and numbers are in `CFG.posse`.
- `actors(R)` is the one place that says who acts: it resolves a Posseman that copies to the first non-copier on its left. `scoreAt`, `stakes`, `spin`, `next`, `ballsOf`, `comboDef`, `bossNow` and `cutCost` all read Possemen through it. Hooks that save state run once for the Posseman itself, never for a copy.
- `weights(R, placed, ball)` is the one place a landing chance comes from (Magnet's pull, the Stranger's part of the wheel). `spin` rolls on it; `odds`, `outcomes` and `expect` read it through `chances`.
- A ball's score is `round(Score x Mult) + after`. Mult is everything added, times every multiplier, then the boss cap. `after` (the Undertaker) is added last.
- A chip is `{ id, type, ability }` and a modifier `{ id }`: the paid price and the strength count went with selling chips and the rare tier. Every item has one fixed rarity (`CFG.rarity`); `CFG.odds` holds the three odds tables and `rarityRoll` steps down when a rarity has nothing to give.
- `settle(P)` brings a profile from an older build up to date (drops unlock ids that no longer exist, opens goals its counts already meet), so `PROFILE_V` stayed 1.

The gate then: `node test.js` (98 checks), `node build.js`, `node pagecheck.js` (467 screens).

### Status as of 2026-12-16

**The five systems build (2026-12-16).** Triston signed off five design pages (`systems/`) and asked for them built together as one system. That was a declared overhaul with a play change, so the rule "structure changes and play changes never ship in the same commit" was set aside for this one build on his instruction. The engine, the page, the bots, the probe and the tests were rewritten around one model, below. The golden run and the page reference were re-saved with the reason logged. The contract in "What must remain true" was rewritten for the new model and every line names its test.

The gate, from `wheel/src`: `node test.js` (73 checks, including the golden run, a stale-build check and save fixtures), `node build.js`, `node pagecheck.js` (the built page at 390x844, about 680 screens on a fixed seed: a first run, a full run to the win screen, a run with everything unlocked).

**The model.** One run object, five systems, one scoring route.
- A chip is `{ id, type, ability, paid }`. Its bet type is a row in `CFG.types`; its one ability is an entry in `ABILITIES`.
- A chamber slot is `{ mods: [{ id, n }] }`. A modifier is an entry in `MODS`; `n` is how much it counts (a rare one counts `CFG.tiers.strength`). `slotCount` adds copies up, and hooks (`mult`, `times`, `chips`, `cash`, `rolls`, `balls`) are read through `slotMult`, `ballsOf`, `rollsOf` and `scoreAt`.
- The table for a spin is the chips placed plus chips kept from the last spin (`R.held`: locked by a boss, or stayed by an ability). `table` is the one place that list is built.
- `stakes(R, chip)` is the one place a chip's bet, win and loss are worked out (ability, odds, boss rule). `combosOf(hits)` is the one place combos are found, from the shapes in `CFG.combos`.
- `scoreAt(R, pocket, placed)` scores one ball: net of every chip plus bonus Chips, never below 0, times Mult. Mult is base plus slot, pocket, combos, abilities and character, then the slot's multiplier, then the boss cap. Previews, the outcome box, the bots' planning and the real spin all call it.
- `spin` rolls each ball (extra balls and re-rolls come from the slot), adds the balls up, moves every chip to its next place, counts stats, writes the log. It is the only writer of a result.
- A boss is an entry in `BOSSES` with hooks (`pays`, `loses`, `cap`, `flat`, `lock`); `bossNow` says which rule is in force, and a character's `shield` hook can switch it off for a spin. A character is an entry in `CHARS` with hooks (`mult`, `shield`, `hand`, `minPouch`, `act`).
- The shop is `OFFERS`. A bundle is an offer that holds other offers of one kind and hands a pick on to that kind's own `asks`, `ok` and `apply`, so a bundle of a new kind needs no code. An entry may carry `verb` (the word on the card's button; missing, it is "Buy") and `full(R, n)` (the sentence shown when there is no room for n of them); `buyLine(R, o)` builds the button's label and the reason from those, so the page never names an offer type.
- Progress between runs is a profile `{ v, sum, max, unlocked, banked }`. A run copies `unlocked` when it starts and counts its own `stats`; `bank` adds a finished run in, once. `CFG.unlocks` says what each goal opens; `has(R, kind, id)` is the one test for "is this in the pool".

**Still open from the 2026-12-15 review**
- Step 12, the module split. `engine.js` is about 560 lines now; splitting it into config, data, rules and state is more worth doing than before.
- The page still names the shop's shelves (`SHELF` labels) and the tier colors. They are layout, not items.
- `timer` is set and never cleared, `ORDER` is exported unused, and the title is typed twice.
- A seed is not stored in the run, so a logged player run cannot be replayed.
- The page asks the engine whether a pick fits (`pickOk`), but the pick screens themselves (`at`, `chip`, `slot`, `item`) are four typed cases. A fifth kind of pick is a page edit.
- Pocket kinds still have no made-up-entry test.

The rest of this file, down to "What must remain true", is the review as written against commit c938bd1 on 2026-12-15. Line numbers, function names (`leaves`, `paysNow`, `FINISHES`, balls) and problem descriptions refer to that code, most of which the five systems build replaced. It is kept as the record of why the rules exist. Problems 1 to 11 and 14 are fixed. Problem 13 is partly fixed.

What I ran: `node test.js` prints `20 checks passed`. `node bots.js 200` runs in 0.2 s and prints:

```
No shop, best chip                 won   0.0% | cleared R1 84 R2 63 R3 28 R4 3 R5 0 R6 0 R7 0 R8 0 | best 60
Random buys, best chip             won   0.5% | cleared R1 86 R2 64 R3 45 R4 27 R5 14 R6 6 R7 2 R8 1 | best 1080
Builds on one number, best chip    won   0.0% | cleared R1 81 R2 54 R3 32 R4 21 R5 13 R6 6 R7 1 R8 0 | best 3240
Builds on one number, best two chips won   1.0% | cleared R1 83 R2 67 R3 46 R4 31 R5 14 R6 9 R7 4 R8 1 | best 1330
```

A fresh build from the committed source is byte-identical to the committed `wheel/index.html`. The bots are not seeded, so their numbers move a little from run to run.

## Verdict

The engine is sound for its size. The rules are in one 319-line file, the data tables (`CFG`, `OFFERS`, `FINISHES`) are the right shape, previews and real spins share pure functions, bots go through player actions only, and the 20 checks cover most of the rules a player meets. This is already far past the bar the old root game was held to.

The biggest risk to a paying player is in `page.html`, not the engine. The page restates rules in its own words with typed numbers, and one of those is already wrong in a way a number change exposes (the "plus $N for unused spins" line). No test runs the page, so page text can drift with nothing to catch it. Second: the run is not saved during the ball animation, so closing the tab mid-roll undoes a spin. Third: nothing seeds the game RNG in play or in the bots, so there is no golden run to pin behaviour before the module split the roadmap will want.

## What is solid (leave alone)

- `CFG` holds the tunables, grouped and commented (engine.js:6-57). Offer text and finish text read from it (engine.js:128-131, 224-261). Test 12 and test 20 prove four offer texts and two finish texts follow the numbers.
- `OFFERS` is a true registry (2026-12-15: an entry with `opens` and `canOpen` is paid for by `open(R, i)` and only then shows its contents; `buy` opens it too, for bots and tests): `roll`, `asks`, `ok`, `apply`, `text` per entry (engine.js:211-263). `makeOffer`, `stock`, `buy`, `asks`, `offerText` never name an offer (grep of lines 264-296: zero offer ids). Test 11 adds a made-up offer and buys it.
- `FINISHES` is a true registry with `chips`, `now` (added 2026-12-15: what a finish adds to the spin on a hit, through `scoreAt`), `land`, `reroll`, `text` hooks (engine.js:127-132). `scoreAt`, `leaves` and `spin` iterate the hooks and never name a finish. My probe added a made-up finish `rust` as one `FINISHES` entry plus one `CFG.finishes` entry: it rolled into a pack, bought, landed and left its bonus (probe 2).
- `scoreAt` and `leaves` are pure. Probe 7: JSON of the run is identical before and after calling both with a ball carrying gold, carved and silver. `spin` is their only caller (grep: engine.js:161, 163; the page and bots never call them).
- Bots write nothing to the run. Grep of `bots.js` for `R.x =`, `+=`, `++`, `.push(`, `.splice(`, `p.x =`: zero hits. The one write is `C.targets` from the `TARGETS` env var (bots.js:4), a declared knob.
- `newRun` declares every field. Fifteen fields are assigned anywhere in engine.js and all are in `newRun` (engine.js:71-73). The page assigns no `R.` field (grep: zero). Test 13 walks a full run and checks. `SAVE_V` is 4 and checked on load (page.html:146). A saved run round-trips through JSON without loss and plays on identically (probe 5).
- One `render()` and one click listener with `data-a` dispatch (page.html:107-127, 132-145). The shop "buying" flow is driven by `E.asks(offer)` (page.html:92-106), so a new offer with existing pick types needs no page change.
- Build is tiny and correct: `build.js` uses a replacer function for `{{engine}}`, so `$` in the engine cannot corrupt the page. Built output matches the committed page.
- Test 9 pins the 360 invariant across bet types. Tests 15, 17, 18, 19 cover chamber wrap across rounds, Carved half-Chips per carving, Bounce rerolling once per bounce and stopping on a hit, the 3-finish cap and ball swap.

## Problems, ranked by risk to a paying player

**1. Page text restates rules in its own words, and one is already wrong.** `page.html:120` prints `'Paid $'+cl.pay+' ($'+C.cash.perRound+' plus $'+cl.spare+' for unused spins)'`. It prints the count of spare spins as dollars. That is only true while `CFG.cash.perSpare` is 1. Probe 4 with `perSpare=2` and 6 spare spins: pay is 22, the page says "Paid $22 ($10 plus $6 for unused spins)". `page.html:108` says "The chamber holds six slots" and "Two pay half each. Three pay a third each." with typed words, not `C.chamber.slots` or `C.place`. `page.html:113` has four hand-written messages for 0, 1, 2 and 3 chips down; with `place` set to 4 the fourth chip would still say "Three chips down". Why it matters: Triston reads definitions closely and these are the first sentences a player sees. Size: small.

**2. Closing the tab during the ball animation undoes the spin.** `keep()` at `page.html:41` skips saving while `roll` is set. The spin result is applied to `R` at `page.html:137` (`E.spin(R)`) but the next save happens only when the animation ends (`page.html:130`). The last save on disk is the place phase with the chips down. Reload mid-roll and the player spins again with a fresh random. Why it matters: a free re-spin on every bad roll is exactly the kind of exploit a paying player finds and then feels bad about. Fix is one line: call `keep()` right after `E.spin(R)` or let `keep()` save during the roll. Size: small. Note: this changes what a player can do (closes an exploit), so flag it to the owner.

**3. Hard-coded numbers outside CFG.** Every instance I found:
- `engine.js:84-86` `covers()` types 12, 6, 3 for dozen, line, street. These are `CFG.types[t].covers` typed again.
- `engine.js:89` `spots()` has `{ dozen: 3, line: 6, street: 12, straight: 36 }`, which is 36 divided by `covers`, typed.
- `engine.js:93` `spotName()` has `{ dozen: 12, line: 6, street: 3 }`, `covers` typed a third time.
- `page.html:14` `.hand{grid-template-columns:repeat(5,1fr)}` must match `CFG.hand`.
- `page.html:27` `.cyl{grid-template-columns:repeat(6,1fr)}` must match `CFG.chamber.slots`.
- `page.html:108` "six slots", "Two pay half each. Three pay a third each."
- `page.html:113` the four "chips down" messages.
- `page.html:120` the unused-spins dollars (problem 1).
- `bots.js:21` `covers <= 3` (should be `CFG.offers.chip.uncommonCovers` or a bot knob), `bots.js:24` `R.cash >= 6`, `bots.js:16` and `bots.js:28` `36` for the wheel size (`R.wheel.length`).
Why it matters: changing `covers`, `hand`, `place` or `chamber.slots` in CFG silently breaks placement, layout or words. The checklist's rule 1 says every number lives in CFG; today the chip geometry lives in CFG and in three functions. Size: small.

**4. Second routes for a calculation.** Every instance:
- `bots.js:6` `best()` computes expected value as `(worth + pocketChips) * (slotMult + pocketMult) / 36`. It ignores the stake split (`paysNow`), Carved's `keep`, and Bounce. It is a planning heuristic, not a displayed result, but it is a scoring formula that is not `scoreAt`. If `scoreAt` changes (special chips, slot rules), the bots silently plan with the old rules.
- `page.html:73` `odds()` computes the hit percent itself from `E.covered`. Small, but it is an odds figure computed outside the engine.
- `page.html:113` restates `paysNow` in words ("pays in full", "half", "a third").
- `page.html:135` repeats the `placed.length < C.place` guard that `place()` already enforces.
Why it matters: rule 3 says one route per calculation. The bots are the safety net for the refactors ahead, and a safety net that uses its own formula cannot catch a scoring regression. Fix: give the engine `scoreAt(R, i, placedOverride)` or an `expect(R, placed)` helper and an `odds(R, type, where)`; have bots and page call those. Size: small to medium.

**5. No seed in play or in bots, so no golden run.** `rnd = Math.random` (engine.js:62). `setRandom` exists but only `test.js:3` calls it, with `Math.random`. The page and `bots.js` never seed, and the run does not store a seed. Probe 1 shows the plumbing works: injecting a seeded function gives two identical runs through player actions only, and a different seed differs. Why it matters: the roadmap (module split, special chips, slot rules, ball types) needs a pinned reference. Without a seed, "bot output is identical" cannot be said. Also a run logged to the artifact database cannot be replayed. Size: small (seed the bots, store a seed in `newRun`, add `--seed`).

**6. Page names finishes, kinds and chip types that the engine keeps as data.** `page.html:116` prints the label "Carved ball" whenever `L.keep < 1`. Any future finish with a `chips` hook is labelled Carved (probe 2: my `rust` finish got `keep 0.9` and would show "Carved ball"). `page.html:49` `FC` colour map lists the four finish ids; `finDots` (line 50) falls back to white but `finLegend` (line 58) and the finish picker (line 102) read `FC[f]` with no fallback, so a new finish gets `background:undefined`. `page.html:74` orders kinds as `['mult','chips','cash']` instead of `Object.keys(C.kinds)` and tests `c.type==='straight'`. `page.html:76` has a grid class per chip type. `page.html:44` `KC` colour map lists the kind ids. Why it matters: rule 2 says the page never names a specific one. Today a new finish is one engine entry and two page edits (colour, and the Carved label). Fix: put `color` in `CFG.finishes[f]` and `CFG.kinds[k]`, label the keep line with the finish names that have a `chips` hook. Size: small.

**7. Bots name finishes and kinds, and one bot is broken by a field that no longer exists.** `bots.js:13` prefers `['carved','silver','gold','bounce']` by id. `bots.js:21` names `slot`, `pack`, `pocket`, `chip` and `cash`. `bots.js:10` and `bots.js:17` read `p.kind`, but pockets have fields `num, red, mult, chips, cash` (engine.js:67) and never `kind`. So `spare()` treats every pocket as plain and will overwrite the bot's own Mult pocket, and `T` is always `N` (probe 6). The "builds on one number" bot does not do what its name says. Why it matters: the HANDOFF tells the next session to read the bots for "is anything absurd"; a bot that misreads the wheel gives a false read. Size: small.

**8. A new chip type is five edits, not one.** Probe 3 added `CFG.types.corner = { covers: 4, pays: 90, cost: 5 }`: `spots()` returns `[]`, `place()` returns false, `covers()` falls through to the Straight rule, `spotName()` returns "NaN to NaN", and the page grid class (line 76) would be undefined. Roadmap item 3 is special chips. Fix: derive `spots`, `covers` and `spotName` from `covers` (the block size) for all block types and make the page grid class a function of the spot count. Size: small to medium.

**9. Old saves are dropped silently and then deleted.** `page.html:146` keeps a save only if `k.R.v === E.SAVE_V`. If not, `R` stays null, the first `render()` calls `keep()` and `keep()` removes `rb-run` (line 41). No message, no copy kept aside. Why it matters: every `SAVE_V` bump wipes the player's run in progress without a word. Acceptable before release; not after. Fix: keep the old save under another key and say "Your run was from an older build" on the start screen. Size: small.

**10. Errors are swallowed in the page and nowhere else handled.** Five catches: `page.html:37` (feature detection, fine), `39` and `40` (database save failures, silent), `41` (`localStorage` write failure, silent, so a full or private-mode storage means no save and nobody knows), `146` (corrupt save, silent). The engine has no try/catch, which is right, but the click listener has none either, so an engine exception leaves the page frozen with no note. Size: small (one `window.onerror` that shows a line and the run id; report `keep()` failure once).

**11. The text check cannot prove it would fail, and the page is outside it.** Test 12 and test 20 change six numbers and check six engine strings. The page builds its own sentences (problem 1) and runs only in a browser, so none of its text is checked. There is no planted-drift build. The perSpare line is the proof: a text that drifts, and no test moved. Size: small for a planted-drift check on engine text; medium to cover page text (move page sentences into engine text functions, then test them in node).

**12. Dense one-liners.** `page.html:108` is 1,289 chars, `:116` 1,172, `:126` 708, `:113` 601, `:39` 642; `engine.js:171` is 639 (the log line). The perSpare bug lived in a 400-char line. Not wrong, but review and diffs suffer. Size: small, cosmetic.

**13. Leftovers.** `engine.js:58` comment says "copying a pocket replaces another", copying was removed. `page.html:45-46` two stacked comments, the first orphaned. `timer` (page.html:33, 130, 131) is set and never cleared. The title "Roulette builder: finish test" is typed at lines 3 and 108. `build:'wheel-d'` (page.html:39) is a hand-typed build tag that only the database sees. `ORDER` is exported and used by nobody. Size: small.

**14. Build and copies.** No version or fingerprint in the built page, so a report from the GitHub Pages copy and one from the artifact copy cannot be told apart, and the artifact is republished by hand. Nothing checks that `wheel/index.html` was rebuilt after a source change (today it is identical; the last commit touching `index.html` is 032369a and the last touching the source is 15e9f8e, which happened to be a no-op for the page). Size: small (stamp a content hash in the title and footer; a test that rebuilds to a temp file and compares).

## Rules scorecard

1. Every number lives in CFG: **partial.** Engine tunables are in CFG except the chip geometry typed three times (engine.js:84-86, 89, 93). Page text types "six", "half", "a third" and the unused-spins dollars (page.html:108, 113, 120).
2. A new item is one data entry: **partial.** Offers and finishes are one engine entry (tests 11 and probe 2). The page names finishes and kinds (page.html:49, 116, 74), bots name finishes (bots.js:13). A chip type is five edits (probe 3).
3. Previews and real results share pure functions; spin is the only writer: **pass with one note.** Probe 7 and the grep confirm. The bots' `best()` is a second scoring formula (bots.js:6), and `leaves` passes the live `R` to `land` hooks, which is a purity hazard for future finishes.
4. Bots act only through player actions: **pass.** Zero run writes in bots.js. The one write is the `TARGETS` env knob to `C.targets`.
5. newRun declares every field, SAVE_V checked: **pass.** All 15 assigned fields are declared; test 13 checks; page checks `v` on load. Old saves are deleted silently (problem 9).

## Test gaps

- Reroll: charges `CFG.shop.reroll`, refused at $0 (probe 9 shows refusal works, nothing pins it). Test 10 runs with cash 1e6 and never checks the deduction.
- Rarity odds: `tierRoll` gives rare 1% in round 1 and 4.5% in round 8, uncommon 7% (probe 8 measured 0.95%, 4.48%, 7.2%). No test. A seeded sample over a few thousand rolls would do.
- Winning end state: no test asserts `R.over === 'won'`. Probe 10 shows it works. Test 8 covers lost only.
- Save round trip: no test that a JSON-copied run plays on identically (probe 5 shows it does).
- The text check cannot fail on purpose: no planted-drift copy. Page text is not checked at all.
- Chip offer tiers: narrow chips (covers 3 or fewer) come only as uncommon (engine.js:229). No test.
- Rare slot offer: `+4` for `$5` (engine.js:243). No test.
- Cut refused at `minPouch` and the pouch never goes below it. Probe 9 shows the refusal; no test.
- Buy, reroll and swap refused outside the shop phase. No test.
- `deal()` reshuffles the discard when the draw runs dry (engine.js:100). With a 5-chip pouch this path runs every spin. No test.
- Bounce and pocket Cash: a missed pocket's Cash is not paid on a bounce (only the final pocket's `cash`, engine.js:167). Intended or not, no test and the Bounce text does not say.
- Bounce with Carved on the same ball: `keep` applies to the final roll only by construction. No test.
- The run log (`R.log`) shape: no test. The database export depends on it.
- A test that builds `index.html` to a temp file, compares it to the committed one, and runs `node --check` on the inlined script.
- Bots: a seeded golden run with a saved reference (needs problem 5 first).
- Test harness: `t()` (test.js:3) does not print the failing test's name; a failure shows a stack only.

## Growth

**Special chips (abilities, first one: on hit the scoring pocket gains +1 Mult).** Today a chip is `{ id, type, level }` and a type is a row in `CFG.types` plus three branches in `covers`, `spots`, `spotName` (engine.js:82-95), plus the page grid (page.html:76) and `tight` (page.html:74), plus the bots' `best()` formula. An on-hit ability has no hook: it would go inside `scoreAt` (for the preview) and `spin` (to apply). That is about eight places. Change first: derive `spots`, `covers` and `spotName` for block types from `covers` alone, so `CFG.types` is the only place a type's geometry lives. Then add a `CHIPS` registry like `FINISHES` with hooks `chips(R, c, hit)` and `land(R, c, p)` that `scoreAt` and `spin` iterate exactly as they do finishes. Then a special chip is one `CFG.types` row plus one `CHIPS` entry.

**Chamber upgrades tied to a slot's ball.** Today a slot is a number (`R.chamber[i]`, read as `slotMult` at engine.js:145, written by `OFFERS.slot.apply`). The page reads `R.chamber` 4 times, bots 5 times. A slot rule ("this slot's ball counts its finishes twice") has nowhere to live. Change first: make a slot an object `{ mult }` behind accessors (`slotMult(R, i)`) used by engine, page and bots; this is a run-shape change, so bump `SAVE_V`. Then add a `SLOTS` or `UPGRADES` registry with hooks `mult(R, i)` and `finishCount(R, ball)` that `scoreAt` and `spin` call. Then a slot upgrade is one `OFFERS` entry plus one registry entry.

**Ball types.** Today a ball is `{ finishes: [] }`, no type. `finishCount` (engine.js:134) is the single point where a ball's effects are read, which is good. Change first: add `type` to the ball (`SAVE_V` bump), a `BALLS` registry with the same hook names as `FINISHES` (`chips`, `land`, `reroll`, `text`, plus `color`), and make `scoreAt`, `leaves` and `spin` iterate the ball's type hooks and its finishes' hooks through one `effects(ball)` list. Move the finish colours into `CFG.finishes[f].color` so the page's `FC` map goes away. Then a ball type is one `CFG` row plus one registry entry, and the pack picker and legend read its colour and text from data.

## What must remain true

The contract every change keeps, rewritten on 2026-12-16 for the five systems build. Each line names what enforces it. "By hand" means checked in a browser, with no automated test.

1. **One route for every calculation.** `scoreAt` scores one ball on one pocket. `stakes` is what a chip bets, wins and loses. `combosOf` finds combos. `slotMult`, `ballsOf` and `rollsOf` read a slot. `odds` is every odds figure, `outcomes` is the placing box, and `expect` (the bots' planning) averages `scoreAt`. `targetOf` and `targetFor` are every target, `weights` every landing chance, `sellPrice` every sale and `cutCost` the price of removing a chip. `spin` is the only thing that applies a result. Nothing else works out a score, a win, a chance or a slot's Mult. Enforced: "one route" test, "outcome box" test, the scoring tests, golden run.
2. **Every number lives in CFG, and every sentence that states a rule is built from it.** Engine text functions: `offerText`, `modText`, `abilityText`, `bossText`, `charText`, `kindLine`, `kindSay`, `say.*`. Enforced: "text comes from the numbers", "combo words", "every boss has a rule", "the text check can fail", and the page check for the words on screen.
3. **A new item is one data entry plus its CFG numbers.** Covers offers (`OFFERS`), chamber modifiers (`MODS`), chip abilities (`ABILITIES`), Possemen (`POSSE`), bosses (`BOSSES`), characters (`CHARS`), bet types (`CFG.types`), combos (`CFG.combos`), unlocks (`CFG.unlocks`) and pocket kinds (`CFG.kinds`). Core code, the page and the bots never name one. Enforced: the "one place" tests (one adds a made-up Posseman). Pocket kinds have no made-up test yet.
4. **Bots act only through player actions** (`enter`, `place`, `spin`, `next`, `act`, `buy`, `reroll`, `cut`, `sell`, `movePosse`, `moveMod`, `nextRound`) and never write to the run. `newRun({ posse })` lets the probe start a run with a Posseman. Enforced: the "bots only act through player actions" test (bots.js and probe.js), golden run.
5. **`newRun` declares every field, stats included, and `SAVE_V` bumps when the run's shape changes, with a new fixture.** Enforced: the "declares every field" test (one full run per character), and the save fixtures test, which fails if `saves/v<SAVE_V>.json` is missing. `node saves/make.js` writes it.
6. **The chamber fires in order and keeps turning across rounds.** A slot's Mult is read only through `slotMult`. A slot holds at most `CFG.chamber.maxMods` modifiers. Enforced: chamber tests.
7. **Betting is real roulette.** Every chip is a bet; a hit wins the bet at its odds, a miss loses the bet; chips stack. Every bet type is fair on 36 numbers: (odds + 1) times the numbers covered is 36. Enforced: the odds, bet and stack tests.
8. **Mult applies to the net of the whole spin, and a spin never lowers your score.** A losing net scores 0. A boss rule that touches Mult applies to the whole spin. Enforced: the worked examples test, "a spin never lowers your score", the boss 4 test.
9. **Each ball scores on its own.** A ball that misses counts for nothing, hits add up, a re-roll is per ball that missed, and a zero's lock needs every ball on a zero. With several balls each ball is settled in full before the next, what Possemen save included. Enforced: Twin Guns and Bounce tests.
10. **A combo counts only when every bet in it hits on the same ball, and a chip counts toward one combo.** Enforced: combos test.
11. **A bad pick in the shop charges nothing. New offers refreshes the main shelf only. Shop actions happen only in the shop. The pouch never goes below its minimum.** Enforced: buying, shelf, pouch and refusal tests.
12. **A bundle shows nothing until it is paid for, and once open it must be used before the round starts.** It cannot be opened without room for every pick. Enforced: the three bundle tests.
13. **A boss rule applies only in its boss round, and the whole floor is known before it starts.** Bosses are drawn when the run starts. Enforced: house and boss tests.
14. **What is unlocked is fixed when a run starts.** The run carries its own `unlocked` list; a finished run is banked into the profile once. Enforced: unlock tests.
15. **A saved run plays on exactly like one never saved.** Enforced: save round trip test.
16. **A save from another version is never silently destroyed.** It is kept under `rb-run-old` and the start screen says so. A profile from another version is started over. Enforced: `canLoad` and `canLoadProfile` tests. The page path was checked by hand.
    - 2026-12-23: a run found saved when the page opens is not entered. It waits on the start screen (`held`): Resume picks it up (`pickUp`), New run asks once and then replaces it, and `keep()` leaves `rb-run` alone while a run is held. A finished run still opens on its own last screen.
    - 2026-12-23: playtest tools sit behind `CFG.playtest` (no rule reads it). Today that is Copy run: the run as the database's row (`runRow`), on the clipboard; the last run with a spin is kept as text under `rb-last`. Off for a public release.
    - 2026-12-23: the boss rule in force is always asked of `bossNow(R)`. In the final boss's round it answers with one of the run's other rules, by spin (`bossTurn`), so nothing that scores, previews or logs needed to learn about the final boss. A rule that reads the spot a chip is on gets it through `stakes(R, c, crew, boss, where)`; last spin's spots are `R.prev`.
    - 2026-12-23: a goal that counts only harder runs is the same goal with `on: n`. `bank` keeps every count once for all runs and once for each harder challenge the run was on or above (`roundsCleared@1`); `progress` reads the right one. Nothing else knows about it.
17. **A spin is saved the moment it resolves, before the ball animation.** Closing the page mid-roll cannot undo it. Checked by hand.
18. **Every build is named.** `build.js` stamps a short hash of the page. The start screen shows it, and every logged run records it as `wheel-<hash>`. Automatic.
19. **`wheel/index.html` is always the build of the committed source.** Enforced: stale-build test, which also compiles the page's script.
20. **Structure-only changes leave the golden run and the page text identical.** A deliberate change re-saves them with a logged reason (`GOLDEN.md`, or the commit message for `page_ref.txt`). Enforced: golden test and `pagecheck.js`.
21. **Every chip is in exactly one place:** the draw, the discard, the hand, on its way back to the hand, or kept on the table. Enforced: the chip conservation test, and the lock, Squatter and Scout tests.
22. **A zero is named by text (`'0'`, `'00'`), every other pocket by its number, and `isZero` is the only test for one.** Bets are laid out on `NUMS` (1 to 36), never on the wheel's size. Nothing replaces a zero. Enforced: zero and buying tests.
23. **No em dashes or en dashes in the source or in anything the game says.** Enforced: test.
24. **A Posseman is read only through `actors`, and what is shown before a spin is what happens.** The part of the wheel the Stranger shows is where the ball lands, Bounce, Magnet and extra balls included; the odds on screen are the weights the spin rolls on. Enforced: the Stranger and Magnet tests, the order test.
25. **A ball scores Score x Mult, then what is added after Mult.** Losses come off bonus Score too, and Score never goes below 0. Enforced: the Undertaker and score tests.
26. **The tutorial listens; it never plays the game for itself.** The rules hold no tutorial text and never call the tutorial. Lessons are one list, their plain lines come from `CFG` and the text functions, and every Silas line is in `SILAS`. Enforced: the lesson text test.
27. **Every system has a lesson.** Every offer type, modifier, ability, combo, boss, character and bet type you do not start with, and the four Possemen that change the screen. Enforced: the "every system has a lesson" test.
28. **The walkthrough is a real run played through player actions, and it is never a logged run.** Only its beat's tap does anything. It is not saved, not written to the database, not banked, and it unlocks nothing. Enforced: the walkthrough test, and `pagecheck.js` (dead taps, the stand-in database, storage).
29. **Seen lessons live in the profile and an older profile keeps working.** Enforced: the profile test.

## How upgrades and overhauls are handled

**(1) A small upgrade: a new offer, modifier, ability, combo, boss, character, bet type, pocket kind or unlock, or a CFG number.**
1. Read `HANDOFF.md` and `DECISIONS.md`. Get Triston's OK for any design, UI or balance change.
2. Edit the one table: its entry in `OFFERS`, `MODS`, `ABILITIES`, `POSSE`, `BOSSES`, `CHARS`, `CFG.types`, `CFG.combos`, `CFG.kinds` or `CFG.unlocks`, and its numbers in `CFG`. A new modifier or kind also needs a `color` in CFG. Its text comes from a text function, never typed beside a number.
3. If it is a new kind of thing (a registry that did not exist), add a made-up-entry test and a text test for it.
4. `node test.js`. Add the check that pins the new rule first. If the golden run changes and the change is meant, run `node bots.js --save-golden`, read the diff, and log why in `GOLDEN.md`.
5. `node bots.js 300 --seed 1`: look for broken or absurd, not for balance.
6. `node build.js`, then `node pagecheck.js`. If the words on screen are meant to change, run `node pagecheck.js --save`, read the diff, and say why in the commit.
7. If the run's shape changed: bump `SAVE_V`, add the field to `newRun`, and run `node saves/make.js`. If the profile's shape changed: bump `PROFILE_V`.
8. Commit as Triston, with the source and the built page in the same commit. Push to `main`. Republish the artifact from the built page.
9. In the same change, update `DECISIONS.md`, `HANDOFF.md`, `IDEAS.md` if an idea moved, and `TUTORIAL.md` for every new system. A new system also adds its lesson to `LESSONS` and its line to `SILAS`.

**(2) An overhaul: a module split, or a change to the run's shape.**
1. Freeze features. No design or balance change rides along. Triston plays the last feature build first.
2. Pin behaviour first. The golden run, page check, save fixtures and save round trip test exist now. Widen them if the overhaul touches something they do not exercise.
3. Make the change in small steps with no play change. Run the gate after each step and commit each one.
4. Prove it. "No play change" here means all checks pass, `golden.txt` is byte-identical, `page_ref.txt` is identical, and the current save fixture loads and plays on. If the run's shape changed, the old fixture must be refused cleanly and the start screen notice shown.
5. Ship: build, page check, commit, push, republish, update the handoff.

## Suggested order of work

Smallest safe steps first. Each can ship and be played alone. None changes how the game plays unless flagged.

1. **Done 2026-12-15 (bd3b828).** Fix the unused-spins text (page.html:120) to compute from `C.cash.perSpare`, and replace "six slots", "half", "a third" and the four chips-down messages with text built from `C.chamber.slots`, `C.place` and `E.paysNow`. Structure only; words read the same today.
2. **Done 2026-12-15 (4d86e44).** Seed: store `seed` in `newRun`, seed `rnd` from it, give `bots.js` a `--seed` flag and per-spin output, save `golden_ref.txt`. Structure only. This is the safety net for everything below.
3. **Done 2026-12-15 (bd3b828).** Build stamp: `build.js` writes a short content hash into the title and the start screen and into the database `build` field. Structure only.
4. **Done 2026-12-15 (03b5ffb).** Tests: reroll cost and refusal, won state, save round trip, rarity odds (seeded), cut at minPouch, actions refused outside the shop, planted-drift check for engine text, rebuild-and-compare for `index.html`, and print the failing test's name. Structure only.
5. **Done 2026-12-15 (6e85c6a).** Fix bots: replace `p.kind` with `pks`-style reads of `mult`, `chips`, `cash`; take the typed 3, 6 and 36 from CFG or `R.wheel.length`; take finish preference from the registry (for example prefer finishes with a `land` hook). Re-save the golden reference with a log line. Changes bot play only, not the game.
6. **Done 2026-12-15 (a45102c).** One route: add `E.odds(R, type, where)` and `E.expect(R, placed)` (or `scoreAt` with a placed override) in the engine; the page and bots call them. Golden identical.
7. **Done 2026-12-15 (8730433).** Derive chip geometry from `covers`: `covers()`, `spots()`, `spotName()` read `CFG.types[t].covers`; page grid columns from spot count. Golden identical. This is the step that makes a chip type one entry.
8. **Done 2026-12-15 (809b52f).** Colours into data: `CFG.finishes[f].color`, `CFG.kinds[k].color`; remove `FC` and `KC`; label the keep line from the finishes that have a `chips` hook. Golden identical.
9. **Done 2026-12-15 (4286f5a).** Save after `E.spin` before the animation starts, so a reload mid-roll shows the result. **Flag: this changes play.** It removes a free re-spin a player can get today by closing the tab. Owner's call, but I recommend it.
10. **Done 2026-12-15 (077dd0c).** Old saves: keep the previous save under `rb-run-old` and show one line on the start screen. Structure only; add `window.onerror` with the build stamp and run id at the same time.
11. **Done 2026-12-15 (59ac896, 254f186).** Chamber slots as objects behind `slotMult(R, i)`, `SAVE_V` 5 with a fixture. Golden identical. This prepares the slot-ball upgrades.
12. **Waiting** for Triston to play the finish build. Split engine.js into `config.js`, `data.js` (OFFERS, FINISHES), `rules.js`, `state.js` with `build.js` concatenating. Golden identical, built page differs only in order. Only after steps 2 and 4; not before the owner has played the finish build.
