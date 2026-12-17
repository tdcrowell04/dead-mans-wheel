# Turnover: the roulette builder

**2026-12-16: read `CORE_SYSTEMS.md` first, then the five signed-off pages in `systems/`.** Triston set the game's direction to a few tight core systems. All five were built together on 2026-12-16 (see "The game as built" and "This session (2026-12-16)" below). Sections about earlier sessions are history.

Written 2026-12-15 for the next working session (Claude Code or a fresh chat). Read this first, then `DECISIONS.md`, `IDEAS.md`, `TUTORIAL.md` and `ARCHITECTURE.md`.
Updated 2026-12-15 (second session): procedures section, decisions log, architecture review, corrections, then structural steps 1 to 11 of the review shipped, then the same-bet rule and the double-zero wheel (see "This session" below).

## What this is

Triston's first game to sell: a roulette roguelike builder. Old west saloon sliding into cosmic horror, Silas the skeleton dealer.
Its core loop is his own take on Bingle Bingle (a roulette builder he studied): the fun is in the shop, the spin is the payoff.
This folder (`wheel/`) is the current game. Everything else in the repo is older prototypes that were dropped
(the original Dead Man's Wheel at the root, `next/` roulette prototype, `tricks/`). Leave them alone. `faro/` and `blackjack/` were deleted on 2026-12-15 at Triston's request; they are in git history if ever needed.

## Where things are

- Source: `wheel/src/` (`engine.js` rules, `page.html` UI, `test.js`, `bots.js`, `build.js`). See `wheel/src/README.md`.
- Playable page: `wheel/index.html`, built from the source. Live at https://tdcrowell04.github.io/dead-mans-wheel/wheel/
- Wording review: `wheel/WORDING.md` (the brief for the plain-English reviewer, and the words the game uses).
- Decisions log: `wheel/DECISIONS.md`. Standing rule: every decision made in a session is logged there in the same change. Read it before proposing anything.
- Design ideas and build order: `wheel/IDEAS.md`. Add Triston's ideas there as he gives them.
- Architecture review and what must remain true: `wheel/ARCHITECTURE.md`. Read it before any structural change.
- Tutorial plan: `wheel/TUTORIAL.md`. Standing rule: every new system updates it in the same change.
- Engineering rules: `docs/ENGINEER_CHECKLIST.md` and `docs/ENGINEERING_REVIEW.md`. Written for the old root game (relics, Heat, nights: none of that exists here). Do not act on their item lists. Their five rules are carried over below, and `wheel/ARCHITECTURE.md` applies the same standard to this code.
- Also published as a claude.ai artifact ("Roulette builder: finish test", slug `6622b3e2-d676-46a4-b177-aeeafa8457aa`) that logs each run to its database. Both a claude.ai chat and a Claude Code session can read those logs (see Procedures). The GitHub Pages build logs nothing yet.

## How to work

```
cd wheel/src
node test.js              # all checks must pass before shipping (73 today, including the golden run and a stale-build check)
node build.js             # writes ../index.html and stamps the build
node pagecheck.js         # plays the built page at 390x844 on a fixed seed; every screen's text must match page_ref.txt
node bots.js 300 --seed 1 # rough balance read only (about two minutes); never tune to bots alone
node probe.js             # what each offer, modifier, ability and character is worth to a bot (a few minutes)
```

What each file is: `wheel/src/README.md`. When the golden run or page text should change, see `GOLDEN.md` and the top of `pagecheck.js`.

Commit as Triston: `git -c user.name="Triston" -c user.email="tdcrowell04@users.noreply.github.com" commit ...` and push.
Every change goes to GitHub. `pagecheck.js` plays the page at phone size (390x844) on every change. For a change to how something looks, also look at a screenshot; Triston plays on his iPhone.

## Procedures

**The design loop.** Pitch in a few lines. Triston OKs it. Build that one thing. Ship it. He plays it on the artifact. Read his run from the log before suggesting the next change. Log the decision in `DECISIONS.md`. Anything he directly asks for can be built without a pitch, but flag every call made along the way.

**Shipping one change, in order.**
1. Edit the source in `wheel/src`. Rules go in `engine.js`, screen in `page.html`.
2. If it adds a new kind of thing (offer, chamber modifier, chip ability, combo, boss, character, bet type, pocket kind, unlock), add its data entry and make sure the made-up-entry test still covers that table.
3. The build name is automatic: `build.js` stamps a short hash, shown on the start screen and logged with every run as `wheel-<hash>`. Note the hash of each build Triston plays in `DECISIONS.md`.
4. If the run's shape changed, bump `SAVE_V`, add the field to `newRun`, and run `node saves/make.js`. If the profile's shape changed (progress between runs), bump `PROFILE_V`; an older profile is then started over.
5. `node test.js` must print all checks passed. Add a check for the new rule first if none exists. A meant change to the golden run: `node bots.js --save-golden` and a line in `GOLDEN.md`.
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
- The story, Silas's lines and lore are his to write. Use placeholders.
- No AI art ships. His bar scene and Silas art stay.
- No real gambling or money elements.
- One AI agent at a time, if any.
- When he lays out a multi-step process, do it in his order.

## Engineering rules in force (from the checklist)

1. Every number lives in `CFG`. Text is built from those numbers, never typed beside them. A test proves changing a number changes the words.
2. A new item is one data entry. Registries: `OFFERS` (shop), `MODS` (chamber modifiers), `ABILITIES` (chip abilities), `BOSSES`, `CHARS`, plus the data tables `CFG.types`, `CFG.combos`, `CFG.kinds`, `CFG.unlocks`. Core code, the page and the bots never name a specific one. A test adds a made-up entry to each and uses it.
3. Previews and real results use the same pure functions (`scoreAt`, `stakes`, `outcomes`, `odds`); `spin` is the only thing that applies them.
4. Bots act only through what a tap can do (`enter`, `place`, `spin`, `next`, `act`, `buy`, `reroll`, `sell`, `moveMod`, `nextRound`). They never write to the run.
5. `newRun` declares every field a run has (a test checks), and saves carry `SAVE_V` (7 today). Bump it when the run's shape changes and run `node saves/make.js`; a test fails until you do. Progress between runs is a separate profile with `PROFILE_V` (1 today).
6. One route for every calculation: `scoreAt` (one ball on one pocket), `stakes` (what a chip bets, wins and loses), `combosOf`, `slotMult`, `ballsOf`, `rollsOf`, `odds`, `outcomes`, `expect`, `targetOf`, `sellPrice`. Nothing else works out a score, a win, a chance or a slot's Mult.

The full contract, with the test that enforces each line, is "What must remain true" in `ARCHITECTURE.md`.

## The game as built (five systems build, 2026-12-16)

- **The pouch.** You start with 4 Even Money chips and 2 Dozen chips. Each spin you draw 5 and place up to 3. Every chip is a bet of 10, like real roulette: a hit wins the bet at its odds (Even Money, on Red, Black, Odd or Even, 1 to 1, Dozen 2, Line 5, Street 11, Straight 35), a miss loses the bet. Chips stack on one bet.
- **Scoring.** One ball: wins less losses, plus bonus Chips (a Chips pocket, a Chips modifier), never below 0, times Mult. A spin never lowers your score.
- **Combos** (only when every bet in them hits on the same ball): Pair (an Even Money and a Dozen, +1 Mult), Nest (a Straight and a Street, +3), Bullseye (a Straight, a Street and a Line, +6), Stack (3 chips on one bet, +2), Cross (a Dozen and a Column, +2). A chip counts toward one combo, the biggest. While placing, spots show the combo a chip there adds and the box says what one more chip could make.
- **Chip abilities**, one per chip: Charm (+1 Mult on a hit), Heavy (bets 20), Golden (+$1 on a hit), Sticky (a miss stays on the table for the next spin and takes no spot), Homing (a hit comes back to your hand).
- **The chamber.** Six slots fire in order, one per spin, and keep turning across rounds. A slot fires at x1 and holds up to 3 modifiers, any of which stack: Mult (+2), Chips (+10 on a hit), Cash (+$2 on a hit), Bounce (a miss rolls once more), Split Shot (one extra ball; each ball scores on its own and they add up), Lucky (Mult x2 on a hit; copies add, x2, x3, x4). Moving a modifier costs $2.
- **The wheel.** 38 pockets, a real double-zero table. It never grows: a bought pocket replaces a number, never a zero. Pockets carry Mult, Chips or cash bonuses. Every bet loses on a zero except a Straight on that zero (35 to 1).
- **The house.** 3 floors, each 3 rounds and then a boss: 12 rounds of 7 spins. A menu before each floor shows the targets and the boss rule; the shop shows how far off the boss is. One of six bosses per floor, drawn at the start of the run: outside bets pay half; Dozens pay half; a missed Straight or Street loses double; chips on 3 or more bets cap Mult at 2; chamber slots fire at x1; a zero you have no chip on locks your chips for a spin.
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

## Next, in order

1. Triston plays the five systems build on the artifact (the main session publishes it after review). Read his run before suggesting changes.
2. The wording review of all new player text (`WORDING.md`), then his approval of the calls listed in `DECISIONS.md`.
3. Tune: targets, combo numbers (Stack looks strongest), prices, rarity odds, the unlock list. Playtest first, bots second.
4. Tutorial: build it from `TUTORIAL.md` once he has played the systems.
5. `ARCHITECTURE.md` step 12, the module split, still waits.

## Open questions

- Settled 2026-12-17: Color and Odd/Even are one Even Money chip, and it makes a Pair.
- Targets, prices, rarity odds and the unlock goals are first guesses.
- Names and story for the bosses and the characters are Triston's to write. Bosses have no names yet; the screen says "Boss".
- The two hostile Silas systems that replace Bingle's quests and darts.
- A way to get run data back from the GitHub Pages build. Until then he should play the artifact, not Pages.
- Unlock progress is banked when a run ends. A run that is abandoned counts for nothing.

## Known rough edges

- A pocket carrying three bonuses stacks three labels outward on the wheel; can crowd near the edge.
- The shop lists every chip in the pouch on its own row, so a big pouch makes a long page.
- When a slot fires several balls, the ball animation shows only the last one landing; the result screen lists them all.
- A Sticky chip that keeps missing stays down until it hits or the round ends. It cannot be picked up.
- The old-save line on the start screen is placeholder wording.
- `bots.js` bots are simple; use them for "is anything broken or absurd", not for tuning. Their shop play is naive, so a person does better than they do.
