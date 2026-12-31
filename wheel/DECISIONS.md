# Roulette builder: decisions log

One line per decision, dated, newest at the bottom. Design, rules and process decisions all go here the day they are made.
Standing rule (Triston, 2026-12-15): every decision made in a session is logged here in the same change, and the next session reads this before proposing anything.
Write "open" for a question that is not settled yet and strike it when it is.

## Design and rules

- 2026-12-14 Core loop is Triston's take on Bingle Bingle: the fun is in the shop, the spin is the payoff.
- 2026-12-14 Copying a number over other pockets was removed. The answer to the one-number exploit is more to buy, not punishment.
- 2026-12-14 The chamber has six slots against seven spins a round, so it keeps turning across rounds and each round starts on a different slot (Triston's call).
- 2026-12-15 The shop is limited: three shelves, few offers, rarity tiers. Rarity means more control, not bigger numbers: common is set, uncommon picks from a range of six, rare wild picks number and kind.
- 2026-12-15 Uncommon offers were too common and were cut to 7%; rare is 1% plus 0.5% a round.
- 2026-12-15 Every extra chip placed splits the stake evenly. The split applies to Chips only, never Mult.
- 2026-12-15 Scoring is one sum then one multiply: all Chips pooled, times slot Mult plus pocket Mult.
- 2026-12-15 Ball finishes grow the wheel through play (Gold, Carved, Silver, Bounce), up to three per ball. Balls swap between slots for free.
- 2026-12-15 No always-on Joker layer for now. Passives live on table things: wheel, chamber, balls.
- 2026-12-15 Special chips are drawn from the pouch like normal chips. The first one is Triston's: when its bet hits, the pocket that scored gains +1 Mult.
- 2026-12-15 Two chamber upgrades that tie a slot to its ball are promised, not yet designed. Triston OKs the pitch before they are built.
- 2026-12-15 Round targets (35, 50, 75, 110, 170, 260, 400, 600) are placeholders until the finish build has been played.
- 2026-12-15 House pushback must be clever and sharp in the moment, never run-long punishment for playing. Fun is not designed by balancing numbers.
- 2026-12-15 The story, Silas's lines and lore are Triston's to write. The game ships placeholders until then.
- 2026-12-15 No AI art ships. The bar scene and Silas art stay. No real gambling or money elements.
- 2026-12-15 Tutorial: Silas teaches it in lines of text written the way he talks (no voice acting, 2026-12-21). The tutorial run is a scripted walkthrough that shows every case the game can produce, not easier numbers. See TUTORIAL.md.
- ~~open: zeros as the house's pockets.~~ Decided 2026-12-15, see below.
- open: the two hostile Silas systems that replace Bingle's quests and darts.
- open: bosses with one rule shown up front.
- open: unlocks between runs, later.
- 2026-12-15 The wheel is a real double-zero table: 38 pockets, 1 to 36 plus 0 and 00, in American wheel order (Triston: 38 pockets with a 00, and something sharp on a zero). Bets pay as if the zeros were not there, so every bet hits a little less often (the house edge, 5.3%).
- 2026-12-15 Landing on a zero you have no chip on locks every chip on the table for the next spin: it stays down, takes a place, and scores nothing (Triston picked this, idea 1 of the pitch; the real rule is "en prison"). Locked chips do not split the stake. A spin can go ahead with only locked chips. Clearing a round frees them.
- 2026-12-15 A Straight chip can go on 0 or 00, and pays 1.5 times there (540 Chips instead of 360) (Triston picked idea 5). The 1.5 is my placeholder number, flagged.
- 2026-12-15 Nothing sticks to a zero: ball finishes leave nothing there and no pocket offer can replace one (Triston agreed).
- 2026-12-15 Bet spots are laid out on the numbers 1 to 36, not the wheel's size (code fix, Triston agreed).
- 2026-12-15 Calls made while building zeros, flagged to Triston: Bounce rolls off a zero like any miss, so it dodges a lock; a chip that wins on the zero means nothing is locked; switched to the American wheel order; the result and place screens say the chips are locked (placeholder words until Silas has lines).
- ~~open: zeros alone do not break the Red plus Black hedge.~~ Triston played it: round 1 was guaranteed with Red plus Black and finished early for extra cash. Decided below.
- 2026-12-15 The stake (Triston picked idea 1, "the table keeps your stake", but a chip on its own must never lose anything, for example Black on a wheel painted black): a chip that misses takes its share of the stake (10 Chips split between the chips down) out of the pile, only when something hit, never below 0. Red plus Black now nets 5 a spin instead of 10. A lone chip is untouched. I chose the split share over a flat 10 per miss: the game already says chips split the stake, and a flat 10 made every two-chip combo pointless (bot runs: hedge clears round 1 56% with the share, 7% with a flat 10, one chip 80% either way). Flagged.
- 2026-12-15 Rejected: paying cash for overshooting the target. Unused spins keep paying (Triston: "no keeping it with unused spins. It'd be really hard to balance the overshoot especially with runaway builds").
- open: idea 6, claiming a zero through a rare shop offer, for later.
- ~~open: placing more than one chip is never worth it on average~~ (playtest probes, `node src/probe.js`). Decided below.
- 2026-12-15 Chips hitting together (Triston: "that way there's play variety"): each chip that hits after the first adds +1 Mult to the spin. Only overlapping bets can hit together, so Red plus Black never can. The placing line shows the bonus only when the chips down can actually hit together.
- open, on hold (Triston: basic play first, tune items later): chamber upgrades are the only offer that scales (buying only them beats buying everything). Pockets help a little. Gold and Silver barely move a run, Carved hurts, Bounce helps a little. Chips and cuts do nothing while one chip is always best. Pitched: the two promised chamber upgrades tie a slot to its ball's finishes.
- 2026-12-15 A chip cannot go on a bet that already holds a chip of its type (Triston: refuse it). The spot shows "Already placed" and cannot be tapped. Two chips of different types can share numbers, and an upgraded chip counts as the same type.

- 2026-12-15 Closing the page while the ball rolls no longer undoes the spin: the spin is saved when it resolves (approved with the review's order of work).
- 2026-12-15 A run saved by an older version is kept aside and the start screen says it cannot be continued. Wording is a placeholder.
- 2026-12-15 Bounce: a pocket the ball bounces off pays nothing, even a Cash pocket. Triston: "you don't win the pocket modifier unless you bet on it." Already how it worked; the test now records his reason.
- 2026-12-15 Cash pockets pay only when one of your chips hits (Triston: "Cash only pays when your chip hits yes"). Gold's cash follows the same rule, since it adds to the pocket's cash. Same wording as Chips: "when the ball lands there, if any of your chips hit".
- 2026-12-15 Finishes pay on the spin, not on the pocket (Triston: "Let's try it with pay now finishes across the board"). Gold, Silver and Carved pay only on the spin their ball fires, and only if a chip hits. Nothing is left on the pocket, so this replaces "ball finishes grow the wheel" above. Why: a pocket bonus only came back when the ball hit that exact pocket again (1 in 38 a spin), so Gold returned under $1 a run on $4 packs. Numbers are my calls from a probe sweep, flagged to him: Gold +$2 (was $1 on the pocket), Silver +10 Chips (unchanged), Carved +4 Mult (was +1) with its half-Chips cost kept. Bounce unchanged. End-of-run table: the Leaves column became Ball, shown as finish dots.
- 2026-12-15 Carved drops its half-Chips cost and adds +2 Mult on a hit (Triston: "Drop the cost and make it +2 Mult"). The cost was there to pay for Mult that stayed on the pocket. Probe: clears round 4 in 28% of runs, against 13% buying nothing. The engine's `chips` hook stays; no finish uses it.
- 2026-12-15 Finish packs hide what's inside until opened (Triston: "you shouldn't say what's in the pack before it's open"). You pay when you open it, then pick a finish and a ball. My calls, flagged: once open there is no cancel and no skip (you must take one; "Change finish" on the ball step returns to the finish choice); a pack can't be opened while every ball is full; the round can't start with an opened pack unused. The run log records what each opened pack held.
- open, on hold for Triston: how balls work. He remembered balls being slotted at random, not picked; not in any doc. He sees a mismatch between his idea of balls and what's built, to be resolved as a whole when he has the chance ("we're going to have to resolve systemically"). Declined a simulation. Hold every ball change until then: random slotting, paid swaps, the chamber upgrades that tie a slot to its ball, the leave-on-the-pocket upgrade.
- 2026-12-16 Feature freeze (Triston: "stop building features and test to see if these are any fun as they stand"). Only bug fixes until he says otherwise. Read his runs from the artifact and report what they show; propose nothing new unless asked.
- 2026-12-16 $6 per cleared round, was $10 (Triston: "too much base money... not any tension"). His run: rounds cleared in 1-3 of 7 spins, $14-16 a shop, bought both chamber upgrades and both packs every visit. Probe: $6 leaves about $11 at a shop against $14 for the chamber and pack shelves. Number is my call.
- open, for the ball rethink (Triston, tentative): flat stat boosts belong to chamber slots only; ball finishes become more interesting effects, "like in Bingle Bingle" (a roulette roguelike, 2024). Take the idea, not its mechanics. Triston suspects its reviews call it hard to follow because it has so many systems; a reason to keep ours few.

### Calls made in the five systems build (2026-12-16)

All five systems were built together in one pass (Triston: built as one system, every number in data). Everything below is Claude Code's call, made where the design pages left a number or a detail open. Each one is flagged for Triston to approve or change; every number is in `CFG`.

Betting and scoring
- 2026-12-16 (my call) A chip bets 10. Bonus Chips (a Chips pocket, a Chips modifier) are added to the spin's net before Mult. A slot fires at x1 before its modifiers.
- 2026-12-16 (my call) Odd/Even is one chip type that can go on Odd or on Even, the same way a Color chip goes on Red or Black. Costs $2 like Color.
- 2026-12-16 (my call) A Straight on 0 or 00 pays 35 to 1, the same as on a number. The old 1.5 times is gone.
- 2026-12-16 (my call) The placing box lists each result the chips down can bring (chance, Chips, Mult), best first, with everything that scores nothing as one last row. Past four scoring rows the smallest merge into a range. Each chip and each spot shows "win +N / lose N".

Combos
- 2026-12-16 (my call) A chip counts toward one combo, the biggest it fits. So a Bullseye is not also a Nest (+6, not +9).
- 2026-12-16 (my call) Pair is a Color and a Dozen exactly, as the pouch page says. Odd/Even does not make a Pair. Open: should it?
- 2026-12-16 (my call) Stack needs 3 chips of one bet type on the same bet. Combos are checked per ball.

Chip abilities
- 2026-12-16 (my call) Numbers: Lucky +1 Mult, Heavy bets 20, Golden +$1. Prices: Lucky $3, Heavy $3, Golden $2, Sticky $3, Homing $3.
- 2026-12-16 (my call) An ability offer can only go on a chip with no ability. It does not replace one.
- 2026-12-16 (my call) Sticky: the chip stays on its bet, bets again next spin, does not take one of the 3 spots, and cannot be picked up. It stays until it hits or the round ends.
- 2026-12-16 (my call) Homing: the chip is in your next hand for sure and counts as one of the chips drawn.
- 2026-12-16 (my call) Lucky and Golden pay once per ball that their chip hits on.

Chamber
- 2026-12-16 (my call) Numbers are the chamber page's (Mult +2, Chips +10, Cash +$2). Prices: Mult $3, Chips $2, Cash $2, Bounce $3, Split Shot $5, Lucky $5.
- 2026-12-16 (my call) Lucky modifiers multiply: one is x2, two are x4, three are x8. It doubles the whole spin's Mult, after everything is added.
- 2026-12-16 (my call) Each Bounce on a slot is one more roll for a ball that missed. With Split Shot every ball has its own Mult (pocket bonuses differ), and Cash and Chips modifiers pay for each ball that hits.
- 2026-12-16 (my call) A slot that is full cannot take a modifier; if no slot has room the offer is greyed out.

Shop
- 2026-12-16 (my call) Two rarities, common and rare (the old uncommon tier and the pick-a-number pockets are gone, since rarity is strength now). A rare offer counts double: a rare modifier counts as two copies in one place, a rare pocket carries double the bonus, a rare chip comes with a random ability. Chip abilities have no rare version.
- 2026-12-16 (my call) Rare chance: 6% per offer plus 1% a round. A bundle is rare 20% of the time.
- 2026-12-16 (my call) Prices: chips Color $2, Odd/Even $2, Dozen $3, Line $4, Street $5, Straight $6 (as before), a rare chip $2 more. Pockets $2 plain, $3 with a bonus, $5 rare. A rare modifier costs double. Bundles $4 and $8 (the shop page's draft).
- 2026-12-16 (my call) Shelf odds: the main shelf rolls pockets, chips and abilities at 4 to 4 to 3. Six in ten pockets carry a bonus.
- 2026-12-16 (my call) A bundle cannot be opened unless there is room for every pick it gives (free slot places, chips with no ability). Items inside can be rare. A chip from a bundle sells for half its shelf price.
- 2026-12-16 (my call) Selling takes two taps on the same button ("Sell", then "Sure?"), so a slip does not cost a chip.
- 2026-12-16 (my call) Chip upgrades and cuts are removed (Heavy and selling replace them), and so is the free ball swap (moving a modifier for $2 replaces it).

House
- 2026-12-16 (my call) Targets: floor 1 is 60, 90, 130 and boss 200. Floor 2 is 260, 340, 440 and boss 650. Floor 3 is 800, 1000, 1250 and boss 1800. Placeholders from bot reads; a round is still 7 spins and pay is still $6 plus $1 per unused spin.
- 2026-12-16 (my call) Each floor gets a different boss, drawn at random when the run starts, so the floor menu and every shop can show the next one.
- 2026-12-16 (my call) Boss details. "Pay half" halves the win, not the loss. A missed Straight or Street loses 20 instead of 10. "3 or more bets" counts different bets, so three chips stacked on one bet are one bet. "Slots fire at x1" switches off Mult and Lucky modifiers; Chips, Cash, Bounce and Split Shot still work. The zero lock holds every chip on the table for one spin (they take a spot and score nothing) and is lifted when the round is cleared.
- 2026-12-16 (my call) Bosses have no names yet (the screen says "Boss"); names are Triston's.
- 2026-12-16 (my call) The shop always says how far off the boss is and what its rule is.

Characters
- 2026-12-16 (my call) The Sharpshooter cannot pick the slot that is already up, and the chamber carries on from the slot picked. The pick is made by tapping a slot on the placing screen.
- 2026-12-16 (my call) The Quick Hand draws 6 and still places up to 3.
- 2026-12-16 (my call) The first win unlocks the Sharpshooter, the second the Quick Hand.

Unlocks and challenges
- 2026-12-16 (my call) There from the first run: Color, Odd/Even, Dozen and Line chips; Mult, Chips and Cash modifiers; Lucky and Golden abilities; all pockets; the Sheriff and the Desperado.
- 2026-12-16 (my call) The unlock list: Heavy (score 150 in one spin), Bounce (finish 2 runs), Street chip (clear 5 rounds in total), Straight chip (beat a boss), Sticky (make 10 combos in total), Lucky modifier (win 50 spins in total), Split Shot (score 400 in one spin), Homing (beat 3 bosses in total), Sharpshooter (win a run), Quick Hand (win 2 runs).
- 2026-12-16 (my call) Harder challenges: Hard (targets x1.5), Harder (x2.25), Hardest (x3.5). Winning the hardest one you have opens the next. Picked on the start screen.
- 2026-12-16 (my call) Progress is counted when a run ends, won or lost. An abandoned run counts for nothing. It is stored in the browser under `rb-profile`.
- 2026-12-16 (my call) "Play again" goes back to the start screen, so the character can be changed.

Wording pass on the five systems build (2026-12-16), through the everyday-English reviewer
- "Takes up a spot" is now "counts as 1 of your 3 chips" (spot already means a place a chip can go). A locked character says "Unlock:", not "Locked:" (Locked is for chips a zero holds).
- The start screen rules now say what a hit wins, include bonus Chips in the score, and no longer say "a round is 7 spins" (a round ends at the target). The unlock list says "reach goals to unlock more", not "to find in the shop".
- Combos read "+1 Mult when a Color and a Dozen both hit." Boss rules, the Desperado, the Sticky and Homing result lines, the pay line ("You get $7: $6, plus $1 for the 1 spin left.") and the win line were made plainer. Chips and spots show "win 10 / lose 10"; a miss on the result screen reads "loses 10".
- A rare chip reads "Dozen chip (Lucky ability)". "Finish 2 runs" is "Play 2 runs". "Win 50 spins" is "Have a chip hit on 50 spins in total".
- Kept: "Sit down" (kept in an earlier pass). Ability and modifier texts keep "this chip" and "this slot", because the same text shows on the chip and the slot once bought.
- Open for Triston: "Lucky" is both a modifier (Mult x2) and a chip ability (+1 Mult). Rename one?

Changes after the build (2026-12-17, Triston)
- Color and Odd/Even are one Even Money chip. It goes on Red, Black, Odd or Even, pays 1 to 1, costs $2, and makes a Pair with a Dozen. The start pouch is 4 Even Money and 2 Dozen.
- Lucky modifiers add instead of multiplying: one is x2, two are x3, three are x4. A rare one counts as two copies. Three rare ones on a slot were x64; now x7.
- The Lucky chip ability is renamed Charm (Triston: rename either one). Same effect, +1 Mult on a hit.
- Stack on a Color stays (Triston: round 1 should be easy with no items). Bots with Stack at +2, +1 and off: the first-run bot clears floor 1's boss 76%, 69%, 38%; it almost never wins either way. Stack's +2 and floor 1's targets are the dials if it proves too much in play.
- The Desperado stays as is until playtesting (Triston: you want players to win).
- Save version 8 (chip types and an ability id changed). A run saved on version 7 is refused.

Removed outright, as agreed: the stake, the together bonus, the zero lock in normal rounds, ball finishes and separate balls, the rule refusing a second chip of one type on a bet.

### Calls made in the Possemen build (2026-12-17)

Built from `systems/POSSE.md`. Everything the page left open, for Triston to approve. Build `wheel-283d908`.

How a spin is tallied
- Order of the sum: every +Mult is added first (slot, pocket, combos, chips, character, Possemen), then every xMult, then the boss cap, then anything added after Mult (Undertaker). So the order of your Possemen changes nothing, except for the Copycat.
- Losses come off bonus Score too (Triston's call), and Score never goes below 0. Outlaw's "at least 20" is a floor on Score before Mult.
- With Twin Guns each ball is settled in full before the next one rolls. A Posseman that saves something from ball 1 (Barkeep, Drifter, Banker, Doc, Collector) has it for ball 2. Powder Monkey drops once per spin, not per ball.
- **Flag:** Triston's call was "Doc counts whole spins". With one ball that is exactly what happens. With Twin Guns, Doc counts each ball. Making him count whole spins there would need a second rule for one Posseman; say if you want it.

Copycat and order
- Copycat does what the first Posseman on its left that is not a Copycat does. Two Copycats in a row both copy the same one. With nobody on its left it does nothing.
- A copy uses the copied Posseman's numbers and what he has saved. It does not save anything of its own, and the saved number moves on once, not once per copy.
- Copies of xMult multiply (Powder Monkey copied is x10 twice). Copying Twin Guns adds a third ball. Copying the Cook pays twice.
- Possemen can be moved in the shop and while placing chips. They can be sold only in the shop.

The Stranger
- **Flag:** what is decided before you bet is the third of the wheel (three arcs in wheel order: 13, 13 and 12 pockets), one per ball. The exact pocket is rolled when you spin, inside that third. The page said "the landing pocket is decided before betting"; deciding the pocket itself would make Magnet meaningless and tell the player nothing more, so I kept the pocket open inside the third. He is still honest: the ball always lands in the lit part.
- With Bounce, the re-roll stays inside the same third. With Magnet, your pockets are pulled inside the third only. With Twin Guns, each ball gets its own third and both are shown.
- The odds on every spot and in the outcome box are worked out for that third, so a bet outside it shows 0%.
- A third's chance is its share of the pockets (13, 13, 12 of 38).

Other Possemen
- Judge switches off the boss rule only. The boss round's target stands, and the Sheriff still gets his +3.
- Accountant: score over a normal round's target comes off this floor's boss target, never below 0. The boss round itself banks nothing, and the count starts over each floor.
- Squatter: the first chip you placed that misses stays for one more spin as a free extra chip, then goes. While down it is a chip like any other (Hermit, Preacher, Undertaker, Rustler and combos all count it). A chip that already stayed cannot stay again.
- Snake Oil Salesman counts buys made after he is hired. An opened bundle is one buy. New offers and removing a chip are not buys.
- Mapmaker pays every spin, hit or miss. Hermit pays hit or miss. Mule Skinner counts the whole pouch.
- Bandleader counts other Possemen that are uncommon or rarer (Triston), Copycats included.
- Powder Monkey leaves when he reaches x1, so his last spin is at x2.
- Rainmaker doubles the pocket's Score bonus only (Triston). Copied, it is x4.
- Gunsmith doubles the bet, so the win and the loss both double. Marksman doubles the win only. Together a Straight wins 1,400.
- Wrangler's 3 to 1 is still halved by the boss that halves Dozens.

Wild chip
- When it hits it fills one missing bet type in a combo. A real chip of that type is used first. It does not count as "on the same bet" for a Stack, and it does not count as another type for a Posseman that pays per bet type.

The shop
- Main shelf: each of the 3 offers is a bundle 1 time in 6, else a Posseman. It never offers a Posseman you have or one already on the shelf. With 5 Possemen the offers still show and the shelf says to sell one first.
- A rarity with nothing to give steps down one: a legendary roll in a rare bundle gives a rare, a rare modifier roll gives an uncommon.
- The chamber shelf uses the bundle odds (70 / 25 / 5). A bundle is a rare bundle 1 time in 5, as before.
- Pockets: plain is common, a bonus pocket uncommon, a double bonus rare.
- An ability chip's rarity is its ability's. Its bet type is any unlocked type no rarer than that.
- Magnet costs $4. The other modifiers keep their prices. A bundle shows no rarity label.
- A Posseman sells for half what it cost, rounded down ($2, $3, $4, $6).

Pouch and Desperado
- 12 chips: 6 Even Money, 6 Dozen. Removing one costs $1, never below 5. The Desperado's bonus is worked out from those two numbers, so changing either changes his text and his Mult.

Unlocks (first pass, all mine)
- Open from the first run: 16 commons (Undertaker, Barkeep, Grave Digger, Deputy, Night Watchman, Hermit, Mule Skinner, Trader, Cook, Prospector, Red Bandana, Black Hat, Oddball, Even Keel, Card Sharp, Ranch Hand), 8 uncommons (Gambler, Drifter, Banker, Horseshoe, Doc, Moneylender, Squatter, Wrangler), 3 rares (Outlaw, Preacher, Powder Monkey), the Mult, Score, Cash and Magnet modifiers, Charm and Golden.
- First-run goals open the other commons: play a run (Bounce, Low Rider, High Roller), make a combo (Rustler), clear 2 to 6 rounds (Street chip, Farmhand, Lineman, Brakeman, Quad chip, Mapmaker, Fiddler), hit on 15 and 30 spins (Surveyor, Blacksmith).
- Later goals open uncommons and rares: beat a boss (Straight chip, Bounty Hunter), combos 5 to 20 (Collector, Wild, Matchmaker, Cartographer, Hoarder), a big spin of 150, 250, 400 (Tax Man, Gunsmith, Duo chip and Marksman), hit on 60 spins (Scout), 3 runs (Snake Oil Salesman), bosses 2 to 4 (Copycat, Twin Guns, Pit Boss), rounds 12 and 20 (Bandleader, Rainmaker).
- The first win opens the Sharpshooter and all four legendaries.
- The profile version did not change. An older profile keeps its counts: unlocks that no longer exist are dropped and any goal the counts already meet opens the next time the page loads.

Screen
- Possemen sit in a row under the chamber while placing (hidden with none), and in a box at the top of the shop. Tap one for his card: rarity, what he does, what he has saved, Move left, Move right, and in the shop Sell (two taps).
- Result screen: each Posseman that did something lights up in turn with what he gave, then the sum. With "reduce motion" on, they all show at once.
- The Stranger's third is a gold arc on the wheel and the rest of the wheel is dimmed.
- The pouch in the shop lists like chips on one row ("Even Money x6") with one "Remove 1" button.
- The start screen's unlock list is grouped by goal.

Structure
- Save version 9. A run from an older build cannot be continued.
- `newRun` takes `posse` (ids to start with). Only the tests and the probe use it.

### Calls made in the tutorial build (2026-12-21)

Built from `TUTORIAL.md`. Everything the plan left open, for Triston to approve. Build `wheel-808d952`.

The walkthrough
- It is offered to any profile that has never been asked, so a save from before the tutorial is offered it once too.
- It plays as a real run with no character (`newRun({ char: null })`), through the same actions a tap uses. Its hand, landings and main shelf are set; nothing else about the rules is.
- 13 beats for the 9 steps. Where a step has you place chips, Silas's line and the plain line show on the result, and while placing the panel shows a short green line saying what to tap. Those lines are new.
- Step 6's line shows on the shop screen, after "Go to the shop" is tapped.
- Landings: red 9, a number nothing covers (never a zero, so the zeros are not met yet), red 5, red 27.
- Step 4 lets you place one chip, any chip, on any spot. Once a chip is picked up you finish placing it; chips cannot be taken back during the walkthrough.
- The main shelf holds only Red Bandana, at his normal $4 (or all your cash if the numbers ever leave you short). The other shelves are stocked as usual and dimmed.
- The round's target is the real round 1 target (60). The set spins score 10, 0 and 60. A test fails if a number change stops it reaching the target.
- "Skip the rest" leaves at any step, and the panel shows "Step 3 of 9".
- The walkthrough is not saved. Closing the page returns to the start screen. It writes nothing to the run save, the run log or the profile's counts.
- Result screens stay bright (wheel, result rows, the sum); everything else that is not the target is dimmed to 30% and takes no taps.

Hints
- A hint is a bar fixed along the bottom of the screen: Silas's face, his line, the plain line, Got it. The page gets extra room at the bottom so nothing is ever stuck behind it. The walkthrough uses the same bar.
- One at a time. A hint not closed counts as seen when its moment passes (you leave the screen), so it never shows twice.
- Moments are worked out from the run as it stands (`moments(R)`), not sent as one-off events, so a reload or a queue of hints loses nothing.
- Hint plain lines are short sentences of their own, built from the numbers; the long rule sentences on the start screen do not fit one line.
- Removing a chip is hinted in the first shop, after the chamber shelf hint. A Posseman's card is hinted in the first shop where you have one. Rarity at the first offer above common. Bundles when the first one is opened.
- Cross, Nest and Bullseye are taught with the chip that makes them (Column; Street and Straight; Line), the first time that chip is seen in a bundle or in your hand. No separate hint each.
- Every bet type you do not start with has a hint, and the "every system has a lesson" test checks bet types too.
- The character hint is one lesson whose plain line is that character's own text. The Sharpshooter and the Quick Hand each get a second hint the first time their ability shows at the table.
- Each boss rule has its own hint at its boss round, plus one hint on the first floor menu.
- No hint for what the walkthrough teaches. Someone who skips it does not get those.

Silas
- His lines are text only. All of them are in `SILAS` in `engine.js`, marked temporary. The 9 walkthrough lines are Triston's (2026-12-21); the 41 hint lines are placeholders written to his voice guide.
- A test keeps hint lines free of numbers, so a number change can never make one wrong. Walkthrough line 3 says "Ten"; the walkthrough test pins the 10.
- The portrait is the first game's `ART_HEAD`, shrunk from 360 to 168 pixels (33 KB), kept as `src/art/silas.png`. It is drawn 56 pixels wide in the walkthrough and 46 in a hint, with the first game's brown backdrop and gold ring.
- The eyes are the first game's: two pupils that look left then right every 9 seconds and lids that blink every 5.5 seconds. With "reduce motion" on they do not move and stay open.
- No face on the offer screen, since Silas says nothing there.

Structure
- The profile version did not change. A profile gains `tut: { v, offered, seen }`; `settle` adds it to an older profile, and a change of `LESSON_V` shows every hint again.
- The save version did not change, and the golden run is identical.
- The page check starts on a new save, so it plays the whole walkthrough, taps things that should be dead, uses How to play, Skip the rest and Skip, and closes every hint it meets. It also has a stand-in database and fails if the walkthrough writes a run to it.

## Process

- 2026-12-15 Every new system updates TUTORIAL.md in the same change (its step, layer and lesson).
- 2026-12-15 Every decision is logged here in the same change.
- 2026-12-15 Placing screen (Triston: the rule sentence was "a slog to decipher"): the sentence is replaced by a box, "This spin can score", one row per number of chips hitting, with its chance, Chips and Mult. No score column: the player sees the score when the ball lands (Triston). Built through scoreAt (`outcomes`), so it counts the split, the stake, chips hitting together and pocket bonuses. The tip under the chips is now one line. The rules stay on the start screen and go in the tutorial.
- 2026-12-15 Show, don't tell (Triston): if a player can read what is going on from the screen itself, that beats words. Prefer something shown on the wheel, chips or chamber over a sentence; words back up what is shown.
- 2026-12-15 Don't change things foundationally just because of bot play (Triston). First make the game play varied and fun at a basic level; tuning items comes after. Bots and probes find what is dead or broken; they do not set numbers.
- 2026-12-15 Every wording choice a player sees goes past an everyday-spoken-English reviewer before it ships (Triston). How: `WORDING.md`. First pass rewrote the stake, split, zero and lock lines; "place" is now "spot" for a betting place, and "The house's pockets" label is now "The zeros".
- 2026-12-15 Second wording pass, the rest of the game text. Notable: finishes say "every pocket it lands in" and Bounce says the pocket it bounced off pays nothing; the chamber line no longer claims each round starts on a different slot (false when a round ends after exactly 6 spins); "Paid $13" is now "You earn $13"; "worth" is now "pays"; "kind" is now "bonus"; "choose" is now "pick". Kept as is: "Sit down", the Straight's spot showing "3%" without "to hit" (no room), and "stack" replaced by "they all count".
- 2026-12-15 One AI agent at a time, if any. A senior-engineer architecture review of wheel/src was requested and run read-only; its findings go in ARCHITECTURE.md and nothing structural is changed until Triston approves the order of work.
- 2026-12-15 Run logs from the artifact can be read from Claude Code as well as from a claude.ai chat (collection "runs"). The handoff line saying otherwise was wrong and was fixed.
- 2026-12-15 Code review standard: one route for every calculation, no hard-coded numbers outside CFG, a new item is one data entry. What must remain true is listed in ARCHITECTURE.md and the tests enforce it.
- 2026-12-15 The faro and blackjack prototypes were deleted from the repo (Triston's ask). The root game, next/ and tricks/ stay for now.
- 2026-12-15 Claude Code pushes straight to `main` (Triston's call). GitHub Pages serves from `main`, so every change goes live there.
- 2026-12-15 Triston approved the architecture review's order of work. Steps 1 to 11 shipped the same day. Step 12 (module split) waits until he has played the finish build. The seed and golden run went first, ahead of the text fix, so every later step could prove it changed nothing.
- 2026-12-15 The gate is `node test.js`, `node build.js`, `node pagecheck.js`. The golden run (`golden.txt`) and the page text (`page_ref.txt`) only change on purpose, with the reason logged (`GOLDEN.md`, or the commit message).
- 2026-12-15 Build names are automatic: a short hash stamped by `build.js`, shown on the start screen and logged as `wheel-<hash>`. The hand-typed `wheel-a` to `wheel-d` tags are retired.
- 2026-12-15 Save version 5 (chamber slots are objects). Every save version has a mid-run fixture in `wheel/src/saves/`; `node saves/make.js` writes the current one.
- 2026-12-15 Build `wheel-b0f2536` published to the artifact and GitHub Pages: the finish build plus the structural steps. This is the build Triston plays next.
- 2026-12-15 Build `wheel-44bf3a4` published to the artifact and GitHub Pages: adds the refusal of a second same-type chip on one bet. This is the build Triston plays next.
- 2026-12-15 Build `wheel-2deb1b2` published to the artifact (version 1797358926-af0b): the double-zero wheel.
- 2026-12-15 Build `wheel-4a7cec3` published to the artifact (version 1797359757-6094): the stake.
- 2026-12-16 Build `wheel-8819ff1` published to the artifact (version 1797456714-68b9): the five systems build, with the wording pass.
- 2026-12-17 Build `wheel-f357e52` published to the artifact (version 1797472455-3eae): one Even Money chip, Lucky modifiers add, Charm.
- 2026-12-17 A picker with four spots (Red, Black, Odd, Even) is a 2 by 2 grid (Triston). Build `wheel-7d0a6c6` published to the artifact (version 1797473085-55ce).
- 2026-12-17 Outcome box (Triston: the chances didn't say what they were the chance of): each row says what has to hit ("Red and Dozen 25 to 36 hit"), and tapping a row lights its pockets on the wheel. A hit that a miss cancels out has its own row ("Red hits, but a miss cancels it out"), apart from "Nothing hits". Wording through the reviewer; kept "pockets" over "numbers" to match the rest of the game. Build `wheel-524c988` published to the artifact (version 1797520282-5d8d).
- 2026-12-17 After Triston's first run on the five systems build (lost round 3, 110 of 130; never stacked, forgot Stack; first run unlocked nothing):
  - Combos are shown while placing (Triston: visually clear what each combo will do). A spot in the picker shows the combo a chip there adds ("Pair +1 Mult"). Under the outcome box, a line says what one more chip in hand could make ("1 more chip on Red makes a Stack if it hits: +2 Mult."). Each outcome row names the combo it scores ("Red and Dozen 25 to 36 both hit: Pair").
  - Unlock goals reordered so a first run opens something (Triston approved the list): Bounce (play a run), Street (clear 2 rounds), Heavy (hit on 15 different spins), Sticky (make a combo), Straight (beat a boss), Quad (clear 5 rounds, my call), Lucky modifier (score 150 in one spin), Split Shot (beat 3 bosses), Homing (make 10 combos), Duo (score 400 in one spin, my call).
  - New chips, real roulette odds: Column (12 numbers, 2 to 1, $3, there from the start), Duo (2 numbers, 17 to 1, $6) and Quad (4 numbers, 8 to 1, $5). Duo and Quad are runs of numbers (1 and 2; 1 to 4), not table shapes, so the reviewer renamed them from Split and Corner (also clashed with Split Shot). Prices and names my call.
  - New combo, Cross: a Dozen and a Column that both hit, +2 Mult (my call on the number).
  - The Dozens boss also halves Column; the narrow-bet boss also covers Duo and Quad (my call).
  - Build `wheel-7308b1b` published to the artifact (version 1797527009-a6bc).
- 2026-12-17 Combos shown on the wheel (Triston: show the combo types, glow the pockets that make each combo and the pockets bet on; easy to understand, visualized, not novelled):
  - A combo strip under the wheel: one tag per combo your chips can make ("Pair +1 Mult / Even Money & Dozen"), in the combo's color, lit when the chips down can make it. It replaces the rule sentences under the outcome box.
  - Pockets that would make a combo glow in that combo's color. With chips down, pockets no bet covers are dimmed, so the bet-on pockets stand out.
  - Each combo has a color in CFG (Pair teal, Cross yellow, Nest violet, Bullseye blue, Stack orange; my call). Spot tags and hints use the same colors.
  - Duo and Quad kept as names (Triston: fix the names on your own).
  - Build `wheel-2289c54` published to the artifact (version 1797527586-210d). This is the build Triston plays next.
- 2026-12-17 After Triston's second run (lost round 5: all-in on 3 chips on Black, 6 misses in 7 spins, "I feel super cheated"), Triston agreed: a posse of up to 5 hired hands (like Balatro's jokers) on the main shelf, with items that score on misses; chips and pockets only from bundles; ability chips are their own chips; four fixed rarities (common, uncommon, rare, legendary); a 12-chip starting pouch (6 Even Money, 6 Dozen); cutting a chip costs $1 again, minimum 5. Draft in `systems/POSSE.md`, waiting for his sign-off.
- 2026-12-17 Triston: name them Possemen, start with about 50, a blend of general and specific. The Desperado gets +1 Mult per chip under the starting 12, down to 5. The 50 and my slim-base calls are in the "Possemen review" doc (https://claude.ai/artifact/RBXS7uefWv9GNLfkA89Wst), where he picks Approve, Veto or Change for each before anything is built.
- 2026-12-17 The bonus added before Mult is called Score, not Chips, so it isn't confused with the chips you play (Triston). Changed in the review doc; the game's text changes with the posse build.
- 2026-12-17 Triston reviewed all 50 Possemen and the slim-base calls in the review doc. He vetoed none and changed Undertaker, Barkeep, Deputy, Gambler, Doc, Gunsmith, Bandleader, Powder Monkey, Snake Oil Salesman, Rainmaker, Stranger, Gold Rush and Night Watchman, and replaced Wildcard with the Accountant. Possemen can be reordered, and a Posseman that saves something up shows it on its card and animates when it scores. The Wild chip stays as a third ability chip. Undertaker's +10 is added after Mult. All of it is in `systems/POSSE.md`.
- 2026-12-17 Gold Rush multiplies: x2 with $10, x3 with $20, and so on (Triston).
- 2026-12-17 Night Watchman: +4 Mult on the last spin of each round (Triston approved). The posse design is signed off; build next.
- 2026-12-17 Correction: there was no Wild chip in the game. My slim-base list named one by mistake. Triston's "keep it as an ability chip" makes Wild a new, rare chip ability (its chip counts as any bet type in a combo).
- 2026-12-17 Triston: we're missing Balatro-style commons ("each Club scored gives +4 Mult"). Drafted 12 per-hit commons (6 rewrites, 6 new) in the review doc, waiting for his verdicts. The posse build is on hold until then, and until he decides whether losses still eat bonus Score.
- 2026-12-17 Triston approved all 12 per-hit commons (56 Possemen). Scoring stays as is: losses on a spin still come off bonus Score before Mult (Triston).
- 2026-12-17 New chamber modifier Magnet (Triston's idea, my numbers, approved): uncommon; on its slot's spins every pocket you have a chip on counts double when the ball picks where to land, a second copy triple. The outcome box shows the boosted odds. Chamber modifiers: Mult, Score, Cash, Bounce, Magnet. Build starts.

- 2026-12-15 Build `wheel-5850e2c` published to the artifact (version 1797360564-c126): the plain-English wording pass.
- 2026-12-15 Build `wheel-277c6c0` published to the artifact (version 1797361047-5a49): the full wording pass.
- 2026-12-15 Build `wheel-52d40b0` published to the artifact (version 1797361687-b7b3): chips hitting together.
- 2026-12-15 Build `wheel-0415e07` published to the artifact (version 1797362415-5fd6): the outcome box on the placing screen.
- 2026-12-15 Ranges in the outcome box read 5-10 and x1-x3, a plain hyphen instead of "to" (Triston). Bet names like "1 to 12" are unchanged. Build `wheel-433e8cc` published (version 1797362536-59af). This is the build Triston plays next.
- 2026-12-15 Cash pockets pay only on a hit (see above). Build `wheel-f3e0c0b` published (version 1797363000-d2a7).
- 2026-12-15 Finishes pay on the spin, wording from the plain-English review ("+$2 when this ball is fired, if any of your chips hit"; result rows "Gold finish", Carved cost "Bet Chips x0.5"; end table column Finish). Build `wheel-04e53c0` published (version 1797363875-09c6).
- 2026-12-15 Carved +2 Mult with no Chips cost. Build `wheel-9a03e24` published (version 1797370599-1d9d).
- 2026-12-15 Finish packs hide what's inside until opened. Build `wheel-5c17e99` published (version 1797372048-93e7).
- 2026-12-16 $6 per round. Build `wheel-b0926bc` published (version 1797429176-0d1d).
- 2026-12-16 Direction set: the game is a few tight core systems (the house with zeros and boss modifiers; the chamber with modifiers on its slots; the pouch of chips with abilities and combinations; the shop, with the wheel staying a shop item; a character with ONE ability). Balls stop being separate things. Triston's exact words and answers: `CORE_SYSTEMS.md`. The findings from the Bingle Bingle reviews behind it: `research/BINGLE_REVIEWS.md`.
- 2026-12-16 The Bingle Bingle reviews were talked through and replaced by findings in `research/BINGLE_REVIEWS.md`, as Triston asked (the repo is public; the originals are in git history).
- 2026-12-16 Floors and bosses (Triston): before each floor, a menu shows how many rounds until the boss and the modifier on any round that has one. The character is picked at the start of a run and its one ability is always there; active or passive is open. Ball plating means the finishes direction. Details: `CORE_SYSTEMS.md`, questions 4 to 6.
- 2026-12-16 A boss raises the target and changes a rule (Triston: "Both").
- 2026-12-16 Standing rule (Triston): "we need to ensure we get all of the systems perfect before progressing any further." Each of the five core systems is settled before anything else is built.
- 2026-12-16 Agreed with Triston: cut the stake rule; fold the together bonus into chip combinations; move the zero lock into the house as a boss rule. Order: house, chamber, pouch, shop, character, each a one-page design he signs off before code. A run win needs a payoff moment.
- 2026-12-16 Betting works like real roulette (Triston: "$20 split between black and red evenly nets $0 when you get a win. That way it's one less thing to remember, and it can be easily shown when betting what that does to you. Because that's just how roulette works"). A losing chip loses its bet; a winning chip pays its bet at the bet's odds. Scores get rebalanced to match.
- 2026-12-16 Betting details (Triston): each chip is a bet, and chips stack (3 chips on Black is 30 on Black), so the rule refusing a second chip of the same type on the same bet goes. Mult applies to the spin's net, after all chips in play are counted ("the mult should apply after you account for all of the chips in play"). A losing net is flat, never multiplied ("Losses are flat"). A round's score never drops below 0. Worked: 10 Red + 10 Black, Red hits, x2: (10 - 10) x 2 = 0. 20 Black + 10 Red, Red hits: -10. Two Dozens, one hits, x3: (20 - 10) x 3 = +30. Not built yet (systems first).
- 2026-12-16 Boss rules target play styles (Triston: "Dozen bets pay half" "Black bets have their multiplier capped at 2"). House draft agreed otherwise; written up in `systems/HOUSE.md` for sign-off.
- 2026-12-16 A boss rule that touches Mult applies to the whole spin (Triston picked "If you have a chip on Black, your Mult is capped at 2" over splitting the net by bet).
- 2026-12-16 Only bosses have modifiers for now; normal rounds are plain (Triston: "Bosses only for now").
- 2026-12-16 A spin never lowers your score (Triston: "I don't want the player to ever lose score... it's hard to do when you have multipliers and such involved"). A losing net scores 0. Missed chips still eat into that spin's winnings. Replaces "a losing net is flat" and the round floor. Worked: 20 Black + 10 Red, Red hits: 0.
- 2026-12-16 The six boss rules are kept (Triston: "Keep all six bosses"). List in `systems/HOUSE.md`.
- 2026-12-16 A run is 3 floors of 3 rounds plus a boss (Triston). Winning shows a victory screen with the build, the biggest spin and the unlocked items, shown prominently. Unlocks come from cumulative and acute actions and add better items, so each run gives a reason to play again "To beat harder and harder challenges" (Triston). Details in `systems/HOUSE.md`.
- 2026-12-16 House signed off (Triston: "Sounds good to me"). Balance is tuned so the game is "harder at first and becomes easier over time" as unlocks build up.
- 2026-12-16 A chamber slot holds up to 3 modifiers (Triston). Chamber draft in `systems/CHAMBER.md`.
- 2026-12-16 The six starter chamber modifiers are kept (Triston: "Keep all six"): Mult, Chips, Cash, Bounce, Echo, Lucky. List in `systems/CHAMBER.md`.
- 2026-12-16 Chamber: any modifier stacks, including Echo, renamed Split Shot: one extra ball per copy (Triston). Modifiers are bought on the chamber shelf; common ones land on a random slot, rare ones let you pick; moving one costs $2 (my picks, Triston: "Sounds good").
- 2026-12-16 Chamber: you pick the slot for every modifier, common ones too (Triston). Replaces "common ones land on a random slot".
- 2026-12-16 Split Shot (Triston): "Each scores on its own, if one lands on a hit and one doesn't only the hit counts. So it's only ever the best outcome, and it doesn't give 0 penalty unless they all land on the 0 pockets".
- 2026-12-16 Bounce with several balls re-rolls each ball that missed (Triston: "Bounce rerolls only the ball that didn't hit if one did").
- 2026-12-16 Chamber signed off (Triston). Two Split Shot balls that both hit add up.
- 2026-12-16 Pouch: chip combinations are bet shapes, and a combo counts only if every bet in it hits on the same spin (Triston: "A but they only activate if the bets from each of them all hit at the same time"). Draft in `systems/POUCH.md`.
- 2026-12-16 The four starter combos are kept (Triston: "Sounds reasonable"). Chip abilities are still wanted alongside combos.
- 2026-12-16 Starter chip abilities, one per chip, put on by a shop offer (Triston: "Sounds good for starters"): Lucky, Heavy (replaces the chip upgrade), Golden, Sticky, Homing. Cutting a chip stays. List in `systems/POUCH.md`.
- 2026-12-16 You sell chips from your pouch instead of paying to cut them (Triston). Sell price: half what the chip cost, rounded down; starting chips $1; the pouch minimum still applies (my numbers, Triston: "let's go with that"). You start with 4 Color and 1 Dozen (Triston). Replaces "cutting a chip stays".
- 2026-12-16 Start with 4 Color and 2 Dozen chips, and the pouch minimum stays 5 (Triston). Replaces 4 Color and 1 Dozen.
- 2026-12-16 Pouch signed off (Triston).
- 2026-12-16 Shop (Triston): add Odd and Even chips. Packs for every item type (chips, chip abilities, pockets, chamber modifiers): pick 1 of 3, and pricier rare packs pick 2 of 5. Contents stay hidden until opened. Draft prices $4 and $8 (mine).
- 2026-12-16 Single items stay on the shelves; packs are called pouches and sold in a Pouches section (Triston).
- 2026-12-16 Packs are called bundles, and the pick 2 of 5 one is a rare bundle (Triston). Replaces "pouches", which clashed with your chip pouch.
- 2026-12-16 Shop signed off (Triston).
- 2026-12-16 Characters (Triston: "Go with both"): the Sheriff replaces the house one: first spin of every round +3 Mult, and the boss rule never touches it. The Desperado (from his earlier game) replaces the shop one: can sell down to 3 chips, +1 Mult per chip under 6 in the pouch. Drafts in `systems/CHARACTER.md`.
- 2026-12-16 You start with the Sheriff and the Desperado; the Sharpshooter (chamber: pick which slot fires next, once a round) and the Quick Hand (pouch: one extra chip drawn each spin) unlock (Triston named them).
- 2026-12-16 Character signed off (Triston). All five core systems are signed off; their pages in `systems/` are the design to build from.
- 2026-12-16 Save version 7 (the five systems build: characters, bosses, slot modifiers, chip abilities, chips kept on the table). Progress between runs is a separate profile, version 1.
- 2026-12-16 The five systems build was not published to the artifact by the build session; the main session publishes after review. The wording review of its player text is still to run.
- 2026-12-16 Build `wheel-25a4929`: the five systems build, pushed to `main` (GitHub Pages). Not yet on the artifact.
- open (from the probes, for Triston): the Stack combo on a Color is the strongest opening by far, and the Desperado wins about four times as often as the other characters once everything is unlocked. Numbers are in `HANDOFF.md`. Nothing was changed for it.
- 2026-12-17 The Possemen build (`systems/POSSE.md`): build `wheel-283d908`, pushed to `main`. Calls are listed under "Calls made in the Possemen build". Not published to the artifact by the build session, and its player text has not been through the wording review yet; the main session does both.
- 2026-12-17 Wording pass on the Possemen build (WORDING.md reviewer). Taken: Undertaker "+10 after Mult for each chip that misses"; the per-number commons say "when the ball lands on"; Drifter, Banker and Doc share one pattern ("The next spin with a hit gets it all, then it starts over"); Squatter drops "free"; Gunsmith "bet 20, not 10"; Wrangler "pay 3 to 1, not 2 to 1"; Matchmaker/Cartographer "+3 Mult for each Pair/Cross"; Outlaw "Every spin's Score is at least 20, before Mult"; Preacher "if all your chips hit"; Twin Guns "has 2 balls" (fires is the slot word); Powder Monkey "Leaves when it gets to x1"; Rainmaker "Score pockets give double Score"; Stranger "lights up the third"; Gold Rush "x2 at $10"; Magnet "twice as likely to land on a pocket your chips cover"; Desperado "short of 12"; saved values start with +; Copycat's tally "Copying X", "Nobody to copy"; tally parts split by " · " and Undertaker's reads "+10 after Mult"; "You get $9: $6 for clearing, plus ..."; "Your losses ate up the bonus, so this spin scores 0."; "Hire some on the main shelf."; "Sell · +$3". Not taken: Copycat's longer line (you can't own two); numerals for "Two chips" (matches "Three chips are locked"); "When this slot fires" for Score (the chamber pattern is "on this slot's spins"); dropping "When this chip hits" from Wild (combos need hits); the bundle line and "Hits canceled out by misses" (reviewed before). Build `wheel-d9a195c`, artifact version 1797539965-e307.
- 2026-12-21 Tutorial (Triston, after friends played: fun, but confused; they thought cash was what they bet and didn't know Score was the goal). Triston chose: a short scripted walkthrough of about 9 steps plus one-line hints the first time each other thing comes up (not the 20-step walkthrough); no change to the screen itself, the tutorial teaches it; Claude writes temporary Silas lines for Triston to rewrite; Silas's face is the dealer portrait from the first game; start now and fold in the friends' detailed notes when they arrive. Design in TUTORIAL.md.
- 2026-12-21 (my calls, for Triston) The walkthrough plays with no character ability so the first spin is x1; it is not logged as a run and unlocks nothing; "How to play" on the start screen replays it and resets every hint; until a step is done only its target can be tapped.
- 2026-12-21 Silas's lines (Triston): every line is in character, to the voice guide in TUTORIAL.md ("Silas teaches it"). He gave the 9 walkthrough lines. No voice acting: his lines are text only.
- 2026-12-21 The tutorial build: build `wheel-808d952`, pushed to `main`. Calls are listed under "Calls made in the tutorial build". Not published to the artifact by the build session, and its player text has not been through the wording review yet; the main session does both.
- 2026-12-21 Tutorial review (main session). Wording pass taken: offer note "find it later under How to play"; W1 "The bar up top fills with Score. Get it to 60 within 7 spins to clear the round."; W2 adds "Each chip bets 10 Score"; W3 "this spin's Score ... Your cash didn't change. Cash is only for the shop."; W4 "your bar never goes down"; W5 "Mult multiplies the spin's Score before it goes in your bar"; W6 "each spin you have left"; W8 "When a Posseman does something, it shows what it added."; box, cancel ("Each miss loses 10"), modshelf ("works when that slot fires ... up to 3 modifiers"), bundle, abilitychip ("a new chip, not an upgrade"), rarity, lost ("Fall short of a target"), challenge hints. Not taken: rewrites of shared rule text (zero rule, Sharpshooter's action, Magnet, Copycat, Stranger, Squatter, Stack), which was reviewed before and shows elsewhere. Silas's boss-hungry line drops "tonight" (nights are the first game's). The lit cash label no longer runs off the right edge. Build `wheel-a9f8a02`, artifact version 1797876383-dbe4.
- closed 2026-12-21 (skip hints added): a player who skips the walkthrough gets no hint for what it teaches (Score vs cash, chips, Mult, the posse).
- 2026-12-21 Skip hints (Triston: "Add skip hints"): walkthrough lessons a player never saw show as hints in a normal run at matching moments, ahead of the other hints. Seen in the walkthrough means never repeated. Build `wheel-485e8df`, artifact version 1797877739-91a6.
- 2026-12-21 Stack hint (Triston: "a little confusing and doesn't say that it turns the stack multiplier on"; "I only knew what it was saying because I designed the game"): now "You've got 3 of the same chip. Put all 3 on one spot. If it hits, that's a Stack: +2 Mult." Build `wheel-255c26b`, artifact version 1797878295-9c9c. A first-time-player pass over every hint follows.
- 2026-12-21 First-time-player pass on every hint (after Triston's "I only knew what it was saying because I designed the game"). A reviewer read each hint cold. Rewritten so each says what to do and what you get, or what just happened: w1 (names the target), w2 (a miss takes 10 off this spin), w4 (a spin can add 0, never takes away), w5 ("Combo! ..."), w7 (up to 5 at once), w8 (its card above the wheel shows how much), boss (what a floor is), chamber (the circles above the wheel are the slots), box, quickhand (from your pouch), cut (tap Remove 1), bundle, abilitychip, the bet-type hints ("If it hits along with a Dozen chip, that's a Cross"), bounce and magnet (when its slot fires; magnet says number, not pocket), lost, challenge. New hint at the first table: "Each spin you draw 5 chips from your pouch and can place up to 3." (Silas: "Not every chip makes the table."). Shared text changed everywhere, not just in hints: boss rules for Red/Black/Odd/Even and Dozen/Column now "chips win half when they hit" (was "bets pay half", which reads like a cost); Stranger "lights up a third of the wheel. The ball will land somewhere in it."; Squatter "Of your chips that miss, the one you placed first stays on the table next spin as an extra chip." Not changed: character card texts, the crowd and lock boss rules, Twin Guns and Copycat cards. Build `wheel-2512691`, artifact version 1797878742-a979.
- closed 2026-12-21 (Triston: "Fix slot labels"): the reviewer noted the chamber circles read "x1 next, x1 slot 2, x1 slot 3...", so slot 1 looks missing. A screen change, so it's his call.
- 2026-12-21 Chamber slot labels (Triston approved): every circle says "slot 1" to "slot 6"; the slot that fires next keeps its lit ring and gets a small gold "next" tag on top. Build `wheel-1da1df9`, artifact version 1797888109-0e8c.
- 2026-12-22 Look and landscape, first pass (Triston: "can we please get started on making this game look nice? I want it to be locked to landscape so it's one less thing to design around"). The look comes from his first game: Rye for titles, numbers and the big buttons; Special Elite for Silas's lines; green felt under the wheel; brass rims and gold buttons; dark wood panels. Wording pass taken: the chamber hint ("The 6 circles labeled slot 1 to slot 6 are your chamber's slots. Each spin, the slot tagged "next" fires and its modifiers apply. Then the tag moves to the one after it.") and W8 ("Its card shows how much."), since nothing is above the wheel now.
- 2026-12-22 (my calls, for Triston) A web page can't truly lock rotation, so on a touch screen held upright the game hides and Silas says "Turn your phone sideways to play." A computer in a tall window still shows the game, letterboxed. The game is one fixed stage (640 by 360) scaled to fit the screen, so every screen has one layout to design. Wheel on the left, the rest on the right, hand and Spin pinned at the bottom right; Silas's panel sits under the wheel instead of covering the bottom. On the table, what this spin can score comes first and the chamber and posse below it (the hub still shows the next slot's Mult). While buying in the shop, the right column shows your wheel. Body text stays Georgia for reading.
- 2026-12-22 The redesign (Triston on the first pass: "I like the direction but it looks boring, plain, and uninspired. We have a lot to work with from our setting and everything. Let's use it."; "Start from scratch do not reference the old game"). Art direction: Silas's table by lamplight. One oil lamp hangs over the table and lights everything from the same side, and every part of the screen is a thing on or around that table: felt where you bet, a brass rail across the top, a revolver cylinder for the chamber, a slate with chalk for what a spin can score and what it did score, paper for anything posted or handed over (Possemen as posters, the floor's bill, the round's receipt), and the House's purple, from Silas's bandana, for his voice and the boss rule. The saloon itself (Silas across the table, the back bar, the lamp) is one drawing in code, shown behind the tally, the shop, the floor's bill, the start and the end. Replaces the 2026-12-22 first pass and its fonts.
- 2026-12-22 Calls made in the redesign (for Triston):
  - Typefaces: Alfa Slab One for titles, numbers and buttons; Besley for reading; IM Fell English italic for Silas's lines. All open-licensed, in `src/art/`. Rye and Special Elite (the first game's) are removed.
  - Score is the hero of the top rail: a gauge that fills in the Score color, labeled Score, with a target at its end that turns to a green check when reached. Cash is a small coin at the table and a big plate in the shop, the only place it is spent.
  - Spins left are drawn as cartridges beside the number.
  - The wheel is drawn like a real one: a bowl with a track, a ring of numbers all the same size and brightness, the pockets under them, a cone and a turret. Numbers read upright when the wheel is at rest.
  - The spin (Triston: "the wheel spins like an actual wheel with an actual ball"; "smooth and pleasing to the eye"): the wheel turns and slows to rest, the ball runs the track the other way, loses speed, spirals in, hops once and settles in the engine's pocket, then rides the wheel. About 3 seconds. The pocket lights and its number shows only once the ball has settled. Several balls run together and land one after another; a Bounce miss settles, hops out and rolls on. A tap shows it landed; reduced motion shows it landed at once.
  - Marks for your chips are outside the number ring (Triston: "the markers ... should be on the outside"): one bar per chip that covers a pocket, piled outward, in the chip's color. A pocket that would make a combo has its place on that band filled in the combo's color.
  - Covered or not (Triston: reads as messy): numbers never dim. Pockets no chip covers get a darker fill, and the bars mark the covered ones.
  - A pocket's bonus is written inside the pocket, with a frame in its color. The parts of the wheel the ball is known to land in are a gold arc on the cone's edge.
  - "N chips down" is gone from the wheel's middle: the hand and the bars show it. "N balls" stays there.
  - The chamber is a revolver cylinder. The slot that fires next is at the top under the "next" tag, and the cylinder turns one place after each spin. Each hole shows its Mult and a dot per modifier.
  - Slot labels (Triston: the text in the slots is crowded): "slot 1" to "slot 6" inside the holes became the numbers 1 to 6 engraved beside them. The chamber hint now says "numbered 1 to 6". Replaces the 2026-12-21 slot labels.
  - "Next slot: xN Mult" is printed under the cylinder, not in the wheel's middle.
  - The table: wheel left; right, top to bottom: your posse, then the cylinder beside the slate, then your hand and Spin on the near rail. The boss rule sits over the slate in purple.
  - Each bet type has its own chip color (by its place in the list of types, so a new type takes the next color). The same color marks it on the wheel and in the tally.
  - A chip's picker shows its spots as cells of a betting layout; a bet with few spots gets big cells. A bet with four spots (Even Money) puts them on one row, so none hides under the hand (main session, after review).
  - While the ball rolls, the chips that are riding sit on the rail where your hand was.
  - The scoring screen (Triston's must-have): the saloon with Silas, your posse posted along the top, the slate listing each thing in the order the game applied it, the cylinder on the felt with the slot that fired at the top, and the pocket the ball stopped in as a marker beside it. Under the slate, Score and Mult counters run as each row fires; the Posseman, slot or pocket that fired pops. Then Score x Mult = the total, and the total flies into the gauge.
  - Tally speed: about a third of a second a row, faster with many rows so the whole thing stays near three seconds. A tap anywhere skips to the end. A result already seen shows finished.
  - With several balls, each ball's rows play under its own heading and the counters start over; the screen ends on "This spin: N".
  - The shop is the same saloon: Silas and what comes next (a paper note) on the left, the shelves in the middle with price tags, what you own on the right. The round's pay is a paper receipt.
  - Possemen are small wanted-poster cards with a band in their rarity's color; the open card is a bigger poster.
  - The floor menu is a paper bill; the boss row is purple.
  - Silas's panel (walkthrough steps and hints) is purple and sits at the bottom left: over the lower half of the wheel at the table, under Silas in the saloon. In the shop his side widens while he speaks.
  - The start screen shows the saloon with the game's name over the wall. No sign, no saloon name, no story text anywhere.
  - A phone held upright shows Silas's portrait in a brass ring and "Turn your phone sideways to play."
- 2026-12-22 Redesign review (main session). Gate rerun: 105 checks, 800 screens, golden unchanged. The ball's motion was measured in a real-time spin: 60 frames a second with no dropped frames, speed falling smoothly to rest. Wording pass taken: the chamber hint ends "Then the chamber turns and the next slot moves up to the top." (the tag no longer moves; the cylinder turns). "Score" beside the bar and "The shop" pass. Reviewer's flag, to watch in playtests: "Score" names both the bar's count and the number before Mult on the result line.
- open (from the redesign, for Triston): not yet seen on a real iPhone (the wheel and cylinder sizing need iOS 16 or later). With a full posse, "This spin can score" shows about two rows before it scrolls. A hint or walkthrough panel covers the lower half of the wheel at the table, and the cylinder on the scoring screen, until it's dismissed. No sound yet.

- 2026-12-22 Round two of the redesign: the shop, and a wide short screen (Triston, after seeing it on his iPhone in the Claude app: "we need to fix the shop layout... It's a long scrolling shop menu"). Calls made for Triston:
  - The shop is shelves, not a list. Each offer is a card on a shelf with a price tag: rarity, name, what it does. Main shelf across the top with New offers at its end; the chamber shelf and the bundles side by side under it. A bought card is stamped "Bought". A card you can't afford keeps its words and gets a dull tag. At 844x390 all seven offers show with no scrolling.
  - Card widths follow how much each card has to say. The type steps up a size or two whenever every card still shows all its words. The longest text (the Magnet modifier) is set a little smaller. A card that still can't show everything scrolls inside itself and shows a small arrow; in the measured shops that was about 2 cards in 126.
  - The top rail in the shop is: round, the round's pay (the paper slip), "Next target: N", cash. The "The shop" title is gone to make room.
  - Under Silas: your chamber (tap it to open it), with "Your pouch" and "Your wheel" buttons under it, and the boss warning on a paper note beside them. They are hidden while Silas's panel is up, and dimmed while you are buying.
  - Along the bottom: your posse (five places; the empty ones carry "Your posse · N of M" and the hint) and Start round. With one place left the hint is dropped and only the count shows.
  - Buying that needs a pick, your chamber, your pouch and your wheel each take the whole right side, with one button back ("Back to the shelves", Cancel or Change pick). There is no Start round on those. A Posseman's card takes only the shelves' place, so the posse row and Start round stay.
  - Buying a modifier straight off the shelf shows what it does beside the cylinder while you pick the slot.
  - The stage now goes up to 1200 wide (it was 960). The saloon wall, back bar, boards and felt are drawn that wide; Silas has not moved. On a stage 1000 or wider the right side of every screen is set in larger type rather than stretched: the rail, the table's slate and hand, the tally, the floor's bill, the start and end screens, and the shop's cards, posters and panels. The table's outcomes go on one line each there, so four show instead of two.
  - At 640x360 the shop still scrolls (the cards wrap, and the posse and Start round take two rows). Every other size checked fits.
  - Wording: added "Back to the shelves"; "Your pouch" and "Your wheel" are now buttons; "The shop" title removed. The removing-a-chip hint now starts "Tap Your pouch, then Remove 1 to take a chip out" because Remove 1 sits inside Your pouch. No rule, number or save change; `golden.txt` identical.
  - The page asks to run full screen when added to a phone's home screen (two meta tags).
- 2026-12-22 Round two review (main session). My calls:
  - The removing-a-chip hint now reads "To remove a chip for $1, tap Your pouch, then Remove 1. Your pouch can't go below 5 chips." The wording reviewer's sentence: goal first, so the two button names stand apart. "Back to the shelves" passed review.
  - On a wide stage the four characters on the start screen sit two by two, so all show without scrolling (the larger type had pushed two of them off the screen on Triston's phone size).
  - What the walkthrough dims, and the area under Silas while you buy, is now darkened and not made see-through. See-through cards let the bottles behind show through the words.
  - Typefaces: tried eight western faces on the real screens. Set everywhere, the ornate ones (Sancreek, Rye, Smokum) are hard to read at 12 to 15px. Set only on titles, big gold buttons, character names and card names they read fine. Not changed; sent Triston a side-by-side (current, Sancreek, Rye) to choose from. Rye is the face the first game used.
- 2026-12-22 Typeface: Triston picked option C. Rye is set on titles, the big gold buttons, character names and card names only (`--sign`). Numbers, labels and other buttons stay in Alfa Slab One.
- 2026-12-22 Round three: Triston said "Fix all of them" to the list of what still looked off. My calls:
  - Under Silas in the shop: the cylinder sits beside the boss note, and "Your chamber", "Your pouch" and "Your wheel" are three buttons in one row under them. The cylinder no longer carries its own caption. Everything now sits on the felt, off Silas's chest (a long boss note can still reach his arm).
  - A Posseman's card in the shop is a poster the size of its words, in the middle of the space, with the bar showing around it. It no longer stretches to fill the panel.
  - Your wheel, when it has no bonus pockets to list, sits in the middle of its panel with the title and the way back in the top corners.
  - A Posseman whose name is one word of 11 letters or more (Cartographer, Moneylender) has it set at 10px and a touch narrower on its poster, so the word stays whole.
  - A big screen gets a bigger stage, not bigger words. Before, a laptop at 1920 by 1080 showed the 640 by 360 stage at three times its size, with the small-screen shop that scrolls. Now any screen that could show the stage at over 1.5 times its size shows a larger stage up to 1200 by 480 (1920 by 1080 gets 853 by 480). Phones are not changed.
- 2026-12-22 A Posseman that names a combo says what the combo is in brackets (Triston, on the Cartographer's card: "Need to put in there what a cross is in parenthesis"). Matchmaker: "+3 Mult for each Pair (an Even Money chip and a Dozen chip that both hit)." Cartographer: "+3 Mult for each Cross (a Dozen chip and a Column chip that both hit)." Hoarder: "A Stack (normally 3 chips on a bet that hits) needs only 2 chips." My call: all three, not only the Cartographer, since they have the same gap. The words in the brackets are built from `CFG.combos` (`comboWhat`), and are the wording reviewer's.
- 2026-12-22 Triston: "Keep SE scrolling". On a 640 by 360 stage (iPhone SE or 8) the shop's shelves scroll, with the posse and Start round fixed under them. No smaller words there, and Silas stays beside the shelves.
- 2026-12-22 Triston: "Add the Your posse title back when the posse is full". It is a small brass tag ("Your posse · 5 of 5") on the top edge of the posse row, to the right of the chamber shelf's label. My call: a tag, not a strip under the posters. The strip took 15px from the shelves, and in 48 measured shops the cards that had to scroll inside themselves went from 19 in 336 to 90 in 336. The tag takes no height. On a 640 by 360 stage, where the shelves scroll anyway, it sits under the posters.
- 2026-12-22 Round four: shop offers are small tiles, and a tile's description shows when you tap it (Triston: "Why not have the descriptions for the items be behind a menu that pops up when you click the tile? That would help a lot"). This replaces "Keep SE scrolling": no stage scrolls the shelves now. Calls made for Triston:
  - A tile shows the rarity color (a strip along its top), the name and a price tag. A bundle is a parcel in striped wrapping paper with "Open · $N" on its tag. A bought tile is greyed and stamped "Bought". A tile you can't take (no cash, no room) keeps its look and gets a dull tag.
  - Tapping a tile lays its card on the counter, the felt between the shelves and your posse. The card has the rarity, the name, the kind line if any, what it does, and one gold button: "Hire · $N" for a Posseman, "Buy · $N" for anything else, "Open · $N" for a bundle. The tile stays lit with a white ring while its card is up. Tap another tile and the card switches; tap the same tile, the × on the card, or anything else on the screen, and it is put away.
  - It is a card on the counter and not a pop-up over the shelves, so it never covers a tile, the posse, cash or Start round. Nothing moves when it opens.
  - Where it sits: under the shelves on most stages (a strip with the words on the left and the button on the right). On a wide, short phone (the 1100 by 360 stage) the shelves take the left and the counter the right, the tiles stand about twice as tall, and the card is a poster like a Posseman's.
  - When you can't take it the button is greyed and the reason is on the card in red: "You need $N more.", "Your posse is full. Sell a Posseman to hire another.", "Every slot in your chamber is full.", or for a bundle "You pick 2 from this bundle, but your chamber only has room for 1 more." No room is said before no cash, because cash would not fix it.
  - Buying is two taps: the tile, then the card's button. After that the picking steps are as they were. Cancel on a picking step comes back to the shelves with that card still on the counter. A bought tile still opens its card (stamped "Bought", no button) so you can read what you took.
  - How a first-time player learns that tiles open: the empty counter says "Tap anything on a shelf to see what it does.", and the walkthrough's step 7 has you tap Red Bandana and then "Hire · $4". No extra hint: the line is where the card will appear, and it is back every time the counter is empty.
  - Type. Tile names are Rye at 13.5px on an 844 by 390 phone, 18px on the 1100 by 360 stage, 15px on a laptop or tablet; on a 640 by 360 stage they are the text face at 11.5px (Rye is too hard to read that small). A name that would not fit its tile steps down a size at a time, never under 11px. The card is 13 to 14.5px on phones, 17px on the wide stage, 16px on a laptop; a card with more to say than fits steps down the same way (the longest, the Magnet modifier with a full chamber, is 11px on a 640 by 360 stage).
  - On a 640 by 360 stage the posse and Start round are one row again (Start round is narrower there), which gives the counter its room. A Posseman's name too wide for its small poster there is squeezed a little, not broken across lines.
  - Silas's panel on a wide stage is set large; if its words would not fit it now steps down in size until they do, so the last line (what to tap) is never cut off. Four walkthrough steps were cut off by a few pixels on the 1100 and 1200 wide stages before this.
  - Measured (48 shops a size with a full posse, every tile opened, 336 cards; then every Posseman and modifier put on the shelf in turn with a full posse and a full chamber, 62 cards): shelves that scroll 0, cards that scroll inside themselves 0, at 640x360, 844x390, 1100x360, 1200x360, the 853x480 stage (a 1280x720 or 1920x1080 screen) and the 691x480 stage (a tablet on its side, 1180x820).
  - Words added or changed (all past the wording reviewer, which changed one: the second cue was "Now tap Hire · $4." and is now "Now tap Hire.", to match "Now tap Spin."): "Tap anything on a shelf to see what it does."; "Hire · $N", "Buy · $N", "Open · $N" on the card's button; "You need $N more."; "Every slot in your chamber is full."; "You pick N from this bundle, but your chamber only has room for M more."; the walkthrough cue "Tap $4 to hire Red Bandana." is now two cues, "Tap Red Bandana on the main shelf." then "Now tap Hire."; a "×" on the card closes it. Silas's lines are unchanged. No rule, number or save change; `golden.txt` identical.
- 2026-12-22, Triston, from his iPhone: "When I add it to my Home Screen part of it is cut off" (the top 10px gone, a black strip at the bottom, the stage under the notch).
  - Cause: the stage is fitted to `#fit`, the screen less the notch margins. A page opened from the Home Screen gets those margins after it has loaded and no resize is sent, so the stage stayed fitted to the whole screen. Reproduced in Chromium by changing `#fit`'s margins after load: the stage sat at y -10 to 383 in a 372-tall frame.
  - Fix: a ResizeObserver on `#fit` fits the stage again whenever the frame changes size, and it is fitted again shortly after the phone is turned. Checked the same way: the stage now matches the frame. Not yet confirmed on his phone.
  - Triston also said the GitHub link "won't let me go landscape", then "I'm not saying I want it playable when it won't rotate, just disregard that". A stage drawn a quarter turn round for an upright phone was built and thrown away. Held upright, the page still asks for the phone to be turned.
- 2026-12-22, Triston: "I want the wheel to spin just a bit more it's not enough right now and then the scoring screen is perfect it just goes too fast".
  - The numbers are now in `CFG.pace` (no rule reads them). Calls made (Claude), for Triston to tune:
    - Spin: the first ball settles at 3.6s (was 2.4s) after 3.2 times round (was 2), and the wheel turns twice (was once). A one-ball spin is about 5.0s from tap to scoring (was 3.9s).
    - Scoring: a step is held 560ms at most (was 330ms) and 200ms at least (was 110ms), and a long tally aims at 6.5s (was 3.3s). An 8-step tally takes 4.4s (was 2.4s). A tap still ends it at once.
  - No rule, word or save change; `golden.txt` and `page_ref.txt` identical.
- 2026-12-22, Triston, playing from his Home Screen (Chrome on an iPhone): "Can't click the got it button, doesn't do anything", then "I couldn't do anything actually", then after leaving the app and coming back the stage was drawn too big, cut off top and bottom.
  - Not reproduced: the same state (a bundle open, the same hint) takes taps in Chromium, and no iPhone browser can be run here. No crash bar showed in his screenshots, so the page did not throw.
  - Best reading (Claude, unproven): he switches between the game and other apps, and an iPhone Home Screen app is handed stale screen sizes when it comes back, with no resize. The too-big stage is that for certain: a 640x480 stage fitted to a frame as tall as the phone held upright. Dead taps would be the same fault leaving the page scrolled, so taps land beside what is drawn.
  - Fix for what is known: the stage is fitted again when the page is shown, focused, turned or its view changes, four times over the next second, and the page is put back at its top. `html` and `body` are fixed so the page cannot scroll.
  - A fault finder, for when it happens again: tapping the build number on the start screen (or `?debug` in the address) shows a strip of what the browser says the screen is and a dot where it says each tap landed. It stays on until tapped off.
- 2026-12-22, Triston, three notes from play:
  - On a chip's card ("Pays 1 to 1: bet 10, win 10."): "You could just leave that as pays 1:1". Every chip's card now reads "Covers 18 numbers. Pays 1:1." Call (Claude, backed by the wording reviewer): every payout is written N:1 to match, so the hand shows "pays 2:1", the chip hints say "pays 11:1." and Wrangler reads "pay 3:1, not 2:1." (`say.odds`). The "bet 10, win 20" example is gone from all chips, not only Even Money.
  - "the description of the boss rule is a little long winded and it's not clear that's the boss rule it just reads as a long sentence randomly". The shop's note now has a red heading, "Boss rule" with "after 2 more rounds" under it ("next round", "after 1 more round"), a line, then the rule. The count sentence "The boss comes after 2 more rounds." is gone. The reviewer kept each rule's own sentence: none can be shorter without losing a fact.
  - "it isn't super clear that the shelves hold different things just by looking at it". Calls (Claude): the labels say what each shelf holds, "Main shelf: Possemen to hire", "Chamber shelf: modifiers", "Bundles: pay to open" (the reviewer's wording, kept under about 25 letters so they do not clip). A chamber modifier's tile is gunmetal like the chamber, so the three shelves are paper posters, steel and striped parcels.
  - Two things found on the way: "Your posse is full. Sell a Posseman to hire another." was cut off in the main shelf's label on three of four sizes, so it left the label (a Posseman's card still says it in red). On a wide stage the posse tag covered the chamber shelf's label, so there it sits at the right end of the row.
  - No rule, number or save change; `golden.txt` identical.
- 2026-12-23, Triston: "Can we make this one similar to the other one where it saves every action automatically and when you close and re open it takes you to a main menu and you can resume or start new from there".
  - Saving after every action was already so: every draw writes the run to the browser. What changed is where opening the page lands.
  - A run found saved now waits on the start screen. Under the character picker: "Saved run: The Sheriff, round 3 of 12, with $7.", a "New run" button and a big "Resume run" button. Resume picks the run up exactly where it was.
  - Calls (Claude): New run asks once before it replaces the saved run ("Sure? This erases your saved run", the same tap-twice as selling). How to play from this screen does not touch the saved run. A finished run still opens on its end screen, not the menu. There is no way back to the menu from inside a run other than closing the game.
  - Wording past the reviewer, which changed "cash $7" to "with $7" and "drops" to "erases". No rule, number or save format change; `golden.txt` identical.
- 2026-12-23, Triston, with a screenshot of a pocket bundle: "Look at the black text". A bonus pocket's kind line ("Mult pocket: +2 Mult when the ball lands there") was dark ink on its black strip.
  - Cause: the card's rule for small text (`.oc small`, `.ocard .ct>small`) out-ranked the kind's colour (`.k-mult`), on bundle pick cards and on the counter card. Fixed by giving the kind colour a rule that wins (`#app small.kd.k-*`). The strip is also as wide as its words now, not the whole card. Checked by reading the drawn colour before and after for Mult, Score and Cash.
  - A sweep of the other screens for text close in colour to what is behind it found one more: a combo's label on a spot button (orange "Stack" on the red spot was weakest). Call (Claude): combo labels on buttons get a dark edge; the combo colours are unchanged.
- 2026-12-23, Triston, from his iPhone (frame 734x372, stage 710x360), in a boss round with the "lock" rule, two Possemen, picking a spot for an Even Money chip with Charm: "You have to scroll to bet here." and "Also I'm not sure what chamber modifier is currently active". Round five of the redesign: the betting screen.
  - Measured first, at the last commit, over 103 betting states a size (every boss rule, 0 to 5 Possemen, the Sheriff's line, every chip type and ability, held and locked chips, a full chamber): the right column scrolled in about half the states on every 360-tall stage (worst 85 to 177px), the slate's heading or every row was cut, and while picking the first row of spots was off screen in 21 to 31 states a size. After: 0 of 103 at all seven sizes. The table is in `HANDOFF.md`.
  - The chamber (calls, Claude). A gunmetal strip now sits over the wheel on the betting screen and stays there while the ball rolls: a small cylinder, then "This spin: slot 1 · x3 Mult · +10 Score if any chip hits". An empty slot reads "This spin: slot 1 · x1 Mult · no modifiers". Under the flat boss rule it reads "x1 Mult (boss rule)". It is there while picking a spot too. Tapping it lays the whole chamber over the wheel (the cylinder, what each kind of modifier does, and the Sharpshooter's "tap a slot" when he can use it); any other tap puts it away. The words come from the engine (`slotNow`, `MODS.now`, `say.slotHead` and the rest).
  - The price: on a 360-tall stage the wheel is 266px, was 280 to 314. It is the same size while betting and while the ball rolls, so nothing jumps. A slot with two or three different kinds of modifier other than Mult makes the strip taller and the wheel smaller for that spin (down to 206px on the smallest stage).
  - The cylinder's tag reads "this spin" at the table (was "next", which is still what it reads in the shop and on the scoring screen, where it is the next one). The chamber hint follows: 'the slot tagged "this spin" fires'. The page-typed "Next slot: x1 Mult" caption is gone.
  - The big cylinder beside the slate shows only where there is room (a stage 440 tall and 760 wide or more) and while the chamber hint is up. On a phone the strip and its card do that job. The "what each modifier does" lines moved from the slate to the chamber's card.
  - The boss rule (calls, Claude): the "Boss rule" label sits on the rule's first line, not on a line of its own, and the rule is set a size smaller when the column is tight. The right column never scrolls now: the slate scrolls its own rows and a bet with many spots scrolls its own spots. In the tightest picking cases on a 640 or 710 wide stage the rule folds to two lines with "more"; a tap lays the whole rule over the wheel. No rule sentence was changed. A shorter lock rule is proposed, not built: "If the ball lands on a zero you have no chip on, your chips stay on the table next spin. They fill your 3 places and score nothing."
  - While picking a spot on a phone the posse row is put away when the spots need the room (it is back the moment the chip is placed). A Posseman's card, the whole chamber and a folded rule open over the wheel, above Silas's panel, so none of them pushes the column down.
  - On a wide, short stage (1100 and 1200) in a boss round the posse and the rule sit beside the slate or the spots, and the larger type steps down toward the stage's own size when the spots would not fit.
  - Found on the way: with 6 chips in hand (the Quickhand) on a phone the hand took two tall rows and left the slate 88px. The hand now sets two rows of short cards with the chip in the card's corner, and Spin is narrower beside it.
  - New words, not yet past the wording reviewer: "This spin: slot N", "xN Mult", "xN Mult (boss rule)", "no modifiers", "this spin" (the tag), "more", and what a modifier on the live slot does: "+N Score if any chip hits", "+$N if any chip hits", "the ball rolls again if no chip hits" (with ", up to N more times"), "the ball is twice as likely to land on your chips" ("three times" for two). The chamber hint's tag changed from "next" to "this spin".
  - No rule, number or save format change; `golden.txt` identical. Build `d464eca`. Only looked at in Chromium.
- 2026-12-23 Round five review (main session). Gate rerun by me. The new words went past the wording reviewer:
  - Changed: two or more Bounces read "the ball rolls again, up to 2 times" (was "up to 2 more times", which can be heard as 3), on the strip and on the card. The chamber hint says the slot "marked" (was "tagged") and "moves to the top".
  - Not built, Triston's call: a shorter lock rule. The designer's version was wrong with fewer than 3 chips down. The reviewer's: "If the ball lands on a zero you have no chip on, your chips stay locked on the table next spin. They count toward your 3 chips and score nothing." It saves 7 letters, so it is left as it was.
  - Flagged, Triston's call: the Magnet's "twice as likely to land on your chips" is true for each pocket, not for the whole bet (Red goes from 47% to about 64%). The % on each spot shows the true number. The card and the hint have said this since the Magnet was written.
  - Found on the way (Claude): a Posseman's long name was cut off or broken mid-word on its tile at the table ("Cartographe", "Matchma ker") on phones. The squeeze-to-fit the shop's band already had now runs on every screen (`fitNames`).
- 2026-12-23, Triston, after a good run on the GitHub copy that I could not see (only artifact play reaches the database): "Add Copy run", then "But ensure we take it out before deploying. Like to the public on itch or steam".
  - Copy run (end-of-run screen) and Copy last run (start screen, under How to play) put the run on the clipboard as the same row the artifact's database gets (`runRow`). He pastes it in a message. The last run with at least one spin is kept on the phone (`rb-last`), so starting a new run does not lose it until that run spins.
  - Both sit behind `CFG.playtest`. Set it to false for a public release and they are gone; nothing else reads it. HANDOFF.md lists it under "Before a public release".
  - Caught by the wording reviewer before it shipped: the new "Copied" label was first written as `say.copied`, a name already taken by a Posseman's "Copying <name>" row, and silently replaced it. Renamed `say.copyDone`. New test: no `say` entry is written twice.
  - Call (Claude): the fault finder (tap the build number) is not behind the switch. It shows nothing unless asked for. Triston's call whether it ships.
- 2026-12-23 Money, bosses and the length of a run (Triston). He sent a review from another Claude that played a run and ran bots, and said: "I've been feeling like you get too much money for a minute and I think this confirms. I'm comfortable changing money and boss at the same time."
  - I pitched $4 round pay and one new boss. He answered: "Build both, but I want a run to consist of all the boss types before it's considered a win. And the main shelf not having anything to offer is a ding on our depth of possemen and lack of difficulty increase over time where you'd need rarer, more powerful, and more unique members. If needing chamber, chip, and table mods isn't necessary then we're not making it scale enough in my opinion." Then: "I want the final boss to be unique and difficult and always be the same every run", and "It should be built to counter every play style so there's not 1 right way to play".
  - His picks, from options: a floor is 2 rounds then a boss (not 3, not 1). The final boss is "Every rule, in turn" (over: one system off each spin; it reads your build; your habits pay half).
  - Built:
    - Round pay $4, was $6 (`CFG.cash.perRound`). Spare-spin pay is still $1.
    - A seventh boss rule, `repeat`: chips on a spot you bet on last spin win half. The run keeps last spin's spots in `R.prev`, cleared each round, so the first spin is free. A spot that would be halved says "bet last spin" and shows the halved win.
    - A run is 8 floors of 2 rounds and a boss: 24 rounds, was 12. Floors 1 to 7 meet all seven boss rules, shuffled (`bossOrder`). Floor 8's boss is `final`: spin N of its round is under the rule of floor N's boss (`bossTurn`; `bossNow` returns that rule, so scoring, odds, the preview and the log all follow it). The table shows "Final boss · spin 3 of 7" and that spin's rule; a tap lists all seven with the current one lit.
    - New targets (below). `SAVE_V` is 10: a run saved before this cannot be continued, and the start screen says so.
  - My calls, his to overrule:
    - The final boss has a floor of its own, the same shape as the others (2 rounds, then it), not a lone extra round.
    - The flat boss's rule lost "This round," because in the final round it holds for one spin.
    - Targets, from bot reads only, placeholders until he plays: 60, 90, 150 / 200, 260, 360 / 420, 500, 650 / 720, 820, 1,000 / 1,080, 1,200, 1,450 / 1,600, 1,800, 2,200 / 2,450, 2,750, 3,400 / 3,800, 4,300, 9,000. The first two rounds are as before. The final boss was tried at 7,500 (93% of careful runs that reached it beat it) and set to 9,000 (82%).
    - Not touched: the Hard, Harder and Hardest multipliers (now applied to bigger targets), and the unlock goals (a run now has 8 bosses, so "beat N bosses" goals come sooner).
    - Silas has two more temporary lines (`boss-repeat`, `boss-final`). His to rewrite.
  - Bot reads on these targets (Sheriff, Normal, 80 to 100 runs each, rough):
    - Careful play that builds everything, all unlocked: wins about 15%. A first-run profile: 2 to 3%.
    - Possemen only, no chamber, chips or pockets: 4%. The same Dozen bet every spin: 1%.
    - Runs end all along the way, not at one wall. Bosses on floors 4 and 5 are the steepest steps.
    - With $4 pay the posse fills around round 9 or 10 of 24. It was round 4 or 5 of 12.
  - What the bots showed about scaling, for his next call: the chamber is full (18 modifiers) and the posse is full by about round 10. After that a build only grows by swapping in rarer Possemen (about 1 rare at round 11, 4 by round 22, all unlocked) and by bonus pockets (about 6 by the end). A first-run profile has few rares to find and stalls around floor 6. So the back half of a run rests on rarity alone. Options not built: rarer Possemen show more often on later floors; the chamber takes more modifiers on later floors; more ways to spend on the wheel and the pouch.
  - Wording reviewer: three changes taken (the two rule sentences and "The final boss is the same every run."). It also caught a kept chip showing its full win under the new rule; fixed.
- 2026-12-23 The unlock ladder (Triston): "I want your first playthrough to stall and then each playthrough unlocks more and more and allows you to go further and further and then rinse and repeat for the harder difficulties." I pitched a longer ladder and a batch for each difficulty; he said: "Build the ladder and each difficulty its own batch and we need to decide how many items we will need overall and also what criteria each type of item needs and how many of them we need to get to that goal".
  - What was there: 40 unlocks sized for 12-round runs. Bot careers (a fresh profile played run after run by the careful bot): 27 of 40 open after one run, first win around run 4.
  - Built:
    - Goals re-sized for 24-round runs, from what a stalled run earns (about 15 rounds, 5 bosses, 27 spins hit, 21 combos). Normal's 31 goals now open over about 8 runs, 6 or 7 on the first run and 2 to 5 a run after.
    - A goal can count only runs on a harder challenge (`on`). Hard's batch: Stranger (clear 20 rounds on Hard or higher), Gold Rush (beat 10 bosses on Hard or higher), and the Quick Hand for winning on Hard. Harder's: Judge. Hardest's: Accountant. The legendaries used to open on the first win.
    - The start screen lists only the goals of challenges that are open.
    - Reset unlocks, a playtest button on the start screen (two taps), so he can play the ladder from the bottom. Off with `CFG.playtest`.
  - What the bots showed (careful bot, Normal, 80 runs for each set of unlocks):
    - A first-run profile wins 3%. Adding every common, uncommon, chip type, modifier and ability: still 3%. These are more to try, not more power.
    - Adding the rare Possemen: 15%. Adding only Snake Oil: 28%. Everything but Snake Oil: 11%. Snake Oil gains Mult with every purchase, and a run now has 23 shops.
    - With everything unlocked the bot wins 3% on Hard, about 5% on Harder and 0% on Hardest.
  - My calls, his to overrule: Snake Oil is the last goal on Normal's ladder, because it is the strongest; the order of the rest; which legendary sits in which batch; the goal numbers; hiding a locked challenge's goals; the Reset unlocks button.
  - On the new ladder, 24 bot careers of 14 runs: the first win on Normal comes at run 8 in the middle (2 at the soonest, 13 or later at the latest; 22 of 24 got one). 8 of those went on to win Hard. Runs do not get steadily further in between: the reach of a run swings between rounds 11 and 23 and a win comes when a strong build turns up.
  - Open, his call: how many items the ladder needs and of which types (the harder challenges have nearly nothing to climb with); Snake Oil; the multipliers of the harder challenges; the start screen's list is 22 goals long part way up.
- 2026-12-24 Three difficulties, and what an unlock is for (Triston): "I think uncommons should start tipping the scales for normal difficulty realistically. I also only want normal hard and harder for difficulty. Same amount of items. And when you say variety and power it seems like you're saying variety is only there for show because it doesn't really help out".
  - Built: Hardest is gone (`CFG.challenges` has three). Accountant moved into Harder's batch. A run saved on a level that is gone is refused like an old save.
  - Not built, waiting on him: what "Same amount of items" means (asked), and making uncommons tip Normal.
  - Measured for that (careful bot, first-run profile, Normal, 40 runs each, the run starts with the one Posseman already hired; rounds cleared of 24, wins):
    - Nobody: 11.6 rounds, 0%.
    - Rares: Twin Guns 21.9 (33%), Snake Oil 21.1 (85%), Bandleader 19.2 (23%), Outlaw 17.4, Preacher 15.7, Pit Boss 14.0, Powder 12.3, Rainmaker 11.6, Copycat 11.2.
    - Uncommons that help: Collector 15.4, Bounty 15.2, Gambler 14.7, Taxman 14.6, Moneylender 13.8, Drifter 13.8, Banker 13.4, Hoarder 13.3, Cartographer 13.2.
    - Uncommons within noise of nobody (about 1.5 rounds): Marksman 12.7, Gunsmith 12.7, Matchmaker 12.4, Scout 12.3, Horseshoe 12.0, Squatter 11.9, Doc 11.9, Wrangler 11.3.
    - Legendaries: Stranger 14.8, Judge 13.9, Accountant 13.4, Gold Rush 11.5.
    - Read with care: the bot spends all its cash (so Gold Rush shows nothing) and does not build around a Posseman. A low number means "the bot cannot use it", which is often but not always "it is weak".
- 2026-12-28 Snake Oil is capped (Triston: "Cap it"). He gives at most Mult x3 (`CFG.posse.snakeoil.max`); the number is my call.
  - Bot runs, first-run profile, the run starts with him hired, 40 runs: no cap 85% wins, x6 73%, x5 55%, x4 65%, x3 35%. The best other rare, Twin Guns, is 33%.
  - A first-run profile that can find him in the shop: 11% wins with the cap, 28% without, 3% with no Snake Oil.
- 2026-12-28 Uncommons that should tip Normal: drafts for Triston's OK, nothing changed (he said "sure" to drafting them).
  - Bot runs, first-run profile, the run starts with the one Posseman, 80 runs, rounds cleared of 24. Nobody: 12.3. The uncommons that already help sit at 13.2 to 15.4. Two runs of the same thing can differ by about 2 rounds.
  - Horseshoe: Mult x1.5 to x2 (12.0 to 15.2; x2.5 gives 15.9).
  - Doc: saves +10 to +25 (11.9 to 13.9; +50 gives 16.7).
  - Wrangler: 3:1 to 4:1 (11.3 to 14.7; 5:1 gave 12.7, which is noise).
  - Squatter: 1 chip stays to 2 (11.9 to 14.1).
  - The bot cannot judge these four:
    - Matchmaker: more Mult made the bot worse (+5 gives 8.8, +8 gives 7.3). Its estimate of a Pair bet matches the real scoring (checked), so it is not a scoring bug: the bot takes the bet with the highest average every spin, and a Pair hits about one spin in six, so it busts rounds a mixed bet would clear.
    - Marksman and Gunsmith: on a full profile, starting with either is no better than starting with nobody (14.1). The bot rarely holds the inside chips they need.
    - Scout: no number to turn.
- 2026-12-28 Four uncommon buffs applied (Triston: "Apply four buffs"): Horseshoe Mult x2, Doc saves +25 Score, Wrangler 4:1, Squatter keeps 2 chips. Numbers and bot results are in the entry above.
  - Open: Horseshoe (uncommon, x2 if any chip hits) now sits beside Preacher (rare, x2 if all chips hit). Preacher is unchanged; his call.
  - Open: Matchmaker, Marksman, Gunsmith and Scout, which the bot cannot judge.
  - After the buffs (careful bot, Normal, 80 runs): a first-run profile reaches the final boss in 15% of runs (9% before) and round 18 in 64% (46% before), and wins 4%. With every common and uncommon unlocked and no extra rares it wins 6% (3% before). So uncommons now carry a run further, and Normal's last floors still need a rare to win.
- 2026-12-28 Normal's last two floors lowered (Triston: "Lower last floors"), so a build with no rare can win. Floor 7 is 2,300, 2,500, 2,900 and floor 8 is 3,100, 3,450 and 5,500 for the final boss (were 2,450, 2,750, 3,400 and 3,800, 4,300, 9,000). The numbers are my call, from bot runs.
  - Careful bot, Normal, 100 runs each: every common and uncommon unlocked and no extra rares wins 15% (6% before). A first-run profile wins 10% (4%). Everything unlocked wins 14%. The same Dozen bet every spin wins 2%.
  - Tried on the way: a steeper set (6,000 final boss) left the no-rare build at 5%; a gentler one (5,000) put a first-run profile at 16%.
  - What this does not fix: a first-run profile and a fully unlocked one now win about as often. The eight uncommons open from the first run are the strong ones (Gambler, Moneylender, Drifter, Banker, and the four just buffed); the nine behind goals are three that help (Collector, Bounty Hunter, Tax Man) and six the bot cannot use. So unlocking adds little, and the first run does not stall for want of items. Open, his call: which uncommons a new profile starts with.
- 2026-12-28 Draft, not applied: which uncommons a new profile starts with (Triston picked "Swap starting uncommons"; I owe him the list before anything changes).
  - Start with (7): Drifter, Banker, Moneylender, Scout, Matchmaker, Cartographer, Hoarder. Today's eight are Gambler, Moneylender, Drifter, Banker, Horseshoe, Squatter, Doc, Wrangler.
  - Behind goals (10), weakest first: Doc (beat 2 bosses), Squatter (35 combos), Wrangler (score 3,000 in a spin), Gambler (80 combos), Tax Man (score 8,000 in a spin), Gunsmith (105 combos), Bounty Hunter (hit on 165 spins), Horseshoe (150 combos), Marksman (score 20,000 in a spin), Collector (175 combos). Marksman and Gunsmith cannot start open: the chips they need are locked on a first run.
  - Careful bot, Normal. A first run with the swap: wins 2%, reaches the final boss 4% (100 runs). Without it: 10% and about 20%.
  - Bot careers with the swap (16 careers, 12 runs): nobody wins run 1; 9 of 16 get a first win by run 12, most between runs 7 and 12. Without it (8 careers): 3 of 8 win on run 1.
- 2026-12-28 The swap of starting uncommons is applied as drafted above (Triston: "Apply the swap"). 40 unlocks. Open, if it plays too slow: move Bounty Hunter and Collector a few runs earlier.
- 2026-12-28 The studio. Triston: "I want to set us up like an actual game studio, where I can assign 'employees' to specific tasks ... so we can have the same workflows ran for every task", and "ensure that they write down all of their notes as a normal employee would that way it's always referenced for memory".
  - Roles: producer (the main session), balance designer, engineer, UI designer, QA tester, wording reviewer. Job descriptions in `/.claude/agents/`. The workflow is the `studio-task` skill; shipping is the `ship` skill. The handbook is `studio/README.md`.
  - Notebooks: one per role in `studio/notes/`. Read before work, written before reporting, committed with the task. The producer does not accept work without the entry.
  - The measuring scripts moved from a temporary folder into `tools/`.
  - My calls, his to overrule: no art role and no story role; the older rule "one AI agent at a time" now reads as one role editing the game at a time; small fixes he names exactly skip the pipeline but never the ship checks; the notebooks were seeded by me from the work so far.
- 2026-12-28 QA on the swap of starting uncommons (the studio's first run through a role). Found: an existing profile loses Gambler, Horseshoe, Squatter, Wrangler, and Doc if it has beaten fewer than 2 bosses, unless its counts already meet the new goals. They were open from the start, so no profile had them recorded as unlocked. Nothing on screen says so. I had told Triston the opposite ("keep what they already unlocked"); corrected. Open, his call: give them back to profiles made before the swap, or leave it for the playtest.
  - Also found, older than the swap: Reset unlocks leaves a saved run alone (Resume still offers everything, because a run takes its list of unlocks when it starts); the goal list is two to three screens down the start screen.
  - Passed: no locked uncommon in about 1,300 shop reads on a new profile, goals unlock the right Posseman, save and reload, an old saved run loads, the four buffed cards state the new numbers, Reset unlocks asks first. Not checked: a real iPhone, Hard and Harder on the page, the six highest goals by real play.
- 2026-12-29 Older profiles stay as they are after the swap (Triston: "Leave profiles alone"). A profile made before 2026-12-28 gets Gambler, Horseshoe, Squatter, Wrangler and Doc back when its totals meet the new goals, like any other. No code change.
- 2026-12-29 The bar for an itch listing is agreed (Triston: "I also think now is a good time to decide at what point this game is ready for an itch listing"; then "Sounds good" and "we can use that bar"). A free, in-development browser listing once six things are true; the list is in `HANDOFF.md`, "The bar for an itch listing". I proposed the six.
- 2026-12-29 Asked for, not yet designed (Triston): "I also want to ensure the tutorial goes over everything, that way there's no residual text boxes getting in the way of the actual game when you get there. I also want it so the tutorial feeds into a real run, not just be a standalone thing". Pitch owed before anything is built.
- 2026-12-29 The tutorial becomes the guided first floor of a real run, and hints in a run go away. Triston, after the pitch: "I want the chip types and abilities to be in there before the listing, the boss rules don't all need to be in the tutorial, jsut boss rules as a general thing." The plan and the beats are in `TUTORIAL.md`, "The plan from 2026-12-29". Building.
  - My calls, his to overrule: I took his answer as the go-ahead. Chip types and abilities are taught hands-on with one of each (from guided bundles) plus one card that shows the whole set, with locked ones marked, so every type and ability is in the tutorial without a lesson each. The Sheriff's first-spin Mult is how Mult is first taught, so no rule is switched off for the tutorial. Removing a chip is shown, not forced. Skip means no hints at all (reverses the skip hints of 2026-12-21). A tutorial run is logged and counts toward unlocks. Silas's new lines are my stand-ins.
- 2026-12-29 Tutorial beat 19: a tutorial run starts with one extra chip in the pouch and the player removes it in the second shop (Triston: "In the tutorial give an extra chip in the bag and have the player remove it"). This replaces my call that removing was shown, not forced. My calls: the extra chip is one more Even Money chip unless the engineer finds a reason for another; removing costs the normal $1 and the tutorial makes sure the cash covers it.
- 2026-12-29 A readability pass on the code is part of the itch bar, item 7 (Triston: "Add the pass before the listing because anyone who plays on itch can see the code right? I don't want messy code for people to see that I clearly didn't pay attention to product quality"; and earlier, "part of the whole plan for hiring contractors is that they can look at the code and work from there"). It runs straight after the tutorial build lands. What it covers is in `HANDOFF.md`. I had told him the tidy-up was already planned; only the module split was.
  - Open, his call: the GitHub repo is public, so the source, the decisions log and the studio notebooks are already visible to anyone. And whether the page that ships on itch is the readable source or a minified copy of it (the usual practice for web games).
- 2026-12-29 The GitHub repo stays public (Triston: "Keep it public"). Revisit when the itch page exists, since itch could host the game then. Still open: whether itch gets the readable page or a minified copy.
- 2026-12-29 Triston asked how confident I am that this code base could teach him enough to read code and "speak intelligently to it", and whether it would help with C#. My answer: very confident for reading; it is JavaScript, not Java; about two thirds of what he would learn carries to C# (the ideas and the look), and types, classes and a build step are new there. The code is sound in structure but cramped in style, which is my doing. Lessons and his progress would have to be written into the repo. Nothing scheduled.
- 2026-12-29 The tutorial rebuild, as built and tested (the studio's first full run of the workflow: engineer, QA, wording, engineer, QA, engineer). 19 steps; the list is in `TUTORIAL.md`.
  - Changed from the plan, my calls, his to overrule: the zero comes before the Stack and the Stack ends round 2 (a Stack that hits always clears it), so round 2 has no free spins; the guided modifier is the Cash one (Mult or Score cleared round 2 on its first spin); the cash step folded into the pay step (20 steps became 19); the tutorial run always plays the Sheriff and skips the floor 1 bill; "Skip the rest" asks "Sure?" and a skipped run gets the extra chip taken back free; "draw 5, place up to 3" is taught at step 6; a 400ms guard stops a double tap skipping a step.
  - The wording reviewer rewrote about 20 lines and I took all of them. The patterns: words used before they were explained ("boss rule" at step 4, "slot" and "fires" a step early, "floor" on the offer), lines too long for the panel, "Unlocked by playing" reading as already unlocked (now "Locked. Play to unlock."), "kind of chip" against "chip type" (now "chip type" everywhere). The shared zero line now explains a Straight in brackets.
  - QA found 8 defects in the first build and 4 in the fixes; all fixed. On the smaller phones (640 and 734 wide) the cylinder is not kept in view on the spin after the chamber step, because it squeezed the table; it is kept at 844 wide and up. Worst of them: the tutorial opened the pouch for the player so never showed where it is; a skipped run kept the extra chip; the old-run notice was unreadable.
  - Consequences: the save version is 11, so a run saved before this is refused once, with a note. Profiles keep their unlocks.
  - Open for Triston: three things the old hints said that nothing says now (rarer things show up less often and rarer Possemen cost more; your next run starts over from round 1; the rule for harder difficulties). Silas's 14 stand-in lines. `WORDING.md` names an ability chip "Dozen chip (Charm ability)" while the game shows "Dozen chip with Charm".
  - Left in, flagged to Triston (QA's last pass): a saved tutorial state damaged by hand in a few particular ways shows Silas's panel with nothing to tap until Skip the rest is tapped (no build writes such a state, and Skip always gets out); on the start screen, tapping a locked character leaves How to play's "Sure?" up.
  - Shipped as build c15d4ab: 113 tests, 3,249 screens identical, fit check 183 states at seven sizes with 0 failures.
  - Not checked: a real iPhone.
- 2026-12-29 The readability pass starts (Triston: "Start readability pass"). It is an overhaul under `ARCHITECTURE.md`: no play change, each step proven and shipped on its own. The order is my call, his to overrule:
  1. Split `page.html` into its three languages (the page shell, the styles, the screen code). Proof: the built page is byte for byte the same.
  2. A standard formatter (Prettier) over all of the code. Proof: tests pass, the golden run and every screen's text are identical, and screenshots before and after match.
  3. Spell out the short names.
  4. Split the rules file into modules (`ARCHITECTURE.md` step 12). How (plain files joined in order, or standard modules with a bundler) is decided after the engineer has assessed both; contractors will expect standard modules.
  5. A guide for someone new to the code.
  - Flagged: the overhaul procedure says he plays the last feature build first. He chose to start before playing the new tutorial. Anything he wants changed in it goes in between steps, never inside one.
- 2026-12-29 Readability pass, steps 1 and 2, shipped as two commits (4740219, e22cf7d). No play change.
  - Step 1: `page.html` is now the shell, `page.css` the styles and `page.js` the screen code. The built page was byte for byte the same (build c15d4ab).
  - Step 2: Prettier 3.10.3 (single quotes, lines up to 100) over every script, the styles and the shell. Build 10efd7c. Lines over 200 characters: screen code 267 to 23, rules 61 to 7, tests 185 to 0. What is still long is comments and drawing strings.
  - Proof: 113 tests; golden run and all 3,249 screens' text identical with nothing re-saved; fit check 0 failures; the engineer's 299 screenshots at 734x372 pixel-identical; QA's own side-by-side of about 2,250 steps at five sizes (pixels, every element's box and styles, text, storage, the live run), saves swapped both ways 26 times. QA: identical for a player.
  - Known and accepted: two checks in `test.js` that matched screen code as a tight string now allow spacing. The shell has white space between tags that it did not have; identical in Chromium, not seen in Safari (no WebKit here). The built page is 57 KB larger; a minified copy for itch is still an open call.
  - Formatting now needs `npm install` in `wheel/` (one dev tool). The game still builds and tests with plain node. `ship` runs `npm run format:check` first.
  - Step 4, the engineer's assessment, for Triston: standard modules with a bundler are what contractors expect and what makes editor and linter tools work; the cost is that proof is by behaviour only, and the screen code has 47 shared variables to gather into one object first. Plain files joined in order are near zero risk and provably identical, but a linter cannot check names across them. The engineer recommends modules, rules file first. Not decided.
- 2026-12-29 Readability pass, step 4: the code is split into standard modules with a bundler (Triston: "Use standard modules"), rules file first; the screen code after its shared state is gathered into one object. Step 3 (names) still comes first.
- 2026-12-29 Triston asked to see the code for a wheel spin. Shown from `spin` in `src/engine.js`, with a plain reading. First look at the code for him; no lesson plan yet.
- 2026-12-29 Readability pass, step 3, shipped as three commits (ec1d263 rules, 5aaeab3 screen code, 1241a82 tests, bots and tools). Triston: "Start step 3". No play change. Build c2a4e63.
  - About 2,600 local names spelled out in the game's own words (`R` run, `P` profile, `res` result, `me` posseman, `n` ballCount). The table of old and new names is under "Names" in `src/README.md`.
  - Not renamed, on purpose: every field of a saved run and profile, `CFG` keys, log keys, storage keys, `data-a` values, the engine's exported functions, `RB`. `SAVE_V` stays 11. About 150 short CSS class names (`.sil`, `.cyl`, `.pm`...) are left: the page check, the fit tools and QA's scripts find elements by them. A later step if he wants it.
  - Proof: 113 tests; golden run and all 3,249 screens' text identical with nothing re-saved; fit check 0 failures. QA paired every variable in the old and new built pages one to one (2,327 variables, 1,431 renamed) with every field name and string equal, then played both side by side for 6,567 steps at four sizes through all seven boss rules, the final boss, two wins, all 56 Possemen, every modifier and ability, and every button: pixels, layout, storage, 397 log rows and 20 clipboard copies identical; no page errors.
  - Not reached: Hard; a save from a truly old build; motion on with real timers; Safari and a real iPhone.
  - Calls made without him: a table's row is `<thing>Entry` and the bare word is its id; older docs (the architecture review, past handoff sections) keep the short names and point at the table.
  - For step 4: pagecheck, the fit tools and QA's scripts read the page's top-level variables by name, and some tests search source text. Modules will break both, so they are part of that step.
- 2026-12-29 Triston: "I see okay go ahead and finish all the steps". Steps 4 and 5 of the readability pass run to the end without a stop between them. Each part is still proven, QA'd and shipped on its own. The order, my call:
  - 4a. The rules file becomes standard modules (import and export), one file per topic, joined into the one page by a pinned bundler (esbuild). The screen code does not change in this part.
  - 4b. The screen code's shared variables are gathered into one state object. No modules yet.
  - 4c. The screen code becomes modules, one file per screen or job, importing the rules.
  - 5. The guide for someone new to the code.
  - Flagged for him: from 4a on, building the page needs `npm install` once (the bundler), where it needed nothing before. Tests and bots still read the source directly. The built page stays readable, not minified; a minified copy for itch is still his call.
- 2026-12-29 Readability pass, step 4a, shipped (402f619, a21deae, a390c0d, aa139c3). No play change. Build b35d844.
  - The rules are 19 ES modules in `src/engine/` (config, basics, profile, run, bets, landing, abilities, bosses, characters, posse, chamber, placing, combos, scoring, spin, shop, words, lessons, tutorial). `src/engine.js` is the front door: the same 115 exports in the same order. Each module is one unbroken slice of the old file; 175 of 178 declarations are identical and three differ in comment lines only.
  - esbuild 0.28.2, pinned, joins them into the one page: readable, not minified. Every script in the package is an ES module (one rule, not two).
  - Proof: 113 tests; golden run and 3,249 screens' text identical, nothing re-saved; fit check 0 failures; 561 screenshots identical. QA: the rules compared as a program (same trees and bindings), every exported value deep-compared (1,835 values), each of the 19 files imported first in a fresh process and 18 shuffled orders, then 4,212 side-by-side steps at four sizes with storage, the live run, 326 log rows and 101 save swaps identical. Verdict: identical.
  - Calls made without him: building needs `npm ci` once (the bundler); node 22.18 or newer; the tutorial is two files (`lessons`, `tutorial`) to stay under about 600 lines each.
  - Known, for him: the bundler drops most comments from the built page, so the page a player's browser gets is clean code without the explanations; the commented source is on GitHub. Bears on the open call about what itch gets.
  - Left for 4b: before `npm ci`, `node test.js` fails with a stack trace and no pass count; a newcomer would read it as broken tests. QA never reached five button names (`act`, `boss`, `back`, `movecancel`, `orow`); the next QA pass must.
- 2026-12-30 Readability pass, step 4b, shipped (eccd110, 2b73728, 29b9532). No play change. Build bafa629.
  - The screen code's 47 shared variables are fields of one object, `state`, listed once at the top of `page.js` in seven groups (the game's data; open or picked; tapped once; playing and timers; last draw; stage; fault finder). 665 reads and writes go through it.
  - `window.wheelTools` is the one door for tools and testers: copies of the run and the profile, the stage size, the rules, and one write, `useProfile`, which the page check needs. QA: it allows nothing a player could not already do by editing storage. My call to keep it in every build; his to overrule.
  - A fresh copy without the install now says so in one line when the tests run, with the pass count.
  - One new test (114 now): fails on a loose top-level `let`, or a `state` field that is undeclared or unused.
  - Proof: tests; golden run and 3,249 screens' text identical; fit check 0 failures; 983 screenshots identical. QA: all 665 uses in the same place with nothing else changed, then 5,031 side-by-side taps at three sizes, 129 save swaps, 373 log rows, and real-timer play with taps and reloads mid-roll and mid-tally, rotation and resize. All 41 buttons reached, including the five missed before. Verdict: identical.
  - Not reached: Hard; a truly old save; the portrait notice on a touch phone; Safari and a real iPhone.
  - Found, older, on both builds: a save damaged by hand so it has no pouch throws on Resume. No build writes one. Listed under rough edges.
- 2026-12-30 Readability pass, step 4c, shipped (da1aeac, 917966a, 04ea0bc, c90471f, 6809ffa, 240a0cd, d33adca). No play change. Build e055a95.
  - The screen code is 16 ES modules: `src/page.js` (164 lines, everything that runs when the page opens, in order) and 15 files in `src/screen/`, one per screen or job (state, saving, pieces, cylinder, wheel, saloon, betting, shopping, result, roll, screens, guide, stage, render, taps). The longest is 593 lines; the one file before was 4,578.
  - The page has one script, bundled from `page.js`. No name of the code is a global any more: the global `RB` is gone (nothing read it), and `window.wheelTools` is the only thing the page puts on `window`.
  - Moved, not rewritten: 124 of 129 declarations identical, 3 differ in comments only, 2 removed (`plus` and `capitalize`, unused, in their own commit). The 21 statements that run at load are the same code in the same order. The tap handler got a name, `handleTap`.
  - Proof: 114 tests; golden run and 3,249 screens' text identical, nothing re-saved; fit check 0 failures; 983 screenshots at two sizes identical. QA: every name each file uses is declared, imported or a real browser global (188 imports, none unused); start-up traced in 54 cases, same in order; 68 runs and 6,100 side-by-side steps at three sizes with pixels, text, storage, 424 log rows and 145 save swaps identical; real timers with taps, reloads, rotation and resize on every named timing path. All 41 buttons, and Hard and Harder for the first time in the pass. Three planted faults caught. Verdict: identical.
  - Not reached: pixels with motion on; a save from a truly old build; the portrait notice on a touch phone; Safari and a real iPhone.
  - Calls made without him: `RB` removed; `page.html` has one join line for the script; `pickOk` sits in `cylinder.js` to avoid a second import circle.
  - QA found a hole in the gate: with one import deleted, the build, the tests and the page check all pass, and the page throws when that button is tapped. Modules make this mistake easy. Fixed next (the lint entry below).
- 2026-12-30 Readability pass, step 5: the guide for someone new to the code is `CODE_GUIDE.md`. Three ideas (rules and screens are separate; a run is one object; numbers and things are data), the map, one spin followed from the tap to the draw, the Drifter read line by line, a table of the JavaScript marks for a reader new to code, common jobs, the gate, the rules that trip people, and where the code is still rough. Written by the producer from the source; `src/README.md` stays the file-by-file reference and now points to it.
  - Also fixed, lines that had gone stale: the check count (114), `SAVE_V` (11), the page check's size and "hints" in `HANDOFF.md` and `src/README.md`; the engineer's and UI designer's role files, `studio/README.md` and two pointers in `TUTORIAL.md` now name `screen/`.
  - Not touched: the repo's front page (`/README.md`) describes the old game and links to it. Someone arriving from itch lands there. His call what it says.
- 2026-12-30 The gate now catches a forgotten import (cc46332). QA's find on step 4c. ESLint 10.17.0, pinned, a third build tool; config in `eslint.config.js`. It checks two things only: a name used but never declared or imported, and an import nothing uses. It runs as one of the last checks of `node test.js` (115 now), so the gate is still four commands; `npm run lint` runs it alone in under a second. No game file changed; the built page is byte-identical (e055a95). Lint found nothing wrong in the real code.
  - Proof: three planted faults caught with file, line and name (QA's deleted `copyRun` import, a mistyped name inside `playTally`, a missing import in `engine/shop.js`); I planted the first again on main and the tests failed on it. A fresh copy before `npm ci` says in one line that two checks could not run.
  - Calls made without him: adding ESLint at all (mine); the engineer's: the browser's names are a short hand-kept list (18) so a typo that happens to match a browser global is still caught, at the cost of adding a name to the list when the code first uses it; a 12-line local rule for unused imports.
  - Known and left: five unused local names (`cleared` in `screen/shopping.js`; `man`, `num`, `spins`, `scored` in `test.js`). Harmless.
- 2026-12-31 Triston: "I'll play first". Hard is not measured until he has played. Build e055a95.
- 2026-12-31 Triston: "Squeezed copy". The itch build is a minified copy of the page. GitHub keeps the readable page and the commented source. Not built yet; it is made with the itch build (`HANDOFF.md`, "Before a public release").
- 2026-12-31 Triston: "And yeah the repo needs redone we're scrapping the old game". Asked how far; he picked "Remove it, keep links".
  - Removed: the old game (`/index.html`), `next/`, `tricks/`, `docs/` (the two engineering reviews written for the old game, and their index) and `manifest.webmanifest`. All in git history; the last commit with them is `b772ceb`.
  - Kept: his drawing of Silas at full size and its four layers (the eyes layer among them), taken out of the old page, and the old game's three icons, in `src/art/originals/`. Nothing there is used by the build.
  - `/index.html` now sends a visitor to `wheel/`, so the old link, the friends' `/wheel/` link and his Home Screen app all work. `/README.md` is the Wheel's front page: what the game is, the link, and where the code and its guide are. It went past the wording reviewer.
  - `CLAUDE.md`'s line about the old game now says it was scrapped.
  - Calls made without him: the front page is titled "Dead Man's Wheel" (the repo's name) though the game's page says "Roulette builder", the name is his to settle; no licence file was added, so the code stays readable but not free to reuse, which is the default; the front page says the game sends nothing anywhere, true of the GitHub copy (only the artifact logs runs).
- 2026-12-31 The game's name is Dead Man's Wheel. Asked which name was right (the repo's or the page's "Roulette builder"); Triston: "Dead Man's Wheel". Build 612a22c.
  - Changed: the page's tab title and the start screen's heading. Before: "Roulette builder". After: "Dead Man's Wheel". Fits on one line at 734x372 and 640x360. The page check's reference was re-saved for this: 13 lines, all the heading.
  - Also renamed, my calls: the headers of the source readme, the tutorial plan, the ideas list and the architecture review, the first-line comments of `engine.js`, `test.js` and `bots.js`, the package description, and the artifact's title (it was "Roulette builder: finish test"; same artifact, same link, same run log).
- open (for Triston): the Home Screen fixes and the new pace are not yet seen on a real phone. If taps die again, a screenshot with the fault finder on will show why.
