# The golden run

`golden.txt` is the bots playing on fixed seeds: one line per spin and per shop, for every bot, plus a few easy-target runs so a won run is covered too.
`node test.js` fails if a single line changes. That is how a structural change proves it did not change play.

- A change that should not change play (tidying, moving code, text): the golden run must stay identical.
- A change that is meant to change play or the bots' choices: run `node bots.js --save-golden`, read the diff, and add a line below saying why.

## Changes

- 2026-12-15 First saved. Random-buys bot now picks finishes and pocket kinds at random so Gold, Bounce and Cash are covered.
