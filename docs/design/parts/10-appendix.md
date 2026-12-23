## 10. Appendix: verification, limits and decisions

### 10.1 What was verified, and how to repeat it

`node docs/design/verify.mjs` (about 20 s) checks: all 15 puzzles have two stored solutions (see the ladder); each is a valid placement under `place.mjs`; each wins in the reference simulator; each still wins for 25 combinations of spawn x (+-0.06) and sideways speed (+-0.12); each uses only tray pieces and not more of a kind than the tray holds; an empty board wins none; every line of text has at most 12 words, a known speaker and no exclamation mark. `node docs/design/make-doc.mjs` regenerates this file from `parts/*.md` and the data (the plan pictures `docs/design/img/*.png` were drawn with `render.mjs`).

`node docs/design/measure.mjs` (about 2 minutes) writes `measure.json`: how open each puzzle is (random layouts that win, forgiving neighbours) and the necessity tests (the same search with a piece kind taken out of the tray, and with one small drop instead of two). Moss, the springy leaf and the log are needed (0 layouts found without them); the wheel is needed in puzzle 14 (0) and puzzle 15 (0) and was skippable in puzzle 13 until round 1, where the tray was cut to one wheel and one leaf: a single leaf never wins (0 in 420 000 random layouts), while 8 robust wheel layouts were found in 124 000; the single small drop has one fluke in puzzle 11. Flukes are left in: they are real physics, and a child who finds one has earned it. The game is honest about them: a puzzle that exists to teach a piece (`uses` in `puzzles.mjs`) and is won without it says "It drinks. Your own way works too." instead of its success line, and does not teach the chapter idea afterwards (`usesIdea` in `rules.js`). Round 1 widened the mouths of the fern, the nest fern and the bromeliad and put the better stored path first for The Bank; the moss is still needed there except for two flukes (the hill climb finds 2 layouts without it) and the share of forgiving neighbours rose from 7 to 29 per cent.

The search that found the layouts (`search.mjs`: random placement, hill climbing with `score`, `prune` to remove unneeded pieces, `curate.mjs` to store two) is kept so a changed number can be re-checked. If a constant in `sim.mjs` is changed (gravity, a friction, a lever stop) re-run `curate.mjs <id>` for every puzzle and read `verify.mjs`.

### 10.2 What is simulated and what is not

* **Simulated and checked:** all physics in section 3.2 and 3.3 (slides, moss, bounce, merge, the log and its thrown bead, the wheel), sleepers' gentleness, minimum mass, sources with delay, gap and mass, the 2.5 s sink, the soil and the side exits.
* **Not simulated (presentation only):** the 1.6 s swell before a fall (it happens before simulation time 0), bloom, mend, splash spray, characters, the guess firefly. These never change the physics outcome.
* **Reduced assumptions:** a leaf piece is a straight segment (the art may curve it by less than 0.04 units); the log and wheel are kinematic (driven, not pushed back by the drop): a heavy drop does not slow the log's swing. These are honest simplifications and are the same in the game and the proof.
* **Known fragility, by design:** puzzles that rely on a drop landing in a wheel scoop or on a log's end are sensitive to the exact piece position (0.5 unit steps). Stored solutions pass the jitter check, but a player's near-miss simply splashes or sinks; she can nudge by 0.5 and try again. Nothing is lost.
* **Puzzle 15** was not found by blind search (the space is too large for random climbing); it was built from two verified halves and checked as a whole: four layouts pass. Expect a clever child to find others, and some she finds may not be among the four; that is fine, the simulator is the judge, so the game never compares her layout with the stored one (the stored solutions only drive the hint ladder).
* **Floating point:** the sim uses `Math.sin`, `Math.cos`, `Math.hypot`, `Math.cbrt`. The tiny differences between engines are covered by the jitter check. Run the sim at the fixed step in both Chrome and WebKit in `puzzles.test.js` is not possible (node only), so the gate's play script (which solves two puzzles in both) is the cross-engine check.

### 10.3 Choices made (so that no option list is left)

* Custom physics instead of matter.js: needed for friction that slows, for exact solvability, for no dependency.
* Free board with 0.5 snap and 15 degree turns, not pegs: forgiving and expressive, yet small enough for a verified solution set.
* Gentle arrival is the rule wherever a plant is **tender** (chapters 2, 4, 5); the hardy plants of chapters 1 and 3 drink at any speed (a jump cannot arrive softly). Which is which is visible on the plant (section 3.5) and enforced by `verify.mjs`: it makes patience a verb and keeps the "too fast" feedback inside the world.
* One virtue moment per puzzle (the wait, the soft path, the mend), no speeches.
* Five chapters of three, because 12 in 4 would give each idea too little room; 15 is also enough for 17 sleepers in the Forest.
* The Forest is both the resting scene and the progress picture: there is no separate progress UI.
* The hint ladder uses the stored solution only to show; success is always decided by the physics.
* Voice: narrator for everything, Audrey for one line; no creature has a voice (the other games give animals none either, and it avoids a cast member sounding like a frog).

### 10.4 Notes for the studio

* **Commit trailer.** The task asked for `Co-Authored-By: Claude Opus 5.6`, while the harness attribution reminder for this run said `Claude Sonnet 5.5`; commits in this run use the harness line.
* **`qa/gate.mjs`**: no change needed. Two observations: (1) its "broken storage" probe finds storage keys by scanning `src/games/<id>/` for string literals starting `sparkle-`: the backup keys of section 8 (`sparkle-marble-run:backup-v1`, `...:backup-new`) will be found too and receive junk, which the game ignores (it never reads backups at start-up); (2) `layout()` warns for controls under 60 px, so a 64 px minimum is fine but the guess stones on a phone must still be 60 px: section 3.7 uses double stones there.
* **Hub.** `src/games/registry.js` only spreads `meta`; there is no tone map in this repo, so `tone: 'dew'` is for the studio hub to colour.
* **Voice test.** `test/voice-speakers.test.js` checks a fixed list `SPEAKING_GAMES` and every game in the registry; adding the `'marble-run'` narrator breaks nothing (the registry loop validates it: F3, speed 0.78, pitch 1 pass). Add `'marble-run'` to that list when the studio wants it asserted.
* **Not done here** (by instruction, this run writes only the design): no game code was changed. The files under `docs/design/` are the only additions: `sim.mjs place.mjs puzzles.mjs solutions.json story.mjs verify.mjs search.mjs curate.mjs render.mjs make-doc.mjs parts/ img/`.
