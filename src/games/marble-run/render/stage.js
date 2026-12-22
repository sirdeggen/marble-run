// The stage: layered canvases (background, pieces, live, foreground) plus the DOM layers for input and controls.
import { h } from '../ui/pods.js';
import { makeCanvas } from './recipes.js';

export function createStage(root) {
  const el = h('div', { class: 'stage' });
  const bg = h('canvas', { class: 'bg', 'aria-hidden': 'true' });
  const pieces = h('canvas', { class: 'pieces', 'aria-hidden': 'true' });
  const live = h('canvas', { class: 'live', 'aria-hidden': 'true' });
  const fgwrap = h('div', { class: 'fgwrap', 'aria-hidden': 'true' });
  const fg = h('canvas', { class: 'fg' });
  fgwrap.append(fg);
  const input = h('div', { class: 'input' });
  const ui = h('div', { class: 'ui' });
  el.append(bg, pieces, fgwrap, live, input, ui);
  root.append(el);
  const ctx = { bg: bg.getContext('2d'), pieces: pieces.getContext('2d'), live: live.getContext('2d') };
  const bitmap = makeCanvas(2, 2);
  const stage = {
    el, bg, pieces, live, fg, input, ui, ctx, bitmap, W: 0, H: 0, dpr: 1,
    resize(W, H, dpr) {
      stage.W = W; stage.H = H; stage.dpr = dpr;
      for (const c of [bg, pieces, live]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      for (const k of ['bg', 'pieces', 'live']) ctx[k].setTransform(dpr, 0, 0, dpr, 0, 0);
      bitmap.width = bg.width; bitmap.height = bg.height;
    },
    /** Remember the painted background (device pixels) for the dewdrop's refraction. */
    snapshot() {
      const g = bitmap.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, bitmap.width, bitmap.height);
      g.drawImage(bg, 0, 0);
    },
    setForeground(canvas) {
      fg.width = canvas ? canvas.width : 2;
      fg.height = canvas ? canvas.height : 2;
      const g = fg.getContext('2d');
      g.clearRect(0, 0, fg.width, fg.height);
      if (canvas) g.drawImage(canvas, 0, 0);
    },
    destroy() { el.remove(); },
  };
  return stage;
}
