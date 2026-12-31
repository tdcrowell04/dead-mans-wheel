# Wording reviewer's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

The brief and the list of words the game uses are in `wheel/WORDING.md`. This notebook holds rulings and patterns that came out of reviews.

### What Triston has said about wording

- He reads definitions closely. Every text must say plainly what you get.
- "I only knew what it was saying because I designed the game." A line has to work for a stranger.
- Explain a term the first time it would stop someone: he asked for what a Cross is to be put in brackets on the Cartographer's card.
- Short beats complete. For a bundle he said "You could just leave that as pays 1:1."
- A boss rule must read as the boss's rule, not as a long sentence that happens to be on screen.
- No em dashes, anywhere.

### Patterns the game holds to

- A bet type pays N:1. Never "N to 1".
- "If any of your chips hit" and "if all your chips hit" are the patterns for bonuses.
- A Posseman that builds up a number "saves" it. One with a ceiling says it at the end: "Starts at Mult x1. Gains x0.2 each time you buy something, up to x3."
- A goal that needs a win reads "Win a run" on Normal, so that two goals met by the same thing share one line.
- Numbers of a thousand and over are written with commas.
- A marker on a spot the player bet last spin reads as "bet last spin".

### The tutorial's panel (ruled 2026-12-29; check each was applied before relying on it)

- A plain line is one idea and at most three short sentences. The panel has no room for more and a longer one is skimmed.
- A plain line does not repeat what the screen under it already says in words ("47% to hit", the pouch's own "Removing a chip costs $1..." line, a card's "each holds up to 3"). It says the rule the screen does not.
- A thing is said once, on the beat where the screen shows it. A miss's "loses 10" belongs where the result shows "Red loses 10", not on a spin whose sum reads "0 Score".
- A term is not used before its beat: boss rule, slot, fires, Straight, floor. Where a shared rule line needs one early, explain it in brackets (Triston's Cross precedent).
- A cue names the button by the words on it, and names the row when two rows could match ("Even Money x7", not "Even Money").
- The chip word is "type" ("Chip types", "chip type"), not "kind".
- Something not unlocked yet is "Locked". "Unlocked by playing" reads as already unlocked.
- "Character" is who you play (The Sheriff). A Posseman is never called a character.
- "Pays" is the chip's word. "Odds" is not used: it collides with the % chance on a spot.

### Words outside the game: the repo's front page (ruled 2026-12-31; check each was applied before relying on it)

- The readers are strangers from a game listing, Triston's friends and contractors. The game's words still hold there: Score capitalised, chamber, posse, cash, floor, round, boss.
- Numbers are digits, as in the game ("8 floors", "2 rounds"), not a mix of digits and words.
- "Chamber" stops a stranger. Say what it is in brackets the first time ("a revolver's cylinder"), the Cross precedent. No more than that: the story is Triston's.
- The shop sells chips and chip abilities. "Chips with abilities" reads as only one kind of chip.
- "This page" in a README reads as the README. A fact that is true only of the GitHub-hosted game names the link ("Played from the link above").
- Do not pin a number the README says will change unless it is asked for: "before you run out of spins" is fine without the 7.

### Things reviews have caught that were more than wording

- A kept chip showing the wrong win. Reading the words against the rule finds real bugs; keep doing it.
- Two cards that make each other look wrong: Horseshoe (uncommon, Mult x2 if any chip hits) beside Preacher (rare, Mult x2 if all your chips hit). Still open; it is Triston's call.

- 2026-12-29, the tutorial: the cue "Tap Remove 1 next to Even Money." matches two rows when the player picked the Even Money chip with Charm from the ability bundle. Only the plain row can be tapped.
- 2026-12-29: `WORDING.md` names an ability chip "Dozen chip (Charm ability)"; the bundle shows "Dozen chip with Charm". One of the two is out of date.
- 2026-12-29: "each spin you draw 5 chips and place up to 3" is in no tutorial beat. Only the pouch's header says "you draw 5 each spin".

### Open

- Magnet's "twice as likely" wording. Triston's call.
- Whether the rulings of 2026-12-29 on the tutorial were applied. They went to the producer as recommendations.
- "How to play" on the start screen starts a run, and its confirmation is the first place that says so. A rename is Triston's call.
- Silas's step 12 line calls a slot a "chamber" on the beat that teaches "the chamber's slots". His lines are Triston's; flagged for clarity only.

## Log

### 2026-12-28, notebook started

Written by the producer from the reviews done so far, when the studio was set up.

### 2026-12-29, the tutorial as the guided first floor

Reviewed: the offer screen, every plain line and cue of steps 1 to 20 (`LINES`, and the cues built in `walk.beat`), the "Chip types" and "Chip abilities" cards, "Skip the rest", and the "How to play" confirmation. Read from `src/page_ref.txt`, checked against `engine.js`. Silas's lines were not reviewed for voice.

OK as they stand: steps 2 (the win/lose line), 6, 7 (the box), 8, 9, 15; every cue but the two below; "Learn to play", "Skip", the offer's note, "Skip the rest".

Rewrites sent to the producer:

- Offer: "the first floor of a real run" uses "floor" 20 steps before it is explained. Say "the first 3 rounds of a real run".
- Step 1: says 60 twice. "This round's target is 60 Score. Fill the bar within 7 spins to clear the round."
- Step 2, first panel: three ideas, and "wins at the odds on the chip". Cut to "Each chip bets 10 Score, never cash."; the third panel teaches win and lose. Second panel ("The % on a spot is its chance to hit.") repeats the screen's "47% to hit": cut.
- Step 3: drop "Cash is only for the shop." It is step 9's whole line and Silas's step 10 line.
- Step 4: "boss rule" 16 steps early; move that half to step 20, where the table already says "The boss rule doesn't apply to this spin." Lower-case the word after "The Sheriff:".
- Step 5: "A miss takes 10 off this spin's Score" over a sum that reads "0 Score x 1 Mult = 0" with no loss row. "Your chip missed, so this spin scored 0. A spin never takes Score out of your bar."
- Step 7, combo: "Combo!" is flavor and the two sentences say one thing. "That's a combo: chips that hit together add Mult. Pair: ..."
- Step 10: "characters" is the word for who you play. "You hire Possemen from the main shelf. Each one stays all run and changes how your spins score. You can have up to 5."
- Steps 11 and 12: step 11 uses slot and fires before step 12 explains them, and step 12 is 41 words. Move "6 slots, one fires each spin, in order" to 11 and drop "holds up to 3" (on the card); 12 keeps only the "this spin" mark and the turn.
- Step 13: "Its card shows how much" reads as the card you open. "When a Posseman adds to a spin, it lights up and shows how much."
- Step 14 (`say.zeroRule`, a shared line): Straight is not met until step 17. Brackets: "a Straight chip (a bet on one number)".
- Step 16: say the paying in the plain line, not only in Silas's. "Wheel pockets" is in no beat.
- Step 17: "kinds of chip" under a card titled "Chip types", and the fact "hits less often" was missing.
- Steps 17 and 18, the pick cue: "Tap the one you want." names no button. "Tap Pick on the chip you want."
- Step 18: "Picking one" has no clear "one".
- Step 19: "In the shop, Your pouch shows your chips." reads as a typo and the pouch is already open; the screen's own bottom line repeats the other two sentences. The cue matches two rows (see above).
- Step 20: four sentences. Three: floor is 3 rounds ending in a boss round; the boss has a rule, shown here; each floor's is different.
- Cards: "Unlocked by playing" to "Locked. Play to unlock."
- "How to play" confirmation: say that it starts a new run, since the button's name does not.

For the next reviewer: read the result screen under a line, not only the line. Step 5 and step 13 were only wrong against what the screen showed.

### 2026-12-31, the repo's front page and the redirect link

Not in-game text. Reviewed the new root `README.md` (the old game is being scrapped) and the one link on the root `index.html` redirect, "Play Dead Man's Wheel", shown only if the redirect fails. Checked against `WORDING.md`, the rule facts in the task, `wheel/package.json` (Node >=22.18 holds) and that the three files the table names exist.

Keep: the title, the one-line description, the round sentence, the Play link, the phone and in-development bullets, all of "The code", the build steps, the redirect link. The first two sentences do tell a stranger what the game is.

Rewrites sent to the producer:

- Shop sentence: "buy chips with abilities" to "buy chips and chip abilities"; "add bonuses to the wheel's pockets and modifiers to your chamber" trips on "pockets and modifiers", and "chamber" is unexplained. "put bonuses on the wheel's pockets, and add modifiers to your chamber (a revolver's cylinder)".
- "two rounds" to "2 rounds", to match "8 floors" and the game.
- "There is no real money in it. Nothing is bought or bet for real." to "No real money and no real gambling. The cash is only in the game." The first version is passive, and "cash" two lines up is the word a newcomer would misread.
- "This page sends nothing anywhere." reads as the README. "Played from the link above, your progress is saved in your own browser and nothing is sent anywhere."

For the next reviewer: a README is read on github.com, not on the game's page, so "this page" and "here" point at the wrong thing. The bracket for the chamber is a recommendation; whether it reads as story is Triston's call.
