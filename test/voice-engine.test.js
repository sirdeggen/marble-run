import assert from 'node:assert/strict';
import test from 'node:test';
import { createClipStore } from '../src/voice/clips.js';
import { FIRST_WAIT_MS, PRIORITY, createEngine } from '../src/voice/engine.js';
import { GUARD_KEY } from '../src/voice/guard.js';
import { MODEL_ID } from '../src/voice/model.js';
import { NARRATORS } from '../src/voice/speakers.js';
import { clipKey } from '../src/voice/text.js';
import { fakeAudio, fakeCaches, fakeSystem, fakeTimers, fakeWorkerFactory, memoryStorage, tick } from './voice-fakes.js';

const GAME = 'texas-grit';
const PICK = NARRATORS[GAME];

async function setup({ state = 'running', flags = {}, storage = memoryStorage(), caches = fakeCaches() } = {}) {
  const timers = fakeTimers();
  const workers = fakeWorkerFactory();
  const system = fakeSystem();
  const audio = fakeAudio({ state });
  const listeners = {};
  const persisted = [];
  const store = createClipStore({ caches, now: timers.now, setTimer: timers.set });
  const page = { visible: true };
  const engine = createEngine({
    makeWorker: workers.make,
    caches,
    storage,
    system,
    threads: 2,
    flags,
    now: timers.now,
    setTimer: timers.set,
    clearTimer: timers.clear,
    listen: (type, fn) => {
      (listeners[type] ||= []).push(fn);
      return () => {
        listeners[type] = listeners[type].filter((f) => f !== fn);
      };
    },
    persist: () => persisted.push(true),
    isVisible: () => page.visible,
    store,
  });
  const fire = (type) => (listeners[type] || []).forEach((fn) => fn());
  engine.mount('game-1', audio);
  // The engine reads the saved clips' index at mount; decisions about the model wait for it.
  await store.init();
  return { engine, timers, workers, system, audio, store, storage, caches, fire, persisted, page };
}

const worker = (t) => t.workers.workers.at(-1);
const synthRequests = (t) => worker(t).sent.filter((m) => m.type === 'synth');

async function readyModel(t) {
  t.engine.prepare(['Warm up.'], { game: GAME, owner: 'game-1' });
  worker(t).reply({ type: 'ready', ms: 100, threads: 2, downloaded: 1 });
  worker(t).finish(0.3);
  await tick();
}

test('model not ready: the system voice speaks inside the tap, and the model starts making the line', async () => {
  const t = await setup();
  const result = t.engine.speak('Good night, ranch.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 1, 'spoke at once');
  assert.equal(t.system.said[0].text, 'Good night, ranch.');
  assert.equal(t.audio.started.length, 0);
  assert.deepEqual(await result, { how: 'system', done: true });
  assert.equal(t.workers.workers.length, 1, 'the model began loading');
  assert.equal(worker(t).sent[0].type, 'init');
  assert.equal(worker(t).sent[0].threads, 2);
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).live.phase, 'load');

  worker(t).reply({ type: 'ready', ms: 100, downloaded: 1234 });
  assert.equal(t.engine.status().model, 'ready');
  assert.equal(t.persisted.length, 1, 'asked to keep storage');
  const job = synthRequests(t)[0];
  assert.equal(job.text, 'Good night, ranch.');
  assert.equal(job.voice, PICK.voice);
  assert.equal(job.speed, PICK.speed);
  worker(t).finish(1);
  await tick();

  // Next time the same line plays from memory, before speak() returns.
  const again = t.engine.speak('Good night, ranch.', { game: GAME, owner: 'game-1' });
  assert.equal(t.audio.started.length, 1, 'played synchronously');
  assert.equal(t.audio.started[0].when, t.audio.ctx.currentTime);
  assert.equal(t.system.said.length, 1);
  t.audio.started[0].onended();
  assert.deepEqual(await again, { how: 'model', done: true });
});

test('a made clip still uses the system voice while the AudioContext is not running', async () => {
  const t = await setup();
  await readyModel(t);
  t.audio.ctx.state = 'suspended';
  t.engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  assert.equal(t.audio.started.length, 0);
  assert.equal(t.system.said.length, 1);
  // A finger lifting unlocks the shared context (games press on pointerdown).
  t.fire('pointerup');
  assert.equal(t.audio.unlocks, 1);
  t.engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  assert.equal(t.audio.started.length, 1);
});

test('model ready: the first sentence is made first and the rest plays right after it', async () => {
  const t = await setup();
  await readyModel(t);
  const result = t.engine.speak('Texas! Texas is so big that driving across it takes a whole day.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 0);
  assert.equal(t.audio.started.length, 0, 'nothing to play yet');
  const [first] = synthRequests(t).slice(-1);
  assert.equal(first.text, 'Texas!');
  worker(t).finish(0.5);
  await tick();
  assert.equal(t.audio.started.length, 1);
  const second = synthRequests(t).at(-1);
  assert.equal(second.text, 'Texas is so big that driving across it takes a whole day.');
  worker(t).finish(2);
  await tick();
  assert.equal(t.audio.started.length, 2);
  const [a, b] = t.audio.started;
  assert.ok(b.when >= a.when + 0.5 + 0.28 - 1e-9, 'back to back with a sentence pause');
  b.onended();
  assert.deepEqual(await result, { how: 'model', done: true });
  assert.equal(t.engine.status().stats.made, 3);
});

test('a newer speak stops the old line, and the old line\'s late clip never plays', async () => {
  const t = await setup();
  await readyModel(t);
  const first = t.engine.speak('The storm comes first.', { game: GAME, owner: 'game-1' });
  const second = t.engine.speak('The woodpile is full.', { game: GAME, owner: 'game-1' });
  assert.deepEqual(await first, { how: 'model', done: false });
  // The worker was already making the first line: it finishes, is kept, and stays silent.
  const inFlight = synthRequests(t).at(-1);
  assert.equal(inFlight.text, 'The storm comes first.');
  worker(t).finish(1);
  await tick();
  assert.equal(t.audio.started.length, 0);
  const key = clipKey({ model: MODEL_ID, voice: PICK.voice, speed: PICK.speed, text: 'The storm comes first.' });
  assert.equal(t.store.has(key), true, 'kept for next time');
  // Then the newer line is made and played.
  assert.equal(synthRequests(t).at(-1).text, 'The woodpile is full.');
  worker(t).finish(1);
  await tick();
  assert.equal(t.audio.started.length, 1);
  t.audio.started[0].onended();
  assert.deepEqual(await second, { how: 'model', done: true });
});

test('cancel stops what is playing and what is waiting', async () => {
  const t = await setup();
  await readyModel(t);
  t.engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  const playing = t.audio.started[0];
  t.engine.cancel('game-1');
  assert.equal(playing.stopped, true);

  const waiting = t.engine.speak('It takes two. Ask your partner to hold the other handle.', { game: GAME, owner: 'game-1' });
  t.engine.cancel('game-1');
  assert.deepEqual(await waiting, { how: 'model', done: false });
  worker(t).finish(1);
  await tick();
  assert.equal(t.audio.started.length, 1, 'nothing new played');
  assert.equal(t.engine.status().queued, 0, 'the second sentence was dropped');
});

test('a newer speak interrupts the system voice too', async () => {
  const t = await setup();
  t.engine.speak('One.', { game: GAME, owner: 'game-1' });
  t.engine.speak('Two.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.cancels, 1);
  t.engine.cancel();
  assert.equal(t.system.cancels, 2);
});

test('a stored clip plays without loading the model at all', async () => {
  const caches = fakeCaches();
  const first = await setup({ caches });
  await readyModel(first);
  first.timers.advance(2000); // index saved
  await tick();

  const t = await setup({ caches });
  await t.store.init();
  const result = t.engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 0);
  await tick();
  await tick();
  assert.equal(t.audio.started.length, 1);
  assert.equal(t.workers.workers.length, 0, 'no model needed');
  t.audio.started[0].onended();
  assert.deepEqual(await result, { how: 'model', done: true });
});

test('prepare waits behind speech and replaces its own earlier list', async () => {
  const t = await setup();
  await readyModel(t);
  t.engine.prepare(['Line one.', 'Line two.', 'Line three.'], { game: GAME, owner: 'game-1' });
  assert.equal(synthRequests(t).at(-1).text, 'Line one.');
  t.engine.prepare(['Line four.', { text: 'Timber!', who: 'daddy' }], { game: GAME, owner: 'game-1' });
  t.engine.speak('Right now!', { game: GAME, owner: 'game-1' });
  worker(t).finish(0.5); // Line one (already in the worker)
  await tick();
  assert.equal(synthRequests(t).at(-1).text, 'Right now!', 'speech goes first');
  worker(t).finish(0.5);
  await tick();
  const next = synthRequests(t).at(-1);
  assert.equal(next.text, 'Line four.');
  worker(t).finish(0.5);
  await tick();
  const daddy = synthRequests(t).at(-1);
  assert.equal(daddy.text, 'Timber!');
  assert.notEqual(daddy.voice, undefined);
  worker(t).finish(0.5);
  await tick();
  assert.equal(synthRequests(t).some((m) => m.text === 'Line two.' || m.text === 'Line three.'), false);
  assert.equal(PRIORITY.prepare > PRIORITY.again, true);
});

test('the model is let go after a quiet spell with no speaking game, and the note is cleared', async () => {
  const t = await setup();
  await readyModel(t);
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).live.phase, 'ready');
  t.engine.unmount('game-1');
  t.timers.advance(19000);
  assert.equal(worker(t).terminated, false);
  t.timers.advance(2000);
  assert.equal(worker(t).terminated, true);
  assert.equal(t.engine.status().model, 'idle');
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).live, null);
  // A game coming back loads it again.
  t.engine.mount('game-2', t.audio);
  t.engine.prepare(['Hello.'], { game: GAME, owner: 'game-2' });
  assert.equal(t.workers.workers.length, 2);
});

test('mounting again inside the quiet spell keeps the model', async () => {
  const t = await setup();
  await readyModel(t);
  t.engine.unmount('game-1');
  t.timers.advance(5000);
  t.engine.mount('game-2', t.audio);
  t.timers.advance(60000);
  assert.equal(worker(t).terminated, false);
});

test('hiding or leaving the page is a clean moment; coming back marks the model live again', async () => {
  const t = await setup();
  await readyModel(t);
  const note = () => JSON.parse(t.storage.getItem(GUARD_KEY)).live;
  t.page.visible = false;
  t.fire('visibilitychange');
  assert.equal(note(), null);
  t.page.visible = true;
  t.fire('visibilitychange');
  assert.equal(note().phase, 'ready');
  t.fire('pagehide');
  assert.equal(note(), null);
});

test('a failed load falls back to the system voice for the rest of the page', async () => {
  const t = await setup();
  t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  worker(t).reply({ type: 'error', message: 'runtime: HTTP 404' });
  // A failed start on two threads is tried once more on one; that failing too is final.
  assert.equal(t.workers.workers.length, 2);
  assert.equal(worker(t).sent[0].threads, 1);
  worker(t).reply({ type: 'error', message: 'runtime: HTTP 404' });
  assert.equal(t.engine.status().model, 'failed');
  assert.equal(worker(t).terminated, true);
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).fails, 1);
  t.engine.speak('Hello again.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 2);
  assert.equal(t.workers.workers.length, 2, 'no retry loop');
});

test('a failed or stalled download does not count against this iPad; a failed start does', async () => {
  const net = await setup();
  net.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  worker(net).reply({ type: 'error', stage: 'download', message: 'vest: HTTP 404' });
  assert.equal(net.engine.status().model, 'failed');
  assert.equal(JSON.parse(net.storage.getItem(GUARD_KEY)).fails, 0);

  const stalled = await setup();
  stalled.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  worker(stalled).reply({ type: 'progress', stage: 'download', part: 'vest', loaded: 1, total: 9 });
  stalled.timers.advance(61000);
  assert.equal(stalled.engine.status().model, 'failed');
  assert.equal(JSON.parse(stalled.storage.getItem(GUARD_KEY)).fails, 0);

  const hung = await setup();
  hung.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  worker(hung).reply({ type: 'progress', stage: 'init', part: 'dp' });
  hung.timers.advance(61000);
  assert.equal(JSON.parse(hung.storage.getItem(GUARD_KEY)).fails, 0, 'first tried again on one thread');
  worker(hung).reply({ type: 'progress', stage: 'init', part: 'dp' });
  hung.timers.advance(61000);
  assert.equal(JSON.parse(hung.storage.getItem(GUARD_KEY)).fails, 1);
});

test('a threaded start that fails is tried on one thread, and later visits start there', async () => {
  const storage = memoryStorage();
  const t = await setup({ storage });
  t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  assert.equal(worker(t).sent[0].threads, 2);
  const first = worker(t);
  first.reply({ type: 'error', stage: 'init', message: 'pthread workers did not start' });
  assert.equal(first.terminated, true);
  assert.equal(t.engine.status().model, 'loading');
  assert.equal(worker(t).sent[0].threads, 1);
  first.reply({ type: 'ready', ms: 1 }); // news from the old worker is ignored
  assert.equal(t.engine.status().model, 'loading');
  worker(t).reply({ type: 'ready', ms: 100, downloaded: 0 });
  assert.equal(t.engine.status().model, 'ready');
  assert.equal(t.engine.status().threads, 1);
  // The queued line was kept and is made now.
  assert.equal(synthRequests(t).at(-1).text, 'Hello.');
  const state = JSON.parse(storage.getItem(GUARD_KEY));
  assert.equal(state.fails, 0);
  assert.equal(state.oneThread, true);

  const next = await setup({ storage });
  next.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  assert.equal(worker(next).sent[0].threads, 1);
});

test('a stalled load and a hung synthesis time out', async () => {
  const t = await setup();
  t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  worker(t).reply({ type: 'progress', stage: 'download', loaded: 10, total: 100 });
  t.timers.advance(59000);
  worker(t).reply({ type: 'progress', stage: 'download', loaded: 20, total: 100 });
  t.timers.advance(59000);
  assert.equal(t.engine.status().model, 'loading', 'progress keeps it alive');
  t.timers.advance(2000);
  assert.equal(t.engine.status().model, 'failed');
  assert.match(t.engine.status().lastError, /stalled/);

  const u = await setup();
  await readyModel(u);
  const result = u.engine.speak('This never comes back.', { game: GAME, owner: 'game-1' });
  u.timers.advance(FIRST_WAIT_MS + 1);
  assert.deepEqual(await result, { how: 'model', done: false });
  u.timers.advance(60000);
  assert.equal(u.engine.status().model, 'failed');
  assert.match(u.engine.status().lastError, /timed out/);
});

test('?voice=off keeps the model off; stored clips still play', async () => {
  const t = await setup({ flags: { off: true } });
  t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  t.engine.prepare(['More.'], { game: GAME, owner: 'game-1' });
  assert.equal(t.workers.workers.length, 0);
  assert.equal(t.engine.status().model, 'off');
  assert.equal(t.system.said.length, 1);
});

test('the crash guard turns the model off after two unclean exits', async () => {
  const storage = memoryStorage();
  for (let visit = 0; visit < 2; visit += 1) {
    const t = await setup({ storage });
    t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
    assert.equal(t.workers.workers.length, 1, `visit ${visit} loads the model`);
    // The page dies here: no pagehide, no unload.
  }
  const t = await setup({ storage });
  assert.equal(t.engine.status().model, 'off');
  assert.equal(t.engine.status().guard.reason, 'crashes');
  t.engine.speak('Hello.', { game: GAME, owner: 'game-1' });
  assert.equal(t.workers.workers.length, 0);
  assert.equal(t.system.said.length, 1);
  // ?voice=reset gives it another chance.
  const reset = await setup({ storage, flags: { reset: true } });
  assert.equal(reset.engine.status().model, 'idle');
});

test('an empty line says nothing', async () => {
  const t = await setup();
  assert.deepEqual(await t.engine.speak('   ', { game: GAME }), { how: 'none', done: false });
  assert.equal(t.system.said.length, 0);
});

test('a line the system voice began before the engine loaded is stopped like any other', async () => {
  const t = await setup();
  await readyModel(t);
  let finish;
  const said = new Promise((resolve) => {
    finish = resolve;
  });
  t.engine.adopt(said, { owner: 'game-1' });
  assert.equal(t.engine.status().speaking, 'system');
  t.engine.cancel('game-1');
  assert.equal(t.system.cancels, 1, 'cancel reaches it');

  t.engine.adopt(said, { owner: 'game-1' });
  t.engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.cancels, 2, 'a model line never plays over it');
  assert.equal(t.audio.started.length, 1);

  t.engine.cancel('game-1');
  t.engine.adopt(said, { owner: 'game-1' });
  t.engine.unmount('game-1');
  assert.equal(t.system.cancels, 3, 'Home and destroy reach it');
  finish({ how: 'system', done: false });
  await tick();
  assert.equal(t.engine.status().speaking, null);
});

test('saved lines never load the model: prepare and a tap wait for the store to be read', async () => {
  const caches = fakeCaches();
  const first = await setup({ caches });
  await readyModel(first);
  first.timers.advance(2000); // index saved
  await tick();

  // A new page: the game prepares at mount, before the index has been read.
  const timers = fakeTimers();
  const workers = fakeWorkerFactory();
  const system = fakeSystem();
  const audio = fakeAudio();
  const store = createClipStore({ caches, now: timers.now, setTimer: timers.set });
  const engine = createEngine({ makeWorker: workers.make, storage: memoryStorage(), system, now: timers.now, setTimer: timers.set, clearTimer: timers.clear, store });
  engine.mount('game-1', audio);
  engine.prepare(['Warm up.'], { game: GAME, owner: 'game-1' });
  engine.remember('Warm up.', { game: GAME, owner: 'game-1' });
  await store.init();
  await tick();
  await tick();
  assert.equal(workers.workers.length, 0, 'no model loaded');
  assert.equal(engine.status().model, 'idle');
  assert.equal(engine.status().stats.storeHits >= 1, true);
  engine.speak('Warm up.', { game: GAME, owner: 'game-1' });
  assert.equal(audio.started.length, 1, 'played from memory inside the tap');
  assert.equal(engine.status().stats.memoryHits, 1, 'a play from memory is counted');
});

test('a prepare list replaced or closed while the store is read is never made', async () => {
  const timers = fakeTimers();
  const workers = fakeWorkerFactory();
  const store = createClipStore({ caches: fakeCaches(), now: timers.now, setTimer: timers.set });
  const engine = createEngine({ makeWorker: workers.make, storage: memoryStorage(), system: fakeSystem(), now: timers.now, setTimer: timers.set, clearTimer: timers.clear, store });
  engine.mount('game-1', fakeAudio());
  engine.prepare(['Old list.'], { game: GAME, owner: 'game-1' });
  engine.prepare(['New list.'], { game: GAME, owner: 'game-1' });
  engine.mount('game-2', fakeAudio());
  engine.prepare(['Closed game.'], { game: GAME, owner: 'game-2' });
  engine.unmount('game-2');
  await store.init();
  await tick();
  workers.workers[0].reply({ type: 'ready', ms: 1 });
  const texts = workers.workers[0].sent.filter((m) => m.type === 'synth').map((m) => m.text);
  assert.deepEqual(texts, ['New list.']);
  assert.equal(engine.status().queued, 0);
});

test('a tap never waits behind a line being made for later: the system voice says it now', async () => {
  const t = await setup();
  await readyModel(t);
  t.engine.prepare(['A long line made ahead that takes the model a good while.'], { game: GAME, owner: 'game-1' });
  const result = t.engine.speak('Hold the other handle!', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 1, 'spoken at once');
  assert.equal(t.system.said[0].text, 'Hold the other handle!');
  assert.deepEqual(await result, { how: 'system', done: true });
  worker(t).finish(3);
  await tick();
  assert.equal(synthRequests(t).at(-1).text, 'Hold the other handle!', 'made next, for next time');
  worker(t).finish(1);
  await tick();
  t.engine.speak('Hold the other handle!', { game: GAME, owner: 'game-1' });
  assert.equal(t.audio.started.length, 1, 'and the model says it the next time');

  // Re-tapping a line whose own first clip is being made still waits for that clip.
  t.engine.prepare(['Being made.'], { game: GAME, owner: 'game-1' });
  const same = t.engine.speak('Being made.', { game: GAME, owner: 'game-1' });
  assert.equal(t.system.said.length, 1);
  worker(t).finish(0.5);
  await tick();
  assert.equal(t.audio.started.length, 2);
  t.audio.started[1].onended();
  assert.deepEqual(await same, { how: 'model', done: true });
});

test('when the model cannot make a tapped line, the system voice says it instead of silence', async () => {
  const t = await setup();
  await readyModel(t);
  const result = t.engine.speak('Luke clipped the tether to the rail.', { game: GAME, who: 'luke', owner: 'game-1' });
  assert.equal(t.system.said.length, 0);
  const job = synthRequests(t).at(-1);
  worker(t).reply({ type: 'error', id: job.id, message: 'voice M1: Failed to fetch' });
  await tick();
  assert.equal(t.system.said.length, 1);
  assert.equal(t.system.said[0].text, 'Luke clipped the tether to the rail.');
  assert.deepEqual(await result, { how: 'system', done: true });
  assert.equal(t.audio.started.length, 0);

  // A line cut off by a newer one is not handed over.
  const old = t.engine.speak('An old line.', { game: GAME, owner: 'game-1' });
  t.engine.cancel('game-1');
  worker(t).reply({ type: 'error', id: synthRequests(t).at(-1).id, message: 'boom' });
  await tick();
  assert.deepEqual(await old, { how: 'model', done: false });
  assert.equal(t.system.said.length, 1);
});

test('a finger lifting also lets the iPad voice speak from timers later', async () => {
  const t = await setup();
  t.fire('pointerup');
  t.fire('click');
  assert.equal(t.system.unlocks, 2, 'the system voice unlocks itself once');
  t.engine.unmount('game-1');
  t.fire('pointerup');
  assert.equal(t.system.unlocks, 2, 'not while no speaking game is open');
});

test('a load that starts while the page is hidden leaves no crash note until it is seen', async () => {
  const t = await setup();
  t.page.visible = false;
  t.engine.prepare(['Made in the background.'], { game: GAME, owner: 'game-1' });
  assert.equal(t.engine.status().model, 'loading');
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).live, null);
  t.page.visible = true;
  t.fire('visibilitychange');
  assert.equal(JSON.parse(t.storage.getItem(GUARD_KEY)).live.phase, 'load');
});
