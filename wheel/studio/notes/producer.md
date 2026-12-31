# Producer's notebook

Read all of this at the start of a session. Add to the log at the end of every task. Keep "What I know" true.

## What I know

The standing rules, the procedures and the state of the project are in `wheel/HANDOFF.md`. This notebook is for how to run the studio well.

### Working with Triston

- He wants only the words the situation needs. Short, plain reports. No em dashes.
- He approves design, screens and balance. Flag every call made without him.
- He wants an honest view, not agreement. When I buried a recommendation under caveats he read it as "so it doesn't really make sense to do?". Lead with the answer.
- One thing at a time: pitch, his OK, build that one thing, ship, he plays it.
- Say "updated the artifact", never "published".
- He plays on an iPhone. Nothing is verified on one here; say so.
- Story, lore and Silas's lines are his. Mine are placeholders.

### Running the roles

- A role knows only its role file, its notebook and the task I write. Put his words, what is approved and what is out of bounds in the task.
- Give QA the change and what it should do, not my opinion of it. An agent handed my conclusion tends to hand it back.
- One role edits the game's source at a time. Roles that only read can run together.
- Check the notebook entry before accepting work.
- Agents cost time and usage. A small fix he named exactly does not need the pipeline. The ship checks always run.

### Calls I made setting this up (2026-12-28), his to overrule

- An older standing rule says "One AI agent at a time, if any". He has now asked for a studio of roles. I read the old rule as: never two agents changing the game at once. So one role edits the source at a time.
- No art role and no story role.
- The producer is the main session, not a separate agent.

## Log

### 2026-12-28, studio set up

Triston: "I want to set us up like an actual game studio, where I can assign 'employees' to specific tasks", and "ensure that they write down all of their notes as a normal employee would that way it's always referenced for memory".

Set up: five role files in `.claude/agents/`, the `studio-task` and `ship` skills, a notebook per role in `wheel/studio/notes/`, the handbook `wheel/studio/README.md`, a `CLAUDE.md` at the repo root so every session starts from the same place, and the measuring scripts moved from a temporary folder into `wheel/tools/`.

The notebooks were seeded by me from the work so far. The roles themselves have not written in them yet.

### 2026-12-28, first task run through a role: QA on the swap of starting uncommons

Ran the QA tester on the swap shipped earlier today, as a trial of the setup. It read its notebook, tested for about 40 minutes, wrote its entry and its tricks, and edited nothing else.

It found something I got wrong. I had told Triston that existing profiles "keep what they already unlocked". They do not keep Gambler, Horseshoe, Squatter, Wrangler or (under 2 bosses beaten) Doc: those were open from the start, so they were never in a profile's unlocked list, and a profile whose counts do not meet the new goals loses them without a word. Corrected in my report to him. Whether to give them back to older profiles is his call.

It also found two things older than the swap: Reset unlocks leaves a saved run alone, and the goal list is two to three screens down the start screen.

What I would do differently: run QA before shipping, not after. This one shipped on tests and my own read, and my read was wrong. That is the reason step 4 of the workflow exists.

What to know next time: a full QA pass on a ladder change took about 40 minutes. Say so when pitching.

### 2026-12-29, older profiles after the swap

Triston: "Leave profiles alone". Logged in the decisions log; nothing built. The role agents now load by name in this session (balance-designer, engineer, qa-tester, ui-designer, wording-reviewer), and so do the `studio-task` and `ship` skills.

### 2026-12-29, the tutorial rebuild: build step

Triston asked for the tutorial to cover everything, leave no hint boxes in a run, and feed into a real run; then chip types and abilities in, bosses as one general lesson; then an extra chip the player removes.

The engineer built it in its own worktree (`isolation: worktree`), in about 65 minutes. That kept the live page untouched while a long build was half done, and let me end my turn without pushing unfinished source to main. Do this for any build longer than a few minutes.

A change of plan mid-build (the extra chip) went to the engineer as a message and was picked up without a restart.

QA and the wording reviewer were pointed at the worktree, not the main checkout, so nothing ships before they pass. Each role's notebook entry is written in the worktree copy and comes over with the merge.

What to know: a worktree lives under `.claude/worktrees/`, which is now in `.gitignore`. The engineer left the docs that describe the old tutorial alone, as told; they are mine to update at step 6.

### 2026-12-29, the tutorial rebuild: QA, wording, fixes, ship

The first task through the whole workflow. Order it actually ran in: engineer (65 min), then QA (47 min) and the wording reviewer (4 min) together, engineer again (42 min), QA again (28 min), engineer a third time (18 min), QA a short third time, then my own gate on the merged copy.

What worked:
- QA and wording at the same time, both reading the engineer's worktree. Neither edits the game, so they do not collide.
- Holding the wording fixes until QA reported, so the engineer made one pass and QA was not testing a moving target.
- Resuming the same engineer and the same tester with a message for each new pass. They kept their context and needed no second briefing.
- Giving QA the engineer's claims as "to be tested, not believed". It found four defects in the fixes that the engineer's own checks had passed.

What went wrong:
- The engineer's second pass fixed "the panel covers the chamber" by keeping the cylinder in view, which squeezed the table at the small size. It had measured "nothing overflows the screen", which a too-narrow box does not do. QA caught it from the screenshot. Ask for the screenshot to be looked at, not only measured.
- I wrote docs in the main checkout while the build was still in review. That left uncommitted changes I could not push without describing a tutorial that had not shipped, so I had to wait in the turn. Next time write the docs in the worktree too, or last.

What to tell Triston when pitching: a change this size is about four hours of studio time, most of it QA and the checks.

Calls made without him are in the decisions log under this date.

### 2026-12-29, readability pass, steps 1 and 2

Triston: "Start readability pass", for contractors and because the code is on show.

One engineer task for two steps, one local commit per step in its worktree, so each could be brought over on its own with a fast-forward. That worked well: the worktree branch started from main's head, and nothing else landed on main in between.

The proof that mattered was not the engineer's. Its 299 identical screenshots were all at one size. QA compared at the sizes it had skipped, with element boxes, styles and storage as well as pixels, and swapped saves between the two builds. Same verdict, but now it is known and not assumed. For a "nothing changes" task, give QA the claim and the list of where the builder did not look.

Still unknown after all of it: Safari. There is no WebKit here. Say so every time.

A role's own file (`.claude/agents/`) is not the role's to edit. The engineer left them alone and told me; I updated them.

### 2026-12-29, readability pass, step 3 (names)

Triston: "Start step 3". Engineer in a worktree, three local commits (rules, screen, tests and tools), fast-forwarded. QA after.

What made the task safe was the list of what must NOT be renamed (saved fields, log keys, CFG keys, storage keys, CSS classes, exports). Write that list first for any rename.

QA's best proof was not playing: it resolved every identifier in the old and new built pages to its declaration and paired them one to one. That rules out a missed rename on a line no run reaches. Ask for that kind of proof whenever a change claims "same program".

I showed Triston `spin` before and after. He is learning to read the code; a before and after of something he has already seen is worth more than a count of names.

Old docs still say `R` and `P`. I left the history alone and pointed it at the glossary.

### 2026-12-29, readability pass, step 4a (rules as modules)

Triston: "go ahead and finish all the steps". Engineer in a worktree, four commits; a fresh QA agent after (the old one had done three long tasks; a new one reads the notebook and starts clean, and the notebook was enough).

The first commit made every script an ES module with the built page byte-identical, before any split. A provable step first, then the risky one, is the pattern to ask for.

Asking QA to import each module first, alone, was worth it: a cycle that only works in one load order is the bug a contractor would hit, not a player.

Missed in my brief: the bundler strips comments from the built page. Triston's worry was the code people can see on itch. I should have asked what the built page would look like, not only whether it behaved the same. Told him.

QA lists what it did not reach. Carry that list into the next task's brief every time, or it is never reached.

### 2026-12-30, readability pass, step 4b (the screen's state object)

Engineer in a worktree, three commits; a fresh QA agent after. QA took 70 minutes against my 30. Budget an hour for a "nothing may change" pass on the screen code.

Carrying QA's "not reached" list into the next brief worked: all five missed buttons were reached, by both the engineer and QA.

QA said its general real-timer run missed a planted fault that only an aimed check caught. So broad side-by-side play is not proof for timing code; name the timing paths in the brief.

The engineer added a write (`useProfile`) to a handle I had asked to be read-only, and said so. That is the right way round: make the call, flag it. I asked QA what it allows; nothing new.


### 2026-12-30, readability pass, steps 4c and 5 (screen modules, the guide)

Engineer in a worktree, eight commits, 64 minutes; a fresh QA agent after, 26 minutes. Verdict identical. The brief named the timing paths, the five rare buttons, Hard, and "where the builder did not look"; QA reached all of it.

The useful find was not a difference. QA deleted one import and the whole gate still passed: build, 114 tests, page check. The page threw only when that button was tapped. A "nothing changed" QA pass is also the moment to ask "what mistake does this new structure make easy, and would the gate catch it?" Put that question in the brief for any structural change.

I wrote the guide while QA ran, in the scratch folder, from the merged source. Writing it into main would have blocked the fast-forward. Drafting docs for the next step during a QA pass saves an hour.

The guide follows one tap from the button to the draw and reads one Posseman line by line. A list of files does not teach anyone; `src/README.md` already is that list.

The repo's front page still describes the old game. Not mine to change (the old game is to be left alone); told Triston.

### 2026-12-30, the gate catches a forgotten import

QA's find from 4c, fixed the same day. Engineer in a worktree, 12 minutes; no QA pass, because no game file changed and the built page is byte-identical. I planted QA's fault on main myself after the merge and watched the tests fail. For a tooling change, re-plant the fault yourself: that is the QA.

The engineer put the check inside `node test.js` and not as a fifth command, and found why: `npm run lint` in a fresh clone silently used a different ESLint that happened to be on the machine. A check that runs the pinned tool by import cannot do that.

A shell pipe hides the exit code (`node test.js | tail` reports tail's). Write the output to a file and read `$?`.

QA's notebook (line 14) still says the gate does not catch a missing import. It is QA's to correct: say so in its next brief.

### 2026-12-31, the old game scrapped, the repo's front page

Triston: "Squeezed copy" and "the repo needs redone we're scrapping the old game". The second could mean three sizes of job, one of them deleting files and one moving every path, so I asked once with the three laid out and a recommendation. He picked the middle one in one tap. Ask when the sizes differ that much; do not guess at a delete.

Before deleting a page, look inside it. The old game held his Silas drawing at full size and in layers, the eyes layer among them, and nowhere else in the repo had them. They are in `src/art/originals/` now.

The root page became a redirect, so three links keep working: the old one, the friends' `/wheel/` one and his Home Screen app. Checked in a browser with scripts on and off.

The wording reviewer took a minute on the front page and caught "this page", which on GitHub reads as the README itself. Public words outside the game are worth the same minute.

Not done, his to settle: the game's name (the repo says Dead Man's Wheel, the page says Roulette builder); whether the itch copy keeps `wheelTools`.

### 2026-12-31, the coding course

Triston asked for a full course that teaches him to read and write the game's language, in an interactive artifact, taught the way he learns. Not a studio task (no play, screen or player words change), so no pipeline; the roles were not used. I asked four questions once (device, session length, how he learns, what material) and he answered in taps: computer, varies, "show me, then I try", his game's code. Two follow-ups from him changed the build: he types code in the page itself, and he wants files and the things outside his game.

What worked:

- Build the engine and one whole floor myself first, get it passing a checker, and give him the link early. The finished floor then served as the model for the rest.
- One written brief (`notes/AUTHORING.md` in the artifact) with the format, the rules, the checker and the syllabus for every floor, so eight writers could work at once without seeing each other's floors. Each floor's entry lists what he already knows by then.
- A checker the writers had to pass: every example runs, every "what does it print" answer is what it prints, every answer passes its tests, every starting file fails them. Then my own sweep through the real page, because a checker that calls the runner directly does not prove the page.
- The writers' reports named engine limits (a printing loop sent over a million lines; examples that wait lost their output; choices always listed the right answer first; a misleading message for a default export). Fixing those in the engine fixed them for every floor.

What I would do differently: decide before writing the brief which topics the game really uses. I listed some as "not in the game" from a rough count (null, destructuring, default parameters, Set, promises, regular expressions) and three writers had to correct me from the source. Count first, with the exact pattern, then write.

The syllabus said the game has an escape function for HTML. It has none. A writer checked and taught it as "your game does not do this, and here is why it gets away with it". The same writer found the one place outside text reaches the page (`warn()`); logged under rough edges, not changed.

Not done: nobody has taken it as a beginner. The first real test is Triston on floor 1. Read his progress in the artifact's database before suggesting what he studies next.

