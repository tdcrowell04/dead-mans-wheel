# Roulette builder source

- `engine.js` the rules, and the progress kept between runs. Every number lives in `CFG`. Each kind of thing is one entry in a table: shop offers (`OFFERS`), chamber modifiers (`MODS`), chip abilities (`ABILITIES`), Possemen (`POSSE`), bosses (`BOSSES`), characters (`CHARS`), and in `CFG` the bet types, combos, pocket bonuses, rarities and unlocks. Shared by the page, the tests and the bots.
- `page.html` the UI template. `{{engine}}` is replaced with the engine at build time, and `{{silas}}` with the portrait.
- `art/silas.png` Silas's portrait, Triston's drawing, shrunk. Shown in the saloon scene and beside his lines at the table, with the eye layer on top. It is the only picture; everything else is drawn in SVG and CSS in `page.html`.
- `art/*.woff2` the four typefaces (Alfa Slab One, Besley, IM Fell English italic, Rye; open-licensed), inlined by `build.js` as `{{alfa}}`, `{{besley}}`, `{{fell}}`, `{{rye}}`.
- The tutorial is the last section of `engine.js` (`SILAS`, `LINES`, `cards`, `WALK`, `walk`) and the section of the same name in `page.html`. It is the guided first floor of a real run; there are no hints in a run. Every Silas line is in `SILAS`. The plan and the steps as built: `../TUTORIAL.md`.
- `build.js` run `node build.js` to write `../index.html`, the playable page.
- `test.js` run `node test.js`. Rule checks; all must pass before shipping.
- `bots.js` run `node bots.js 300` (add `--seed N` to repeat a read exactly). Simulated runs, for rough balance reads only.
- `golden.txt` the bots on fixed seeds, one line per spin and shop. `node test.js` fails if it changes. Meant to change: `node bots.js --save-golden` and log why in `GOLDEN.md`.
- `pagecheck.js` run `node pagecheck.js` after `node build.js`. Plays the built page at phone size (390x844) on a fixed seed: the walkthrough a new save is offered, hints, How to play and Skip, then a first run, a full run to the win screen, a run with everything unlocked on a harder challenge, every shop flow. Compares each screen's text with `page_ref.txt`. Fails on page errors or a screen wider than the phone. Needs Playwright. Meant to change the words: `node pagecheck.js --save` and say why in the commit.
- `saves/` one mid-run save per save version. `node saves/make.js` writes the current one; older ones must be refused.

The gate before shipping: `node test.js`, `node build.js`, `node pagecheck.js`. All three must pass.

Design: `../CORE_SYSTEMS.md` and `../systems/`. Decisions: `../DECISIONS.md`. Tutorial plan: `../TUTORIAL.md` (update it with every new system).

`probe.js` is the playtest probe: how far a bot gets when it buys only one kind of offer or one modifier, as each character, and when it starts with one Posseman and buys nothing (one line per Posseman). Run `node probe.js` (about 20 minutes). A read for finding dead or dominant things, not a balance target.

Measuring tools (bot curves, careers, one Posseman at a time, the screen-fit check): `../tools/README.md`.
