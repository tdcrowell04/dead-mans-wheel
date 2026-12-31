# Dead Man's Wheel: the source

New to this code? Start with `../CODE_GUIDE.md`. This file is the reference: every file and what it holds.

- The rules, and the progress kept between runs. Every number lives in `CFG`. Each kind of thing is one entry in a table: shop offers (`OFFERS`), chamber modifiers (`MODS`), chip abilities (`ABILITIES`), Possemen (`POSSE`), bosses (`BOSSES`), characters (`CHARS`), and in `CFG` the bet types, combos, pocket bonuses, rarities and unlocks. Shared by the page, the tests and the bots.
  - `engine.js` the front door. It gathers what the rest of the code may use into one object: `import engine from './engine.js'`, in a script and in the page's own code alike.
  - `engine/` the rules themselves, one file per topic (the list is under "The rules, file by file"). Each file opens with what it holds, imports what it uses from the others and exports what they use.
- The page's source. `build.js` joins it into one page.
  - `page.html` the shell: the head and the two fixed elements. Its `/*{{styles}}*/` and `/*{{script}}*/` lines are replaced at build time with `page.css` and with the page's one script (`page.js` and everything it imports).
  - `page.css` the styles. The typefaces go in at `{{alfa}}`, `{{besley}}`, `{{fell}}` and `{{rye}}`.
  - `page.js` where the page's code starts: everything that runs when the page opens, in the order it runs (the tools' handle, the database, the listeners, loading what is saved, the first draw). It is the only file of the screen code that does anything as it loads.
  - `screen/` the screen code: what is drawn and what a tap does, one file per screen or job (the list is under "The screen code, file by file"). Each file opens with what it holds, imports what it uses and exports what the others use. Everything the screen code changes while the page is open is one object, `state` (see "The screen code's state"). `{{silas}}` (in `screen/saloon.js`) is replaced with the portrait and `{{build}}` (in `screen/state.js`) with the build's stamp.
- `art/silas.png` Silas's portrait, Triston's drawing, shrunk. Shown in the saloon scene and beside his lines at the table, with the eye layer on top. It is the only picture; everything else is drawn in SVG and CSS in `screen/` and `page.css`.
- `art/*.woff2` the four typefaces (Alfa Slab One, Besley, IM Fell English italic, Rye; open-licensed), inlined by `build.js` as `{{alfa}}`, `{{besley}}`, `{{fell}}`, `{{rye}}`.
- The tutorial is `engine/lessons.js` (its words: `SILAS`, `LINES`, `cards`), `engine/tutorial.js` (its beats and what guides the run: `WALK`, `walk`) and `screen/guide.js` (Silas's panel, the two cards, what a beat lights). It is the guided first floor of a real run; there are no hints in a run. Every Silas line is in `SILAS`. The plan and the steps as built: `../TUTORIAL.md`.
- `build.js` run `node build.js` to write `../index.html`, the playable page. It needs `npm ci` in `wheel/` once (see "Installing"); without it, it stops and says so.
- `test.js` run `node test.js`. Rule checks; all must pass before shipping. Its last two checks need the install: ESLint over all of the code, and that the built page is the build of the source.
- `../eslint.config.js` what ESLint checks: a name that is used but never declared or imported, and an import nothing uses. It also lists the names the code takes from the browser and from Node.
- `bots.js` run `node bots.js 300` (add `--seed N` to repeat a read exactly). Simulated runs, for rough balance reads only.
- `golden.txt` the bots on fixed seeds, one line per spin and shop. `node test.js` fails if it changes. Meant to change: `node bots.js --save-golden` and log why in `GOLDEN.md`.
- `pagecheck.js` run `node pagecheck.js` after `node build.js`. Plays the built page at phone size, held sideways (844x390), on a fixed seed: the tutorial run a new save is offered, How to play and Skip, then a first run, a full run to the win screen, a run with everything unlocked on a harder challenge, every shop flow. Compares each screen's text with `page_ref.txt`. Fails on page errors or a screen wider than the phone. Needs Playwright. Meant to change the words: `node pagecheck.js --save` and say why in the commit.
- `saves/` one mid-run save per save version. `node saves/make.js` writes the current one; older ones must be refused.

The gate before shipping: `npm run format:check` (from `wheel/`), `node build.js`, `node test.js`, `node pagecheck.js`. All four must pass. ESLint is not a fifth step: `node test.js` runs it.

Installing: from `wheel/`, `npm ci` once. It installs three tools at the exact versions `../package.json` names, and what they need: Prettier (the formatter), esbuild (the bundler `build.js` uses) and ESLint (reads the code for names that are not declared). None of them ends up in the game. Only building the page, formatting and the last two checks of `node test.js` need them. The bots and the tools load the rules from the source with plain `node`, and so do the tests; without the install, `node test.js` runs every rule check, prints how many passed, and then says in one line which two checks could not run and to run `npm ci`; it still exits as a failure. Node 22.18 or newer.

Formatting: all of the code is formatted with Prettier (the settings are in `../.prettierrc.json`, what it skips in `../.prettierignore`). From `wheel/`: `npm run format` after editing code. `npm run format:check` says whether anything is off.

Undeclared names: ESLint reads every `.js` file under `wheel/` for a name that is used but never declared or imported (a forgotten import, a mistyped variable) and for an import nothing uses. A forgotten import does not stop the page from building, and the page only throws when that line runs, so this is the check that catches it. `node test.js` runs it and prints each fault as file, line and name; `npm run lint` (from `wheel/`, about a second) runs it alone. It checks nothing about layout. A name the browser or Node gives (`document`, `setTimeout`, `process`) must be in its list in `../eslint.config.js`: add a new one there when the code first uses it. The lists are short on purpose, so that a mistyped variable is not taken for one of the browser's many globals. The rules get no list: they use nothing from the browser or from Node.

## The rules, file by file

Each of these is in `engine/`. To find something, look for its topic here, or search `engine/` for its name: a name is declared in exactly one file.

| File | What it holds |
| --- | --- |
| `config.js` | `CFG`: every number, and the name and color of each thing that has numbers |
| `basics.js` | the wheel's pockets in order, the zeros, `SAVE_V` and `PROFILE_V`, the source of chance (`setRandom`, `seeded`), small helpers |
| `profile.js` | progress between runs: the profile, the unlock goals, banking a finished run |
| `run.js` | the run: rounds, floors and targets, `newRun`, `canLoad`, the boss rule in force (`bossNow`) |
| `bets.js` | the spots of each bet type, what a spot covers, what a bet is called |
| `landing.js` | where the ball lands: `weights`, `chances`, `odds`, `foresee` |
| `abilities.js` | chip abilities: `ABILITIES` |
| `bosses.js` | boss rules: `BOSSES` |
| `characters.js` | characters: `CHARS`, the hand size, the once-a-round action |
| `posse.js` | Possemen: `POSSE`, `actors`, selling and moving one |
| `chamber.js` | chamber modifiers: `MODS`, a slot's Mult, balls and rolls, moving a modifier |
| `placing.js` | dealing the hand, placing a chip, the bets on the table, `stakes` |
| `combos.js` | `combosOf`, and the combo previews on the betting screen |
| `scoring.js` | `scoreAt` (one ball on one pocket), `outcomes`, `expect` |
| `spin.js` | `spin`, then `next`, `nextRound`, `enter`, `floorPlan` |
| `shop.js` | shop offers: `OFFERS`, stocking the shelves, `buy`, `open`, `reroll`, `cut` |
| `words.js` | `say`: every sentence on screen that states a rule |
| `lessons.js` | what the tutorial says: `SILAS`, `LINES`, `teach`, `cards` |
| `tutorial.js` | the tutorial's beats and what guides the run: `WALK`, `walk` |

## The screen code, file by file

`page.js` is where it starts; the rest is in `screen/`. To find something, look for its screen or its job here, or search `screen/` for its name: a name is declared in exactly one file.

| File | What it holds |
| --- | --- |
| `page.js` | everything that runs when the page opens, in order: `window.wheelTools`, the database, the crash notice, the colors from `CFG`, the stage's listeners, the fault finder's listeners, the tap listener, loading the saved profile and run, the first draw |
| `screen/state.js` | what every file shares: `CFG`, `app` (the stage's element), `BUILD`, and `state`; also `guiding`, `ui`, `teach`, `calm` |
| `screen/saving.js` | the run as a row of the log (`runRow`), `save` (the database), `keep` (the browser's storage), `pickUp`, Copy run, `keepProfile`, `bankRun`, and `warn` |
| `screen/pieces.js` | small pieces many screens draw with: `formatNumber`, the colors, a pocket as a tile, the Score gauge, `posseRow`, `posseCard`, the pouch's rows |
| `screen/cylinder.js` | the chamber drawn as a cylinder: `cylinderHTML`, the small one and its line of words, its card, `modLegend` |
| `screen/wheel.js` | the wheel: `wheelSVG` |
| `screen/saloon.js` | Silas's face (`silasSVG`) and the room behind the saloon's screens (`sceneSVG`) |
| `screen/betting.js` | the betting screen: `placeScreen`, the spots, the slate, the hand, the boss rule, and `fitTable` |
| `screen/shopping.js` | the shop screen: `shopScreen`, the shelves, the counter, the steps of a purchase, your chamber, wheel and pouch |
| `screen/result.js` | the result screen and its tally: `resultScreen`, `ballHTML`, `playTally` |
| `screen/roll.js` | the ball's roll: `rollScreen`, `animate` |
| `screen/screens.js` | the screens outside a round: the tutorial's offer, the start screen, the floor's bill, the end screen |
| `screen/guide.js` | the tutorial on screen: `startTutorial`, Silas's panel (`walkPanel`), the two cards, what a beat lights and dims |
| `screen/stage.js` | fitting the stage to the screen (`fit`, `refit`) and the fault finder (`debugShow`) |
| `screen/render.js` | `render`: which screen to draw, the top rail, the two layouts |
| `screen/taps.js` | `handleTap`, the one tap handler: what each `data-a` action does |

The path of a tap: `handleTap` (`screen/taps.js`) reads the button's `data-a`, does the action through the rules (`engine`), then calls `render()` (`screen/render.js`), which saves the run and draws the screen for the run's phase from that screen's file.

## Modules

Every script in this package is a standard ES module (`"type": "module"` in `../package.json`): `import` and `export`, never `require`. The page's code is too: `page.js` and the files in `screen/`.

- Something another file of the rules needs: `export` it where it is declared and `import` it by name where it is used.
- Something the page, the tests or the bots need: also import it in `engine.js` and add its name to the list there. The page sees only that list.
- `random` (the source of chance) is the one variable that is assigned after it is declared. Only `setRandom`, beside it in `basics.js`, assigns it; every file that imports `random` gets the current one.
- The rules import each other in circles (a table's text uses `say`, and `say` reads the tables). That works because nothing is used across files while they load, only later, inside functions. One exception: `posse.js` reads `NUMS` from `basics.js` as it loads. Keep it that way: do not call a function from another file at the top level of a file.
- In the screen code, only `page.js` does anything as it loads. A file in `screen/` only declares: functions, and constants whose value needs no other file of the screen code. So the files can import each other in any order, and in a circle (`roll.js` and `render.js` do: the roll draws the screen when it ends, and drawing shows the roll). To run something when the page opens, add it to `page.js`, in its place in the order. A value that changes is a field of `state`, never an exported `let`.
- A file of the screen code imports the rules as `import engine from '../engine.js'` and uses them as `engine.name`; it does not import from `engine/` directly.
- `build.js` hands `page.js` to esbuild, which follows the imports (the screen code, and the rules through `engine.js`) and writes the page's one script, not minified, inside one function, so no name of the code is a global. The one thing the page puts on `window` is `wheelTools`. In the built page the code has lost most of its comments and its line breaks, and a name that two files both use has a number added to one of them (`CFG2`, `chip2`): read the source, not the built page.
- In a script, `import.meta.dirname` is the script's folder and `import.meta.main` is true when the script is the one being run.
- Playwright is not one of this package's dependencies. `pagecheck.js` and `../tools/fit/lab.js` load it with `createRequire`, which finds a global install; a plain `import` would not.

## The screen code's state

The screen code keeps everything it changes while the page is open in one object, `state`, declared once, in `screen/state.js`. Every file that uses it imports it from there. Each field has its starting value and a line saying what it is and who sets it. The fields are in seven groups: the game's data (`run`, `profile`, the saved run that waits on the start screen, the database), what is open or picked on the screen, buttons tapped once that ask before they act, what is playing and its timers, what the last draw showed, the stage's size and things drawn once, and the fault finder.

- A variable of the screen code that gets a new value later is a field of `state`: add it there, in its group, with its line. Read it and set it as `state.name` everywhere.
- A value that never changes stays a `const` beside the code that uses it.
- No file of the screen code has a top-level `let`. A test fails if one comes back in any of them, if the code uses a `state.` field the object does not declare, or if a declared field is never used.
- Nothing in `state` is saved as it stands. `keep()` writes the run to storage and `keepProfile()` the profile.

Scripts that drive the page from outside (`pagecheck.js`, `../tools/fit/lab.js`, a tester's script inside `page.evaluate`) do not read the page's variables by name. They cannot: none of the page's names is a global. They use `window.wheelTools`, which `page.js` sets up first of all:

| `wheelTools.` | What it gives |
| --- | --- |
| `run` | a copy of the run being played, or `null`. Changing the copy changes nothing in the game |
| `profile` | a copy of the profile |
| `stageWidth`, `stageHeight` | the stage's size at scale 1 |
| `rules` | the rules object itself (what the code calls `engine`). Changing `rules.CFG` or calling `rules.setRandom` changes the game, on purpose |
| `useProfile(profile)` | the one way in: the game uses this profile from its next draw. The page check uses it to unlock everything |

The object is frozen and has no setters, so a script cannot swap the run or the profile by assigning to it. To put a run into the page, write it to storage (`rb-run`) and reload, as `../tools/fit/lab.js` does.

## Names

Variables are whole words, and one thing has one name in every file. The short names the code used until 2026-12-29 are listed here because older notes and commit messages still use them.

| Was | Now | What it is |
| --- | --- | --- |
| `E` | `engine` | the rules, as the page, the tests and the bots load them. The built page had them in a global, `RB`, until 2026-12-30; scripts now reach them as `wheelTools.rules` |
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
