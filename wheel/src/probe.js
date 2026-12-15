// Playtest probes: what each shop offer and finish is worth to a bot that buys only that. Run: node probe.js
// Reads only (rough, never tune to bots alone). Placement is chips one at a time by E.expect, as in bots.js.
// Playtest probes on the current engine. Placement: chips one at a time by E.expect (as the bots do).
const E = require('./engine.js'), C = E.CFG;
function placeBest(R, k) { for (let n = 0; n < k; n++) { let b = null; for (const c of R.hand) { if (R.placed.some((p) => p.id === c.id)) continue; for (const w of E.spots(c.type)) { if (E.sameBet(R, c.type, w)) continue; const v = E.expect(R, [...R.placed, { id: c.id, where: w }]); if (!b || v > b.v) b = { c, where: w, v }; } } if (!b || (R.placed.length && b.v <= E.expect(R))) return; E.place(R, b.c.id, b.where); } }
let brnd; const any = (a) => a[Math.floor(brnd() * a.length)];
const lowSlot = (R) => { const m = R.chamber.map((s, i) => E.slotMult(R, i)); return m.indexOf(Math.min(...m)); };
const hiBall = (R) => { let k = -1; R.balls.forEach((x, i) => { if (x.finishes.length < C.balls.maxFinishes && (k < 0 || E.slotMult(R, i) > E.slotMult(R, k))) k = i; }); return k; };
// a shop policy that buys only offers passing `want`, with sensible picks; fin: finish to prefer from a pack
function shopOnly(want, fin) { return (R) => { for (let g = 0; g < 30; g++) { let did = false; R.offers.forEach((o, i) => { if (did || o.sold || R.cash < o.cost || !want(o)) return;
  const a = {}; for (const q of E.asks(o)) { if (q === 'num') a.num = o.nums.includes(17) ? 17 : o.nums[0]; if (q === 'kind') a.kind = 'mult'; if (q === 'at') { const N = a.num || o.nums[0]; const k = R.wheel.findIndex((p) => !E.isZero(p.num) && p.num !== N && !p.mult && !p.chips && !p.cash); a.at = k < 0 ? 1 : k; } if (q === 'slot') a.s = lowSlot(R); if (q === 'chip') a.id = R.pouch[0].id; if (q === 'finish') a.finish = fin && o.finishes.includes(fin) ? fin : any(o.finishes); if (q === 'ball') a.ball = hiBall(R); }
  if (o.cat === 'pack' && fin && !o.finishes.includes(fin)) return; if (o.cat === 'cut') a.id = (R.pouch.find((c) => c.type === 'color') || R.pouch[0]).id; if (o.cat === 'upgrade') a.id = (R.pouch.find((c) => c.type === 'line') || R.pouch[0]).id;
  did = E.buy(R, i, a); }); if (!did) { if (R.cash >= 4 && E.reroll(R)) continue; break; } } }; }
function run(shop, n = 2000, k = 3, seed = 3) { E.setRandom(E.seeded(seed)); brnd = E.seeded(seed + 9); const clear = Array(8).fill(0); let chipsUsed = 0, spins = 0, multi = 0, scores = C.targets.map(() => []);
  for (let r = 0; r < n; r++) { const R = E.newRun(); let g = 0; while (!R.over && g++ < 4000) { if (R.phase === 'place') { placeBest(R, Math.min(k, E.room(R))); spins++; chipsUsed += R.placed.length; if (R.placed.length > 1) multi++; E.spin(R); if (R.spinsLeft === 0 || R.score >= E.target(R)) scores[R.round - 1].push(R.score); E.next(R); } else if (R.phase === 'shop') { shop(R); E.nextRound(R); } }
    for (let x = 1; x < R.round; x++) clear[x - 1]++; if (R.over === 'won') clear[7]++; }
  return { clear: clear.map((c) => Math.round((100 * c) / n)), chips: (chipsUsed / spins).toFixed(2), multi: Math.round((100 * multi) / spins) };
}
module.exports = { E, C, run, shopOnly, placeBest };
if (require.main === module) {
  const P = { none: () => {}, all: shopOnly(() => true), 'chamber only': shopOnly((o) => o.cat === 'slot'), 'pockets only': shopOnly((o) => o.cat === 'pocket'), 'chips only': shopOnly((o) => o.cat === 'chip'), 'upgrades only': shopOnly((o) => o.cat === 'upgrade'), 'cuts only': shopOnly((o) => o.cat === 'cut') };
  for (const f of Object.keys(C.finishes)) P['packs only, ' + f] = shopOnly((o) => o.cat === 'pack', f);
  for (const [name, s] of Object.entries(P)) { const r = run(s); console.log(name.padEnd(22), r.clear.map((c) => String(c).padStart(3)).join(' '), '| chips/spin', r.chips, '| multi-chip spins', r.multi + '%'); }
}
