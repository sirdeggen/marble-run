import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMBS, SPECIES, SPECIES_IDS, limbY } from '../src/games/marble-run/data/species.js';
import { kapokRect } from '../src/games/marble-run/scenes/forest.js';

// the Forest's frames: landscape 100 x 75, portrait 75 x 100 (units of a hundredth of the long side, as the anchors are given)
const FRAMES = { land: { fw: 100, fh: 75, W: 1024, H: 768 }, port: { fw: 75, fh: 100, W: 768, H: 1024 } };
const boxOf = (id, key) => {
  const { fh } = FRAMES[key];
  const [x, y, s] = SPECIES[id][key];
  const h = s * fh;
  const w = h * (id === 'cecropia' ? 0.75 : 0.6);
  return { id, x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y };
};
const shrunk = (b, k = 0.82) => { const cx = (b.x0 + b.x1) / 2; const cy = (b.y0 + b.y1) / 2; const w = ((b.x1 - b.x0) * k) / 2; const h = ((b.y1 - b.y0) * k) / 2; return { ...b, x0: cx - w, x1: cx + w, y0: cy - h, y1: cy + h }; };
const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

test('every sleeper has a clear patch of the Forest: no two overlap, none stands where Audrey, Pip, the buttons or the speech leaf are', () => {
  const zones = {
    land: [['Audrey', 2, 16, 47, 68], ['Pip', 17, 29, 60, 68], ['buttons', 0, 100, 62.5, 75], ['speech', 10, 90, 0, 11]],
    port: [['Audrey', 5, 21, 66, 93], ['Pip', 19, 31, 85, 93], ['buttons', 0, 75, 87, 100], ['speech', 0, 75, 0, 22]],
  };
  for (const key of ['land', 'port']) {
    const boxes = SPECIES_IDS.filter((id) => id !== 'great-kapok').map((id) => shrunk(boxOf(id, key)));
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) assert.ok(!hit(boxes[i], boxes[j]), `${key}: ${boxes[i].id} overlaps ${boxes[j].id}`);
      for (const [name, x0, x1, y0, y1] of zones[key]) assert.ok(!hit(boxes[i], { x0, x1, y0, y1 }), `${key}: ${boxes[i].id} stands in the ${name} zone`);
    }
  }
});

test('epiphytes stand on a limb: the foot is the limb at that x; ground plants are not on a limb', () => {
  for (const key of ['land', 'port']) {
    for (const id of SPECIES_IDS) {
      const sp = SPECIES[id];
      if (sp.limb === undefined) continue;
      assert.ok(Math.abs(sp[key][1] - limbY(key, sp.limb, sp[key][0])) < 0.11, `${key} ${id} foot is on limb ${sp.limb}`);
    }
    assert.equal(LIMBS[key].length, 2);
  }
});

test('the great kapok has a tap area of its own, on the trunk, clear of the pods and the speech leaf', () => {
  for (const [W, H] of [[1024, 768], [768, 1024], [390, 844]]) {
    const r = kapokRect(W, H);
    assert.ok(r.w >= 40 && r.h >= H * 0.3, `${W}x${H} big enough`);
    assert.ok(r.y >= H * 0.15 && r.y + r.h <= H * 0.72, `${W}x${H} between the speech leaf and the ground`);
    assert.ok(r.x > 0 && r.x + r.w < W);
  }
});
