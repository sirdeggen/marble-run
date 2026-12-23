// The one mixer for the whole app. One AudioContext, created on a finger tap, resumed
// again when the finger lifts, and resumed again after the iPad locks or the app sleeps.
// Sounds asked for while it is asleep wait a moment (the rest of that tap) and then
// drop. Nothing here throws into a game, and nothing returns a promise that can hang
// past HOLD_MS. See docs/QUALITY.md. Every sound passes the output stage of safety.js: one master
// bus, a hard ceiling, a watchdog and a cap on sources. Nothing here connects to the speakers directly.

import { fingerIsDown, installGestureListeners } from './gesture.js';
import { CEILING, MASTER_GAIN, MAX_SOURCES, MAX_TRIPS, WATCH_MS, buildOutput, inspect, judge } from './safety.js';

/** How long a sound will wait for the mixer to wake before it is dropped. */
export const HOLD_MS = 800;
const MAX_VOICES = 24;

/**
 * Run `fn(ctx, dest, time)` on the shared mixer.
 * Uses `audio.play` when the object has one (sounds wait until it is running).
 * Otherwise uses `context()` and `output()` immediately, for tests and older fakes.
 * Never throws.
 */
export function withMix(audio, fn) {
  if (!audio || typeof fn !== 'function') return;
  if (typeof audio.play === 'function') {
    audio.play(fn);
    return;
  }
  const ctx = audio.context?.() ?? null;
  const dest = audio.output?.() ?? null;
  if (!ctx || !dest) return;
  try {
    fn(ctx, dest, ctx.currentTime || 0);
  } catch {
    // A sound must not break the tap that asked for it.
  }
}

function silentWav() {
  const samples = 160;
  const bytes = new Uint8Array(44 + samples * 2);
  const view = new DataView(bytes.buffer);
  const write = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) bytes[offset + i] = text.charCodeAt(i);
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples * 2, true);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  const encode = globalThis.btoa;
  return encode ? `data:audio/wav;base64,${encode(binary)}` : null;
}

/**
 * The shared mixer. Pass fakes from tests (`AudioContext`, `target`, timers).
 * In the app, call it once from main.js and hand the same object to every game.
 */
export function createAudio({
  target = typeof globalThis.window === 'undefined' ? null : globalThis.window,
  AudioContext: AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext,
  audioSession = globalThis.navigator?.audioSession || null,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  now = () => Date.now(),
} = {}) {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let keeper = null;
  let htmlAudio = null;
  let voices = 0;
  let output = null;
  let sources = 0;
  let dropped = 0;
  let sourcePeak = 0;
  let trips = 0;
  let lastTrip = '';
  let muted = false;
  let watching = false;
  let watchTimer = 0;
  let readyNow = Promise.resolve();
  const memory = {};
  const meter = { peakPre: 0, peakOut: 0, rms: 0, bad: 0 };
  const queue = [];
  const waiters = [];
  let listening = false;

  function sessionPlayback() {
    if (!audioSession) return;
    try {
      audioSession.type = 'playback';
    } catch {
      // audioSession is missing on browsers other than recent iOS/Safari.
    }
  }

  function dropKeeper() {
    keeper = null;
  }

  function holdOpen(audio) {
    watch();
    if (keeper || audio.state !== 'running') return;
    try {
      const length = Math.max(1, Math.floor((audio.sampleRate || 44100) * 0.5));
      const buffer = audio.createBuffer(1, length, audio.sampleRate || 44100);
      buffer.getChannelData(0)[0] = 0.0001;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const amp = audio.createGain();
      amp.gain.value = 0.0001;
      source.connect(amp);
      if (!master) return;
      amp.connect(master);
      source.onended = dropKeeper;
      source.start();
      keeper = source;
    } catch {
      keeper = null;
    }
  }

  function onState() {
    if (!ctx) return;
    if (ctx.state === 'running') {
      holdOpen(ctx);
      watch();
      flush();
    } else {
      keeper = null;
    }
  }

  // Sources are counted from the moment a game makes them. Past MAX_SOURCES a new source never starts.
  function limitSources(audio) {
    for (const name of ['createOscillator', 'createBufferSource', 'createConstantSource']) {
      const make = typeof audio[name] === 'function' ? audio[name].bind(audio) : null;
      if (!make) continue;
      audio[name] = (...args) => {
        const node = make(...args);
        if (sources >= MAX_SOURCES) {
          dropped += 1;
          node.start = () => {};
          node.stop = () => {};
          return node;
        }
        sources += 1;
        if (sources > sourcePeak) sourcePeak = sources;
        let freed = false;
        const free = () => {
          if (freed) return;
          freed = true;
          sources = Math.max(0, sources - 1);
        };
        try {
          node.addEventListener('ended', free);
        } catch {
          // A fake node. The count then only grows, which is the safe direction.
        }
        const stop = node.stop;
        if (typeof stop === 'function') {
          node.stop = (...a) => {
            // A source that is stopped before it starts never fires "ended".
            if (!node.__started) free();
            return stop.apply(node, a);
          };
        }
        const start = node.start;
        if (typeof start === 'function') {
          node.start = (...a) => {
            node.__started = true;
            return start.apply(node, a);
          };
        }
        return node;
      };
    }
  }

  function stopWatch() {
    watching = false;
    if (watchTimer) clearTimer(watchTimer);
    watchTimer = 0;
  }

  // The watchdog. The ceiling already bounds the level; this finds a signal that is stuck at the
  // ceiling (a runaway loop), or not a number at all, and closes the context so that it stops now.
  function watch() {
    if (watching || !output?.pre || !output?.post) return;
    watching = true;
    const preData = new Float32Array(output.pre.fftSize);
    const postData = new Float32Array(output.post.fftSize);
    const tick = () => {
      watchTimer = 0;
      if (!watching || !ctx || ctx.state !== 'running') {
        watching = false;
        return;
      }
      try {
        output.pre.getFloatTimeDomainData(preData);
        output.post.getFloatTimeDomainData(postData);
        const a = inspect(preData);
        const b = inspect(postData);
        meter.peakPre = Math.max(meter.peakPre, a.peak);
        meter.peakOut = Math.max(meter.peakOut, b.peak);
        meter.rms = Math.max(meter.rms, b.rms);
        meter.bad += a.bad + b.bad;
        const reason = judge(memory, a, b);
        if (reason) {
          panic(reason);
          return;
        }
      } catch {
        // A meter that cannot be read must not stop the game.
      }
      watchTimer = setTimer(tick, WATCH_MS);
    };
    watchTimer = setTimer(tick, WATCH_MS);
  }

  // Silence at once, close the context and let the next tap make a clean one. Three trips: no more sound.
  function panic(reason) {
    trips += 1;
    lastTrip = reason;
    stopWatch();
    const dead = ctx;
    try {
      master?.gain.cancelScheduledValues?.(0);
      if (master) master.gain.value = 0;
    } catch {
      // The context closes below anyway.
    }
    ctx = null;
    master = null;
    output = null;
    keeper = null;
    noiseBuffer = null;
    sources = 0;
    voices = 0;
    memory.runaway = 0;
    memory.loud = 0;
    if (trips >= MAX_TRIPS) muted = true;
    for (const item of queue.splice(0)) {
      if (item.timer) clearTimer(item.timer);
      item.fail?.();
    }
    setTimer(() => {
      try {
        dead?.close?.();
      } catch {
        // Already closed.
      }
    }, 20);
  }

  function ensureContext() {
    if (muted) return null;
    if (ctx && ctx.state === 'closed') {
      ctx = null;
      master = null;
      output = null;
      keeper = null;
      noiseBuffer = null;
      stopWatch();
    }
    if (ctx) return ctx;
    if (typeof AudioCtx !== 'function') return null;
    sessionPlayback();
    try {
      ctx = new AudioCtx();
    } catch {
      ctx = null;
      return null;
    }
    master = ctx.createGain();
    master.gain.value = MASTER_GAIN;
    try {
      limitSources(ctx);
      output = buildOutput(ctx, master);
      readyNow = output.ready;
    } catch {
      output = null;
    }
    if (typeof ctx.addEventListener === 'function') ctx.addEventListener('statechange', onState);
    return ctx;
  }

  function kick(audio) {
    const buffer = audio.createBuffer(1, 1, audio.sampleRate || 44100);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    if (master) source.connect(master);
    source.start(0);
  }

  function htmlUnlock() {
    const doc = globalThis.document;
    if (!doc?.createElement) return;
    const url = silentWav();
    if (!url) return;
    if (!htmlAudio) {
      htmlAudio = doc.createElement('audio');
      htmlAudio.setAttribute('playsinline', '');
      htmlAudio.setAttribute('webkit-playsinline', '');
      htmlAudio.preload = 'auto';
      htmlAudio.src = url;
    }
    try {
      const played = htmlAudio.play?.();
      played?.catch?.(() => {});
    } catch {
      // A missing media element must not break the tap.
    }
  }

  function flush() {
    if (!ctx || ctx.state !== 'running' || !master) return;
    const items = queue.splice(0);
    const pending = waiters.splice(0);
    for (const item of items) {
      if (item.timer) clearTimer(item.timer);
      if (now() - item.at > HOLD_MS) {
        item.fail?.();
        continue;
      }
      try {
        item.fn(ctx, master, ctx.currentTime || 0);
        item.ok?.();
      } catch {
        item.fail?.();
      }
    }
    for (const fn of pending) {
      try {
        fn();
      } catch {
        // A waiter is a game's note, not a place to throw.
      }
    }
  }

  function resumeNow() {
    sessionPlayback();
    const audio = ensureContext();
    if (!audio) return null;
    if (audio.state === 'running') {
      holdOpen(audio);
      flush();
      return audio;
    }
    let pending = null;
    try {
      pending = audio.resume();
    } catch {
      pending = null;
    }
    try {
      kick(audio);
    } catch {
      // A suspended context can refuse the silent buffer. The lift will try again.
    }
    try {
      htmlUnlock();
    } catch {
      // HTML audio is only a helper for the silent switch.
    }
    if (audio.state === 'running') {
      holdOpen(audio);
      flush();
    } else if (pending?.then) {
      pending.then(() => {
        if (ctx === audio && audio.state === 'running') {
          holdOpen(audio);
          flush();
        }
      }, () => {});
    }
    return audio;
  }

  function enqueue(fn, ok, fail) {
    if (ctx?.state === 'running' && master) {
      try {
        fn(ctx, master, ctx.currentTime || 0);
        ok?.();
      } catch {
        fail?.();
      }
      return;
    }
    const item = { fn, ok, fail, at: now(), timer: 0 };
    item.timer = setTimer(() => {
      const index = queue.indexOf(item);
      if (index >= 0) queue.splice(index, 1);
      fail?.();
    }, HOLD_MS);
    queue.push(item);
    if (queue.length > 48) {
      const old = queue.shift();
      if (old?.timer) clearTimer(old.timer);
      old?.fail?.();
    }
    if (fingerIsDown()) resumeNow();
  }

  function occupy(node, seconds) {
    voices += 1;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      voices = Math.max(0, voices - 1);
    };
    try {
      node.onended = release;
    } catch {
      // Some nodes refuse the handler. The timer still frees the slot.
    }
    setTimer(release, Math.min(8000, (seconds + 0.5) * 1000));
  }

  function noise(audio) {
    if (noiseBuffer) return noiseBuffer;
    const seconds = 0.12;
    const rate = audio.sampleRate || 44100;
    const length = Math.max(1, Math.floor(rate * seconds));
    noiseBuffer = audio.createBuffer(1, length, rate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const envelope = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * envelope * envelope;
    }
    return noiseBuffer;
  }

  function tone(options = {}) {
    const freq = Number(options.freq);
    const dur = Number(options.dur);
    if (!(freq > 0) || !(dur > 0)) return;
    if (voices >= MAX_VOICES) return;
    const type = options.type || 'sine';
    const gain = Number.isFinite(options.gain) ? Math.min(0.5, options.gain) : 0.08;
    const slideTo = Number(options.slideTo) || 0;
    const delay = Number.isFinite(options.delay) ? Math.max(0, options.delay) : 0;
    enqueue((audio, dest) => {
      if (voices >= MAX_VOICES) return;
      const start = (audio.currentTime || 0) + delay;
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      const from = Math.max(40, freq);
      osc.frequency.setValueAtTime(from, start);
      if (slideTo > 0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), start + dur);
      }
      const peak = Math.max(0.0001, gain);
      amp.gain.setValueAtTime(0.0001, start);
      amp.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.012, dur * 0.4));
      amp.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(dur, 0.02));
      osc.connect(amp);
      amp.connect(dest);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      occupy(osc, delay + dur + 0.05);
    });
  }

  function burstNoise(gain = 0.18) {
    if (voices >= MAX_VOICES) return;
    enqueue((audio, dest) => {
      if (voices >= MAX_VOICES) return;
      const source = audio.createBufferSource();
      source.buffer = noise(audio);
      const filter = audio.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 900;
      const amp = audio.createGain();
      amp.gain.value = Number.isFinite(gain) ? Math.min(0.5, Math.max(0.0001, gain)) : 0.1;
      source.connect(filter);
      filter.connect(amp);
      amp.connect(dest);
      source.start();
      occupy(source, 0.2);
    });
  }

  function listen() {
    if (listening || !target?.addEventListener) return;
    listening = true;
    installGestureListeners(target);
    const wake = () => {
      try {
        resumeNow();
      } catch {
        // Waking the mixer must not swallow the tap.
      }
    };
    for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'touchend', 'click']) {
      target.addEventListener(type, wake, { capture: true, passive: true });
    }
    const doc = globalThis.document;
    const tryResume = () => {
      if (ctx && ctx.state !== 'running') {
        try {
          const pending = ctx.resume();
          pending?.then?.(() => flush(), () => {});
        } catch {
          // Outside a gesture this often fails. The next tap wakes it.
        }
      }
    };
    if (doc?.addEventListener) doc.addEventListener('visibilitychange', tryResume);
    target.addEventListener('pageshow', tryResume);
    target.addEventListener('focus', tryResume);
    if (audioSession?.addEventListener) {
      audioSession.addEventListener('statechange', () => {
        sessionPlayback();
        if (audioSession.state === 'interrupted') keeper = null;
      });
    }
  }

  listen();

  const safety = {
    /** Peaks and counts since the last reset. `peakOut` is measured after the last stage. */
    stats() {
      return {
        ceiling: CEILING,
        ceilingActive: Boolean(output?.ceilingActive),
        worklet: output?.worklet || 'none',
        peakPre: meter.peakPre,
        peakOut: meter.peakOut,
        rms: meter.rms,
        nonFinite: meter.bad,
        sources,
        sourcePeak,
        dropped,
        trips,
        lastTrip,
        muted,
        running: Boolean(ctx && ctx.state === 'running'),
      };
    },
    reset() {
      meter.peakPre = 0;
      meter.peakOut = 0;
      meter.rms = 0;
      meter.bad = 0;
      sourcePeak = sources;
      dropped = 0;
    },
    get ready() {
      return readyNow;
    },
  };
  if (target && typeof globalThis.window !== 'undefined' && target === globalThis.window) {
    globalThis.__sparkleAudioStats = () => safety.stats();
    globalThis.__sparkleAudioCheck = (options) => import('./safety-check.js').then((m) => m.runCheck(options));
  }

  function play(fn) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (played) => {
        if (settled) return;
        settled = true;
        resolve({ played: Boolean(played) });
      };
      enqueue(fn, () => finish(true), () => finish(false));
    });
  }

  function whenRunning(callback, ms = HOLD_MS) {
    if (typeof callback !== 'function') return () => {};
    if (ctx?.state === 'running') {
      try {
        callback();
      } catch {
        // The note failed; the game goes on.
      }
      return () => {};
    }
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      try {
        callback();
      } catch {
        // Same as above.
      }
    };
    waiters.push(run);
    const timer = setTimer(() => {
      const index = waiters.indexOf(run);
      if (index >= 0) waiters.splice(index, 1);
      done = true;
    }, ms);
    if (fingerIsDown()) resumeNow();
    return () => {
      done = true;
      clearTimer(timer);
      const index = waiters.indexOf(run);
      if (index >= 0) waiters.splice(index, 1);
    };
  }

  function chord(freqs, { dur = 0.2, type = 'triangle', gain = 0.06, step = 0.06 } = {}) {
    freqs.forEach((freq, index) => {
      tone({ freq, dur, type, gain, delay: index * step });
    });
  }

  return {
    safety,
    /**
     * Call from a tap. Creates the one context if needed, asks iOS to ignore the
     * silent switch, and resumes. Returns the context, which may still say
     * "suspended" until the finger lifts; queued sounds play when it flips.
     */
    unlockFromGesture() {
      return resumeNow();
    },
    pop() {
      const pitch = 520 + Math.random() * 140;
      burstNoise(0.16);
      tone({ freq: pitch, dur: 0.14, type: 'sine', gain: 0.11, slideTo: 160 });
    },
    chime() {
      tone({ freq: 880, dur: 0.16, type: 'sine', gain: 0.06 });
      tone({ freq: 1174, dur: 0.2, type: 'sine', gain: 0.05, delay: 0.05 });
    },
    golden() {
      burstNoise(0.12);
      chord([523, 659, 784, 1046], { dur: 0.22, type: 'triangle', gain: 0.07, step: 0.055 });
    },
    ready() {
      chord([523, 659, 784], { dur: 0.16, type: 'triangle', gain: 0.06, step: 0.07 });
    },
    isRunning() {
      return Boolean(ctx && ctx.state === 'running');
    },
    /** One synth note: { freq, dur, type, gain, slideTo, delay }. Never throws. */
    tone,
    /** A short airy noise burst. Never throws. */
    whoosh(gain = 0.12) {
      burstNoise(gain);
    },
    /**
     * The shared AudioContext, or null before the first tap.
     * Does not create one: a context born outside a tap can stay silent on iPad.
     */
    context() {
      if (ctx?.state === 'closed') {
        ctx = null;
        master = null;
        keeper = null;
      }
      return ctx || null;
    },
    /** The shared input node, or null before the first tap. */
    output() {
      return master;
    },
    /**
     * Run `fn(ctx, dest, time)` once the mixer is running.
     * Resolves `{ played }` when it runs or when HOLD_MS passes. Never rejects.
     */
    play,
    /**
     * Call `callback` as soon as the mixer is running, or give up after `ms`.
     * Returns a cancel function. Never hangs.
     */
    whenRunning,
    celebrate() {
      chord([523, 659, 784, 1046, 784, 1174, 1318], { dur: 0.24, type: 'triangle', gain: 0.065, step: 0.12 });
    },
  };
}
