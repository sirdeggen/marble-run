// The ceiling check. It renders the worst sounds a game could ever send through the real mixer,
// offline (no sound is played), and measures what leaves the last stage. The gate calls it in the
// built page through window.__sparkleAudioCheck(), on the live site too. Loaded on demand only.
import { createAudio } from './audio.js';
import { CEILING } from './safety.js';

const RATE = 44100;
const SECONDS = 3;

function offlineClass() {
  const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  return class CheckContext extends Offline {
    constructor() {
      super(1, RATE * SECONDS, RATE);
    }

    get state() {
      return 'running';
    }

    resume() {
      return Promise.resolve();
    }
  };
}

/** Each case is a function a game could pass to audio.play(). They are meant to be as bad as possible. */
export const CASES = {
  'many loud oscillators'(ctx, dest, t) {
    for (let i = 0; i < 400; i += 1) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 200 + i * 7;
      const g = ctx.createGain();
      g.gain.value = 100;
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + 2.5);
    }
  },
  'constant huge level'(ctx, dest, t) {
    const b = ctx.createBuffer(1, RATE, RATE);
    b.getChannelData(0).fill(1e9);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(dest);
    s.start(t);
  },
  'not-a-number and infinity'(ctx, dest, t) {
    const b = ctx.createBuffer(1, RATE, RATE);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = i % 3 === 0 ? NaN : i % 3 === 1 ? Infinity : -Infinity;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(dest);
    s.start(t + 0.5);
  },
  'runaway string loop (the old pluck)'(ctx, dest, t) {
    const burst = ctx.createBuffer(1, 220, RATE);
    const d = burst.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = burst;
    const del = ctx.createDelay(1);
    del.delayTime.value = 75 / RATE;
    const fb = ctx.createGain();
    fb.gain.value = 0.94;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3000;
    const out = ctx.createGain();
    out.gain.value = 0.03;
    src.connect(del);
    del.connect(lp);
    lp.connect(fb);
    fb.connect(del);
    lp.connect(out);
    out.connect(dest);
    src.start(t);
    src.stop(t + 0.01);
  },
  'feedback gain far above one'(ctx, dest, t) {
    const src = ctx.createOscillator();
    const del = ctx.createDelay(1);
    del.delayTime.value = 0.01;
    const fb = ctx.createGain();
    fb.gain.value = 3;
    src.connect(del);
    del.connect(fb);
    fb.connect(del);
    del.connect(dest);
    src.start(t);
    src.stop(t + 0.05);
  },
  'five hundred noise bursts at once'(ctx, dest, t) {
    const b = ctx.createBuffer(1, RATE, RATE);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 500; i += 1) {
      const s = ctx.createBufferSource();
      s.buffer = b;
      const g = ctx.createGain();
      g.gain.value = 5;
      s.connect(g);
      g.connect(dest);
      s.start(t);
    }
  },
};

/**
 * Runs every case in its own offline context. Returns { ok, ceiling, worst, results }.
 * `ok` needs: the ceiling stage exists, every sample is finite and no sample passes the ceiling.
 * With `worklet: 'active'` the NaN case is held to the same rule; without it the result says so.
 */
export async function runCheck({ only } = {}) {
  const results = [];
  for (const [name, fn] of Object.entries(CASES)) {
    if (only && !name.includes(only)) continue;
    const Context = offlineClass();
    const audio = createAudio({ target: null, AudioContext: Context, audioSession: null, setTimer: () => 0, clearTimer: () => {} });
    audio.unlockFromGesture();
    await audio.safety.ready;
    const ctx = audio.context();
    audio.play((c, dest, t) => fn(c, dest, t));
    const rendered = await ctx.startRendering();
    const data = rendered.getChannelData(0);
    let peak = 0;
    let bad = 0;
    for (let i = 0; i < data.length; i += 1) {
      const v = data[i];
      if (!Number.isFinite(v)) bad += 1;
      else if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    const stats = audio.safety.stats();
    results.push({ name, peak, nonFinite: bad, ceilingActive: stats.ceilingActive, worklet: stats.worklet, dropped: stats.dropped });
  }
  const worst = results.reduce((m, r) => Math.max(m, r.peak), 0);
  const ok = results.length > 0 && results.every((r) => r.ceilingActive && r.nonFinite === 0 && r.peak <= CEILING);
  return { ok, ceiling: CEILING, worst, results };
}
