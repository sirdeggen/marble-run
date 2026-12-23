// Water, glass and leaves (docs/DESIGN.md section 7). Quiet, short, all pitched sounds in D major pentatonic.
// createSounds(audio, voice) returns the named cues. Silent mode makes every cue a no-op.
import { withMix } from '../../sound.js';

const D5 = 587.33; const E5 = 659.25; const FS5 = 739.99; const A5 = 880; const B5 = 987.77;
const PENTA = [D5, E5, FS5, A5, B5, D5 * 2, E5 * 2, FS5 * 2];
const MAX_GAIN = 0.05;

export function createSounds(audio, { now = () => (globalThis.performance ? performance.now() : Date.now()), random = Math.random } = {}) {
  let mode = 'on'; // 'on' | 'sound' (voice off) | 'off' (silent)
  const last = new Map();
  const allow = (key, ms) => {
    const t = now();
    if (t - (last.get(key) ?? -1e9) < ms) return false;
    last.set(key, t);
    return true;
  };
  const tone = (o) => { if (mode !== 'off') audio?.tone?.({ ...o, gain: Math.min(MAX_GAIN, o.gain ?? 0.02) }); };
  const whoosh = (g) => { if (mode !== 'off') audio?.whoosh?.(Math.min(MAX_GAIN, g)); };
  const cue = (key, ms, fn) => (...args) => { if (mode === 'off' || !allow(key, ms)) return; try { fn(...args); } catch { /* a sound never breaks a tap */ } };

  // the ambient bed: two slow pads, filtered air, per hour; ducks under speech
  let bed = null;
  let bedHour = 'dawn';
  const BED = { dawn: [146.83, 220], morning: [196, 293.66], noon: [220, 329.63], afternoon: [185, 277.18], dusk1: [73.42, 146.83], dusk2: [73.42, 146.83], night: [73.42, 110], rain: [130.81, 196] };
  function startBed() {
    if (mode === 'off' || bed) return;
    bed = { ready: false };
    withMix(audio, (ctx, dest) => {
      const out = ctx.createGain();
      out.gain.value = 0.0001;
      out.connect(dest);
      const mk = (f, g) => {
        const o = ctx.createOscillator();
        const a = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        a.gain.value = g;
        const lfo = ctx.createOscillator();
        const lg = ctx.createGain();
        lfo.frequency.value = 0.07;
        lg.gain.value = g * 0.5;
        lfo.connect(lg);
        lg.connect(a.gain);
        o.connect(a);
        a.connect(out);
        o.start();
        lfo.start();
        return o;
      };
      const [r, f5] = BED[bedHour];
      const o1 = mk(r, 0.008);
      const o2 = mk(f5, 0.008);
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = (random() * 2 - 1) * 0.5;
      const n = ctx.createBufferSource();
      n.buffer = buf;
      n.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      const ng = ctx.createGain();
      ng.gain.value = 0.006;
      n.connect(lp);
      lp.connect(ng);
      ng.connect(out);
      n.start();
      out.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
      bed = { ready: true, ctx, out, o1, o2, nextPulse: 0 };
    });
  }
  function setBedHour(h) {
    bedHour = BED[h] ? h : 'dawn';
    if (!bed?.ready) return;
    const [r, f5] = BED[bedHour];
    const t = bed.ctx.currentTime;
    bed.o1.frequency.setTargetAtTime(r, t, 0.5);
    bed.o2.frequency.setTargetAtTime(f5, t, 0.5);
  }
  function duck(on) {
    if (!bed?.ready) return;
    bed.out.gain.setTargetAtTime(on ? 0.4 : 1, bed.ctx.currentTime, on ? 0.06 : 0.4);
  }
  function stopBed() {
    if (!bed?.ready) { bed = null; return; }
    const b = bed;
    bed = null;
    b.out.gain.setTargetAtTime(0.0001, b.ctx.currentTime, 0.3);
    b.o1.stop(b.ctx.currentTime + 1.5);
    b.o2.stop(b.ctx.currentTime + 1.5);
  }

  // one soft sliding voice that follows the fastest drop
  let slideNode = null;
  function slide(speed) {
    if (mode === 'off') return;
    if (!slideNode && speed > 1) {
      slideNode = { ready: false };
      withMix(audio, (ctx, dest) => {
        const len = Math.floor(ctx.sampleRate);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i += 1) d[i] = random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2600;
        bp.Q.value = 2;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(bp);
        bp.connect(g);
        g.connect(dest);
        src.start();
        slideNode = { ready: true, g, ctx, src };
      });
    }
    if (slideNode?.ready) slideNode.g.gain.setTargetAtTime(speed > 1 ? Math.min(MAX_GAIN, 0.004 * speed) : 0, slideNode.ctx.currentTime, 0.06);
  }

  let swell = null;
  const sounds = {
    get mode() { return mode; },
    set mode(m) { mode = m; if (m === 'off') { stopBed(); slide(0); } },
    allow,
    press: cue('press', 60, () => { tone({ freq: 320, dur: 0.06, type: 'triangle', gain: 0.03, slideTo: 240 }); whoosh(0.02); }),
    place: cue('place', 80, () => { tone({ freq: 330, dur: 0.07, type: 'triangle', gain: 0.03, slideTo: 220 }); tone({ freq: 660, dur: 0.08, type: 'sine', gain: 0.022, delay: 0.02 }); }),
    turn: cue('turn', 40, (step = 0) => tone({ freq: 740 + 22 * (step + 4), dur: 0.03, type: 'sine', gain: 0.014 })),
    lift: cue('lift', 80, () => tone({ freq: 420, dur: 0.07, type: 'sine', gain: 0.02, slideTo: 300 })),
    undo: cue('undo', 80, () => { tone({ freq: 660, dur: 0.06, type: 'sine', gain: 0.02 }); tone({ freq: 550, dur: 0.08, type: 'sine', gain: 0.02, delay: 0.06 }); }),
    nudge: cue('nudge', 100, () => tone({ freq: 240, dur: 0.05, type: 'triangle', gain: 0.02 })),
    swell: cue('swell', 500, () => {
      withMix(audio, (ctx, dest, time) => {
        const o = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine'; o2.type = 'sine';
        o.frequency.setValueAtTime(300, time);
        o.frequency.exponentialRampToValueAtTime(520, time + 1.6);
        o2.frequency.setValueAtTime(603, time);
        o2.frequency.exponentialRampToValueAtTime(1045, time + 1.6);
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(0.014, time + 1.55);
        g.gain.linearRampToValueAtTime(0.0001, time + 1.68);
        o.connect(g); o2.connect(g); g.connect(dest);
        o.start(time); o2.start(time); o.stop(time + 1.7); o2.stop(time + 1.7);
        o.onended = () => { o.onended = null; try { o.disconnect(); o2.disconnect(); g.disconnect(); } catch { /* gone */ } if (swell?.o === o) swell = null; };
        swell = { o, o2, g, ctx };
      });
    }),
    stopSwell() {
      if (!swell) return;
      try {
        const t = swell.ctx.currentTime;
        swell.g.gain.cancelScheduledValues(t); swell.g.gain.setTargetAtTime(0.0001, t, 0.03);
        swell.o.stop(t + 0.2); swell.o2.stop(t + 0.2); // end the oscillators with the swell, not 1.7 s later
      } catch { /* already over */ }
      swell = null;
    },
    fall: cue('fall', 100, () => tone({ freq: 1175, dur: 0.08, type: 'sine', gain: 0.04, slideTo: 780 })),
    hit: (mat, speed, owner = '') => {
      if (mode === 'off' || speed < 1 || !allow(`hit-${owner}`, 80)) return;
      const g = (a) => a + 0.004 * speed;
      if (mat === 'leaf') tone({ freq: 520, dur: 0.04, type: 'triangle', gain: g(0.01), slideTo: 400 });
      else if (mat === 'moss') { whoosh(0.012); tone({ freq: 180, dur: 0.06, type: 'sine', gain: 0.014 }); }
      else if (mat === 'wood') tone({ freq: 260, dur: 0.04, type: 'triangle', gain: 0.016 });
      else if (mat === 'stone') tone({ freq: 700, dur: 0.03, type: 'sine', gain: 0.014 });
      else if (mat === 'cap') tone({ freq: 300, dur: 0.12, type: 'sine', gain: 0.035, slideTo: 620 });
    },
    slide,
    merge: cue('merge', 200, () => { tone({ freq: 440, dur: 0.18, type: 'sine', gain: 0.04, slideTo: 880 }); tone({ freq: 1320, dur: 0.1, type: 'sine', gain: 0.015, delay: 0.05 }); }),
    drink: cue('drink', 200, () => { [D5, FS5, A5].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'sine', gain: 0.045, delay: i * 0.09 })); tone({ freq: 1568, dur: 0.3, type: 'sine', gain: 0.015, delay: 0.24 }); }),
    splash: cue('splash', 200, () => { whoosh(0.05); tone({ freq: 880, dur: 0.1, type: 'sine', gain: 0.025, slideTo: 300 }); }),
    soak: cue('soak', 300, () => tone({ freq: 400, dur: 0.35, type: 'sine', gain: 0.012, slideTo: 200 })),
    bloom: cue('bloom', 500, () => {
      [D5, E5, FS5, A5, B5].forEach((f, i) => { tone({ freq: f, dur: 0.3, type: 'triangle', gain: 0.03, delay: i * 0.175 }); tone({ freq: f * 2, dur: 0.25, type: 'sine', gain: 0.01, delay: i * 0.175 }); });
      withMix(audio, (ctx, dest, time) => {
        const g = ctx.createGain();
        const a = ctx.createOscillator(); const b = ctx.createOscillator();
        a.frequency.value = 293.7; b.frequency.value = 440;
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(0.02, time + 0.8);
        g.gain.linearRampToValueAtTime(0.0001, time + 1.4);
        a.connect(g); b.connect(g); g.connect(dest);
        a.start(time); b.start(time); a.stop(time + 1.5); b.stop(time + 1.5);
      });
    }),
    mend: cue('mend', 300, () => { tone({ freq: 988, dur: 0.25, type: 'sine', gain: 0.02 }); tone({ freq: 1319, dur: 0.3, type: 'sine', gain: 0.015, delay: 0.1 }); }),
    tip: cue('tip', 200, () => tone({ freq: 150, dur: 0.12, type: 'triangle', gain: 0.03, slideTo: 108 })),
    throw: cue('throw', 200, () => tone({ freq: 300, dur: 0.25, type: 'sine', gain: 0.02, slideTo: 900 })),
    wheel: cue('wheel', 350, () => tone({ freq: 220, dur: 0.03, type: 'sine', gain: 0.012 })),
    kree: cue('kree', 300, (big = false) => {
      const once = (d) => { tone({ freq: 900, dur: 0.08, type: 'sine', gain: 0.03, slideTo: 1300, delay: d }); tone({ freq: 1300, dur: 0.1, type: 'sine', gain: 0.03, slideTo: 900, delay: d + 0.09 }); };
      once(0);
      if (big) once(0.3);
    }),
    hint: cue('hint', 300, () => tone({ freq: 1318.5, dur: 0.4, type: 'sine', gain: 0.02 })),
    firefly: cue('firefly', 200, (hit) => { if (hit) tone({ freq: 1975, dur: 0.2, type: 'sine', gain: 0.02 }); else tone({ freq: 1568, dur: 0.15, type: 'sine', gain: 0.014, slideTo: 1975 }); }),
    sign: cue('sign', 500, () => { tone({ freq: 293.66, dur: 0.8, type: 'sine', gain: 0.03 }); tone({ freq: 440, dur: 0.8, type: 'sine', gain: 0.026, delay: 0.25 }); }),
    wipe: cue('wipe', 300, () => whoosh(0.05)),
    plink: cue('plink', 150, () => tone({ freq: PENTA[Math.floor(random() * PENTA.length)], dur: 0.12, type: 'sine', gain: 0.008 })),
    startBed, setBedHour, duck, stopBed,
    /** Called every frame at night and in rain: the frog and cricket pulses. */
    ambientTick(dt, hour) {
      if (!bed?.ready || mode === 'off') return;
      bed.nextPulse -= dt;
      if (bed.nextPulse > 0) return;
      if (hour === 'rain') { sounds.plink(); bed.nextPulse = 0.6 + random() * 1.2; return; }
      if (hour === 'dusk1' || hour === 'dusk2' || hour === 'night') {
        if (random() > 0.5) tone({ freq: 500, dur: 0.08, type: 'sine', gain: 0.006, slideTo: 420 });
        else for (let i = 0; i < 8; i += 1) tone({ freq: 4200, dur: 0.02, type: 'sine', gain: 0.003, delay: i * 0.05 });
        bed.nextPulse = 1.5 + random() * 2;
      } else bed.nextPulse = 5;
    },
  };
  return sounds;
}
