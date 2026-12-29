// Progress between runs. The profile holds what is unlocked and the counts behind each unlock goal; a finished run is banked into it once (bank).
// Also here: which unlock an item sits behind (lockOf) and whether a run has it open (has).

import { CFG } from './config.js';
import { PROFILE_V } from './basics.js';

/* which unlock (if any) an item sits behind. kind: 'type', 'mod', 'ability', 'posse', 'char' or 'challenge' */
export const lockOf = (kind, id) =>
  Object.keys(CFG.unlocks).find(
    (unlock) => CFG.unlocks[unlock].kind === kind && CFG.unlocks[unlock].id === id,
  ) || null;
/* does this list of unlocks open the item? Anything with no unlock entry is always open */
export const openWith = (unlocked, kind, id) => {
  const unlock = lockOf(kind, id);
  return !unlock || unlocked.includes(unlock);
};
/* is the item in this run's pool? */
export const has = (run, kind, id) => openWith(run.unlocked, kind, id);
/* what a profile knows of the tutorial: whether it has been offered */
const newTut = () => ({ offered: false });
export const newProfile = () => ({
  v: PROFILE_V,
  sum: {},
  max: {},
  unlocked: [],
  banked: null,
  tut: newTut(),
});
/* a profile with everything open: the bots and the tests use it for "after many runs" */
export const fullProfile = () => ({ ...newProfile(), unlocked: Object.keys(CFG.unlocks) });
export const canLoadProfile = (profile) =>
  !!profile &&
  typeof profile === 'object' &&
  profile.v === PROFILE_V &&
  Array.isArray(profile.unlocked);
/* how far a profile is toward an unlock: { have, need } */
export function progress(profile, unlock) {
  const unlockEntry = CFG.unlocks[unlock];
  const key = unlockEntry.on ? unlockEntry.stat + '@' + unlockEntry.on : unlockEntry.stat; // a goal with `on` counts only runs on that challenge level or a higher one
  return {
    have: Math.min(unlockEntry.at, (unlockEntry.acute ? profile.max[key] : profile.sum[key]) || 0),
    need: unlockEntry.at,
  };
}
/* bring a profile in line with the unlock list as it is now: unlocks that no longer exist are dropped, and every goal already met is opened.
   Returns what it opened, in table order. Run after a finished run is banked, and when a profile from an older build is loaded */
export function settle(profile) {
  // a profile from before the tutorial has not been offered it; one from when the game had hints carried a list of the hints seen, which is dropped
  profile.tut = { ...newTut(), offered: !!(profile.tut && profile.tut.offered) };
  profile.unlocked = profile.unlocked.filter((unlock) => CFG.unlocks[unlock]);
  const fresh = Object.keys(CFG.unlocks).filter(
    (unlock) =>
      !profile.unlocked.includes(unlock) &&
      progress(profile, unlock).have >= CFG.unlocks[unlock].at,
  );
  profile.unlocked.push(...fresh);
  return fresh;
}
/* the challenge level a goal can only be worked on at: its `on`, or for "win a run on X" the level X itself. 0 is the first level, open from the start */
export const needsLevel = (unlock) => {
  const unlockEntry = CFG.unlocks[unlock];
  return unlockEntry.on || (unlockEntry.stat === 'bestWin' ? unlockEntry.at - 1 : 0);
};
/* lock everything again and forget every count (a playtest tool). Whether the tutorial was offered is kept */
export function resetProgress(profile) {
  profile.sum = {};
  profile.max = {};
  profile.unlocked = [];
  profile.banked = null;
  return profile;
}
/* a finished run's counts go into the profile, once per run id. Returns the unlocks it opened, in table order */
export function bank(profile, run, runId) {
  if (!run.over || profile.banked === runId) return [];
  profile.banked = runId;
  const add = { ...run.stats.sum, runs: 1, wins: run.over === 'won' ? 1 : 0 };
  const top = { ...run.stats.max, bestWin: run.over === 'won' ? run.challenge + 1 : 0 };
  // every count is kept twice over: for all runs, and once for each harder challenge level this run was on or above ("roundsCleared@1" is rounds cleared on Hard or higher)
  for (let level = 0; level <= run.challenge; level++) {
    const at = level ? '@' + level : '';
    for (const stat in add) profile.sum[stat + at] = (profile.sum[stat + at] || 0) + add[stat];
    for (const stat in top)
      profile.max[stat + at] = Math.max(profile.max[stat + at] || 0, top[stat]);
  }
  return settle(profile);
}
