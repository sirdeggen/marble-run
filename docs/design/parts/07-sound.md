## 7. Sound specification

Character: **water, glass and leaves**. Quiet, soft attacks, short, with one musical idea: every pitched sound is in **D major pentatonic** (D5 587.33, E5 659.25, F#5 739.99, A5 880, B5 987.77, and the octaves), so anything that sounds together is consonant. All through `audio` from `mount` (`audio.tone({ freq, dur, type, gain, slideTo, delay })`, `audio.whoosh(gain)`) or `withMix(audio, (ctx, dest, time) => ...)` for custom nodes. No sound ever has gain above 0.05; a master level is already 0.75. `createSounds(audio, voice)` in `sound.js` exposes the named cues below and rate-limits each cue (`allow(key, ms)`). Silent mode makes `createSounds` return the same object with no-ops.

| Cue | When | Recipe (freq Hz, duration s, wave, gain, extras) |
|---|---|---|
| `press` | any button | `tone(320, .06, 'triangle', .03, slideTo 240)` + `whoosh(.02)` |
| `place` | a piece lands | `tone(330, .07, 'triangle', .03, slideTo 220)`, then `tone(660, .08, 'sine', .022, delay .02)` |
| `turn(step)` | each 15 degrees | `tone(740 + 22 * (step + 4), .03, 'sine', .014)`: the steeper the leaf, the higher the tick |
| `lift` | picked up, dragged | `tone(420, .07, 'sine', .02, slideTo 300)` |
| `undo` | undo | `tone(660, .06, 'sine', .02)` then `tone(550, .08, 'sine', .02, delay .06)` |
| `nudge` | a placement is nudged | `tone(240, .05, 'triangle', .02)` |
| `swell` | bead swell (1.6 s) | one oscillator (`withMix`): sine 300 to 520 Hz exponential over 1.6 s, gain ramps 0 to .014, plus a second partial at 2.01x at .004; released with 80 ms fade |
| `fall` | bead lets go | `tone(1175, .08, 'sine', .04, slideTo 780)` |
| `hit(mat, speed)` | a drop touches a surface faster than 1 u/s, at most once per owner per 80 ms | leaf: `tone(520, .04, 'triangle', .01 + .004 * speed, slideTo 400)`; moss: `whoosh(.012)` and `tone(180, .06, 'sine', .014)`; wood: `tone(260, .04, 'triangle', .016)`; stone: `tone(700, .03, 'sine', .014)`; cap (springy leaf): `tone(300, .12, 'sine', .035, slideTo 620)` (a soft upward bend, never a "boing") |
| `slide` | a drop moving over a surface faster than 1 u/s (a single voice, follows the fastest drop) | `withMix`: white noise through a bandpass at 2.6 kHz (Q 2), gain `0.004 * speed`, smoothed over 60 ms; off when no drop slides |
| `merge` | two drops join | `tone(440, .18, 'sine', .04, slideTo 880)`, `tone(1320, .1, 'sine', .015, delay .05)` |
| `drink` | a gentle drink | D5, F#5, A5, each `.18 s` sine `.045`, 90 ms apart, then `tone(1568, .3, 'sine', .015, delay .24)` |
| `splash` | too fast | `whoosh(.05)` and `tone(880, .1, 'sine', .025, slideTo 300)`: a soft downward "oh", no harshness |
| `soak` | a drop sinks or reaches the soil | `tone(400, .35, 'sine', .012, slideTo 200)` |
| `bloom` | a sleeper opens | five notes up the pentatonic from D5 to B5 over 0.7 s (`triangle` .03 with a `sine` octave at .01), under it a pad: two sines at 293.7 and 440 Hz, gain 0 to .02 over .8 s and out over .6 s |
| `mend` | a curl untwists | `tone(988, .25, 'sine', .02)` then `tone(1319, .3, 'sine', .015, delay .1)` |
| `tip` | the log swings | `tone(150, .12, 'triangle', .03, slideTo 108)` |
| `throw` | the bead is thrown | `tone(300, .25, 'sine', .02, slideTo 900)` |
| `wheel` | while a wheel is turning | one soft `tone(220, .03, 'sine', .012)` every 0.35 s |
| `kree` | Pip glad | `tone(900, .08, 'sine', .03, slideTo 1300)`, then `tone(1300, .1, 'sine', .03, slideTo 900, delay .09)`; twice, with a 0.12 s gap, for a big bloom |
| `hint` | hint ring or ghost | `tone(1318.5, .4, 'sine', .02)` (E6, a small bell) |
| `firefly` | guess firefly | hit: `tone(1975, .2, 'sine', .02)`; miss: `tone(1568, .15, 'sine', .014, slideTo 1975)` |
| `sign` | chapter sign drops | `tone(293.66, .8, 'sine', .03)` and `tone(440, .8, 'sine', .026, delay .25)` |
| `wipe` | leaf wipe | `whoosh(.05)` |

**Ambient bed** (optional, on whenever *sound* is on, off with the toggle, never started before the first tap, never over speech): built in `withMix`: two slow sine pads (one root, one fifth, gain .008 each, with a 0.07 Hz tremolo), plus filtered noise "air" (lowpass 600 Hz, gain .006). Per hour: dawn D3 + A3; morning G3 + D4; noon A3 + E4 with a faint cicada band (noise through a 4 kHz bandpass, gain .004, amplitude-modulated at 30 Hz); afternoon F#3 + C#4; dusk to night D2 + D3 + A3 growing, with frog pulses (sine 500 to 420 Hz, .08 s, every 1.5 to 3.5 s random, gain .006) and crickets (sine 4.2 kHz, 8 pulses of .02 s, every 4 to 7 s, gain .003). Crossfade between hours 1.5 s. While `voice.speak` is pending, the bed ducks to 40 per cent (60 ms down, 400 ms up). The **ending** replaces the bed with rain: noise through a lowpass 4 kHz at gain .012 plus a random pentatonic plink (sine, .12 s, gain .008) every 0.6 to 1.8 s; *calm* turns the rain off.

**Voice.** All lines go through `createVoice({ audio, game: 'marble-run' })`: `speak(text, { who })`. Line audio can be asked for ahead with `voice.prepare(lines)` for the first lines of the next puzzle (the invite, the idea line, the success line). Speaker `audrey` is used for exactly one line (ending panel 3). Only one line plays at a time; a new line cancels the old one. No spoken instruction is ever needed to play: every line is also text.

Add to `src/voice/speakers.js` `NARRATORS`: `'marble-run': { voice: 'F3', speed: 0.78, pitch: 1 }` and nothing else.
