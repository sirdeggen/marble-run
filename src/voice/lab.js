// Voice lab: hear every speaker, and time how long a line takes to start. Dev tool only.
import { createAudio } from '../audio.js';
import { registerServiceWorker } from '../pwa.js';
import { createVoice, SPEAKERS } from './index.js';
import { NARRATORS } from './speakers.js';

const LINES = [
  'Which shape is this?',
  'Texas! Texas is so big that driving across it takes a whole day.',
  'The goat slipped out through a gap in the fence. Chop mesquite for rails, then set them in the gap.',
  'Soft dock. Horizon is berthed at Aurora Station.',
  'Frédéric Chopin wrote piano songs for the night, called nocturnes.',
  'Hooray! You did it, all by yourself!',
  'Yes!',
];

registerServiceWorker();
const audio = createAudio();
const $ = (id) => document.getElementById(id);
const log = [];
let pending = null;
let voice = null;

function note(entry) {
  log.push(entry);
  $('log').textContent = log.slice(-12).map((e) => JSON.stringify(e)).join('\n');
}

// Time from speak() to the first sound, whichever voice makes it.
const startSource = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start = function start(...args) {
  if (pending && this.buffer && this.buffer.length > 1) {
    note({ how: 'model', text: pending.text, ms: Math.round(performance.now() - pending.at) });
    pending = null;
  }
  return startSource.apply(this, args);
};
if (globalThis.speechSynthesis) {
  const speakSystem = speechSynthesis.speak.bind(speechSynthesis);
  speechSynthesis.speak = (utterance) => {
    if (pending) {
      note({ how: 'system', text: pending.text, ms: Math.round(performance.now() - pending.at), voice: utterance.voice?.name || null });
      pending = null;
    }
    return speakSystem(utterance);
  };
}

function newVoice() {
  voice?.destroy();
  voice = createVoice({ audio, game: $('game').value });
}

function speak(text, who = $('who').value) {
  pending = { text, at: performance.now() };
  return voice.speak(text, { who });
}

for (const game of Object.keys(NARRATORS)) $('game').append(new Option(game, game));
for (const who of SPEAKERS) $('who').append(new Option(who, who));
$('game').addEventListener('change', newVoice);
newVoice();

$('unlock').addEventListener('click', () => audio.unlockFromGesture());
$('speak').addEventListener('pointerdown', () => speak($('text').value));
$('prepare').addEventListener('pointerdown', () => voice.prepare([$('text').value], { who: $('who').value }));
$('cancel').addEventListener('pointerdown', () => voice.cancel());
$('unload').addEventListener('pointerdown', () => voice.status().model !== 'not started' && window.__voiceLab.unload());
for (const line of LINES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = line;
  button.addEventListener('pointerdown', () => speak(line));
  $('lines').append(button);
}
setInterval(() => {
  $('status').textContent = JSON.stringify({ crossOriginIsolated: self.crossOriginIsolated, audio: audio.context()?.state || 'none', ...voice.status() }, null, 2);
}, 500);

// For browser tests.
window.__voiceLab = {
  audio,
  log,
  get voice() {
    return voice;
  },
  speak,
  newVoice,
  async unload() {
    const engine = await import('./engine.js').then((m) => m.sharedEngine());
    engine.unloadNow();
  },
};
