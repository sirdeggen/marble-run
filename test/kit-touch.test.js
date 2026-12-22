import assert from 'node:assert/strict';
import test from 'node:test';
import { FINGER, SLOP, fingerSize, hits, pointFrom, sizeForFingers, trackDrag } from '../src/kit/touch.js';

function element() {
  const listeners = {};
  const el = {
    style: {},
    addEventListener(type, fn) {
      listeners[type] = fn;
    },
    removeEventListener(type) {
      delete listeners[type];
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    fire(type, event) {
      listeners[type]?.(event);
    },
  };
  return el;
}

test('targets are sized for a small finger, and a near miss still counts', () => {
  assert.ok(FINGER >= 68);
  assert.equal(fingerSize(20), FINGER);
  assert.equal(fingerSize(90), 90);
  const box = { left: 10, top: 10, right: 40, bottom: 40 };
  assert.equal(hits(box, 25, 25), true);
  assert.equal(hits(box, 10 - SLOP, 20), true);
  assert.equal(hits(box, 10 - SLOP - 2, 20), false);
  assert.equal(hits(null, 0, 0), false);
  assert.deepEqual(pointFrom({ clientX: 4, clientY: 9, pointerId: 3 }), { x: 4, y: 9, id: 3 });
  const el = element();
  sizeForFingers(el);
  assert.equal(el.style.minWidth, `${FINGER}px`);
  assert.equal(el.style.minHeight, `${FINGER}px`);
});

test('a small wobble is still a tap, and a real drag moves', () => {
  const el = element();
  const moves = [];
  let ended = null;
  const unbind = trackDrag(el, {
    onMove(point) {
      moves.push(point);
    },
    onEnd(point, info) {
      ended = { point, info };
    },
  });
  el.fire('pointerdown', { clientX: 0, clientY: 0, pointerId: 1 });
  el.fire('pointermove', { clientX: 3, clientY: 2, pointerId: 1 });
  assert.equal(moves.length, 0);
  el.fire('pointermove', { clientX: 30, clientY: 4, pointerId: 1 });
  assert.equal(moves.length, 1);
  el.fire('pointerup', { clientX: 30, clientY: 4, pointerId: 1 });
  assert.equal(ended.info.moved, true);
  unbind();
  el.fire('pointerdown', { clientX: 0, clientY: 0, pointerId: 2 });
  assert.equal(moves.length, 1);
});
