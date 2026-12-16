# Core systems: Triston's direction (2026-12-16)

Read this before designing or building anything new. It sets the direction for the whole game.
Triston's words are quoted exactly. Everything else on this page is a summary.

## How it came about (summary of the chat, 2026-12-16)

- Triston asked how many separate systems Bingle Bingle had that we saw. Counted from what he had shown: about nine (tokens pairing a bet with a ball, scoring, the shop, special pieces like the Omega Token and Pocket Ball, classes like the Archer, hearts as spare turns, bosses with one rule, quests, darts), plus climbing targets.
- He then shared Steam reviews of Bingle Bingle. After we talked them through, they were replaced by findings in `research/BINGLE_REVIEWS.md` (the originals are in git history).
- The reviews kept saying the same things: too many systems and unexplained terms; building doesn't beat the luck ("failed to turn a game about RNG into a game about strategy"); luck feels like punishment, not an exciting gamble; random run-ending bosses; nothing crazy and every run the same; nerfs instead of more content; bets, balls and chips tied together was an odd choice; the odds felt unrealistic.
- The warning drawn from it: our own system count had grown to about where Bingle's started to sink. Every layer has to pass a "simple surface" test: explained in one line, seen on the table, and adding a crazy moment, or it goes.
- Then Triston's aha, below, followed by three questions and his answers.

## Triston's aha (exact words)

> My aha is that a core system of a few tight, thought out, and engaging features are what we should chase, making things simple to the point where there's freedom to play simply and also however you really want to. I think those systems should be: The house pushback to include the zeros and boss modifiers, the chamber with modifiers you can apply to whatever ball slots into it, your pouch of chips that you can put abilities onto and use as combinations, the shop maybe with some tweaking, and finally the character to play the run as with ONE ability

## Questions and Triston's answers (answers in his exact words)

1. Where does the wheel go? Is reshaping it (buying pockets) still a shop item?
   > It stays as a shop item
2. If modifiers live on the chamber slots, do balls stop being separate things?
   > balls stop being separate, and we've since changed how the ball plating works, so don't include that in your modification
3. What does a chip combination look like?
   > I'll figure that out with code bot.

## Follow-up questions in Claude Code (2026-12-16, answers in his exact words)

4. What is the change to ball plating?
   > Ball plating being the finishes direction you mentioned
   (That is: flat boosts belong to chamber slots only, and finishes become more interesting effects. Today's finishes are not carried over as they are.)
5. Should boss modifiers be shown before the round?
   > Yes, there should be a menu before starting the next floor where you see the amount of rounds to beat before boss, and that should show any modifiers on any rounds where there is one.
6. Is the character picked at the start of a run, and is its ability always on?
   > Yes, and yes. In bingle bingle there's one where every 4th spin you pick where the ball will land. I'm not wanting to copy that one for one but we can get creative on if we want it to be an active or passive ability.

## The five systems, signed off (2026-12-16)

Each has its own page in `systems/`: `HOUSE.md`, `CHAMBER.md`, `POUCH.md`, `SHOP.md`, `CHARACTER.md`. Those pages are the design; build from them.

Built 2026-12-16, all five together. What was built and every call made along the way: `HANDOFF.md` ("The game as built") and `DECISIONS.md` ("Calls made in the five systems build"). The "Still to work out" list below is from before the pages were signed off.

## Still to work out

- Bosses (Triston, 2026-12-16): a boss raises the target and changes a rule. Which rules: not designed yet.

- Floors: a floor is a set of rounds ending in a boss. Before each floor a menu shows how many rounds until the boss and every round's modifier. Round counts and modifiers not designed yet.
- The character's one ability: active or passive is open. Not Bingle Bingle's pick-the-landing ability.

- Chip abilities and combinations: Triston will work this out in Claude Code.
- How the chamber modifiers replace what the balls do today: not written here on purpose (see answer 2).
