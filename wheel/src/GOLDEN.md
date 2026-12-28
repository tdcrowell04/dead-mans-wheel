# The golden run

`golden.txt` is the bots playing on fixed seeds: one line per spin and per shop, for every bot, plus a few easy-target runs so a won run is covered too.
`node test.js` fails if a single line changes. That is how a structural change proves it did not change play.

- A change that should not change play (tidying, moving code, text): the golden run must stay identical.
- A change that is meant to change play or the bots' choices: run `node bots.js --save-golden`, read the diff, and add a line below saying why.

## Changes

- 2026-12-15 First saved. Random-buys bot now picks finishes and pocket kinds at random so Gold, Bounce and Cash are covered.
- 2026-12-15 Bots fixed (bot choices only, no game change): they plan through E.expect instead of their own formula, read pocket bonuses instead of a field pockets never had, take finishes by what they leave instead of by name, and take numbers from CFG.
- 2026-12-15 Rule change (Triston): a chip cannot go on a bet that already holds a chip of its type. The two-chip bot used to stack two Colors on one color; it now takes the next best open spot.
- 2026-12-15 Rule change (Triston): the wheel is 38 pockets with 0 and 00 in American order. A zero nobody bet on locks the chips for a spin; a Straight can go on a zero. Every spin line now ends with `locked`. Bots skip zeros when replacing a pocket.
- 2026-12-15 Rule change (Triston): a chip that misses takes its share of the stake out of the pile. Every spin line now ends with `lost`. Bots now add chips one at a time through E.expect, so the two-chip bot stops hedging. New bot 'Random buys, random chips' places up to three chips at random so the split, the stake and locks stay covered.
- 2026-12-15 Rule change (Triston): each chip that hits after the first adds +1 Mult. The planning bots now stack overlapping chips.
- 2026-12-15 Rule change (Triston): a Cash pocket (and Gold's cash) pays only when one of your chips hits. Misses on Cash pockets now show cash 0.
- 2026-12-15 Rule change (Triston): finishes pay on the spin they land, only when a chip hits (Gold +$2, Silver +10 Chips, Carved +4 Mult and half Chips). Nothing is left on the pocket, so `left` is empty. Bots rank finishes by what they add now.
- 2026-12-15 Rule change (Triston): Carved drops its half-Chips cost and adds +2 Mult on a hit.
- 2026-12-15 Text change (Triston): the finish pack's name no longer lists what is inside ("Ball finish pack"). Bots still buy a pack in one step; no play changed.
- 2026-12-16 Rule change (Triston): $6 per cleared round, was $10. Bots buy less.
- 2026-12-16 The five systems build (Triston: all five built together). Betting is real roulette, slots carry modifiers, chips carry abilities, combos, floors and bosses, characters and unlocks. New bots: first-run and everything-unlocked players as each character, one that places chips one at a time, and one that plays at random. Spin lines have new fields (`mods`, `boss`, `combos`, `net`). Every line changed.
- 2026-12-16 Text change (wording pass): a rare chip's name reads "Dozen chip (Lucky ability)", was "Dozen chip with Lucky". No play changed.
- 2026-12-17 Rule change (Triston): Color and Odd/Even are one Even Money chip (Red, Black, Odd or Even), and it makes a Pair. Lucky modifiers add (x2, x3, x4) instead of multiplying. The Lucky chip ability is now Charm. Bot choices change.
- 2026-12-17 Rule change (Triston): Column, Duo and Quad chips and the Cross combo (Dozen + Column). Unlock goals retuned so a first run opens something. Bot choices change.
- 2026-12-17 The Possemen build (Triston signed off `systems/POSSE.md`): Possemen on the main shelf, 12-chip pouch, $1 to remove a chip, fixed rarities, Magnet, Wild. Bots hire Possemen (and swap a common for a rarer one when full), the thin bot pays to remove chips, and each shop line lists the posse.
- 2026-12-23 Rule changes (Triston): a run is 8 floors of 2 rounds and a boss (24 rounds), meeting every boss rule once and then the final boss; a new boss rule (a spot bet twice running wins half); $4 per cleared round, was $6; new targets. Every run changes.
- 2026-12-28 Rule change (Triston: "Cap it"): Snake Oil Salesman gives at most Mult x3. A bot run that hired him scores less late on.
- 2026-12-28 Rule change (Triston: "Apply four buffs"): Horseshoe gives Mult x2 (was x1.5), Doc saves +25 Score (was +10), Wrangler makes Dozen and Column pay 4:1 (was 3:1), Squatter keeps 2 missed chips (was 1). Bot runs that hire them score more.
- 2026-12-28 Rule change (Triston: "Lower last floors"): floor 7 is 2,300, 2,500, 2,900 and floor 8 is 3,100, 3,450, 5,500 (were 2,450, 2,750, 3,400 and 3,800, 4,300, 9,000). Late rounds end sooner.
- 2026-12-28 Rule change (Triston: "Apply the swap"): a new profile starts with seven plainer uncommons (Drifter, Banker, Moneylender, Scout, Matchmaker, Cartographer, Hoarder); ten others sit behind goals. A first-run bot is offered different Possemen.
