## 2. Story bible

### 2.1 Virtue and how it is played

**Patience and care for small things.** It is never preached. Four things Audrey does show it:

1. **She waits for the dewdrop.** A drop is not a button press. The bead on the dew leaf swells for 1.6 seconds, shivers, and lets go. She watches it grow (a real property of dew: it gathers slowly).
2. **She slows the water down.** Plants are **hardy** or **tender**, and she can tell which by looking: a tender plant has thin pale leaves and a small continuous tremble, a hardy one has thick dark leaves and stands still. A tender plant drinks only a *gentle* drop (arrival speed under its limit); fast water splashes and it flinches. Chapter 1 (sturdy seedlings) and chapter 3 (the bright clearing, where the lesson is flight and bounce and nothing can arrive softly from a jump) have hardy sleepers only; every sleeper in chapters 2, 4 and 5 is tender. So three chapters in five are decided by slowing down, and the other two let her fly. The way to win a tender puzzle is always the slow path: moss, a longer slope, a catching leaf, a wheel. Patience is the solution, not a lesson about it.
3. **She mends.** A flinch leaves a small curled brown tip on that plant. It stays visible until the plant finally drinks gently, and then the tip uncurls with the line "The tip uncurls. It is mended." Mending is a good act and costs nothing.
4. **She waits for rain she cannot make.** The ending is rain she did not cause. Her last act is to listen.

Pip is the foil: a little impatient (he hops, he points at the fast leaf). He never scolds. After 25 quiet seconds he hops softly: "Pip hops. He is not in a hurry."

### 2.2 Cast

All people come from `src/cast.js`. Only Audrey appears; no other person is needed, and no personal detail about a real person is added.

| Who | Is | Voice |
|---|---|---|
| **Audrey** | The player's part. A thumb-sized forest keeper's apprentice: hair `CAST.audrey.hair` `#E2BD5F` in a ponytail, skin `SKIN` `#F2D0B1`, a leaf cloak, a woven grass satchel. | `who: 'audrey'` (F2). She speaks one line in the whole game (the ending). |
| **Pip** | A red-eyed tree frog (real species: eyes red, body green, flanks blue with cream bars, orange toes). By day these frogs sleep with eyes shut, so a Pip with both eyes open means a very thirsty frog. Never speaks. Croaks "kree" (synth). | none |
| **Narrator** | The storyteller. Warm, plain, a little witty. | `who: 'narrator'`, new entry `'marble-run': { voice: 'F3', speed: 0.78, pitch: 1 }` in `NARRATORS` (the same voice the other games use; no cast member uses F3). |
| The sleepers | 16 plants (section 4.3). Silent. | none |
| Visitors | ladybird, snail, bee, hummingbird, blue morpho butterfly, leaf-cutter ants, a sloth far away in the last scene, fireflies. Silent, drawn small. | none |

### 2.3 Chapters: place, hour, weather, idea

| Ch | Title | Place | Hour and weather | New idea | Puzzles |
|---|---|---|---|---|---|
| 1 | The Dry Floor | forest floor under tree ferns | **dawn**, pale pink mist, long low light | A slope turns falling into sliding | 1 to 3 |
| 2 | The Mossy Bank | a mossy bank beside a thin trickle | **morning**, warm mist, gold shafts through leaves | Moss is rough and slows a drop; a sleeper drinks only softly | 4 to 6 |
| 3 | The Gap | a sunlit clearing, a wide gap between cliff and flowers | **noon**, hard bright light, no mist, bees | Momentum (a fast drop flies) and bounce; predict where it lands | 7 to 9 |
| 4 | The Cradle Log | a fallen log in the amber understory | **afternoon**, thick amber light, drifting pollen | The lever: a heavy or far weight pushes harder; two drops join into one | 10 to 12 |
| 5 | The Great Kapok | the foot of the oldest tree | **dusk to night**, clear sky, fireflies, clouds gathering at the end | The wheel lets water down one scoop at a time; use everything together | 13 to 15 |

### 2.4 Flow of the story

1. **Title** (illustration, section 6.6). **Begin**, or **Continue** and **New game**.
2. **Prologue** (first time only; five illustrated panels, each a tap to continue, **Skip** always visible, 84 px). Then straight into puzzle 1.
3. **Chapter card** at the start of each chapter: the new scene fades up, the title is lettered into a hanging leaf sign, one narrator line, then the first puzzle opens. No button needed: the card is the first moment of the first puzzle (the board is already there; the sign lifts away on the first touch or after 3 seconds).
4. **Puzzles** (section 4). After a bloom: the success line, then three equal big buttons: **Next**, **Again** (let it fall again with the same leaves), **Forest** (look at what has grown).
5. **Chapter rest** after the third puzzle of a chapter: a quiet resting scene. It shows the forest floor with what she woke so far, the chapter closing line, and three equal buttons: **Stay and look**, **Next chapter**, **Free play**. Nothing starts by itself.
6. **Natural pause**: when the rest scene appears for the third time in one sitting (counted from the app opening, not saved), Pip yawns and the narrator says "Pip is yawning. This is a good place to rest." once, with the same three buttons plus **Home**. It is shown once per sitting.
7. **Ending** after puzzle 15 (section 2.7), then the final resting scene; the game is never "over": all puzzles stay replayable from the Forest.

### 2.5 The moral choice that is safe

There is one real choice, in chapter 2 and on, and it is in the play itself: **fast or soft.** A fast route is always possible and always tempting (Pip points at it). It never ends anything. It leaves a curled tip, and mending it is the reward: she goes back (the plant in the Forest shows the curl, and tapping it offers "Give it a gentle drop": that plays the puzzle again). After a gentle bloom the curl is gone for ever.

### 2.6 How each puzzle ends (the success scene)

1. The drop is drunk. The plant's flower opens over 1.4 seconds (ease out), a ring of light, a visitor arrives (ladybird, bee...), Pip hops glad, Audrey raises both arms.
2. The success line is spoken and shown. The species name card slides in: name (Grandstander), a true note (Andika). Tap it to hear the note.
3. Three buttons. Nothing auto-advances.

### 2.7 The ending (after puzzle 15)

The great kapok seedling drinks. A hush: the music bed ducks to nothing for two seconds. The sky greys. The four ending panels play (tap to continue), the last as a living illustration: first rain on every leaf, Pip's eyes open red, fireflies rising. The rain keeps falling softly in the Forest scene from then on (a rain layer that can be turned off with the sound toggle's "calm" setting). The resting scene follows with the three equal buttons.

### 2.8 Every line, final wording

At most 12 words a line, one idea a line, no exclamation marks. `who` is the speaker. Each line is shown as text in the speech leaf (tap the text or the speaker icon to repeat) and spoken. The file `docs/design/story.mjs` is the source of these tables and is checked by `verify.mjs`.

<!--LINES-->
