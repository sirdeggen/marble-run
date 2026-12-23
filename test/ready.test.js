import test from 'node:test';
import assert from 'node:assert/strict';
import { whenStyled } from '../src/ready.js';

function link(sheet = null) { const on = {}; return { sheet, addEventListener: (type, fn) => { on[type] = fn; }, fire: (type) => on[type]?.() }; }
const page = (...links) => ({ querySelectorAll: () => links });

test('starts at once when the styles are in place', () => {
  let n = 0; whenStyled(() => { n += 1; }, { doc: page(link({})), setTimer: () => {} }); assert.equal(n, 1);
});
test('waits for every late stylesheet, and a failed one does not stop the game', () => {
  let n = 0; const a = link(); const b = link(); whenStyled(() => { n += 1; }, { doc: page(a, b, link({})), setTimer: () => {} });
  assert.equal(n, 0); a.fire('load'); assert.equal(n, 0); b.fire('error'); assert.equal(n, 1);
});
test('starts only once, also when the time limit passes', () => {
  let n = 0; let late; const a = link(); whenStyled(() => { n += 1; }, { doc: page(a), setTimer: (fn) => { late = fn; } });
  late(); a.fire('load'); assert.equal(n, 1);
});
