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
