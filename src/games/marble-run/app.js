// The app: one stage, one scene at a time. Scenes are small modules that get the context G and return
// { name, paintBg(ctx, W, H, L), foreground(), update(dt), live(ctx, dt, t), resize(), destroy(), state() }.
import { hushPointers } from '../../press.js';
import { clampFrame } from '../../kit/motion.js';
import { createVoice } from '../../sound.js';
import { PUZZLES } from './data/puzzles.js';
import { LINES } from './data/lines.js';
import { layoutFor } from './layout.js';
import { createPause } from './rules.js';
import { createStore } from './save.js';
import { createSounds } from './sound.js';
import { paintForeground } from './render/scenes.js';
import { createStage } from './render/stage.js';
import { createWipe } from './render/transitions.js';
import { SCENES } from './scenes/index.js';
import { installTestHook } from './testhook.js';

export const PUZZLE_BY_ID = Object.fromEntries(PUZZLES.map((p) => [p.id, p]));

function readInsets() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.append(probe);
  const s = getComputedStyle(probe);
  const ins = { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 };
  probe.remove();
  return ins;
}

export function mountApp(root, { audio, onHome }) {
  const storage = {
    getItem: (k) => window.localStorage.getItem(k),
    setItem: (k, v) => window.localStorage.setItem(k, v),
    removeItem: (k) => window.localStorage.removeItem(k),
  };
  const store = createStore(storage);
  store.load();
  const stage = createStage(root);
  const wipe = createWipe(stage.el);
  const voice = createVoice({ audio, game: 'marble-run' });
  const sounds = createSounds(audio);
  sounds.mode = store.save.settings.voice;
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false, addEventListener() {}, removeEventListener() {} };

  const G = {
    root, stage, store, audio, voice, sounds, onHome,
    get save() { return store.save; },
    W: 0, H: 0, dpr: 1, ins: { top: 0, right: 0, bottom: 0, left: 0 }, L: null,
    reduced: mq.matches,
    time: 0,
    scene: null,
    pause: createPause(),
    sittingRests: 0,
    timers: [],
    gen: 0,
    line: '',
    lineWho: 'narrator',
    changing: false,
    lastTouch: { x: 0, y: 0, t: 0 },
    PUZZLE_BY_ID,
    layout(opts) { return layoutFor(G.W, G.H, G.ins, opts); },
    /** Run fn after ms of loop time (the loop pauses with a hidden page). Dropped when the scene changes. */
    later(ms, fn) { G.timers.push({ at: G.time + ms / 1000, fn, gen: G.gen }); },
    hush(ms = 250) { hushPointers(ms); },
    touchSave() { store.touch(); },
    speakEnabled() { return G.save.settings.voice === 'on'; },
    /** Show a line on the speech leaf (if the scene has one) and speak it. `key` is a line id or plain text. */
    say(key, { who, speak = true, text } = {}) {
      const def = LINES[key];
      const line = text ?? def?.text ?? key;
      const speaker = who ?? def?.who ?? 'narrator';
      G.line = line;
      G.lineWho = speaker;
      G.scene?.setLine?.(line);
      if (speak) G.speakLine(line, speaker);
    },
    speakLine(line, who = G.lineWho) {
      if (!line || !G.speakEnabled()) return;
      try {
        sounds.duck(true);
        const p = voice.speak(line, { who });
        Promise.resolve(p).then(() => sounds.duck(false), () => sounds.duck(false));
      } catch { sounds.duck(false); }
    },
    repeatLine() { G.speakLine(G.line); },
    setVoiceMode(mode) {
      G.save.settings.voice = mode;
      sounds.mode = mode;
      if (mode !== 'on') voice.cancel();
      if (mode === 'off') sounds.stopBed(); else sounds.startBed();
      G.touchSave();
    },
    /** Rebuild the background of the scene after a change in what it shows or in the viewport. */
    paintBg() {
      const sc = G.scene;
      if (!sc || !G.W) return;
      const g = stage.ctx.bg;
      g.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      g.clearRect(0, 0, G.W, G.H);
      sc.paintBg?.(g, G.W, G.H, G.L);
      stage.snapshot();
      const fg = sc.foreground?.(G.W, G.H);
      stage.setForeground(fg ? paintForeground(G.W, G.H, fg) : null);
      stage.fg.style.display = fg ? 'block' : 'none';
    },
    markPieces() { if (G.scene) G.scene.dirtyPieces = true; },
    /** Change scene with the leaf wipe (the first scene appears at once). */
    go(name, args = {}, { instant = false } = {}) {
      if (G.changing) return;
      const swap = () => {
        G.gen += 1;
        G.timers = [];
        G.scene?.destroy?.();
        // nothing of the old scene may stay on the pieces layer
        const pc = stage.ctx.pieces;
        pc.setTransform(1, 0, 0, 1, 0, 0);
        pc.clearRect(0, 0, stage.pieces.width, stage.pieces.height);
        stage.ui.replaceChildren();
        stage.input.replaceChildren();
        stage.input.onpointerdown = null;
        G.line = '';
        voice.cancel?.();
        G.scene = SCENES[name](G, args);
        G.scene.name = name;
        G.scene.dirtyPieces = true;
        G.L = G.scene.layout ? G.scene.layout() : G.layout();
        G.paintBg();
        G.hush(300);
        const reduce = G.reduced;
        stage.ui.classList.toggle('calm', reduce);
        G.scene.start?.();
        G.uncovering = true;
      };
      if (instant || !G.scene || !G.W) { swap(); return; }
      G.changing = true;
      G.sounds.wipe();
      G.hush(900);
      wipe.run({ W: G.W, H: G.H, dpr: G.dpr, reduced: G.reduced, mid: swap, done: () => { G.changing = false; G.uncovering = false; } });
    },
    exit() { store.flush(); onHome?.(); },
  };

  function resize() {
    const W = Math.max(320, window.innerWidth || root.clientWidth || 1024);
    const H = Math.max(320, window.innerHeight || root.clientHeight || 768);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    G.ins = readInsets();
    G.W = W; G.H = H; G.dpr = dpr;
    stage.resize(W, H, dpr);
    stage.el.classList.toggle('phone', Math.min(W, H) < 600);
    if (G.scene) {
      G.L = G.scene.layout ? G.scene.layout() : G.layout();
      G.paintBg();
      G.scene.resize?.();
      G.scene.dirtyPieces = true;
    }
  }

  let raf = 0;
  let last = 0;
  let toggle = false;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    const dt = clampFrame(ts - last) / 1000;
    last = ts;
    G.time += dt;
    if (G.timers.length) {
      const due = G.timers.filter((t) => t.at <= G.time);
      if (due.length) { G.timers = G.timers.filter((t) => t.at > G.time); for (const t of due) if (t.gen === G.gen) t.fn(); }
    }
    const sc = G.scene;
    if (!sc) return;
    sc.update?.(dt);
    toggle = !toggle;
    if (!sc.busy && toggle) return; // idle scenes draw at 30 fps
    const g = stage.ctx.live;
    g.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    g.clearRect(0, 0, G.W, G.H);
    sc.live?.(g, dt, G.time);
    if (sc.dirtyPieces && sc.paintPieces) {
      sc.dirtyPieces = false;
      const p = stage.ctx.pieces;
      p.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      p.clearRect(0, 0, G.W, G.H);
      sc.paintPieces(p);
    }
  }
  function start() { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); }
  const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); store.flush(); sounds.slide(0); } else start(); };
  const onHide = () => store.flush();
  const onMq = (e) => { G.reduced = e.matches; };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);
  mq.addEventListener?.('change', onMq);
  const track = (e) => { G.lastTouch = { x: e.clientX, y: e.clientY, t: G.time }; };
  window.addEventListener('pointermove', track, { passive: true });
  window.addEventListener('pointerdown', track, { passive: true, capture: true });
  // the first tap lets the ambient bed begin (never before a finger)
  const first = () => { if (G.save.settings.voice !== 'off') sounds.startBed(); window.removeEventListener('pointerdown', first, true); };
  window.addEventListener('pointerdown', first, true);

  resize();
  document.fonts?.load?.("800 40px Grandstander").catch(() => {});
  G.go('title', {}, { instant: true });
  start();
  const hook = installTestHook(G);

  return function destroy() {
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('resize', resize);
    window.removeEventListener('orientationchange', resize);
    window.removeEventListener('pointermove', track);
    window.removeEventListener('pointerdown', track, true);
    window.removeEventListener('pointerdown', first, true);
    mq.removeEventListener?.('change', onMq);
    G.scene?.destroy?.();
    sounds.slide(0);
    sounds.stopBed();
    voice.cancel?.();
    store.flush();
    hook.remove();
    wipe.destroy();
    stage.destroy();
  };
}
