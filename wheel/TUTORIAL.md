# Dead Man's Wheel: tutorial plan

**Built 2026-12-21** (build `wheel-808d952`): the walkthrough, the hints, Silas's face with its eye layer, and the groundwork. What was built and where it differs from this plan is in "As built" at the bottom. Updated 2026-12-21 for the short walkthrough plus hints.

**Standing rule (Triston, 2026-12-15):** every system or feature added to the game updates this plan in the same change: its walkthrough step, its layer, and its lesson.

## The idea

The game is being built one layer at a time, starting from the core loop. The tutorial teaches it the same way:
one layer at a time, in the order it was built, each one taught the moment it first matters.

## Rules

1. **One new idea at a time.** Never two new things on the same screen.
2. **Learn by doing.** Each lesson is one short line, then the player does the thing. No walls of text.
3. **The tutorial is a short scripted walkthrough you choose to play, then hints.** Offered on a new save, skippable. Its outcomes are set so it shows the core cases; everything else is a one-line hint the first time it comes up (2026-12-21).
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

- Every lesson is a line of text from Silas, written in his way of talking. There is no voice acting and no sound for his lines (Triston, 2026-12-21). His lines are Triston's to write. Until he does, Claude writes temporary lines (Triston, 2026-12-21), each with the plain rule text underneath. All of them are in one place: `SILAS` in `src/engine/lessons.js`.
- How he talks (Triston, 2026-12-21, from the first game): a skeleton dealer who works for the House. Dry, short and wry, a little cold. He watches you. He calls the player "stranger", drops his g's, says "don't" for "doesn't" and "ain't". Never cheerful, never a mascot. A line is about 12 words at most, never carries a rule the player needs, and adds no lore.
- The plain rule text (built from the game's numbers) always shows with his line, so a player never has to decode flavor to learn a rule.

## The walkthrough (chosen by the player)

Replaced 2026-12-29 by "The plan from 2026-12-29" below. Kept as the record of the first tutorial.

Rewritten 2026-12-21 (Triston, after friends played: "they thought the cash was something they were playing with and didn't know the score was what it was"). Triston chose a **short walkthrough plus hints**: a scripted first round that teaches only the core, then a one-line hint the first time each other thing shows up in a normal run. The screen itself stays as it is (Triston: tutorial only).

**The one idea it must land: Score is what you play for; cash is only for the shop.** Chips bet Score, never cash. Steps 1, 2, 3 and 6 each say it a different way.

Offered on a new save: "Learn to play (about 2 minutes)" or "Skip". Always on the start screen after that as "How to play", which replays it and shows every hint again. A walkthrough run is not logged as a real run and unlocks nothing.

It plays with no character ability (so the first spin really is x1 Mult), and its ball landings and its one shop shelf are set. The player still taps everything. Until a step is done, only the thing it asks for can be tapped; the rest of the screen is dimmed.

| # | What the player does | What happens (set) | Silas (Triston's lines, 2026-12-21) | Plain rule line under it |
|---|---|---|---|---|
| 1 | Nothing yet; the score bar is lit | | "Evenin', stranger. Sit. I'll show you how this table works." | Your Score is the bar up top. Reach the target, 60, before your 7 spins run out and you clear the round. |
| 2 | Tap the Even Money chip, then Red | The chip shows win 10 / lose 10 | "Chips are your bets. Pick one. Tell me where it goes." | A chip wins Score if it hits and loses Score if it misses. Chips bet Score, never cash. |
| 3 | Spin | Lands on red: 10 Score x 1 Mult = 10. The bar fills a little; the cash number is lit and hasn't moved | "Ten in the bar. That's what you're here for." | A hit adds its win to your Score. Your cash didn't move: cash is only for the shop. |
| 4 | Place any chip, spin | Lands where nothing hits: 0 | "Wheel don't owe you nothin'." | A miss loses its bet, but a spin never takes Score out of your bar. |
| 5 | Tap Even Money on Red and Dozen on 1 to 12, spin | Lands on a red number from 1 to 12: both hit, the Pair combo gives +1 Mult, Score x 2 Mult. The round's target is reached | "Two at once. Now you're thinkin' like a cheat." | Mult multiplies your Score. Combos add Mult when certain chips hit together. |
| 6 | Tap "Go to the shop" | Round cleared with spins left; the pay line shows | "Spins to spare. The House pays for those. Don't get used to it." | Cash is what you spend in the shop. Clearing a round pays $6, plus $1 for each spin you didn't need. |
| 7 | Hire Red Bandana on the main shelf: tap his tile, then the Hire button on his card | The shelf is set: Red Bandana, priced so the cash covers him | "That cash ain't for the table. It's for help. Go on, hire some." | (`say.posseRule`) |
| 8 | Start the next round, place a chip on Red, spin | Lands on red; Red Bandana lights up with +3 Mult | "See him light up? Help ain't free, but it works." | Each Posseman that does something shows what he gave. |
| 9 | Tap "Play for real" | A normal run starts at the character pick | "That's the table. The rest I'll tell you when it matters. I'm always watchin'." | |

Every plain line is built from the game's numbers (target, spins, win and loss per chip, pay), like all game text, and goes past the wording reviewer.

### Hints in a normal run

Removed 2026-12-29: no hint shows in a run any more.

One line each, from Silas with the plain line under it, the first time its moment happens on this save. A hint has a "Got it" button, never blocks the screen, and never shows twice. "How to play" shows them all again.

The moments are the layers table above, except the ones the walkthrough already taught (1, 2, 3, 8 in part, 9, 10). In order of how soon a player meets them: the chamber (first spin of the first normal run), the "This spin can score" box (same spin, after the chamber hint is closed), the character's ability (the floor menu), Stack (three chips of one bet type in hand), a zero, more chips cancelling (first spin with a hit and a miss), the chamber shelf, bundles, a pocket, an ability chip, removing a chip, moving a modifier, a Posseman's card and selling, rarity, the boss (floor menu, then the boss round), running out of spins and unlocks (end screen), harder challenges (first win), and the moving of Possemen (first Copycat).

Unlocked content gets a hint the first time it is seen: Bounce, Magnet (the odds on your spots go up), the Wild chip, Street, Quad, Duo and Straight chips with Nest and Bullseye, the Column chip's Cross, the Sharpshooter's pick, the Quick Hand's sixth chip, and each boss rule.
A Posseman needs no hint of its own: his card says what he does. Four get one line the first time they are hired because they change the screen: Twin Guns (two balls, each scores on its own), the Stranger (the lit part of the wheel is where the ball will land), the Squatter (a chip that stays down) and the Copycat (order matters).

### Silas's face

Triston (2026-12-21): use the art from his first game to start. The dealer portrait (`ART_HEAD` in the old root game, removed 2026-12-31; the drawing is kept at full size in `src/art/originals/silas-portrait.png`; the skeleton cowboy with the purple bandana) sits beside every Silas line, small. No new art.

The portrait is two layers, as in the first game, and both come over (Triston: "don't forget the layer that has his eyes"):
- The picture: `ART_HEAD`, drawn at x 4, y 4, 192 by 192 in a 200 by 200 view, inside a gold ring (the first game's `portraitSVG`, early-night look: no horror layers).
- The eyes, drawn on top: two pupils at (84.8, 67.1) and (118.3, 67.1), radius 2.8, white with a 1.1 black outline. They look around (the first game's `scLook`: left, then right, about every 9 seconds, moved about 1.5 at this size) and blink (`scBlink`: lids over both sockets for a moment about every 5.5 seconds, skin color #c9a78f, about 9 by 6). No motion under reduced motion; the eyes stay open.

## Groundwork in code (so it is cheap to build later)

- **One list of lessons.** Each lesson is one data entry: its id, the moment that shows it (for example "first shop" or "first pack opened"), and its text built from the same functions the game uses. Adding a system means adding its lesson entry.
- **Moments, not screens.** The game fires named moments ("first spin", "first round cleared", "first pack opened"). The tutorial listens for them. Game code never contains tutorial text.
- **Seen lessons are saved** with the player's progress (not the run), with a version like run saves.
- **Scripted outcomes use what already exists:** the spin already takes a forced landing spot (used by the tests), and shop offers are plain data the script can set. The walkthrough is a list of steps, each with its forced landing, its offers, its moment and its lesson.
- **A test** plays the whole walkthrough with the scripted taps and checks every step shows its case (for example, step 2 really scores nothing).
- **A test** checks that every system (every offer type, modifier, ability, combo, boss and character) has a lesson, so nothing new ships untaught. Possemen are covered by the Possemen layers plus their own card text (`posseText`), which a test already checks for every one.

## Decided

- Silas teaches it, in lines of text written the way he talks (2026-12-15; text only, no voice acting, 2026-12-21).
- The tutorial run is gentler than a normal run (2026-12-15): gentler means a scripted walkthrough that shows every case the game can produce (a hit, a miss, the chamber, and so on), not easier numbers.
- The five systems build (2026-12-16) replaced the split, the stake, the together bonus, the zero lock in normal rounds and ball finishes, so their lessons are gone. The layers and the walkthrough above were rewritten for bets, combos, chamber modifiers, chip abilities, bundles, floors and bosses, characters and unlocks.
- Show, don't tell carries the first lessons (2026-12-16): each chip and each spot shows "win +10 / lose 10", and the placing box shows what the chips down can score and names the combo they can make. Lessons 1, 4 and 6 point at those instead of stating rules.
- Rule text for lessons comes from the same functions the game uses: `say.betRule`, `say.scoreRule`, `say.comboRule`, `say.chamberRule`, `say.posseRule`, `say.cutRule`, `say.zeroRule`, `say.runRule`, `modText`, `abilityText`, `posseText`, `bossText`, `charText`, `say.unlock`.
- The Possemen build (2026-12-17) replaced the main shelf of chips and pockets, abilities put on a chip, rarity as strength and selling chips, so those lessons were rewritten: layers 9 to 16 and steps 9 to 15.
- Unlocked content is taught when it first shows up, not in the first walkthrough, so the first run stays short.

## As built (2026-12-21)

Where it lives
- `src/engine.js`, the section "the tutorial": `moments(R)` (the game names the moment it is in), `SILAS` (every Silas line, by lesson id), `LESSONS` (the one list), `WALK` (the walkthrough's beats) and `walk` (the driver that plays it).
- `src/page.html`, the section "the tutorial": Silas's panel at the bottom of the left column, under the wheel (the game is landscape; the wheel shrinks to make room), his face, the offer screen, the dimming.
- `src/art/silas.png`: the portrait, taken from the first game's `ART_HEAD` and shrunk from 360 to 168 pixels (33 KB). `build.js` puts it in the page.
- Adding a system: add its lesson to `LESSONS` and its line to `SILAS`. A test fails until every offer type, modifier, ability, combo, boss, character and bet type has one.

The walkthrough as built
- The 9 steps above, played as 13 beats. A beat is one screen state with one thing to tap. Steps 4, 5 and 8 each have a beat where you place chips and a beat where you see the result; Silas's line and the plain line show on the result.
- While you are placing chips with no Silas line showing, the panel shows one green line that says what to tap ("Tap an Even Money chip, then Red."). These lines are new; the plan had none.
- Step 6's line shows in the shop, after you tap "Go to the shop" on step 5's result, because the pay line it points at is on the shop screen.
- The landings: red 9, then a number your chip does not cover (never a zero), then red 5, then red 27. The hand is always Even Money, Dozen, Even Money, Dozen, Even Money.
- The shop's main shelf holds only Red Bandana. The chamber shelf and the bundles are stocked as usual and dimmed.
- Step 7 is two taps (2026-12-22, when shop offers became tiles). First only Red Bandana's tile can be tapped, and the cue is "Tap Red Bandana on the main shelf." That lays his card on the counter and buys nothing. Then only the card's button can be tapped, and the cue is "Now tap Hire." The tile cannot be tapped again and the card cannot be closed, so the step cannot be undone. Silas's line and the teaching lines are the same for both taps.
- "Skip the rest" in the panel leaves at any step. The panel shows "Step 3 of 9".
- It is not saved: closing the page mid-walkthrough brings you back to the start screen.
- The plain lines are the table's, with the target, the spins and the pay written in from the numbers.

Hints as built (lesson ids, in the order they are checked)
- Floor menu: `char` (your character's ability), `boss`.
- At the table: `chamber`, `box` (once a chip is down), one per boss rule at its boss round, `sharpshooter`, `quickhand`, `stack` (three chips of one bet type in hand).
- After a spin: `zero`, `cancel` (a hit and a miss on one ball).
- The shop: `modshelf`, `cut` (removing a chip), `card` (once you have a Posseman), `movemod` (once a slot has a modifier), `bundle` (when one is opened), `pocket`, `abilitychip`, `wild`, one per bet type you do not start with (Column with Cross, Line with Bullseye, Quad, Street with Nest, Duo, Straight with Nest), `rarity` (the first offer above common), `bounce`, `magnet`.
- Hired: `copycat`, `twinguns`, `stranger`, `squatter`.
- The end: `lost`, `unlocks`, `challenge` (a win).
- One hint shows at a time, under the wheel, with Got it. When several are due the first in the list shows first. A hint you never close counts as seen once its moment has passed.

Different from the plan above
- The one-line hints are their own short sentences built from the numbers, not the long rule sentences (`say.chamberRule` and the rest are too long for one line). Where a short game sentence exists it is used as is: `say.zeroRule`, `say.cutRule`, `say.actSlot`, `say.posseRule`, `say.comboRule`, `modText`, `abilityText`, `posseText`, `bossText`, `charText`.
- Layers 5 and 6 beyond Pair: there is no separate hint for Cross, Nest and Bullseye. Each is taught with the chip that makes it, the first time that chip is seen.
- The Magnet hint shows when Magnet is first seen (shop or chamber), and says the % on each spot goes up.
- Skip hints (Triston, 2026-12-21): a walkthrough lesson the player never saw shows as a hint in a normal run, at the same kind of moment, before the other hints due then: the score bar and what a chip bets at the first table, a hit and a miss on their first result screens, Mult and combos on the first combo, cash and hiring at the first shop, and a Posseman adding something on its first result. A lesson seen in the walkthrough is never repeated as a hint; Skip the rest leaves only the unseen ones. Three get a hint form of Silas's line (`w3h`, `w5h`, `w6h`) where the step's own line wouldn't fit.

## As built after the redesign (2026-12-22)

Nothing about what the tutorial teaches or when changed. Where things sit did.
- Silas's panel is purple and sits at the bottom left of the screen: over the lower half of the wheel at the table, and under Silas in the saloon screens (the tally, the shop, the floor's bill, the end). In the shop the panel covers the chamber, the Your pouch and Your wheel buttons and the boss note under Silas (they are hidden while it shows); it never covers the shelves, the counter where an offer's card is laid, the posse or Start round. On a wide stage the panel is set larger, and steps down in size when its words would not fit, so the cue is never cut off. On the saloon screens his face is already in the scene, so the panel shows no small portrait.
- What the walkthrough lights (`LIT` in `src/screen/guide.js`): `bar` the Score gauge in the top rail, `cash` the cash in the top rail, `down` the chips you placed in your hand, `calc` the Score x Mult counters under the slate on the scoring screen, `pay` the paper slip in the shop's top rail, `posse` the row of Possemen (at the top of the right side on the table and on the scoring screen), `wheel` the wheel, `result` the slate with the spin's rows, `card` the tile whose card is on the shop's counter (lit during step 7's second tap, with the card).
- The screen's parts are marked `u`; `tutMark` dims every part that holds nothing lit and nothing to tap.
- Result beats: the tally plays first (rows, counters, then the total goes into the gauge), with the panel hidden; when it ends or is skipped the panel fades in with the step's lines and the lit things. Under reduced motion the finished result and the panel show at once.
- The chamber hint reads "The 6 circles numbered 1 to 6 are your chamber's slots...": the slots now carry the numbers 1 to 6 beside them, and the slot that fires next sits at the top of the cylinder under the "next" tag.
- Since 2026-12-23: two more boss lessons, made the same way as the others (`boss-repeat`, `boss-final`). The final boss's hint opens with "Final boss:". A spot that the same-spot rule would halve is marked "bet last spin" on the table, so the rule shows where it bites. The run rule on the start screen says 8 floors of 2 rounds and a boss, and that the final boss is the same every run.
- Since 2026-12-23 (round five): at the table the tag reads "this spin" and the hint says 'the slot marked "this spin" fires' (`say.slotTag`); in the shop and on the scoring screen the tag still reads "next". A strip over the wheel says in words which slot fires on this spin and what its modifiers do, and tapping it opens the whole chamber over the wheel. On a phone the big cylinder is not on the betting screen except while the chamber hint is up, when it shows beside the slate so the hint has something to point at. The walkthrough's steps, targets and lit things did not change; its panels were measured again at six sizes and none scrolls or covers what must be tapped.
- The walkthrough's spins use the same wheel spin as a normal run.

## The plan from 2026-12-29: the tutorial is the first floor of a real run

Triston (2026-12-29): "I also want to ensure the tutorial goes over everything, that way there's no residual text boxes getting in the way of the actual game when you get there. I also want it so the tutorial feeds into a real run, not just be a standalone thing". Then: "I want the chip types and abilities to be in there before the listing, the boss rules don't all need to be in the tutorial, jsut boss rules as a general thing."

This replaces the standalone walkthrough and the hints. Where this section and an older one disagree, this one holds. Rules 1, 2 and 6 at the top still hold: one new idea at a time, learn by doing, words come from the numbers.

### What it is

- "Learn to play" starts a real run, guided through its first floor: round 1, the first shop, round 2, the second shop and the boss round. When the guiding ends the same run carries on, with its Score, cash, chips and posse. It is logged, it counts toward unlocks, and it is marked as a tutorial run in the log.
- It is a normal run in every rule. The only things the tutorial sets are: where the ball lands on a guided spin, which chips are in hand on a guided spin, what is on a guided shelf or in a guided bundle, the one extra chip the run starts with (beat 19), and what can be tapped while a beat waits for its tap. No scoring rule is changed for it.
- A guided spin never costs the player the round. Round 1 cannot be lost.
- After the guided floor there are no hint boxes in a run. None. Anything not taught in the tutorial explains itself where it lives: on its own card when tapped, on the table where it applies, or on the end-of-run notice that says what was unlocked.
- Skip: a new save is offered "Learn to play" or "Skip". Skip starts a normal run with no hints. "How to play" stays on the start screen and starts a tutorial run again. This reverses the skip hints of 2026-12-21.

### The steps as built (19), one idea each

The plan had 20. Two changed in the building: the cash step folded into the pay step (the wording reviewer: it taught nothing new), and the zero comes before the Stack, because a Stack that hits always clears round 2. So round 2 has no free spins; the boss round is the player's own.

Round 1, every spin guided (lands: red, a miss, black 1 to 12, red 1 to 12):

1. The Score bar, the target and the spins.
2. Chips are bets: each bets 10 Score, never cash. Even Money on Red.
3. A hit adds its win to the spin's Score. Cash did not change.
4. Mult, through the Sheriff's first spin of a round. (Same result screen as 3.)
5. A miss scores 0, and a spin never takes Score out of the bar.
6. You draw 5 chips and place up to 3. Two chips: the one that misses comes off what the other wins.
7. A combo: Pair. The box says what the spin can score. Round 1 is cleared.

First shop:

8. The pay, and cash is only for the shop.
9. Hire Red Bandana: his tile, his card, Hire.
10. Buy the Cash modifier and put it on the slot that fires next. (Cash, because a Mult or Score modifier cleared round 2 on its first spin.)

Round 2, every spin guided (lands: red, a zero, red):

11. The chamber: the slot marked "this spin" fires, then it turns.
12. A Posseman lights up and shows how much he added.
13. A zero: every bet loses there.
14. Stack: three chips on one spot. Round 2 is cleared.

Second shop:

15. Bundles: pay to open, then pick 1.
16. Chip types: the first guided bundle, and a card of all 8 types. Locked ones sit under "Locked. Play to unlock."
17. Chip abilities: the second guided bundle, and a card of every ability.
18. Tap Your pouch, then remove the extra Even Money chip for the normal $1.

Boss round:

19. A floor is 3 rounds and the last is a boss round; the boss has a rule, shown on the table; each floor's boss has a different one. Then Silas's last line, and the run is the player's.

Also as built:

- The tutorial run always plays the Sheriff and skips the floor 1 bill.
- "Skip the rest" asks "Sure?", then the guiding stops and the run carries on as a normal run. An extra chip not yet removed is taken back, free.
- A tap on the panel's button is ignored for 400ms after a step appears, so a double tap cannot skip a step unread.
- Silas's panel moves to the free part of its column, so what a step lights or teaches is never under it.
- "How to play" with a saved run waiting asks "Sure? This starts a new run and erases your saved one".
- The run carries `tutorial` (null in a normal run). The save version is 11; a saved run from before is refused with a note on the start screen. Profiles keep their unlocks; the old list of hints seen is dropped.
- Where it lives: `SILAS`, `LINES`, `teach` and `cards` in `src/engine/lessons.js`; `WALK_RUN`, `WALK` and `walk` in `src/engine/tutorial.js`; `guideCard` in `src/screen/guide.js` and the guided-tap check (`engine.walk.can`, then the normal handler, then `engine.walk.after`) in `src/screen/taps.js`. `LESSONS`, `moments` and the hint state are gone.
- Silas's lines `mult`, `hand`, `cancel`, `box`, `modshelf`, `chamber`, `zero`, `stack`, `bundle`, `types`, `abilities`, `cut`, `boss` and `end` are stand-ins for Triston to rewrite.

### What no longer gets a hint, and where it is explained instead

Each of these must explain itself on its card or on the screen where it applies. Where one does not, that is a gap to fix before the hints are removed, not a reason to keep a hint.

- Each Posseman, modifier, ability, chip type, pocket kind and rarity: its card.
- Each boss rule: the boss strip on the table and its card.
- Characters other than the Sheriff: the character pick.
- Moving a modifier or a Posseman, a Posseman's saved number, selling: the card or the shelf it is done from.
- Losing, unlock goals and harder difficulties: the end screen and the start screen.
- Checked when built (the engineer's audit, 2026-12-29). Said nowhere now, open for Triston: "Rarer things show up less often, and rarer Possemen cost more" (only the tier tags show); "Your next run starts over from round 1"; the one-sentence rule for harder difficulties.
- Anything unlocked later: the end-of-run notice, then its card.

### Silas

His lines for the new beats are the producer's stand-ins until Triston writes them, in the voice described above, never carrying a rule. The plain line under each is built from the game's numbers.

## Open questions for Triston

- None right now. (The "he gave" line now reads "When a Posseman does something, it shows what it added.")
