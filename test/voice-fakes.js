// Stand-ins for browser APIs, shared by the voice tests. Not a test file itself.

/** Cache Storage, keyed by URL path. Responses are stored as bytes plus headers. */
export function fakeCaches() {
  const stores = new Map();
  const pathOf = (request) => {
    const url = typeof request === 'string' ? request : request.url;
    return new URL(url, 'http://localhost').pathname;
  };
  function open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      async match(request) {
        const hit = store.get(pathOf(request));
        return hit ? new Response(hit.body.slice(0), { status: 200, headers: hit.headers }) : undefined;
      },
      async put(request, response) {
        const body = await response.arrayBuffer();
        store.set(pathOf(request), { body, headers: [...response.headers] });
      },
      async delete(request) {
        return store.delete(pathOf(request));
      },
      async keys() {
        return [...store.keys()].map((path) => ({ url: `http://localhost${path}` }));
      },
    };
  }
  return {
    stores,
    async open(name) {
      return open(name);
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name) {
      return stores.delete(name);
    },
  };
}

export function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

/** Timers you move by hand. */
export function fakeTimers() {
  let now = 0;
  let nextId = 1;
  const pending = new Map();
  return {
    now: () => now,
    set(fn, ms) {
      const id = nextId;
      nextId += 1;
      pending.set(id, { fn, at: now + ms });
      return id;
    },
    clear(id) {
      pending.delete(id);
    },
    advance(ms) {
      const until = now + ms;
      for (;;) {
        const due = [...pending.entries()].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        pending.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = until;
    },
    get count() {
      return pending.size;
    },
  };
}

/** A Web Audio context that records what was started. */
export function fakeAudio({ state = 'running' } = {}) {
  const started = [];
  const ctx = {
    state,
    currentTime: 10,
    createGain() {
      return {
        gain: { value: 1, setTargetAtTime() {} },
        connect() {},
        disconnect() {},
      };
    },
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { length, sampleRate, duration: length / sampleRate, getChannelData: () => data };
    },
    createBufferSource() {
      const source = {
        buffer: null,
        onended: null,
        stopped: false,
        connect() {},
        start(when) {
          source.when = when;
          started.push(source);
        },
        stop() {
          source.stopped = true;
        },
      };
      return source;
    },
  };
  let unlocks = 0;
  return {
    ctx,
    started,
    get unlocks() {
      return unlocks;
    },
    context: () => ctx,
    output: () => ({ connect() {} }),
    isRunning: () => ctx.state === 'running',
    unlockFromGesture() {
      unlocks += 1;
      ctx.state = 'running';
    },
  };
}

/** The system voice, recording what it said. */
export function fakeSystem() {
  const said = [];
  let cancels = 0;
  let unlocks = 0;
  return {
    said,
    get cancels() {
      return cancels;
    },
    get unlocks() {
      return unlocks;
    },
    warm() {},
    unlock() {
      unlocks += 1;
    },
    speak(text, options) {
      said.push({ text, ...options });
      return Promise.resolve({ how: 'system', done: true });
    },
    cancel() {
      cancels += 1;
    },
  };
}

/** A voice worker you answer by hand. */
export function fakeWorkerFactory() {
  const workers = [];
  const make = () => {
    const worker = {
      sent: [],
      terminated: false,
      onmessage: null,
      postMessage(message) {
        worker.sent.push(message);
      },
      terminate() {
        worker.terminated = true;
      },
      reply(message) {
        worker.onmessage?.({ data: message });
      },
      /** Answer the last synth request with a clip of `seconds`. */
      finish(seconds = 0.5) {
        const job = [...worker.sent].reverse().find((m) => m.type === 'synth');
        worker.reply({ type: 'done', id: job.id, samples: new Float32Array(Math.round(seconds * 44100)).fill(0.1), sampleRate: 44100, ms: 5 });
        return job;
      },
    };
    workers.push(worker);
    return worker;
  };
  return { make, workers };
}

export const tick = () => new Promise((resolve) => setImmediate(resolve));
