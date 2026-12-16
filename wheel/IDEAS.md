# Roulette builder: design ideas

Triston's ideas to keep in mind as we build. Nothing here is built yet unless it says so.
2026-12-16: the game was rebuilt around five core systems (`CORE_SYSTEMS.md`). Ideas below about balls and finishes are from before that; balls are no longer separate things, and flat boosts live on chamber slots.
Add to it as ideas come up while playing. When an idea is settled it is logged in `DECISIONS.md` and marked here.

## Build order (agreed)

1. Pocket kinds and the chamber, made fun. (built, being played)
2. Limited shop with rarity tiers. (built, being played)
3. Chip types.
4. Ball types. Loading the chamber in an order arrives with the first ball types, when the order means something.

## Ball ideas

- A ball that scores 50% fewer Chips but adds +1 Mult to the pocket it lands in, for the rest of the run. (built as the Carved finish; since 2026-12-15 it adds +2 Mult on the spin with no Chips cost, see DECISIONS)

- On hold (Triston asked 2026-12-15, my lean: a purchase, not the default): a rare upgrade or finish that makes a ball also leave its finishes on the pocket it lands in, for the rest of the run. Pays only if you aim chips at that pocket, so it makes a build. Wait until he has played the pay-now finishes. The engine's `land` hook already supports it.

## Chip ideas

- Special chips are drawn from the pouch like normal chips and carry an ability. No always-on Joker layer for now; passives live on table things. (decided 2026-12-15; built 2026-12-16 as chip abilities)
- The first special chip: when its bet hits, adds +1 Mult to the pocket that scored. (Triston's, next after the chamber upgrades)
- Placing the same chip type twice on one bet scores the same as once. (decided 2026-12-15: refused, built)

## Pocket ideas

- Rarer pocket offers give more control: a set pocket (common), a range of numbers to pick from (uncommon), a wild card you set up fully (rare). (built)
- Zero pockets as the house's pockets, on a wheel that is fought over. (built 2026-12-15: 0 and 00, a zero locks your chips for a spin, a Straight can go on one. Claiming a zero is still a candidate.)

## The house and Silas

- The house pushes back in clever, sharp moments during a run, never as run-long punishments for simply playing.
- Two well designed hostile systems in place of Bingle Bingle's quests and darts. (still to choose)
- Bosses with one rule, shown up front. (built 2026-12-16: six bosses, one per floor)

## Between runs

- Unlocking higher tier items between runs, the pull to make runs go further than they can now. (built 2026-12-16: unlocks and harder challenges)

## Parked

- A charge-up power that fires on its own and applies to every ball in a spin.
- Spare turns.

## For the UI/UX design pass (Triston liked all of these, 2026-12-15; build them when the UI is designed, not before)

Show, don't tell: let the screen carry what words carry now.
- The wheel shows what your chips cover: covered pockets light up, the rest dim, in place of the blue dots. Where chips overlap glows brighter, so a stack shows where it would hit together.
- Locked chips sit in your hand, greyed with a lock, in place of the red sentence.
- On the result screen your chips light up green or red, hit or miss, in place of a text row per chip.
- A bet button lights its numbers on the wheel, so "1 to 12" shows itself (weaker on a phone, where you tap without hovering).

