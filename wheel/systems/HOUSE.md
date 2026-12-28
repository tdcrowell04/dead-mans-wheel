# The house (signed off by Triston, 2026-12-16)

One line: the house sets the floors, the bosses and the zeros, and shows you all of it before you play.

## Floors

- 8 floors, each 2 rounds then a boss: 24 rounds in a run (Triston, 2026-12-23: "I want a run to consist of all the boss types before it's considered a win"; he picked 2 rounds then a boss). It was 3 floors of 3 rounds and a boss.
- A run meets every boss rule once, in a new order each run, on floors 1 to 7. Floor 8's boss is the final boss, the same every run.
- Only bosses have modifiers for now (Triston). Normal rounds are plain.
- Before each floor, a menu shows how many rounds until the boss and every round's modifier (Triston).

## Bosses

- A boss raises the target and changes one rule (Triston).
- Its rule targets a play style (Triston), for example "Dozen bets pay half" or "If you have a chip on Black, your Mult is capped at 2".
- A rule that touches Mult applies to the whole spin, never to one bet (Triston picked this over splitting the net).
- Because the menu shows it ahead, you can prepare in the shop.
- The six bosses (Triston: keep all six):
  1. Outside bets (Red, Black, Odd, Even) pay half.
  2. Dozens pay half.
  3. A missed Straight or Street eats double from that spin's winnings.
  4. If you have chips on 3 or more bets, your Mult is capped at 2.
  5. Chamber slots fire at x1 this round.
  6. A zero you have no chip on locks your chips for a spin.
  7. A chip on a spot you bet last spin wins half (2026-12-23, Triston OK'd the pitch). The first spin of the round is free. It hits any build that repeats a bet, not one chip type.
- The final boss (Triston, 2026-12-23: "unique and difficult and always be the same every run", "built to counter every play style so there's not 1 right way to play"; he picked "Every rule, in turn" from four options): its round has 7 spins and the run met 7 boss rules, so each spin is under one of them, in the order the run met them. The table shows the rule for the coming spin, and a tap lists all seven.
- A spin never lowers your score, boss or not (Triston).

## Zeros

- The house edge: outside bets lose when the ball lands on 0 or 00.
- A Straight on a zero pays big.
- No lock in normal rounds. The lock can come back as a boss rule.

## Winning a run, and coming back

- Beating the final boss shows a victory screen: your build, your biggest spin, and the better items you unlocked, shown prominently (Triston).
- Every run should give a reason to play again (Triston): "every time they play their cumulative and acute actions both will unlock new items to tinker with and help them get further and further along with better and better stuff. To beat harder and harder challenges"
  - Cumulative: progress across runs (for example, win 50 spins on Red).
  - Acute: one big moment (for example, score 1,000 in one spin).
  - Unlocks add items to the shop's pool. Harder challenges open as you win.
  - The ladder (Triston, 2026-12-23): "I want your first playthrough to stall and then each playthrough unlocks more and more and allows you to go further and further and then rinse and repeat for the harder difficulties."
    - Normal's goals are spread over about 8 runs. The rare Possemen are spread along it, because bot runs show they are what lets a build get further.
    - Each harder challenge has a batch of its own. Its goals count only runs on that challenge or a higher one (`on` in `CFG.unlocks`). Today each batch is thin: Hard has 2 legendaries and the Quick Hand, Harder has 2 legendaries.
    - Three challenges: Normal, Hard, Harder (Triston, 2026-12-24: "I also only want normal hard and harder for difficulty"). Hardest is gone.
    - Uncommons should start to tip Normal (Triston, 2026-12-24: "I think uncommons should start tipping the scales for normal difficulty realistically"). An unlock that is only variety is not what he wants: "it seems like you're saying variety is only there for show because it doesn't really help out".
    - A new profile starts with seven plainer uncommons; the ten that carry a run sit behind goals, weakest first (2026-12-28). The list is in `DECISIONS.md`.
    - How many items the ladder needs in all, and of which types, is open (below).
- This lives between runs, so it adds nothing to read on the table.
- Balance curve (Triston): "harder at first and becomes easier over time". A new player's first runs are tough; unlocks make later runs easier; harder challenges raise the bar again.

## Open

- The targets.
- The unlock list, and what the harder challenges are.
- How many items the ladder needs. Bot runs, 2026-12-23: with everything unlocked the careful bot wins 3% on Hard and about 5% on Harder, so the harder challenges have nothing to climb with yet.
