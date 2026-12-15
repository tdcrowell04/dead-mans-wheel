# Roulette builder source

- `engine.js` the rules. Every number lives in `CFG`. Shop offers (`OFFERS`) and ball finishes (`FINISHES`) are each one data entry. Shared by the page, the tests and the bots.
- `page.html` the UI template. `{{engine}}` is replaced with the engine at build time.
- `build.js` run `node build.js` to write `../index.html`, the playable page.
- `test.js` run `node test.js`. Rule checks; all must pass before shipping.
- `bots.js` run `node bots.js 1000` (add `--seed N` to repeat a read exactly). Simulated runs, for rough balance reads only.
- `golden.txt` the bots on fixed seeds, one line per spin and shop. `node test.js` fails if it changes. Meant to change: `node bots.js --save-golden` and log why in `GOLDEN.md`.
- `pagecheck.js` run `node pagecheck.js` after `node build.js`. Plays the built page at phone size (390x844) on a fixed seed, every screen and shop flow, and compares each screen's text with `page_ref.txt`. Fails on page errors or a screen wider than the phone. Needs Playwright. Meant to change the words: `node pagecheck.js --save` and say why in the commit.

The gate before shipping: `node test.js`, `node build.js`, `node pagecheck.js`. All three must pass.

Design notes: `../IDEAS.md`. Tutorial plan: `../TUTORIAL.md` (update it with every new system).

`probe.js` is the playtest probe: for each shop offer and each finish, how far a bot gets when it buys only that. Run `node probe.js` (about a minute). A read for finding dead or dominant things, not a balance target.
