# Turnover: the roulette builder

**2026-12-16: read `CORE_SYSTEMS.md` first, then the five signed-off pages in `systems/`.** Triston set the game's direction to a few tight core systems; it overrides anything below that conflicts with it.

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
node test.js              # all checks must pass before shipping (51 today, including the golden run and a stale-build check)
node build.js             # writes ../index.html and stamps the build
node pagecheck.js         # plays the built page at 390x844 on a fixed seed; every screen's text must match page_ref.txt
node bots.js 1000 --seed 1  # rough balance read only; never tune to bots alone
```

What each file is: `wheel/src/README.md`. When the golden run or page text should change, see `GOLDEN.md` and the top of `pagecheck.js`.

Commit as Triston: `git -c user.name="Triston" -c user.email="tdcrowell04@users.noreply.github.com" commit ...` and push.
Every change goes to GitHub. `pagecheck.js` plays the page at phone size (390x844) on every change. For a change to how something looks, also look at a screenshot; Triston plays on his iPhone.

## Procedures

**The design loop.** Pitch in a few lines. Triston OKs it. Build that one thing. Ship it. He plays it on the artifact. Read his run from the log before suggesting the next change. Log the decision in `DECISIONS.md`. Anything he directly asks for can be built without a pitch, but flag every call made along the way.

**Shipping one change, in order.**
1. Edit the source in `wheel/src`. Rules go in `engine.js`, screen in `page.html`.
2. If it adds a new kind of thing (offer, finish, chip type, pocket kind), add its data entry and make sure the made-up-entry test still covers that table.
3. The build name is automatic: `build.js` stamps a short hash, shown on the start screen and logged with every run as `wheel-<hash>`. Note the hash of each build Triston plays in `DECISIONS.md`.
4. If the run's shape changed, bump `SAVE_V`, add the field to `newRun`, and run `node saves/make.js`.
5. `node test.js` must print all checks passed. Add a check for the new rule first if none exists. A meant change to the golden run: `node bots.js --save-golden` and a line in `GOLDEN.md`.
6. Any word a player sees that is new or changed goes past the wording reviewer first (`WORDING.md`: one agent, brief there). Tell Triston the before and after.
7. `node build.js`, then `node pagecheck.js`. A meant change to the words: `node pagecheck.js --save` and say why in the commit.
8. Update `TUTORIAL.md` (step, layer, lesson), `IDEAS.md` if an idea moved, and `DECISIONS.md`.
9. Commit as Triston, push. Republish the artifact from the built `index.html` (slug above, keep its `db` declaration). Push to `main` so Pages updates.
10. Tell Triston in a few lines what changed and what to look for when he plays.

**Branch.** Everything goes to `main` (Triston's call, 2026-12-15). GitHub Pages serves from `main`. A Claude Code session may start on a session branch (`claude/...`); push the same commits to `main` as well so Pages and the repo front page never lag.

**Reading a run.** The artifact's database has one collection, `runs`, one document per run, keyed by run id. Fields: `build` (which build it was played on: `wheel-a` to `wheel-d` were hand-typed, from 2026-12-15 it is `wheel-<hash>`), `over` (`won`, `lost` or null while live), `round`, `cash`, `pouch`, `chamber` (slot Mults, still a list of numbers), `balls` (finishes per slot), `wheel` (pockets with bonuses), `counts` (numbers that appear more than once), `buys` (every purchase by round), `spins` (one entry a spin: round, spin, slot, placed bets, landed pocket, chips, mult, score, running total, target). From Claude Code use the artifact database list tool on collection `runs`; from a claude.ai chat ask it to read the artifact's data. Check the `build` field first: a run on an older build says nothing about the current one.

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
2. A new item is one data entry. Shop offers live in `OFFERS`, ball finishes in `FINISHES`. Core code, the page and the bots never name a specific one. A test adds a made-up entry and buys it.
3. Previews and real results use the same pure functions (`scoreAt`, `leaves`, `covered`); `spin` is the only thing that applies them.
4. Bots act only through what a tap can do (`place`, `spin`, `next`, `buy`, `reroll`, `swapBalls`, `nextRound`). They never write to the run.
5. `newRun` declares every field a run has (a test checks), and saves carry `SAVE_V` (6 today). Bump it when the run's shape changes and run `node saves/make.js`; a test fails until you do.
6. One route for every calculation: `scoreAt`, `leaves`, `paysNow`, `odds`, `expect`, `slotMult`. Nothing else works out a score, a share, a chance or a slot's Mult.

The full contract, with the test that enforces each line, is "What must remain true" in `ARCHITECTURE.md`.

## The game as built (finish build)

- **Chips:** a pouch of chips; draw 5 a spin, place up to 3. Each chip is a bet type: Color (covers 18, pays 20), Dozen (12, 30), Line (6, 60), Street (3, 120), Straight (1, 360). Every extra chip placed splits the stake evenly (Chips only, never Mult). A chip that misses takes its share of the stake (10 split between the chips down) out of the pile, only when something hit, never below 0, so a lone chip never loses anything. Each chip that hits after the first adds +1 Mult (only overlapping bets can hit together). Each bet button shows its live hit chance on the current wheel.
- **Wheel:** 38 pockets, a real double-zero table (American order): 1 to 36 plus the house's 0 and 00. Never grows: a bought pocket replaces a number, never a zero. Pockets carry any mix of bonuses that add up: Mult, Chips (only when a chip hits), cash (only when a chip hits). Nothing sticks to a zero.
- **Zeros:** bets pay as if the zeros were not there. Land on a zero with no chip on it and every chip on the table is locked for the next spin: it takes a place and scores nothing. A Straight chip can go on 0 or 00 and pays 1.5 times there.
- **Chamber:** six slots, each with its own Mult (start x1), fired in order one per spin. It keeps turning across rounds (7 spins a round against 6 slots, Triston's call), so each round starts on a different slot.
- **Balls:** one per slot. Ball finishes stack up to 3 per ball and pay on the spin that ball fires, only if a chip hits: Gold (+$2), Silver (+10 Chips), Carved (+2 Mult), Bounce (on a miss, roll once more). Nothing is left on the pocket (the engine's `land` hook stays for a future finish; no finish uses it). Balls swap between slots for free in the shop.
- **Scoring:** all hits pool their Chips, plus pocket Chips, times (slot Mult plus pocket Mult). One sum, one multiply.
- **Rounds:** 8 rounds, targets 35, 50, 75, 110, 170, 260, 400, 600 (placeholders). Clearing pays $10 plus $1 per unused spin.
- **Shop:** three shelves. The shelf (3 offers: pockets, chips, upgrade a chip, cut a chip), chamber upgrades (2: +2 Mult on a slot, +4 when rare), finish packs (2: the shelf hides what's inside; you pay to open one, then pick 1 of 3 finishes and the ball. An opened pack must be used before the round starts). New offers ($1) refreshes the shelf only.
- **Rarity is how much control you get:** a common pocket is a set number, an uncommon lets you pick from a range of six, a rare wild pocket lets you pick the number and the kind. Uncommon 7% and rare 1% plus 0.5% a round, per offer.

## What he has played and said

- Base build: "already more fun". Found the exploit of copying one number over the whole wheel; the answer was more to buy, not punishment. Copying was removed.
- Chamber build: "undoubtedly getting more fun".
- Limited shop: "way more fun". Won his first run, 600 of 600 on the last spin. Flagged definitions as unclear (fixed) and uncommons as too common (fixed).
- Felt scoring may not keep up late (his best spin was 225): every bonus was flat. That led to ball finishes, which grow the wheel through play.
- **The finish build has not been played yet** (checked 2026-12-15: no `wheel-d` run in the log). Finishes now pay on the spin (2026-12-15), so watch whether they feel worth buying.
- In his winning run he twice placed the same chip type twice on one bet. That is now refused (his call): the spot shows "Already placed".

## This session (2026-12-15, second session)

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

## Next, in order

**Feature freeze (2026-12-16):** no new features. Triston playtests the current build for fun. Fix bugs only; read his runs and report briefly.

0. Done: the structural steps 1 to 11 in `ARCHITECTURE.md`. Step 12 (module split) waits until after he has played the finish build.
1. He plays the finish build, now with zeros (on the artifact, so the run is logged). Watch how the zero lock feels and whether he hedges. He decides the next hedge lever, if any. Read his run (from the artifact if in claude.ai) before suggesting changes.
2. Pitch two new chamber upgrades that tie the slot to its ball (promised, not yet designed). Get his OK first.
3. Special chips: drawn from the pouch like normal chips, with abilities. First one is his: when its bet hits, the pocket that scored gains +1 Mult. He decided no always-on Joker layer for now: passives live on table things (wheel, chamber, balls).
4. Ball types beyond finishes.
5. Tutorial: build it from `TUTORIAL.md` once the systems settle.

## Open questions

- Targets: placeholders until he has played the finish build.
- The two hostile Silas systems that replace Bingle's quests and darts.
- Zeros are built. Open: they do not break the Red plus Black hedge on their own (see DECISIONS). Claiming a zero (idea 6) is for later.
- Bosses with one rule shown up front.
- A way to get run data back from the GitHub Pages build (the old root game sent runs to a Google Sheet). Until then he should play the artifact, not Pages.
- Which branch GitHub Pages serves from (see Procedures).
- Unlocks between runs, later.

## Known rough edges

- A pocket carrying three bonuses stacks three labels outward on the wheel; can crowd near the edge.
- Mult pockets come up rarely (one pocket in 38), so pocket offers can feel weak next to chamber slots.
- A pocket the ball bounces off (Bounce) pays nothing, even a Cash pocket (Triston confirmed). Cash pockets pay only when one of your chips hits (Triston, 2026-12-15).
- The old-save line on the start screen is placeholder wording.
- `bots.js` bots are simple; use them for "is anything broken or absurd", not for tuning.
