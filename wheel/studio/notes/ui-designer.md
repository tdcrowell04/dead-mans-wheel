# UI designer's notebook

Read all of this before you work. Add to the log before you report. Keep "What I know" true.

## What I know

### What Triston has said about the look

- The game is locked to landscape, "so it's one less thing to design around".
- An early pass was "boring, plain, and uninspired. We have a lot to work with from our setting and everything. Let's use it." The setting is a saloon and a dead man's wheel.
- The scoring screen after a spin shows Silas and the saloon, and animates each Posseman, item and multiplier as it fires. He called it "perfect"; it only went too fast, and was slowed.
- The same saloon scene shows in the shop.
- The wheel must spin "like an actual wheel with an actual ball", "smooth and pleasing to the eye".
- Markers for stacks sit on the outside of the wheel; the inside was crowded.
- Shop items are tiles. Tapping a tile opens a card with the description. He asked for this so the shop would stop being a long scrolling list.
- Typefaces: he picked Rye for display. The set is Alfa Slab One, Besley, IM Fell English italic and Rye.
- The Silas portrait is his own hand-drawn art. Keep it, and keep the layer with his eyes.
- No generated images. Do not use the old game at the repo root as a reference.
- "Show, don't tell", and easy to understand. He only understood one early hint "because I designed the game"; that is the bar a screen has to clear for a stranger.

### Rules a screen must meet

- The betting screen never scrolls, at any size, in any state.
- Tap targets at least 40px. Text at least 11px.
- Sizes to check: 734x372 and 844x390 (a phone held sideways), 640x360 (small), then 1100x360, 1200x360, 1280x720 and 1180x820.
- The chamber line is always visible, so the player knows which modifier is active.
- In a boss round the boss rule is in view, or folded with a tap that opens it. It has to read as the boss rule, not as a stray sentence.
- It must be clear at a glance that the shop's shelves hold different kinds of things.

### What has gone wrong before

- Text on a dark bar was unreadable in a rare bundle pick. Check contrast on every new surface.
- On the Home Screen app the top of the stage was cut off, and once the stage drew too big. Safe areas matter; neither fix has been confirmed on a real iPhone.
- The final boss card scrolled until it was tightened, and its strip was a 28px tap target until it was given a 40px minimum.
- The start screen's list of goals gets long part way up the ladder (22 lines). Not yet fixed.

### How I check

- The fit check: `node fit/matrix.js "<full path to wheel/index.html>" <tag>` from `wheel/tools`. It forces the betting screen into every state at seven sizes. It was last clean at 183 states.
- It has crashed once with "rb-run null" and passed on a second run. Run it again before treating a crash as a defect.
- There is no iPhone here. Chromium only.

## Log

### 2026-12-28, notebook started

Written by the producer from the work done so far, when the studio was set up.
