import assert from 'node:assert/strict';
import test from 'node:test';
import { createClipStore, createMemoryClips } from '../src/voice/clips.js';
import { CLIP_CACHE } from '../src/voice/model.js';
import { clipKey } from '../src/voice/text.js';
import { fakeCaches, fakeTimers } from './voice-fakes.js';

const clip = (n, value = 0.25) => ({ samples: new Float32Array(n).fill(value), sampleRate: 44100 });
const key = (text, model = 'supertonic-3-v1') => clipKey({ model, voice: 'F2', speed: 0.9, text });

test('memory keeps the most recently used clips under its byte cap', () => {
  const memory = createMemoryClips({ maxBytes: 3 * 400 });
  memory.set('a', clip(100));
  memory.set('b', clip(100));
  memory.set('c', clip(100));
  assert.ok(memory.get('a')); // a is now the newest
  memory.set('d', clip(100)); // b goes
  assert.equal(memory.has('b'), false);
  assert.ok(memory.has('a') && memory.has('c') && memory.has('d'));
  assert.equal(memory.bytes, 1200);
  memory.set('huge', clip(1000)); // bigger than the cap: kept alone
  assert.equal(memory.size, 1);
  assert.equal(memory.get('nope'), null);
});

test('the store saves 16-bit clips, reads them back after a restart, and checks the key', async () => {
  const caches = fakeCaches();
  const timers = fakeTimers();
  const options = { caches, now: timers.now, setTimer: timers.set };
  const store = createClipStore(options);
  await store.init();
  assert.equal(store.has(key('Hello.')), false);
  assert.equal(await store.write(key('Hello.'), clip(1000, 0.5)), true);
  assert.equal(store.has(key('Hello.')), true);
  assert.equal(store.bytes, 2000);
  timers.advance(2000); // index saved
  await new Promise((r) => setImmediate(r));

  const again = createClipStore(options);
  await again.init();
  assert.equal(again.has(key('Hello.')), true);
  const back = await again.read(key('Hello.'));
  assert.equal(back.samples.length, 1000);
  assert.ok(Math.abs(back.samples[0] - 0.5) < 1e-4);
  assert.equal(back.sampleRate, 44100);
  assert.equal(await again.read(key('Never made.')), null);
});

test('a clip saved just before the page closed is still found without the index', async () => {
  const caches = fakeCaches();
  const timers = fakeTimers();
  const store = createClipStore({ caches, now: timers.now, setTimer: timers.set });
  await store.init();
  await store.write(key('Quick.'), clip(500));
  // No timers.advance: the index was never written.
  const again = createClipStore({ caches, now: timers.now, setTimer: timers.set });
  await again.init();
  assert.equal(again.has(key('Quick.')), true);
  assert.equal(again.bytes, 1000);
});

test('past the cap the least recently used clips go, down to the low mark', async () => {
  const caches = fakeCaches();
  const timers = fakeTimers();
  const store = createClipStore({ caches, now: timers.now, setTimer: timers.set, maxBytes: 10000, lowBytes: 6000 });
  await store.init();
  for (let i = 0; i < 5; i += 1) {
    timers.advance(10);
    await store.write(key(`Line ${i}.`), clip(1000)); // 2000 bytes each
  }
  assert.equal(store.bytes, 10000);
  timers.advance(10);
  await store.read(key('Line 0.')); // used again, so it stays
  timers.advance(10);
  await store.write(key('Line 5.'), clip(1000));
  assert.ok(store.bytes <= 6000, `${store.bytes}`);
  assert.equal(store.has(key('Line 0.')), true);
  assert.equal(store.has(key('Line 5.')), true);
  assert.equal(store.has(key('Line 1.')), false);
  const stored = caches.stores.get(CLIP_CACHE);
  assert.equal([...stored.keys()].filter((p) => p.endsWith('.pcm')).length, store.size);
});

test('clips from another model version are cleared at start', async () => {
  const caches = fakeCaches();
  const timers = fakeTimers();
  const old = createClipStore({ caches, model: 'supertonic-3-v0', now: timers.now, setTimer: timers.set });
  await old.init();
  await old.write(key('Old.', 'supertonic-3-v0'), clip(100));
  timers.advance(2000);
  await new Promise((r) => setImmediate(r));
  const store = createClipStore({ caches, now: timers.now, setTimer: timers.set });
  await store.init();
  assert.equal(store.size, 0);
  assert.equal([...caches.stores.get(CLIP_CACHE).keys()].some((p) => p.includes('v0')), false);
});

test('no Cache Storage (or a broken one) just means nothing is saved', async () => {
  const none = createClipStore({ caches: null });
  await none.init();
  assert.equal(await none.write(key('A.'), clip(10)), false);
  assert.equal(none.has(key('A.')), false);
  const broken = createClipStore({ caches: { open: () => Promise.reject(new Error('SecurityError')) } });
  await broken.init();
  assert.equal(await broken.write(key('A.'), clip(10)), false);
});
