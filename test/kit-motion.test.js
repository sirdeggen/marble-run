import assert from 'node:assert/strict';
import test from 'node:test';
import { FRAME_MS, MAX_FRAME_MS, approach, clampFrame, ease, lerp, loop, tween } from '../src/kit/motion.js';

test('frames stay inside one or two refreshes', () => {
  assert.equal(FRAME_MS, 1000 / 60);
  assert.equal(clampFrame(0), 0);
  assert.equal(clampFrame(-4), 0);
  assert.equal(clampFrame(Number.NaN), 0);
  assert.equal(clampFrame(12), 12);
  assert.equal(clampFrame(5000), MAX_FRAME_MS);
});

test('easing starts and ends where a toy should', () => {
  for (const name of ['linear', 'smooth', 'outCubic', 'inOutCubic', 'outBack']) {
    assert.equal(ease[name](0), 0, name);
    assert.ok(Math.abs(ease[name](1) - 1) < 1e-9, name);
  }
  assert.equal(ease.smooth(0.5), 0.5);
  assert.ok(ease.outBack(0.8) > 1, 'a small overshoot, then it settles');
  assert.equal(lerp(10, 20, 0.25), 12.5);
});

test('approach glides toward the target and ignores a bad step', () => {
  const next = approach(0, 100, 8, 16);
  assert.ok(next > 0 && next < 100);
  assert.equal(approach(4, 10, 8, 0), 4);
  assert.equal(approach(4, 10, 0, 16), 4);
});

test('tween finishes, and stop resolves so a game does not wait', async () => {
  let now = 0;
  let queued = null;
  let cancelled = 0;
  const running = tween({
    from: 0,
    to: 10,
    duration: 100,
    now: () => now,
    raf(fn) {
      queued = fn;
      return 1;
    },
    cancel() {
      cancelled += 1;
    },
  });
  now = 100;
  queued();
  assert.equal(await running.done, 10);
  assert.equal(cancelled, 1);

  now = 0;
  queued = null;
  const stopped = tween({
    from: 0,
    to: 10,
    duration: 100,
    now: () => now,
    raf(fn) {
      queued = fn;
      return 2;
    },
    cancel() {},
  });
  now = 40;
  queued();
  stopped.stop();
  const value = await stopped.done;
  assert.ok(value > 0 && value < 10);
});

test('a loop hands out capped steps and stops', () => {
  let now = 0;
  let queued = null;
  const steps = [];
  const stop = loop((dt) => steps.push(dt), {
    now: () => now,
    raf(fn) {
      queued = fn;
      return 1;
    },
    cancel() {},
  });
  queued(16);
  queued(200);
  stop();
  const after = steps.length;
  queued(220);
  assert.deepEqual(steps.length, after);
  assert.equal(steps[0], 16);
  assert.equal(steps[1], MAX_FRAME_MS);
});
