# Roulette builder source

- `engine.js` the rules. Every number lives in `CFG`. Shop offers (`OFFERS`) and ball finishes (`FINISHES`) are each one data entry. Shared by the page, the tests and the bots.
- `page.html` the UI template. `{{engine}}` is replaced with the engine at build time.
- `build.js` run `node build.js` to write `../index.html`, the playable page.
- `test.js` run `node test.js`. Rule checks; all must pass before shipping.
- `bots.js` run `node bots.js 1000`. Simulated runs, for rough balance reads only.

Design notes: `../IDEAS.md`. Tutorial plan: `../TUTORIAL.md` (update it with every new system).
