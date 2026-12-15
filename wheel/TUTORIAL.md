# Roulette builder: tutorial plan

Not built yet. This is the structure.

**Standing rule (Triston, 2026-12-15):** every system or feature added to the game updates this plan in the same change: its walkthrough step, its layer, and its lesson.

## The idea

The game is being built one layer at a time, starting from the core loop. The tutorial teaches it the same way:
one layer at a time, in the order it was built, each one taught the moment it first matters.

## Rules

1. **One new idea at a time.** Never two new things on the same screen.
2. **Learn by doing.** Each lesson is one short line, then the player does the thing. No walls of text.
3. **The tutorial is a scripted walkthrough you choose to play.** Offered on a new save, skippable. The outcomes are set, so every case the game can produce is shown once, in order.
4. **Shown when it matters, not before.** A system is explained the first time the player can use it.
5. **Never in the way twice.** Every hint can be closed, shows once per save, and can be replayed from a help menu.
6. **Words come from the numbers.** Lesson text uses the same text functions as the game, so it can never drift from the real rules.

## Layers, in teaching order

Each layer: what it teaches, and the moment it appears.

| # | Layer | Taught when |
|---|---|---|
| 1 | Chips and bets: tap a chip, pick where it goes, narrow bets pay more | First spin |
| 2 | The split: every extra chip you place splits the Chips, and two chips of one type cannot share a bet | First time a second chip is placed |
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

## The walkthrough (chosen by the player)

A scripted run. The player still taps everything themselves, but the ball's landing spots and the shop's offers are set,
so each step shows one case on purpose. It ends by handing the player a normal run.

Cases it walks through, in order (each one is a step; add a step when a system is added):

1. A spin that hits: one chip, the ball lands on it, Chips x Mult.
2. A spin that misses: nothing scores, the spin is spent.
3. Two chips: the split, one hits and one misses. A second chip of the same type cannot go on the same bet: the spot shows "Already placed".
4. The chamber: the next slot fires, then a slot with higher Mult fires and the score jumps.
5. Clearing a round early: unused spins pay cash.
6. The shelf: buy a pocket, choose the pocket it replaces, see the odds on a bet change.
7. Rarity: an uncommon pocket where you choose the number.
8. A chamber upgrade on a slot.
9. A finish pack: put Gold on a ball, it lands and leaves $1, then lands there again and pays.
10. Carved: half Chips now, Mult left on the pocket for later.
11. Bounce: a miss, then the bounce hits.
12. Pockets stacking: one pocket carrying Mult and cash at once.
13. Swapping balls between slots.
14. Running out of spins: Silas explains what ends a run (told, not forced).

Then: "Your table." A normal run starts.

## Groundwork in code (so it is cheap to build later)

- **One list of lessons.** Each lesson is one data entry: its id, the moment that shows it (for example "first shop" or "first pack opened"), and its text built from the same functions the game uses. Adding a system means adding its lesson entry.
- **Moments, not screens.** The game fires named moments ("first spin", "first round cleared", "first pack opened"). The tutorial listens for them. Game code never contains tutorial text.
- **Seen lessons are saved** with the player's progress (not the run), with a version like run saves.
- **Scripted outcomes use what already exists:** the spin already takes a forced landing spot (used by the tests), and shop offers are plain data the script can set. The walkthrough is a list of steps, each with its forced landing, its offers, its moment and its lesson.
- **A test** plays the whole walkthrough with the scripted taps and checks every step shows its case (for example, step 2 really scores nothing).
- **A test** checks that every system (every offer type, finish, and later chip and ball type) has a lesson, so nothing new ships untaught.

## Decided

- Silas teaches it, in his voice (2026-12-15).
- The tutorial run is gentler than a normal run (2026-12-15): gentler means a scripted walkthrough that shows every case the game can produce (a hit, a miss, the chamber, and so on), not easier numbers.

## Open questions for Triston

- None right now.
