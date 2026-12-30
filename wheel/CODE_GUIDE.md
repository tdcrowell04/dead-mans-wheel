# A guide to the code

For someone opening this code for the first time, whether you write code for a living or have never read any. It takes about twenty minutes. After it you should be able to find where anything in the game lives and follow what happens when a player taps Spin.

It does not list every file. `src/README.md` does that.

## What the game is, as code

- The game is one web page: `wheel/index.html`. Nothing runs on a server.
- That page is **built**. Never edit it. The source is in `wheel/src/`, and `build.js` joins it into the page.
- It is plain JavaScript, HTML and CSS. There is no framework and no library in the game itself.
- Three tools are installed for working on it, and none ends up in the game: esbuild (joins the files into one script), Prettier (keeps the code's layout the same everywhere) and ESLint (finds a name that is used but never declared, such as a forgotten import).

## Run it

You need Node 22.18 or newer.

```
cd wheel
npm ci                 # once: installs the three tools
cd src
node build.js          # writes ../index.html
node test.js           # the rule checks
```

Then open `wheel/index.html` in a browser. Turn a phone sideways, or make the window wide and short.

## Three ideas that explain most of it

**1. The rules and the screens are separate.**

- `src/engine/` is the rules: what a bet covers, where the ball lands, what a spin scores, what the shop sells. It knows nothing about the screen. The tests and the bots run it with no browser at all.
- `src/screen/` is the screens: what is drawn and what a tap does. It never works out a score or a chance itself. It asks the rules.
- The screens reach the rules through one door, `src/engine.js`. In the screen code that door is called `engine`, so `engine.spin(...)` is the rules' `spin`.

**2. A run is one object.**

Everything about the game in progress is in one object called `run`: the wheel, the chips, the chamber, the Possemen, the cash, the round, and which screen it is on (`run.phase`). `newRun` in `engine/run.js` lists every field with a note. That object is what gets saved, so closing the page and opening it again loses nothing.

`run.phase` is one of five words, and each is a screen:

| `run.phase` | Screen |
| --- | --- |
| `floor` | the floor's bill, before its first round |
| `place` | the betting screen |
| `result` | what the spin scored |
| `shop` | the shop |
| `over` | the end of the run |

Progress between runs (what is unlocked) is a second object, `profile`.

**3. Numbers and things are data.**

- Every number in the game is in one object, `CFG`, in `engine/config.js`. A balance change is a change to that file and nowhere else.
- Each kind of thing is one entry in a table: Possemen in `POSSE`, chamber modifiers in `MODS`, chip abilities in `ABILITIES`, bosses in `BOSSES`, characters in `CHARS`, shop offers in `OFFERS`. Adding a thing is adding an entry. No other code names a specific one.
- The words on a card are built from the numbers, never typed beside them. Change a number and the card changes with it.

## The map

| Where | What |
| --- | --- |
| `src/engine/` | the rules, one file per topic (19 files) |
| `src/engine.js` | the door: the list of what the rest of the code may use from the rules |
| `src/page.js` | everything that runs when the page opens, in order |
| `src/screen/` | the screens, one file per screen or job (15 files) |
| `src/page.css`, `src/page.html` | the styles, and the page's shell |
| `src/test.js` | the rule checks |
| `src/bots.js` | bots that play runs, for rough balance reads |
| `src/pagecheck.js` | plays the built page in a browser and compares every screen's words |
| `tools/` | measuring tools: bot curves, the screen-fit check |

Every file opens with a comment saying what it holds. A name is declared in exactly one file, so searching the folder for a name finds its home.

## Follow one spin

The player has put chips down and taps Spin. Here is the whole path.

**1. The button.** The betting screen (`screen/betting.js`) drew a button with a name on it:

```js
'<button class="b big u" data-a="spin"'
```

Every button in the game carries `data-a`, the name of its action.

**2. The tap.** The page has one tap handler for the whole game, `handleTap` in `screen/taps.js`. It reads the name and finds the matching branch:

```js
} else if (action === 'spin') {
  const placed = betsNow(),
    was = wasNow();
  const result = engine.spin(state.run, guided ? engine.walk.land(state.run) : undefined);
  if (result) {
    state.selected = null;
    if (guided) engine.walk.after(state.run, tap);
    save();
    animate(result, placed, was);
    return;
  }
}
```

In words: remember what was on the table, ask the rules to spin, and if the spin happened, save and play the roll. (`guided` is the tutorial, where the ball lands where the lesson says.)

**3. The rules.** `engine.spin` is `spin` in `engine/spin.js`. It picks where each ball lands, scores each ball with `scoreAt` (`engine/scoring.js`), adds the score and the cash to the run, and sets `run.phase` to `'result'`. It returns `result`: everything the spin did.

By the time `spin` returns, the spin is over and decided. Nothing after this changes the outcome.

**4. The roll.** `animate` in `screen/roll.js` only shows what was decided: the wheel turns, the ball lands in the pocket the rules chose. When it ends, it calls `render()`.

**5. The draw.** `render` in `screen/render.js` saves the run, looks at `run.phase`, and draws that phase's screen:

```js
state.run.phase === 'floor'
  ? floorScreen()
  : state.run.phase === 'place'
    ? placeScreen()
    : state.run.phase === 'result'
      ? resultScreen()
      : state.run.phase === 'shop'
        ? shopScreen()
        : overScreen(),
```

The phase is `'result'`, so `resultScreen` (`screen/result.js`) draws, and the tally plays.

Every tap in the game has this shape: **`handleTap` reads the action, the rules change the run, `render()` draws the run.** A screen is drawn from scratch from the run each time. Nothing on screen is the truth; the run is.

## Reading one piece: the Drifter

A Posseman is the smallest complete thing in the game, so it is a good first read. The Drifter saves up Mult on spins that miss and pays it out on the next hit.

His numbers, in `engine/config.js`:

```js
drifter: { name: 'Drifter', rarity: 'uncommon', mult: 1 },
```

What he does, in `engine/posse.js`:

```js
drifter: {
  mult: (ball, actor) => (ball.hit ? actor.me.v * actor.N.mult : 0),
  land: (posseman, result) => {
    posseman.v = result.hits.length ? 0 : posseman.v + 1;
  },
  value: (posseman) => '+' + posseman.v * CFG.posse.drifter.mult + ' Mult saved',
  text: () =>
    'Saves +' +
    CFG.posse.drifter.mult +
    ' Mult each spin with no hit. The next spin with a hit gets it all, then it starts over.',
},
```

Line by line:

- `mult` is the Mult he adds to a ball. If the ball hit, it is his saved count (`actor.me.v`) times his number (`actor.N.mult`, the `mult: 1` above). If not, 0.
- `land` runs after each ball. If any chip hit, his count goes back to 0. If none did, it goes up by 1.
- `value` is the short line on his card saying where he stands now.
- `text` is the sentence on his card. It is built from his number, so it cannot disagree with what he does.

That is all of the Drifter. The rest of the code never mentions him by name. The comment above `POSSE` lists every kind of line a Posseman can have.

## If you are new to JavaScript

These are most of the marks you will meet. Each example is from the Drifter above.

| You see | It means |
| --- | --- |
| `const name = ...` | a name for a value that will not be given a new value |
| `{ name: 'Drifter', mult: 1 }` | an object: a set of named values. `thing.mult` reads one |
| `[60, 90, 150]` | a list. `list[0]` is the first, `list.length` is how many |
| `(ball, actor) => ...` | a function: given a ball and an actor, it gives back what follows the arrow |
| `a ? b : c` | if `a` is true then `b`, otherwise `c` |
| `'Saves +' + number + ' Mult'` | text joined together with a number in the middle |
| `===` | "is exactly equal to" |
| `list.map(...)`, `list.filter(...)` | make a new list by changing each item, or by keeping only some |
| `import { CFG } from './config.js'` | this file uses `CFG`, which lives in `config.js` |
| `export` | other files may import this |
| `// ...` and `/* ... */` | a comment, for people; the computer skips it |

Three names appear everywhere: `run` (the game in progress), `CFG` (the numbers) and `state` (what the screen remembers, next section).

## What the screen remembers

Some things are about the screen and not the game: which chip is under your finger, which card is open, whether the ball is rolling. They are all fields of one object, `state`, in `screen/state.js`. Each field has a line saying what it is and who sets it.

Nothing else in the screen code changes over time. If you are hunting a screen bug, the cause is a field of `state` or a field of `run`.

## Common jobs

| To | Do this |
| --- | --- |
| change a number (a price, a target, a payout) | edit it in `engine/config.js` |
| change a sentence that states a rule | find it in `engine/words.js`, or in the table entry's `text` |
| add a Posseman | one entry in `POSSE` (`engine/posse.js`), plus name, rarity and numbers in `CFG.posse` |
| add a chamber modifier, ability, boss, character or shop offer | one entry in its table, plus its numbers in `CFG` |
| add a button | draw it with a `data-a` name in its screen's file; add a branch for that name in `handleTap` |
| remember something new on screen | a new field in `state`, with its line |
| run something when the page opens | add it to `page.js`, in its place in the order |
| change how a screen looks | its file in `screen/` for what is drawn, `page.css` for the styles |

The full steps for shipping a change, with the docs to update, are in `HANDOFF.md` under "Procedures".

## Before you ship

Four checks. All must pass.

| Run | From | What it proves |
| --- | --- | --- |
| `npm run format:check` | `wheel/` | the code's layout is the house layout (`npm run format` fixes it) |
| `node build.js` | `wheel/src/` | the page builds |
| `node test.js` | `wheel/src/` | every rule still does what its check says, the bots' recorded run is unchanged, and no file uses a name it has not declared or imported (ESLint; `npm run lint` from `wheel/` runs that part alone in a second) |
| `node pagecheck.js` | `wheel/src/` | the built page plays through with no error and every screen's words are unchanged (about 6 minutes; needs Playwright) |

Two of the checks compare against a recording: `golden.txt` (what the bots did, spin by spin) and `page_ref.txt` (every screen's words). If you did not mean to change play or words and one of them differs, you broke something. If you did mean to, save a new recording and say why: `GOLDEN.md` and the top of `pagecheck.js` say how.

## Rules that will trip you

- **Do not rename a field of `run` or `profile`.** They are in players' saved games. If the run's shape changes, raise `SAVE_V` (`engine/basics.js`) and follow `HANDOFF.md`. Some of these fields have short names from early on, so a Posse rule reads `ball.R` (the run), `ball.p` (the pocket), `actor.me` (the Posseman's saved state) and `actor.N` (his numbers). `src/README.md`, "Names", lists them.
- **One route for every sum.** A score comes from `scoreAt`, a chance from `odds` and `weights`, a chip's bet from `stakes`. The previews on the betting screen and the real spin use the same functions, which is why a preview is never wrong. Do not work one out a second way.
- **Only `page.js` does anything when the page opens.** A file in `screen/` or `engine/` only declares things. That is what lets the files import each other in any order.
- **No number beside a word.** If a card says "+2 Mult", the 2 comes from `CFG`.
- **Read the source, never the built page.** In `index.html` the code has lost most of its comments.
- **Never name one specific Posseman, modifier or boss outside its table.** If the core code needs to know something about a thing, the thing's entry says it.
- **The bots only do what a tap can do.** They never write to the run directly.

`ARCHITECTURE.md`, "What must remain true", has the full list and the test that guards each line.

## Where it is still rough

Said plainly, so you are not surprised:

- A few functions are very long: `sceneSVG` (the saloon), `wheelSVG`, `ballHTML`, `playTally`, `animate`, `startScreen` and `handleTap`. They work and are checked, but they are a long read.
- Screens are built by joining text into HTML. It is simple and fast, and it is wordy.
- About 150 CSS class names are short (`.sil`, `.cyl`, `.pm`). `page.css` is the place to look one up.
- The short field names above (`ball.R`, `actor.me`) are kept because they are saved or shared data.
- A few sentences live outside `words.js`.

## Read next

| For | Read |
| --- | --- |
| every file and what it holds | `src/README.md` |
| the game's design | `CORE_SYSTEMS.md`, then `systems/` |
| how to work here, and what is next | `HANDOFF.md` |
| why things are the way they are | `DECISIONS.md` |
| the rules the code must keep | `ARCHITECTURE.md` |
