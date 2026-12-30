# The studio

How work on the Wheel is organised. Triston is the owner. Claude is the producer and runs the other roles as agents.

## Who decides

- **Triston** approves every change to design, screens and balance before it is built. Story and lore are his to write. No role changes the game on its own judgment.
- **The producer** decides who works on a task and whether the work is good enough to bring to Triston. Every call the producer makes on its own is flagged in the report.
- **Every other role** proposes and builds. If a role thinks the task is wrong, it says so in its report instead of doing something else.

## The roster

| Role | Does | Edits | Notebook |
|---|---|---|---|
| Producer | Takes the request, pitches, assigns, checks the work, ships, reports | Docs, decisions log | `notes/producer.md` |
| Balance designer | Measures with bots, proposes numbers | Nothing in the game | `notes/balance-designer.md` |
| Engineer | Rules, page code, tests | `src/` | `notes/engineer.md` |
| UI designer | Screens and layout | `src/page.css`, `src/page.html`, `src/screen/`, `src/page.js` | `notes/ui-designer.md` |
| QA tester | Plays the built page and tries to break it | Nothing in the game | `notes/qa-tester.md` |
| Wording reviewer | Plain-English check of every player-facing line | Nothing in the game | `notes/wording-reviewer.md` |

There is no art role (no generated images; the only picture is Triston's drawing of Silas) and no story role (the story is his).

Each role's job description is in `/.claude/agents/<role>.md`.

## The workflow for every task

The full steps are in the `studio-task` skill (`/.claude/skills/studio-task/SKILL.md`). In short:

1. **Pitch.** The producer says in a few lines what will change. Balance and screen pitches come with numbers or a picture from the role that owns them.
2. **Triston's OK.** Nothing is built before it.
3. **Build.** The engineer or the UI designer builds that one thing.
4. **QA.** A tester who did not build it plays it and tries to break it.
5. **Wording.** Any line a player will see goes past the wording reviewer.
6. **Docs.** Decisions log, tutorial plan, system notes, and each role's notebook.
7. **Ship.** The `ship` skill: checks, commit, push, artifact.
8. **Report.** What changed, what was checked and how, what was not checked, and every call made without him.

Small fixes (a typo, one number he named) skip steps 1 to 5 where they do not apply. Nothing skips step 7.

## Notebooks

An agent remembers nothing from one task to the next. Its notebook is its memory, so it is kept like a real employee's.

- **Read first.** Before any work, a role reads its whole notebook.
- **Write before reporting.** Before it hands work back, a role adds a dated entry to its log: the task, what it did, what it found, and what it would tell the next person doing this job.
- **Keep "What I know" true.** The top of each notebook is the standing knowledge for the job. When something there stops being true, the role corrects it in place and says so in its log entry.
- **Plain words.** Triston reads these. Short sentences, no shorthand a newcomer could not follow.
- **Only your own.** A role writes in its own notebook and no one else's. Something another role needs to know goes in the report; the producer passes it on.
- **Checked.** The producer does not accept work until the notebook has the entry. Notebooks are committed with the task.

What does not go in a notebook: decisions (those go in `../DECISIONS.md`, in Triston's words where he said them), and the state of the project (that is `../HANDOFF.md`).

## Running a role

In a session that started after the role files were added, a role can be called by name. In any session it can also be run as a general agent told: "You are the <role>. Read `.claude/agents/<role>.md` and follow it. Your task: ...".

A role knows only what is written down. The task it is given must say what Triston asked for in his words, what he has approved, and what is out of bounds.

## Tools

`../tools/` holds the bot measurements and the screen-fit check. `../src/README.md` lists the test, build and page checks.
