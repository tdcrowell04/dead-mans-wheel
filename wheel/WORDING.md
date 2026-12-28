# Wording review

Standing rule (Triston, 2026-12-15): every wording choice a player will see goes past a reviewer that specializes in everyday spoken English before it ships, to keep awkward phrasing out.

## First, can it be shown instead?

Standing rule (Triston, 2026-12-15): if the player can read what is going on from the screen itself, that beats words. Before writing a line, ask whether the wheel, the chips or the chamber can show it. Words back up what is shown.

## When

Any new or changed text on screen: rule sentences (`say.*`, `offerText`, `finishText`, `kindLine`), labels, buttons, hints, result lines. Silas's lines are Triston's to write and are not reviewed for how he talks, only for clarity if he asks.

## How

The reviewer is the studio's wording reviewer (`/.claude/agents/wording-reviewer.md`). It keeps its rulings in `studio/notes/wording-reviewer.md`.

1. Print every line that changed, exactly as the player sees it, with a placeholder note for any part built from numbers. Say where each line shows (start screen, under the wheel, result screen, a button).
2. Run one agent with the brief below, the game context, and the rule facts each line must keep. It replies line by line: OK, or a rewrite with a one-line reason. It edits nothing.
3. Apply what holds up. Reject a rewrite that changes a rule, adds flavor, or breaks a pattern the code builds; say why in the report.
4. Tell Triston the before and after for each line that changed.

## The brief

> You are a reviewer who specializes in everyday spoken English. Your job: make game text sound like something a normal person would say out loud to a friend at a table. Catch awkward, stiff, ambiguous or jargon-y phrasing.
> For each line: "OK" or a rewrite, plus a one-line reason. Everyday spoken English, short, plain; it is a phone screen. No em dashes or en dashes. Keep every rule fact true; do not add rules or drop facts the line needs; flag anything misleading. Lines built from one pattern stay consistent with each other. No flavor or character voice: a narrator will get his own lines later. Finish with a two-line summary of the most important fix.

Then add: what the game is (a short paragraph), the rule facts the lines must keep, and the lines with where each shows.

## Words the game uses

- **Score** and **Mult**: the score words. A spin's Score is its wins less its losses plus any bonus Score; Score times Mult is what the spin scores. "Chips" is only ever the things you bet (renamed 2026-12-17).
- **Posseman**, **Possemen**, **your posse**: who you hire. You **hire** and **sell** one. A Posseman that builds up a number **saves** it; its card shows it ("+3 Mult saved").
- **After Mult**: an amount added once Mult has been applied (the Undertaker).
- **Remove** a chip: what you pay $1 for in the shop. Not "sell" (that is for Possemen) and not "cut".
- **Bet**: where a chip sits (Red, Dozen 1 to 12). A chip **bets** 10, **wins** or **loses**, and a bet type **pays** 2:1 (always written N:1, never "N to 1").
- **Spot**: one of the places a chip can go this spin (3 a spin). Not "place", which is the verb for putting a chip down.
- **Hit** and **miss**: what a chip does when the ball stops. "If any of your chips hit" is the pattern for bonuses.
- **Slot** and **modifier**: the chamber has slots; a slot holds modifiers. A slot **fires**.
- **Combo**: bets that hit together in a set shape (Pair, Cross, Nest, Bullseye, Stack).
- **Ability**: what one chip carries (Charm, Golden, Wild). A chip with one is named "Dozen chip (Charm ability)".
- **Bundle** and **rare bundle**: the pay-to-open offers. "Pouch" is only ever your chips.
- **Floor**, **round**, **boss**, **boss rule**, **target**.
- **Locked**: a chip held on the table by a boss's zero, or an item not unlocked yet. Use it for nothing else.
- **Unlock**: what playing opens between runs.
- Gone: stake, split, share, finish, ball (as a thing you own), upgrade, cut.

`COMMON`, `UNCOMMON`, `RARE` and `LEGENDARY` labels sit above an item's name, each in its color. A rarity says how often the item shows up and what a Posseman costs. It is not a stronger version of the same thing.
