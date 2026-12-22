// The shared voice engine: decides inside the tap which voice speaks, runs the model in a worker,
// keeps made clips, and gives memory back when no speaking game is open. Loaded lazily by
// ./index.js when a speaking game first mounts; createEngine takes every browser API as an
// argument so tests can drive it without a browser.
import { createClipStore, createMemoryClips } from './clips.js';
import { createGuard } from './guard.js';
import { MODEL_BASE, MODEL_ID, ORT_BASE, STEPS } from './model.js';
import { voiceFor } from './speakers.js';
import { systemVoice } from './system.js';
import { clipKey, pauseAfter, planChunks, seedFor, spokenText, tidy } from './text.js';

export const PRIORITY = { now: 0, next: 1, again: 2, prepare: 3 };
const MAX_QUEUE = 60;
// A line that has not started by then is out of step with the game: drop it.
export const FIRST_WAIT_MS = 15000;
const NONE = Object.freeze({ how: 'none', done: false });

/** A generous limit for one chunk, so a hung worker is noticed. */
export function synthTimeout(text, speed = 1) {
  return 15000 + (String(text).length * 400) / Math.max(0.5, speed);
}

export function createEngine({
  makeWorker = null,
  caches = null,
  storage = null,
  system = systemVoice(),
  threads = 1,
  flags = {},
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  listen = null,
  isVisible = () => true,
  persist = null,
  unloadAfterMs = 20000,
  stallMs = 60000,
  memory = createMemoryClips(),
  store = createClipStore({ caches }),
  guard = createGuard({ storage, model: MODEL_ID, now }),
} = {}) {
  const mounts = new Map();
  let audio = null;
  let started = false;
  let status = 'idle'; // idle | loading | ready | failed | off
  let worker = null;
  let watchdog = null;
  let unloadTimer = null;
  let active = null;
  let queue = [];
  let seq = 0;
  let generation = 0;
  let current = null;
  let lastError = null;
  let loadStarted = 0;
  let progress = null;
  let persisted = false;
  let warmChain = Promise.resolve();
  let indexed = false;
  let loadThreads = threads;
  const prepared = new Map(); // owner -> its latest prepare call
  const removers = [];
  const stats = { spoken: 0, model: 0, system: 0, made: 0, memoryHits: 0, storeHits: 0, loads: 0, loadMs: null, lastSynthMs: null, downloaded: 0 };

  // ---- model lifecycle ---------------------------------------------------------------------

  function arm(ms, reason) {
    disarm();
    watchdog = setTimer(() => fail(reason), ms);
  }

  function disarm() {
    if (watchdog) clearTimer(watchdog);
    watchdog = null;
  }

  function settle(job, clip) {
    job.resolve(clip);
  }

  function dropJobs(test) {
    const keep = [];
    for (const job of queue) {
      if (test(job)) settle(job, null);
      else keep.push(job);
    }
    queue = keep;
  }

  /** Stop the model for this page. `counts` says whether it speaks against this iPad. */
  function fail(reason, { counts = true } = {}) {
    // Two threads need nested workers, which a browser may refuse; one thread may still work,
    // so a failed threaded start is tried once more on one before it counts.
    if (counts && status === 'loading' && loadThreads > 1) {
      retryOnOneThread(reason);
      return;
    }
    lastError = String(reason);
    disarm();
    try {
      worker?.terminate();
    } catch {
      // Already gone.
    }
    worker = null;
    const wasLive = status === 'loading' || status === 'ready';
    status = 'failed';
    if (wasLive) {
      if (counts) guard.failed(lastError);
      guard.quiet();
    }
    if (active) settle(active, null);
    active = null;
    dropJobs(() => true);
  }

  function retryOnOneThread(reason) {
    lastError = String(reason);
    disarm();
    try {
      worker?.terminate();
    } catch {
      // Already gone.
    }
    worker = null;
    loadThreads = 1;
    guard.useOneThread();
    status = 'idle';
    ensureModel();
  }

  function ensureModel() {
    if (status !== 'idle') return;
    if (!makeWorker) {
      status = 'failed';
      lastError = 'no Worker or WebAssembly';
      return;
    }
    status = 'loading';
    stats.loads += 1;
    loadStarted = now();
    progress = null;
    // A load can start from a timer while the page is hidden; being killed then is not a crash.
    if (isVisible()) guard.live('load');
    let mine;
    try {
      mine = makeWorker();
    } catch (error) {
      fail(`worker: ${error?.message || error}`);
      return;
    }
    worker = mine;
    // Only the current worker is listened to: a replaced one may still have news in flight.
    mine.onmessage = (event) => {
      if (worker === mine) onMessage(event.data || {});
    };
    mine.onerror = (event) => {
      event?.preventDefault?.();
      if (worker === mine) fail('worker error');
    };
    mine.onmessageerror = () => {
      if (worker === mine) fail('worker message error');
    };
    mine.postMessage({ type: 'init', threads: loadThreads, modelBase: MODEL_BASE, ortBase: ORT_BASE });
    armLoad();
  }

  // A stalled download is the network's fault; a stall while starting the graphs is this iPad's.
  function armLoad() {
    disarm();
    watchdog = setTimer(() => fail('model load stalled', { counts: progress?.stage !== 'download' }), stallMs);
  }

  function onMessage(msg) {
    if (msg.type === 'progress') {
      progress = { stage: msg.stage, part: msg.part, loaded: msg.loaded, total: msg.total };
      if (status === 'loading') armLoad();
      return;
    }
    if (msg.type === 'ready') {
      disarm();
      status = 'ready';
      stats.loadMs = now() - loadStarted;
      stats.downloaded += msg.downloaded || 0;
      if (isVisible()) guard.live('ready');
      else guard.quiet();
      if (!persisted && persist) {
        persisted = true;
        try {
          persist();
        } catch {
          // Persistence is a hint; the store still works without it.
        }
      }
      pump();
      return;
    }
    if (msg.type === 'done') {
      if (!active || active.id !== msg.id) return;
      disarm();
      const job = active;
      active = null;
      const clip = { samples: msg.samples, sampleRate: msg.sampleRate };
      stats.made += 1;
      stats.lastSynthMs = msg.ms ?? null;
      memory.set(job.key, clip);
      store.write(job.key, clip).catch(() => {});
      guard.success();
      settle(job, clip);
      pump();
      if (!mounts.size) scheduleUnload();
      return;
    }
    if (msg.type === 'error') {
      if (msg.id === undefined) {
        fail(msg.message || 'model failed to load', { counts: msg.stage !== 'download' });
        return;
      }
      if (!active || active.id !== msg.id) return;
      disarm();
      lastError = msg.message || 'synthesis failed';
      const job = active;
      active = null;
      settle(job, null);
      pump();
    }
  }

  function pump() {
    if (active || status !== 'ready' || !queue.length) return;
    queue.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
    const job = queue.shift();
    job.id = job.seq;
    active = job;
    worker.postMessage({ type: 'synth', id: job.id, text: job.text, voice: job.voice, speed: job.speed, seed: job.seed, steps: STEPS });
    arm(synthTimeout(job.text, job.speed), 'synthesis timed out');
  }

  /** A clip from the worker, sharing any job already asked for the same key. */
  function make(chunk, pick, priority, owner) {
    if (status === 'off' || status === 'failed') return Promise.resolve(null);
    const same = active?.key === chunk.key ? active : queue.find((job) => job.key === chunk.key);
    if (same) {
      same.priority = Math.min(same.priority, priority);
      same.owner = owner;
      return same.promise;
    }
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    const job = { key: chunk.key, text: chunk.text, voice: pick.voice, speed: pick.speed, seed: seedFor(pick.voice, chunk.text), priority, owner, seq: (seq += 1), promise, resolve };
    queue.push(job);
    if (queue.length > MAX_QUEUE) {
      // Too much asked ahead: let the oldest low-priority wishes go.
      const spare = queue.filter((j) => j.priority >= PRIORITY.again).sort((a, b) => b.priority - a.priority || a.seq - b.seq)[0];
      if (spare) dropJobs((j) => j === spare);
    }
    ensureModel();
    pump();
    return promise;
  }

  /** The store knows what it holds once its index is read (it starts reading at mount). */
  function whenIndexed() {
    const mark = () => {
      indexed = true;
    };
    return Promise.resolve(store.init()).then(mark, mark);
  }

  /** From memory, else from the store, else made by the model. Resolves null if none can. */
  function obtain(chunk, pick, priority, owner) {
    const hit = memory.get(chunk.key);
    if (hit) {
      stats.memoryHits += 1;
      return Promise.resolve(hit);
    }
    // Asking the model before the store has been read would load it for lines already saved.
    if (!indexed) return whenIndexed().then(() => obtain(chunk, pick, priority, owner));
    if (store.has(chunk.key)) {
      return store.read(chunk.key).then((clip) => {
        if (clip) {
          stats.storeHits += 1;
          memory.set(chunk.key, clip);
          return clip;
        }
        return make(chunk, pick, priority, owner);
      });
    }
    return make(chunk, pick, priority, owner);
  }

  function unload() {
    unloadTimer = null;
    if (mounts.size) return;
    if (active) {
      scheduleUnload();
      return;
    }
    dropJobs(() => true);
    disarm();
    if (worker) {
      try {
        worker.terminate();
      } catch {
        // Already gone.
      }
    }
    worker = null;
    if (status === 'loading' || status === 'ready') {
      status = 'idle';
      guard.quiet();
    }
  }

  function scheduleUnload() {
    if (unloadTimer || (status !== 'loading' && status !== 'ready')) return;
    unloadTimer = setTimer(unload, unloadAfterMs);
  }

  // ---- playback ------------------------------------------------------------------------------

  function context() {
    try {
      return audio?.context?.() || null;
    } catch {
      return null;
    }
  }

  function stopCurrent() {
    const playing = current;
    current = null;
    playing?.stop();
  }

  function speakSystem(gen, text, pick, owner) {
    stats.system += 1;
    const said = system.speak(tidy(text), { pitch: pick.pitch ?? 1 });
    const utter = { gen, owner, how: 'system', stop: () => system.cancel() };
    current = utter;
    said.then(() => {
      if (current === utter) current = null;
    });
    return said;
  }

  function playModel(gen, text, chunks, pick, owner) {
    const ctx = context();
    const out = ctx.createGain();
    out.gain.value = 1;
    out.connect(audio.output());
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    const utter = { gen, owner, how: 'model', ended: false, sources: [] };
    let playbackTimer = null;
    const clearPlayback = () => {
      if (playbackTimer) clearTimer(playbackTimer);
      playbackTimer = null;
    };
    const giveUp = setTimer(() => {
      if (!utter.sources.length) finish(false);
    }, FIRST_WAIT_MS);
    const end = () => {
      utter.ended = true;
      clearTimer(giveUp);
      clearPlayback();
      if (current === utter) current = null;
      setTimer(() => {
        try {
          out.disconnect();
        } catch {
          // Already disconnected.
        }
      }, 250);
    };
    const finish = (done) => {
      if (utter.ended) return;
      end();
      resolve({ how: 'model', done });
    };
    // Nothing has played and the model cannot make the line (a worker error, a file missing
    // offline): the system voice says it rather than leaving the tap silent.
    const handOver = () => {
      if (utter.ended) return;
      end();
      speakSystem(gen, text, pick, owner).then(resolve);
    };
    utter.stop = () => {
      if (utter.ended) return;
      try {
        const t = ctx.currentTime;
        out.gain.setTargetAtTime(0, t, 0.015);
        for (const source of utter.sources) source.stop(t + 0.08);
      } catch {
        // A source that never started.
      }
      finish(false);
    };
    current = utter;
    stats.model += 1;
    if (typeof ctx.addEventListener === 'function') {
      const onState = () => {
        if (!utter.ended && ctx.state !== 'running') finish(false);
      };
      ctx.addEventListener('statechange', onState);
    }

    const items = chunks.map((chunk, i) => {
      const hit = memory.get(chunk.key);
      if (!hit) return obtain(chunk, pick, i === 0 ? PRIORITY.now : PRIORITY.next, owner);
      stats.memoryHits += 1;
      return hit;
    });
    const step = (index, at) => {
      if (utter.ended || gen !== generation) return;
      const item = items[index];
      if (item && typeof item.then === 'function') {
        // A clip that never arrives must not leave the game waiting on the line.
        const wait = utter.sources.length ? setTimer(() => finish(false), 12000) : null;
        item.then((clip) => {
          if (wait) clearTimer(wait);
          items[index] = clip || false;
          step(index, at);
        });
        return;
      }
      const live = context();
      if (!item || !live || live.state !== 'running') {
        if (index === 0 && !utter.sources.length) handOver();
        else finish(false);
        return;
      }
      try {
        const buffer = live.createBuffer(1, item.samples.length, item.sampleRate);
        buffer.getChannelData(0).set(item.samples);
        const source = live.createBufferSource();
        source.buffer = buffer;
        source.connect(out);
        const start = Math.max(live.currentTime, at);
        source.start(start);
        utter.sources.push(source);
        if (index === chunks.length - 1) {
          source.onended = () => finish(true);
          // iPad sometimes never fires onended after a lock or a stalled buffer.
          const cap = Math.min(20000, Math.max(2500, buffer.duration * 1000 + 2000));
          clearPlayback();
          playbackTimer = setTimer(() => finish(false), cap);
          return;
        }
        step(index + 1, start + buffer.duration + chunks[index].pause);
      } catch {
        if (index === 0 && !utter.sources.length) handOver();
        else finish(false);
      }
    };
    step(0, 0);
    return promise;
  }

  // ---- public ------------------------------------------------------------------------------

  function begin() {
    started = true;
    if (flags.reset) guard.reset();
    const allowed = guard.start();
    if (flags.off || !allowed) status = 'off';
    if (guard.state().oneThread) loadThreads = 1;
    whenIndexed();
    if (listen) {
      removers.push(listen('pagehide', () => guard.quiet()));
      removers.push(listen('visibilitychange', () => {
        if (!isVisible()) guard.quiet();
        else {
          // Safari leaves speech paused after the app sleeps, and never says so.
          system.nudge?.();
          if (status === 'loading') guard.live('load');
          else if (status === 'ready') guard.live('ready');
        }
      }));
      // iPad starts audio only from a finger lifting, not landing: games press on pointerdown.
      const unlock = () => {
        if (!mounts.size) return;
        system.unlock?.();
        if (!audio || audio.isRunning?.()) return;
        try {
          audio.unlockFromGesture?.();
        } catch {
          // No Web Audio here; the system voice still speaks.
        }
      };
      for (const type of ['pointerup', 'touchend', 'click']) removers.push(listen(type, unlock));
    }
  }

  function prepare(items, { game = null, who = 'narrator', respell = null, owner = null } = {}) {
    const call = {};
    prepared.set(owner, call);
    const decide = () => {
      // A newer list for this owner, or the owner closed, while the store was being read.
      if (prepared.get(owner) !== call) return;
      dropJobs((job) => job.owner === owner && job.priority === PRIORITY.prepare);
      for (const item of items) {
        const line = typeof item === 'string' ? { text: item } : item || {};
        if (!line.text) continue;
        const pick = voiceFor(game, line.who || who);
        for (const chunkText of planChunks(spokenText(line.text, line.respell || respell))) {
          const chunk = { text: chunkText, key: clipKey({ model: MODEL_ID, voice: pick.voice, speed: pick.speed, text: chunkText }) };
          if (memory.has(chunk.key)) continue;
          if (store.has(chunk.key)) {
            warmChain = warmChain.then(() => (memory.has(chunk.key) ? null : obtain(chunk, pick, PRIORITY.prepare, owner)));
          } else if (status !== 'off' && status !== 'failed') {
            make(chunk, pick, PRIORITY.prepare, owner);
          }
        }
      }
    };
    if (indexed) decide();
    else whenIndexed().then(decide);
  }

  return {
    mount(owner, sharedAudio) {
      mounts.set(owner, sharedAudio);
      if (sharedAudio) audio = sharedAudio;
      if (unloadTimer) clearTimer(unloadTimer);
      unloadTimer = null;
      if (!started) begin();
      system.warm?.();
    },
    unmount(owner) {
      if (!mounts.delete(owner)) return;
      prepared.delete(owner);
      if (current?.owner === owner) stopCurrent();
      dropJobs((job) => job.owner === owner && job.priority >= PRIORITY.prepare);
      if (!mounts.size) scheduleUnload();
    },
    /**
     * Decide now, inside the tap: a made clip plays at once through the running AudioContext;
     * a ready model makes the line (first sentence first); otherwise the system voice speaks
     * and the model makes the line for next time.
     */
    speak(text, { game = null, who = 'narrator', respell = null, owner = null } = {}) {
      const gen = (generation += 1);
      stopCurrent();
      dropJobs((job) => job.priority <= PRIORITY.next);
      stats.spoken += 1;
      const pick = voiceFor(game, who);
      const chunks = planChunks(spokenText(text, respell)).map((chunkText) => ({
        text: chunkText,
        key: clipKey({ model: MODEL_ID, voice: pick.voice, speed: pick.speed, text: chunkText }),
        pause: pauseAfter(chunkText),
      }));
      if (!chunks.length) return Promise.resolve(NONE);
      const ctx = context();
      const running = ctx?.state === 'running' && Boolean(audio?.output?.());
      const ready = status === 'ready';
      const made = (chunk) => memory.has(chunk.key) || store.has(chunk.key);
      // The worker makes one clip at a time and cannot stop midway. A line not made yet would
      // wait in silence behind a clip made for later (a prepared line, or the rest of a long
      // line), which can take seconds: the system voice says it now instead.
      const behind = Boolean(active) && active.priority >= PRIORITY.next && active.key !== chunks[0].key && !made(chunks[0]);
      const reachable = !behind && chunks.every((chunk) => made(chunk) || ready);
      if (running && reachable) {
        try {
          return playModel(gen, text, chunks, pick, owner);
        } catch {
          // A closed context must not reject the line. The system voice says it.
        }
      }

      const said = speakSystem(gen, text, pick, owner);
      if (status !== 'off' && status !== 'failed') {
        for (const chunk of chunks) {
          if (!memory.has(chunk.key)) obtain(chunk, pick, PRIORITY.again, owner);
        }
      }
      return said;
    },
    /**
     * Quietly get lines ready: from the store into memory, or made by the model at the lowest
     * priority. Each call replaces this owner's earlier prepare list that has not started.
     * Decided once the store has been read, so saved lines never load the model.
     */
    prepare,
    /**
     * A line the system voice began before this engine loaded (index.js): it becomes the line
     * playing, so cancel, Home and a newer line stop it like any other.
     */
    adopt(said, { owner = null } = {}) {
      if (current && current.how !== 'system') return;
      const utter = { gen: generation, owner, how: 'system', stop: () => system.cancel() };
      current = utter;
      said.then(() => {
        if (current === utter) current = null;
      });
    },
    /** Make a line for next time without touching any prepare list (the tap before the engine loaded). */
    remember(text, { game = null, who = 'narrator', respell = null, owner = null } = {}) {
      if (status === 'off' || status === 'failed') return;
      const pick = voiceFor(game, who);
      for (const chunkText of planChunks(spokenText(text, respell))) {
        const chunk = { text: chunkText, key: clipKey({ model: MODEL_ID, voice: pick.voice, speed: pick.speed, text: chunkText }) };
        if (!memory.has(chunk.key)) obtain(chunk, pick, PRIORITY.again, owner);
      }
    },
    cancel(owner = null) {
      if (!owner || !current || current.owner === owner) {
        generation += 1;
        stopCurrent();
        dropJobs((job) => job.priority <= PRIORITY.next);
      }
    },
    /** Stop everything and let the model go now (used by tests and the lab page). */
    unloadNow() {
      stopCurrent();
      const owners = [...mounts.keys()];
      mounts.clear();
      unload();
      owners.forEach((owner) => mounts.set(owner, audio));
    },
    status() {
      return {
        model: status,
        modelId: MODEL_ID,
        threads: loadThreads,
        mounted: mounts.size,
        queued: queue.length,
        busy: Boolean(active),
        speaking: current ? current.how : null,
        memoryClips: memory.size,
        memoryBytes: memory.bytes,
        storedClips: store.size,
        storedBytes: store.bytes,
        progress,
        lastError,
        guard: guard.state(),
        stats: { ...stats },
      };
    },
    destroy() {
      stopCurrent();
      mounts.clear();
      unload();
      removers.splice(0).forEach((remove) => remove?.());
    },
  };
}

function safeLocalStorage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

let shared = null;

/** The one engine for the page, wired to the real browser. */
export function sharedEngine() {
  if (shared) return shared;
  const g = globalThis;
  let flag = null;
  try {
    flag = new URLSearchParams(g.location?.search || '').get('voice');
  } catch {
    flag = null;
  }
  const canRun = typeof g.Worker === 'function' && typeof g.WebAssembly === 'object';
  const cores = Number(g.navigator?.hardwareConcurrency) || 2;
  shared = createEngine({
    makeWorker: canRun ? () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }) : null,
    caches: g.caches || null,
    storage: safeLocalStorage(),
    // Two WASM threads need SharedArrayBuffer, which needs the COOP/COEP headers.
    threads: g.crossOriginIsolated ? Math.max(1, Math.min(2, cores - 1)) : 1,
    flags: { off: flag === 'off', reset: flag === 'reset' },
    listen: (type, fn) => {
      const target = type === 'visibilitychange' ? g.document : g;
      if (!target?.addEventListener) return null;
      const options = { capture: true, passive: true };
      target.addEventListener(type, fn, options);
      return () => target.removeEventListener(type, fn, options);
    },
    isVisible: () => g.document?.visibilityState !== 'hidden',
    persist: () => {
      const storageManager = g.navigator?.storage;
      storageManager?.persisted?.()
        .then((already) => already || storageManager.persist?.())
        .catch(() => {});
    },
  });
  return shared;
}
