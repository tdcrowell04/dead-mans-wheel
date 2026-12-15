# Roulette builder: tutorial plan

Not built yet. This is the structure, kept up to date as systems are added.

## The idea

The game is being built one layer at a time, starting from the core loop. The tutorial teaches it the same way:
one layer at a time, in the order it was built, each one taught the moment it first matters.

## Rules

1. **One new idea at a time.** Never two new things on the same screen.
2. **Learn by doing.** Each lesson is one short line, then the player does the thing. No walls of text.
3. **The tutorial is a real run you choose to play.** It is offered on a new save, and it is gentler than a normal run.
4. **Shown when it matters, not before.** A system is explained the first time the player can use it.
5. **Never in the way twice.** Every hint can be closed, shows once per save, and can be replayed from a help menu.
6. **Words come from the numbers.** Lesson text uses the same text functions as the game, so it can never drift from the real rules.

## Layers, in teaching order

Each layer: what it teaches, and the moment it appears.

| # | Layer | Taught when |
|---|---|---|
| 1 | Chips and bets: tap a chip, pick where it goes, narrow bets pay more | First spin |
| 2 | The split: every extra chip you place splits the Chips | First time a second chip is placed |
| 3 | Live odds on each bet | First time the bet picker opens |
| 4 | Scoring: Chips x Mult, one line | First result screen |
| 5 | The chamber: the lit slot is this spin's Mult, and it keeps turning | Second spin |
| 6 | Rounds, targets and cash, unused spins pay | First round cleared |
| 7 | The shelf: pockets replace a pocket on your wheel, chips, upgrades, cut | First shop |
| 8 | Rarity: uncommon and rare give you more control | First uncommon offer seen |
| 9 | Chamber upgrades | First shop (second section) |
| 10 | Ball finishes: a finished ball leaves something on the pocket it lands in | First pack opened |
| 11 | Swapping balls between slots | First time a ball has a finish |
| 12 | Chip types | When built |
| 13 | Ball types | When built |
| 14 | Bosses and the house | When built |

## Silas teaches it

- Every lesson is spoken by Silas, in his voice. His lines are Triston's to write; until then each lesson carries a placeholder line plus the plain rule text underneath.
- The plain rule text (built from the game's numbers) always shows with his line, so a player never has to decode flavor to learn a rule.

## The teaching run (chosen by the player)

- Offered when a new save starts. A player can skip it.
- It is gentler than a normal run. How (lower targets, a friendlier opening, or both) is still to be decided.
- Round 1: the shop shows only the shelf.
- Chamber upgrades appear from round 2, finish packs from round 3.
- Later systems unlock in the same way, one per round, so the first run walks up the layers in order.
- In a normal run, everything is open from the start.

## Groundwork in code (so it is cheap to build later)

- **One list of lessons.** Each lesson is one data entry: its id, the moment that shows it (for example "first shop" or "first pack opened"), and its text built from the same functions the game uses. Adding a system means adding its lesson entry.
- **Moments, not screens.** The game fires named moments ("first spin", "first round cleared", "first pack opened"). The tutorial listens for them. Game code never contains tutorial text.
- **Seen lessons are saved** with the player's progress (not the run), with a version like run saves.
- **Unlock order is data.** The teaching run's "what opens on which round" is one table in settings.
- **A test** checks that every system (every offer type, finish, and later chip and ball type) has a lesson, so nothing new ships untaught.

## Decided

- Silas teaches it, in his voice (2026-12-15).
- The tutorial run is gentler than a normal run (2026-12-15).

## Open questions for Triston

- What "gentler" means: lower targets, a friendlier opening (for example the first spin always hits), or both.
