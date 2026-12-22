// The one voice for every game. Importing this file does nothing: no storage, no listeners, no
// worker, no model. createVoice() loads the engine script; the model loads on the first line.
// Games import createVoice from src/sound.js. See docs/QUALITY.md.
import { voiceFor } from './speakers.js';
import { systemVoice } from './system.js';

export { SPEAKERS } from './speakers.js';

/** One short line for a grown-up's credits page (OpenRAIL-M asks us to say it). */
export const VOICE_CREDIT = 'The voices are made by a computer (Supertonic 3).';

const NONE = Object.freeze({ how: 'none', done: false });
let engine = null;
let loading = null;
let count = 0;

function loadEngine() {
  if (!loading) {
    loading = import('./engine.js').then((module) => {
      engine = module.sharedEngine();
      return engine;
    });
  }
  return loading;
}

/**
 * A game's voice. `audio` is the shared audio from mount(); `game` is the game's id, which picks
 * its narrator. Everything returned is safe to call at any time, also after destroy().
 */
export function createVoice({ audio = null, game = null } = {}) {
  count += 1;
  const owner = `${game || 'game'}-${count}`;
  let alive = true;
  let mounted = false;

  const attach = () => {
    if (alive && engine && !mounted) {
      engine.mount(owner, audio);
      mounted = true;
    }
    return alive && mounted ? engine : null;
  };
  loadEngine().then(attach, () => {});
  systemVoice().warm();

  return {
    /**
     * who: 'narrator' or a cast id. respell: { word: 'spoken form' }.
     * Resolves { how, done } on end, cutoff, or timeout. Never rejects.
     * A line asked for while a finger is down starts as the finger lifts.
     */
    speak(text, { who = 'narrator', respell = null } = {}) {
      if (!alive || !text) return Promise.resolve(NONE);
      const ready = attach();
      if (ready) return ready.speak(String(text), { game, who, respell, owner });
      // The engine script is still on its way (a tap right after mount): the iPad voice speaks
      // now, the engine takes the line over so cancel and Home stop it, and it is made for next time.
      const said = systemVoice().speak(String(text), { pitch: voiceFor(game, who).pitch ?? 1 });
      loadEngine().then(() => {
        const loaded = attach();
        loaded?.adopt(said, { owner });
        loaded?.remember(String(text), { game, who, respell, owner });
      }, () => {});
      return said;
    },
    /**
     * Quietly get lines ready that will likely be spoken soon, at the lowest priority. Items are
     * strings or { text, who, respell }. Each call replaces this voice's earlier waiting list.
     */
    prepare(texts, { who = 'narrator', respell = null } = {}) {
      if (!alive) return;
      const items = (Array.isArray(texts) ? texts : [texts]).filter(Boolean);
      loadEngine().then(() => attach()?.prepare(items, { game, who, respell, owner }), () => {});
    },
    /** Stop whatever this voice is saying or about to say. */
    cancel() {
      if (engine && mounted) engine.cancel(owner);
      else systemVoice().cancel();
    },
    /** Call from the game's destroy(). The model is let go a little after the last game closes. */
    destroy() {
      if (!alive) return;
      alive = false;
      if (engine && mounted) engine.unmount(owner);
      else systemVoice().cancel();
    },
    /** What the engine is doing, for grown-ups and tests. */
    status() {
      return engine ? engine.status() : { model: 'not started' };
    },
  };
}
