// Output safety for the shared mixer (src/audio.js). No side effects at import.
// Every sound ends in one output stage that no game can go around:
//   master gain -> compressor -> meter -> soft clip (native) -> hard clamp (worklet, if it loads) -> meter -> speakers
// The soft clip is a WaveShaper curve: any input, however large, comes out at CEILING or less.
// The worklet adds a sample-exact clamp and turns NaN into silence, which the native nodes cannot do in Chrome.
// A watchdog reads the meters and closes the context when the signal runs away. See docs/BIBLE.md, "Sound safety".

/** Gain of the one master bus. Games send into it, never to the destination. */
export const MASTER_GAIN = 0.6;
/** No sample leaves the page above this (-6 dBFS). The curve peaks a little under it. */
export const CEILING = 0.5;
/** The curve is a straight line up to here, then bends towards the ceiling. */
export const KNEE = 0.35;
/** Most sources (oscillators, noise, buffers) that may run at one time. More are silently dropped. */
export const MAX_SOURCES = 160;
/** The watchdog looks at the meters this often (ms). */
export const WATCH_MS = 60;
/** Pre-clip peak that no real mix reaches. Two readings in a row close the context. */
export const RUNAWAY_PEAK = 4;
/** Output level (RMS) that no real sound holds. Three readings in a row close the context. */
export const LOUD_RMS = 0.2;
/** After this many closed contexts the page stays silent until it is reloaded. */
export const MAX_TRIPS = 3;

/** The soft clip as a function. Non-finite input gives 0; any finite input stays within CEILING. */
export function shape(x) {
  if (!(x === x) || x === Infinity || x === -Infinity) return x > 0 ? CEILING : x < 0 ? -CEILING : 0;
  const a = Math.abs(x);
  if (a <= KNEE) return x;
  const room = CEILING - KNEE;
  const y = KNEE + room * Math.tanh((Math.min(a, 1e6) - KNEE) / room);
  return x < 0 ? -y : y;
}

/** The curve for WaveShaperNode.curve. Input beyond +-1 takes the last value of the curve. */
export function ceilingCurve(points = 2049) {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i += 1) curve[i] = shape((i / (points - 1)) * 2 - 1);
  return curve;
}

/**
 * Hard clamp for one sample. Self-contained on purpose: its source text runs inside the worklet.
 * NaN becomes 0, infinity and huge values become +-c.
 */
export function clampSample(v, c) {
  if (v !== v) return 0;
  if (v > c) return c;
  if (v < -c) return -c;
  return v;
}

/** Source of the worklet module. The clamp inside is the same function the unit tests call. */
export function scrubberSource(c = CEILING) {
  return `const clampSample = ${clampSample.toString()};
class SparkleCeiling extends AudioWorkletProcessor {
  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    for (let ch = 0; ch < output.length; ch += 1) {
      const a = input[ch];
      const b = output[ch];
      if (!a) { b.fill(0); continue; }
      for (let n = 0; n < b.length; n += 1) b[n] = clampSample(a[n], ${Number(c)});
    }
    return true;
  }
}
registerProcessor('sparkle-ceiling', SparkleCeiling);`;
}

/** Peak, RMS and count of non-finite samples in a block of samples. */
export function inspect(data) {
  let peak = 0;
  let sum = 0;
  let bad = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 1) {
    const v = data[i];
    if (v !== v || v === Infinity || v === -Infinity) {
      bad += 1;
      continue;
    }
    const a = v < 0 ? -v : v;
    if (a > peak) peak = a;
    sum += v * v;
    n += 1;
  }
  return { peak, rms: n ? Math.sqrt(sum / n) : 0, bad };
}

/**
 * The watchdog rule, as a pure function. `memory` carries the counts between readings.
 * `pre` is a reading before the soft clip, `post` a reading after the last stage.
 * Returns the reason to close the context, or null.
 */
export function judge(memory, pre, post) {
  if (pre.bad > 0 || post.bad > 0) return 'non-finite';
  memory.runaway = pre.peak > RUNAWAY_PEAK ? (memory.runaway || 0) + 1 : 0;
  memory.loud = post.rms > LOUD_RMS ? (memory.loud || 0) + 1 : 0;
  if (memory.runaway >= 2) return 'runaway';
  if (memory.loud >= 3) return 'loud';
  return null;
}

/**
 * Builds the output stage on `ctx` and connects `master` to the speakers through it.
 * This is the only place in a game where a node connects to `ctx.destination`.
 * Returns the nodes and a promise `ready` that settles when the worklet is in place or has failed.
 */
export function buildOutput(ctx, master, { WorkletNode = globalThis.AudioWorkletNode, makeUrl } = {}) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.003;
  comp.release.value = 0.18;
  const pre = ctx.createAnalyser?.() || null;
  const shaper = ctx.createWaveShaper?.() || null;
  const post = ctx.createAnalyser?.() || null;
  if (shaper) shaper.curve = ceilingCurve();
  for (const meter of [pre, post]) if (meter) meter.fftSize = 4096;
  const chain = [master, comp, pre, shaper, post, ctx.destination].filter(Boolean);
  for (let i = 0; i < chain.length - 1; i += 1) chain[i].connect(chain[i + 1]);
  const out = { comp, pre, shaper, post, scrubber: null, ceilingActive: Boolean(shaper), worklet: 'pending' };
  out.ready = (async () => {
    try {
      if (!shaper || !post || !ctx.audioWorklet?.addModule || typeof WorkletNode !== 'function') {
        out.worklet = 'unsupported';
        return out;
      }
      const url = (makeUrl || ((text) => URL.createObjectURL(new Blob([text], { type: 'text/javascript' }))))(scrubberSource());
      await ctx.audioWorklet.addModule(url);
      if (ctx.state === 'closed') return out;
      const node = new WorkletNode(ctx, 'sparkle-ceiling', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      node.onprocessorerror = () => {
        out.worklet = 'failed';
        try {
          node.disconnect();
          shaper.disconnect();
          shaper.connect(post);
        } catch {
          // The context is closing.
        }
      };
      shaper.disconnect();
      shaper.connect(node);
      node.connect(post);
      out.scrubber = node;
      out.worklet = 'active';
    } catch {
      out.worklet = 'failed';
    }
    return out;
  })();
  return out;
}
