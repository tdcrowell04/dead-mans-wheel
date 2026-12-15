# Dead Man's Wheel v178: engineering review and codebase plan

Read-only review; no game file was changed. Line numbers match the real file (`/tmp/p/review_copy.html` is the copy with image blobs stripped).

## Verdict

The game works and its data tables are a decent base, but the rules live in about five giant functions where numbers, relic checks and player text are typed by hand side by side, so every balance change can make the text wrong. The bigger surprise is that the bots do not play the real spin path, so the balance numbers for nights 7 and 8 are not trustworthy and the bots cannot yet serve as a safety net for a refactor. Fix the safety net first, then the settings block and generated text, then saves; leave the deep restructuring (relic hooks, payout pipeline) until after release.

## What is solid (leave alone)

- **Data tables.** `RELICS`, `CLASSES`, `KITS`, `TOOLS`, `NRULES`, `BRULES`, `CURSES`, `FEATS`, `COACH` are already lists of definitions. Right shape, used inconsistently.
- **The `HEAT` object and `TRICKD` text** (1712, 1757). The text reads its number from settings. Copy this pattern everywhere.
- **Input handling.** One click listener with a `data-act` switch (2866 to 2962). Simple and robust on mobile.
- **Full redraw per action.** A per-render cache (`RC`, 2856) keeps it cheap. Not worth optimising.
- **Two-slot save, storage wrapper, crash notes, generated audio, SVG wheel.** Proportionate.
- **Seeding works today.** Bots run twice with a seeded random shim gave byte-identical output, with no game change.

## Top problems, ranked

1. **The same number is typed in three to five places.** Example: Gold Leaf life is `goldLife()` in code, "after 3 hits" in the tool text (1196) and again in the Payouts sheet (2471). Each relic has its number in the effect code, in `desc`, and again in the stacked text table `TOT` (1368). Risk: every tuning pass tells the player something false. The audit's seven findings are one systemic problem, not seven typos.
2. **The bots bypass the real spin.** `botSpin` in `bots.js` never calls `spin()` or `doSpin()`; it rebuilds the spin by hand. It never sets `G.last` or `G.staked`, so for bots the House's weak spot bonus is always zero, the "Thick hide" rule makes the House unhurtable, and the night 7 Reckoning never closes a bet. It also keeps its own copy of the minigame difficulty formula. Risk: night 7 and 8 balance figures are wrong, and a refactor can pass the bots yet break real play.
3. **`resolve()` is one function of about 21,000 characters** (2173 to 2299) doing payout, dozens of relic effects, Heat, getting caught, Lucky Draw, curses, boss damage, logging and screen text, in an order that matters. The script has 153 `has('relic')` checks, 98 `cnt('relic')`, 24 class checks and 71 night-number comparisons. Risk: a new relic means edits in four to six places, and bugs hide. One likely live bug: the boss rule Grudge says "Tricks add double Heat", but the doubling is applied only to the printed breakdown, not to the Heat itself (2213 versus 2216).
4. **Saves have no upgrade path.** The whole run object is dumped as is. A run save whose version is not exactly 1 is silently thrown away (1288). Progress with format version other than 3 has its class unlocks wiped (1082). The run object has 133 fields; about 35 are set at the start, the rest appear on demand. Risk: once sold, an update that loses progress means refunds and bad reviews.
5. **Errors are swallowed.** 87 empty `catch` blocks, including around the receipt and boss damage maths (1602, 1423). Risk: a bug shows up as a quietly wrong number and is never reported.
6. **Calculations borrow the live game state.** The receipt temporarily empties your relics and zeroes Heat to work out each line (1600); weak spot damage swaps your bets (1423). Risk: fragile, and blocks a clean payout pipeline.
7. **Leftovers from removed systems.** Six boss rules that can never be drawn are still checked 15 times; an undefined variable `wasH`; `synTag` returns on its first line; `heatCap1` unused; `HEAT.bet` and `HEAT.streak` set to 0 with their code still wired in.
8. **Release hygiene.** The release build still carries the playtest reporting address, the `?unlock=all` switch, and the demo file contains the full game behind one flag.

## Target structure

Source split into small files, with a build step that emits one `index.html`. A build already exists (`release/build.js`, esbuild), so this extends it. Reason: a 2,000-line script with 20,000-character lines, half the file images, cannot be edited or reviewed safely by a person or an AI.

- `config`: every tunable number, grouped (tabs, heat, shop, boss, tricks, classes, tiers).
- `data`: relics, classes, house rules, boss rules, curses, the per-night wheel growth table. Each entry carries its numbers, a text function that reads them, and optional hooks (`onSpinEnd`, `payMult`, `onNightStart`).
- `rules`: pure functions (odds, payout, heat) that take state in and return results. No screen code.
- `state`: one `freshRun()` listing every field with a default, save with a version number and an ordered list of migrations.
- `rng`: one seeded stream for game outcomes, a separate one for cosmetics.
- `tests`: seeded golden bot run, save fixtures, text-versus-value check. Screen, audio and art code stay as they are.

## Step by step plan

| # | Step | Effort | Risk | How to prove nothing broke |
|---|---|---|---|---|
| 0 | Golden run: seeded bots, output saved as the reference; plus `node --check` | Small | None | Two runs match byte for byte (already shown to work) |
| 1 | Pull the non-animated part of `doSpin` into one function; make bots call it and `spin()` checks | Small to medium | Low | 1a game-side extraction: golden identical. 1b bot switch: new reference, differences explained |
| 2 | Settings block, one system at a time (heat, shop, boss, tabs, tricks, classes) | Medium | Low | Golden identical after each system |
| 3 | Text from data: merge `desc` and `TOT`, help sheets, notes; add the text check (change each setting, assert the text changes; flag digits typed inside strings) | Medium | Low | Golden identical; text check passes; read-through of every sheet |
| 4 | Delete leftovers; fix Grudge | Small | Low | Golden identical for deletions; Grudge change is deliberate |
| 5 | Save versions, migrations, `freshRun()` defaults; never wipe progress | Small to medium | Medium | Load saved v178 and older backup saves in node; all open and play |
| 6 | Report errors from game maths instead of hiding them; strip playtest switches from release build | Small | Low | Smoke script; bots show zero reported errors |
| 7 | Split into source files plus one-file build | Medium | Medium | Built file gives identical golden; bots read the built file |
| 8 | Relic and class hooks, staged payout pipeline, split `resolve()` | Large | High | Golden identical at each relic moved; receipt totals compared spin by spin |
| 9 | Game RNG stream, run-mode object (endless, daily, score) | Medium | Medium | Same seed gives same run in browser and node |

## Before release versus after

**Before (feature freeze):** steps 0 to 6. High value, low risk; step 5 gets expensive once paying players have saves. Step 7 if time allows.

**After:** steps 8 and 9, before endless or daily mode is started, since those modes are what the current structure will fight.

---

## Appendix: evidence

**Text and value drift (problem 1)**
- 1196 Gold Leaf: "add 12 Heat... flakes off after 3 hits"; 1194 Branding Iron "add 12 Heat"; code uses `HEAT.tamper` and `goldLife()=3+2*cnt('assay')` (1329). 2471 repeats "after 3 hits". 1615 does it correctly.
- 2484 "Buy up to 2 relics, 2 wheel tools... Restock up to 2 times" versus `buyMax` (2343) and `rrMax` (1359).
- 2487 "No bet can cover more than 65%" versus `capV=G.cls==='wreck'?0.75:0.65` (2379). Same line: "25% more each time" versus `1.25` in `toolPrice` (1470).
- 2733 "60% of the chips you walked in here with" versus `bossHP()` = 60% x `BOSS_K` 2.5 (1415), plus debt added at 1924.
- 2735 tab label counts `freeLeft+freePaint`; card at 2730 shows only `freeLeft`.
- 2478 "until all ten have been played": `NRULES` has 10 entries, but from tier 2 the House number is fixed and excluded from the draw (1412), so 9 rotate.
- 2455 and 2837 Heat bonus typed as `10`, `20`, `30`; code is `heatPct()=10*heatTier()` (1190). Thresholds 25/50/75 appear as literals (8 uses of `heat>=75`, 9 of `heat>=50`).
- 2457 and 2758 "Heat -25" versus `G.heat-25` in `drink()` (1332).
- 2482 "x1.5... x2" versus `specX` (1533). 2452 "10% of the tab... up to 5" versus `earlyBonus` (1358).
- Curse list typed three times: `CURSE_LIST` (1871), `CURSES` (1881), sheet (2480).
- 2284 "down to 66%... 2 more spins" versus `bossCheck` (1440). 1936 "40% of your chips" versus `0.4` (1923, 1386).
- Relic numbers in three places, e.g. Horseshoe: `0.25` (1547), desc (975), `TOT` (1368). `curTxt` (1376) recovers numbers by regex-reading the description text.
- "Tonight's tab" in relic text, but 23 uses of `TOLLS[G.night-1]` (the undiscounted base) rather than `toll()`. Claim Deed (2314) uses the real tab. Inconsistent.

**Bots (problem 2)**
- `bots.js` contains zero references to `G.last`, `G.staked`, `sevN`, `spin(` or `doSpin`. `weakBonus` reads `G.last` (1423); Reckoning reads `G.staked` (1923), written only in `doSpin` (2121).
- Minigame formula `0.23-0.015*(n-1)-heat*0.0008` copied from `sleight()` (2021) into `SIM_SKILL`.
- 24 `SIM_SKILL` branches inside the game, some changing play (2106, 2132, 2366).
- 12 `typeof x==='function'` guards in the bot for functions that may not exist.
- Speed: about 0.25 s per run; 8 strategies x 150 runs took 5 minutes. Seeded 25-run sample: identical twice, different with another seed.

**Giant functions and bolted-on cases (problem 3)**
- `resolve()` 2173 to 2299. `startNight()` 1908 to 1938, with class blocks at 1916, 1918, 1919 and night blocks at 1923, 1924, 1935, 1936. `grow()` 1893 to 1905 is six `if(nt===N)` blocks. `pocketClick()` 2355 to 2388 handles nudge, magnet and six tools. `render()` 2826 to 2857.
- Payout spread over `baseOdds0` (1540), `baseOdds1` (1539), `mult` (1573), `xm` (1362), `payout` (1590), `specX` (1533), then post-adjusted in `resolve` (2204 to 2207).
- Tutorial check inside the ball picker: `COACH[...].id==='mag2'` forces the result (2008).
- Grudge: `up` at 2213 has no doubling; `gm` appears only in `add(...)` display calls at 2216.
- Per-spin Heat cap written inline as `was<60?75:was<75?90:999` (2227) while unused `heatCap1` (1729) says 100.

**Saves (problem 4)**
- 1286 `JSON.stringify({v:SAVE_V,at:now,g:G})`; 1288 rejects `d.v!==SAVE_V`. 1082 `if(m.fv!==3){m.cls=[];m.prog={};...}`.
- One-off fixes inside `resumeGame` (1292): `deadman` to `outlaw`, `neighbors` to `ringer`, rebuilding `copy` flags.
- `newGame` (1474) sets about 35 fields; 133 distinct `G.` fields are used. `saveGame()` runs on every render (2856). 9 direct `localStorage` calls bypass the `store` wrapper.

**Errors and state borrowing (problems 5, 6)**
- 106 `try`, 87 empty `catch`. `receipt` (1600 to 1602) sets `G.relics=[]`, `G.heat=0`, `G.spec=null` and restores in `finally`. `weakBonus` (1423) swaps `G.bets`. Black Cat Bone swaps `G.nr`, `G.watch`, `G.boss.rules` (1998).

**Leftovers (problem 7)**
- `bossRule` is asked about `allin`, `inside`, `number`, `spread`, `stars`, `handsoff`; none exist in `BRULES` (1415). `BRESTRICT` (1428).
- `wasH` (2267) never defined. `synTag` (2720) starts with `return ''`. `heatOn=()=>true` (1713), 13 call sites. `HEAT.bet:0`, `HEAT.streak:0`, `HONEST_WIN=1`. "Banker interest" label (2188) unreachable. `applyKit` (1188), `G.kit`, `cut=0` (2242) unused. Bot files `bots-v26.js` to `bots-pre161.js` and 130 backup HTML files sit beside the source.

**Other**
- 67 `Math.random()` calls, game and cosmetic mixed (for example 2139 animation, 2401 end-screen motes).
- 7 embedded images or fonts total 438 KB of the 869 KB file.
- Release: `SHEET_URL` present in `release/full/index.html` and `release/demo/index.html`; `?unlock=all` and `dmw_all` (1082); `?demo=1` (1213). The release folder on disk is v141, not v178.
- Count note: I find 93 relic definitions, not about 129.
