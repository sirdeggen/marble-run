// The one door for sound and speech. Games import from here.
//
//   import { createVoice } from '../../sound.js';
//   const voice = createVoice({ audio, game: 'bakery' });
//   voice.speak('The buns are ready.');          // never rejects, never hangs
//
//   import { withMix } from '../../sound.js';
//   withMix(audio, (ctx, dest, time) => { /* your own nodes */ });
//
// The mixer itself is created once in main.js and passed into mount() as `audio`.
// How it behaves on an iPad, and the picture kit beside it, is written up in docs/QUALITY.md.

export { createAudio, withMix, HOLD_MS } from './audio.js';
export { createVoice, SPEAKERS, VOICE_CREDIT } from './voice/index.js';
export { installVoiceInput } from './voice/system.js';
