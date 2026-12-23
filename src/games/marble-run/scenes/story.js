// Prologue and ending: full-bleed illustrated panels, a tap to go on, Skip always visible.
import { ENDING, PROLOGUE } from '../data/story.js';
import { paintPanel, createPanelLive } from '../render/panels.js';
import { place, pod, speechLeaf } from '../ui/pods.js';

export function createStory(G, { kind }) {
  const panels = kind === 'prologue' ? PROLOGUE : ENDING;
  let i = 0;
  const ui = G.stage.ui;
  const speech = speechLeaf(() => G.repeatLine(), 'glass');
  const skip = pod({ icon: 'skip', label: 'Skip', name: 'skip', onPress: () => finish() });
  const home = pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.exit(); } });
  const more = pod({ icon: 'next', label: 'More', name: 'more', cls: 'hidden', onPress: () => advance() });
  ui.append(speech.el, skip, home);
  const live = createPanelLive(G, kind);
  let busy = false;
  let shownAt = -9; // loop time when this picture came: a hasty double tap must not skip a line nobody heard
  function layout() {
    const L = G.layout();
    const B = L.btn;
    const sp = L.portrait ? { x: G.ins.left + 14, y: G.ins.top + 10 + B + 8, w: G.W - 28 - G.ins.left - G.ins.right, h: 84 } : { x: G.W * 0.08, y: G.H - G.ins.bottom - 120, w: G.W * 0.84 - B - 20, h: 84 };
    place(speech.el, sp);
    place(skip, { x: G.W - G.ins.right - 14 - L.pw, y: G.H - G.ins.bottom - 14 - B, w: L.pw, h: B });
    place(home, { x: G.ins.left + 14, y: G.ins.top + 10, w: L.pw, h: B });
    place(more, { x: G.W - G.ins.right - 14 - L.pw, y: G.H - G.ins.bottom - 28 - 2 * B, w: L.pw, h: B });
    G.panelL = { portrait: L.portrait, speech: sp };
    return L;
  }
  function show() {
    const p = panels[i];
    shownAt = G.time;
    G.say(p.id, { who: p.who });
    live.set(i);
    G.paintBg();
    // a slow push-in on every picture (off when motion is reduced)
    const el = G.stage.el;
    el.classList.remove('push');
    if (!G.reduced) { void el.offsetWidth; el.classList.add('push'); }
  }
  function advance() {
    if (G.changing || G.time - shownAt < 1.2) return;
    if (i < panels.length - 1) { i += 1; G.sounds.press(); G.hush(200); show(); } else finish();
  }
  function finish() {
    if (G.changing) return;
    G.sounds.press();
    if (kind === 'prologue') { G.save.story.prologue = true; G.touchSave(); G.go('play', { puzzleId: G.save.story.puzzle }); } else { G.go('rest', { chapter: 5, ending: true }); }
  }
  G.stage.input.onpointerdown = () => advance();
  return {
    busy: true,
    layout,
    resize() { layout(); },
    paintBg: (ctx, W, H) => paintPanel(ctx, W, H, kind, i, G),
    foreground: () => live.foreground(i),
    live: (ctx, dt, t) => live.draw(ctx, dt, t),
    start() { layout(); show(); G.sounds.setBedHour(kind === 'prologue' ? 'dawn' : 'rain'); },
    destroy() { G.stage.input.onpointerdown = null; G.stage.el.classList.remove('push'); live.destroy(); },
    hookState: () => ({ panel: i }),
    hookScene: () => kind,
    setLine: (l) => speech.set(l),
  };
}
