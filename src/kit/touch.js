// Touch helpers for small fingers. A five-year-old's tap is bigger and less
// precise than the 44px adult guide, so controls grow to FINGER and hits
// forgive a little slop. Pointer events, so a second finger can hold another
// control at the same time.

/** Minimum control, in CSS pixels. */
export const FINGER = 68;

/** Extra pixels a near-miss still counts. */
export const SLOP = 18;

export function fingerSize(px = FINGER) {
  const n = Number(px);
  if (!Number.isFinite(n)) return FINGER;
  return Math.max(FINGER, n);
}

/** A point from a pointer, touch, or mouse event. */
export function pointFrom(event) {
  const touch = event?.changedTouches?.[0] || event?.touches?.[0];
  const src = touch || event || {};
  const x = Number(src.clientX);
  const y = Number(src.clientY);
  return {
    x: Number.isFinite(x) ? x : 0,
    y: Number.isFinite(y) ? y : 0,
    id: src.pointerId ?? src.identifier ?? 0,
  };
}

/** True when (x, y) is inside bounds, or within `slop` pixels of it. */
export function hits(bounds, x, y, slop = SLOP) {
  if (!bounds) return false;
  const pad = Number.isFinite(slop) ? slop : SLOP;
  return x >= bounds.left - pad
    && x <= bounds.right + pad
    && y >= bounds.top - pad
    && y <= bounds.bottom + pad;
}

/** Give an element a finger-sized minimum box without changing its layout otherwise. */
export function sizeForFingers(el, px = FINGER) {
  if (!el?.style) return el;
  const size = `${fingerSize(px)}px`;
  el.style.minWidth = size;
  el.style.minHeight = size;
  el.style.touchAction = 'none';
  return el;
}

/**
 * Follow one finger on `el`. `onStart`, `onMove`, `onEnd(point, { moved })`.
 * Movement inside `slop` pixels does not count as a drag, so a tap stays a tap.
 * Returns `unbind`.
 */
export function trackDrag(el, { onStart, onMove, onEnd, slop = 8 } = {}) {
  if (!el?.addEventListener) return () => {};
  sizeForFingers(el);
  let active = null;
  let origin = null;
  const down = (event) => {
    if (active != null) return;
    const point = pointFrom(event);
    active = point.id;
    origin = point;
    try {
      el.setPointerCapture?.(point.id);
    } catch {
      // Mouse events have nothing to capture.
    }
    onStart?.(point, event);
  };
  const move = (event) => {
    if (active == null || !origin) return;
    const point = pointFrom(event);
    if (point.id !== active) return;
    if (Math.hypot(point.x - origin.x, point.y - origin.y) < slop) return;
    onMove?.(point, event);
  };
  const up = (event) => {
    if (active == null || !origin) return;
    const point = pointFrom(event);
    if (point.id !== active) return;
    const moved = Math.hypot(point.x - origin.x, point.y - origin.y) >= slop;
    active = null;
    origin = null;
    try {
      el.releasePointerCapture?.(point.id);
    } catch {
      // Already released.
    }
    onEnd?.(point, { moved }, event);
  };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  return () => {
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
  };
}
