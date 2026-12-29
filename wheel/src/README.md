# Roulette builder source

- `engine.js` the rules, and the progress kept between runs. Every number lives in `CFG`. Each kind of thing is one entry in a table: shop offers (`OFFERS`), chamber modifiers (`MODS`), chip abilities (`ABILITIES`), Possemen (`POSSE`), bosses (`BOSSES`), characters (`CHARS`), and in `CFG` the bet types, combos, pocket bonuses, rarities and unlocks. Shared by the page, the tests and the bots.
- The page's source, one file per language. `build.js` joins them with the engine into one page.
  - `page.html` the shell: the head and the two fixed elements. Its `/*{{styles}}*/`, `/*{{engine}}*/` and `/*{{screen}}*/` lines are replaced with `page.css`, `engine.js` and `page.js` at build time.
  - `page.css` the styles. The typefaces go in at `{{alfa}}`, `{{besley}}`, `{{fell}}` and `{{rye}}`.
  - `page.js` the screen code: what is drawn and what a tap does. `{{silas}}` is replaced with the portrait and `{{build}}` with the build's stamp.
- `art/silas.png` Silas's portrait, Triston's drawing, shrunk. Shown in the saloon scene and beside his lines at the table, with the eye layer on top. It is the only picture; everything else is drawn in SVG and CSS in `page.js` and `page.css`.
- `art/*.woff2` the four typefaces (Alfa Slab One, Besley, IM Fell English italic, Rye; open-licensed), inlined by `build.js` as `{{alfa}}`, `{{besley}}`, `{{fell}}`, `{{rye}}`.
- The tutorial is the last section of `engine.js` (`SILAS`, `LINES`, `cards`, `WALK`, `walk`) and the section of the same name in `page.js`. It is the guided first floor of a real run; there are no hints in a run. Every Silas line is in `SILAS`. The plan and the steps as built: `../TUTORIAL.md`.
- `build.js` run `node build.js` to write `../index.html`, the playable page.
- `test.js` run `node test.js`. Rule checks; all must pass before shipping.
- `bots.js` run `node bots.js 300` (add `--seed N` to repeat a read exactly). Simulated runs, for rough balance reads only.
- `golden.txt` the bots on fixed seeds, one line per spin and shop. `node test.js` fails if it changes. Meant to change: `node bots.js --save-golden` and log why in `GOLDEN.md`.
- `pagecheck.js` run `node pagecheck.js` after `node build.js`. Plays the built page at phone size (390x844) on a fixed seed: the walkthrough a new save is offered, hints, How to play and Skip, then a first run, a full run to the win screen, a run with everything unlocked on a harder challenge, every shop flow. Compares each screen's text with `page_ref.txt`. Fails on page errors or a screen wider than the phone. Needs Playwright. Meant to change the words: `node pagecheck.js --save` and say why in the commit.
- `saves/` one mid-run save per save version. `node saves/make.js` writes the current one; older ones must be refused.

The gate before shipping: `node test.js`, `node build.js`, `node pagecheck.js`. All three must pass.

Formatting: all of the code is formatted with Prettier (the settings are in `../.prettierrc.json`, what it skips in `../.prettierignore`). From `wheel/`: `npm install` once, then `npm run format` after editing code. `npm run format:check` says whether anything is off. Only the formatter needs the install: the build, the tests and the bots run with plain `node`.

## Names

Variables are whole words, and one thing has one name in every file. The short names the code used until 2026-12-29 are listed here because older notes and commit messages still use them.

| Was | Now | What it is |
| --- | --- | --- |
| `E` | `engine` | the rules, as the page, the tests and the bots load them (`RB` in the built page) |
| `C` | `CFG` | every number in the game |
| `R` | `run` | one run: its wheel, pouch, chamber, Posse, cash and where it has got to. This is what is saved |
| `P` | `profile` | the progress kept between runs: what is unlocked, the counts behind it |
| `c`, `x` | `chip` | a chip as a run holds it: `{ id, type, ability }` |
| `t` | `type` | a bet type's id (`evens`, `dozen`...). Its row in `CFG.types` is `typeEntry` |
| `b` | `bet` | one bet on the table: a chip and the spot it is on |
| `w` | `where` | the spot a chip is bet on |
| `p` | `pocket` | a pocket of the wheel |
| `p` | `placement` | one entry of `run.placed`: a chip and its spot, before the spin |
| `h` | `heldBet` | one entry of `run.held`: a bet kept on the table between spins |
| `s` | `slot` | a slot of the chamber |
| `m` | `mod`, `modId` | a modifier on a slot (`{ id }`), and a modifier's id. Its table row is `modEntry` |
| `me` | `posseman` | one Posseman as the run holds him: `{ id, v, cost }` |
| `a` | `actor` | a Posseman while he acts on a ball: his state, his numbers, his place in the Posse |
| `N` | `numbers` | one Posseman's numbers in `CFG.posse` |
| `x` | `ball` | what a Posse rule is handed about the ball being scored; also one ball's result |
| `b`, `j` | `ballIndex` | which ball of the spin, counted from 0 |
| `n` | `ballCount`, `count` | how many balls a slot fires; any other count |
| `res` | `result` | everything one spin did: its balls, the score, the cash |
| `k` | `comboId`, `kind`, `index` | a combo's id; a pocket bonus's id; a position in a list |
| `K`, `B`, `U`, `H`, `A`, `O` | `comboEntry`, `bossEntry`, `unlockEntry`, `charEntry`, `abilityEntry`, `offerEntry` | a row of a table. The bare word (`boss`, `unlock`, `char`, `ability`) is the id |
| `o` | `offer` | one thing on a shop shelf |
| `a` | `picks` | the player's answers to what a purchase or an action asks |
| `q` | `forcedIndex` | which forced landing a test's spin is up to |
| `rnd` | `random` | the source of chance, swapped for a seeded one by tests and bots |
| `W` | `tutorial` | where the guided first floor has got to (`run.tutorial`) |
| `B` | `beat` | one step of the tutorial, an entry of `WALK` |
| `sel` | `selected` | the chip under the player's finger (page) |
| `SW`, `SH` | `stageWidth`, `stageHeight` | the size of the play area, in the page's own pixels |
| `TS` | `teach` | the tutorial's fixed words (page) |
| `KC`, `MC`, `RC` | `kindColor`, `modColor`, `rarityColor` | the colour of a pocket bonus, a modifier, a rarity (page) |
| `el`, `cls`, `h` | `element`, `className`, `html` | a DOM element, a class, a piece of markup (page) |

What was not renamed, because it is data that is saved, logged or read from outside: the fields of a run and of a profile, `CFG` keys, table ids and field names, the keys of a `golden.txt` line and of the run log, the `data-a` values, CSS classes and element ids, and the engine's exported function names. So a Posse rule still reads `ball.R` (the run) and `ball.p` (the pocket), and an actor still has `actor.me`, `actor.N` and `actor.k`.

Design: `../CORE_SYSTEMS.md` and `../systems/`. Decisions: `../DECISIONS.md`. Tutorial plan: `../TUTORIAL.md` (update it with every new system).

`probe.js` is the playtest probe: how far a bot gets when it buys only one kind of offer or one modifier, as each character, and when it starts with one Posseman and buys nothing (one line per Posseman). Run `node probe.js` (about 20 minutes). A read for finding dead or dominant things, not a balance target.

Measuring tools (bot curves, careers, one Posseman at a time, the screen-fit check): `../tools/README.md`.
