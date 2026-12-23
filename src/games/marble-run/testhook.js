// window.__sparkleTest: lets a play script find what to do next. It reads; it never changes the game.
import { PUZZLES } from './data/puzzles.js';
import { px } from './layout.js';
import { hasProgress, KEY } from './save.js';

export function installTestHook(G) {
  const rectOf = (el) => { const r = el.getBoundingClientRect(); return r.width ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; };
  const NAMES = ['begin', 'continue', 'newGame', 'freePlay', 'forest', 'hint', 'visit', 'undo', 'letFall', 'again', 'next', 'skip', 'startOver', 'keepForest', 'puzzles', 'close', 'grownups', 'sound', 'more', 'back', 'stay', 'calm', 'clear', 'watch', 'notYet', 'gentle', 'prologue'];
  const hook = {
    version: 2,
    state() {
      const sc = G.scene;
      const buttons = Object.fromEntries(NAMES.map((n) => [n, null]));
      for (const el of G.stage.ui.querySelectorAll('[data-name]')) {
        const n = el.getAttribute('data-name');
        if (!(n in buttons) || el.classList.contains('hidden') || getComputedStyle(el).display === 'none') continue;
        buttons[n] = rectOf(el);
      }
      const extra = sc?.hookState?.() || {};
      const name = sc?.hookScene?.() || sc?.name || null;
      return {
        scene: name,
        puzzle: null, chapter: null, signUp: false, running: false, settled: true, solved: false,
        tray: [], placed: [], selected: null, panel: null, solution: [], guess: null, line: G.line || '',
        ...extra,
        signUp: !!extra.signUp || G.changing,
        woken: PUZZLES.filter((p) => G.save.woken[p.id]).map((p) => p.id),
        hasSave: hasProgress(G.save), saveKey: KEY,
        viewport: { w: G.W, h: G.H },
        boardRect: G.L?.board ? { ...G.L.board } : null,
        buttons: { ...buttons, ...(extra.buttons ? Object.fromEntries(Object.entries(extra.buttons).filter(([, v]) => v)) : {}) },
      };
    },
    px(x, y) { return px(G.L, x, y); },
  };
  window.__sparkleTest = hook;
  return { remove() { if (window.__sparkleTest === hook) delete window.__sparkleTest; } };
}
