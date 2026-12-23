// The seventeen sleepers: names, true notes, visitors, and where they bloom in the Forest (docs/DESIGN.md 5.1).
import { PUZZLE_LINES } from './story.js';

// Where each sleeper stands in the Forest, in a 100 x 75 frame (landscape) and a 75 x 100 frame (portrait): [x, foot y, size as a share of the height].
// The ground plants stand in three rows (far, middle, near: smaller, hazier, higher up the picture, to bigger and lower). The seven
// epiphytes grow on the two limbs: their foot y is read from the limb at their x (LIMBS), so the number given here is only a copy.
// Audrey and Pip keep the lower left, the choice buttons the strip at the bottom, the speech leaf the top: nothing stands there (test/forest.test.js).
const rows = [
  ['heliconia', 'Heliconia', 'ladybird', [31, 61, 0.235], [42, 86, 0.145]],
  ['fern', 'Fern', 'snail', [43, 57, 0.15], [34, 78, 0.11]],
  ['calathea', 'Calathea', 'bee', [56, 61, 0.21], [50, 77, 0.115]],
  ['ginger', 'Ginger', 'hummingbird', [75, 61, 0.235], [58, 86, 0.145]],
  ['fiddlehead', 'Fiddlehead', 'beetle', [65, 56, 0.14], [40, 69, 0.09]],
  ['nest-fern', 'Bird\u2019s-nest fern', 'ant', [69, 0, 0.13], [43, 0, 0.1], 1],
  ['cecropia', 'Cecropia', 'sloth', [96, 58, 0.22], [69, 76, 0.15]],
  ['passionflower', 'Passionflower', 'morpho', [21, 53, 0.165], [15, 62, 0.12]],
  ['bromeliad', 'Bromeliad', 'dartfrog', [46, 0, 0.115], [21, 0, 0.09], 1],
  ['orchid', 'Orchid', 'moth', [28, 0, 0.14], [26, 0, 0.1], 0],
  ['staghorn', 'Staghorn fern', 'gecko', [81, 0, 0.17], [62, 0, 0.11], 1],
  ['air-plant', 'Air plant', 'firefly', [11, 0, 0.11], [9, 0, 0.085], 0],
  ['slipper-orchid', 'Slipper orchid', 'bee', [57, 0, 0.12], [28, 0, 0.095], 1],
  ['moth-orchid', 'Moth orchid', 'moth', [43, 0, 0.13], [41, 0, 0.1], 0],
  ['maidenhair', 'Maidenhair fern', 'snail', [86, 58, 0.13], [56, 68, 0.085]],
  ['vanilla', 'Vanilla orchid', 'hummingbird', [60, 0, 0.17], [56, 0, 0.1], 0],
  ['great-kapok', 'The Great Kapok', 'toucan', [50, 14, 0.5], [38, 22, 0.3]],
];

/** The two limbs that carry the epiphytes, as quadratic curves [x0, y0, cx, cy, x1, y1] in each frame. */
export const LIMBS = {
  land: [[-4, 29, 30, 27, 66, 34], [104, 41, 76, 45, 40, 47]],
  port: [[-4, 37, 30, 35, 70, 42], [79, 55, 46, 58, 12, 61]],
};
/** y of a limb at x (frame units). */
export function limbY(frame, i, x) {
  const [x0, y0, cx, cy, x1, y1] = LIMBS[frame][i];
  let lo = 0; let hi = 1;
  for (let k = 0; k < 24; k += 1) { const m = (lo + hi) / 2; const px = (1 - m) * (1 - m) * x0 + 2 * (1 - m) * m * cx + m * m * x1; if ((px < x) === (x0 < x1)) lo = m; else hi = m; }
  const t = (lo + hi) / 2;
  return (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
}

export const SPECIES = {};
for (const [id, name, visitor, land, port, limb] of rows) {
  const L = [...land]; const P = [...port];
  if (limb !== undefined) { L[1] = +limbY('land', limb, L[0]).toFixed(1); P[1] = +limbY('port', limb, P[0]).toFixed(1); }
  SPECIES[id] = { id, name, visitor, land: L, port: P, limb };
}
export const SPECIES_IDS = rows.map((r) => r[0]);

/** The puzzle that wakes a sleeper. */
export const PUZZLE_OF = {};
const pz = { calathea: 'both-sides', ginger: 'both-sides', vanilla: 'great-kapok' };
for (const [pid, l] of Object.entries(PUZZLE_LINES)) PUZZLE_OF[l.species] = pid;
Object.assign(PUZZLE_OF, pz);

export const FIELD_NOTE = {
  ginger: 'Ginger flowers grow as red cones on tall stems.',
  vanilla: 'Vanilla is an orchid that climbs. Its pods give us the flavour.',
};
export const noteOf = (id) => {
  const pid = PUZZLE_OF[id];
  if (FIELD_NOTE[id]) return FIELD_NOTE[id];
  return PUZZLE_LINES[pid]?.note || '';
};
