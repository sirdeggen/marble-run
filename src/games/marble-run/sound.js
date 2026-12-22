/**
 * Wooden knocks, glass clacks, and a small bell.
 * Everything goes through the shared mixer. Notes are short and quiet,
 * and a second tap does not pile onto one that just started.
 */

const NOTES = [523.25, 587.33, 659.25, 783.99, 880];

const LINES = {
  cup: 'A cup for the marble.',
  bell: 'A bell, then a cup.',
  far: 'The cup sits on the far side.',
  funnel: 'Down through the funnel.',
  seesaw: 'Across the little seesaw.',
  free: 'Build any path you like.',
};

function nowMs() {
  return globalThis.performance?.now?.() ?? Date.now();
}

/**
 * @param {object} audio the mixer passed into mount
 * @param {{ speak?: Function, cancel?: Function }} [voice]
 */
export function createSounds(audio, voice = null) {
  const last = {};

  function allow(key, gap) {
    const t = nowMs();
    if (t - (last[key] || 0) < gap) return false;
    last[key] = t;
    return true;
  }

  function tone(freq, dur, gain, extra = {}) {
    audio?.tone?.({ freq, dur, type: 'sine', gain, ...extra });
  }

  function wood(freq, dur, gain, slideTo) {
    audio?.tone?.({ freq, dur, type: 'triangle', gain, slideTo });
  }

  return {
    /** A piece finding its pegs. */
    place() {
      if (!allow('place', 40)) return;
      wood(186, 0.07, 0.038, 128);
      tone(520, 0.035, 0.014, { delay: 0.012 });
    },
    /** Turning a piece on its pegs. */
    turn() {
      if (!allow('turn', 50)) return;
      wood(210, 0.05, 0.03, 160);
    },
    lift() {
      if (!allow('lift', 50)) return;
      wood(164, 0.05, 0.026, 120);
    },
    /** The lever lets a marble go. */
    lever() {
      if (!allow('lever', 90)) return;
      wood(142, 0.09, 0.04, 96);
      tone(390, 0.05, 0.016, { delay: 0.02 });
      audio?.whoosh?.(0.02);
    },
    /** Two marbles, or a marble meeting wood with some speed. */
    clack(speed = 1) {
      if (!allow('clack', 55)) return;
      const s = Math.max(0, Math.min(6, Number(speed) || 0));
      const gain = Math.min(0.04, 0.012 + s * 0.005);
      tone(640 + s * 36, 0.03, gain * 0.7);
      wood(210, 0.05, gain, 140);
    },
    tick() {
      if (!allow('tick', 80)) return;
      tone(310, 0.02, 0.01);
    },
    chime(note = 0) {
      if (!allow('chime', 110)) return;
      const freq = NOTES[Math.abs(note | 0) % NOTES.length];
      tone(freq, 0.46, 0.038);
      tone(freq * 2, 0.28, 0.011, { delay: 0.018 });
      audio?.tone?.({ freq: freq * 2.5, dur: 0.16, type: 'triangle', gain: 0.006, delay: 0.03 });
    },
    cup() {
      if (!allow('cup', 160)) return;
      wood(174, 0.14, 0.032, 128);
      tone(349, 0.22, 0.018, { delay: 0.05 });
    },
    seesaw() {
      if (!allow('seesaw', 140)) return;
      wood(150, 0.12, 0.03, 108);
    },
    basket() {
      if (!allow('basket', 180)) return;
      wood(96, 0.16, 0.036, 68);
      tone(180, 0.08, 0.01, { delay: 0.03 });
    },
    /** A short invitation. Never a prize, and never waited on. */
    invite(id) {
      const line = LINES[id];
      if (!line || !voice?.speak) return;
      voice.cancel?.();
      voice.speak(line, { who: 'audrey' });
    },
  };
}
