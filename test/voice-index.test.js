import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeAudio, fakeCaches, memoryStorage } from './voice-fakes.js';

// A browser without Worker: the model cannot load, so every line uses the system voice.
const spoken = [];
globalThis.speechSynthesis = {
  getVoices: () => [],
  addEventListener() {},
  cancel() {},
  speak(utterance) {
    spoken.push(utterance.text);
    queueMicrotask(() => utterance.onend?.());
  },
};
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};
globalThis.localStorage = memoryStorage();
globalThis.caches = fakeCaches();

const { createVoice, SPEAKERS, VOICE_CREDIT } = await import('../src/voice/index.js');

test('a game voice speaks at once, even before the engine script has loaded', async () => {
  const voice = createVoice({ audio: fakeAudio(), game: 'texas-grit' });
  const first = voice.speak('Good night, ranch.');
  assert.deepEqual(spoken, ['Good night, ranch.'], 'spoke inside the tap');
  assert.deepEqual(await first, { how: 'system', done: true });
  const started = Date.now();
  while (voice.status().model === 'not started' && Date.now() - started < 1500) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.notEqual(voice.status().model, 'not started');
  const second = await voice.speak('The storm comes first.', { who: 'daddy' });
  assert.equal(second.how, 'system');
  assert.equal(voice.status().model, 'failed', 'no Worker here, so the model stays away');
  voice.prepare(['Load the wagon.', { text: 'Timber!', who: 'audrey' }]);
  voice.cancel();
  voice.destroy();
  assert.deepEqual(await voice.speak('After destroy.'), { how: 'none', done: false });
  assert.equal(spoken.includes('After destroy.'), false);
  voice.destroy();
  voice.cancel();
});

test('empty lines say nothing, and the credit line and speakers are exported', async () => {
  const voice = createVoice({ audio: null, game: 'maestro' });
  assert.deepEqual(await voice.speak(''), { how: 'none', done: false });
  assert.equal(VOICE_CREDIT, 'The voices are made by a computer (Supertonic 3).');
  assert.deepEqual(SPEAKERS.slice(0, 2), ['narrator', 'audrey']);
  voice.destroy();
});
