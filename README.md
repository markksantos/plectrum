# Plectrum

A browser MIDI editor for plucked-string instruments, with tablature and
piano-roll views, physically-modelled synthesis, and full transport controls.
No build step, no dependencies, no network requests.

```
cd "~/Developer/Web Apps/plectrum"
python3 -m http.server 8791
open http://localhost:8791
```

## What's in it

**Two views over one score.** Tablature (a row per string, fret numbers on the
string) and piano roll (a row per semitone, notes coloured by voice). Pitch is
the truth; string and fret are derived, so switching instruments never alters a
note. A note the current instrument cannot reach is drawn as a red ✕ on the
string that comes nearest to it, and counted in the status bar.

**Thirteen instruments across nine musical cultures.** Classical and
steel-string guitar, oud, bağlama, sitar, pipa, guzheng, koto, shamisen, kora,
charango, banjo, harpsichord. Each declares its own string count, tuning, fret
model — fretted, fretless, open-string, or keyboard — and timbre.

**Synthesis, not samples.** Every note is an extended Karplus-Strong string
rendered from scratch in JavaScript and cached: a delay line through a one-pole
lowpass (so high partials die faster than low ones, as on a real string), an
allpass for the inharmonicity of short thick strings, a comb filter for the
plucking point, and a peaking-biquad chain modelling the instrument's body. The
sitar and shamisen add a saturating bridge nonlinearity for jawari and sawari
buzz; the sitar also rings its sympathetic strings.

Measured: every instrument tunes within ±5 cents, and decay time spans 0.25 s
(charango) to 1.0 s (guzheng) to fall 20 dB.

**Transport.** Play, pause, stop, loop region, tempo, metronome, click-to-seek.
Notes are scheduled against `AudioContext.currentTime` with a 250 ms lookahead,
so timing does not drift with the UI.

**Export.** Standard MIDI File (format 1, PPQ 480, GM program per instrument)
and JSON save/load.

## Keys

| | |
|---|---|
| `space` | play / pause |
| `return` | stop |
| `tab` | switch view |
| `0`–`9` | set the fret at the tab cursor (two digits read as one number) |
| arrows | move the tab cursor; transpose the roll selection (`shift` = octave) |
| `alt`-click | delete a note |
| `shift`-drag the ruler | set the loop region |
| `L` / `M` | loop / metronome |
| `⌘Z` / `⇧⌘Z` | undo / redo |

## The music

*Suite in E minor* — original, written in this editor in the manner of Bach's
lute works. Both movements are for classical guitar, playable within reach:
zero unreachable notes, nothing above the tenth fret.

**I. Prelude** (48 bars, 760 notes, 2:24). One figuration held throughout while
the harmony carries the argument: a chromatic descending bass through the first
eight bars, a descending-fifths sequence, a turn to the relative major, E7
pulling the music home, a dominant pedal broken by a diminished-seventh climax,
a scalar flourish and a Picardy third. The harmony is composed bar by bar in
`pieces/prelude-e-minor.js`; the figuration patterns expand it into sixteenths.

**II. Fughetta** (32 bars, 416 notes, 1:27). Three voices. A real subject with a
tonal answer — its head stays in E minor, its tail turns real and tips into B
minor — a countersubject, entries in the bass, in G major and in A minor, two
episodes, a stretto at two beats' distance, a dominant pedal and a Picardy
third. Written out note by note in `pieces/fughetta-e-minor.js`.

## Files

| | |
|---|---|
| `instruments.js` | tunings, fret models, timbre parameters |
| `synth.js` | Karplus-Strong renderer, buffer cache, instrument bus |
| `player.js` | transport and lookahead scheduler |
| `model.js` | score, undo/redo, pitch ↔ string/fret assignment |
| `grid.js` | shared canvas chrome |
| `tabview.js` / `rollview.js` | the two editors |
| `midi.js` | SMF writer |
| `app.js` | toolbar, keyboard, render loop |
| `pieces/` | the compositions |
