import { createPlay } from './play.js';
import { createTitle } from './title.js';
import { createStory } from './story.js';
import { createForest } from './forest.js';
import { createMisc } from './misc.js';

export const SCENES = {
  title: createTitle,
  prologue: (G, a) => createStory(G, { ...a, kind: 'prologue' }),
  ending: (G, a) => createStory(G, { ...a, kind: 'ending' }),
  play: (G, a) => createPlay(G, a),
  free: (G, a) => createPlay(G, { ...a, free: true }),
  rest: (G, a) => createForest(G, { ...a, mode: 'rest' }),
  forest: (G, a) => createForest(G, { ...a, mode: 'forest' }),
  pick: (G, a) => createForest(G, { ...a, mode: 'pick' }),
  confirm: (G, a) => createMisc(G, { ...a, kind: 'confirm' }),
  grownups: (G, a) => createMisc(G, { ...a, kind: 'grownups' }),
};
