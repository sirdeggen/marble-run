// The Forest: the picture of what she has woken. It is also the resting scene (rest) and the puzzle picker (pick).
import { CHAPTERS, PUZZLE_LINES } from '../data/story.js';
import { PUZZLES } from '../data/puzzles.js';
import { SPECIES, SPECIES_IDS, PUZZLE_OF, noteOf } from '../data/species.js';
import { Audrey, Pip } from '../render/characters.js';
import { HOURS } from '../render/palette.js';
import { STEM, plantSprite } from '../render/plants.js';
import { TAU, blurred, clamp, drawSoft, mix, mossBranch, rng } from '../render/recipes.js';
import { finish, paintWorld, scaleOf } from '../render/scenes.js';
import { drawVisitor } from '../render/visitors.js';
import { met } from '../rules.js';
import { icon } from '../ui/icons.js';
import { h, place, pod, speechLeaf } from '../ui/pods.js';
import { isCurled } from '../rules.js';

const HOUR_OF_CHAPTER = ['dawn', 'morning', 'noon', 'afternoon', 'dusk1'];

function frame(G) {
  const portrait = G.H >= G.W;
  return { portrait, fw: portrait ? 75 : 100, fh: portrait ? 100 : 75 };
}
/** The foot of a species in screen px, and the height of the plant in px. */
export function footOf(G, id) {
  const sp = SPECIES[id];
  const f = frame(G);
  const [ax, ay, size] = f.portrait ? sp.port : sp.land;
  return { x: (ax / f.fw) * G.W, y: (ay / f.fh) * G.H, size: size * G.H };
}
function plantParams(id, size) {
  const stemU = STEM[id] || 2;
  const w = size / (stemU + 4.2);
  return { w, stem: stemU * w };
}

function wokenIds(save) {
  const out = new Set();
  for (const p of PUZZLES) if (save.woken[p.id]) for (const t of p.targets) out.add(t.id);
  return out;
}

function kapokTree(ctx, W, H, hr) {
  const portrait = H >= W;
  const cx = W * (portrait ? 0.5 : 0.5);
  const gy = H * (portrait ? 0.8 : 0.78);
  const tw = W * (portrait ? 0.12 : 0.07);
  ctx.save();
  const g = ctx.createLinearGradient(cx - tw * 2, 0, cx + tw * 2, 0);
  g.addColorStop(0, mix('#8E8F7E', hr.sky[2], 0.3)); g.addColorStop(0.5, mix('#D8D6C2', hr.sky[2], 0.15)); g.addColorStop(1, mix('#797A68', hr.sky[2], 0.3));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - tw * 0.6, -20);
  ctx.bezierCurveTo(cx - tw * 0.5, gy * 0.5, cx - tw * 1.2, gy * 0.85, cx - tw * 3.4, gy + 18);
  ctx.lineTo(cx + tw * 3.4, gy + 18);
  ctx.bezierCurveTo(cx + tw * 1.2, gy * 0.85, cx + tw * 0.5, gy * 0.5, cx + tw * 0.6, -20);
  ctx.closePath();
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(40,50,40,.25)'; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i += 1) { ctx.beginPath(); ctx.moveTo(cx + i * tw * 0.18, 0); ctx.bezierCurveTo(cx + i * tw * 0.3, gy * 0.5, cx + i * tw * 0.7, gy * 0.8, cx + i * tw * 1.1, gy + 10); ctx.stroke(); }
  ctx.fillStyle = 'rgba(70,60,50,.45)';
  const r = rng(3);
  for (let i = 0; i < 18; i += 1) { const y = r() * gy * 0.85; const w = tw * (0.5 + y / gy * 1.2); const x = cx + (r() - 0.5) * w * 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 3); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // the crown reaches off the top: pink-white blossoms among the highest leaves
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const x = cx + Math.cos(a) * W * (portrait ? 0.3 : 0.2) * (0.5 + (i % 3) * 0.3);
    const y = H * 0.06 + Math.sin(a) * H * 0.07 + (i % 3) * 14;
    ctx.save(); ctx.translate(x, y);
    for (let p = 0; p < 5; p += 1) { ctx.save(); ctx.rotate((p / 5) * TAU); const gr = ctx.createLinearGradient(0, 0, 26, 0); gr.addColorStop(0, '#F7C6D6'); gr.addColorStop(1, '#FFF3F6'); ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(14, 0, 14, 7, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#F4D06A'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

export function paintForest(ctx, W, H, G, o) {
  const woken = o.dry ? new Set() : wokenIds(G.save);
  const hourKey = o.hour || 'morning';
  const hr = HOURS[hourKey];
  const S = scaleOf(W, H);
  const portrait = H >= W;
  const dryness = 1 - Math.min(1, woken.size / 12);
  paintWorld(ctx, W, H, { hour: hourKey, flavor: 3, seed: 91, sunX: W * 0.8, sunY: -H * 0.05 });
  if (woken.has('great-kapok')) kapokTree(ctx, W, H, hr);
  // mid-band branches that carry the epiphytes
  const bands = portrait ? [0.485, 0.6] : [0.405, 0.55, 0.65];
  bands.forEach((by, k) => mossBranch(ctx, k % 2 ? -20 : -40, H * by + (k % 2 ? 6 : -4), W * (k % 2 ? 0.98 : 0.92), H * by + (k % 2 ? -8 : 10), 20 * S, 4 + k));
  // the forest floor
  const gy = H * (portrait ? 0.79 : 0.76);
  const g = ctx.createLinearGradient(0, gy, 0, H);
  const dry = (a, b) => mix(a, b, dryness * 0.9);
  g.addColorStop(0, dry('#6FB84A', '#8A7A4A')); g.addColorStop(0.18, dry('#3C7A34', '#6A5236')); g.addColorStop(1, dry('#10261C', '#241810'));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, gy);
  for (let x = 0; x <= W; x += 14) ctx.lineTo(x, gy + Math.sin(x * 0.011 + 1) * 14 * S + Math.sin(x * 0.04) * 3);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  if (dryness > 0.2) { ctx.save(); ctx.globalAlpha = dryness; ctx.strokeStyle = 'rgba(25,14,8,.55)'; ctx.lineWidth = 1.5; const r = rng(7); for (let i = 0; i < 90 * dryness; i += 1) { let x = r() * W; let y = gy + 20 + r() * (H - gy - 20); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k += 1) { x += (r() - 0.5) * 44; y += (r() - 0.2) * 20; ctx.lineTo(x, y); } ctx.stroke(); } ctx.restore(); }
  // the trickle across the bottom right
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(190,245,245,.35)'; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.moveTo(W * 0.55, H); ctx.bezierCurveTo(W * 0.7, H * 0.92, W * 0.85, H * 0.9, W, H * 0.84); ctx.stroke(); ctx.restore();
  // hollows: a patch of dry, cracked earth with a small dark seed in it (no number, no lock)
  for (const id of SPECIES_IDS) {
    if (woken.has(id) || id === 'great-kapok') continue;
    const f = footOf(G, id);
    ctx.save(); ctx.translate(f.x, f.y);
    const R = 34 * S;
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, '#C9A877'); gr.addColorStop(0.7, '#A8855A'); gr.addColorStop(1, 'rgba(120,90,60,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, R, R * 0.36, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,18,.55)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const cr = rng(Math.round(f.x * 7 + f.y));
    for (let k = 0; k < 7; k += 1) {
      let x = (cr() - 0.5) * R * 1.4; let y = (cr() - 0.5) * R * 0.4;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 0; j < 3; j += 1) { x += (cr() - 0.5) * 12 * S; y += (cr() - 0.5) * 5 * S; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.fillStyle = '#2B1C12'; ctx.beginPath(); ctx.ellipse(0, -1 * S, 5.5 * S, 3.4 * S, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(-1.8 * S, -2.2 * S, 2 * S, 0.9 * S, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  finish(ctx, W, H, hr);
}

export function createForest(G, { mode: mode0, chapter, next, ending }) {
  let mode = mode0;
  const save = G.save;
  const ui = G.stage.ui;
  const audrey = new Audrey();
  const pip = new Pip();
  audrey.set('listening');
  const speech = speechLeaf(() => G.repeatLine());
  const pause = mode === 'rest' ? G.pause.rest() : false;
  const hourKey = mode === 'rest' && chapter ? (ending ? 'morning' : HOUR_OF_CHAPTER[Math.min(4, chapter - 1)]) : 'morning';
  const hourForest = hourKey === 'dusk1' ? 'afternoon' : hourKey;
  const woken = wokenIds(save);
  const visitors = [...woken].map((id, i) => ({ id, ph: i * 1.3 }));
  const rain = Array.from({ length: 60 }, (_, k) => ({ x: ((k * 97) % 1000) / 1000, y: ((k * 53) % 1000) / 1000, v: 0.8 + (k % 5) * 0.1 }));
  const rainOn = () => save.story.ending && !save.settings.calm;
  let cardEl = null;
  let t0 = 0;
  const buttons = [];
  const add = (b) => { ui.append(b); buttons.push(b); return b; };

  const home = add(pod({ icon: 'home', label: 'Home', name: 'home', onPress: () => { G.sounds.press(); G.exit(); } }));
  const soundPod = add(pod({ icon: 'sound', label: 'Sound', name: 'sound', onPress: () => cycle() }));
  function cycle() {
    const order = ['on', 'sound', 'off'];
    const nxt = order[(order.indexOf(save.settings.voice) + 1) % 3];
    G.setVoiceMode(nxt); G.sounds.press(); syncSound();
  }
  function syncSound() {
    const m = save.settings.voice;
    soundPod.innerHTML = soundPod.innerHTML.replace(/<svg class="ico".*?<\/svg>/s, icon(m === 'on' ? 'sound' : m === 'sound' ? 'soundOnly' : 'silent', 40));
    soundPod.querySelector('.w').textContent = m === 'on' ? 'Voice' : m === 'sound' ? 'Sound' : 'Silent';
  }
  syncSound();
  let calmPod = null;
  if (save.story.ending) {
    calmPod = add(pod({ icon: 'bead', label: save.settings.calm ? 'Rain' : 'Calm', aria: save.settings.calm ? 'Let the rain fall' : 'Calm: stop the rain', name: 'calm', onPress: () => { save.settings.calm = !save.settings.calm; G.touchSave(); calmPod.querySelector('.w').textContent = save.settings.calm ? 'Rain' : 'Calm'; G.sounds.press(); G.sounds.setBedHour(rainOn() ? 'rain' : 'morning'); } }));
  }
  const stay = add(pod({ icon: 'eye', label: 'Stay and look', name: 'stay', big: true, onPress: () => { G.sounds.press(); mode = 'forest'; setup(); G.say('g-rest', { speak: false }); } }));
  const nextCh = add(pod({ icon: 'next', label: ending ? 'Puzzles' : 'Next chapter', name: 'next', big: true, onPress: () => { G.sounds.press(); if (ending) G.go('pick'); else G.go('play', { puzzleId: next }); } }));
  const freeP = add(pod({ icon: 'free', label: 'Free play', name: 'freePlay', big: true, onPress: () => { G.sounds.press(); G.go('free'); } }));
  const puzzlesP = add(pod({ icon: 'puzzles', label: 'Puzzles', name: 'puzzles', onPress: () => { G.sounds.press(); G.go('pick'); } }));
  const goOn = add(pod({ icon: 'next', label: 'Go on', name: 'continue', onPress: () => { G.sounds.press(); G.go('play', { puzzleId: save.story.puzzle }); } }));
  const freeS = add(pod({ icon: 'free', label: 'Free play', name: 'freePlay', onPress: () => { G.sounds.press(); G.go('free'); } }));
  const back = add(pod({ icon: 'back', label: 'Back', name: 'close', onPress: () => { G.sounds.press(); G.go('forest'); } }));
  ui.append(speech.el);
  const grid = h('div', { class: 'pickgrid hidden' });
  ui.append(grid);
  const slotsEl = h('div', { class: 'canopies' });
  ui.append(slotsEl);

  function setup() {
    const rest = mode === 'rest';
    const pick = mode === 'pick';
    stay.classList.toggle('hidden', !rest);
    nextCh.classList.toggle('hidden', !rest);
    freeP.classList.toggle('hidden', !rest);
    puzzlesP.classList.toggle('hidden', mode !== 'forest');
    goOn.classList.toggle('hidden', mode !== 'forest');
    freeS.classList.toggle('hidden', mode !== 'forest');
    back.classList.toggle('hidden', !pick);
    grid.classList.toggle('hidden', !pick);
    slotsEl.classList.toggle('hidden', pick);
    soundPod.classList.toggle('hidden', pick);
    speech.el.classList.toggle('hidden', pick);
    if (pick) buildGrid();
    buildSlots();
    layout();
    G.paintBg();
  }
  function buildGrid() {
    grid.replaceChildren();
    const list = met(save);
    list.forEach((p) => {
      const sp = SPECIES[PUZZLE_LINES[p.id].species];
      const cur = p.id === save.story.puzzle;
      const b = h('button', { type: 'button', class: `frame ${cur ? 'cur' : ''}`, 'aria-label': PUZZLE_LINES[p.id].name, 'data-id': p.id });
      const size = cur ? 112 : 96;
      const cv = document.createElement('canvas');
      cv.width = size * 2; cv.height = size * 2; cv.style.cssText = `width:${size}px;height:${size}px`;
      const c = cv.getContext('2d'); c.scale(2, 2);
      const k = !!save.woken[p.id] ? 1 : 0;
      const id = PUZZLE_LINES[p.id].species;
      const w = size * 0.26;
      const spr = plantSprite(id, w, k, { stem: w * 0.9, tender: false, dpr: 2 });
      c.save(); c.beginPath(); c.arc(size / 2, size / 2, size * 0.44, 0, TAU); c.clip();
      const bgc = c.createRadialGradient(size / 2, size * 0.4, 4, size / 2, size / 2, size * 0.5); bgc.addColorStop(0, '#2FA070'); bgc.addColorStop(1, '#0A3B3A'); c.fillStyle = bgc; c.fillRect(0, 0, size, size);
      c.drawImage(spr.canvas, size / 2 - spr.ox, size * 0.56 - spr.oy, spr.w, spr.h);
      c.restore();
      b.append(cv);
      b.style.width = b.style.height = `${size}px`;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); G.sounds.press(); G.go('play', { puzzleId: p.id }); });
      grid.append(h('div', { class: 'pcell' }, b, h('div', { class: 'plabel' }, PUZZLE_LINES[p.id].name)));
    });
  }
  function buildSlots() {
    slotsEl.replaceChildren();
    save.free.slots.forEach((s, i) => {
      if (!s || mode === 'pick') return;
      const b = h('button', { type: 'button', class: 'canopy', 'aria-label': `My canopy ${i + 1}`, 'data-i': i });
      b.innerHTML = icon('free', 40);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); G.sounds.press(); G.go('free', { slot: i }); });
      slotsEl.append(b);
    });
  }
  function layout() {
    const L = G.layout();
    const B = L.btn;
    const ins = G.ins;
    const portrait = L.portrait;
    place(home, { x: L.home.x, y: L.home.y, w: L.pw, h: B });
    const PW = L.pw;
    place(soundPod, { x: G.W - ins.right - 14 - PW, y: ins.top + 10, w: PW, h: B });
    if (calmPod) place(calmPod, { x: G.W - ins.right - 14 - 2 * PW - 10, y: ins.top + 10, w: PW, h: B });
    const sw = 112;
    const rowY = G.H - ins.bottom - 20 - sw;
    if (mode === 'rest') {
      const items = [stay, nextCh, freeP];
      if (portrait) items.forEach((b, i) => place(b, { x: (G.W - 3 * sw - 2 * 20) / 2 + i * (sw + 20), y: rowY, w: sw, h: sw }));
      else items.forEach((b, i) => place(b, { x: (G.W - 3 * sw - 2 * 24) / 2 + i * (sw + 24), y: rowY, w: sw, h: sw }));
      const topLeft = (calmPod ? G.W - ins.right - 14 - 2 * PW - 10 : G.W - ins.right - 14 - PW) - 12;
      const sx = portrait ? 14 : G.W * 0.14;
      place(speech.el, { x: sx, y: portrait ? ins.top + B + 18 : ins.top + 14, w: portrait ? G.W - 28 : Math.min(G.W * 0.68, topLeft - sx), h: L.phone ? 100 : 76 });
    } else if (mode === 'forest') {
      const row = [puzzlesP, goOn, freeS];
      row.forEach((b, i) => place(b, { x: G.W - ins.right - 14 - PW - i * (PW + 12), y: G.H - ins.bottom - 14 - B, w: PW, h: B }));
      place(speech.el, { x: portrait ? 14 : G.W * 0.14, y: ins.top + (portrait ? B + 18 : 14), w: portrait ? G.W - 28 : G.W * 0.58, h: L.phone ? 100 : 76 });
    } else {
      place(back, { x: G.W - ins.right - 14 - PW, y: G.H - ins.bottom - 14 - B, w: PW, h: B });
    }
    place(slotsEl, { x: G.W / 2 - 150, y: ins.top + (portrait ? B + 100 : 100), w: 300, h: 84 });
    slotsEl.style.display = 'flex';
    const cols = portrait ? 4 : 5;
    place(grid, { x: G.W * 0.08, y: ins.top + B + 30, w: G.W * 0.84, h: G.H - B - 140 - ins.top });
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    return L;
  }
  function showCard(id) {
    cardEl?.remove();
    const sp = SPECIES[id];
    const curl = isCurledAny(id);
    cardEl = h('div', { class: 'card forestcard' });
    const note = noteOf(id);
    cardEl.append(h('div', { class: 'name' }, sp.name), h('div', { class: 'note' }, note));
    const spk = h('button', { type: 'button', class: 'pod spkc', 'aria-label': 'Hear it' });
    spk.innerHTML = icon('speaker', 32);
    spk.addEventListener('pointerdown', (e) => { e.stopPropagation(); G.speakLine(note); });
    cardEl.append(spk);
    if (curl) {
      const pid = PUZZLE_OF[id];
      const g = pod({ icon: 'drop', label: 'Give it a gentle drop', name: 'gentle', onPress: () => { G.go('play', { puzzleId: pid }); } });
      g.classList.add('gentle');
      cardEl.append(g);
    }
    const f = footOf(G, id);
    const wcard = Math.min(G.W - 28, 440);
    place(cardEl, { x: clamp(f.x - wcard / 2, 14, G.W - wcard - 14), y: clamp(f.y - f.size - 120, 90, G.H - 260), w: wcard, h: curl ? 190 : 120 });
    cardEl.onpointerdown = (e) => e.stopPropagation();
    ui.append(cardEl);
    G.line = note;
    G.speakLine(note);
  }
  function isCurledAny(id) {
    const pid = PUZZLE_OF[id];
    return !!pid && isCurled(save, pid, id);
  }
  G.stage.input.onpointerdown = (e) => {
    if (mode === 'pick') return;
    cardEl?.remove(); cardEl = null;
    // a bloomed plant? the nearest foot within its size
    let best = null; let bd = 1e9;
    for (const id of SPECIES_IDS) {
      const f = footOf(G, id);
      const cx = f.x; const cy = f.y - f.size * (woken.has(id) ? 0.5 : 0.1);
      const d = Math.hypot(e.clientX - cx, e.clientY - cy);
      const reach = woken.has(id) ? Math.max(40, f.size * 0.45) : 40;
      if (d < reach && d < bd) { bd = d; best = id; }
    }
    if (!best) return;
    if (woken.has(best)) { showCard(best); pip.set('glad'); } else { pip.set('hop'); G.say('g-notyet'); }
  };

  const sprites = new Map();
  function spriteFor(id) {
    const f = footOf(G, id);
    const { w, stem } = plantParams(id, f.size);
    const key = `${id}|${Math.round(w)}`;
    if (!sprites.has(key)) sprites.set(key, plantSprite(id, w, 1, { stem, tender: false, dpr: G.dpr, crown: id === 'great-kapok' ? G.H * 0.7 : undefined }));
    return { s: sprites.get(key), w, stem, f };
  }
  const order = [...SPECIES_IDS].sort((a, b) => footOf(G, a).y - footOf(G, b).y);
  return {
    busy: true,
    layout,
    resize() { sprites.clear(); layout(); },
    paintBg: (ctx, W, H) => {
      paintForest(ctx, W, H, G, { hour: hourForest });
      if (mode === 'pick') { const small = blurred((g) => g.drawImage(ctx.canvas, 0, 0, W, H), W, H, 5); drawSoft(ctx, small, 0, 0, W, H); ctx.fillStyle = 'rgba(6,36,34,.5)'; ctx.fillRect(0, 0, W, H); }
    },
    foreground: () => ({ hour: hourForest, seed: 9, heavy: false }),
    live(ctx, dt, t) {
      t0 += dt;
      if (mode === 'pick') return;
      const S = scaleOf(G.W, G.H);
      for (const id of order) {
        if (!woken.has(id) || id === 'great-kapok') continue;
        const { s, f, stem } = spriteFor(id);
        const sway = G.reduced ? 0 : Math.sin(t * TAU * 0.3 + f.x) * 0.026;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(sway);
        ctx.drawImage(s.canvas, -s.ox, -stem - s.oy, s.w, s.h);
        ctx.restore();
        const v = visitors.find((q) => q.id === id);
        const sp = SPECIES[id];
        if (v) {
          const vs = (id === 'cecropia' ? 1.0 : 1.5) * S * (f.size / 140 + 0.4);
          const vx = f.x + Math.sin(t * 0.7 + v.ph) * 34 * S * (sp.visitor === 'bee' || sp.visitor === 'moth' || sp.visitor === 'morpho' || sp.visitor === 'hummingbird' ? 1.6 : 0.7);
          const vy = f.y - f.size * 0.75 + Math.cos(t * 0.9 + v.ph) * 12 * S;
          drawVisitor(ctx, sp.visitor, vx, vy, vs, t + v.ph);
        }
      }
      if (rainOn()) {
        ctx.save(); ctx.strokeStyle = 'rgba(210,235,245,.4)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
        for (const r of rain) { const y = ((r.y + t * 0.7 * r.v) % 1.1) * G.H; const x = (r.x * G.W + y * 0.12) % G.W; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 22 * S); ctx.stroke(); }
        ctx.restore();
      }
      audrey.update(dt, G.reduced); pip.update(dt, G.reduced);
      const L = G.L;
      const ax = mode === 'rest' || L.portrait ? G.W * (L.portrait ? 0.3 : 0.1) : G.W * 0.07;
      const ay = G.H * (L.portrait ? 0.93 : 0.9);
      audrey.draw(ctx, ax, ay, (G.H * 0.27) / 100);
      pip.draw(ctx, ax + 120 * S, ay, 1.6 * S);
    },
    start() {
      setup();
      G.sounds.setBedHour(rainOn() ? 'rain' : hourForest);
      if (G.save.settings.voice !== 'off') G.sounds.startBed();
      if (mode === 'rest') {
        if (pause) { pip.set('thinking'); G.say('g-pause'); }
        else if (ending) G.say('g-rest');
        else G.say(CHAPTERS[chapter - 1].close[0].id);
        if (pause) buttons.push(home);
      } else if (mode === 'forest') G.say('g-rest', { speak: false });
    },
    destroy() { G.stage.input.onpointerdown = null; cardEl?.remove(); },
    hookState: () => ({ buttons: {}, plants: [...woken].map((id) => { const f = footOf(G, id); return { id, x: f.x, y: f.y - f.size * 0.5 }; }) }),
    hookScene: () => mode,
    setLine: (l) => speech.set(l),
  };
}
