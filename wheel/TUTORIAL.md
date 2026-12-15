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
| 2 | The split: every extra chip you place splits the Chips, a chip that misses loses its share of the stake, and two chips of one type cannot share a bet | First time a second chip is placed |
| 3 | Live odds on each bet | First time the bet picker opens |
| 3b | Chips hitting together: each chip that hits after the first adds +1 Mult, so overlapping bets can score big | First time two placed chips overlap |
| 4 | Scoring: Chips x Mult, one line | First result screen |
| 5 | The chamber: the lit slot is this spin's Mult, and it keeps turning | Second spin |
| 6 | Rounds, targets and cash, unused spins pay | First round cleared |
| 7 | The shelf: pockets replace a pocket on your wheel, chips, upgrades, cut | First shop |
| 8 | Rarity: uncommon and rare give you more control | First uncommon offer seen |
| 9 | Chamber upgrades | First shop (second section) |
| 10 | Ball finishes: a finished ball pays extra on the spin it fires, if a chip hits | First pack opened |
| 11 | Swapping balls between slots | First time a ball has a finish |
| 12 | The house's pockets: 0 and 00, most bets lose on them, and a zero you have no chip on locks your chips for a spin | First time the ball lands on a zero |
| 13 | A Straight chip can go on a zero and pays more there | First time a Straight chip's picker opens |
| 14 | Chip types | When built |
| 15 | Ball types | When built |
| 16 | Bosses and the house | When built |

## Silas teaches it

- Every lesson is spoken by Silas, in his voice. His lines are Triston's to write; until then each lesson carries a placeholder line plus the plain rule text underneath.
- The plain rule text (built from the game's numbers) always shows with his line, so a player never has to decode flavor to learn a rule.

## The walkthrough (chosen by the player)

A scripted run. The player still taps everything themselves, but the ball's landing spots and the shop's offers are set,
so each step shows one case on purpose. It ends by handing the player a normal run.

Cases it walks through, in order (each one is a step; add a step when a system is added):

1. A spin that hits: one chip, the ball lands on it, Chips x Mult.
2. A spin that misses: nothing scores, the spin is spent.
3. Two chips: the split, one hits and one misses, and the miss takes its share of the stake out of the pile. A second chip of the same type cannot go on the same bet: the spot shows "Already placed".
3b. Chips hitting together: Red, Dozen 1 to 12 and Line 1 to 6, the ball lands on 3, all three hit, +2 Mult.
4. The house's pocket: two chips down, the ball lands on 0. Nothing scores and both chips are locked. The next spin has one place left and the locked chips score nothing. After that spin they come off the table.
5. The chamber: the next slot fires, then a slot with higher Mult fires and the score jumps.
6. Clearing a round early: unused spins pay cash.
7. The shelf: buy a pocket, choose the pocket it replaces (the zeros cannot be picked), see the odds on a bet change.
8. Rarity: an uncommon pocket where you choose the number.
9. A Straight chip on 00: the ball lands there and it pays more than on a number.
10. A chamber upgrade on a slot.
11. A finish pack: open it (that's when you pay and see the three finishes), put Gold on a ball. Its slot fires, a chip hits, and the result shows +$2 from the Gold ball.
12. Carved: a chip hits and the result shows +2 Mult from the Carved ball.
13. Bounce: a miss, then the bounce hits.
14. Bounce off a zero: the ball lands on 00 with no chip on it, bounces, and hits, so nothing is locked.
15. Pockets stacking: one pocket carrying Mult and cash at once.
16. Swapping balls between slots.
17. Running out of spins: Silas explains what ends a run (told, not forced).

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
- The outcome box (2026-12-15): the placing screen shows what the chips down can bring (chance, Chips, Mult per row) instead of a rule sentence. Lessons 2 and 3b point at it: the split, the stake and the together bonus all show up there as numbers. The tips it replaced (blue number, blue dots, the lit slot) become lessons 1, 3 and 5.
- Chips hitting together (2026-12-15): its own layer (3b), right after the split, taught when the player first places two chips that overlap. Text from `say.comboRule`, `say.together` and `say.chipsDown`.
- The stake (2026-12-15): taught inside layer 2, on the same screen as the split, since it is the same idea (the stake is split, and a miss loses its share). Text from `say.stakeRule` and `say.chipsDown`.
- Zeros (2026-12-15): taught as layer 12 the first time the ball lands on one, and the Straight on a zero as layer 13. Their rule text comes from `say.zeroRule`, `say.lockedBy` and `say.lockedNow`.
- The tutorial run is gentler than a normal run (2026-12-15): gentler means a scripted walkthrough that shows every case the game can produce (a hit, a miss, the chamber, and so on), not easier numbers.

## Open questions for Triston

- None right now.
