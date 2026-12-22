// The seventeen sleepers: names, true notes, visitors, and where they bloom in the Forest (docs/DESIGN.md 5.1).
import { PUZZLE_LINES } from './story.js';

const rows = [
  ['heliconia', 'Heliconia', 'ladybird', [14, 60, 0.2], [16, 80, 0.14]],
  ['fern', 'Fern', 'snail', [30, 64, 0.17], [38, 84, 0.12]],
  ['calathea', 'Calathea', 'bee', [46, 62, 0.18], [60, 78, 0.13]],
  ['ginger', 'Ginger', 'hummingbird', [61, 60, 0.2], [22, 66, 0.15]],
  ['fiddlehead', 'Fiddlehead', 'beetle', [76, 66, 0.14], [46, 70, 0.1]],
  ['nest-fern', 'Bird\u2019s-nest fern', 'ant', [90, 56, 0.2], [64, 62, 0.14]],
  ['cecropia', 'Cecropia', 'sloth', [78, 30, 0.3], [60, 44, 0.2]],
  ['passionflower', 'Passionflower', 'morpho', [22, 30, 0.28], [14, 48, 0.2]],
  ['bromeliad', 'Bromeliad', 'dartfrog', [30, 47, 0.16], [34, 58, 0.11]],
  ['orchid', 'Orchid', 'moth', [44, 41, 0.14], [48, 52, 0.1]],
  ['staghorn', 'Staghorn fern', 'gecko', [88, 40, 0.2], [68, 50, 0.14]],
  ['air-plant', 'Air plant', 'firefly', [12, 41, 0.12], [10, 60, 0.09]],
  ['slipper-orchid', 'Slipper orchid', 'bee', [66, 46, 0.14], [50, 60, 0.1]],
  ['moth-orchid', 'Moth orchid', 'moth', [54, 50, 0.13], [28, 50, 0.09]],
  ['maidenhair', 'Maidenhair fern', 'snail', [6, 54, 0.12], [8, 72, 0.09]],
  ['vanilla', 'Vanilla orchid', 'hummingbird', [60, 24, 0.22], [50, 34, 0.15]],
  ['great-kapok', 'The Great Kapok', 'toucan', [50, 14, 0.5], [38, 22, 0.3]],
];

export const SPECIES = {};
for (const [id, name, visitor, land, port] of rows) SPECIES[id] = { id, name, visitor, land, port };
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
