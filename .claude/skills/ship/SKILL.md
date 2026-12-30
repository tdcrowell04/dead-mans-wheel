---
name: ship
description: The Wheel's ship checks and release steps - build, tests, golden run, page check, commit as Triston, push to main, update the artifact. Use every time a change to wheel/ is ready to go out, however small. Nothing ships without it.
---

# Ship one change

Run from `wheel/src`. Do not edit files in `src/` while a check runs. The whole gate takes about ten minutes; run it in the background and wait for it.

## 1. Checks, in this order

0. From `wheel/`: `npm ci` once in a fresh container, then `npm run format:check`. If it lists a file, run `npm run format` and look at what changed. The build needs the install too (the bundler), and so do the last two checks of `node test.js` (ESLint and the stale-build check); bots and tools do not.

1. `node build.js`
   Writes `../index.html` and stamps the build. `test.js` fails with "index.html is stale" if this is skipped.
2. `node test.js`
   Read the exit code. It stops at the first failure and prints `FAILED: name`. Near its end ESLint fails on a name used but not declared or imported, with file, line and name.
3. Only if play was meant to change (the golden-run test fails and the change is the reason): `node bots.js --save-golden`, add a line to `GOLDEN.md` saying why and whose decision it was, then `node test.js` again.
4. `node pagecheck.js`
   Only if the words on screen were meant to change: `node pagecheck.js --save`, then `node pagecheck.js` again. Say why in the commit.
5. For a change to the betting screen: from `wheel/tools`, `node fit/matrix.js "<full path to wheel/index.html>" <tag>`. No failures.
6. For a change to how something looks: take a screenshot at 734x372 and look at it.

If a check fails, stop and fix the cause. Never skip, weaken or delete a check to get through.

## 2. Commit and push

Nothing uncommitted is left behind, including notebooks and docs.

```bash
git add -A wheel .claude CLAUDE.md .gitignore
```

```bash
git -c user.name="Triston" -c user.email="tdcrowell04@users.noreply.github.com" commit
```

The message says what changed and why, with his words where he gave them. End it with the attribution lines the session gives. Do not name a model in it.

```bash
git push origin HEAD:main
```

Push the same commit to the session's `claude/...` branch as well, if there is one. GitHub Pages serves from `main`.

## 3. Update the artifact

Only when `wheel/index.html` changed. The artifact's slug and how to update it are in `wheel/HANDOFF.md`. Publish the built `wheel/index.html` as `index.html` over the latest version, and keep its database declaration.

Say "updated the artifact". Never "published".

## 4. Before a public release (itch, Steam)

Not for a normal ship. Follow "Before a public release" in `wheel/HANDOFF.md`: `CFG.playtest` goes to false, which takes out Copy run and Reset unlocks.
