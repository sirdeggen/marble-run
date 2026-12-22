// Inline SVG icons for the leaf pods. 64 viewBox, 6 units of padding, stroke 5, round caps.
const P = {
  home: '<path d="M12 56V30Q12 8 32 8Q52 8 52 30V56Z"/><path d="M25 56V40Q25 31 32 31Q39 31 39 40V56"/><path d="M32 18v6"/>',
  hint: '<path d="M26 8h12"/><path d="M32 8v6"/><path d="M22 16h20l5 9v18l-5 9H22l-5-9V25Z"/><path d="M32 27Q40 35 32 45Q24 35 32 27Z" fill="currentColor" stroke-width="2"/>',
  undo: '<path d="M24 22h16a14 14 0 0 1 0 28H22"/><path d="M32 12L22 22l10 10"/>',
  drop: '<path d="M32 6C41 20 50 29 50 40a18 18 0 0 1-36 0C14 29 23 20 32 6Z"/><path d="M24 40a8 8 0 0 0 7 8" stroke-width="3"/>',
  again: '<path d="M12 32a20 20 0 0 1 34-14"/><path d="M48 8v12H36"/><path d="M52 32a20 20 0 0 1-34 14"/><path d="M16 56V44h12"/>',
  next: '<path d="M8 32C20 14 38 14 48 32C38 50 20 50 8 32Z"/><path d="M26 32h30"/><path d="M46 22l10 10-10 10"/>',
  forest: '<path d="M32 56V30"/><path d="M32 34C20 34 12 26 12 14C26 14 32 22 32 34Z"/><path d="M32 42C44 42 52 34 52 24C40 24 32 30 32 42Z"/><path d="M18 56h28"/>',
  puzzles: '<circle cx="20" cy="22" r="10"/><circle cx="44" cy="22" r="10"/><circle cx="32" cy="44" r="10"/>',
  skip: '<path d="M14 14l18 18-18 18"/><path d="M34 14l18 18-18 18"/>',
  sound: '<path d="M8 26h10l14-12v36L18 38H8Z"/><path d="M40 24q6 8 0 16"/><path d="M47 17q11 15 0 30"/>',
  soundOnly: '<path d="M8 26h10l14-12v36L18 38H8Z"/><path d="M40 24q6 8 0 16"/>',
  silent: '<path d="M8 26h10l14-12v36L18 38H8Z"/><path d="M42 24l14 16M56 24L42 40"/>',
  pick: '<path d="M10 52h44"/><path d="M32 8v32"/><path d="M20 28l12 12 12-12"/>',
  turnLeft: '<path d="M46 50A20 20 0 1 1 52 30"/><path d="M52 14v16H36"/>',
  turnRight: '<path d="M18 50A20 20 0 1 0 12 30"/><path d="M12 14v16h16"/>',
  swap: '<path d="M10 24h40"/><path d="M40 14l10 10-10 10"/><path d="M54 40H14"/><path d="M24 30L14 40l10 10"/>',
  guess: '<ellipse cx="32" cy="36" rx="9" ry="14"/><path d="M23 30Q10 22 12 12Q24 14 28 26"/><path d="M41 30Q54 22 52 12Q40 14 36 26"/><circle cx="32" cy="42" r="5" fill="currentColor" stroke-width="2"/>',
  free: '<path d="M32 56L14 30M32 56L22 22M32 56V16M32 56L42 22M32 56L50 30"/><circle cx="14" cy="28" r="5"/><circle cx="22" cy="20" r="5"/><circle cx="32" cy="14" r="5"/><circle cx="42" cy="20" r="5"/><circle cx="50" cy="28" r="5"/>',
  newgame: '<path d="M32 56V34"/><path d="M32 40C20 40 12 32 12 20C26 20 32 28 32 40Z"/><path d="M32 34C44 34 52 26 52 14C38 14 32 22 32 34Z"/><path d="M20 56h24"/>',
  grownups: '<path d="M10 54C10 28 28 10 54 10C54 36 36 54 10 54Z"/><path d="M32 30v14"/><circle cx="32" cy="23" r="2.2" fill="currentColor" stroke-width="2"/>',
  close: '<path d="M14 14L50 50M50 14L14 50"/><path d="M14 22l8-8M42 50l8-8" stroke-width="3"/>',
  eye: '<path d="M6 32Q32 8 58 32Q32 56 6 32Z"/><circle cx="32" cy="32" r="8"/>',
  speaker: '<path d="M8 24h10l14-12v40L18 40H8Z"/><path d="M40 22q8 10 0 20"/>',
  more: '<path d="M22 14l20 18-20 18"/>',
  back: '<path d="M42 14L22 32l20 18"/>',
  clear: '<path d="M10 54C10 28 28 10 54 10C54 36 36 54 10 54Z"/><path d="M20 44L44 20" stroke-dasharray="2 7"/>',
  bead: '<circle cx="32" cy="32" r="14"/>',
};

export const ICON_NAMES = Object.keys(P);

export function icon(name, size = 40) {
  const body = P[name];
  if (!body) return '';
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
