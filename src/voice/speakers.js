// Who sounds like whom. Supertonic 3 presets are F1–F5 and M1–M5. The picks and the
// speeds are explained in scripts/voice/README.md. pitch is only a hint for the iPad voice.
// Narrators use voices no cast member has, so a character never sounds like the storyteller.

/** The narrator of each speaking game. */
export const NARRATORS = {
  'shape-of-the-world': { voice: 'F3', speed: 0.9, pitch: 1 },
  'texas-grit': { voice: 'F3', speed: 0.78, pitch: 1 },
  'starship-merit': { voice: 'M5', speed: 0.78, pitch: 0.9 },
  maestro: { voice: 'F3', speed: 0.78, pitch: 1 },
  'lemon-lane': { voice: 'F3', speed: 0.78, pitch: 1 },
  'brick-yard': { voice: 'F3', speed: 0.78, pitch: 1 },
  'band-room': { voice: 'F3', speed: 0.78, pitch: 1 },
  bakery: { voice: 'F3', speed: 0.78, pitch: 1 },
  'toy-factory': { voice: 'F3', speed: 0.78, pitch: 1 },
  'juniper-greenhouse': { voice: 'F3', speed: 0.78, pitch: 1 },
  'marble-run': { voice: 'F3', speed: 0.78, pitch: 1 },
};

/** Any other game, or a game that has not picked a narrator yet. */
export const DEFAULT_NARRATOR = { voice: 'F3', speed: 0.9, pitch: 1 };

/** Audrey's family and friends from src/cast.js. */
export const CAST_VOICES = {
  audrey: { voice: 'F2', speed: 0.8, pitch: 1.1 },
  mommy: { voice: 'F1', speed: 0.8, pitch: 1 },
  daddy: { voice: 'M4', speed: 0.8, pitch: 0.9 },
  mia: { voice: 'F5', speed: 0.8, pitch: 1.15 },
  olivia: { voice: 'F5', speed: 0.8, pitch: 1.15 },
  bella: { voice: 'F5', speed: 0.8, pitch: 1.15 },
  hugh: { voice: 'M1', speed: 0.8, pitch: 1.1 },
  luke: { voice: 'M1', speed: 0.8, pitch: 1.1 },
  tristan: { voice: 'M1', speed: 0.8, pitch: 1.1 },
};

/** Every speaker id a game may pass as `who`. */
export const SPEAKERS = ['narrator', ...Object.keys(CAST_VOICES)];

/** Preset, speed, and system-voice pitch. Unknown ids get the narrator. */
export function voiceFor(game, who = 'narrator') {
  const narrator = NARRATORS[game] || DEFAULT_NARRATOR;
  if (!who || who === 'narrator') return narrator;
  return CAST_VOICES[who] || narrator;
}
