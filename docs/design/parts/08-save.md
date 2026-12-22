## 8. Save schema, sanitising, migration

Key: **`sparkle-marble-run`** (unchanged; the gate scans `src/games/marble-run/*.js` for the literal and writes junk to it, so keep it as a plain string literal in `save.js`). Storage may throw on any call: every `getItem`, `setItem` and `removeItem` is inside `try` and the game keeps playing from memory.

### 8.1 Version 2 payload

```json
{
  "v": 2,
  "story": { "puzzle": "softly", "prologue": true, "ending": false },
  "woken": { "first-drop": { "curl": 0 }, "both-sides": { "curl": 1, "plants": { "calathea": 0, "ginger": 1 } } },
  "pieces": { "softly": [ { "id": "p1", "kind": "leaf", "x": 2.5, "y": 1.5, "a": 15 } ] },
  "free": { "slot": 0, "slots": [ { "pieces": [], "dews": [], "seedlings": [] }, null, null ] },
  "settings": { "voice": "on", "calm": false }
}
```

* `story.puzzle`: id of the puzzle she is on (the one Continue opens). Never a locked one: it is the first puzzle that is not woken, or the one she last opened if she went back.
* `woken[id].curl`: 0 or 1 = a splash happened and the plant has not yet drunk gently since. Puzzles with two sleepers keep `plants` (a 0 or 1 for each plant id); `curl` is the OR.
* `pieces[id]`: placed pieces of that puzzle (and only the player's own pieces, never fixed scenery): `{ id, kind, x, y, a }` for straight pieces and bowl (no `a`), `{ id, kind:'seesaw', x, y, rest:'L'|'R' }`, `{ id, kind:'wheel', x, y, dir:'L'|'R' }`. Present until she picks them all up; kept after a bloom so Again and the Forest keep her version.
* `free.slots[i]`: `{ pieces, dews:[{x,y,drops:1..3,mass:1|2}], seedlings:[{x,y,vmax:3.4|99}] }` or `null`. `free.slot` is the active one.
* `settings.voice`: `"on"`, `"sound"` (voice off) or `"off"` (silent). `settings.calm`: rain layer off.
* Not saved on purpose: how many rest scenes this sitting has shown (it lives in memory, for the natural pause).

### 8.2 Sanitising (by shape, never by trusting `v`)

`parseSave(raw)` must **never throw**, for any input: not a string, empty, `JSON.parse` fails, a number, an array, `null`, `{"v":99,"x":[1,`, or `{"v":2,"chapter":"zz","done":7,"progress":null}` (the gate writes these last two). Rules:

1. A non-object result becomes a fresh save (defaults below).
2. For every field, take it only if its **shape** is right; otherwise use the default for that field and keep the others. A field with the right shape but unknown ids keeps only the known ids (puzzle ids come from `PUZZLES`).
3. `story.puzzle` must be a known id, else the first puzzle that is not woken, else `first-drop`. Booleans must be real booleans.
4. `pieces[id]` is an array; each piece must have a known `kind` that is in that puzzle's tray, finite `x`, `y` rounded to 0.5, clamped to the board margins, `a` an integer multiple of 15 from -60 to 60, `rest`/`dir` exactly `'L'` or `'R'`; the number of pieces of a kind may not exceed the tray count (extra pieces are dropped), ids are strings and unique per puzzle, and then `valid()` from `place.mjs` must hold for the whole set, else that puzzle's pieces are emptied. (A piece in a bad place can therefore never be loaded into the board.)
5. `free.slots` is an array of exactly 3 (pad with `null`, cut extra); the same piece rules without the tray count, with the free-play counts of section 5.2 as limits; `dews` and `seedlings` are limited to 3 each, `drops` 1 to 3, `mass` 1 or 2, `vmax` 3.4 or 99.
6. Defaults: `{ v:2, story:{ puzzle:'first-drop', prologue:false, ending:false }, woken:{}, pieces:{}, free:{ slot:0, slots:[null,null,null] }, settings:{ voice:'on', calm:false } }`.

### 8.3 Migration from the current key

Today's save has no version: `{ progress: { done: [ 'cup'|'bell'|'far'|'funnel'|'seesaw' ... ], free: [pieces] }, drafts: { jobId: [pieces] } }` with pieces `{ id, kind: ramp|curve|funnel|chute|seesaw|bell|cup, col, row, tilt, turn, lean, note }` on an 8 by 7 peg grid. Detect it by shape: an object with a `progress` object holding an array `done`, and no numeric `v`.

1. Before the first write that replaces it, copy the raw old string to **`sparkle-marble-run:backup-v1`** (once; if that write throws, carry on).
2. `n = min(3, progress.done.length)` (known old ids only). Mark the first `n` puzzles of chapter 1 (`first-drop`, `over-the-root`, `both-sides`) as woken with `curl: 0`: she did similar work already, and she will see those plants in the Forest. `story.puzzle` is the first puzzle not woken. `story.prologue = true` if `n > 0` (she has played, so do not show the prologue as a first-time event; she can replay it from the grown-ups page).
3. Old free pieces `progress.free` go to `free.slots[0]`, converted: `ramp` becomes `leaf` with `a = tilt==='L' ? -30 : 30`; `bell` becomes `cap`, `a` likewise; `seesaw` becomes a `seesaw` with `rest = lean`; the others (`curve`, `funnel`, `chute`, `cup`) are dropped. Position: `x = clamp(round((col + 1) * 1.25 * 2) / 2, 0.5, 9.5)`, `y = clamp(round((row + 0.5) * 1.1 * 2) / 2, 0.5, 6.5)`. Pieces that fail `valid()` are dropped one by one. Counts are cut to the free-play limits. Drafts are not migrated.
4. `settings` take the defaults.

### 8.4 What the title shows

`hasProgress` is true when `woken` has an entry, or `pieces` has a non-empty list for any puzzle, or `story.puzzle` is not `first-drop`. Free-play canopies alone do **not** count. With `hasProgress` the title shows **Continue** (primary; picture of the sleeper she is on, the words "Continue" and the chapter name) and **New game**; without it **Begin**. After **Start over** the save has the defaults, so the title shows **Begin** and the canopies are still in the Free play slots.

### 8.5 New game

**New game** on the title opens a confirmation scene (a picture of the Forest turning dry again, Pip with a small worried face, two equal buttons **Keep my forest** and **Start over**), the line "Start a new story? The forest you woke will be forgotten." is spoken once. Only **Start over** replaces the save with the defaults (settings kept, free play canopies kept: they are creations, not progress; the grown-ups note says so) and lands on the title showing **Begin**. **Keep my forest** returns to the title unchanged. The previous payload is copied to `sparkle-marble-run:backup-new` first.
