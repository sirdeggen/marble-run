// Clean-up for made clips: trim the model's long silences, set a steady loudness. No side effects.

export const TARGET_LUFS = -21;
export const CEILING = 0.84; // -1.5 dBFS sample peak
export const MAX_GAIN_DB = 18;

function biquad(input, [b0, b1, b2, a0, a1, a2]) {
  const out = new Float32Array(input.length);
  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i += 1) {
    const x = input[i];
    const y = nb0 * x + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
    out[i] = y;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
  }
  return out;
}

/**
 * ITU-R BS.1770 K-weighting (shelf + high-pass) for any sample rate, using Brecht De Man's
 * derivation, which gives back the standard's 48 kHz coefficients exactly.
 */
export function kWeight(samples, sampleRate) {
  const shelf = (() => {
    const K = Math.tan((Math.PI * 1681.9744509555319) / sampleRate);
    const Q = 0.7071752369554193;
    const Vh = 10 ** (3.99984385397 / 20);
    const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  })();
  const highPass = (() => {
    const K = Math.tan((Math.PI * 38.13547087613982) / sampleRate);
    const Q = 0.5003270373253953;
    const a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0];
  })();
  return biquad(biquad(samples, shelf), highPass);
}

/** Integrated loudness in LUFS (gated, 400 ms blocks, 75% overlap). -Infinity for silence. */
export function loudness(samples, sampleRate) {
  if (!samples.length) return -Infinity;
  const weighted = kWeight(samples, sampleRate);
  const block = Math.round(0.4 * sampleRate);
  const step = Math.round(0.1 * sampleRate);
  const powers = [];
  const meanSquare = (from, to) => {
    let sum = 0;
    for (let i = from; i < to; i += 1) sum += weighted[i] * weighted[i];
    return sum / Math.max(1, to - from);
  };
  if (weighted.length < block) {
    powers.push(meanSquare(0, weighted.length));
  } else {
    for (let at = 0; at + block <= weighted.length; at += step) powers.push(meanSquare(at, at + block));
  }
  const lufs = (power) => -0.691 + 10 * Math.log10(power);
  const loud = powers.filter((p) => p > 0 && lufs(p) > -70);
  if (!loud.length) return -Infinity;
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const gate = lufs(mean(loud)) - 10;
  const kept = loud.filter((p) => lufs(p) > gate);
  return lufs(mean(kept.length ? kept : loud));
}

export function peak(samples) {
  let max = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = Math.abs(samples[i]);
    if (v > max) max = v;
  }
  return max;
}

/** RBJ biquad high-pass coefficients. */
function highPass(freq, sampleRate, q = Math.SQRT1_2) {
  const w = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  return [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
}

function frameRms(samples, frame, frames) {
  const rms = new Float32Array(frames);
  for (let f = 0; f < frames; f += 1) {
    let sum = 0;
    const from = f * frame;
    const to = Math.min(samples.length, from + frame);
    for (let i = from; i < to; i += 1) sum += samples[i] * samples[i];
    rms[f] = Math.sqrt(sum / Math.max(1, to - from));
  }
  return rms;
}

function firstRun(values, threshold, run) {
  for (let f = 0, streak = 0; f < values.length; f += 1) {
    streak = values[f] >= threshold ? streak + 1 : 0;
    if (streak >= run) return f - run + 1;
  }
  return -1;
}

/**
 * Cut the silence the model puts before and after speech, keeping `keepMs` at each end. The end
 * is the last 10 ms frame within `rangeDb` of the loudest frame. Before speaking, some voices
 * (F2, F3, M1) hum for 100-250 ms, almost all under 600 Hz and only 38-46 dB below their loudest
 * sound, so the start is the first run of `run` frames within `startDb` of the loudest, or an
 * earlier soft hiss (energy above `hissHz` within `hissDb`, which the hum never reaches) so a
 * quiet "f", "h" or "s" opening stays. The ends get a short fade.
 */
export function trimSilence(samples, sampleRate, {
  keepMs = 40, rangeDb = 45, startDb = 38, run = 3, hissHz = 2000, hissDb = 50, floorDb = -60, fadeMs = 6,
} = {}) {
  const frame = Math.max(1, Math.round(sampleRate * 0.01));
  const frames = Math.ceil(samples.length / frame);
  const rms = frameRms(samples, frame, frames);
  const loudest = rms.reduce((a, b) => Math.max(a, b), 0);
  if (loudest <= 0) return new Float32Array(0);
  const level = (db, floor = floorDb) => Math.max(loudest * 10 ** (-db / 20), 10 ** (floor / 20));
  const threshold = level(rangeDb);
  let first = 0;
  while (first < frames && rms[first] < threshold) first += 1;
  if (first === frames) return new Float32Array(0);
  let last = frames - 1;
  while (last > first && rms[last] < threshold) last -= 1;
  const voiced = firstRun(rms, level(startDb), run);
  // The model speaks about 20 dB under full scale, so a hiss sits below the general floor.
  const hiss = firstRun(frameRms(biquad(samples, highPass(hissHz, sampleRate)), frame, frames), level(hissDb, floorDb - 20), 2);
  const starts = [voiced, hiss].filter((f) => f >= 0);
  if (starts.length) first = Math.max(first, Math.min(...starts));
  if (first > last) first = last;
  const keep = Math.round((sampleRate * keepMs) / 1000);
  const start = Math.max(0, first * frame - keep);
  const end = Math.min(samples.length, (last + 1) * frame + keep);
  const out = samples.slice(start, end);
  const fade = Math.min(Math.round((sampleRate * fadeMs) / 1000), Math.floor(out.length / 2));
  for (let i = 0; i < fade; i += 1) {
    const g = i / fade;
    out[i] *= g;
    out[out.length - 1 - i] *= g;
  }
  return out;
}

/** Scale to the target loudness, never past the peak ceiling or MAX_GAIN_DB. Returns the gain. */
export function normalize(samples, sampleRate, { target = TARGET_LUFS, ceiling = CEILING } = {}) {
  const level = loudness(samples, sampleRate);
  const top = peak(samples);
  if (!Number.isFinite(level) || top <= 0) return 1;
  let gain = 10 ** (Math.min(target - level, MAX_GAIN_DB) / 20);
  if (top * gain > ceiling) gain = ceiling / top;
  for (let i = 0; i < samples.length; i += 1) samples[i] *= gain;
  return gain;
}

/** Everything a fresh clip goes through before it is played or saved. */
export function finishClip(samples, sampleRate) {
  const trimmed = trimSilence(samples, sampleRate);
  // A silent clip still plays (as 50 ms of quiet): Web Audio cannot make an empty buffer.
  if (!trimmed.length) return new Float32Array(Math.round(sampleRate * 0.05));
  normalize(trimmed, sampleRate);
  return trimmed;
}

/** 16-bit little-endian PCM for Cache Storage (half the bytes of float). */
export function toInt16(samples) {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    out[i] = Math.round(v * 32767);
  }
  return out;
}

export function fromInt16(buffer) {
  const ints = buffer instanceof Int16Array ? buffer : new Int16Array(buffer);
  const out = new Float32Array(ints.length);
  for (let i = 0; i < ints.length; i += 1) out[i] = ints[i] / 32767;
  return out;
}

/** Clips joined with their pauses, for renders outside the browser. */
export function joinClips(parts, sampleRate) {
  const gaps = parts.map((part, i) => (i < parts.length - 1 ? Math.round(part.pause * sampleRate) : 0));
  const length = parts.reduce((sum, part, i) => sum + part.samples.length + gaps[i], 0);
  const out = new Float32Array(length);
  let at = 0;
  parts.forEach((part, i) => {
    out.set(part.samples, at);
    at += part.samples.length + gaps[i];
  });
  return out;
}

/** 16-bit mono WAV bytes. */
export function wavBytes(samples, sampleRate) {
  const n = samples.length;
  const buffer = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buffer);
  const text = (at, s) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, n * 2, true);
  const ints = toInt16(samples);
  for (let i = 0; i < n; i += 1) view.setInt16(44 + i * 2, ints[i], true);
  return new Uint8Array(buffer);
}
