## 12. Review, round 1: what changed and what was not changed

Two critics reviewed the finished build. Every finding was reproduced; this is what happened to each.

### 12.1 Fixed

* **Picker and kapok taps.** The empty canopy strip and the picker grid were direct children of `.ui`, where `.ui > * { pointer-events: auto }` made them swallow taps: puzzle 3 could not be opened and the Great Kapok could not be reached. The containers are now `pointer-events: none` and only their buttons take taps; the kapok has a tap area of its own (`kapokRect`, the trunk) and `hookState().plants` reports a point on it which no other plant would catch.
* **The false moss line.** The stall line is chosen by what the drop rests on (the segment in `drop.on.mat`): moss, a hard surface (stone, wood), or a flat leaf each have a true line.
* **A drop that sits on a lip.** `watchStill` in `play.js`: if no live drop has moved faster than 0.15 u/s for 4 s, the drops soak in (the same `sink` as before, so a guess resolves too) and the run ends; the Let it go back pod pulses after 2 s of stillness. `sim.js` is unchanged.
* **A way out.** A **Forest** pod in every puzzle and in free play (left column in landscape, second pod of the top row in portrait). Free play reaches the story through the Forest's Go on pod.
* **Hints.** Hint 1 and hint 2 ring the piece the line talks about (`HINT1_KIND`), hint 2 names it ("Pip shows one springy leaf"), Pip hops toward it and Audrey points, and the ghost is drawn at 80 per cent with a moving dashed ring.
* **The first leaf.** In puzzles 1 to 3, after 6 quiet seconds the right basket tile gently pulses; at the 25 s hop a ghost of the first leaf drifts from the tile to its place once.
* **Guessing.** A **Not yet** pod backs out of the stone screen; a drop that sinks on a ledge now resolves the guess.
* **Mending.** The mend line is spoken, and the success line waits 2.6 s behind it.
* **Ending.** Continue after the story leads to the ending (all fifteen woken and not yet seen) or the resting scene (seen); the resting scene's speech leaf stops short of Calm.
* **Picker labels and the seedling switch** (it names its current state: "Any drop" or "Gentle"); the phone speaker is 64 px.
* **Layout.** See 3.1: the board is 11 per cent wider, the soil band under it is 14 per cent of the height, the speech sits in a band on top, Audrey is 28 per cent of the height and Pip stands beside her, free play keeps its slots and Clear in the speech band.
* **Art.** The light of the hour (`paintLight`: a low gold sun for dawn, a morning shaft, a hard top light with dark edges for noon, amber from the right for the afternoon), a darker, crisper middle layer, the plate behind the board halved in blur and veil, pieces with a contact shadow; the dewdrop drawn 2.15 x its physical size with a halo, a dark rim, a caustic crescent and a streak that fades over 0.42 s, ripples, droplets and a glint on every landing and a leaf that bends 1.5 to 5 degrees and springs back; sleepers drawn 140 to 170 px across on dry earth that droop until they drink; Audrey redrawn (face, ears, lashes, freckles, hands with fingers, leaf dress with veins, a fuller ponytail, rim light, ten poses including crouching, pointing and the basket); Pip with a wet gloss; the Forest redrawn (next point); the prologue's first picture (plates of cracked earth, wilted leaves) and a slow push-in on every panel; a hanging chapter sign with a painted medallion; the title with sun shafts and a mossy log; a paper page for grown-ups; speech leaves in three looks (dew, bark, glass); Let it fall as a glass drop; a free-play canopy of its own.
* **The Forest.** Two limbs (bark, moss, ferns, vines; `LIMBS` in `species.js`) carry the seven epiphytes, nine ground plants stand in three rows (far, middle, near) with atmospheric haze on the far ones, the floor is a hazy far hill, a middle bank and near soil with roots, sleepers that have not drunk are small dry seed-mounds (or a moss pad with a seed on a limb), the Great Kapok is a pale ghost until it drinks, the light is the chapter's hour, fireflies drift over the floor once four are awake. `test/forest.test.js` checks that no two sleepers overlap and that none stands where Audrey, Pip, the buttons or the speech leaf are, in both orientations.

* **One Scoop at a Time can no longer be won without the wheel.** Its tray is one wheel and one leaf (it was two leaves), two new stored layouts, a test with 40 000 seeded single-leaf layouts. Any other puzzle won without the piece it exists to teach (`uses`) says "It drinks. Your own way works too." and leaves the chapter idea out.

### 12.2 Not changed, and why

* **"The prologue is five identical screens."** Wrong: the five panels are five different pictures (the dry floor, Audrey beside a ladybird on a huge leaf, Pip with one eye open, the bead growing, the drop and the seedling), as `docs/design/parts/06-art.md` says. The critic's script most likely did not advance past the first. The first picture was weak, though, and was redrawn.
* **"Undo is spoken when the stack is empty."** Wrong: `doUndo` returns before it says anything when there is nothing to undo (the undo sound still plays).
* **"Listeners creep by two per replay."** Not reproduced: after a forced garbage collection the count is flat over eight replays (91 listeners, 238 nodes).
* **"Free play needs a Story pod."** Free play has the Forest pod and the Forest has Go on, two taps to the story; a sixth pod in the left column would stand on Audrey.
* **The first-drop and over-the-root ladder.** The first is intentionally open; the second was widened.
