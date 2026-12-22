import { meta } from './marble-run/meta.js';

export const games = [
  { ...meta, load: () => import('./marble-run/game.js') },
];
