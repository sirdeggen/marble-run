// Finger tracking for the shared mixer. iPad Safari grants audio when a finger lifts,
// and games press on pointerdown, so the mixer has to know a finger is still down.
// Importing this file does nothing: listeners start only when installGestureListeners runs.

let pointers = 0;
const hosts = new WeakSet();

/** Listen on `target` (the window). Safe to call more than once. */
export function installGestureListeners(target) {
  if (!target?.addEventListener || hosts.has(target)) return;
  hosts.add(target);
  const down = () => {
    pointers += 1;
  };
  const up = () => {
    pointers = Math.max(0, pointers - 1);
  };
  target.addEventListener('pointerdown', down, { capture: true, passive: true });
  target.addEventListener('pointerup', up, { capture: true, passive: true });
  target.addEventListener('pointercancel', up, { capture: true, passive: true });
}

/** True between pointerdown and the matching pointerup, including a second finger. */
export function fingerIsDown() {
  return pointers > 0;
}
