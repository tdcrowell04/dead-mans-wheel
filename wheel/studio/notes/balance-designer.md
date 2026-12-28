# Balance designer's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### What Triston wants from the balance

- "I want your first playthrough to stall and then each playthrough unlocks more and more and allows you to go further and further and then rinse and repeat for the harder difficulties." (2026-12-23)
- "I think uncommons should start tipping the scales for normal difficulty realistically." Rares are meant to tip Hard, legendaries Harder. (2026-12-24)
- Three difficulties only: Normal, Hard, Harder.
- A run is all seven boss types, then the final boss: 8 floors of 2 rounds and a boss, 24 rounds.
- No punishment-style balance. No foundational change from bot play alone. He plays a change before the next one.

### What the bot can and cannot tell me

- The careful bot (`build`) is greedy: it places the best bet for this spin and buys what helps now. It does not plan a build around a combo.
- So it undervalues anything that pays off through setup. On 2026-12-28 it could not use Matchmaker, Marksman, Gunsmith or Scout; raising Matchmaker's number made the bot do worse because it chased a one-in-six Pair. Those four need Triston's read from play.
- Three of the four legendaries barely help the bot (Stranger helps a little; Judge, Accountant and Gold Rush are within noise).
- Bot careers swing: a profile reaches round 11 one run and round 23 the next. Do not read a single career. Use 16 or more.
- Below about 80 runs, a difference of 2 rounds or 5% in wins is noise.
- A bot does not learn between runs. Real players should improve faster than a bot career shows.

### Where the numbers stood (2026-12-28, careful bot, Sheriff, Normal)

- Targets by floor: 60/90/150, 200/260/360, 420/500/650, 720/820/1000, 1080/1200/1450, 1600/1800/2200, 2300/2500/2900, 3100/3450/5500. These are bot-fitted placeholders, not final.
- Round pay is $4. Hard is targets x1.5, Harder x2.25.
- Before the starting uncommons were swapped: a new profile won 10%, every common and uncommon with no extra rares 15%, everything unlocked 14%, the same Dozen bet every spin 2% (100 runs each).
- After the swap: a new profile wins 2% and reaches the final boss 4% (100 runs). In 16 careers of 12 runs, nobody won run 1 and 9 of 16 had a first win by run 12, most between runs 7 and 12.
- Hard was 3% and Harder about 5% with everything unlocked, measured before the last two floors were lowered. Not re-measured since.
- A build stops growing around round 10: the chamber and the posse are both full by then. The back half of a run is the same build against rising targets.
- Starting a run with one Posseman, on a new profile (nobody: about 12 rounds): Twin Guns 21.9, Snake Oil 21.1 before its cap, Bandleader 19.2, Outlaw 17.4, Preacher 15.7. Helpful uncommons land between 13 and 15.5.
- Snake Oil carried runs on its own until it was capped at Mult x3 and moved to the end of Normal's ladder.

### Open, waiting on Triston

- What "Same amount of items" means: no new items, or an equal number per difficulty.
- Preacher (rare, Mult x2 if all chips hit) now reads weaker than Horseshoe (uncommon, Mult x2 if any chip hits).
- His read on Matchmaker, Marksman, Gunsmith and Scout.
- If the swap plays too slow: move Bounty Hunter and Collector a few runs earlier.

### Not yet looked at

- Hard and Harder since the last changes, and whether rares tip Hard.
- Round 1 deaths, and one hit clearing a round (from another bot's review of the game).

### How I run things

- Tools and their settings: `wheel/tools/README.md`.
- Same seed and same run count for before and after.
- Run four or more measurements at once with `&` and `wait`; each takes two to four minutes for 80 to 100 runs.
- The full `node bots.js` report is very slow on 24-round runs and is not needed. Use `curve.js`.

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up. Everything above was measured in the sessions of 2026-12-23 to 2026-12-28; the full record is in `wheel/DECISIONS.md`.
