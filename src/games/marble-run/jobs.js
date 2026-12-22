/**
 * Picture jobs for the marble run. A job is a card, a lever, and a tray.
 * The fixed cup on the far wall is the only piece the child does not bring.
 */

export const FREE_TRAY = {
  ramp: 6,
  curve: 4,
  funnel: 2,
  chute: 2,
  seesaw: 2,
  bell: 3,
  cup: 2,
};

export const JOBS = [
  {
    id: 'cup',
    lever: 1,
    tray: { ramp: 4, curve: 2, cup: 1 },
    goal: { kind: 'cup' },
  },
  {
    id: 'bell',
    lever: 1,
    tray: { ramp: 3, bell: 1, curve: 1, cup: 1 },
    goal: { kind: 'bell-cup' },
  },
  {
    id: 'far',
    lever: 0.85,
    tray: { ramp: 4, curve: 2, chute: 1 },
    fixed: [{ id: 'far-cup', kind: 'cup', col: 6, row: 5, fixed: true }],
    goal: { kind: 'far-cup', minCol: 6 },
  },
  {
    id: 'funnel',
    lever: 1,
    tray: { ramp: 3, funnel: 1, chute: 1, cup: 1 },
    goal: { kind: 'funnel-cup' },
  },
  {
    id: 'seesaw',
    lever: 1,
    tray: { ramp: 3, seesaw: 1, curve: 1, cup: 1 },
    goal: { kind: 'seesaw-cup' },
  },
  {
    id: 'free',
    lever: 3.5,
    tray: FREE_TRAY,
    goal: null,
  },
];

const SAMPLES = {
  cup: [
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 'b', kind: 'ramp', col: 1, row: 1, tilt: 'R' },
    { id: 'c', kind: 'cup', col: 3, row: 2 },
  ],
  bell: [
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 'b', kind: 'bell', col: 1, row: 1, tilt: 'R', note: 0 },
    { id: 'c', kind: 'ramp', col: 2, row: 2, tilt: 'R' },
    { id: 'd', kind: 'cup', col: 4, row: 3 },
  ],
  far: [
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 'b', kind: 'ramp', col: 2, row: 1, tilt: 'R' },
    { id: 'c', kind: 'ramp', col: 4, row: 2, tilt: 'R' },
    { id: 'd', kind: 'chute', col: 6, row: 3 },
  ],
  funnel: [
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 'f', kind: 'funnel', col: 0, row: 1 },
    { id: 'c', kind: 'cup', col: 1, row: 3 },
  ],
  seesaw: [
    { id: 'a', kind: 'ramp', col: 0, row: 0, tilt: 'R' },
    { id: 's', kind: 'seesaw', col: 2, row: 1, lean: 'R' },
    { id: 'c', kind: 'cup', col: 4, row: 2 },
  ],
};

export function jobById(id) {
  return JOBS.find((job) => job.id === id) || null;
}

export function buildSample(job) {
  const rows = SAMPLES[job?.id] || [];
  return rows.map((piece) => ({
    tilt: 'R',
    turn: 0,
    lean: 'R',
    note: 0,
    fixed: false,
    ...piece,
  }));
}

export function worldPieces(job, pieces) {
  const fixed = (job?.fixed || []).map((piece) => ({ ...piece, fixed: true }));
  return [...fixed, ...(pieces || [])];
}

export function spawnAt(job) {
  return { x: job?.lever ?? 1, y: -0.2, vx: 0, vy: 0.2 };
}
