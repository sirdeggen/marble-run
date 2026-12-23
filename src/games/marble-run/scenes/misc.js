// New game (the confirmation) and the note for grown-ups.
import { VOICE_CREDIT } from '../../../sound.js';
import { Audrey, Pip } from '../render/characters.js';
import { TAU, blurred, drawSoft, frond, litLeaf, rng, rr } from '../render/recipes.js';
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
    paintBg: (ctx, W, H) => { paintForest(ctx, W, H, G, { hour: 'morning', dry: false }); // the forest she woke, faded: this is what Start over would let go
    ctx.fillStyle = 'rgba(110,118,108,.34)'; ctx.fillRect(0, 0, W, H); },
    foreground: () => ({ hour: 'morning', seed: 4 }),
    live(ctx, dt) {
      const S = scaleOf(G.W, G.H);
      audrey.update(dt, G.reduced); pip.update(dt, G.reduced);
      const L = G.L;
      const ax = G.W * (L.portrait ? 0.3 : 0.42); const ay = G.H * (L.portrait ? 0.66 : 0.66);
      audrey.draw(ctx, ax, ay, (G.H * 0.3) / 100);
      pip.draw(ctx, ax + 190 * S, ay, 2.2 * S);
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
  const pages = L0.portrait ? [[0], [1, 2], [3, 4]] : [[0, 1], [2, 3], [4]];
  let at = 0;
  const panel = h('div', { class: 'gnote' });
  const close = pod({ icon: 'close', label: 'Close', name: 'close', onPress: () => { G.sounds.press(); G.go('title'); } });
  const home = pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.exit(); } });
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
    const PW = L.pw;
    place(home, { x: G.ins.left + 14, y: G.ins.top + 10, w: PW, h: B });
    place(close, { x: G.W - G.ins.right - 14 - PW, y: G.ins.top + 10, w: PW, h: B });
    const w = Math.min(G.W - 40, L.portrait ? 640 : 820);
    place(panel, { x: (G.W - w) / 2, y: G.ins.top + B + 30, w, h: G.H - B - 200 - G.ins.top - G.ins.bottom });
    place(back, { x: G.W / 2 - 2 * PW - 20, y: G.H - G.ins.bottom - 24 - B, w: PW, h: B });
    place(more, { x: G.W / 2 - PW / 2, y: G.H - G.ins.bottom - 24 - B, w: PW, h: B });
    place(replay, { x: G.W / 2 + PW / 2 + 20, y: G.H - G.ins.bottom - 24 - B, w: Math.max(PW * 1.3, 116), h: B });
    place(dots, { x: G.W / 2 - 60, y: G.H - G.ins.bottom - 24 - B - 34, w: 120, h: 16 });
    return L;
  }
  return {
    busy: false, layout, resize: layout,
    paintBg: (ctx, W, H) => {
      paintPage(ctx, W, H, G);
    },
    start() { layout(); render(); },
    destroy() {},
    hookState: () => ({ buttons: {} }),
    setLine() {},
  };
}

/** The grown-ups page is paper: a warm sheet on deep green, a vine border, a fern and a dewdrop in the corner. */
function paintPage(ctx, W, H, G) {
  const L = G.layout();
  const S = scaleOf(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0F4A3A'); g.addColorStop(1, '#082A22');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rng(61);
  for (let i = 0; i < 14; i += 1) { ctx.save(); ctx.translate(r() * W, r() * H); ctx.rotate(r() * 6); litLeaf(ctx, { len: (180 + r() * 220) * S, wid: (70 + r() * 70) * S, seed: i + 3, shadow: false, deep: '#062E26', mid: '#0C4636', lit: '#14604A', veins: 6, vein: 0.3, wet: false }); ctx.restore(); }
  const pw = Math.min(W - 40, L.portrait ? 640 : 820) + 64;
  const px0 = (W - pw) / 2; const py0 = G.ins.top + L.btn + 12;
  const ph = H - py0 - 108 - G.ins.bottom;
  ctx.save();
  ctx.shadowColor = 'rgba(0,10,6,.6)'; ctx.shadowBlur = 30 * S; ctx.shadowOffsetY = 12 * S;
  const pg = ctx.createLinearGradient(0, py0, 0, py0 + ph);
  pg.addColorStop(0, '#17664C'); pg.addColorStop(1, '#0B3D31');
  ctx.fillStyle = pg;
  rr(ctx, px0, py0, pw, ph, 26 * S); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save(); rr(ctx, px0, py0, pw, ph, 26 * S); ctx.clip();
  for (let i = 0; i < 260; i += 1) { ctx.strokeStyle = `rgba(190,245,150,${0.03 + r() * 0.05})`; ctx.lineWidth = 1; const x = px0 + r() * pw; const y = py0 + r() * ph; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 14); ctx.stroke(); }
  const vg = ctx.createRadialGradient(px0 + pw / 2, py0 + ph / 2, ph * 0.3, px0 + pw / 2, py0 + ph / 2, ph * 0.8);
  vg.addColorStop(0, 'rgba(0,30,20,0)'); vg.addColorStop(1, 'rgba(0,20,14,.4)');
  ctx.fillStyle = vg; ctx.fillRect(px0, py0, pw, ph);
  ctx.restore();
  // a vine border inside the sheet, with a leaf now and then
  const m = 16 * S;
  ctx.strokeStyle = '#A8DB58'; ctx.lineWidth = 3 * S; ctx.lineCap = 'round';
  rr(ctx, px0 + m, py0 + m, pw - 2 * m, ph - 2 * m, 18 * S); ctx.stroke();
  ctx.strokeStyle = 'rgba(168,219,88,.4)'; ctx.lineWidth = 1.4;
  rr(ctx, px0 + m + 7 * S, py0 + m + 7 * S, pw - 2 * m - 14 * S, ph - 2 * m - 14 * S, 14 * S); ctx.stroke();
  for (let k = 0; k < 14; k += 1) {
    const t = k / 14; const side = k % 4;
    const x = side === 0 ? px0 + m + t * (pw - 2 * m) : side === 1 ? px0 + pw - m : side === 2 ? px0 + pw - m - t * (pw - 2 * m) : px0 + m;
    const y = side === 0 ? py0 + m : side === 1 ? py0 + m + t * (ph - 2 * m) : side === 2 ? py0 + ph - m : py0 + ph - m - t * (ph - 2 * m);
    ctx.save(); ctx.translate(x, y); ctx.rotate([-0.7, 0.7, 2.4, -2.4][side] + (k % 2 ? 0.5 : -0.5)); ctx.translate(11 * S, 0);
    litLeaf(ctx, { len: 24 * S, wid: 11 * S, seed: k + 40, shadow: false, deep: '#2A6A38', mid: '#4FA356', lit: '#A8DB58', veins: 3, vein: 0.4, wet: false, tip: 0.2 });
    ctx.restore();
  }
  // a fern and a dewdrop in the lower right corner, drawn in ink and wash
  ctx.save(); ctx.translate(px0 + pw - 70 * S, py0 + ph - 54 * S);
  for (const a of [-2.35, -2.0, -1.65]) { ctx.save(); ctx.rotate(a); frond(ctx, 110 * S, 'rgba(150,220,120,.55)', r); ctx.restore(); }
  const dg = ctx.createRadialGradient(-4 * S, -4 * S, 1, 0, 0, 14 * S);
  dg.addColorStop(0, 'rgba(255,255,255,.9)'); dg.addColorStop(0.6, 'rgba(150,225,225,.65)'); dg.addColorStop(1, 'rgba(40,130,140,.8)');
  ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(-6 * S, 6 * S, 12 * S, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
}
