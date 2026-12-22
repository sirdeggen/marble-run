// The iPad has no fixed memory limit: over budget it reloads the page with no error to catch.
// So we leave a note in localStorage while the model is live (loading, speaking or held in
// memory) and the page is on screen, and remove it on a clean exit. A note still there at the
// next start means the page died with the model live. After STRIKES_TO_OFF of those in a row,
// or FAILS_TO_OFF failed loads, the model stays off on this device for this model version and
// the system voice carries on. After OFF_DAYS it gets one more try (one more crash turns it off
// again), because a Home Screen app has no address bar for `?voice=reset`, which clears it.

export const GUARD_KEY = 'sparkle-voice-guard';
export const STRIKES_TO_OFF = 2;
export const FAILS_TO_OFF = 3;
export const OFF_DAYS = 30;

function fresh(model) {
  return { model, strikes: 0, fails: 0, off: false, offSince: null, reason: null, live: null, lastCrash: null, oneThread: false };
}

export function createGuard({ storage = null, model, now = () => Date.now() } = {}) {
  let state = fresh(model);
  let writable = false;
  let worked = false;

  function read() {
    try {
      const raw = storage?.getItem(GUARD_KEY);
      const saved = raw ? JSON.parse(raw) : null;
      if (saved && typeof saved === 'object' && saved.model === model) {
        return {
          ...fresh(model),
          strikes: Math.max(0, Number(saved.strikes) || 0),
          fails: Math.max(0, Number(saved.fails) || 0),
          off: saved.off === true,
          offSince: Number.isFinite(saved.offSince) ? saved.offSince : null,
          reason: typeof saved.reason === 'string' ? saved.reason : null,
          live: saved.live && typeof saved.live === 'object' ? saved.live : null,
          lastCrash: saved.lastCrash && typeof saved.lastCrash === 'object' ? saved.lastCrash : null,
          oneThread: saved.oneThread === true,
        };
      }
    } catch {
      // Junk or a blocked storage: start clean.
    }
    return fresh(model);
  }

  function turnOff(reason) {
    state.off = true;
    state.offSince = now();
    state.reason = reason;
  }

  function write() {
    try {
      storage?.setItem(GUARD_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }

  return {
    /** Once per page, before the model is first wanted. Returns whether the model may load. */
    start() {
      state = read();
      if (state.live) {
        state.strikes += 1;
        state.lastCrash = { phase: state.live.phase, at: state.live.since ?? null };
        state.live = null;
        if (state.strikes >= STRIKES_TO_OFF) turnOff('crashes');
      }
      if (state.off && now() - (state.offSince ?? now()) > OFF_DAYS * 86400000) {
        state.off = false;
        state.offSince = null;
        state.strikes = STRIKES_TO_OFF - 1;
        state.fails = FAILS_TO_OFF - 1;
        state.reason = 'trying again';
      }
      // Without a working note the guard cannot see a crash, so it cannot stop a reload loop.
      writable = Boolean(storage) && write();
      return this.allowed();
    },
    allowed() {
      return writable && !state.off;
    },
    /** The model is loading ('load') or held in memory ('ready') while the page is on screen. */
    live(phase) {
      state.live = { phase, since: now() };
      write();
    },
    /** A clean moment: the page is hidden or leaving, or the model was let go. */
    quiet() {
      state.live = null;
      if (worked) state.strikes = 0;
      write();
    },
    /** A clip was made in this page. */
    success() {
      worked = true;
      if (state.fails) {
        state.fails = 0;
        write();
      }
    },
    /** A load that failed cleanly (missing files, no WebAssembly, a timeout). */
    failed(reason) {
      state.fails += 1;
      state.reason = String(reason || 'failed');
      if (state.fails >= FAILS_TO_OFF) turnOff(state.reason);
      write();
    },
    /** Starting the model on two threads failed here: later visits start on one. */
    useOneThread() {
      state.oneThread = true;
      write();
    },
    reset() {
      state = fresh(model);
      worked = false;
      writable = Boolean(storage) && write();
    },
    state() {
      return { ...state, writable };
    },
  };
}
