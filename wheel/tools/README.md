# Measuring tools

Bot runs and screen checks the studio uses. None of them change the game: they load the rules from the source (`../src/engine.js`, which gathers the files in `../src/engine/`) and `../src/bots.js`, or open the built `../index.html`. Run them from this folder. Like every script in the package they are ES modules; the bot tools need nothing installed, and the screen-fit check needs Playwright.

They are reads for finding weak or dominant things. A bot is not a player. See `../studio/notes/balance-designer.md` for what the bot can and cannot judge.

| Tool | Answers | Run |
|---|---|---|
| `curve.js` | How far does a bot get, round by round, and how strong is its build against each target? | `node curve.js build 80` |
| `career.js` | Starting from a new profile, on which run does a bot first win, and what has it unlocked by then? | `node career.js 8 12` |
| `one.js` | How much does one Posseman help on its own? | `node one.js "nobody\|\|\|first\|80" "doc\|doc\|\|first\|80"` |
| `fit/matrix.js` | Does the betting screen fit at every phone size, in every state? | `node fit/matrix.js "$PWD/../index.html" mytag` |
| `../src/probe.js` | Which offers, modifiers, characters and Possemen are dead or dominant? | `node ../src/probe.js` (about 20 minutes) |

## Trying a change without touching the game

Set these before the command. Nothing is saved.

- `T='[[60,90,150],...]'` uses these targets (8 floors of 3).
- `TS=0.9` scales every target.
- `FIRST=1` plays a new profile. The default is everything unlocked.
- `TIER=common,uncommon,type,mod,ability` unlocks only goals of these kinds.
- `UL=a,b` unlocks only these goals. `UL=-a,b` unlocks all but these.
- `U=file.json` uses this unlock table in place of the game's.
- `CH=1` plays Hard, `CH=2` Harder.
- `SEED=12` picks the seed. The same seed gives the same runs.
- `career.js` only: `STAY=1` never leaves Normal; `CM='[1,1.5,2.25]'` sets the difficulty multipliers.

`curve.js` bots: `build` (plans and builds), `posse` (buys only Possemen), `lazy` (the same Dozen bet every spin).

## Reading the page from a script

`fit/lab.js`, `../src/pagecheck.js` and any script of your own that drives the built page (a function handed to Playwright's `page.evaluate`) reach the game through `window.wheelTools` and nothing else: `wheelTools.run`, `wheelTools.profile`, `wheelTools.stageWidth`, `wheelTools.stageHeight`, `wheelTools.rules` (the rules object: `wheelTools.rules.CFG`, `wheelTools.rules.setRandom`) and `wheelTools.useProfile(profile)`. The table is in `../src/README.md`, under "The screen code's state".

Since 2026-12-30 the page's code is one bundled script inside one function, so none of its names is a global. `RB`, `state`, `run`, `render` and the rest cannot be read by name from a script: `RB.CFG` in an older script is `wheelTools.rules.CFG` now. To put a run into the page, write it to storage (`rb-run`) and reload, as `fit/lab.js` does.

## How long they take

A run is 24 rounds. 80 to 100 runs take two to four minutes. Start several at once with `&` and `wait`, and send the output to a file in the scratch folder, not into the repo.
