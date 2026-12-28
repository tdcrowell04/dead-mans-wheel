# Engineer's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### The shape of the code

- `wheel/src/engine.js` is the rules. `wheel/src/page.html` is the whole screen. `build.js` puts them together into `wheel/index.html` and stamps the build.
- Every number is in `CFG`. Each kind of thing is one entry in a table (`OFFERS`, `MODS`, `ABILITIES`, `POSSE`, `BOSSES`, `CHARS`, and in `CFG` the bet types, combos, pocket kinds, rarities, unlocks, challenges).
- Text comes from the `say.*` builders, which read `CFG`. A test proves changing a number changes the words.
- One route for every calculation. `stakes` is what a chip bets, wins and loses; `scoreAt` is one ball on one pocket; `bossNow(R)` is the boss rule in force this spin.
- The rest of the contract is "What must remain true" in `wheel/ARCHITECTURE.md`.

### The checks

- Order: `node build.js`, `node test.js`, then the golden run if play changed, then `node pagecheck.js`.
- `test.js` stops at the first failure and prints `FAILED: name`. Fix them one at a time. Read the exit code, not just the last line.
- `test.js` fails with "index.html is stale" if the build is older than the source.
- The golden-run test fails whenever play changes. That is expected for a meant change: `node bots.js --save-golden` and a line in `GOLDEN.md`.
- `pagecheck.js --save` after a meant change to words or to which screens show, then run it again without `--save`.
- Never edit `src/` while a check runs. All of it takes about ten minutes.

### Things that have bitten

- Tests that typed a number beside the rule broke every time the number changed. Read the number from `CFG` in the test (for example `C.posse.horseshoe.times`).
- Changing the unlock table breaks tests that assume which goal opens what. Those tests now read from `C.unlocks`; keep them that way.
- A chip kept on the table must be scored with its own spot: pass `where` to `stakes`. A kept chip once showed a full win under the same-spot boss because it was not.
- In the final boss's round the rule changes by spin. Use `bossNow(R)`, never the floor's boss directly.
- When the run's shape changes, bump `SAVE_V` and run `node saves/make.js`. A save on a difficulty that no longer exists is refused by `canLoad`.
- Unlock goals with `on: n` count only runs on difficulty n or higher. The profile keeps those counts as `stat@n`.

### Before a public release

`CFG.playtest` goes to false. That takes out Copy run and Reset unlocks. Triston's words: "ensure we take it out before deploying. Like to the public on itch or steam".

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up. The record of each change is in `wheel/DECISIONS.md` and the commit history.
