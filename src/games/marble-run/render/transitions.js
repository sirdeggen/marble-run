// Scene changes: a huge lit leaf sweeps across (700 ms); under reduced motion a 250 ms crossfade.
import { h } from '../ui/pods.js';
import { litLeaf } from './recipes.js';

export function createWipe(host) {
  const el = h('div', { class: 'wipe', 'aria-hidden': 'true' });
  const canvas = h('canvas');
  el.append(canvas);
  host.append(el);
  let drawnFor = '';
  function draw(W, H, dpr) {
    const key = `${W}x${H}`;
    if (key === drawnFor) return;
    drawnFor = key;
    const cw = W * 2.8;
    const ch = H * 1.9;
    canvas.width = Math.round(cw * Math.min(dpr, 1));
    canvas.height = Math.round(ch * Math.min(dpr, 1));
    canvas.style.cssText = `position:absolute;left:${(W - cw) / 2}px;top:${(H - ch) / 2}px;width:${cw}px;height:${ch}px`;
    const g = canvas.getContext('2d');
    const s = Math.min(dpr, 1);
    g.scale(s, s);
    g.translate(cw / 2, ch / 2);
    litLeaf(g, { len: cw * 0.96, wid: ch * 0.9, seed: 4, deep: '#0A4A38', mid: '#1FA56B', lit: '#B8EC6A', light: -1, shadow: false, veins: 14, tip: 0.2 });
  }
  return {
    el,
    /** Cover, call mid() while covered, uncover. Returns when done via done(). */
    run({ W, H, dpr, reduced, mid, done }) {
      draw(W, H, dpr);
      el.style.display = 'block';
      el.style.pointerEvents = 'auto';
      const finish = () => { el.style.display = 'none'; done?.(); };
      if (reduced || !el.animate) {
        el.style.background = '#0A3B3A';
        canvas.style.display = 'none';
        const a = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 125, fill: 'forwards' });
        a.onfinish = () => { mid(); const b = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 125, fill: 'forwards' }); b.onfinish = finish; };
        return;
      }
      el.style.background = 'transparent';
      canvas.style.display = 'block';
      el.style.opacity = '1';
      const a = canvas.animate([{ transform: 'translate(-70%, 52%) rotate(-24deg)' }, { transform: 'translate(0, 0) rotate(-24deg)' }], { duration: 350, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
      a.onfinish = () => {
        mid();
        el.style.pointerEvents = 'none'; // the leaf is leaving: the new board takes touches already
        const b = canvas.animate([{ transform: 'translate(0, 0) rotate(-24deg)' }, { transform: 'translate(70%, -52%) rotate(-24deg)' }], { duration: 350, easing: 'cubic-bezier(.2,.4,.5,1)', fill: 'forwards' });
        b.onfinish = finish;
      };
    },
    destroy() { el.remove(); },
  };
}
