// Every spoken line by id, for G.say(id). Built from story.js, the source of the final wording.
import { CHAPTERS, ENDING, GENERIC, PROLOGUE, PUZZLE_LINES } from './story.js';

export const LINES = {};
const add = (l) => { LINES[l.id] = l; };
PROLOGUE.forEach(add);
ENDING.forEach(add);
GENERIC.forEach(add);
for (const c of CHAPTERS) [...c.intro, ...c.idea, ...c.close].forEach(add);
for (const [id, p] of Object.entries(PUZZLE_LINES)) {
  add({ id: `${id}-invite`, who: 'narrator', text: p.invite });
  add({ id: `${id}-success`, who: 'narrator', text: p.success });
  add({ id: `${id}-hint1`, who: 'narrator', text: p.hint1 });
  add({ id: `${id}-note`, who: 'narrator', text: p.note });
}
add({ id: 'g-room', who: 'narrator', text: 'It wants more room.' });
add({ id: 'g-notyet', who: 'narrator', text: 'Not woken yet.' });
