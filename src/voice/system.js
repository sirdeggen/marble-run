// The iPad's own voice (Web Speech), until the model is ready or the mixer is asleep.
// No side effects at import. Safari details are in docs/QUALITY.md. The promise always settles.

const NOVELTY = new Set(['albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'fred', 'good news',
  'jester', 'junior', 'kathy', 'organ', 'pipe organ', 'ralph', 'superstar', 'trinoids', 'whisper', 'wobble',
  'zarvox', 'deranged', 'hysterical']);
const ELOQUENCE = new Set(['eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley']);

export function rankVoice(voice) {
  if (!voice) return -1;
  const lang = String(voice.lang || '').replace('_', '-');
  if (!/^en(-|$)/i.test(lang)) return -1;
  const uri = String(voice.voiceURI || '');
  const name = String(voice.name || '');
  const base = name.replace(/\s*\(.*\)\s*$/, '').trim().toLowerCase();
  if (/com\.apple\.(speech\.synthesis\.voice|eloquence)\./i.test(uri)) return -1;
  if (NOVELTY.has(base) || ELOQUENCE.has(base)) return -1;
  let rank = /^en-US$/i.test(lang) ? 0 : 20;
  if (/\.premium\./i.test(uri) || /\(premium\)/i.test(name)) rank += 0;
  else if (/\.enhanced\./i.test(uri) || /\(enhanced\)/i.test(name)) rank += 1;
  else if (/siri/i.test(uri) || /siri/i.test(name)) rank += 2;
  else if (/samantha/i.test(uri) || /samantha/i.test(name)) rank += 3;
  else if (voice.localService !== false) rank += 5;
  else rank += 8;
  return rank;
}

export function bestVoice(voices) {
  let best = null;
  let bestRank = Infinity;
  for (const voice of voices || []) {
    const rank = rankVoice(voice);
    if (rank >= 0 && rank < bestRank) {
      best = voice;
      bestRank = rank;
    }
  }
  return best;
}

const NONE = Object.freeze({ how: 'none', done: false });
const CHUNK = 110;

export function speechChunks(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= CHUNK) return [clean];
  const parts = [];
  let rest = clean;
  while (rest.length > CHUNK) {
    let cut = rest.lastIndexOf('. ', CHUNK);
    if (cut < 40) cut = rest.lastIndexOf(' ', CHUNK);
    if (cut < 20) cut = CHUNK;
    const keep = rest[cut] === ' ' ? cut : cut + 1;
    parts.push(rest.slice(0, keep).trim());
    rest = rest.slice(keep).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

let fingers = 0;
const inputHosts = new WeakSet();
const lifts = [];

function hostOf(target) {
  return target || globalThis.window || null;
}

/** Call once at startup. `{ prime: false }` skips the silent unlock line (tests). */
export function installVoiceInput(target, { prime = true } = {}) {
  const host = hostOf(target);
  if (!host?.addEventListener || inputHosts.has(host)) return;
  inputHosts.add(host);
  host.addEventListener('pointerdown', () => {
    fingers += 1;
  }, { capture: true, passive: true });
  const lift = () => {
    fingers = Math.max(0, fingers - 1);
    if (fingers > 0) return;
    const waiting = lifts.splice(0);
    for (const fn of waiting) {
      try {
        fn();
      } catch {
        // A queued line must not break the lift.
      }
    }
    if (!prime) return;
    try {
      systemVoice().unlock();
    } catch {
      // Priming is optional. The line itself still tries.
    }
  };
  host.addEventListener('pointerup', lift, { capture: true, passive: true });
  host.addEventListener('pointercancel', lift, { capture: true, passive: true });
  const doc = globalThis.document;
  if (doc?.addEventListener) {
    doc.addEventListener('visibilitychange', () => {
      if (doc.visibilityState === 'visible') systemVoice().nudge();
    });
  }
}

export function fingerDown() {
  return fingers > 0;
}

function afterLift(fn) {
  if (fingers === 0) {
    fn();
    return () => {};
  }
  lifts.push(fn);
  return () => {
    const index = lifts.indexOf(fn);
    if (index >= 0) lifts.splice(index, 1);
  };
}

export function createSystemVoice({
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  fingerDown: fingerDownFn = fingerDown,
} = {}) {
  let chosen;
  let listening = false;
  let finishCurrent = null;
  let unlocked = false;
  let prime = 0;
  let pending = null;

  function refresh() {
    try {
      chosen = bestVoice(synth.getVoices());
    } catch {
      chosen = null;
    }
  }

  function gap() {
    return typeof synth?.paused === 'boolean';
  }

  function utter(text, { pitch, rate }, onDone) {
    let timer = null;
    let pulse = null;
    let retries = 0;
    let started = false;
    const finish = (done) => {
      if (finishCurrent !== finish) return;
      finishCurrent = null;
      if (timer) clearTimer(timer);
      if (pulse) clearTimer(pulse);
      onDone(done);
    };
    try {
      const replacing = Boolean(finishCurrent) || Boolean(synth.speaking) || Boolean(synth.pending);
      if (!gap() || replacing) {
        finishCurrent?.(false);
        try {
          synth.cancel();
        } catch {
          // Ignore a missing speech engine.
        }
      }
      if (gap() && synth.paused) {
        try {
          synth.resume();
        } catch {
          // resume throws if the engine is gone.
        }
      }
      prime += 1;
      if (chosen == null) refresh();
      const line = new Utterance(String(text));
      line.lang = 'en-US';
      line.rate = rate;
      line.pitch = pitch;
      if (chosen) line.voice = chosen;
      line.onstart = () => {
        started = true;
      };
      line.onend = () => finish(true);
      line.onerror = (event) => {
        const reason = event?.error || '';
        if (!started && retries < 1 && gap() && (reason === 'canceled' || reason === 'interrupted')) {
          retries += 1;
          setTimer(() => {
            try {
              synth.speak(line);
            } catch {
              finish(false);
            }
          }, 70);
          return;
        }
        finish(false);
      };
      finishCurrent = finish;
      const budget = Math.min(12000, 2800 + String(text).length * 70);
      timer = setTimer(() => finish(false), budget);
      const launch = () => {
        if (gap() && synth.paused) synth.resume();
        synth.speak(line);
        if (!gap()) return;
        const beat = () => {
          if (finishCurrent !== finish) return;
          try {
            if (synth.speaking) {
              synth.pause();
              synth.resume();
            }
          } catch {
            // The keep-alive is a hint. The budget still ends the wait.
          }
          pulse = setTimer(beat, 10000);
        };
        pulse = setTimer(beat, 10000);
      };
      if (gap() && replacing) {
        setTimer(() => {
          try {
            launch();
          } catch {
            if (finishCurrent === finish) finish(false);
          }
        }, 80);
      } else launch();
      return 'ok';
    } catch {
      finishCurrent = null;
      if (timer) clearTimer(timer);
      return 'broken';
    }
  }

  function say(text, opts, resolve) {
    const parts = speechChunks(text);
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    if (!parts.length) {
      finish(NONE);
      return;
    }
    let index = 0;
    const step = () => {
      if (settled) return;
      if (index >= parts.length) {
        finish({ how: 'system', done: true });
        return;
      }
      const status = utter(parts[index], opts, (done) => {
        if (!done) finish({ how: 'system', done: false });
        else {
          index += 1;
          step();
        }
      });
      if (status === 'broken') finish(NONE);
    };
    step();
  }

  return {
    warm() {
      installVoiceInput();
      if (!synth) return;
      refresh();
      if (!listening && typeof synth.addEventListener === 'function') {
        listening = true;
        synth.addEventListener('voiceschanged', refresh);
      }
    },
    unlock() {
      if (unlocked || !synth || typeof Utterance !== 'function') return;
      unlocked = true;
      if (finishCurrent || synth.speaking || synth.pending) return;
      const token = ++prime;
      try {
        const line = new Utterance('');
        line.volume = 0;
        synth.speak(line);
      } catch {
        return;
      }
      setTimer(() => {
        if (prime !== token || finishCurrent) return;
        try {
          synth.cancel();
        } catch {
          // The prime already ended.
        }
      }, 400);
    },
    nudge() {
      try {
        if (synth?.paused) synth.resume();
      } catch {
        // Nothing to resume.
      }
    },
    speak(text, { pitch = 1, rate = 0.92 } = {}) {
      if (!text || !synth || typeof Utterance !== 'function') return Promise.resolve(NONE);
      return new Promise((resolve) => {
        let settled = false;
        const finishSpeak = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        const begin = () => say(text, { pitch, rate }, finishSpeak);
        if (!fingerDownFn()) {
          begin();
          return;
        }
        pending?.drop();
        let alive = true;
        let drop = null;
        let timer = 0;
        const go = () => {
          if (!alive) return;
          alive = false;
          clearTimer(timer);
          if (pending && drop && pending.drop === drop) pending = null;
          begin();
        };
        timer = setTimer(go, 700);
        const cancelLift = afterLift(go);
        drop = () => {
          if (!alive) return;
          alive = false;
          clearTimer(timer);
          cancelLift();
          if (pending && pending.drop === drop) pending = null;
          finishSpeak({ how: 'system', done: false });
        };
        pending = { drop };
      });
    },
    cancel() {
      pending?.drop();
      finishCurrent?.(false);
      try {
        synth?.cancel();
      } catch {
        // Ignore a missing speech engine.
      }
    },
    get voice() {
      return chosen || null;
    },
  };
}

let shared = null;
export function systemVoice() {
  if (!shared) shared = createSystemVoice();
  return shared;
}
