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

