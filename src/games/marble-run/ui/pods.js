// DOM helpers: leaf pods (every control), the speech leaf, and the placement of elements by rect.
import { bindPress } from '../../../press.js';
import { icon } from './icons.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

export function place(el, r) {
  if (!el || !r) return;
  el.style.left = `${Math.round(r.x)}px`;
  el.style.top = `${Math.round(r.y)}px`;
  el.style.width = `${Math.round(r.w)}px`;
  if (el.classList.contains('speech') || el.classList.contains('card')) { el.style.height = 'auto'; el.style.minHeight = `${Math.round(r.h)}px`; } else el.style.height = `${Math.round(r.h)}px`; // a long line grows its leaf, it is never cut
}

const RIB = '<svg class="rib" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M92 92C60 70 40 50 8 8" fill="none" stroke="rgba(217,255,158,.35)" stroke-width="2.4" stroke-linecap="round"/></svg>';

/**
 * A leaf pod: a rounded leaf with an icon and a word. `press` fires on pointerdown (bindPress), also from a click without a finger.
 * opts: icon, label, aria, cls, big (primary), repeat, onPress, selected
 */
export function pod({ icon: ic, label, aria, cls = '', big = false, repeat = false, onPress, name, iconSize }) {
  const b = h('button', { type: 'button', class: `pod ${big ? 'big' : ''} ${cls}`, 'aria-label': aria || label || ic, 'data-name': name || ic || '' });
  b.innerHTML = `${RIB}${ic ? icon(ic, iconSize || (big ? 52 : 40)) : ''}${label ? `<span class="w">${label}</span>` : ''}<i class="wet"></i>`;
  if (onPress) bindPress(b, onPress, { repeat });
  return b;
}

/** The speech leaf: speaker pod at the left, the line, aria-live. Tap the leaf to hear the line again. */
export function speechLeaf(onRepeat, variant = 'dew') {
  const el = h('div', { class: `speech ${variant}`, role: 'status', 'aria-live': 'polite' });
  el.innerHTML = `<button type="button" class="spk" aria-label="Hear it again">${icon('speaker', 36)}</button><p class="line"></p><svg class="tendril" viewBox="0 0 60 40" aria-hidden="true"><path d="M2 30C14 30 20 20 24 12C28 4 40 4 44 12C48 20 40 26 36 22" fill="none" stroke="#7DCB52" stroke-width="3" stroke-linecap="round"/></svg>`;
  const text = el.querySelector('.line');
  const spk = el.querySelector('.spk');
  bindPress(spk, () => onRepeat?.());
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('.spk')) return; onRepeat?.(); });
  return { el, set(line) { text.textContent = line; el.classList.toggle('empty', !line); }, get text() { return text.textContent; } };
}

/** Count badge: small round dew beads, up to eight, else a number. */
export function beads(n) {
  if (n > 8) return `<span class="num">${n}</span>`;
  return '<i></i>'.repeat(Math.max(0, n));
}
