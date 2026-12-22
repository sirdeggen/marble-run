// Colours and hours (docs/DESIGN.md 6.1). Every scene is tinted by its hour.
export const P = {
  abyss: '#06242A', abyss2: '#0A3B3A', deep: '#0C4B3E', deep2: '#10503A',
  emerald: '#12805A', emerald2: '#1B8F5E', emerald3: '#1FA56B',
  lime: '#7DCB52', lime2: '#A8DB58', lime3: '#C2EC6A', lime4: '#D8F27A',
  rim: '#EAFB9A', white: '#FFFFFF', gold: '#FFE9A0', gold2: '#FFD26A',
  mist: '#EAFFF0', wood: '#8B5E3C', wood2: '#5A3A24', wood3: '#3E2616',
  moss: '#6FA032', moss2: '#A9D14C', stone: '#7A8A8C', stone2: '#4C5C5E',
  soil: '#3B2A1E', soil2: '#5A3F2B', rimWater: '#BFF3EE', spark: '#FFFFE0',
  orchid: '#C23B8E', petal: '#FFF6EC', ginger: '#E23B3B', heliconia: '#FF7A2B', brom: '#D6342C',
  pipBack: '#4DC24A', pipBack2: '#7BE04F', pipBelly: '#F6EFB0', pipFlank: '#5F7FE0', pipToe: '#FF7F1F', pipEye: '#E3122C',
  cloak: '#1E6B4C', satchel: '#C9A44C', boots: '#5A3A24',
  glow: '#FFF2A8', text: '#F5FFE6', textShadow: '#06362B',
};

export const HOURS = {
  dawn: { sky: ['#F6C9B8', '#9CC9B4', '#1B5546'], mist: ['#FBE3D8', 0.3], shaft: ['#FFD2A8', 0.3, -0.7], dim: 0, sun: '#FFD9B0', name: 'Dawn' },
  morning: { sky: ['#CFF0D2', '#6FC48F', '#0F5A47'], mist: ['#EAFFF0', 0.28], shaft: ['#FFF2A8', 0.28, -0.38], dim: 0, sun: '#FFF2A8', name: 'Morning' },
  noon: { sky: ['#E9FBFF', '#9FE3C0', '#0F6A4E'], mist: ['#FFFFFF', 0.06], shaft: ['#FFFFFF', 0.35, -0.12], dim: 0, sun: '#FFFFFF', name: 'Noon' },
  afternoon: { sky: ['#FFE2A0', '#C9C75A', '#3F4A1E'], mist: ['#FFE6B0', 0.26], shaft: ['#FFC468', 0.3, 0.7], dim: 0.08, sun: '#FFC468', name: 'Afternoon' },
  dusk1: { sky: ['#5A3F86', '#2E5A6E', '#06242A'], mist: ['#9FC8FF', 0.08], shaft: ['#9FC8FF', 0.12, -0.2], dim: 0.5, sun: '#9FC8FF', name: 'Dusk', night: true },
  dusk2: { sky: ['#2C2A63', '#1A4560', '#05202A'], mist: ['#9FC8FF', 0.08], shaft: ['#9FC8FF', 0.12, -0.2], dim: 0.62, sun: '#9FC8FF', name: 'Dusk', night: true },
  night: { sky: ['#0B1830', '#0F3A4A', '#041A1E'], mist: ['#9FC8FF', 0.08], shaft: ['#9FC8FF', 0.12, -0.2], dim: 0.72, sun: '#9FC8FF', name: 'Night', night: true },
};

/** The hour of each puzzle's scene. */
export function hourOf(puzzle) {
  if (!puzzle) return 'noon';
  if (puzzle.chapter === 5) return puzzle.id === 'one-scoop' ? 'dusk1' : puzzle.id === 'up-and-down' ? 'dusk2' : 'night';
  return ['dawn', 'morning', 'noon', 'afternoon'][puzzle.chapter - 1];
}
