# Turnover: the roulette builder

**2026-12-21: the tutorial is built (`TUTORIAL.md`, build `wheel-808d952`).** Read "This session (2026-12-21): the tutorial build" below. It is pushed but not on the artifact, and its player text has not had the wording review.

**2026-12-17: the Possemen build is in (`systems/POSSE.md`, build `wheel-283d908`).** Read "The game as built" and "This session (2026-12-17): the Possemen build" below. It is pushed but not on the artifact, and its player text has not had the wording review.

**2026-12-16: read `CORE_SYSTEMS.md` first, then the five signed-off pages in `systems/`.** Triston set the game's direction to a few tight core systems. All five were built together on 2026-12-16 (see "The game as built" and "This session (2026-12-16)" below). Sections about earlier sessions are history.

Written 2026-12-15 for the next working session (Claude Code or a fresh chat). Read this first, then `DECISIONS.md`, `IDEAS.md`, `TUTORIAL.md` and `ARCHITECTURE.md`.
Updated 2026-12-15 (second session): procedures section, decisions log, architecture review, corrections, then structural steps 1 to 11 of the review shipped, then the same-bet rule and the double-zero wheel (see "This session" below).

## What this is

Triston's first game to sell: a roulette roguelike builder. Old west saloon sliding into cosmic horror, Silas the skeleton dealer.
Its core loop is his own take on Bingle Bingle (a roulette builder he studied): the fun is in the shop, the spin is the payoff.
This folder (`wheel/`) is the game. The older prototypes (the original Dead Man's Wheel at the root, `next/`, `tricks/`, and the old game's `docs/`) were removed on 2026-12-31 (Triston: "we're scrapping the old game"); `faro/` and `blackjack/` on 2026-12-15. All are in git history: the last commit with the old game is `b772ceb`. The root `index.html` now only sends visitors to `wheel/`, and `/README.md` is the Wheel's front page. Triston's Silas drawing at full size, and its layers, are kept in `src/art/originals/`.

## Where things are

- Source: `wheel/src/` (the rules: `engine.js` is the front door and each topic is a file in `engine/`; the UI: `page.html` the shell, `page.css` the styles, `page.js` what runs when the page opens, and the screen code in `screen/`, one file per screen or job; `test.js`, `bots.js`, `build.js`). See `wheel/src/README.md`, which lists every file and what it holds.
- New to the code: `wheel/CODE_GUIDE.md` (twenty minutes: the three ideas, the map, one spin followed through). Keep it true when the structure changes.
- Triston is learning to read and write this code. His course is a separate claude.ai artifact, "Wheel code school" (slug `d467a7dc-9535-4f7e-adef-395d7182a911`, made 2026-12-31): nine floors of lessons built on this source, with exercises he types and runs in the page. Its files live in the artifact, not in this repo (`notes/AUTHORING.md` there is the brief for writing a lesson, and `await checkCourse()` in the page's console checks every lesson). His progress is in that artifact's database (`learners`). When a change makes a quoted card or number in a lesson wrong, fix the lesson. When explaining code to him, show a real piece, go line by line, then let him try.
- Playable page: `wheel/index.html`, built from the source. Live at https://tdcrowell04.github.io/dead-mans-wheel/wheel/
- Wording review: `wheel/WORDING.md` (the brief for the plain-English reviewer, and the words the game uses).
- Decisions log: `wheel/DECISIONS.md`. Standing rule: every decision made in a session is logged there in the same change. Read it before proposing anything.
- Design ideas and build order: `wheel/IDEAS.md`. Add Triston's ideas there as he gives them.
- Architecture review and what must remain true: `wheel/ARCHITECTURE.md`. Read it before any structural change.
- Tutorial plan: `wheel/TUTORIAL.md`. Standing rule: every new system updates it in the same change.
- Engineering rules: "Engineering rules in force" below, and "What must remain true" in `wheel/ARCHITECTURE.md`. They came from two reviews written for the old root game (`docs/ENGINEER_CHECKLIST.md`, `docs/ENGINEERING_REVIEW.md`), removed with it on 2026-12-31 and in git history at `b772ceb`.
- Also published as a claude.ai artifact ("Dead Man's Wheel", called "Roulette builder: finish test" until 2026-12-31; slug `6622b3e2-d676-46a4-b177-aeeafa8457aa`) that logs each run to its database. Both a claude.ai chat and a Claude Code session can read those logs (see Procedures). The GitHub Pages build logs nothing yet.

## The studio

Work is run as a studio (Triston, 2026-12-28): named roles, the same workflow for every task, and a notebook per role that is read before work and written before reporting.

- `studio/README.md` the handbook: who decides, the roster, the workflow, the notebook rules.
- `studio/notes/<role>.md` each role's notebook. It is the role's memory.
- `/.claude/agents/<role>.md` the job descriptions: balance designer, engineer, UI designer, QA tester, wording reviewer. The producer is the main session.
- `/.claude/skills/studio-task/` the workflow for a task. `/.claude/skills/ship/` the checks and release steps.
- `tools/` the bot measurements and the screen-fit check, with a guide.
- `/CLAUDE.md` tells every new session to start here.

## How to work

```
cd wheel/src
node test.js              # all checks must pass before shipping (115 today, including the golden run, ESLint and a stale-build check)
node build.js             # writes ../index.html and stamps the build (needs `npm ci` in wheel/ once: see below)
node pagecheck.js         # plays the built page at 844x390 (a phone held sideways) on a fixed seed, the tutorial run included; every screen's text must match page_ref.txt
node bots.js 300 --seed 1 # rough balance read only (about two minutes); never tune to bots alone
node probe.js             # what each offer, modifier, character and Posseman is worth to a bot (about 20 minutes)
```

The code is formatted with Prettier (since 2026-12-29). From `wheel/`: `npm ci` once, then `npm run format` after editing code and before the checks. `npm run format:check` says whether anything is off.

The code is ES modules (since 2026-12-29): every script uses `import` and `export`, and needs Node 22.18 or newer. `npm ci` installs three pinned tools: the formatter, the bundler (esbuild) that `build.js` uses to make the code into one script for the page, and ESLint. Without it `node build.js` stops and says so, and `node test.js` runs every rule check and then says in one line that its last two checks could not run. The bots and the tools load the rules from the source and need no install.

ESLint (since 2026-12-30) reads all of the code for a name that is used but never declared or imported, and for an import nothing uses. A forgotten import does not stop the build and the page only throws when that line runs, so no other check sees one. `node test.js` runs it as one of its last checks; `npm run lint` from `wheel/` runs it alone, in about a second. Its settings, and the lists of names the code takes from the browser and from Node, are in `wheel/eslint.config.js`.

What each file is: `wheel/src/README.md`. When the golden run or page text should change, see `GOLDEN.md` and the top of `pagecheck.js`.

Commit as Triston: `git -c user.name="Triston" -c user.email="tdcrowell04@users.noreply.github.com" commit ...` and push.
Every change goes to GitHub. `pagecheck.js` plays the page at phone size, held sideways (844x390), on every change. For a change to how something looks, also look at a screenshot; Triston plays on his iPhone.

## Procedures

**The design loop.** Pitch in a few lines. Triston OKs it. Build that one thing. Ship it. He plays it on the artifact. Read his run from the log before suggesting the next change. Log the decision in `DECISIONS.md`. Anything he directly asks for can be built without a pitch, but flag every call made along the way.

**Shipping one change, in order.**
1. Edit the source in `wheel/src`. Rules go in the file for their topic in `engine/` (`engine.js` lists what the rest of the code may use), the screen in its file in `screen/` (its styles in `page.css`, the page shell in `page.html`; something that must run when the page opens goes in `page.js`).
2. If it adds a new kind of thing (offer, chamber modifier, chip ability, Posseman, combo, boss, character, bet type, pocket kind, unlock), add its data entry and make sure the made-up-entry test still covers that table. It must explain itself on its own card or on the screen where it applies; there are no hints (2026-12-29), and a test fails until every offer type, modifier, ability, combo, boss, character and bet type does. A thing the tutorial teaches also gets its line in `LINES` and Silas's in `SILAS` in `engine/lessons.js`.
3. The build name is automatic: `build.js` stamps a short hash, shown on the start screen and logged with every run as `wheel-<hash>`. Note the hash of each build Triston plays in `DECISIONS.md`.
4. If the run's shape changed, bump `SAVE_V`, add the field to `newRun`, and run `node saves/make.js`. If the profile's shape changed (progress between runs), bump `PROFILE_V`; an older profile is then started over.
5. `node test.js` must print all checks passed. Add a check for the new rule first if none exists. If it fails on "every name the code uses is declared or imported", it lists the file, line and name: add the import or fix the name (a name the browser or Node gives that is new to the code goes in its list in `eslint.config.js`). A meant change to the golden run: `node bots.js --save-golden` and a line in `GOLDEN.md`.
6. Any word a player sees that is new or changed goes past the wording reviewer first (`WORDING.md`: one agent, brief there). Tell Triston the before and after.
7. `node build.js`, then `node pagecheck.js`. A meant change to the words: `node pagecheck.js --save` and say why in the commit.
8. Update `TUTORIAL.md` (step, layer, lesson), `IDEAS.md` if an idea moved, and `DECISIONS.md`.
9. Commit as Triston, push. Republish the artifact from the built `index.html` (slug above, keep its `db` declaration). Push to `main` so Pages updates.
10. Tell Triston in a few lines what changed and what to look for when he plays.

**Branch.** Everything goes to `main` (Triston's call, 2026-12-15). GitHub Pages serves from `main`. A Claude Code session may start on a session branch (`claude/...`); push the same commits to `main` as well so Pages and the repo front page never lag.

**Reading a run.** The artifact's database has one collection, `runs`, one document per run, keyed by run id. Fields: `build` (which build it was played on: `wheel-a` to `wheel-d` were hand-typed, from 2026-12-15 it is `wheel-<hash>`), `over` (`won`, `lost` or null while live), `round`, `cash`, `char`, `challenge`, `bosses` (one per floor), `unlocked` (what the profile had open), `pouch` (chips with abilities), `chamber` (modifiers per slot), `wheel` (pockets with bonuses), `counts` (numbers that appear more than once), `best` (biggest spin), `buys` (every purchase, sale and move by round), `spins` (one entry a spin: round, spin, bets, landed pockets, bounced, slot, mods, boss, combos, net, chips, mult, cash, total, running score, target, locked). Runs from before 2026-12-16 have the older fields (`balls`, slot Mults). From Claude Code use the artifact database list tool on collection `runs`; from a claude.ai chat ask it to read the artifact's data. Check the `build` field first: a run on an older build says nothing about the current one.

**Structural work (overhauls).** Follow `ARCHITECTURE.md`: pin behaviour with tests first, change structure with no play change, prove tests and bot output are identical, then ship. Triston approves the order of work before it starts. Structure changes and play changes never ship in the same commit.

**End of session.** Update this file: what was built, what he said, the next steps, open questions. Update `DECISIONS.md`. Nothing is left only in chat.

## Triston's standing rules

- Never use em dashes, in anything written for him or in the game.
- Short, plain reports. No walls of text.
- He approves every design, UI or balance change before it is built. Things he directly asks for can be built, but flag any call you made along the way.
- Don't just go along with everything he says. Give an honest view.
- Fix root causes, not symptoms.
- Don't change things foundationally just because of bot play. Varied, fun basic play first; tune items after.
- Don't design fun by balancing numbers. He rejected a punishing rule for exactly that. Pushback from the house must be clever and sharp in the moment, never run-long punishment for playing.
- Change one thing, then he plays it. Cut before fixing. Nothing gets more than a day of thinking before it is playable.
- Intuitive above all. He reads definitions closely: every text must say plainly what you get.
- Show, don't tell: if the player can read it from the screen (wheel, chips, chamber), that beats a sentence. Words back up what is shown.
- Every wording choice a player will see is run past an everyday-spoken-English reviewer before it ships (`WORDING.md`).
- The story, Silas's lines and lore are his to write. Use placeholders. Silas's lines are text only (no voice acting), in character; the voice guide is in `TUTORIAL.md`.
- No AI art ships. His bar scene and Silas art stay.
- No real gambling or money elements.
- One AI agent at a time, if any. Since 2026-12-28 he wants the work run as a studio of role agents (`studio/README.md`). Read together (the producer's call): never two agents changing the game at once. One role edits the source at a time; roles that only read may run alongside.
- When he lays out a multi-step process, do it in his order.

## Engineering rules in force (from the checklist)

1. Every number lives in `CFG`. Text is built from those numbers, never typed beside them. A test proves changing a number changes the words.
2. A new item is one data entry. Registries: `OFFERS` (shop), `MODS` (chamber modifiers), `ABILITIES` (chip abilities), `POSSE` (Possemen, with their numbers in `CFG.posse`), `BOSSES`, `CHARS`, plus the data tables `CFG.types`, `CFG.combos`, `CFG.kinds`, `CFG.unlocks`. Core code, the page and the bots never name a specific one. A test adds a made-up entry to each and uses it.
3. Previews and real results use the same pure functions (`scoreAt`, `stakes`, `outcomes`, `odds`, `weights`); `spin` is the only thing that applies them.
4. Bots act only through what a tap can do (`enter`, `place`, `spin`, `next`, `act`, `buy`, `reroll`, `cut`, `sell`, `movePosse`, `moveMod`, `nextRound`). They never write to the run.
5. `newRun` declares every field a run has (a test checks), and saves carry `SAVE_V` (11 today). Bump it when the run's shape changes and run `node saves/make.js`; a test fails until you do. Progress between runs is a separate profile with `PROFILE_V` (1 today).
6. One route for every calculation: `scoreAt` (one ball on one pocket), `stakes` (what a chip bets, wins and loses), `combosOf`, `slotMult`, `ballsOf`, `rollsOf`, `odds`, `weights`, `outcomes`, `expect`, `targetOf`, `targetFor`, `sellPrice`, `cutCost`, and `actors` (who in the posse acts). Nothing else works out a score, a win, a chance or a slot's Mult.

The full contract, with the test that enforces each line, is "What must remain true" in `ARCHITECTURE.md`.

## The game as built (Possemen build, 2026-12-17)

What changed from the five systems build below. Where the two disagree, this section is right.

- **Possemen.** Up to 5, hired on the main shelf, kept all run, sold for half. 56 of them: 26 common ($4), 17 uncommon ($6), 9 rare ($8), 4 legendary ($12). Each is one entry in `POSSE` plus its numbers in `CFG.posse`. They sit in a row under the chamber; tap one for his card (what he does, what he has saved, Move left, Move right, Sell in the shop). Order only matters to the Copycat.
- **Scoring words.** The bonus added before Mult is Score, not Chips. A ball scores (wins less losses plus bonus Score, never below 0) times Mult, plus anything added after Mult (the Undertaker's +10 per missed chip).
- **The pouch.** 12 chips to start: 6 Even Money, 6 Dozen. Removing a chip costs $1 in the shop, never below 5 (the Trader makes it free). Chips are no longer sold.
- **Chip abilities.** Charm, Golden and Wild (rare; fills a bet type a combo needs). An ability chip is its own chip, from a chip bundle. Heavy, Sticky and Homing are the Possemen Gunsmith, Squatter and Scout.
- **The chamber.** Mult, Score (was Chips), Cash, Bounce, Magnet (each pocket you have a chip on counts double when the ball picks where to land; a second copy triple). Split Shot and Lucky are the Possemen Twin Guns and Horseshoe.
- **The shop.** Main shelf: 3 Possemen, each offer a bundle 1 time in 6. Chamber shelf: 2 modifiers. Bundles: chips, pockets, modifiers. Chips, ability chips and pockets come only from bundles. Every item has one fixed rarity (common, uncommon, rare, legendary); "rare means double strength" is gone.
- **The Desperado.** +1 Mult for each chip the pouch is under 12, down to 5 (up to +7). Same pouch and minimum as everyone.
- **Unlocks.** 40 goals. A fresh profile has 27 Possemen open; first-run goals open more commons, later goals uncommons and rares, the first win the four legendaries.

## The game before Possemen (five systems build, 2026-12-16)

- **The pouch.** You start with 4 Even Money chips and 2 Dozen chips. Each spin you draw 5 and place up to 3. Every chip is a bet of 10, like real roulette: a hit wins the bet at its odds (Even Money, on Red, Black, Odd or Even, 1 to 1, Dozen 2, Line 5, Street 11, Straight 35), a miss loses the bet. Chips stack on one bet.
- **Scoring.** One ball: wins less losses, plus bonus Chips (a Chips pocket, a Chips modifier), never below 0, times Mult. A spin never lowers your score.
- **Combos** (only when every bet in them hits on the same ball): Pair (an Even Money and a Dozen, +1 Mult), Nest (a Straight and a Street, +3), Bullseye (a Straight, a Street and a Line, +6), Stack (3 chips on one bet, +2), Cross (a Dozen and a Column, +2). A chip counts toward one combo, the biggest. While placing, spots show the combo a chip there adds and the box says what one more chip could make.
- **Chip abilities**, one per chip: Charm (+1 Mult on a hit), Heavy (bets 20), Golden (+$1 on a hit), Sticky (a miss stays on the table for the next spin and takes no spot), Homing (a hit comes back to your hand).
- **The chamber.** Six slots fire in order, one per spin, and keep turning across rounds. A slot fires at x1 and holds up to 3 modifiers, any of which stack: Mult (+2), Chips (+10 on a hit), Cash (+$2 on a hit), Bounce (a miss rolls once more), Split Shot (one extra ball; each ball scores on its own and they add up), Lucky (Mult x2 on a hit; copies add, x2, x3, x4). Moving a modifier costs $2.
- **The wheel.** 38 pockets, a real double-zero table. It never grows: a bought pocket replaces a number, never a zero. Pockets carry Mult, Chips or cash bonuses. Every bet loses on a zero except a Straight on that zero (35 to 1).
- **The house.** Since 2026-12-23: 8 floors, each 2 rounds and then a boss: 24 rounds of 7 spins. Floors 1 to 7 meet every boss rule once in a new order; floor 8 is the final boss, where each spin brings back one of those rules. Before that: 3 floors, each 3 rounds and then a boss: 12 rounds of 7 spins. A menu before each floor shows the targets and the boss rule; the shop shows how far off the boss is. One of six bosses per floor, drawn at the start of the run: outside bets pay half; Dozens pay half; a missed Straight or Street loses double; chips on 3 or more bets cap Mult at 2; chamber slots fire at x1; a zero you have no chip on locks your chips for a spin.
- **The shop.** Main shelf (3: chips, chip abilities, pockets; new offers $1), chamber shelf (2: modifiers, you pick the slot), Bundles (2: pay to open, then pick 1 of 3; a rare bundle is pick 2 of 5; one kind of item each). Rarity is strength: a rare modifier counts double, a rare pocket carries double, a rare chip comes with an ability. Sell chips for half their cost ($1 for a starting chip), never below 5 chips. Clearing a round pays $6 plus $1 per unused spin.
- **The character**, picked at the start: the Sheriff (first spin of every round +3 Mult, and the boss rule doesn't touch it), the Desperado (can sell down to 3 chips; +1 Mult per chip under 6), the Sharpshooter (once a round, pick which slot fires next), the Quick Hand (draws 6).
- **Between runs.** A profile in the browser (`rb-profile`) counts what you do. Goals unlock more for the shop (Street, Quad, Duo and Straight chips, Bounce, Split Shot, the Lucky modifier, Heavy, Sticky, Homing), ordered so a first run always opens something, the Sharpshooter and the Quick Hand (first and second win), and three harder challenges (targets x1.5, x2.25, x3.5). A win shows the build, the biggest spin and what was unlocked.

## What he has played and said

- Base build: "already more fun". Found the exploit of copying one number over the whole wheel; the answer was more to buy, not punishment. Copying was removed.
- Chamber build: "undoubtedly getting more fun".
- Limited shop: "way more fun". Won his first run, 600 of 600 on the last spin. Flagged definitions as unclear (fixed) and uncommons as too common (fixed).
- Felt scoring may not keep up late (his best spin was 225): every bonus was flat. That led to ball finishes, which grow the wheel through play.
- **The finish build has not been played yet** (checked 2026-12-15: no `wheel-d` run in the log). Finishes now pay on the spin (2026-12-15), so watch whether they feel worth buying.
- In his winning run he twice placed the same chip type twice on one bet. That is now refused (his call): the spot shows "Already placed".

## Earlier session (2026-12-15, second session)

- Turnover fixed: procedures, decisions log, corrections. Faro and blackjack deleted. Everything goes to `main` now.
- Architecture review run (read-only), then steps 1 to 11 of its order of work shipped, one commit each. Golden run and page text stayed identical through every structure step. The bot fix re-saved the golden run, with the reason logged.
- What Triston will notice: a small build name on the start screen. A run saved by the old build cannot be continued; the start screen says so once. Closing the page while the ball rolls no longer undoes the spin. Nothing else about play changed.
- Bots now plan through the engine and read the wheel correctly. Their win rates moved only slightly.
- Then two rule changes he asked for: a second chip of one type cannot go on the same bet, and the wheel became a 38-pocket double-zero table (0 and 00). A zero you have no chip on locks your chips for a spin; a Straight can go on a zero and pays 1.5 times. Bots win a little less (house edge). He played it and Red plus Black was a guaranteed round 1, so a chip that misses now loses its share of the stake (his pick, with a lone chip never losing anything). Paying for overshooting the target instead of spare spins is the open second half.
- All game text went past a plain-English reviewer (now a standing step, `WORDING.md`).
- Playtest probes (`src/probe.js`) showed one chip was always best. He picked the fix: each chip that hits after the first adds +1 Mult. The chamber upgrades that tie a slot to its ball are pitched and on hold.
- He found the placing screen a slog to read. The rule sentence became a box of what the chips can bring (chance, Chips, Mult; no score, his call).
- Finishes pay on the spin they land, only when a chip hits, and leave nothing on the pocket. Probes: Gold alone barely shows (it's money), Silver now carries runs. Carved lost its half-Chips cost and adds +2 Mult (his call), which helps a lot.
- Finish packs hide what's inside until you pay to open them (Triston).
- **Balls are on hold.** Triston sees a mismatch between his idea of how balls work and what's built, and will resolve it as a whole when he can. Change nothing about balls, slots or finishes placement until then. See `DECISIONS.md`.
- Cash pockets now pay only when one of your chips hits. Paying for overshooting the target was rejected; unused spins keep paying.

## This session (2026-12-16): the five systems build

- Triston signed off the five design pages and asked for all five built together as one system. Engine, page, bots, probe and tests were rewritten around one model (see `ARCHITECTURE.md`, "The model"). The stake, the together bonus, the zero lock in normal rounds, ball finishes, separate balls, chip upgrades and cuts are gone.
- Save version 7, with a fixture; versions 4 to 6 are refused cleanly. Progress between runs is new (`rb-profile`, version 1).
- Every number or detail the design pages left open was chosen and logged in `DECISIONS.md` under "Calls made in the five systems build", for Triston to approve. None of the new player text has been through the wording review yet.
- Bot reads (rough, `node bots.js 200 --seed 1` and `node probe.js`): a first run is hard (a planning bot wins 0 to 3%), and with everything unlocked the same bots win about 10%. What stands out, for Triston to judge by playing:
  - Three chips stacked on one Color (the Stack combo) is the strongest opening by a wide margin. A bot that never stacks clears round 1 about 87% of the time and rarely gets past floor 2; one that stacks clears it 99%.
  - The Desperado is far stronger than the others once everything is unlocked (35% wins against 8 to 10%): sell down to three Even Money chips and every spin is a Stack with +3 Mult.
  - Buying chips makes the bots worse (a bigger pouch draws the Stack less often). Chamber modifiers carry runs. Golden and Homing add nothing to a bot's score (they pay cash and consistency, which the bots do not use well).
- Build `wheel-25a4929` is the five systems build.

## This session (2026-12-17): the Possemen build

- Built from the signed-off `systems/POSSE.md` in one change: engine, page, tests (98), bots, probe, pagecheck, save version 9 with a fixture. Every call the page left open is in `DECISIONS.md` under "Calls made in the Possemen build".
- Two calls to raise with Triston: with Twin Guns, Doc counts each ball instead of the whole spin; and the Stranger decides the third of the wheel before you bet, not the exact pocket.
- Not done here, on purpose: publishing to the artifact, the wording review of the new text, and any tuning.
- Bot read (`node bots.js 300 --seed 1`, rough, nothing tuned to it):

```
First run, Sheriff, one chip, no shop          won   0.0% | cleared R1 50 R2 11 R3 2 B4 0 R5 0 R6 0 R7 0 B8 0 R9 0 R10 0 R11 0 B12 0 | best 80
First run, Sheriff, one chip at a time, builds won  29.7% | cleared R1 84 R2 80 R3 76 B4 72 R5 70 R6 68 R7 67 B8 61 R9 57 R10 52 R11 44 B12 30 | best 30375
First run, Sheriff, plans, builds              won  53.7% | cleared R1 97 R2 94 R3 92 B4 90 R5 88 R6 86 R7 85 B8 82 R9 79 R10 72 R11 66 B12 54 | best 25500
First run, Desperado, thins the pouch, builds  won  74.7% | cleared R1 98 R2 93 R3 89 B4 87 R5 86 R6 84 R7 81 B8 80 R9 79 R10 79 R11 77 B12 75 | best 39000
Unlocked, Sheriff, plans, builds               won  45.3% | cleared R1 96 R2 94 R3 89 B4 87 R5 84 R6 83 R7 79 B8 73 R9 69 R10 65 R11 55 B12 45 | best 235980
Unlocked, Sharpshooter, plans, builds          won  36.7% | cleared R1 97 R2 96 R3 93 B4 90 R5 88 R6 85 R7 83 B8 77 R9 72 R10 65 R11 53 B12 37 | best 42240
Unlocked, Quick Hand, plans, builds            won  46.0% | cleared R1 96 R2 92 R3 90 B4 87 R5 83 R6 82 R7 80 B8 76 R9 72 R10 66 R11 59 B12 46 | best 209280
Unlocked, Desperado, random buys, random chips won   1.0% | cleared R1 66 R2 45 R3 31 B4 19 R5 14 R6 12 R7 9 B8 5 R9 4 R10 3 R11 3 B12 1 | best 5510
```

- The game is much easier for a bot than before the posse: a planning bot wins about half its first runs, and the Desperado that pays to thin its pouch wins three in four. Targets were not touched.
- `node probe.js` now ends with one line per Posseman (a run that starts with him and buys nothing; the same bot with nobody clears B4 68%, R7 11%, B8 1% and never wins). What stood out, rough, for Triston to judge by playing:
  - Gold Rush and the Moneylender win runs alone (49% and 38%) because a bot that buys nothing piles up cash. A player who hoards may find the same.
  - The six "chip that hits on red, black, odd, even, low, high" commons, the Mule Skinner and the Collector carry a run to floor 3 alone. Twin Guns, Outlaw and Undertaker make floor 1 nearly certain and fade after.
  - Matchmaker, Hermit and Scout came out a little below having nobody (more Mult on a riskier bet). Doc is about even.
  - Possemen that need the shop or a chip the bot never buys (Cook, Trader, Prospector, Tax Man, Snake Oil Salesman, Copycat, Bandleader, the Line, Street, Quad and Straight ones) read as nobody in this probe. That says nothing about them.
  - By shelf: Possemen alone win 17%, modifiers alone 0%, everything 48%. Buying chips alone still makes the bot worse.

## This session (2026-12-22): the redesign

- The look and every screen were redone from scratch (Triston: the first pass was "boring, plain, and uninspired"). Art direction and every call are in `DECISIONS.md` (2026-12-22, "The redesign" and "Calls made in the redesign").
- New: a scoring screen after every spin that plays the tally row by row in the saloon with Silas, the same saloon in the shop, and a wheel that spins with a real ball. How they are built is in `ARCHITECTURE.md` ("Screens", "The wheel", "The tally").
- Typefaces changed (Alfa Slab One, Besley, IM Fell English italic, in `src/art/`); Rye and Special Elite are gone. `silas.png` is the only picture; the rest is SVG and CSS.
- No rule, number or save format changed; `golden.txt` is identical. Wording changed in one place: the chamber hint says "numbered 1 to 6" because the slots now show numbers, not "slot 1" labels. "N chips down" left the wheel's middle.
- `pagecheck.js` now also waits for the tally to finish (`#app[data-playing]`). `page_ref.txt` was saved again.
- Not done: no sound, and the tally and the spin have only been looked at in Chromium (screenshots and frame captures), not on Triston's iPhone.

## This session (2026-12-28 and 29): balance, the studio, the tutorial as a real run

- Balance, each on Triston's word: four uncommon buffs (Horseshoe x2, Doc +25, Wrangler 4:1, Squatter 2 chips); Normal's last two floors lowered; a new profile starts with seven plainer uncommons and unlocks ten others. Older profiles are left as they are. Numbers and bot results: `DECISIONS.md`.
- The studio: roles, the `studio-task` and `ship` skills, a notebook per role (`studio/README.md`). The measuring scripts are in `tools/`.
- The bar for an itch listing is agreed (below), with a readability pass on the code as item 7. The repo stays public.
- The tutorial was rebuilt as the guided first floor of a real run, 19 steps, and hints in a run are gone. Plan and steps as built: `TUTORIAL.md`, "The plan from 2026-12-29". The save version is 11.
- Triston asked whether the code base could teach him to read code; answer and caveats are in `DECISIONS.md`. Lessons would have to be written into the repo.

## This session (2026-12-23): the unlock ladder

- Triston's words are in `DECISIONS.md` under "The unlock ladder".
- `CFG.unlocks` is re-sized for 24-round runs and ordered so the rare Possemen come along the way. A goal with `on: n` counts only runs on challenge n or higher; the profile keeps those counts as `roundsCleared@1` and so on.
- The start screen lists only goals of challenges that are open (`E.needsLevel`). Reset unlocks (playtest only) locks everything again.
- Open, his call: how many items the ladder needs and of which types; Snake Oil, which carries the bot's wins; the multipliers of the harder challenges.

## This session (2026-12-23): money, a seventh boss, the final boss, 24 rounds

- Triston's words and picks are in `DECISIONS.md` under "Money, bosses and the length of a run".
- Round pay is $4. A run is 8 floors of 2 rounds and a boss. Seven boss rules, each met once; the final boss replays them, one a spin.
- Engine: `bossOrder`, `bossTurn`, `betLast`, `R.prev`, `stakes(..., where)`; `BOSSES.repeat`, `BOSSES.final`; `SAVE_V` 10.
- Page: `bossLine` shows the final boss's spin and rule, and its card lists all seven; a spot bet last spin is marked.
- Targets are placeholders from bots. Measuring script (not in the repo): 24 rounds, four kinds of bot, per-round reach and clear rates.
- Next for Triston: play it, then decide how the back half should scale (the three options in `DECISIONS.md`).

## This session (2026-12-23): round five, the betting screen

- Triston, from his iPhone: "You have to scroll to bet here." and "Also I'm not sure what chamber modifier is currently active". The calls are in `DECISIONS.md` (2026-12-23, "Round five"); how it is built is in `ARCHITECTURE.md` ("The betting screen").
- The right column no longer scrolls. A strip over the wheel says which slot fires on this spin and what it does; tapping it opens the whole chamber over the wheel. A Posseman's card and a folded boss rule open over the wheel too.
- Measured over 103 betting states a size (every boss rule; 0 to 5 Possemen; the Sheriff's line; every chip type, with and without each ability; held and locked chips; live slots from empty to full; 6 chips in hand; each card open). A state fails if the column scrolls, the strip is missing or covered, the rule is out of view or cut with no tap, the slate's heading or first row is cut, the question or the first row of spots is cut, any spot of a bet with up to 6 spots is hidden, a tap target is under 40px or text under 11px. States with something cut or scrolled, before then after (the strip did not exist before, so that is not counted against it):

| viewport | stage | cut or scrolled before | after | wheel before, after | lock round, rows of the slate in view before, after |
|---|---|---|---|---|---|
| 640x360 | 640x360 | 57 of 103 | 0 | 280, 266 | 0, 1 to 2 |
| 734x372 | 710x360 | 52 of 103 | 0 | 312, 266 | 0, 1 to 2 |
| 844x390 | 779x360 | 51 of 103 | 0 | 314, 266 | 0, 1 to 3 |
| 1100x360 | 1100x360 | 67 of 103 | 0 | 307, 259 | 0 to 1, 1 to 2 |
| 1200x360 | 1200x360 | 67 of 103 | 0 | 307, 259 | 0 to 1, 1 to 2 |
| 1280x720 | 853x480 | 1 of 103 | 0 | 376, 358 to 376 | 1 to 3, 2 to 4 |
| 1180x820 | 691x480 | 3 of 103 | 0 | 303, 303 | 0 to 2, 4 to 6 |

  After, no state fails on any count at any size. The script is not in the repo (it was run from a scratch folder); it drives the built page with Playwright, sets `R` to each state and reads boxes.
- Known limits. In a lock round on a 360-tall phone the slate shows its heading and 1 or 2 rows and scrolls the rest. A Quad or Street chip (9 or 12 spots) can have its last row out of view on a 640 or 710 wide stage, and Duo and Straight always scroll their own spots; the question and the first rows always show. The lock rule folds to two lines with "more" in the tightest picking cases (9 of 69 boss picking states at 640, 4 at 710, none elsewhere). The wheel is 266px on a 360-tall stage (was 280 to 314).
- Engine, words only: `slotNow(R, s, flat)`, `MODS[m].now(n)`, `say.slotHead`, `slotMult`, `slotMultFlat`, `slotBare`, `slotTag`, `ruleMore`. The chamber hint names the tag through `say.slotTag`. No rule, number or save format changed; `golden.txt` is identical.
- `pagecheck.js` opens the chamber's card once a run and snaps it, and the Sharpshooter's action goes through the card (strip, slot, strip). `test.js` has one new check (the strip's facts and words from one place).
- Not done: the new strings have not been past the wording reviewer (`WORDING.md`); they are listed in `DECISIONS.md`. Only looked at in Chromium, not on Triston's iPhone. The shorter lock rule in `DECISIONS.md` is a proposal.

## This session (2026-12-22): round four, shop tiles and the counter

- Triston asked for the descriptions to be behind a tap. Each offer on a shelf is now a small tile (rarity color, name, price tag). Tapping a tile lays its card on the counter under the shelves (beside them on a wide, short phone): what it does, and one button that hires, buys or opens it. Buying is two taps. The calls are in `DECISIONS.md` (2026-12-22, "Round four"); how it is built is in `ARCHITECTURE.md` ("The shop").
- The shelves do not scroll on any stage now, 640 by 360 included, and no card scrolls inside itself (48 shops a size with a full posse, every tile opened, and every Posseman and modifier text with a full posse and chamber).
- Engine, words only: `buyLine(R, o)`, `OFFERS.posse.verb` and `.full`, `OFFERS.mod.full`, `say.shelfEmpty`, `buyWord`, `openWord`, `needCash`, `chamberFull`. The walkthrough's hire step takes two taps (`W.card`). No rule, number or save format changed; `golden.txt` is identical.
- `pagecheck.js` buys through the two taps (the same things in the same order as before, so the runs it plays did not change), opens every other tile's card so its words stay in `page_ref.txt`, and once a run opens a bought tile's card and closes it. `test.js` has one new check (the card's button and its reasons) and the walkthrough checks cover both taps.
- Not done: the new strings have not been past the wording reviewer (`WORDING.md`). Only looked at in Chromium.

## This session (2026-12-22): round two, the shop and the wide screen

- Triston saw the redesign on his iPhone inside the Claude app, where the game gets a frame about three times as wide as it is tall. The stage now goes up to 1200 wide and sets larger type there (`.wide`), and the shop was laid out again as shelves of cards. The calls are in `DECISIONS.md` (2026-12-22, "Round two of the redesign"); how it is built is in `ARCHITECTURE.md` ("The shop").
- Remove 1 and the wheel are behind the Your pouch and Your wheel buttons under Silas; the chamber opens by tapping it. `pagecheck.js` opens each of them (it finds the shop by `.view.shp`, since Start round is not on every shop view now).
- No rule, number or save format changed; `golden.txt` is identical. Wording: "Back to the shelves" added, "The shop" title removed, the removing-a-chip hint now reads "To remove a chip for $1, tap Your pouch, then Remove 1.". `page_ref.txt` was saved again.
- Not done: the wide layout has only been looked at in Chromium. (At 640x360 the shop scrolled then; round four fixed that.)

## This session (2026-12-21): the tutorial build

- Built from `TUTORIAL.md` in one change. Why: friends played, liked it, and were lost. They thought cash was what they bet and did not know Score was the goal. The one idea it must land: Score is what you play for, cash is only for the shop.
- A new save is offered "Learn to play (about 2 minutes)" or "Skip". The walkthrough is 9 steps on a real run with set landings, a set hand and a set shelf. Only the lit target takes a tap. "How to play" on the start screen replays it and shows every hint again.
- In a normal run, each other thing gets one hint the first time it comes up: a panel under the wheel with Silas's face, his line, the plain line and Got it.
- Silas's face is the first game's portrait (`src/art/silas.png`, inlined by `build.js`) with its eye layer: pupils that look around and lids that blink, still under reduced motion.
- All Silas lines are in `SILAS` in `engine.js`, marked temporary. The 9 walkthrough lines are Triston's; the 41 hint lines are placeholders for him to rewrite. Text only, no voice acting.
- Code: the engine's last section ("the tutorial") has `moments`, `SILAS`, `LESSONS`, `WALK`, `walk`. The page's "the tutorial" section draws it. The profile gained `tut: { v, offered, seen }`; `PROFILE_V` and `SAVE_V` did not change, and the golden run is identical.
- The walkthrough's run is never saved, logged to the database or banked: `keep`, `save` and `bankRun` in the page all stop while it plays, and `pagecheck.js` checks it with a stand-in database.
- Every call is in `DECISIONS.md` under "Calls made in the tutorial build". Two questions for Triston are at the bottom of `TUTORIAL.md`.
- Not done here, on purpose: publishing to the artifact and the wording review of the new text.

## Next, in order

00000. (2026-12-30) The readability pass is done (item 7 of the itch bar): formatter, names, the rules and the screen code as modules, and `CODE_GUIDE.md`. Next: the balance designer measures Hard, where rares should tip it, then Harder and legendaries. Still waiting on Triston: his playthrough of the tutorial and of the ladder, his Silas lines, and what an itch build should carry (below, "Before a public release").

0000. (2026-12-29) The tutorial as the first floor of a real run: built and shipped (`TUTORIAL.md`, "The plan from 2026-12-29").

000. Triston plays the 24-round run. Then his call on scaling the back half (rarer Possemen on later floors, a bigger chamber later, more to buy for the wheel and pouch), and on the targets, which are bot guesses.

00. The main session reviews the tutorial build, runs the wording pass on its plain lines, publishes it, and Triston plays it. He rewrites Silas's hint lines when he likes. Fold in the friends' detailed notes when they arrive.

0. The main session reviews the Possemen build, runs the wording pass, publishes it, and Triston plays it. Then tune: targets look low now, and the unlock list is a first pass.

1. Triston plays the five systems build on the artifact (the main session publishes it after review). Read his run before suggesting changes.
2. The wording review of all new player text (`WORDING.md`), then his approval of the calls listed in `DECISIONS.md`.
3. Tune: targets, combo numbers (Stack looks strongest), prices, rarity odds, the unlock list. Playtest first, bots second.
4. Tutorial: built 2026-12-21.
5. `ARCHITECTURE.md` step 12, the module split: done. The rules on 2026-12-29 (readability pass, step 4a), the screen code on 2026-12-30 (steps 4b and 4c).

## The bar for an itch listing

Agreed 2026-12-29 (Triston: "Sounds good", "we can use that bar"). The listing is a free, in-development browser game. Steam is a separate, higher bar for later.

1. Three people who have never seen it can finish a first run with no help from him.
2. It works on a real iPhone and in a desktop browser inside itch's frame, with no frozen taps.
3. He has won Normal himself and the climb to get there felt right.
4. No bug loses a run or a profile.
5. It does not look or sound like a placeholder: boss names, Silas's lines (his to write), and some sound.
6. The playtest tools are off (below) and there is a page: cover (his art), screenshots, a description.
7. The code is readable (added 2026-12-29; Triston: "I don't want messy code for people to see that I clearly didn't pay attention to product quality"; also so contractors can work from it). A standard formatter over all of the source, short names spelled out, the module split for the rules and the screen (`ARCHITECTURE.md` step 12), and a short guide for someone new to the code. No change to play: the golden run and every screen's text come out identical before and after. Done 2026-12-30: five steps, each proven identical and shipped on its own (`DECISIONS.md`). The guide is `CODE_GUIDE.md`.

Not part of the bar: Hard and Harder being balanced (label them rough), more items, collecting run data from players.

## Before a public release (itch, Steam)

- Set `CFG.playtest` to `false` in `src/engine/config.js`. That removes the Copy run and Copy last run buttons (Triston, 2026-12-23: "ensure we take it out before deploying"). Rebuild and run the gate with `pagecheck.js --save`: the two labels leave `page_ref.txt`.
- The same switch removes Reset unlocks on the start screen (a playtest tool, 2026-12-23).
- Ask Triston whether the fault finder (tap the build number on the start screen) ships.
- The itch build is a squeezed (minified) copy (Triston, 2026-12-31: "Squeezed copy"). Not built yet: add it to `build.js` as its own output when the listing is being made, with `CFG.playtest` off, and run the page check against that copy, since squeezing renames things. GitHub keeps the readable page and the commented source. `window.wheelTools` (with `useProfile`) is in every build today; QA found it allows nothing a player could not do by editing storage. Ask him whether the itch copy keeps it.
- The game is named Dead Man's Wheel (Triston, 2026-12-31). The name is on the page's tab, the start screen and the repo's front page.

## Open questions

- Settled 2026-12-17: Color and Odd/Even are one Even Money chip, and it makes a Pair.
- Targets, prices, rarity odds and the unlock goals are first guesses.
- Names and story for the bosses and the characters are Triston's to write. Bosses have no names yet; the screen says "Boss".
- The two hostile Silas systems that replace Bingle's quests and darts.
- A way to get run data back from the GitHub Pages build. Until then he should play the artifact, not Pages.
- Unlock progress is banked when a run ends. A run that is abandoned counts for nothing.

## Known rough edges

- (2026-12-31, noticed while the course was written) `warn()` in `screen/saving.js` puts its message into the page as HTML without escaping it, and one caller passes the browser's own error text. Low risk, since no player types that text, but it is the one place outside text reaches the page's HTML.
- A save damaged by hand so it has no pouch throws on Resume (QA, 2026-12-30; older than the readability pass). No build writes one.
- (2026-12-29, from QA) A result ledger with 8 or more lines scrolls; late runs have 12 to 14. At 640x360 the "Boss beaten" banner covers the first shelf tile's price. Both are older than the tutorial rebuild.
- An old saved run (save version 10 or lower) is dropped without banking what it earned.
- The "Sure?" on New run, Reset unlocks and Sell clears only when another button is tapped. Skip the rest, How to play and Remove clear on any tap elsewhere.
- At 640x360 and 734x372 the chamber's cylinder is not kept in view on the spin after the tutorial's chamber step; it is at 844 wide and up.

- A pocket carrying three bonuses stacks three labels outward on the wheel; can crowd near the edge.
- The start screen's unlock list is long now (40 goals).
- With Twin Guns and the Stranger, both lit thirds are drawn on the wheel the same way; when they are the same third it reads as one.
- The old-save line on the start screen is placeholder wording.
- `bots.js` bots are simple; use them for "is anything broken or absurd", not for tuning. Their shop play is naive, so a person does better than they do.
