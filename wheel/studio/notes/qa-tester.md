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

### Defects found before, worth trying again on any change near them

- A chip kept on the table showed the wrong win under the same-spot boss.
- Two start-screen goals said the same thing in different words ("Win a run" and "Win a run on Normal").
- A hint's "Got it" button did nothing on his iPhone, and taps froze. The cause was never confirmed. Report anything that could block a tap: an invisible layer over a button, a button under another.
- Closing and reopening once left the stage drawn too big. Saving on every action and a main menu with Resume came out of that.

### What I can never check here

A real iPhone. Touch, the Home Screen app, safe areas, and Chrome on iOS. Say so in every report. Nothing since the kind-line colour fix has been seen on a real iPhone.

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up.
