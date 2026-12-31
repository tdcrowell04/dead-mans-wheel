# Dead Man's Wheel

A roulette roguelike you play in a browser.

Each round you bet chips on a roulette wheel to reach a Score target before you run out of spins. Between rounds you spend your cash in the shop: hire a posse, buy chips and chip abilities, put bonuses on the wheel's pockets, and add modifiers to your chamber (a revolver's cylinder). A run is 8 floors. Each floor is 2 rounds and then a boss round with a rule of its own.

**Play:** https://tdcrowell04.github.io/dead-mans-wheel/wheel/

- Plays on a phone held sideways, or in a desktop browser.
- It is in development. Numbers, words and looks will change.
- No real money and no real gambling. The cash is only in the game.
- Played from the link above, your progress is saved in your own browser and nothing is sent anywhere.

## The code

The game is in `wheel/`. It is one web page built from plain JavaScript, HTML and CSS, with no framework.

| To | Read |
| --- | --- |
| find your way around the code | `wheel/CODE_GUIDE.md` |
| see every file and what it holds | `wheel/src/README.md` |
| see why things are the way they are | `wheel/DECISIONS.md` |

To build and check it (Node 22.18 or newer):

```
cd wheel
npm ci
cd src
node build.js
node test.js
```

Then open `wheel/index.html` in a browser.
