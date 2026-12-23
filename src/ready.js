/**
 * Runs `start` once every stylesheet of the page is in place. Safari may run a module script while the
 * stylesheet is still on its way; a scene measured at that moment gets the wrong size and keeps it.
 * A stylesheet that fails, or takes longer than `max`, does not stop the game.
 */
export function whenStyled(start, { doc = document, max = 8000, setTimer = (fn, ms) => setTimeout(fn, ms) } = {}) {
  const waiting = new Set([...doc.querySelectorAll('link[rel="stylesheet"]')].filter((link) => !link.sheet));
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  if (!waiting.size) { go(); return; }
  for (const link of waiting) {
    const settle = () => { waiting.delete(link); if (!waiting.size) go(); };
    link.addEventListener('load', settle, { once: true });
    link.addEventListener('error', settle, { once: true });
  }
  setTimer(go, max);
}
