# Plectrum — design

Date: 2026-07-24

A browser-based MIDI editor for plucked-string instruments, with tablature and
piano-roll views, real-time Web Audio synthesis, and full transport controls.
Used to compose and ship an original Baroque work.

## Goals

1. Edit MIDI in a guitar-native way (tab grid) *and* a contour-native way (piano roll).
2. Play back through physically-modelled plucked-string synthesis — no samples, no network.
3. Support plucked-string instruments from multiple musical cultures via one drop-down.
4. Export Standard MIDI Files.
5. Ship an original two-movement Baroque work composed in the editor.

## Non-goals

- Recording from a MIDI keyboard or audio input.
- Staff notation engraving.
- Microtonal pitch (maqam/perde inflections are approximated to semitones).
- Offline WAV rendering.

## Architecture

No build step, no dependencies. ES modules served over `http://localhost`.

```
index.html      shell, layout, CSS
instruments.js  instrument definitions: tuning, fret model, timbre, region
synth.js        Karplus-Strong string renderer + buffer cache + instrument bus
player.js       transport, lookahead scheduler, loop, metronome, playhead clock
model.js        Score data, undo/redo, midi <-> string/fret mapping
tabview.js      tablature canvas: render + edit
rollview.js     piano-roll canvas: render + edit
midi.js         Standard MIDI File (format 1) writer
app.js          wiring: toolbar, keyboard shortcuts, view toggle, file I/O
pieces/         composed works as data modules
```

### Data model

```js
Score = {
  title, composer, bpm, timeSigNum, timeSigDen, instrument,
  notes: [ { id, start, dur, midi, vel, voice, string? } ]
}
```

`start` and `dur` are in beats (floats). `string` is an optional pin; when absent
the string/fret pair is derived from `midi` and the active instrument. Switching
instruments never mutates pitch — only the tab rendering changes. Notes the
active instrument cannot play are flagged and drawn as unplayable, not deleted.

Undo/redo is a capped snapshot stack of the notes array.

### Instruments

Each entry declares `strings` (MIDI pitches, low to high), a fret model
(`fretted` with a count, `fretless` with a position count, or `open` where each
string is one fixed pitch), a `region` label, and timbre parameters.

| Instrument | Strings | Tuning | Region |
|---|---|---|---|
| Classical guitar | 6 | E A D G B E | Spain / Europe |
| Steel-string guitar | 6 | E A D G B E | Americas |
| Oud | 6 | C F A D G C, fretless | Arab world / Turkey |
| Bağlama (saz) | 3 | G D A | Anatolia |
| Sitar | 4 + sympathetics | G C F G | North India |
| Pipa | 4 | A D E A | China |
| Guzheng | 21 | D pentatonic, open | China |
| Koto | 13 | hirajōshi, open | Japan |
| Shamisen | 3 | B E B (honchōshi), fretless | Japan |
| Kora | 21 | F heptatonic, open | West Africa |
| Charango | 5 | G C E A E, re-entrant | Andes |
| Banjo | 5 | open G, re-entrant | Appalachia |
| Harpsichord | — | keyboard, roll view only | Baroque Europe |

### Synthesis

Extended Karplus-Strong, rendered in JavaScript into an `AudioBuffer` per
(instrument, pitch) and cached on first use. Playback is a `BufferSource` with a
gain envelope; note-off applies a release ramp so a short note damps the string
rather than truncating it.

Per-instrument controls: loop decay, loop damping (one-pole lowpass →
brightness over time), excitation brightness, pluck position (comb filter),
string stiffness (allpass → inharmonicity), and a body-resonance chain of
peaking biquads on the instrument bus. A waveshaper models the sitar's jawari
and the shamisen's sawari buzz. Sitar additionally triggers quiet, long-decay
sympathetic strings whose pitch class matches the played note.

Caches are keyed by instrument and cleared when the instrument changes.

### Transport

Lookahead scheduler on a 25 ms timer with a 200 ms scheduling horizon, timed
against `AudioContext.currentTime`. Play, pause, stop, loop region, tempo,
click-to-seek on the bar ruler, metronome. Playhead position is computed from
the audio clock and drawn on `requestAnimationFrame`.

### Views

Both views are canvases sharing one coordinate system (x = beats × zoom).

- **Tab** — one row per string, high string on top, fret numbers in cleared
  boxes. Open-string instruments draw a pluck dot. Click to place, type digits
  to set fret, drag to move, drag the right edge to resize.
- **Roll** — one row per semitone across the instrument range, notes as rounded
  bars coloured by voice, with a pitch sidebar. Draw by dragging, alt-click to
  delete.

Shared chrome: bar ruler with numbers, loop region, playhead, quantize grid
(1/4 through 1/16, plus triplets), zoom.

## The composition

*Suite in E minor for classical guitar* — original, in the style of J. S. Bach's
lute works.

1. **Prelude** — continuous sixteenth-note broken-chord figuration over a
   composed harmonic frame: tonic prolongation, a descending-fifths sequence
   modulating to the relative major, a return through the parallel minor
   region, a dominant pedal, a diminished-seventh climax, and a Picardy third.
2. **Fughetta** — three voices. Real subject with tonal answer, a countersubject
   in invertible counterpoint, three episodes built from subject fragments,
   middle entries in G major and A minor, a stretto, and a final dominant pedal.

Written as voice-led counterpoint constrained to a real guitar's reach and
range, not generated. The figuration of the Prelude is expanded programmatically
from a hand-composed chord-and-voicing table so the harmonic content stays
readable and editable.

## Verification

- Every instrument loads, renders, and sounds without console errors.
- Playhead stays in sync with audio over a full playthrough.
- Exported MIDI opens in an external player with correct pitches and tempo.
- The composition is inspected in both views and played end to end.
