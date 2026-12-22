// All designed puzzles. Board 10 x 8, soil at y 7.7. See docs/DESIGN.md section 4.
const W = (id, x1, y1, x2, y2, mat = 'wood') => ({ type: 'seg', id, x1, y1, x2, y2, mat });
const S = (id, x, w = 0.9, vmax = 99, extra = {}) => ({ id, x, y: 7.3, w, vmax, ...extra });
export const PUZZLES = [
  { id: 'first-drop', chapter: 1, title: 'First Drop', diff: 1,
    sources: [{ x: 2, y: 1, drops: 1 }], targets: [S('kapok', 5.5)], fixed: [], tray: { leaf: 1 } },
  { id: 'over-the-root', chapter: 1, title: 'Over the Root', diff: 2,
    sources: [{ x: 1.5, y: 1, drops: 1 }], targets: [S('fern', 7.2)], fixed: [W('root', 4.6, 3.4, 4.6, 7.7)], tray: { leaf: 2 } },
  { id: 'both-sides', chapter: 1, title: 'Both Sides', diff: 3,
    sources: [{ x: 4, y: 1, drops: 1 }, { x: 6, y: 1, drops: 1, delay: 1.2 }],
    targets: [S('heliconia', 1.3), S('arum', 8.7)], fixed: [W('trunk', 5, 2.4, 5, 7.7)], tray: { leaf: 2, longleaf: 1 } },

  { id: 'softly', chapter: 2, title: 'Softly', diff: 4,
    sources: [{ x: 2, y: 0.8, drops: 1 }], targets: [S('fiddlehead', 7, 0.8, 3.0)],
    fixed: [W('trunk', 4.5, 4.6, 4.5, 7.7)], tray: { leaf: 1, moss: 2 } },
  { id: 'the-bank', chapter: 2, title: 'The Bank', diff: 5,
    sources: [{ x: 1.5, y: 0.8, drops: 1 }], targets: [{ id: 'nest-fern', x: 8, y: 4.7, w: 0.7, vmax: 2.6 }],
    fixed: [W('ledge', 6.2, 5.0, 9.6, 5.0, 'stone')], tray: { leaf: 2, moss: 2 } },
  { id: 'long-way-down', chapter: 2, title: 'The Long Way Down', diff: 5,
    sources: [{ x: 1, y: 0.6, drops: 1 }], targets: [S('moss-rose', 8.5, 0.9, 3.0)],
    fixed: [W('mound', 4.4, 7.7, 5.4, 6.2, 'stone'), W('mound2', 5.4, 6.2, 6.4, 7.7, 'stone')], tray: { longleaf: 1, leaf: 2, moss: 2 } },

  { id: 'the-jump', chapter: 3, title: 'The Jump', diff: 5, guess: true,
    sources: [{ x: 1.0, y: 2.6, drops: 1 }], targets: [S('lobster-claw', 6.6, 0.8)],
    fixed: [W('cliff', 0, 4.0, 3.4, 4.0, 'stone')], tray: { leaf: 1, longleaf: 1 } },
  { id: 'springy', chapter: 3, title: 'The Springy Leaf', diff: 6, guess: true,
    sources: [{ x: 1.5, y: 1, drops: 1 }], targets: [S('bromeliad-pup', 8.2, 1.0)],
    fixed: [W('wall', 5.5, 3.6, 5.5, 7.7)], tray: { cap: 1, leaf: 1 } },
  { id: 'double-bounce', chapter: 3, title: 'Two Bounces', diff: 7, guess: true,
    sources: [{ x: 1.5, y: 0.8, drops: 1 }], targets: [{ id: 'orchid', x: 8.4, y: 3.9, w: 0.7, vmax: 99 }],
    fixed: [W('perch', 7.2, 4.2, 9.8, 4.2, 'stone')], tray: { cap: 2, leaf: 1 } },

  { id: 'tip-the-log', chapter: 4, title: 'Tip the Log', diff: 5,
    sources: [{ x: 1, y: 0.8, drops: 1, mass: 2 }], targets: [{ id: 'orchid-a', x: 6.9, y: 4.4, w: 1.0, need: 0.5, vmax: 99 }],
    fixed: [{ type: 'seesaw', id: 'log', x: 4, y: 5.6, rest: 'R' }, W('perch', 6.0, 5.0, 8.4, 5.0, 'wood')], tray: { leaf: 1 } },
  { id: 'heavy-enough', chapter: 4, title: 'Heavy Enough', diff: 6,
    sources: [{ x: 1, y: 0.8, drops: 2, gap: 0.5 }], targets: [{ id: 'orchid-b', x: 6.9, y: 4.4, w: 1.0, need: 0.5, vmax: 99 }],
    fixed: [{ type: 'seesaw', id: 'log', x: 4, y: 5.6, rest: 'R' }, W('perch', 6.0, 5.0, 8.4, 5.0, 'wood')], tray: { leaf: 2, moss: 1 } },
  { id: 'throw-far', chapter: 4, title: 'Throw Far', diff: 8,
    sources: [{ x: 1.5, y: 0.8, drops: 1, mass: 2 }], targets: [{ id: 'orchid-c', x: 8.4, y: 3.4, w: 0.8, need: 0.5, vmax: 99 }],
    fixed: [W('perch', 7.4, 4.0, 9.8, 4.0, 'wood')], tray: { seesaw: 1, leaf: 2 } },

  { id: 'one-scoop', chapter: 5, title: 'One Scoop at a Time', diff: 7,
    sources: [{ x: 2, y: 0.8, drops: 1 }], targets: [S('night-orchid', 8, 0.6, 3.4)],
    fixed: [], tray: { wheel: 1, leaf: 2 } },
];
