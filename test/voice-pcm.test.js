import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CEILING,
  TARGET_LUFS,
  finishClip,
  fromInt16,
  joinClips,
  loudness,
  normalize,
  peak,
  toInt16,
  trimSilence,
  wavBytes,
} from '../src/voice/pcm.js';

const RATE = 44100;

function tone(seconds, { freq = 440, amp = 0.1, rate = RATE } = {}) {
  const out = new Float32Array(Math.round(seconds * rate));
  for (let i = 0; i < out.length; i += 1) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / rate);
  return out;
}

function hiss(seconds, amp) {
  const out = new Float32Array(Math.round(seconds * RATE));
  let x = 12345;
  for (let i = 0; i < out.length; i += 1) {
    x = (x * 1103515245 + 12345) >>> 0;
    out[i] = amp * ((x / 2 ** 32) * 2 - 1);
  }
  return out;
}

function concat(...parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

test('a full-scale 997 Hz sine reads -3.01 LUFS at 44.1 and 48 kHz (BS.1770 reference)', () => {
  for (const rate of [44100, 48000]) {
    const level = loudness(tone(3, { freq: 997, amp: 1, rate }), rate);
    assert.ok(Math.abs(level - -3.01) < 0.05, `got ${level} at ${rate}`);
  }
  assert.equal(loudness(new Float32Array(RATE), RATE), -Infinity);
});

test('trimming keeps about 40 ms around the speech and cuts the model silence', () => {
  const speech = tone(1, { amp: 0.3 });
  const clip = concat(hiss(0.5, 0.0002), speech, hiss(0.6, 0.0002));
  const trimmed = trimSilence(clip, RATE);
  const seconds = trimmed.length / RATE;
  assert.ok(seconds > 1.07 && seconds < 1.11, `trimmed to ${seconds}s`);
  // Faded ends: no click at the cut.
  assert.ok(Math.abs(trimmed[0]) < 1e-3);
  assert.ok(Math.abs(trimmed[trimmed.length - 1]) < 1e-3);
});

test('a soft first sound is not trimmed away', () => {
  const soft = tone(0.15, { freq: 5000, amp: 0.004 }); // about -45 dB below the vowel
  const clip = concat(hiss(0.4, 0.00005), soft, tone(0.8, { amp: 0.5 }), hiss(0.4, 0.00005));
  const trimmed = trimSilence(clip, RATE);
  assert.ok(trimmed.length / RATE > 0.95 + 0.07, `lost the soft start: ${trimmed.length / RATE}s`);
});

test('the low hum some voices make before speaking is cut, a soft hiss is not', () => {
  const hum = tone(0.25, { freq: 250, amp: 0.5 * 10 ** (-42 / 20) }); // under 600 Hz, 42 dB down
  const hummed = trimSilence(concat(hiss(0.3, 0.00001), hum, tone(0.8, { amp: 0.5 }), hiss(0.3, 0.00001)), RATE);
  assert.ok(Math.abs(hummed.length / RATE - (0.8 + 0.08)) < 0.02, `hum kept: ${hummed.length / RATE}s`);

  const sh = tone(0.12, { freq: 4000, amp: 0.5 * 10 ** (-44 / 20) });
  const soft = trimSilence(concat(hiss(0.3, 0.00001), hum, sh, tone(0.8, { amp: 0.5 }), hiss(0.3, 0.00001)), RATE);
  assert.ok(soft.length / RATE > 0.8 + 0.12 + 0.07, `lost the soft start: ${soft.length / RATE}s`);
});

test('silence trims to nothing', () => {
  assert.equal(trimSilence(new Float32Array(RATE), RATE).length, 0);
});

test('normalising reaches the target loudness and never passes the peak ceiling', () => {
  const quiet = concat(tone(1.5, { amp: 0.02 }), tone(1.5, { freq: 220, amp: 0.03 }));
  normalize(quiet, RATE);
  assert.ok(Math.abs(loudness(quiet, RATE) - TARGET_LUFS) < 0.3);
  assert.ok(peak(quiet) <= CEILING + 1e-6);

  // A spiky clip is held at the ceiling instead of reaching the target.
  const spiky = tone(1.5, { amp: 0.01 });
  spiky[1000] = 0.5;
  normalize(spiky, RATE);
  assert.ok(peak(spiky) <= CEILING + 1e-6);

  const silent = new Float32Array(100);
  assert.equal(normalize(silent, RATE), 1);
});

test('finishClip trims then levels', () => {
  const clip = concat(hiss(0.5, 0.0001), tone(1.2, { amp: 0.05 }), hiss(0.5, 0.0001));
  const done = finishClip(clip, RATE);
  assert.ok(done.length / RATE < 1.3);
  assert.ok(Math.abs(loudness(done, RATE) - TARGET_LUFS) < 0.5);
});

test('a silent clip becomes a short quiet clip, never an empty one', () => {
  const done = finishClip(new Float32Array(RATE), RATE);
  assert.equal(done.length, Math.round(RATE * 0.05));
  assert.equal(peak(done), 0);
});

test('16-bit round trip and joins with pauses', () => {
  const samples = Float32Array.from([0, 0.5, -0.5, 1, -1, 2]);
  const back = fromInt16(toInt16(samples).buffer);
  assert.ok(Math.abs(back[1] - 0.5) < 1e-4);
  assert.equal(back[5], 1);
  const joined = joinClips([{ samples: new Float32Array(10).fill(1), pause: 0.001 }, { samples: new Float32Array(5).fill(1), pause: 9 }], 1000);
  assert.equal(joined.length, 16);
  assert.equal(joined[10], 0);
  const wav = wavBytes(new Float32Array(4), RATE);
  assert.equal(wav.length, 44 + 8);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
});
