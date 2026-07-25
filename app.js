// Wiring: toolbar, keyboard, render loop, file I/O.

import { INSTRUMENTS, INSTRUMENT_IDS } from './instruments.js';
import { assignStrings, History, toJSON, fromJSON, sortNotes } from './model.js';
import { Synth } from './synth.js';
import { Player } from './player.js';
import { TabView } from './tabview.js';
import { RollView } from './rollview.js';
import { downloadMidi } from './midi.js';
import { PIECES } from './pieces/index.js';
import { RULER_H, GUTTER_W, beatToX, xToBeat, snap } from './grid.js';

const $ = (id) => document.getElementById(id);

const synth = new Synth();
const history = new History();

const state = {
  view: 'tab',
  zoom: 42,
  scrollX: 0,
  scrollY: 0,
  quantize: 0.25,
  noteLen: 0.5,
  voice: 2,
  position: 0,
  selection: new Set(),
  cursor: null,
  follow: true,
};

let score = PIECES[0].build();
let assignCache = null;
let assignKey = '';

const host = {
  state,
  get score() { return score; },
  set score(s) { score = s; },
  player: null,
  inst: () => INSTRUMENTS[score.instrument],
  assign() {
    const key = `${score.instrument}|${score.notes.length}|${score.notes.reduce((a, n) => a + n.midi + n.start * 7 + (n.string ?? -1), 0)}`;
    if (key !== assignKey) {
      assignKey = key;
      assignCache = assignStrings(score, INSTRUMENTS[score.instrument]);
    }
    return assignCache;
  },
  commit(fn) {
    history.snapshot(score);
    fn();
    sortNotes(score);
    invalidate();
  },
  commitDragged() {
    sortNotes(score);
    invalidate();
  },
  preview(midi, slot = -1) {
    player.preview(midi, slot, state.noteLen * (60 / score.bpm));
  },
  refresh: () => { dirty = true; },
};

const player = new Player(synth);
host.player = player;
player.attach(score, (id) => {
  const a = host.assign().get(id);
  return a && a.playable ? a.string : -1;
});

const tabCanvas = $('tab');
const rollCanvas = $('roll');
const tabView = new TabView(tabCanvas, host);
const rollView = new RollView(rollCanvas, host);
const activeView = () => (state.view === 'tab' ? tabView : rollView);
const activeCanvas = () => (state.view === 'tab' ? tabCanvas : rollCanvas);

let dirty = true;
function invalidate() {
  assignKey = '';
  dirty = true;
}

// --- instrument select --------------------------------------------------------

{
  const sel = $('instrument');
  const byRegion = new Map();
  for (const id of INSTRUMENT_IDS) {
    const inst = INSTRUMENTS[id];
    if (!byRegion.has(inst.region)) byRegion.set(inst.region, []);
    byRegion.get(inst.region).push(id);
  }
  for (const [region, ids] of byRegion) {
    const g = document.createElement('optgroup');
    g.label = region;
    for (const id of ids) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = INSTRUMENTS[id].name;
      g.appendChild(o);
    }
    sel.appendChild(g);
  }
  sel.addEventListener('change', () => setInstrument(sel.value));
}

function setInstrument(id) {
  const wasPlaying = player.playing;
  if (wasPlaying) player.pause();
  score.instrument = id;
  synth.setInstrument(id);
  const inst = INSTRUMENTS[id];
  $('region').textContent = inst.note;
  $('instrument').value = id;
  if (inst.fretModel === 'keyboard' && state.view === 'tab') setView('roll');
  invalidate();
  synth.prewarm(score.notes.map((n) => n.midi));
  if (wasPlaying) player.play();
}

// --- piece select -------------------------------------------------------------

{
  const sel = $('piece');
  for (const p of PIECES) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.title;
    sel.appendChild(o);
  }
  sel.addEventListener('change', () => {
    const p = PIECES.find((x) => x.id === sel.value);
    loadScore(p.build());
  });
}

function loadScore(s) {
  player.stop();
  score = s;
  state.selection.clear();
  state.cursor = null;
  state.scrollX = 0;
  state.position = 0;
  player.attach(score, (id) => {
    const a = host.assign().get(id);
    return a && a.playable ? a.string : -1;
  });
  player.loop.start = 0;
  player.loop.end = player.endBeat;
  $('bpm').value = score.bpm;
  $('pieceTitle').textContent = score.title;
  setInstrument(score.instrument);
  invalidate();
}

// --- transport ----------------------------------------------------------------

function togglePlay() {
  if (player.playing) player.pause();
  else { player.position = state.position; player.play(); }
  $('playBtn').textContent = player.playing ? '❚❚' : '▶';
}

$('playBtn').onclick = togglePlay;
$('stopBtn').onclick = () => {
  player.stop();
  state.position = player.position;
  state.follow = true;
  $('playBtn').textContent = '▶';
  dirty = true;
};
$('loopBtn').onclick = () => {
  player.loop.on = !player.loop.on;
  $('loopBtn').classList.toggle('on', player.loop.on);
  dirty = true;
};
$('metroBtn').onclick = () => {
  player.metronome = !player.metronome;
  $('metroBtn').classList.toggle('on', player.metronome);
};
$('bpm').oninput = (e) => {
  const v = Math.max(30, Math.min(220, +e.target.value || 96));
  score.bpm = v;
};
$('vol').oninput = (e) => { synth.masterVolume = +e.target.value; };
$('zoom').oninput = (e) => { state.zoom = +e.target.value; dirty = true; };
$('quantize').onchange = (e) => { state.quantize = +e.target.value; dirty = true; };
$('noteLen').onchange = (e) => { state.noteLen = +e.target.value; };
$('voice').onchange = (e) => { state.voice = +e.target.value; };

$('undoBtn').onclick = () => { if (history.undo(score)) invalidate(); };
$('redoBtn').onclick = () => { if (history.redo(score)) invalidate(); };

$('midiBtn').onclick = () => downloadMidi(score);
$('saveBtn').onclick = () => {
  const blob = new Blob([toJSON(score)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(score.title || 'score').replace(/[^\w\-]+/g, '-').toLowerCase()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('openBtn').onclick = () => $('fileInput').click();
$('fileInput').onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    loadScore(fromJSON(await f.text()));
    $('piece').selectedIndex = -1;
  } catch (err) {
    alert(`Could not open that file: ${err.message}`);
  }
  e.target.value = '';
};
$('helpBtn').onclick = () => $('help').showModal();

function setView(v) {
  state.view = v;
  tabCanvas.classList.toggle('hidden', v !== 'tab');
  rollCanvas.classList.toggle('hidden', v !== 'roll');
  for (const b of $('viewToggle').children) b.classList.toggle('on', b.dataset.view === v);
  dirty = true;
}
for (const b of $('viewToggle').children) b.onclick = () => setView(b.dataset.view);

// --- pointer ------------------------------------------------------------------

let rulerDrag = null;

function localPoint(ev) {
  const r = activeCanvas().getBoundingClientRect();
  return { x: ev.clientX - r.left, y: ev.clientY - r.top };
}

for (const canvas of [tabCanvas, rollCanvas]) {
  canvas.addEventListener('pointerdown', (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    const { x, y } = localPoint(ev);
    if (y < RULER_H) {
      const beat = Math.max(0, xToBeat(x, state.zoom, state.scrollX));
      if (ev.shiftKey) {
        rulerDrag = { from: snap(beat, state.quantize) };
        player.loop.on = true;
        $('loopBtn').classList.add('on');
      } else {
        state.follow = true;
        state.position = snap(beat, state.quantize);
        player.seek(state.position);
      }
      dirty = true;
      return;
    }
    state.follow = false;
    activeView().pointerDown(x, y, ev);
  });

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = localPoint(ev);
    if (rulerDrag) {
      const beat = snap(Math.max(0, xToBeat(x, state.zoom, state.scrollX)), state.quantize);
      player.loop.start = Math.min(rulerDrag.from, beat);
      player.loop.end = Math.max(rulerDrag.from + (state.quantize || 0.25), beat);
      dirty = true;
      return;
    }
    activeView().pointerMove(x, y, ev);
  });

  const end = (ev) => {
    rulerDrag = null;
    activeView().pointerUp(ev);
    try { canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    state.follow = false;
    if (ev.shiftKey || Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      state.scrollX = Math.max(0, state.scrollX + (ev.shiftKey ? ev.deltaY : ev.deltaX));
    } else if (state.view === 'roll') {
      state.scrollY = Math.max(0, (state.scrollY || 0) + ev.deltaY);
    } else {
      state.scrollX = Math.max(0, state.scrollX + ev.deltaY);
    }
    dirty = true;
  }, { passive: false });
}

// --- keyboard -----------------------------------------------------------------

window.addEventListener('keydown', (ev) => {
  const t = ev.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
  if ($('help').open) return;

  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z') {
    ev.preventDefault();
    if (ev.shiftKey ? history.redo(score) : history.undo(score)) invalidate();
    return;
  }
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;

  if (ev.key === ' ') { ev.preventDefault(); togglePlay(); return; }
  if (ev.key === 'Enter') { ev.preventDefault(); $('stopBtn').click(); return; }
  if (ev.key === 'Tab') {
    ev.preventDefault();
    setView(state.view === 'tab' ? 'roll' : 'tab');
    return;
  }
  if (ev.key.toLowerCase() === 'l') { $('loopBtn').click(); return; }
  if (ev.key.toLowerCase() === 'm') { $('metroBtn').click(); return; }
  if (ev.key === 'Escape') { state.selection.clear(); state.cursor = null; dirty = true; return; }

  if (activeView().key(ev)) ev.preventDefault();
});

// --- render loop --------------------------------------------------------------

let lastCount = -1;
function frame() {
  if (player.playing) {
    state.position = player.displayPosition();
    dirty = true;
    if (state.follow) {
      const w = activeCanvas().clientWidth;
      const x = beatToX(state.position, state.zoom, state.scrollX);
      if (x > w - 140) state.scrollX += x - (w - 140);
      else if (x < GUTTER_W) state.scrollX = Math.max(0, state.position * state.zoom - 40);
    }
  }
  if (dirty) {
    dirty = false;
    activeView().render();

    const bar = Math.floor(state.position / score.timeSigNum) + 1;
    const beat = Math.floor(state.position % score.timeSigNum) + 1;
    $('posLabel').textContent = `bar ${bar} · beat ${beat}`;
    if (score.notes.length !== lastCount) {
      lastCount = score.notes.length;
      $('countLabel').textContent = `${score.notes.length} notes`;
    }
    let bad = 0;
    for (const v of host.assign().values()) if (!v.playable) bad++;
    $('warnLabel').textContent = bad ? `${bad} note${bad > 1 ? 's' : ''} out of reach on this instrument` : '';
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => { dirty = true; });
player.onEnd = () => {
  state.position = 0;
  state.follow = true;
  state.scrollX = 0;
  $('playBtn').textContent = '▶';
  dirty = true;
};

loadScore(score);
player.loop.end = player.endBeat;
frame();

// Handles for the console, and for the QA harness.
window.plectrum = { synth, player, host, state, get score() { return score; } };
