# Roulette builder: tutorial plan

Not built yet. This is the structure. Updated 2026-12-17 for Possemen (layers 9 to 16, walkthrough steps 9 to 15).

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

Rewritten 2026-12-16 for the five core systems. Each layer: what it teaches, and the moment it appears.

| # | Layer | Taught when |
|---|---|---|
| 1 | Chips are bets: tap a chip, pick where it goes. The chip shows what it wins and what it loses | First spin |
| 2 | Odds: narrow bets hit less and pay more. The live % on each spot | First time the bet picker opens |
| 3 | Scoring: wins less losses is your Score, times Mult. A spin never lowers your score | First result screen |
| 4 | More chips: every chip that misses comes off that spin's winnings, so opposite bets cancel | First time a second chip is placed |
| 5 | Stacking and the Stack combo: three chips on one bet | First time three chips of one type are in hand |
| 6 | Combos: Pair first, then Cross, Nest and Bullseye when their chips are owned. While placing, a spot shows the combo a chip there adds ("Pair +1 Mult"), the box says what one more chip could make, each row names the combo it scores, the strip under the wheel lists the combos your chips can make, and the pockets that make one glow in its color | First time two placed bets can hit together |
| 7 | The chamber: the lit slot fires this spin, and it keeps turning | Second spin |
| 8 | Rounds, targets and cash; unused spins pay | First round cleared |
| 9 | Possemen: hire one on the main shelf. He stays all run and changes how spins score. Up to 5 | First shop |
| 10 | The posse row: your Possemen sit under the chamber. On the result screen each one that did something lights up in turn with what he gave | First spin after hiring one |
| 11 | A Posseman's card: tap him to read what he does and what he has saved. Sell him for half in the shop | First time the posse row is on screen in the shop |
| 12 | Rarity: common, uncommon, rare, legendary. Rarer shows up less and costs more | First uncommon offer seen |
| 13 | Chamber modifiers: buy one, pick its slot, up to 3 a slot | First shop (chamber shelf) |
| 14 | Bundles: pay to open, then you must pick. Chips, ability chips and pockets only come this way (a pocket replaces one on your wheel) | First bundle opened |
| 15 | Chip abilities: an ability chip is its own chip | First ability chip seen in a bundle |
| 16 | Removing a chip for $1, and the pouch minimum | First shop |
| 17 | Moving a modifier | First time a slot has a modifier |
| 18 | The zeros: every bet loses there, except a Straight on that zero | First time the ball lands on a zero |
| 19 | Floors and the boss: the floor menu, the boss rule, and the shop line counting down to it | The first floor menu, again at the first boss round |
| 20 | Your character's ability | The floor menu of a first run, and the first moment it applies |
| 21 | Unlocks: what the run opened, and the goals still ahead | End of the first run |
| 22 | Harder challenges | First win |
| 23 | Moving Possemen: order only matters to the Copycat | First time a Copycat is hired |

## Silas teaches it

- Every lesson is spoken by Silas, in his voice. His lines are Triston's to write; until then each lesson carries a placeholder line plus the plain rule text underneath.
- The plain rule text (built from the game's numbers) always shows with his line, so a player never has to decode flavor to learn a rule.

## The walkthrough (chosen by the player)

A scripted run. The player still taps everything themselves, but the ball's landing spots and the shop's offers are set,
so each step shows one case on purpose. It ends by handing the player a normal run.

Cases it walks through, in order (each one is a step; add a step when a system is added):

1. A spin that hits: one Even Money chip on Red, the ball lands on red. Win +10, times x1.
2. A spin that misses: nothing scores, the spin is spent, the score does not drop.
3. Red and Black together: one wins 10, one loses 10, the spin scores 0. The lesson: opposite bets cancel.
4. Three chips on Red: all three hit, +30, and the Stack combo adds +2 Mult.
5. An Even Money chip and a Dozen chip that both hit: the Pair combo. Then the same two chips where only one hits: no combo, and the miss comes off.
6. A zero: the ball lands on 0 and every chip loses.
7. The chamber: the next slot fires.
8. Clearing a round early: unused spins pay cash.
9. The main shelf: hire a Posseman (Red Bandana). Next spin a chip hits on red; he lights up and shows "+3 Mult".
10. A Posseman that saves up: hire the Drifter. A scripted miss, then a hit. His card shows "+1 Mult saved", then he pays it out.
11. The chamber shelf: buy a Mult modifier, pick its slot. That slot fires and the score jumps.
12. A bundle: open a pocket bundle (that's when you pay and see what's inside), pick one, choose the pocket it replaces (the zeros cannot be picked), see the odds on a bet change.
13. A chip bundle: pick the Charm chip; it hits and adds +1 Mult.
14. Remove a chip for $1.
15. Tap a Posseman: read his card, sell him for half.
16. Move a modifier to another slot.
17. The floor menu: three rounds, then the boss and its rule.
18. The boss round: the rule shows on the table and changes what a chip wins (shown on the chip itself).
19. The character: the Sheriff's first spin, with its +3 Mult and the boss rule off.
20. Running out of spins: Silas explains what ends a run (told, not forced), and the end screen shows what the run unlocked.

Unlocked content gets a lesson the first time it is seen in a later run: Bounce, Magnet (the odds on your spots go up), the Wild chip, Street, Quad, Duo and Straight chips with Nest and Bullseye, the Column chip's Cross, the Sharpshooter's pick, the Quick Hand's sixth chip, and each boss rule.
A Posseman needs no lesson of its own: his card says what he does. Four get one line the first time they are hired because they change the screen: Twin Guns (two balls, each scores on its own), the Stranger (the lit part of the wheel is where the ball will land), the Squatter (a chip that stays down) and the Copycat (order matters).

Then: "Your table." A normal run starts.

## Groundwork in code (so it is cheap to build later)

- **One list of lessons.** Each lesson is one data entry: its id, the moment that shows it (for example "first shop" or "first pack opened"), and its text built from the same functions the game uses. Adding a system means adding its lesson entry.
- **Moments, not screens.** The game fires named moments ("first spin", "first round cleared", "first pack opened"). The tutorial listens for them. Game code never contains tutorial text.
- **Seen lessons are saved** with the player's progress (not the run), with a version like run saves.
- **Scripted outcomes use what already exists:** the spin already takes a forced landing spot (used by the tests), and shop offers are plain data the script can set. The walkthrough is a list of steps, each with its forced landing, its offers, its moment and its lesson.
- **A test** plays the whole walkthrough with the scripted taps and checks every step shows its case (for example, step 2 really scores nothing).
- **A test** checks that every system (every offer type, modifier, ability, combo, boss and character) has a lesson, so nothing new ships untaught. Possemen are covered by the Possemen layers plus their own card text (`posseText`), which a test already checks for every one.

## Decided

- Silas teaches it, in his voice (2026-12-15).
- The tutorial run is gentler than a normal run (2026-12-15): gentler means a scripted walkthrough that shows every case the game can produce (a hit, a miss, the chamber, and so on), not easier numbers.
- The five systems build (2026-12-16) replaced the split, the stake, the together bonus, the zero lock in normal rounds and ball finishes, so their lessons are gone. The layers and the walkthrough above were rewritten for bets, combos, chamber modifiers, chip abilities, bundles, floors and bosses, characters and unlocks.
- Show, don't tell carries the first lessons (2026-12-16): each chip and each spot shows "win +10 / lose 10", and the placing box shows what the chips down can score and names the combo they can make. Lessons 1, 4 and 6 point at those instead of stating rules.
- Rule text for lessons comes from the same functions the game uses: `say.betRule`, `say.scoreRule`, `say.comboRule`, `say.chamberRule`, `say.posseRule`, `say.cutRule`, `say.zeroRule`, `say.runRule`, `modText`, `abilityText`, `posseText`, `bossText`, `charText`, `say.unlock`.
- The Possemen build (2026-12-17) replaced the main shelf of chips and pockets, abilities put on a chip, rarity as strength and selling chips, so those lessons were rewritten: layers 9 to 16 and steps 9 to 15.
- Unlocked content is taught when it first shows up, not in the first walkthrough, so the first run stays short.

## Open questions for Triston

- None right now.
