# QA tester's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### Who plays this and how

- Triston plays on an iPhone held sideways, in Chrome and as a Home Screen app, mostly on the GitHub copy. His friends play on the GitHub link.
- His friends' first reaction: fun, but confusing. They thought cash was what they were betting with and did not know what the score was. Anything that could confuse a newcomer is worth reporting.

### What the automatic checks already cover

- `node test.js`: the rules, 110 checks, and the golden run (seeded bots, every spin and shop).
- `node pagecheck.js`: plays the built page on a fixed seed and compares the text of every screen with a saved copy. It catches changed words and page errors. It does not look at the screen.
- `tools/fit/matrix.js`: the betting screen only, every state at seven sizes.

So the gaps are mine: how a screen looks, screens other than the betting screen, saving and reloading, a new profile against a full one, and anything that takes more than one step to reach.

### Getting around the page

- Open `wheel/index.html` as a `file://` page with Playwright.
- A new save is offered the walkthrough. `button:has-text("Skip")` skips it. Then `[data-a=new]` starts a run and `[data-a=enter]` enters the floor.
- Buttons carry a `data-a` name. Use those, not positions.
- Make the page repeatable by replacing `Math.random` with a seeded one in an init script. `tools/fit/lab.js` shows how, and can force the betting screen into a given state.
- The start screen has playtest buttons: Copy last run, and Reset unlocks (which asks first).
- Progress between runs is a profile kept in the browser's storage. A fresh browser context is a new profile.
- Inside `page.evaluate` the page's own `R` (the run), `P` (the profile) and `RB` (the engine) can be read by name. Storage keys: `rb-profile`, `rb-run` (the saved run, with `runId` and `fresh`), `rb-last`.
- The goal list is the last `.seat` in the start screen's right column (`.scr`). It starts about 700 to 800px down, under the characters and the rules, so a screenshot of the start screen shows none of it: scroll that seat into view first.
- Fast play: in an init script make `setTimeout` fire at once (pagecheck.js does this). To see many shops, set `RB.CFG.targets` to 1 and raise `RB.CFG.cash.start` on the live page. Both are lost on reload, so set them again after every reload. Say in the report that the knob was used.
- Spin is off until a chip is down. To lose on purpose, raise `RB.CFG.targets` to a huge number and play normally.
- An older build to make an honest old profile or old saved run with: `git show <commit>:wheel/index.html > scratch/old.html`, play it, read its localStorage, and put that into today's page. Check the build stamp on screen first: HEAD moves while you work.
- Putting storage into a page: open the page, `localStorage.setItem`, wait about 400ms, reload, then check it took. Two traps cost me an hour on 2026-12-28. Headless Chromium sometimes hands a reloaded `file://` page an empty sessionStorage, so never use a sessionStorage flag to mean "already seeded". And a `setItem` followed at once by reload is sometimes not seen by the reloaded page. Both are the browser here, not the game: the same flow with a pause passes every time.
- A play loop that seems to hang is on a screen it does not know. Wrap it in a timeout that prints the buttons on screen.

### Defects found before, worth trying again on any change near them

- A chip kept on the table showed the wrong win under the same-spot boss.
- Two start-screen goals said the same thing in different words ("Win a run" and "Win a run on Normal").
- A hint's "Got it" button did nothing on his iPhone, and taps froze. The cause was never confirmed. Report anything that could block a tap: an invisible layer over a button, a button under another.
- Closing and reopening once left the stage drawn too big. Saving on every action and a main menu with Resume came out of that.
- Moving something that was open from the start behind a goal takes it away from every existing profile whose counts do not meet the goal (2026-12-28: Gambler, Horseshoe, Squatter, Wrangler, Doc). Nothing on screen says so. Check an older profile on any change to `CFG.unlocks`.
- A run takes its list of unlocks when it starts. So Reset unlocks does not touch a saved run (Resume still offers everything), and a run saved by an older build keeps its hired Possemen and its shelf but its next shelves follow the new table.

### What I can never check here

A real iPhone. Touch, the Home Screen app, safe areas, and Chrome on iOS. Say so in every report. Nothing since the kind-line colour fix has been seen on a real iPhone.

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up.

### 2026-12-28, the swap of starting uncommons (build d592fa4)

Task: a new profile starts with Drifter, Banker, Moneylender, Scout, Matchmaker, Cartographer, Hoarder; ten other uncommons sit behind goals.

What I tried:

- Engine in Node: the table (40 unlocks, the ten goals, the seven open), 400 seeded bot runs on a new profile with rerolls, each of the ten goals one short and then met through `bank`, a full posse of starting uncommons in the shop, `resetProgress` against `newProfile`.
- The real page, real taps, 734x372, 844x390, 640x360: 14 runs on a new profile on easy targets (about 1,300 shop reads), the start screen's goal list and every button, the end screen's notice, save and reload at the table, in the shop and on the end screen, goals met from one short (Doc, Squatter, Bounty Hunter) and then found on the next run's shelf, the cards of Horseshoe, Doc, Wrangler and Squatter.
- Older profiles: four hand-made ones, and an honest one made by playing the build before the swap (8fb1ff5's page, stamp dc53ee8) with a run saved in its shop holding Gambler, Squatter and Doc and a Wrangler on the shelf.
- Reset unlocks: asks first, a tap elsewhere cancels, the result equals a new profile; also with a saved run waiting.
- `node test.js` (110 passed), `node pagecheck.js` (2,255 screens identical), and the source builds to the page that is checked in.

What I found:

1. An existing profile loses Possemen it could hire the day before: Gambler, Horseshoe, Squatter, Wrangler, and Doc if it has beaten fewer than 2 bosses. They were open from the start, so they were never in its unlocked list and are not kept. No notice.
2. Reset unlocks leaves a saved run alone: Resume run still offers everything. Older than this change.
3. The goal list is two to three screens down the start screen. Older than this change.

Everything else passed. No page errors anywhere.

Not checked: a real iPhone; Hard and Harder on the page; the six highest goals met by real play (engine and old-profile checks only); whether a first run now stalls (the balance designer's call); the fit matrix (the betting screen was not touched).

Tricks: all added under "Getting around the page" above.
