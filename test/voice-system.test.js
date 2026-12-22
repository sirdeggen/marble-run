import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeTimers } from './voice-fakes.js';
import { bestVoice, createSystemVoice, fingerDown, installVoiceInput, rankVoice, speechChunks } from '../src/voice/system.js';

const v = (name, voiceURI, lang = 'en-US', localService = true) => ({ name, voiceURI, lang, localService });

const IPAD = [
  v('Albert', 'com.apple.speech.synthesis.voice.Albert'),
  v('Bubbles', 'com.apple.speech.synthesis.voice.Bubbles'),
  v('Eddy (English (US))', 'com.apple.eloquence.en-US.Eddy'),
  v('Grandma (English (US))', 'com.apple.eloquence.en-US.Grandma'),
  v('Samantha', 'com.apple.voice.compact.en-US.Samantha'),
  v('Daniel', 'com.apple.voice.compact.en-GB.Daniel', 'en-GB'),
  v('Thomas', 'com.apple.voice.compact.fr-FR.Thomas', 'fr-FR'),
];

test('novelty and Eloquence voices are never picked', () => {
  for (const voice of IPAD.slice(0, 4)) assert.equal(rankVoice(voice), -1, voice.name);
  // Chrome on a Mac names them without the Apple identifier.
  assert.equal(rankVoice(v('Zarvox', 'Zarvox')), -1);
  assert.equal(rankVoice(v('Shelley (English (US))', 'Shelley (English (US))')), -1);
  assert.equal(rankVoice(v('Thomas', 'x', 'fr-FR')), -1);
  assert.equal(rankVoice(null), -1);
});

test('real en-US voices win: Premium, then Enhanced, Siri, Samantha, then others', () => {
  assert.equal(bestVoice(IPAD).name, 'Samantha');
  const better = [...IPAD, v('Evan (Enhanced)', 'com.apple.voice.enhanced.en-US.Evan'), v('Ava (Premium)', 'com.apple.voice.premium.en-US.Ava')];
  assert.equal(bestVoice(better).name, 'Ava (Premium)');
  assert.equal(bestVoice(better.slice(0, -1)).name, 'Evan (Enhanced)');
  assert.equal(bestVoice([v('Nicky', 'com.apple.ttsbundle.siri_Nicky_en-US_compact'), IPAD[4]]).name, 'Nicky');
  // A local voice beats a network voice that falls silent offline; en-US beats en-GB.
  assert.equal(bestVoice([v('Google US English', 'Google US English', 'en-US', false), v('Local', 'local')]).name, 'Local');
  assert.equal(bestVoice([IPAD[5], v('Fred US', 'x-us', 'en_US')]).name, 'Fred US');
  assert.equal(bestVoice([]), null);
});

function fakeSynth(voices = []) {
  const spoken = [];
  const listeners = {};
  return {
    spoken,
    cancels: 0,
    getVoices: () => voices,
    addEventListener: (type, fn) => {
      listeners[type] = fn;
    },
    fire: (type) => listeners[type]?.(),
    cancel() {
      this.cancels += 1;
    },
    speak(utterance) {
      spoken.push(utterance);
    },
    voices,
  };
}

class FakeUtterance {
  constructor(text) {
    this.text = text;
  }
}

test('the system voice speaks en-US at the old rate and waits for the voice list', async () => {
  const synth = fakeSynth([]);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  voice.warm();
  const first = voice.speak('Which shape is this?', { pitch: 1.1 });
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].lang, 'en-US');
  assert.equal(synth.spoken[0].rate, 0.92);
  assert.equal(synth.spoken[0].pitch, 1.1);
  assert.equal(synth.spoken[0].voice, undefined); // no list yet: Safari picks by lang
  synth.spoken[0].onend();
  assert.deepEqual(await first, { how: 'system', done: true });

  synth.voices.push(...IPAD);
  synth.fire('voiceschanged');
  voice.speak('Yes!');
  assert.equal(synth.spoken[1].voice.name, 'Samantha');
});

test('a newer line cuts off the older one, and a broken engine is ignored', async () => {
  const synth = fakeSynth(IPAD);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  const first = voice.speak('One');
  const second = voice.speak('Two');
  assert.deepEqual(await first, { how: 'system', done: false });
  synth.spoken[1].onerror();
  assert.deepEqual(await second, { how: 'system', done: false });
  assert.ok(synth.cancels >= 2);

  const none = createSystemVoice({ synth: null, Utterance: FakeUtterance });
  assert.deepEqual(await none.speak('Hi'), { how: 'none', done: false });
  const throwing = createSystemVoice({ synth: { ...synth, speak() { throw new Error('no'); }, cancel() {} }, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  assert.deepEqual(await throwing.speak('Hi'), { how: 'none', done: false });
});

test('unlock speaks one silent empty line, once, and never throws', () => {
  const synth = fakeSynth(IPAD);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  voice.unlock();
  voice.unlock();
  assert.equal(synth.spoken.length, 1);
  assert.equal(synth.spoken[0].text, '');
  assert.equal(synth.spoken[0].volume, 0);
  assert.equal(synth.cancels, 0, 'a line already talking is left alone');
  assert.doesNotThrow(() => createSystemVoice({ synth: null, Utterance: FakeUtterance }).unlock());
  assert.doesNotThrow(() => createSystemVoice({ synth: { speak() { throw new Error('no'); } }, Utterance: FakeUtterance }).unlock());
});

test('a long line is split into pieces Safari can finish', async () => {
  const text = 'The little wooden bridge goes over the creek and the ducks swim under it. Then Audrey counts the sticks one by one until the bridge feels strong.';
  const parts = speechChunks(text);
  assert.ok(parts.length >= 2);
  assert.ok(parts.every((part) => part.length <= 110));
  assert.equal(parts.join(' '), text);
  const synth = fakeSynth(IPAD);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  const pending = voice.speak(text);
  assert.equal(synth.spoken[0].text, parts[0]);
  synth.spoken[0].onend();
  assert.equal(synth.spoken[1].text, parts[1]);
  synth.spoken[1].onend();
  assert.deepEqual(await pending, { how: 'system', done: true });
});

test('Safari does not speak in the same turn as cancel, and a stuck line still settles', async () => {
  const synth = fakeSynth(IPAD);
  synth.paused = false;
  synth.speaking = false;
  synth.resume = () => {
    synth.paused = false;
  };
  const timers = fakeTimers();
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: timers.set, clearTimer: timers.clear });
  const first = voice.speak('One');
  assert.equal(synth.spoken.length, 1);
  synth.speaking = true;
  const second = voice.speak('Two');
  assert.equal(synth.spoken.length, 1, 'the new line waits out the cancel');
  assert.ok(synth.cancels >= 1);
  timers.advance(80);
  assert.equal(synth.spoken.length, 2);
  synth.spoken[1].onend();
  assert.deepEqual(await second, { how: 'system', done: true });
  synth.spoken[0].onerror();
  assert.deepEqual(await first, { how: 'system', done: false });

  const quiet = fakeSynth(IPAD);
  const clock = fakeTimers();
  const hanging = createSystemVoice({ synth: quiet, Utterance: FakeUtterance, setTimer: clock.set, clearTimer: clock.clear });
  const stuck = hanging.speak('Hello');
  clock.advance(4000);
  assert.deepEqual(await stuck, { how: 'system', done: false });
});

test('an empty unlock that never ends is cancelled, unless a real line has started', () => {
  const timers = fakeTimers();
  const synth = fakeSynth(IPAD);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: timers.set, clearTimer: timers.clear });
  voice.unlock();
  assert.equal(synth.cancels, 0);
  timers.advance(400);
  assert.equal(synth.cancels, 1);

  const live = fakeTimers();
  const talking = fakeSynth(IPAD);
  const next = createSystemVoice({ synth: talking, Utterance: FakeUtterance, setTimer: live.set, clearTimer: live.clear });
  next.unlock();
  next.speak('Hi');
  live.advance(400);
  assert.equal(talking.cancels, 1, 'the real line is not cancelled by the empty unlock');
});

test('a line asked for while a finger is down starts on the lift', async () => {
  const target = new EventTarget();
  installVoiceInput(target, { prime: false });
  let guard = 0;
  while (fingerDown() && guard < 6) {
    target.dispatchEvent(new Event('pointerup'));
    guard += 1;
  }
  const synth = fakeSynth(IPAD);
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  target.dispatchEvent(new Event('pointerdown'));
  try {
    assert.equal(fingerDown(), true);
    const pending = voice.speak('Hello');
    assert.equal(synth.spoken.length, 0);
    target.dispatchEvent(new Event('pointerup'));
    assert.equal(synth.spoken.length, 1);
    synth.spoken[0].onend();
    assert.deepEqual(await pending, { how: 'system', done: true });
  } finally {
    if (fingerDown()) target.dispatchEvent(new Event('pointerup'));
  }
});

test('nudge resumes a queue the iPad left paused', () => {
  const synth = fakeSynth(IPAD);
  synth.paused = true;
  let resumes = 0;
  synth.resume = () => {
    resumes += 1;
    synth.paused = false;
  };
  const voice = createSystemVoice({ synth, Utterance: FakeUtterance, setTimer: () => 0, clearTimer: () => {} });
  voice.nudge();
  voice.nudge();
  assert.equal(resumes, 1);
});
