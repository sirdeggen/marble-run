import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeAudio, fakeCaches, memoryStorage } from './voice-fakes.js';

// The first line of a page is often spoken before the engine script has arrived (Grit reads its
// story at mount). Once the engine is there, cancel, Home and a model line must still stop it.
let talking = null;
let cancels = 0;
globalThis.speechSynthesis = {
  getVoices: () => [],
  addEventListener() {},
  cancel() {
    cancels += 1;
    const utterance = talking;
    talking = null;
    utterance?.onerror?.();
  },
  speak(utterance) {
    if (utterance.text) talking = utterance;
  },
};
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};
globalThis.localStorage = memoryStorage();
globalThis.caches = fakeCaches();
// A worker that is ready at once and makes any clip asked for.
globalThis.Worker = class {
  postMessage(message) {
    if (message.type === 'init') queueMicrotask(() => this.onmessage({ data: { type: 'ready', downloaded: 0 } }));
    if (message.type === 'synth') {
      queueMicrotask(() => this.onmessage({ data: { type: 'done', id: message.id, samples: new Float32Array(4410).fill(0.1), sampleRate: 44100 } }));
    }
  }
  terminate() {}
};

const { createVoice } = await import('../src/voice/index.js');
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 250));
};

test('a line begun before the engine loaded is stopped by cancel once the engine is there', async () => {
  const voice = createVoice({ audio: fakeAudio(), game: 'texas-grit' });
  const story = voice.speak('Once upon a time, the ranch woke up early. The story goes on for a while.');
  assert.ok(talking, 'the iPad voice is reading the story');
  await settle();
  assert.equal(voice.status().speaking, 'system', 'the engine took the line over');
  const before = cancels;
  voice.cancel();
  assert.equal(cancels, before + 1);
  assert.equal(talking, null);
  assert.deepEqual(await story, { how: 'system', done: false });
  voice.destroy();
});

test('a made line stops the iPad voice first, and destroy (Home) stops it too', async () => {
  const audio = fakeAudio({ state: 'suspended' });
  const voice = createVoice({ audio, game: 'texas-grit' });
  voice.prepare(['Tap the goat.']);
  await settle();
  voice.speak('The long story starts again, and it goes on for quite a while.');
  assert.ok(talking, 'no Web Audio yet, so the iPad voice reads it');
  audio.ctx.state = 'running';
  voice.speak('Tap the goat.');
  assert.equal(talking, null, 'the story was stopped');
  assert.equal(audio.started.length, 1);
  audio.ctx.state = 'suspended';
  voice.speak('One more long line for the iPad voice to read out loud.');
  assert.ok(talking);
  voice.destroy();
  assert.equal(talking, null);
});
