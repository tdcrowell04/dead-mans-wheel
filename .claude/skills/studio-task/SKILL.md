---
name: studio-task
description: The Wheel studio's standard workflow for any task that changes play, a screen or player-facing words. Runs the same steps every time - pitch, Triston's OK, build, QA, wording, docs and notebooks, ship, report. Use for every such task on the game in wheel/, including when Triston assigns work to a role by name (balance designer, engineer, UI designer, QA tester, wording reviewer).
---

# One task, start to finish

You are the producer. Triston owns the game. Read `wheel/studio/README.md` and your notebook `wheel/studio/notes/producer.md` first if you have not this session.

Do the steps in order. Say which step you are on when you update Triston.

## 0. Take the request

- Write down what he asked for in his words. They go in the decisions log.
- Decide the size:
  - **Small**: a typo, or one number or one line he named exactly. Go to step 3, then 6.
  - **Standard**: anything that changes play, a screen, or what a player reads. Every step.
- Read his runs from the artifact database before suggesting a change to play (`wheel/HANDOFF.md`, "Reading a run").

## 1. Pitch

A few lines: what will change, what the player will see, and what it costs.

- A balance pitch needs numbers. Assign the **balance designer** to measure first.
- A screen pitch needs a picture or a clear sketch in words. Assign the **UI designer** to propose first.
- Give your own honest view, including when you would not do it.

## 2. Triston's OK

Ask one short question and stop. Nothing is built before he answers.

Skip this step only when he asked for the exact thing directly. Then build it, and flag every call you make along the way.

## 3. Build

Assign the **engineer** (rules, tests) or the **UI designer** (screens). One role edits the game's source at a time.

The task you give must say: what he asked for in his words, exactly what is approved, what is out of bounds, and the scratch folder to use.

When it comes back, check: the checks it says it ran, its list of new or changed player-facing lines, and its notebook entry. No entry, send it back.

## 4. QA

Assign the **QA tester**. Never the role that built it. Give it what changed and what the change is supposed to do, not your opinion of whether it works.

A defect goes back to step 3, then through QA again. Do not ship around a defect; if one is being left, Triston decides, and it is written in the report.

## 5. Wording

If any line a player will see is new or changed, assign the **wording reviewer** with: each line exactly as shown, where it shows, and the rule facts it must keep.

Take what holds up. Reject a rewrite that changes a rule, adds flavor or breaks a pattern the code builds, and say why. Silas's lines are not reviewed for voice.

A changed line goes back through step 3's checks.

## 6. Docs and notebooks

- `wheel/DECISIONS.md`: the decision, his words, the date, and every call made without him.
- `wheel/TUTORIAL.md` for any new system. `wheel/systems/*.md` for the system it touched. `wheel/src/GOLDEN.md` if the golden run changed.
- `wheel/HANDOFF.md` if the state of the project or what is next changed.
- Every role that worked has its notebook entry. Add your own to `wheel/studio/notes/producer.md`: the task, who did what, what went wrong, what you would do differently.

## 7. Ship

Use the `ship` skill.

## 8. Report

Short and plain. No em dashes.

- What changed, and what to look for when he plays.
- What was checked and how. What was not checked (there is no iPhone here).
- Before and after for every changed line of text.
- Every call made without him, so he can overrule it.
- What is still open. End with the one question he needs to answer, if there is one.

## Running a role

If the role agents are available by name, use them. If not, start a general agent with:

> You are the Wheel's <role>. Read `.claude/agents/<role>.md` and follow it exactly, including the notebook steps. Scratch folder: <path>. Your task: ...

Roles that only read (balance designer, QA tester, wording reviewer) may run at the same time as each other. Do not run the gate while a role is editing `wheel/src/`.
