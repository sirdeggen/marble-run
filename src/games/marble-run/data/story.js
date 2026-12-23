// Every line of story, narration and help for Dewdrop Run, in final wording.
// who: 'narrator' (voice F3, the storyteller) or 'audrey' (voice F2, the player's own part).
// Pip, the plants and the other creatures never speak: they act, and the narrator tells it.
// Rules checked by verify.mjs: at most 12 words a line, a known speaker, no exclamation marks.

export const PROLOGUE = [
  { id: 'pro-1', who: 'narrator', text: 'The rain forest is waiting for rain.', art: 'A cracked, dry forest floor. Drooping leaves. A pale sky.' },
  { id: 'pro-2', who: 'narrator', text: 'Audrey is as small as a ladybird today.', art: 'Audrey sits on a branch, tiny beside a huge leaf.' },
  { id: 'pro-3', who: 'narrator', text: 'Pip the tree frog is awake, and very thirsty.', art: 'Pip, green with orange feet, one red eye half open.' },
  { id: 'pro-4', who: 'narrator', text: 'High on a leaf, one dewdrop is growing.', art: 'A bead swells on a leaf tip, a window of light in it.' },
  { id: 'pro-5', who: 'narrator', text: 'Slow and soft, a dewdrop can wake a seed.', art: 'The drop falls; the first seedling lifts its head.' },
];

export const CHAPTERS = [
  { n: 1, id: 'dry-floor', title: 'The Dry Floor', place: 'forest floor under the ferns', time: 'dawn', weather: 'mist',
    intro: [{ id: 'c1-intro', who: 'narrator', text: 'Dawn. The seedlings sleep until a drop reaches them.' }],
    idea: [{ id: 'c1-idea', who: 'narrator', text: 'A slope turns falling into sliding.' }],
    close: [{ id: 'c1-close', who: 'narrator', text: 'Where the drops fell, the floor is green again.' }] },
  { n: 2, id: 'mossy-bank', title: 'The Mossy Bank', place: 'a mossy bank by a trickle', time: 'morning', weather: 'warm mist and sun shafts',
    intro: [{ id: 'c2-intro', who: 'narrator', text: 'Morning. Pip wants it fast. The little ones want it soft.' }],
    idea: [{ id: 'c2-idea', who: 'narrator', text: 'Moss is rough, so it slows a drop down.' }],
    close: [{ id: 'c2-close', who: 'narrator', text: 'Slow water has reached every sleeper on the bank.' }] },
  { n: 3, id: 'the-gap', title: 'The Gap', place: 'a clearing with a wide gap', time: 'noon', weather: 'bright, light shafts, no mist',
    intro: [{ id: 'c3-intro', who: 'narrator', text: 'Noon. The gap is wide, but a drop can fly.' }],
    idea: [{ id: 'c3-idea', who: 'narrator', text: 'A fast drop keeps going. That is momentum.' }],
    close: [{ id: 'c3-close', who: 'narrator', text: 'The clearing hums with bees and blossoms.' }] },
  { n: 4, id: 'cradle-log', title: 'The Cradle Log', place: 'a fallen log in the golden understory', time: 'afternoon', weather: 'amber light, drifting pollen',
    intro: [{ id: 'c4-intro', who: 'narrator', text: 'Afternoon. A fallen log holds a bead of dew in its cradle.' }],
    idea: [{ id: 'c4-idea', who: 'narrator', text: 'The log is a lever. It turns on its middle.' }, { id: 'c4-idea2', who: 'narrator', text: 'A weight far from the middle pushes harder.' }],
    close: [{ id: 'c4-close', who: 'narrator', text: 'High on the branches, small flowers are open.' }] },
  { n: 5, id: 'great-kapok', title: 'The Great Kapok', place: 'the foot of the great kapok tree', time: 'dusk, then night', weather: 'clear, fireflies, clouds gathering',
    intro: [{ id: 'c5-intro', who: 'narrator', text: 'Dusk. The oldest tree of all is still asleep.' }],
    idea: [{ id: 'c5-idea', who: 'narrator', text: 'A wheel lets water down, one scoop at a time.' }],
    close: [{ id: 'c5-close', who: 'narrator', text: 'The kapok drinks, and the whole forest holds its breath.' }] },
];

// the ending, played once after puzzle 15 (never auto-starts the next thing; ends on the resting scene)
export const ENDING = [
  { id: 'end-1', who: 'narrator', text: 'Far above, the sky turns grey and soft.', art: 'Clouds gather over the canopy; light fades to violet.' },
  { id: 'end-2', who: 'narrator', text: 'The first rain falls. It was worth the waiting.', art: 'Silver rain on every leaf; the drops Audrey carried now join it.' },
  { id: 'end-3', who: 'audrey', text: 'Every little drop counted.', art: 'Audrey under a leaf umbrella, Pip on her shoulder.' },
  { id: 'end-4', who: 'narrator', text: 'Pip opens both red eyes. The forest is awake.', art: 'Close on Pip; fireflies rise from the wet ferns.' },
];

// per puzzle: species that wakes, a true field note, and the spoken lines
export const PUZZLE_LINES = {
  'first-drop': { species: 'heliconia', name: 'Heliconia', note: 'Heliconia flowers look like lobster claws.',
    invite: 'Put a leaf under the dewdrop.', success: 'The heliconia drinks and lifts its head.',
    hint1: 'The drop starts here. The seedling waits there.' },
  'over-the-root': { species: 'fern', name: 'Fern', note: 'Ferns have no flowers. They grow from tiny spores.',
    invite: 'A big root is in the way. Go over it.', success: 'The fern uncurls and stretches.',
    hint1: 'The drop must be higher than the root.' },
  'both-sides': { species: 'calathea', name: 'Calathea and ginger', note: 'Calathea leaves fold up at night, like hands.',
    invite: 'Two thirsty ones, and two drops.', success: 'Both sides are drinking.',
    hint1: 'Each drop needs its own leaf.' },
  'softly': { species: 'fiddlehead', name: 'Fiddlehead', note: 'A fiddlehead is a young fern, still curled up.',
    invite: 'Too fast frightens a fiddlehead. Slow the drop.', success: 'The fiddlehead drinks. It stays calm.',
    hint1: 'Try moss near the end of the path.' },
  'the-bank': { species: 'nest-fern', name: 'Bird\u2019s-nest fern', note: 'A bird\u2019s-nest fern grows high on a tree, not in soil.',
    invite: 'The nest fern sits up on the ledge.', success: 'The nest fern opens like a green bird\u2019s nest.',
    hint1: 'Soft water reaches the ledge from above.' },
  'long-way-down': { species: 'cecropia', name: 'Cecropia', note: 'Cecropia leaves look like big green hands.',
    invite: 'A long way down, and a mound in between.', success: 'The cecropia spreads its green hands.',
    hint1: 'Go over the mound, then slow down.' },
  'the-jump': { species: 'passionflower', name: 'Passionflower', note: 'Passionflower vines climb with curly tendrils.',
    invite: 'A drop can fly. Send it across the gap.', success: 'A passionflower opens, like a small blue star.',
    hint1: 'Aim the leaf at the far side of the gap.' },
  'springy': { species: 'bromeliad', name: 'Bromeliad', note: 'A bromeliad keeps a little pool in its leaves.',
    invite: 'This leaf is tight like a drum. Drops bounce.', success: 'The bromeliad holds a bright little pool.',
    hint1: 'Tilt the springy leaf to aim the bounce.' },
  'double-bounce': { species: 'orchid', name: 'Orchid', note: 'Many orchids grow on branches and drink the rain.',
    invite: 'The orchid is high up. Bounce, then bounce again.', success: 'The orchid opens, white as a moth.',
    hint1: 'Each bounce is lower. Start the drop high.' },
  'tip-the-log': { species: 'staghorn', name: 'Staghorn fern', note: 'Staghorn ferns grow on trunks and look like antlers.',
    invite: 'This big drop is heavy. Land it on the log\u2019s high end.', success: 'The log tips. The bead flies up to the staghorn.',
    hint1: 'The high end of the log is on the left.' },
  'heavy-enough': { species: 'air-plant', name: 'Air plant', note: 'Air plants drink rain and fog through their leaves.',
    invite: 'Two small drops. Together they are heavy enough.', success: 'Two drops joined, and the log lifted the bead.',
    hint1: 'Let both drops reach the log together.' },
  'throw-far': { species: 'slipper-orchid', name: 'Slipper orchid', note: 'A slipper orchid has a pouch shaped like a slipper.',
    invite: 'Place the log so its throw reaches the high orchid.', success: 'The bead lands in the slipper. Soft as a feather.',
    hint1: 'The bead flies about two steps to the right.' },
  'one-scoop': { species: 'moth-orchid', name: 'Moth orchid', note: 'Moth orchids have flowers like pale moths.',
    invite: 'Let the wheel carry the drop down softly.', success: 'The moth orchid drinks, one scoop at a time.',
    hint1: 'Land the drop in a scoop, not on a tip.' },
  'up-and-down': { species: 'maidenhair', name: 'Maidenhair fern', note: 'Maidenhair ferns have thin, shiny black stems.',
    invite: 'A wheel can carry the heavy drop to the log.', success: 'The maidenhair shivers and drinks.',
    hint1: 'Hang the wheel under the dew leaf.' },
  'great-kapok': { species: 'great-kapok', name: 'The Great Kapok', note: 'A kapok can grow taller than ten stories.',
    invite: 'The oldest seed needs one big gulp.', success: 'The kapok drinks. A vanilla orchid opens above.',
    hint1: 'Two small drops must join before they reach it.' },
};

// the generic lines used by every puzzle
export const GENERIC = [
  { id: 'g-drop-swell', who: 'narrator', text: 'The dewdrop gathers. Watch it grow.' },
  { id: 'g-splash', who: 'narrator', text: 'Too fast. The little one flinched.' },
  { id: 'g-stall', who: 'narrator', text: 'The moss held it. A steeper slope will let it go.' },
  { id: 'g-stall-flat', who: 'narrator', text: 'It rests flat. Tilt the leaf and it will slide.' },
  { id: 'g-stall-hard', who: 'narrator', text: 'It rests there. Send it down another way.' },
  { id: 'g-own-way', who: 'narrator', text: 'It drinks. Your own way works too.' },
  { id: 'g-soil', who: 'narrator', text: 'The soil drank it. Nothing is wasted.' },
  { id: 'g-mend', who: 'narrator', text: 'The tip uncurls. It is mended.' },
  { id: 'g-merge', who: 'narrator', text: 'Two drops touch and become one bigger drop.' },
  { id: 'g-guess-ask', who: 'narrator', text: 'Tap a stone to guess where the drop will land.' },
  { id: 'g-guess-hit', who: 'narrator', text: 'You guessed it. The firefly glows.' },
  { id: 'g-guess-miss', who: 'narrator', text: 'It landed here. The firefly flies to see.' },
  { id: 'g-guess-skip', who: 'narrator', text: 'Just watch, then. Here it comes.' },
  { id: 'g-hint-1', who: 'narrator', text: 'Pip points. Look at this spot.' },
  { id: 'g-hint-2', who: 'narrator', text: 'Pip shows one leaf. Put it right here.' },
  { id: 'g-hint-3', who: 'narrator', text: 'Pip sets out the whole path. Now let it fall.' },
  { id: 'g-wiggle', who: 'narrator', text: 'Pip hops. He is not in a hurry.' },
  { id: 'g-place', who: 'narrator', text: 'Drag a leaf onto the board, or tap twice.' },
  { id: 'g-turn', who: 'narrator', text: 'Tap a leaf, then turn it with the arrows.' },
  { id: 'g-newgame', who: 'narrator', text: 'Start a new story? The forest you woke will be forgotten.' },
  { id: 'g-pause', who: 'narrator', text: 'Pip is yawning. This is a good place to rest.' },
  { id: 'g-rest', who: 'narrator', text: 'Stay and look, go on, or play with leaves.' },
  { id: 'g-free', who: 'narrator', text: 'Build any path you like. The drops will follow.' },
  { id: 'g-wheel-turn', who: 'narrator', text: 'Tap the wheel to turn it the other way.' },
  { id: 'g-log-flip', who: 'narrator', text: 'Tap the log to swap its heavy end.' },
  { id: 'g-undo', who: 'narrator', text: 'Undone. Everything can be put back.' },
];

export function allLines() {
  const out = [];
  const add = (l) => out.push(l);
  PROLOGUE.forEach(add);
  for (const c of CHAPTERS) { [...c.intro, ...c.idea, ...c.close].forEach(add); }
  ENDING.forEach(add);
  GENERIC.forEach(add);
  for (const [id, p] of Object.entries(PUZZLE_LINES)) {
    add({ id: `${id}-invite`, who: 'narrator', text: p.invite });
    add({ id: `${id}-success`, who: 'narrator', text: p.success });
    add({ id: `${id}-hint1`, who: 'narrator', text: p.hint1 });
    add({ id: `${id}-note`, who: 'narrator', text: p.note });
  }
  return out;
}
