// Small motion helpers for a 60fps toy on an older iPad.
// A hitch must not throw a piece across the screen, so frames are capped.
// Pass your own `raf` in tests. Nothing here starts a loop until `loop` is called.

/** One frame at 60fps, in milliseconds. */
export const FRAME_MS = 1000 / 60;

/** Longest step we will honor. Two dropped frames, then we catch up slowly. */
export const MAX_FRAME_MS = 1000 / 30;

/** A usable frame length. Negative, NaN, and long pauses become a short step. */
export function clampFrame(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(ms, MAX_FRAME_MS);
}

export const ease = {
  linear(t) {
    return t;
  },
  /** Gentle start and end. The default for pieces that settle. */
  smooth(t) {
    const x = clamp01(t);
    return x * x * (3 - 2 * x);
  },
  outCubic(t) {
    const x = 1 - clamp01(t);
    return 1 - x * x * x;
  },
  inOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
  },
  /** A little overshoot, small enough for a wooden block and not a cartoon bounce. */
  outBack(t) {
    const x = clamp01(t);
    const c = 1.15;
    const s = x - 1;
    return 1 + (c + 1) * s * s * s + c * s * s;
  },
};

function clamp01(t) {
  if (!Number.isFinite(t)) return 0;
  if (t < 0) return 0;
  if (t > 1) return 1;
  return t;
}

/** Frame-rate independent glide. `rate` is how quickly it covers the gap (per second). */
export function approach(current, target, rate, dtMs) {
  const dt = clampFrame(dtMs) / 1000;
  if (!(rate > 0) || dt === 0) return current;
  const k = 1 - Math.exp(-rate * dt);
  return current + (target - current) * k;
}

export function lerp(from, to, t) {
  return from + (to - from) * clamp01(t);
}

/**
 * Move a number from `from` to `to`. `onUpdate(value)` each frame.
 * Resolves when it finishes. `cancel` stops it and the promise stays pending
 * only until `stop()` — stop resolves nothing extra; the promise resolves on finish
 * or rejects never. `stop()` resolves the promise with the latest value so a game
 * never waits on a tween that was cancelled.
 */
export function tween({
  from = 0,
  to = 1,
  duration = 400,
  ease: easeFn = ease.smooth,
  onUpdate = () => {},
  now = () => (globalThis.performance?.now?.() ?? Date.now()),
  raf = globalThis.requestAnimationFrame?.bind(globalThis),
  cancel: cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis),
} = {}) {
  const span = Math.max(1, duration);
  let stopped = false;
  let latest = from;
  let frame = 0;
  let resolveDone = () => {};
  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });
  const finish = () => {
    if (stopped) return;
    stopped = true;
    if (frame && cancelFrame) cancelFrame(frame);
    resolveDone(latest);
  };
  if (typeof raf !== 'function') {
    latest = to;
    try {
      onUpdate(to);
    } catch {
      // A picture failing must not trap the tween.
    }
    finish();
    return { stop: finish, done };
  }
  const start = now();
  const tick = () => {
    if (stopped) return;
    const t = clamp01((now() - start) / span);
    latest = lerp(from, to, easeFn(t));
    try {
      onUpdate(latest);
    } catch {
      finish();
      return;
    }
    if (t >= 1) {
      latest = to;
      finish();
      return;
    }
    frame = raf(tick);
  };
  frame = raf(tick);
  return { stop: finish, done };
}

/**
 * One animation loop. `onFrame(dtMs, time)` gets a capped step.
 * Returns `stop`. If there is no `requestAnimationFrame`, `stop` is a no-op
 * and no frame runs (tests pass their own `raf`).
 */
export function loop(onFrame, {
  raf = globalThis.requestAnimationFrame?.bind(globalThis),
  cancel: cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis),
  now = () => (globalThis.performance?.now?.() ?? Date.now()),
} = {}) {
  if (typeof raf !== 'function' || typeof onFrame !== 'function') return () => {};
  let stopped = false;
  let last = now();
  let frame = 0;
  const tick = (stamp) => {
    if (stopped) return;
    const time = typeof stamp === 'number' ? stamp : now();
    const dt = clampFrame(time - last);
    last = time;
    try {
      onFrame(dt, time);
    } catch {
      stopped = true;
      if (cancelFrame) cancelFrame(frame);
      return;
    }
    frame = raf(tick);
  };
  frame = raf(tick);
  return () => {
    stopped = true;
    if (cancelFrame) cancelFrame(frame);
  };
}
