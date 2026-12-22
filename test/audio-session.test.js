import assert from 'node:assert/strict';
import test from 'node:test';
import { HOLD_MS, createAudio, withMix } from '../src/audio.js';

function fakeTarget() {
  const listeners = {};
  return {
    listeners,
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    removeEventListener() {},
    fire(type) {
      for (const fn of listeners[type] || []) fn();
    },
  };
}

function fakeContext() {
  const listeners = {};
  const ctx = {
    state: 'suspended',
    currentTime: 1,
    sampleRate: 8000,
    destination: { kind: 'dest' },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    removeEventListener() {},
    emit(type) {
      for (const fn of listeners[type] || []) fn();
    },
    resume() {
      return Promise.resolve();
    },
    createGain() {
      const gain = {
        value: 1,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {},
        setTargetAtTime() {},
        cancelScheduledValues() {},
      };
      return { gain, connect() {} };
    },
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 0 },
        attack: { value: 0 },
        release: { value: 0 },
        connect() {},
      };
    },
    createBuffer() {
      return { duration: 0.1, getChannelData: () => new Float32Array(8) };
    },
    createBufferSource() {
      return { connect() {}, start() {}, stop() {}, loop: false };
    },
    createOscillator() {
      oscs += 1;
      return {
        type: '',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
      };
    },
    createBiquadFilter() {
      return { type: '', frequency: { value: 0 }, connect() {} };
    },
  };
  let oscs = 0;
  return {
    ctx,
    oscCount: () => oscs,
  };
}

function harness({ session = null, resume } = {}) {
  const made = fakeContext();
  if (resume) made.ctx.resume = resume;
  const target = fakeTarget();
  const timers = [];
  let clock = 1000;
  const audio = createAudio({
    target,
    AudioContext: function AudioContext() {
      return made.ctx;
    },
    audioSession: session,
    setTimer(fn, ms) {
      const id = timers.length + 1;
      timers.push({ id, fn, ms });
      return id;
    },
    clearTimer(id) {
      const item = timers.find((timer) => timer.id === id);
      if (item) item.fn = null;
    },
    now: () => clock,
  });
  return {
    audio,
    ctx: made.ctx,
    oscCount: made.oscCount,
    target,
    timers,
    setClock(value) {
      clock = value;
    },
  };
}

test('the mixer does not exist until a gesture, and a tap asks iOS to play through the silent switch', () => {
  const session = { type: 'auto', addEventListener() {} };
  const { audio, ctx } = harness({ session });
  assert.equal(audio.context(), null);
  assert.equal(audio.output(), null);
  assert.equal(audio.isRunning(), false);
  const woken = audio.unlockFromGesture();
  assert.equal(woken, ctx);
  assert.equal(audio.context(), ctx);
  assert.equal(session.type, 'playback');
  assert.equal(audio.context(), audio.unlockFromGesture());
});

test('a note asked for while the mixer is asleep plays when it starts, and is dropped if it never does', async () => {
  let resume = () => Promise.resolve();
  const box = harness({
    resume: () => resume(),
  });
  box.audio.unlockFromGesture();
  const played = box.audio.play((ctx, dest, time) => {
    assert.equal(ctx, box.ctx);
    assert.ok(dest);
    assert.equal(time, box.ctx.currentTime);
  });
  assert.equal(box.oscCount(), 0);
  box.ctx.state = 'running';
  box.ctx.emit('statechange');
  assert.deepEqual(await played, { played: true });

  box.ctx.state = 'suspended';
  const missed = box.audio.play(() => {
    throw new Error('should have been dropped');
  });
  const timer = box.timers.at(-1);
  assert.equal(timer.ms, HOLD_MS);
  timer.fn();
  assert.deepEqual(await missed, { played: false });
});

test('tone waits for running, then refuses to stack past the voice cap', () => {
  const box = harness();
  box.audio.tone({ freq: 440, dur: 0.1 });
  assert.equal(box.audio.context(), null, 'tone does not create a context by itself');
  box.audio.unlockFromGesture();
  box.ctx.state = 'running';
  box.ctx.emit('statechange');
  assert.equal(box.oscCount(), 1);

  for (let i = 0; i < 40; i += 1) box.audio.tone({ freq: 440 + i, dur: 0.2 });
  assert.equal(box.oscCount(), 24);
  assert.doesNotThrow(() => box.audio.pop());
  assert.doesNotThrow(() => box.audio.celebrate());
});

test('withMix uses play when the mixer has it, and the fake path when it does not', async () => {
  const box = harness();
  box.audio.unlockFromGesture();
  box.ctx.state = 'running';
  let saw = 0;
  withMix(box.audio, () => {
    saw += 1;
  });
  await Promise.resolve();
  assert.equal(saw, 1);

  const calls = [];
  withMix({
    context: () => ({ currentTime: 3 }),
    output: () => 'dest',
  }, (ctx, dest, time) => {
    calls.push([time, dest, ctx.currentTime]);
  });
  assert.deepEqual(calls, [[3, 'dest', 3]]);
  assert.doesNotThrow(() => withMix(null, () => {}));
  assert.doesNotThrow(() => withMix({ context: () => null, output: () => null }, () => {
    throw new Error('not called');
  }));
});

test('leaving and coming back tries to resume a sleeping mixer', () => {
  const previous = globalThis.document;
  const doc = {
    visibilityState: 'visible',
    listeners: {},
    addEventListener(type, fn) {
      this.listeners[type] = fn;
    },
  };
  globalThis.document = doc;
  try {
    const box = harness();
    box.audio.unlockFromGesture();
    box.ctx.state = 'interrupted';
    let resumes = 0;
    box.ctx.resume = () => {
      resumes += 1;
      return Promise.resolve();
    };
    doc.listeners.visibilitychange();
    box.target.fire('pageshow');
    assert.equal(resumes, 2);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});

test('whenRunning gives up instead of hanging', () => {
  const box = harness();
  box.audio.unlockFromGesture();
  let ran = 0;
  const cancel = box.audio.whenRunning(() => {
    ran += 1;
  }, 50);
  assert.equal(ran, 0);
  const timer = box.timers.at(-1);
  timer.fn();
  box.ctx.state = 'running';
  box.ctx.emit('statechange');
  assert.equal(ran, 0, 'a waiter that timed out does not run later');
  box.audio.whenRunning(() => {
    ran += 1;
  });
  assert.equal(ran, 1);
  cancel();
});
