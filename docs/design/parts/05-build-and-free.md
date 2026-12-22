## 5. What she builds, and free play

### 5.1 The Forest (the thing that grows)

The **Forest** is the forest floor of the story, one illustration she can visit at any time (title button **Forest**, success scene **Forest**, rest scenes). It starts as the dry cracked floor of the prologue, with seventeen empty hollows. Every sleeper she wakes blooms there **for ever** at its own place, with a visitor, and a small ambient life (a leaf sway, a ladybird crossing). The forest is the progress display: there are no numbers, stars or ticks anywhere.

* One scene, no scrolling, composed for both orientations (anchors below, in normalised frames: landscape 100 x 75, portrait 75 x 100; a sleeper's size class is its height as a share of the frame height).
* Time of day in the Forest is **late morning**, soft, with the light shafts of chapter 2. After the ending it rains softly (a rain layer: 60 thin streaks, plus rings on the foliage), until she chooses *calm* in the sound toggle.
* Tap a bloomed plant: a card slides in with its name (Grandstander), its true note (Andika), a speaker icon (hear it) and, if it still has a curled tip, **Give it a gentle drop** (opens that puzzle). Tap a hollow that is not yet woken: Pip hops to it and the narrator says "Not woken yet." Never a lock icon, never a count, never "locked". The hollows are shown only as dry cracks with a small dark seed.
* **Chapter shortcuts** are not needed: the Forest has a **Puzzles** leaf button (84 px) which opens the **Pick a puzzle** screen: only puzzles she has already met (done ones and the one she is on) are drawn, each as a small picture of its sleeper in a round leaf frame (no numbers, no ticks, no ghosts of what comes next). Tap one to play it again, any time.

| # | Sleeper (id) | Landscape anchor x, y, size | Portrait anchor x, y, size | Visitor |
|---|---|---|---|---|
| 1 | `heliconia` | 14, 60, 0.20 | 16, 80, 0.14 | ladybird |
| 2 | `fern` | 30, 64, 0.17 | 38, 84, 0.12 | snail |
| 3 | `calathea` | 46, 62, 0.18 | 60, 78, 0.13 | bee |
| 4 | `ginger` | 61, 60, 0.20 | 22, 66, 0.15 | hummingbird (small) |
| 5 | `fiddlehead` | 76, 66, 0.14 | 46, 70, 0.10 | beetle |
| 6 | `nest-fern` | 90, 56, 0.20 | 64, 62, 0.14 | tree ant |
| 7 | `cecropia` | 78, 30, 0.30 | 60, 44, 0.20 | sloth far away |
| 8 | `passionflower` | 22, 30, 0.28 | 14, 48, 0.20 | blue morpho |
| 9 | `bromeliad` | 30, 47, 0.16 | 34, 58, 0.11 | tiny frog (poison dart, blue) |
| 10 | `orchid` | 44, 41, 0.14 | 48, 52, 0.10 | moth |
| 11 | `staghorn` | 88, 40, 0.20 | 68, 50, 0.14 | gecko |
| 12 | `air-plant` | 12, 41, 0.12 | 10, 60, 0.09 | firefly |
| 13 | `slipper-orchid` | 66, 46, 0.14 | 50, 60, 0.10 | bee |
| 14 | `moth-orchid` | 54, 50, 0.13 | 28, 50, 0.09 | moth |
| 15 | `maidenhair` | 6, 54, 0.12 | 8, 72, 0.09 | snail |
| 16 | `vanilla` | 60, 24, 0.22 | 50, 34, 0.15 | hummingbird |
| 17 | `great-kapok` | 50, 14, 0.50 | 38, 22, 0.30 | toucan |

(The anchors are the foot of each plant; plants draw upward from it. Back-to-front draw order is by `y`.)

### 5.2 Free play: the Canopy

Available from the very start (title button **Free play**, leaf-fan icon) and from every rest scene. It is the same board and the same physics with no goal.

* The basket holds every piece in generous numbers: leaf 8, long leaf 4, moss 4, springy leaf 4, dew cup 4, cradle log 2, wheel 2, plus **Dew leaf** (up to 3) and **Seedling** (up to 3).
* A **Dew leaf** is placed anywhere above `y = 3.5`; its panel offers beads **1, 2 or 3** and **small or big drop** (mass 1 or 2). **Let it fall** releases all dew leaves together.
* A **Seedling** is placed anywhere on the board: its panel offers **gentle** (limit 3.4) or **any** (no limit). It blooms with the same animation when it drinks; this counts for nothing.
* **Guess** is available as a button: it lays the ten stones.
* **Three canopies are kept** (three round leaf slots at the top, 84 px each, with a small live thumbnail of what is in them). She picks a slot; the layout is saved at every change. **Clear** (picture of an empty leaf) asks once with a picture and voice before it empties the slot.
* Each saved canopy is also hung as a small leaf-thumbnail in the Forest (the canopy above the bloom), so her own inventions are visited like her puzzles.

### 5.3 What counts as meaningful progress (autosave points)

Autosave (section 8) happens after: every piece placed, moved, turned, swapped or picked up; every run's end; every bloom; every chapter reached; every setting change; every free-play change. Writes are debounced to at most one per 250 ms and also flushed on `pagehide` and `visibilitychange`.
