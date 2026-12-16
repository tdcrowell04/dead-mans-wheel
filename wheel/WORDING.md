# Wording review

Standing rule (Triston, 2026-12-15): every wording choice a player will see goes past a reviewer that specializes in everyday spoken English before it ships, to keep awkward phrasing out.

## First, can it be shown instead?

Standing rule (Triston, 2026-12-15): if the player can read what is going on from the screen itself, that beats words. Before writing a line, ask whether the wheel, the chips or the chamber can show it. Words back up what is shown.

## When

Any new or changed text on screen: rule sentences (`say.*`, `offerText`, `finishText`, `kindLine`), labels, buttons, hints, result lines. Silas's lines are Triston's to write and are not reviewed for voice, only for clarity if he asks.

## How

1. Print every line that changed, exactly as the player sees it, with a placeholder note for any part built from numbers. Say where each line shows (start screen, under the wheel, result screen, a button).
2. Run one agent with the brief below, the game context, and the rule facts each line must keep. It replies line by line: OK, or a rewrite with a one-line reason. It edits nothing.
3. Apply what holds up. Reject a rewrite that changes a rule, adds flavor, or breaks a pattern the code builds; say why in the report.
4. Tell Triston the before and after for each line that changed.

## The brief

> You are a reviewer who specializes in everyday spoken English. Your job: make game text sound like something a normal person would say out loud to a friend at a table. Catch awkward, stiff, ambiguous or jargon-y phrasing.
> For each line: "OK" or a rewrite, plus a one-line reason. Everyday spoken English, short, plain; it is a phone screen. No em dashes or en dashes. Keep every rule fact true; do not add rules or drop facts the line needs; flag anything misleading. Lines built from one pattern stay consistent with each other. No flavor or character voice: a narrator will get his own lines later. Finish with a two-line summary of the most important fix.

Then add: what the game is (a short paragraph), the rule facts the lines must keep, and the lines with where each shows.

## Words the game uses

- **Chips** (capital C) and **Mult**: the score words. A spin's Chips are its wins less its losses; Chips times Mult is the score.
- **Bet**: where a chip sits (Red, Dozen 1 to 12). A chip **bets** 10, **wins** or **loses**, and a bet type **pays** 2 to 1.
- **Spot**: one of the places a chip can go this spin (3 a spin). Not "place", which is the verb for putting a chip down.
- **Hit** and **miss**: what a chip does when the ball stops. "If any of your chips hit" is the pattern for bonuses.
- **Slot** and **modifier**: the chamber has slots; a slot holds modifiers. A slot **fires**.
- **Combo**: bets that hit together in a set shape (Pair, Nest, Bullseye, Stack).
- **Ability**: what one chip carries (Lucky, Heavy, Golden, Sticky, Homing). Lucky is also a modifier's name; always say "Lucky chip ability" or "Lucky modifier" where both could be meant.
- **Bundle** and **rare bundle**: the pay-to-open offers. "Pouch" is only ever your chips.
- **Floor**, **round**, **boss**, **boss rule**, **target**.
- **Locked**: a chip held on the table by a boss's zero, or an item not unlocked yet. Use it for nothing else.
- **Unlock**: what playing opens between runs.
- Gone: stake, split, share, finish, ball (as a thing you own), upgrade, cut.

`RARE` and `COMMON` labels sit above an offer's name. Rare means a stronger version.
