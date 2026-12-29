// Chip abilities: the ABILITIES table, one entry per ability. A new ability is one entry here plus its name and numbers in CFG.abilities.

import { CFG } from './config.js';

/* Every chip ability, in one place. Core code never names one.
   bet(): the chip's bet is multiplied by this. hit(): what the chip adds when it hits ({ mult, cash }).
   wild: when it hits, the chip counts as any bet type a combo still needs. */
export const ABILITIES = {
  charm: {
    hit: () => ({ mult: CFG.abilities.charm.mult }),
    text: () => 'When this chip hits, +' + CFG.abilities.charm.mult + ' Mult.',
  },
  golden: {
    hit: () => ({ cash: CFG.abilities.golden.cash }),
    text: () => 'When this chip hits, +$' + CFG.abilities.golden.cash + '.',
  },
  wild: {
    wild: true,
    text: () => 'When this chip hits, it counts as any chip type a combo needs.',
  },
};
export const abilityOf = (chip) => (chip.ability && ABILITIES[chip.ability]) || null;
export const abilityText = (ability) => ABILITIES[ability].text();
