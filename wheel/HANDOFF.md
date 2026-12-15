# Turnover: the roulette builder

Written 2026-12-15 for the next working session (Claude Code or a fresh chat). Read this first, then `IDEAS.md` and `TUTORIAL.md`.

## What this is

Triston's first game to sell: a roulette roguelike builder. Old west saloon sliding into cosmic horror, Silas the skeleton dealer.
Its core loop is his own take on Bingle Bingle (a roulette builder he studied): the fun is in the shop, the spin is the payoff.
This folder (`wheel/`) is the current game. Everything else in the repo is older prototypes that were dropped
(the original Dead Man's Wheel at the root, `next/` roulette prototype, `blackjack/`, `tricks/`, `faro/`). Leave them alone.

## Where things are

- Source: `wheel/src/` (`engine.js` rules, `page.html` UI, `test.js`, `bots.js`, `build.js`). See `wheel/src/README.md`.
- Playable page: `wheel/index.html`, built from the source. Live at https://tdcrowell04.github.io/dead-mans-wheel/wheel/
- Design ideas and build order: `wheel/IDEAS.md`. Add Triston's ideas there as he gives them.
- Tutorial plan: `wheel/TUTORIAL.md`. Standing rule: every new system updates it in the same change.
- Engineering rules: `docs/ENGINEER_CHECKLIST.md` and `docs/ENGINEERING_REVIEW.md`. Written for the old root game, but their rules are the "coding bible" for this one too (see below).
- Also published as a claude.ai artifact ("Roulette builder: finish test", slug `6622b3e2-d676-46a4-b177-aeeafa8457aa`) that logs each run to its database. Only a claude.ai chat can read those logs. The GitHub Pages build logs nothing yet.

## How to work

```
cd wheel/src
node test.js        # all checks must pass before shipping (20 today)
node build.js       # writes ../index.html
node bots.js 1000   # rough balance read only; never tune to bots alone
```

Commit as Triston: `git -c user.name="Triston" -c user.email="tdcrowell04@users.noreply.github.com" commit ...` and push.
Every change goes to GitHub. If working from claude.ai, also republish the artifact.
Check the page on a phone-sized screen (390x844) before shipping; Triston plays on his iPhone.

## Triston's standing rules

- Never use em dashes, in anything written for him or in the game.
- Short, plain reports. No walls of text.
- He approves every design, UI or balance change before it is built. Things he directly asks for can be built, but flag any call you made along the way.
- Don't just go along with everything he says. Give an honest view.
- Fix root causes, not symptoms.
- Don't design fun by balancing numbers. He rejected a punishing rule for exactly that. Pushback from the house must be clever and sharp in the moment, never run-long punishment for playing.
- Change one thing, then he plays it. Cut before fixing. Nothing gets more than a day of thinking before it is playable.
- Intuitive above all. He reads definitions closely: every text must say plainly what you get.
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
5. `newRun` declares every field a run has (a test checks), and saves carry `SAVE_V`. Bump it when the run's shape changes.

## The game as built (finish build)

- **Chips:** a pouch of chips; draw 5 a spin, place up to 3. Each chip is a bet type: Color (covers 18, pays 20), Dozen (12, 30), Line (6, 60), Street (3, 120), Straight (1, 360). Every extra chip placed splits the stake evenly (Chips only, never Mult). Each bet button shows its live hit chance on the current wheel.
- **Wheel:** 36 pockets, no zero, never grows. Pockets carry any mix of bonuses that add up: Mult, Chips (only when a chip hits), cash (hit or miss).
- **Chamber:** six slots, each with its own Mult (start x1), fired in order one per spin. It keeps turning across rounds (7 spins a round against 6 slots, Triston's call), so each round starts on a different slot.
- **Balls:** one per slot. Ball finishes stack up to 3 per ball and leave something on the pocket the ball lands in, for the rest of the run: Gold (+$1 there), Carved (+1 Mult there, but this ball scores half Chips), Silver (+10 Chips there), Bounce (on a miss, roll once more). Balls swap between slots for free in the shop.
- **Scoring:** all hits pool their Chips, plus pocket Chips, times (slot Mult plus pocket Mult). One sum, one multiply.
- **Rounds:** 8 rounds, targets 35, 50, 75, 110, 170, 260, 400, 600 (placeholders). Clearing pays $10 plus $1 per unused spin.
- **Shop:** three shelves. The shelf (3 offers: pockets, chips, upgrade a chip, cut a chip), chamber upgrades (2: +2 Mult on a slot, +4 when rare), finish packs (2: pick 1 of 3 finishes, then the ball). New offers ($1) refreshes the shelf only.
- **Rarity is how much control you get:** a common pocket is a set number, an uncommon lets you pick from a range of six, a rare wild pocket lets you pick the number and the kind. Uncommon 7% and rare 1% plus 0.5% a round, per offer.

## What he has played and said

- Base build: "already more fun". Found the exploit of copying one number over the whole wheel; the answer was more to buy, not punishment. Copying was removed.
- Chamber build: "undoubtedly getting more fun".
- Limited shop: "way more fun". Won his first run, 600 of 600 on the last spin. Flagged definitions as unclear (fixed) and uncommons as too common (fixed).
- Felt scoring may not keep up late (his best spin was 225): every bonus was flat. That led to ball finishes, which grow the wheel through play.
- **The finish build has not been played yet.** Bots do worse with it (Carved pays off later), so watch whether the targets feel too hard.

## Next, in order

1. He plays the finish build. Read his run (from the artifact if in claude.ai) before suggesting changes.
2. Pitch two new chamber upgrades that tie the slot to its ball (promised, not yet designed). Get his OK first.
3. Special chips: drawn from the pouch like normal chips, with abilities. First one is his: when its bet hits, the pocket that scored gains +1 Mult. He decided no always-on Joker layer for now: passives live on table things (wheel, chamber, balls).
4. Ball types beyond finishes.
5. Tutorial: build it from `TUTORIAL.md` once the systems settle.

## Open questions

- Targets: placeholders until he has played the finish build.
- The two hostile Silas systems that replace Bingle's quests and darts.
- Zeros as the house's pockets (candidate, not settled).
- Bosses with one rule shown up front.
- A way to get run data back from the GitHub Pages build (the old root game sent runs to a Google Sheet).
- Unlocks between runs, later.

## Known rough edges

- A pocket carrying three bonuses stacks three labels outward on the wheel; can crowd near the edge.
- Mult pockets come up rarely (one pocket in 36), so pocket offers can feel weak next to chamber slots.
- `bots.js` bots are simple; use them for "is anything broken or absurd", not for tuning.
