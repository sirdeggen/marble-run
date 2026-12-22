/** Tap sizes for an iPad, portrait and landscape, including the home-indicator inset. */

import { COLS, ROWS } from './grid.js';

export const MIN_TAP = 84;
export const BAR = 84;

export const IPAD_VIEWS = [
  [1024, 768, { top: 0, right: 0, bottom: 0, left: 0 }],
  [768, 1024, { top: 0, right: 0, bottom: 0, left: 0 }],
  [1024, 768, { top: 24, right: 0, bottom: 21, left: 0 }],
  [768, 1024, { top: 47, right: 0, bottom: 34, left: 0 }],
  [744, 1133, { top: 24, right: 0, bottom: 20, left: 0 }],
  [1133, 744, { top: 24, right: 0, bottom: 20, left: 0 }],
  [1366, 1024, { top: 24, right: 0, bottom: 20, left: 0 }],
  [1024, 1366, { top: 24, right: 0, bottom: 20, left: 0 }],
  [1180, 820, { top: 24, right: 0, bottom: 20, left: 0 }],
  [820, 1180, { top: 47, right: 0, bottom: 34, left: 0 }],
];

/**
 * The tray is a row under the pegboard in portrait, and one or two columns
 * beside it in landscape. The lever, erase, and home controls stay at MIN_TAP.
 * The grid cell stays large enough that a piece is a comfortable tap.
 */
export function controlBox(width, height, insets = {}, kinds = 4) {
  const landscape = width > height;
  const padX = 28;
  const padY = 20;
  const gap = 10;
  const innerW = width - (insets.left || 0) - (insets.right || 0) - padX;
  const innerH = height - (insets.top || 0) - (insets.bottom || 0) - padY - BAR;
  const trayCols = landscape ? (kinds > 4 ? 2 : 1) : 1;
  const trayW = landscape ? trayCols * MIN_TAP + (trayCols - 1) * 8 + 16 : 0;
  const trayH = landscape ? 0 : MIN_TAP + 16;
  const boardW = innerW - trayW - (landscape ? gap : 0);
  const boardH = innerH - trayH - (landscape ? 0 : gap);
  const basket = 36;
  const cell = Math.min(boardW / COLS, Math.max(0, boardH - basket) / ROWS);
  return {
    cell,
    tray: MIN_TAP,
    bar: BAR,
    lever: MIN_TAP,
    landscape,
    trayCols,
  };
}

/** Six picture cards: five jobs and free build. */
export function cardBox(width, height, insets = {}, count = 6) {
  const landscape = width > height;
  const padX = 28;
  const padY = 20;
  const gap = 12;
  const innerW = width - (insets.left || 0) - (insets.right || 0) - padX;
  const innerH = height - (insets.top || 0) - (insets.bottom || 0) - padY - BAR;
  const cols = landscape ? Math.min(count, 6) : 3;
  const rows = Math.max(1, Math.ceil(count / cols));
  const cardW = (innerW - gap * (cols - 1)) / cols;
  const cardH = (innerH - gap * (rows - 1)) / rows;
  return { card: Math.min(cardW, cardH), cols, rows };
}
