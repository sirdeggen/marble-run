// New game (the confirmation) and the note for grown-ups.
import { VOICE_CREDIT } from '../../../sound.js';
import { Audrey, Pip } from '../render/characters.js';
import { HOURS } from '../render/palette.js';
import { TAU, blurred, drawSoft } from '../render/recipes.js';
import { scaleOf } from '../render/scenes.js';
import { paintForest } from './forest.js';
import { h, place, pod, speechLeaf } from '../ui/pods.js';

export function createMisc(G, { kind }) {
  return kind === 'confirm' ? confirm(G) : grownups(G);
}

function confirm(G) {
  const ui = G.stage.ui;
  const speech = speechLeaf(() => G.repeatLine());
  const keep = pod({ icon: 'forest', label: 'Keep my forest', name: 'keepForest', big: true, onPress: () => { G.sounds.press(); G.go('title'); } });
  const over = pod({ icon: 'newgame', label: 'Start over', name: 'startOver', big: true, onPress: () => { G.sounds.press(); G.store.startOver(); G.sounds.mode = G.save.settings.voice; G.go('title'); } });
  ui.append(speech.el, keep, over);
  const audrey = new Audrey();
  const pip = new Pip();
  audrey.set('idle'); pip.set('thinking');
  function layout() {
    const L = G.layout();
    const sz = 124;
    const y = G.H - G.ins.bottom - 24 - sz;
    place(keep, { x: G.W / 2 - sz - 16, y, w: sz, h: sz });
    place(over, { x: G.W / 2 + 16, y, w: sz, h: sz });
    place(speech.el, { x: L.portrait ? 14 : G.W * 0.14, y: G.ins.top + 20, w: L.portrait ? G.W - 28 : G.W * 0.72, h: 84 });
    return L;
  }
  return {
    busy: true, layout, resize: layout,
    paintBg: (ctx, W, H) => { paintForest(ctx, W, H, G, { hour: 'morning', dry: true }); ctx.fillStyle = 'rgba(110,118,108,.38)'; ctx.fillRect(0, 0, W, H); },
    foreground: () => ({ hour: 'morning', seed: 4 }),
    live(ctx, dt) {
      const S = scaleOf(G.W, G.H);
      audrey.update(dt, G.reduced); pip.update(dt, G.reduced);
      const L = G.L;
      const ax = G.W * (L.portrait ? 0.3 : 0.42); const ay = G.H * (L.portrait ? 0.66 : 0.66);
      audrey.draw(ctx, ax, ay, 2.6 * S);
      pip.draw(ctx, ax + 140 * S, ay, 2.0 * S);
    },
    start() { layout(); G.say('g-newgame'); },
    destroy() {},
    hookState: () => ({ buttons: {} }),
    setLine: (l) => speech.set(l),
  };
}

const PAGES = [
  { head: 'What this teaches', body: 'Slope and speed (steeper means faster), friction (rough moss slows a drop), gravity and falling, momentum, prediction before testing, the lever (a weight far from the fulcrum pushes harder), how two drops join, and the wheel and axle. It also practises patience: the plants only drink a drop that arrives gently.' },
  { head: 'Ask together', body: '\u201CWhy did the drop splash here and not there?\u201D or \u201CWhat would make it slower?\u201D' },
  { head: 'Try away from the screen', body: 'Tilt a tray or a book and roll a bead of water, a marble and a coin down it. Which is fastest? Rub the tray with a towel and try again.' },
  { head: 'How it works', body: 'There is no score, no timer and nothing to lose. A drop that does not reach a plant soaks into the soil and the puzzle stays as it was. A plant that was startled keeps a curled leaf tip until it drinks gently. Free play canopies are kept when you start a new story.' },
  { head: 'Credits', body: `Art, music and story made for this game. Fonts: Grandstander and Andika (SIL Open Font Licence). ${VOICE_CREDIT} Built with no outside services; the game works offline.` },
];

function grownups(G) {
  const ui = G.stage.ui;
  const L0 = G.layout();
  const pages = L0.portrait ? [[0], [1, 2], [3, 4]] : [[0, 1, 2], [3, 4]];
  let at = 0;
  const panel = h('div', { class: 'gnote' });
  const close = pod({ icon: 'close', label: 'Close', name: 'close', onPress: () => { G.sounds.press(); G.go('title'); } });
  const home = pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.go('title'); } });
  const back = pod({ icon: 'back', label: 'Back', name: 'back', onPress: () => go(-1) });
  const more = pod({ icon: 'more', label: 'More', name: 'more', onPress: () => go(1) });
  const replay = pod({ icon: 'next', label: 'Prologue', aria: 'See the story begin again', name: 'prologue', onPress: () => { G.sounds.press(); G.go('prologue'); } });
  const dots = h('div', { class: 'dots' });
  ui.append(panel, close, home, back, more, dots, replay);
  function render() {
    panel.replaceChildren();
    for (const i of pages[at]) panel.append(h('h2', {}, PAGES[i].head), h('p', {}, PAGES[i].body));
    dots.innerHTML = pages.map((_, i) => `<i class="${i === at ? 'on' : ''}"></i>`).join('');
    back.classList.toggle('hidden', at === 0);
    more.classList.toggle('hidden', at === pages.length - 1);
    replay.classList.toggle('hidden', at !== pages.length - 1);
  }
  function go(d) { at = Math.max(0, Math.min(pages.length - 1, at + d)); G.sounds.press(); render(); }
  function layout() {
    const L = G.layout();
    const B = L.btn;
    place(home, { x: G.ins.left + 14, y: G.ins.top + 10, w: B, h: B });
    place(close, { x: G.W - G.ins.right - 14 - B, y: G.ins.top + 10, w: B, h: B });
    const w = Math.min(G.W - 40, L.portrait ? 640 : 820);
    place(panel, { x: (G.W - w) / 2, y: G.ins.top + B + 30, w, h: G.H - B - 190 - G.ins.top - G.ins.bottom });
    place(back, { x: G.W / 2 - 2 * B - 20, y: G.H - G.ins.bottom - 24 - B, w: B, h: B });
    place(more, { x: G.W / 2 + B + 20 - B, y: G.H - G.ins.bottom - 24 - B, w: B, h: B });
    place(replay, { x: G.W / 2 + 20, y: G.H - G.ins.bottom - 24 - B, w: B * 1.4, h: B });
    place(dots, { x: G.W / 2 - 60, y: G.H - G.ins.bottom - 24 - B - 24, w: 120, h: 16 });
    return L;
  }
  return {
    busy: false, layout, resize: layout,
    paintBg: (ctx, W, H) => {
      paintForest(ctx, W, H, G, { hour: 'morning' });
      const small = blurred((g) => g.drawImage(ctx.canvas, 0, 0, W, H), W, H, 5);
      drawSoft(ctx, small, 0, 0, W, H);
      ctx.fillStyle = 'rgba(6,36,34,.82)'; ctx.fillRect(0, 0, W, H);
    },
    start() { layout(); render(); },
    destroy() {},
    hookState: () => ({ buttons: {} }),
    setLine() {},
  };
}
void HOURS; void TAU;
