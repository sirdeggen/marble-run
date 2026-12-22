// Buttons act on pointerdown. The same tap still sends a click a moment later,
// to whatever is under the finger by then: the same button after a slow tap,
// Home under an overlay that just closed, or a button that just appeared.
// Clicks that close to a finger are swallowed. A click with no finger nearby
// (keyboard, switch control) still presses the button.
const GHOST_MS = 700;
// A button presses once in this window, so two fingers landing together, or a
// bouncy double tap on a toggle, count once. Buttons meant to be tapped again
// and again (Undo, arrows, Surprise me) pass { repeat: true } for a short one.
const LOCK_MS = 350;
const REPEAT_MS = 100;
let lastPointer = -Infinity;
let hushUntil = -Infinity;
let hush = null;
let watching = false;

function watchPointers() {
  if (watching || !globalThis.window) return;
  watching = true;
  const note = () => {
    lastPointer = performance.now();
  };
  // This is registered with the hub's first button, before any game listens,
  // so a hushed finger reaches nothing else. Its lift and click still count
  // as a finger nearby.
  const down = (event) => {
    note();
    // Judge a finger by when it landed: a busy frame can hold its event back.
    const stamp = event.timeStamp;
    const landed = stamp > 0 && stamp <= lastPointer ? stamp : lastPointer;
    if (landed < hushUntil) event.stopImmediatePropagation();
  };
  window.addEventListener('pointerdown', down, { capture: true, passive: true });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, note, { capture: true, passive: true });
  }
}

/**
 * New fingers do nothing until the screen that just opened has been showing
 * for `ms`. A screen that opens under a finger calls this, so the second tap
 * of a double tap does not also press whatever the new screen put under it.
 */
export function hushPointers(ms) {
  watchPointers();
  const token = {};
  hush = token;
  hushUntil = Infinity;
  const settle = () => {
    if (hush !== token) return;
    hush = null;
    hushUntil = performance.now() + ms;
  };
  // A big screen can take a moment to paint: count from after its first frame.
  const frame = globalThis.requestAnimationFrame || ((fn) => setTimeout(fn, 0));
  frame(() => setTimeout(settle, 0));
  // Frames pause in a hidden tab; never stay hushed for long.
  setTimeout(settle, ms + 1000);
}

export function bindPress(el, fn, { repeat = false } = {}) {
  watchPointers();
  const lock = repeat ? REPEAT_MS : LOCK_MS;
  let last = -Infinity;
  const fire = (event) => {
    const now = performance.now();
    if (now - last < lock) return;
    last = now;
    fn(event);
  };
  el.addEventListener(
    'pointerdown',
    (event) => {
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      fire(event);
    },
    { passive: false },
  );
  el.addEventListener('click', (event) => {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
    if (performance.now() - lastPointer < GHOST_MS) return;
    fire(event);
  });
}
