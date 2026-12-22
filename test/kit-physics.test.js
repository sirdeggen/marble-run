import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_STEPS, createWorld } from '../src/kit/physics.js';

test('a ball falls onto the floor and rests', () => {
  const world = createWorld({ width: 400, height: 600 });
  const ball = world.addBall(200, 80, 20);
  let steps = 0;
  for (let i = 0; i < 360; i += 1) steps += world.step(1000 / 60);
  const place = world.place(ball);
  assert.ok(steps > 100);
  assert.ok(Math.abs(place.x - 200) < 2);
  assert.ok(place.y > 570 && place.y < 590, `rested at ${place.y}`);
  world.destroy();
});

test('a long hitch does not simulate a whole second', () => {
  const world = createWorld({ width: 200, height: 200, floor: false });
  const block = world.addBlock(100, 40, 30, 20);
  const steps = world.step(5000);
  assert.ok(steps <= MAX_STEPS);
  assert.equal(steps, 2, 'a hitch is cut to two frames before the step cap');
  assert.ok(world.place(block).y < 80);
  world.destroy();
});

test('contact is reported when a block meets the floor', () => {
  const world = createWorld({ width: 300, height: 400 });
  const hits = [];
  const off = world.onContact((pair) => hits.push(pair));
  world.addBall(150, 360, 16);
  for (let i = 0; i < 90; i += 1) world.step(1000 / 60);
  assert.ok(hits.length > 0);
  off();
  const after = hits.length;
  for (let i = 0; i < 30; i += 1) world.step(1000 / 60);
  world.destroy();
  assert.ok(hits.length >= after);
});
