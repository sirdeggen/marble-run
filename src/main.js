import './style.css';
import { mount } from './games/marble-run/game.js';
import { installGuards } from './guards.js';
import { registerServiceWorker } from './pwa.js';
import { createAudio } from './sound.js';
import { installVoiceInput } from './voice/system.js';

const root = document.querySelector('#app');
const audio = createAudio();
installVoiceInput();
installGuards();
registerServiceWorker();

const HUB_URL = 'https://sparkle-games.vercel.app';

function onHome() {
  window.location.href = HUB_URL;
}

mount(root, { audio, onHome });

if (import.meta.env.DEV) {
  window.__sparkleAudio = audio;
}
