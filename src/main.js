import '@fontsource-variable/source-serif-4/wght.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/caveat/wght.css';
import './style.css';

import * as THREE from 'three';
import { Pipeline } from './engine/pipeline.js';
import { buildStage } from './engine/stage.js';
import { Book, PW, PH } from './engine/book.js';
import { CameraRig, pose } from './engine/camera.js';
import { updateTweens, tween, wait, ease, clamp, lerp } from './engine/util.js';
import { inkU } from './engine/ink.js';
import { loadFonts, hand, handLines, handWidth, stripMarks, ACCENT } from './engine/type.js';
import {
  PGW, PGH, FIG_TEXT_Y, PRINT_ALPHA, REPLY, lessonLeft, lessonRight, frontLeft, frontRight, quizLeft, reportRight, flapFace,
} from './engine/pages.js';
import { Flap, HandNote, Stamp, stampCanvas } from './engine/widgets.js';
import { sound, unlock } from './engine/audio.js';
import { Narrator } from './engine/voice.js';
import { lessons } from './lessons/index.js';
import { ReportFigure } from './lessons/report.js';
import { Tutor } from './tutor/engine.js';
import { getPredict } from './tutor/items.js';
import { MISCONCEPTIONS } from './tutor/misconceptions.js';
import { ACTIONS } from './ai/actions.js';
import { aiReady, aiOn, askAI } from './ai/client.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('stage');
const veil = document.getElementById('veil');
const ui = document.getElementById('ui');

// ------------------------------------------------------------------------------------------
// world
// ------------------------------------------------------------------------------------------
const pipe = new Pipeline(canvas);
const scene = new THREE.Scene();
const stage = buildStage(scene, pipe.renderer);
const rig = new CameraRig(innerHeight > 1 ? innerWidth / innerHeight : 16 / 9);

const N = lessons.length + 2;          // front matter, the lessons, the closing spread
const QUIZ = N - 1;
const book = new Book(pipe.renderer, N);
scene.add(book.group);

const FIG_AT = [0.775, -0.37];         // where a figure stands on the right-hand page (x, z)
const INK_ALPHA = 0.94;                // fresh ink; printed drawings are paler (PRINT_ALPHA)
const POSE = {
  lamp: pose([-0.5, 1.5, -2.55], 2.7, 0.5, 0.08),
  closed: pose([0.75, 0.3, 0.05], 3.7, -0.22, 0.78),
  spread: pose([0, 0.1, 0.16], 4.3, 0, 0.97),
  read: pose([-0.74, 0.2, 0.22], 3.0, 0.04, 1.14),
};

// ------------------------------------------------------------------------------------------
// the reader
// ------------------------------------------------------------------------------------------
let storage = null;
try { storage = window.localStorage; storage.getItem('x'); } catch { storage = null; }
const tutor = new Tutor({ storage: params.has('check') ? null : storage });   // a self-check must not leave marks on the reader
const st = {};
function readFlags() {
  for (const L of lessons) {
    const f = tutor.flags(L.id);
    st[L.id] = {
      choice: f.predicted, lifted: f.explained, done: f.challenge,
      options: Object.fromEntries((L.options || []).map((o) => [o.id, o.value])), notes: [], tnote: [], reply: [],
    };
  }
}
readFlags();
const quiz = { item: null, choice: null, index: 0, answered: 0, left: 0, tag: '', reply: [] };

// ------------------------------------------------------------------------------------------
// pages: rendered on demand, kept only for the spreads next to the open one
//
// A lesson page is drawn in one of three states:
//   'rest'  not the open spread: flap, pencil notes, stamp and the figure's printed drawing are in the image
//   'pen'   open, figure not yet standing: the right-hand page still carries the printed drawing
//   'live'  open, figure standing: moving parts are real objects and the paper under the figure is bare
// ------------------------------------------------------------------------------------------
const cache = new Map();
const prints = new Map();
const maxAniso = pipe.renderer.capabilities.getMaxAnisotropy();

/** Print every figure once, flat and from straight above, exactly as the pen will later draw it. */
function makePrints() {
  const W = 1024, H = Math.round((W * PH) / PW);
  const cam = new THREE.OrthographicCamera(-PW / 2, PW / 2, PH / 2, -PH / 2, 0.1, 20);
  cam.up.set(0, 0, -1);
  cam.position.set(PW / 2, 6, 0);
  cam.lookAt(PW / 2, 0, 0);
  for (const L of lessons) {
    const fig = new L.Figure({ report: env.report });       // a silent copy, only for the printer
    fig.build();
    fig.bakePen();
    scene.add(fig.root);
    fig.place(FIG_AT[0], 0.2, FIG_AT[1]);
    inkU.uPen.value = 1.05; inkU.uFill.value = 0;
    const px = pipe.printInk(scene, cam, W, H, 1.5);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d'), img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const src = (H - 1 - y) * W * 4, dst = y * W * 4;
      for (let x = 0; x < W; x++) {
        const i = dst + x * 4;
        img.data[i] = 28; img.data[i + 1] = 36; img.data[i + 2] = 51; img.data[i + 3] = px[src + x * 4 + 3];
      }
    }
    g.putImageData(img, 0, 0);
    prints.set(L.id, c);
    warm(fig);
  }
  pipe.donePrinting();
}

/**
 * Draw a figure once, fully standing and lit, behind the opening veil. Every shader variant it uses
 * (ink, glass, glow, beads, dashed lines, labels, shadows, outlines) is compiled now, so the first
 * time the reader meets it nothing has to compile while it is moving.
 */
function warm(fig) {
  fig.setLift(1);
  inkU.uPen.value = 1.05; inkU.uFill.value = 1;
  fig._fade(1);
  book.leaf.visible = true;
  pipe.render(scene, rig.camera, 0, 1 / 60);
  book.leaf.visible = false;
  fig.retire();
}

/** The same for the things that live on a page: flap, pencil notes, stamp, and the report figure. */
function warmWidgets() {
  const y = book.topY('L');
  const flap = new Flap('L', [300, 1400, 1000, 240], y);
  flap.shape(0.5);
  const note = new HandNote('L', [48, 500, 244, 300], y);
  note.set(['x'], { write: false });
  const stamp = new Stamp('L', [170, 1700], y, 1);
  stamp.show();
  scene.add(flap.group, note.mesh, stamp.mesh);
  const fig = new ReportFigure(env);
  fig.build();
  fig.bakePen();
  scene.add(fig.root);
  fig.place(FIG_AT[0], 0.2, FIG_AT[1]);
  warm(fig);
  // keep their materials (and so their compiled shaders); free only what is big
  for (const o of [flap.group, note.mesh, stamp.mesh]) {
    o.traverse((x) => { x.geometry?.dispose(); x.material?.map?.dispose(); });
    o.removeFromParent();
  }
}

/** When a spread is not the open one, its moving parts are printed into the page image. */
function bake(L, side, r) {
  const g = r.canvas.getContext('2d'), S = st[L.id];
  if (side === 'L') {
    const [fx, fy, fw, fh] = r.flap;
    if (!S.lifted) g.drawImage(flapFace(fw, fh), fx, fy);
    else { g.fillStyle = '#e4d9c0'; g.fillRect(fx, fy - 14, fw, 26); g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(fx, fy + 12, fw, 3); }
    if (S.done) { g.globalAlpha = 0.9; g.drawImage(stampCanvas(L.n), r.stamp[0] - 95, r.stamp[1] - 95, 190, 190); g.globalAlpha = 1; }
    S.notes.forEach((ln, i) => hand(g, typeof ln === 'string' ? ln : ln.t, r.notes[0] + 4, r.notes[1] + 4 + i * 44, { size: 38 }));
    S.reply.forEach((ln, i) => {
      const x = r.reply[0] + 4, y = r.reply[1] + 4 + i * REPLY.lh;
      const x0 = ln.lead ? hand(g, ln.lead.t, x, y, { size: REPLY.size, color: ln.lead.color, weight: 700 }) + REPLY.size * 0.3 : 0;
      hand(g, ln.t, x + x0, y, { size: REPLY.size });
    });
  } else {
    S.tnote.forEach((ln, i) => hand(g, ln.t, 178 + 4, r.noteY + 4 + i * 50, { size: 48, color: ln.color, weight: ln.weight }));
  }
}

function renderPage(s, side, state) {
  if (s === 0) return side === 'L' ? frontLeft() : frontRight(lessons, QUIZ * 2);
  if (s === QUIZ) return side === 'L' ? quizLeft(quiz, s * 2, state === 'rest') : reportRight(tutor.report(), lessons, s * 2 + 1);
  const L = lessons[s - 1];
  const r = side === 'L'
    ? lessonLeft(L, getPredict(L.id), st[L.id], s * 2)
    : lessonRight(L, st[L.id], s * 2 + 1, state === 'live' ? null : prints.get(L.id));
  if (state === 'rest') bake(L, side, r);
  return r;
}

function page(s, side, state = 'rest', force = false) {
  const key = side + s;
  let e = cache.get(key);
  if (!e) {
    const r = renderPage(s, side, state);
    const tex = new THREE.CanvasTexture(r.canvas);     // no colour space: decoded in the page shader, 50x faster to upload
    tex.anisotropy = maxAniso;
    e = { tex, regions: r.regions, meta: r, state };
    cache.set(key, e);
  } else if (force || e.state !== state) {
    const r = renderPage(s, side, state);
    e.tex.image = r.canvas; e.tex.needsUpdate = true;
    e.regions = r.regions; e.meta = r; e.state = state;
  }
  return e;
}

function prune() {
  for (const [key, e] of cache) {
    if (Math.abs(Number(key.slice(1)) - cur) > 1) { e.tex.dispose(); cache.delete(key); }
  }
}

// ------------------------------------------------------------------------------------------
// one open spread: its figure and the things that move on its pages
// ------------------------------------------------------------------------------------------
let cur = 0;
let kit = {};
let busy = true;
let mode = 'spread';
let holdFig = 0;
let time = 0;
let nudged = 0;
let glass = false;                     // the pointer is over words: hold the reading glass there

const env = {
  sound,
  report: () => tutor.report(),
  onLift: (fig) => {
    // the drawing leaves the paper: from here on the page under the figure is bare
    if (kit.lesson) { kit.rState = 'live'; page(cur, 'R', 'live'); }
    holdFig = time + 2.6; setMode('figure');
    // the first time a figure stands up in a sitting, the book says what it is
    if (kit.lesson && fig === kit.figure && narrator.enabled && !heard.has(kit.lesson.id)) narrate(fig, kit.lesson.id);
    else if (kit.lesson) wait(8).then(coach);
  },
  onNotes: () => { kit.notesDirty = true; },
  onExperiment: (key) => {
    if (!kit.lesson) return;
    const r = tutor.observe({ type: 'experiment', lesson: kit.lesson.id, key });
    if (!r.repeat) { refreshNote(); updateMeter(); }
  },
  onChallenge: () => {
    if (!kit.lesson) return;
    const S = st[kit.lesson.id];
    if (S.done) return;
    S.done = true;
    tutor.observe({ type: 'challenge', lesson: kit.lesson.id });
    kit.stamp.thunk().then(() => { sound('stamp'); rig.bump(0.014); });
    refreshNote(); updateMeter();
  },
  setOption: (id, i) => setOption(id, i),
};

function enter(s, { quick = false } = {}) {
  cur = s;
  const lesson = s > 0 && s < QUIZ;
  const eL = page(s, 'L', 'live'), eR = page(s, 'R', lesson ? 'pen' : 'live');
  book.setPage('L', eL.tex); book.setPage('R', eR.tex);
  kit = { s, rState: lesson ? 'pen' : 'live' };
  const yL = book.topY('L'), yR = book.topY('R');
  let fig = null;
  if (lesson) {
    const L = (kit.lesson = lessons[s - 1]), S = st[L.id];
    kit.flap = new Flap('L', eL.meta.flap, yL);
    if (S.lifted) kit.flap.shape(1);
    kit.notes = new HandNote('L', eL.meta.notes, yL, { size: 38, lh: 44 });
    kit.stamp = new Stamp('L', eL.meta.stamp, yL, L.n);
    if (S.done) kit.stamp.show();
    kit.tnoteRect = [178, eR.meta.noteY, 1230, Math.max(120, PGH - eR.meta.noteY - 96)];
    kit.tnote = new HandNote('R', kit.tnoteRect, yR, { size: 48, lh: 50, tilt: -0.012 });
    scene.add(kit.flap.group, kit.notes.mesh, kit.stamp.mesh, kit.tnote.mesh);
    // the book's reply to the prediction, under the three answers
    kit.reply = replyNote(eL.meta.reply);
    if (S.choice !== null && !S.reply.length) {
      const item = getPredict(L.id);
      S.reply = replyLines(bookReply(item, S.choice), eL.meta.reply[2] - 16, verdict(S.choice === item.correct)).lines;
    }
    if (S.reply.length) kit.reply.set(S.reply, { write: false });
    fig = new L.Figure(env);
    fig.build();
    for (const [id, v] of Object.entries(S.options)) fig.setOption(id, v);
  } else if (s === QUIZ) {
    if (!quiz.item && quiz.choice === null) loadQuestion();
    const q = page(s, 'L', 'live', true);
    if (quiz.choice !== null && q.meta.reply) { kit.reply = replyNote(q.meta.reply); kit.reply.set(quiz.reply, { write: false }); }
    fig = new ReportFigure(env);
    fig.build();
  }
  if (fig) {
    fig.bakePen();
    scene.add(fig.root);
    fig.place(FIG_AT[0], yR + 0.002, FIG_AT[1]);
    kit.figure = fig;
    pipe.inkAlpha = INK_ALPHA;
    fig.reveal({ quick });
  }
  refreshNote(false);
  updateUI();
  if (narrator.enabled) narrator.preload([lessons[s - 1]?.id, lessons[s]?.id]);      // this lesson's voice and the next one's
  setTimeout(prune, 400);
}

async function leave() {
  hideCard();
  narrator.hush();
  asking++; slipHide(); askIn.blur();
  if (kit.reply) kit.reply.dead = true;
  setMode('spread');
  if (kit.figure) {
    // the figure sinks back into the paper and its lines pale to the weight of print
    const a0 = pipe.inkAlpha, a1 = kit.lesson ? PRINT_ALPHA : 0;
    const pale = tween(0.32, (k) => { pipe.inkAlpha = lerp(a0, a1, k); }, ease.in);
    await kit.figure.retract();
    await pale;
  }
  if (kit.lesson) {
    const S = st[kit.lesson.id];
    S.notes = kit.notes.lines.slice();
    S.tnote = kit.tnote.lines.map((l) => (typeof l === 'string' ? { t: l } : l));
  }
  page(cur, 'L', 'rest', true); page(cur, 'R', 'rest', true);
  kit.figure?.dispose();
  for (const w of [kit.flap, kit.notes, kit.stamp, kit.tnote, kit.reply]) w?.dispose();
  kit = {};
}

async function goTo(target, after) {
  target = clamp(target, 0, N - 1);
  if (busy || target === cur) return;
  busy = true;
  await leave();
  const dir = Math.sign(target - cur), steps = Math.abs(target - cur);
  // every page image the turn will show is drawn and sent to the GPU now, while nothing is moving
  for (let i = 1; i <= steps; i++) {
    for (const side of ['L', 'R']) pipe.renderer.initTexture(page(cur + dir * i, side).tex);
  }
  if (steps > 1) sound('riffle');
  for (let i = 0; i < steps; i++) {
    const from = cur, to = cur + dir, last = i === steps - 1;
    const tex = dir > 0
      ? { front: page(from, 'R').tex, back: page(to, 'L').tex, under: page(to, 'R').tex }
      : { back: page(from, 'L').tex, front: page(to, 'R').tex, under: page(to, 'L').tex };
    if (last) sound('page');
    await book.turn(dir, tex, last ? 0.9 : 0.3, last ? ease.inOut : ease.inOutSine);
    cur = to;
  }
  enter(target);
  busy = false;
  after?.();
  // arrow keys pressed while the leaf was still in the air
  if (nudged) { const n = nudged; nudged = 0; goTo(cur + n); }
}

/** One page forward or back; presses during a turn are remembered, not lost. */
function nudge(dir) {
  if (busy) { if (book.open > 0.99) nudged = clamp(nudged + dir, -3, 3); return; }
  goTo(cur + dir);
}

// ------------------------------------------------------------------------------------------
// what the reader can do on a page
// ------------------------------------------------------------------------------------------
function redraw(side) { page(cur, side, side === 'L' ? 'live' : kit.rState || 'live', true); }

function choose(i) {
  const L = kit.lesson, S = st[L.id];
  if (S.choice !== null) return;
  S.choice = i;
  tutor.observe({ type: 'predict', lesson: L.id, choice: i });
  const item = getPredict(L.id), right = i === item.correct;
  sound(right ? 'chime' : 'tick');
  redraw('L');                       // the tick or cross, and which answer was the right one
  kit.flap.refuse();
  updateMeter();
  refreshNote();                     // what to try next, pencilled under the figure
  replyTo(kit.reply, S, item, i, { lead: verdict(right) });
}

async function liftFlap() {
  const L = kit.lesson, S = st[L.id];
  if (S.lifted || kit.lifting) return;
  if (S.choice === null) {
    sound('no');
    kit.flap.refuse();
    flashCard({ k: 'Not yet', html: 'Tick one of the three answers first. A guess you commit to teaches more than an answer you read.' });
    return;
  }
  kit.lifting = true;
  S.lifted = true;
  redraw('L');
  sound('flap');
  holdFig = 0; if (!free) setMode('read');
  tutor.observe({ type: 'explain', lesson: L.id });
  await kit.flap.lift();
  kit.lifting = false;
  refreshNote(); updateMeter();
}

function setOption(id, i) {
  const L = kit.lesson;
  if (!L) return;
  st[L.id].options[id] = i;
  kit.figure?.setOption(id, i);
  sound('tick');
  redraw('R');
}

/** The tutor's pencilled note under the figure: what it thinks you believe, and what to try. */
function refreshNote(write = true) {
  if (!kit.lesson || !kit.tnote) return;
  const S = st[kit.lesson.id];
  if (S.choice === null) { kit.stage = null; return; }
  const note = tutor.noteFor(kit.lesson.id);
  const lines = note.lines.map((t) => ({ t }));
  if (note.stage) lines.push({ t: 'show me', color: ACCENT, weight: 700, underline: true });
  kit.stage = note.stage;
  const key = JSON.stringify(lines);
  if (key === kit.noteKey) return;
  kit.noteKey = key;
  if (write) kit.tnote.rewrite(lines); else kit.tnote.set(lines, { write: false });
}

function loadQuestion() {
  const it = tutor.nextItem();
  const asked = tutor.state.asked.length;
  const L = it && lessons.find((l) => l.id === it.lesson);
  quiz.item = it; quiz.choice = null; quiz.reply = []; quiz.index = asked + 1; quiz.answered = asked;
  quiz.left = it ? 18 - asked - 1 : 0;
  quiz.tag = L ? `Class ${L.cls}  ·  ${L.chapterTitle}` : it ? it.lesson : '';
}

function answerQuiz(i) {
  if (!quiz.item || quiz.choice !== null) return;
  quiz.choice = i;
  const r = tutor.observe({ type: 'quiz', item: quiz.item.id, choice: i });
  quiz.answered = tutor.state.asked.length;
  sound(r.correct ? 'chime' : 'no');
  redraw('L'); redraw('R');
  kit.figure?.sync?.();
  updateMeter();
  // the page has just printed "good job!" or "not quite."; the tutor adds why, in pencil, under it
  dropReply();
  const rect = cache.get('L' + cur)?.meta.reply;
  if (rect) { kit.reply = replyNote(rect); replyTo(kit.reply, quiz, quiz.item, i, { short: true }); }
}

function clickRegion(r) {
  switch (r.kind) {
    case 'option': return choose(r.index);
    case 'flap': return liftFlap();
    case 'choice': return setOption(r.option, r.index);
    case 'goto': return goTo(r.spread);
    case 'quizopt': return answerQuiz(r.index);
    case 'next': sound('tick'); dropReply(); loadQuestion(); return redraw('L');
    case 'stage': if (!free) setMode('figure'); holdFig = time + 6; return kit.figure?.stage(kit.stage);
    case 'recommend': {
      const L = lessons.find((l) => l.id === r.lesson);
      if (L) goTo(L.n, () => { if (r.stage) wait(3.2).then(() => { if (kit.lesson?.id === L.id) { holdFig = time + 6; setMode('figure'); kit.figure?.stage(r.stage); } }); });
      return;
    }
    case 'turn': return nudge(r.dir);
    default:
  }
}

// ------------------------------------------------------------------------------------------
// the little interface on top: where you are, how you are doing, and text large enough to read
// ------------------------------------------------------------------------------------------
ui.innerHTML = `
  <button class="pill" id="voice" aria-pressed="true" title="Turn the narration on or off (M)">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.6h3.1L11.6 6v12l-4.5-3.6H4z"/><path class="w" d="M15 9.3a4 4 0 0 1 0 5.4M17.6 6.8a7.6 7.6 0 0 1 0 10.4"/><path class="x" d="M15.4 9.6l4.8 4.8M20.2 9.6l-4.8 4.8"/></svg>
    <span>Voice on</span>
  </button>
  <div class="pill" id="capsule">
    <button id="prev" aria-label="Previous page">‹</button>
    <div class="where" id="where" title="Contents"><small></small><b></b></div>
    <button id="next" aria-label="Next page">›</button>
  </div>
  <div class="pill" id="meter" title="What the book predicts you would score on a fresh question">
    <svg viewBox="0 0 32 32"><circle class="track" cx="16" cy="16" r="12"/><circle class="arc" cx="16" cy="16" r="12" stroke-dasharray="75.4" stroke-dashoffset="75.4"/></svg>
    <span></span><small>predicted</small>
  </div>
  <div class="pill" id="corner">
    <button id="help" aria-label="How to get around" title="How to get around">?</button>
    <button id="home" title="Put the camera back (Esc)">Reset view</button>
  </div>
  <div id="tips" role="note">
    <div class="k">Getting around</div>
    <dl>
      <dt>Scroll</dt><dd>come closer, step back</dd>
      <dt>Drag</dt><dd>look around the desk</dd>
      <dt>Right-drag</dt><dd>slide across it</dd>
      <dt>Double-click</dt><dd>put the camera back</dd>
      <dt>Right-click</dt><dd>reading glass, on and off</dd>
      <dt>← →</dt><dd>turn the page</dd>
      <dt>Space</dt><dd>run the figure</dd>
      <dt>M</dt><dd>voice, on and off</dd>
    </dl>
  </div>
  <form class="pill" id="ask" autocomplete="off">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.2L16.6 4.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19z"/><path d="M14.8 6l3.2 3.2"/></svg>
    <input id="askq" type="text" maxlength="200" placeholder="Ask the book about this page" aria-label="Ask the book about this page" enterkeyhint="send" />
    <button type="submit" aria-label="Ask">↵</button>
  </form>
  <div id="slip" aria-live="polite"></div>
  <div id="said" role="status"></div>
  <div id="card"></div>`;
document.body.classList.add('hidden-ui');
const $ = (id) => document.getElementById(id);
$('prev').onclick = () => nudge(-1);
$('next').onclick = () => nudge(1);
$('where').onclick = () => goTo(0);
$('meter').onclick = () => goTo(QUIZ);

function updateUI() {
  const small = $('where').querySelector('small'), b = $('where').querySelector('b');
  if (cur === 0) { small.textContent = 'Prayog'; b.textContent = 'Contents'; }
  else if (cur === QUIZ) { small.textContent = 'The reader'; b.textContent = 'Check yourself'; }
  else { const L = lessons[cur - 1]; small.textContent = `Class ${L.cls} · Chapter ${L.chapter}`; b.textContent = L.title; }
  $('prev').disabled = cur === 0; $('next').disabled = cur === N - 1;
  document.body.classList.toggle('can-ask', aiOn() && cur > 0 && cur < QUIZ);      // only where there is a page to ask about, and a tutor to ask
  updateMeter();
}

function updateMeter() {
  const r = tutor.report();
  const p = r.readiness;
  $('meter').querySelector('.arc').style.strokeDashoffset = String(75.4 * (1 - p));
  $('meter').querySelector('span').textContent = `${Math.round(p * 100)}%`;
}

// ------------------------------------------------------------------------------------------
// the voice: the first time a figure stands up, the book says what it is and the figure acts it out
// ------------------------------------------------------------------------------------------
const said = $('said');
const heard = new Set();
const narrator = new Narrator({
  onCaption: (line) => { if (line) said.textContent = line; said.classList.toggle('on', !!line); },
});
narrator.enabled = !(params.get('voice') === '0' || params.has('check') || storage?.getItem('prayog.voice') === 'off');
$('voice').onclick = () => setVoice(!narrator.enabled);
showVoice();

/** The switch says what state it is in, in words. */
function showVoice() {
  const on = narrator.enabled, b = $('voice');
  b.classList.toggle('off', !on);
  b.setAttribute('aria-pressed', String(on));
  b.querySelector('span').textContent = on ? 'Voice on' : 'Voice off';
}

function narrate(fig, id) {
  heard.add(id);
  fig.narrated = true;
  kit.acting = true;
  narrator.play(id, {
    // a named line has begun: the figure does what is being said, unless the reader already has hold of it
    onCue: (name) => {
      if (kit.figure !== fig || !fig.live || !kit.acting) return;
      if (name === 'yours' || pointer.drag) handOver(); else fig.cue(name);
    },
    onEnd: () => { if (kit.figure === fig) handOver(); },
    onBlocked: () => { fig.narrated = false; },
  });
}

/** From here the figure is the reader's: the voice may carry on, but the book stops moving things itself. */
function handOver() {
  if (!kit.acting) return;
  kit.acting = false;
  if (kit.figure?.live) kit.figure.cue('yours');
  coach();
}

function setVoice(on) {
  narrator.setEnabled(on);
  try { storage?.setItem('prayog.voice', on ? 'on' : 'off'); } catch { /* private window */ }
  showVoice();
  sound('tick');
  // switched back on while a figure is standing: say it again from the top
  if (on && kit.lesson && kit.figure?.live) narrate(kit.figure, kit.lesson.id);
}

// ------------------------------------------------------------------------------------------
// getting around: a card of the gestures, shown once when the first figure is handed over
// ------------------------------------------------------------------------------------------
const tips = $('tips');
let coached = false, usedCam = false;
function coach() {
  if (coached || usedCam || params.has('check')) return;
  coached = true;
  tips.classList.add('on');
  setTimeout(() => tips.classList.remove('on'), 9000);
}
$('help').onclick = () => { coached = true; tips.classList.toggle('on'); };
$('home').onclick = () => { holdFig = 0; setMode('spread'); };

// ------------------------------------------------------------------------------------------
// the book answers an answer, on the spot: a verdict at once, then a sentence from the tutor
// (Claude when it can be reached, otherwise the book's own prepared words)
// ------------------------------------------------------------------------------------------
const GREEN = '#1f6b3a';
const firstSentence = (s) => (stripMarks(s).match(/^.*?[.!?](?=\s|$)/) || [stripMarks(s)])[0];
const verdict = (right) => ({ t: right ? 'Good job!' : 'Not quite.', color: right ? GREEN : ACCENT, weight: 700 });

/** What the book says about an answer by itself: the key, and the first line of its reason. */
function bookReply(item, choice, short = false) {
  const right = choice === item.correct;
  const key = stripMarks(item.options[item.correct]).replace(/\.$/, '');
  if (short) {     // the quiz prints the whole reason underneath, so only point at it
    const idea = MISCONCEPTIONS[item.misconceptions?.[choice]]?.label;
    return right ? 'Exactly so. The reason is set out below.' : `The answer is: ${key}.${idea ? ` It is tempting to think: ${idea.toLowerCase()}.` : ''}`;
  }
  return right ? firstSentence(item.why) : `The answer is: ${key}. ${firstSentence(item.why)}`;
}

function replyLines(text, width, lead) {
  const first = lead ? handWidth(lead.t, { size: REPLY.size, weight: 700 }) + REPLY.size * 0.3 : 0;
  const ls = handLines(text, width, { size: REPLY.size, first, max: REPLY.lines });
  return { first, lines: (ls.length ? ls : ['']).map((t, k) => (k === 0 && lead ? { lead, t } : { t })) };
}

function replyNote(rect) {
  const note = new HandNote('L', rect, book.topY('L'), { size: REPLY.size, lh: REPLY.lh, tilt: 0 });
  scene.add(note.mesh);
  return note;
}
function dropReply() {
  if (!kit.reply) return;
  kit.reply.dead = true; kit.reply.dispose(); kit.reply = null;
}

async function replyTo(note, store, item, choice, { lead = null, short = false } = {}) {
  store.reply = lead ? [{ lead, t: '' }] : [];
  note.rewrite(store.reply);
  // if the tutor takes more than a moment, three pencil dots show that something is being written
  let waiting = true;
  wait(1.3).then(() => {
    if (!waiting || note.dead) return;
    note.lines = [lead ? { lead, t: '. . .' } : { t: '. . .' }];
    note.shown = [1];
    note.draw();
  });
  // the verdict is on the page at once; the reason follows as soon as the tutor has it (never sooner than the pen)
  const [ans] = await Promise.all([
    askAI({ kind: 'feedback', item: item.id, choice, state: kit.figure?.snapshot?.() ?? {} }, 12000),
    wait(0.55),
  ]);
  waiting = false;
  const { first, lines } = replyLines(ans.ok && ans.text ? ans.text : bookReply(item, choice, short), note.rect[2] - 16, lead);
  store.reply = lines;
  if (note.dead) return;
  // carry on from the verdict that is already on the paper rather than writing it twice
  note.lines = lines;
  note.shown = lines.map((_, k) => (k === 0 && lead ? Math.min(0.92, (first + 12) / note.canvas.width) : 0));
  note.draw();
  if (!note.busy) note._write();
  sound('pen', Math.min(1.5, 0.3 + lines.join(' ').length * 0.008));
}

// ------------------------------------------------------------------------------------------
// ask the book: one question about the open page, answered in pencil and, where it can be, by the
// figure itself. Only physics and this book: the server refuses anything else (server/tutor.js).
// ------------------------------------------------------------------------------------------
const slip = $('slip'), askIn = $('askq');
let asking = 0;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function slipShow(html) { slip.innerHTML = html; slip.classList.add('on'); }
function slipHide() { slip.classList.remove('on'); }

/** Before anything is typed: three questions worth asking on this page. */
function suggest() {
  const L = kit.lesson;
  if (!L || askIn.value.trim()) return;
  const qs = ACTIONS[L.id]?.ask || [];
  slipShow(`<div class="k">Ask about this page</div><div class="chips">${qs.map((q) => `<button type="button" class="chip">${esc(q)}</button>`).join('')}</div><div class="fine">Physics and this book only.</div>`);
}

async function ask(question) {
  const L = kit.lesson, fig = kit.figure;
  question = String(question).trim();
  if (!L || !fig || question.length < 2) return;
  const id = ++asking;
  askIn.value = ''; askIn.blur();
  const head = `<button type="button" class="x" aria-label="Close">×</button><div class="q">${esc(question)}</div>`;
  slipShow(`${head}<div class="a wait"><i></i><i></i><i></i></div>`);
  const believes = tutor.report().misconceptions.filter((m) => m.lesson === L.id && m.status === 'active').map((m) => m.id).slice(0, 2);
  const ans = await askAI({ kind: 'ask', lesson: L.id, question, state: fig.snapshot?.() ?? {}, believes }, 26000);
  if (id !== asking) return;
  const text = ans.ok ? ans.text
    : ans.reason === 'busy' ? 'Too many questions at once. Give me a minute, then ask again.'
      : 'I could not reach my tutor just now. Try again in a moment.';
  slipShow(`${head}<div class="a">${esc(text).split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ')}</div>`);
  sound('pen', Math.min(1.6, 0.3 + text.length * 0.01));
  if (ans.ok && ans.actions?.length && kit.figure === fig) perform(fig, ans.actions);
}

/** The figure carries out what the tutor asked for, one step after another, unless the reader takes over. */
async function perform(fig, steps) {
  const run = (kit.run = (kit.run || 0) + 1);
  handOver();
  narrator.hush();
  if (!free) { holdFig = time + 45; setMode('figure'); }
  await wait(0.5);
  for (const s of steps) {
    if (kit.run !== run || kit.figure !== fig || !fig.live) return;
    await fig.act?.(s.do, s.value);
    await wait(0.3);
  }
  if (kit.run === run) holdFig = time + 2.5;
}

$('ask').addEventListener('submit', (e) => { e.preventDefault(); ask(askIn.value); });
askIn.addEventListener('focus', suggest);
askIn.addEventListener('input', () => { if (!askIn.value.trim()) suggest(); else if (slip.querySelector('.chips')) slipHide(); });
askIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { askIn.blur(); slipHide(); } });
slip.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (chip) ask(chip.textContent);
  else if (e.target.closest('.x')) { asking++; slipHide(); }
});

const card = $('card');
let cardTimer = 0;
function showCard(c, x, y) {
  card.innerHTML = `${c.k ? `<div class="k">${c.k}</div>` : ''}${c.big ? `<div class="big">${c.big}</div>` : ''}<div>${c.html || ''}</div>`;
  const w = Math.min(430, innerWidth * 0.46), h = card.offsetHeight;
  let left = x + 22, top = y - h - 22;
  if (glassOn && glass) {
    // clear of the reading glass: above it when there is room, otherwise below
    const half = pipe.lens.h / 2 + 18;
    left = x - w / 2;
    top = y - half - h > 10 ? y - half - h : y + half;
  } else if (top < 10) top = y + 30;         // above the pointer when there is room, otherwise below it
  card.style.left = `${clamp(left, 12, innerWidth - w - 24)}px`;
  card.style.bottom = 'auto';
  card.style.top = `${clamp(top, 10, Math.max(10, innerHeight - h - 90))}px`;
  card.classList.add('on');
}
function hideCard() { card.classList.remove('on'); clearTimeout(cardTimer); cardTimer = 0; }
function flashCard(c) {
  showCard(c, pointer.x, pointer.y);
  clearTimeout(cardTimer);
  cardTimer = setTimeout(hideCard, 2800);
}

// ------------------------------------------------------------------------------------------
// pointer: read the page under the cursor, grab parts of the figure
// ------------------------------------------------------------------------------------------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pointer = { x: 0, y: 0, lx: 0, ly: 0, down: false, moved: 0, drag: null, cam: null, zone: 'desk', region: null };
const tmp = new THREE.Vector3(), p0 = new THREE.Vector3(), pl = new THREE.Vector3();

function setRay(e) {
  pointer.x = e.clientX; pointer.y = e.clientY;
  ndc.set((e.clientX / Math.max(1, innerWidth)) * 2 - 1, -(e.clientY / Math.max(1, innerHeight)) * 2 + 1);
  rig.pointer.set(ndc.x, -ndc.y);
  ray.setFromCamera(ndc, rig.camera);
}

function pickFigure() {
  const fig = kit.figure;
  if (!fig?.live || !fig.proxies.length) return null;
  const hit = ray.intersectObjects(fig.proxies, true)[0];
  return hit ? { entry: hit.object.userData.hit, point: hit.point } : null;
}

function pickPage() {
  const hit = ray.intersectObjects([book.pageL, book.pageR], false)[0];
  if (!hit) return null;
  const side = hit.object === book.pageL ? 'L' : 'R';
  const px = hit.uv.x * PGW, py = (1 - hit.uv.y) * PGH;
  const e = cache.get(side + cur);
  let region = null;
  if (side === 'R' && kit.stage && kit.tnoteRect) {
    const [x, y, w, h] = kit.tnoteRect;
    if (px >= x && px <= x + w && py >= y && py <= y + h) region = { kind: 'stage', rect: kit.tnoteRect };
  }
  if (!region && e) region = e.regions.find((r) => px >= r.rect[0] && px <= r.rect[0] + r.rect[2] && py >= r.rect[1] && py <= r.rect[1] + r.rect[3]) || null;
  if (!region) {
    if (side === 'R' && px > PGW - 100 && cur < N - 1) region = { kind: 'turn', dir: 1, rect: [0, 0, 0, 0] };
    if (side === 'L' && px < 100 && cur > 0) region = { kind: 'turn', dir: -1, rect: [0, 0, 0, 0] };
  }
  return { side, px, py, region };
}

/** Where the pointer's ray meets the plane a part is dragged in, in figure coordinates. */
function dragPoint(entry, at, out) {
  const o = ray.ray.origin, d = ray.ray.direction;
  const t = entry.plane === 'xy' ? (at.z - o.z) / d.z : (at.y - o.y) / d.y;
  if (!isFinite(t) || t < 0) return null;
  tmp.copy(d).multiplyScalar(t).add(o);
  return kit.figure.local(tmp, out);
}

function hover() {
  const f = pickFigure();
  if (f) {
    pointer.zone = 'figure'; pointer.region = null; glass = false;
    canvas.style.cursor = f.entry.kind === 'drag' ? 'grab' : 'pointer';
    hideCard();
    return;
  }
  const p = pickPage();
  if (!p) { pointer.zone = 'desk'; pointer.region = null; glass = false; canvas.style.cursor = 'default'; hideCard(); return; }
  pointer.zone = p.side === 'R' && p.py < FIG_TEXT_Y - 40 && kit.figure ? 'figure' : 'page';
  pointer.region = p.region;
  glass = pointer.zone === 'page';             // over words: the reading glass comes down
  const clickable = p.region && p.region.kind !== 'read' && p.region.kind !== 'none';
  canvas.style.cursor = clickable ? 'pointer' : 'default';
  // the glass does the reading; a card appears only where it has something to add to the page
  if (p.region?.card?.more && mode !== 'figure') showCard(p.region.card, pointer.x, pointer.y); else if (!cardTimer) hideCard();
}

// ------------------------------------------------------------------------------------------
// the reader's own hand on the camera: scroll to come closer, drag to look around, right-drag to slide
// ------------------------------------------------------------------------------------------
let free = false;                      // the camera is in the reader's hands, so the book leaves it alone
let glassOn = false;                   // the reading glass has been asked for (right-click)
let glassTold = false;
const desk = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.12);
const deskAt = new THREE.Vector3();
const touches = new Map();
let pinch = null;

function takeCamera() {
  usedCam = true;
  tips.classList.remove('on');
  if (free) return;
  free = true;
  rig.hold();
  document.body.classList.add('free');
}

/** Where on the desk the pointer is: zooming keeps that spot under it. */
function deskPoint() {
  desk.constant = -book.topY('R');
  return ray.ray.intersectPlane(desk, deskAt);
}

/** A sideways slide of the camera, by so many screen pixels. */
function slide(dx, dy) {
  const u = rig.perPixel(innerHeight);
  rig.pan(-dx * u, (dy * u) / Math.max(0.35, Math.sin(rig.goal.el)));
}

function toggleGlass() {
  glassOn = !glassOn;
  sound('tick');
  hover();
  if (glassOn && !glassTold) { glassTold = true; flashCard({ k: 'Reading glass', html: 'Hold it over any words. Right-click again to put it away.' }); }
}

canvas.addEventListener('pointermove', (e) => {
  setRay(e);
  if (busy) return;
  if (pointer.down) pointer.moved += Math.abs(e.clientX - pointer.lx) + Math.abs(e.clientY - pointer.ly);
  const dx = e.clientX - pointer.lx, dy = e.clientY - pointer.ly;
  pointer.lx = e.clientX; pointer.ly = e.clientY;
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size >= 2) {
    // two fingers: spread them to come closer, move them together to slide
    const [a, b] = [...touches.values()];
    const now = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch) { takeCamera(); rig.dolly(pinch.d / Math.max(1, now.d)); slide(now.x - pinch.x, now.y - pinch.y); }
    pinch = now; pointer.moved = 99;
    return;
  }
  const d = pointer.drag;
  if (d) {
    if (d.entry.kind === 'drag' && pointer.moved > 4) {
      const p = dragPoint(d.entry, d.at, pl);
      if (p) d.entry.onMove?.(p, p0);
      if (d.entry.ring) d.entry.ring.used = true;
    }
    return;
  }
  const c = pointer.cam;
  if (c) {
    if (pointer.moved > 6) {
      // this press has become a move of the camera, not a click
      if (!c.on) { c.on = true; takeCamera(); glass = false; hideCard(); canvas.style.cursor = 'grabbing'; }
      if (c.pan) slide(dx, dy); else rig.orbit(-dx * 0.0052, dy * 0.0042);
    }
    return;
  }
  hover();
});

canvas.addEventListener('pointerdown', (e) => {
  unlock();
  narrator.unblock();
  setRay(e);
  pointer.down = true; pointer.moved = 0; pointer.lx = e.clientX; pointer.ly = e.clientY;
  tips.classList.remove('on');
  if (slip.querySelector('.chips')) slipHide();
  if (e.pointerType === 'touch') touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (busy) return;
  if (touches.size >= 2) { pointer.cam = null; pinch = null; return; }
  const f = e.button === 0 ? pickFigure() : null;
  if (f) {
    const at = f.entry.target.getWorldPosition(new THREE.Vector3());
    pointer.drag = { entry: f.entry, at };
    dragPoint(f.entry, at, p0);
    f.entry.onStart?.(p0);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
    canvas.style.cursor = f.entry.kind === 'drag' ? 'grabbing' : 'pointer';
    hideCard();
    handOver();
    kit.run = (kit.run || 0) + 1;          // whatever the tutor had the figure doing, the reader has it now
    if (!free) setMode('figure');
    return;
  }
  // anywhere else a press may turn into a move of the camera: left turns it, right (or shift) slides it
  pointer.cam = { on: false, pan: e.button !== 0 || e.shiftKey, button: e.button };
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or already released */ }
});

canvas.addEventListener('pointerup', (e) => {
  setRay(e);
  pointer.down = false;
  touches.delete(e.pointerId);
  if (touches.size < 2) pinch = null;
  const d = pointer.drag, c = pointer.cam;
  pointer.drag = null; pointer.cam = null;
  try { canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
  if (busy) return;
  if (d) {
    if (pointer.moved <= 4) { (d.entry.tap || d.entry.onTap)?.(); if (d.entry.ring) d.entry.ring.used = true; }
    else d.entry.onEnd?.();
    hover();
    return;
  }
  if (c?.on || pointer.moved > 6) { hover(); return; }           // that was the camera, not a click
  if (c?.button === 2) { toggleGlass(); return; }
  if (e.button !== 0) return;
  const p = pickPage();
  if (p?.region) clickRegion(p.region);
  else if (free) return;                                          // the reader placed the camera: a stray click must not move it
  else if (p && p.side === 'L') setMode(mode === 'read' ? 'spread' : 'read');
  else if (p && p.side === 'R' && p.py < FIG_TEXT_Y - 40 && kit.figure) setMode('figure');
  else setMode('spread');
});

canvas.addEventListener('pointercancel', (e) => {
  touches.delete(e.pointerId); pinch = null;
  pointer.down = false; pointer.drag = null; pointer.cam = null;
});
canvas.addEventListener('pointerleave', () => { pointer.zone = 'desk'; glass = false; hideCard(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());       // right-click belongs to the reading glass

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (busy) return;
  setRay(e);
  takeCamera();
  const step = (e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY) * (e.ctrlKey ? 8 : 1);      // a pinch on a trackpad arrives as ctrl + wheel
  rig.dolly(Math.exp(clamp(step, -320, 320) * 0.0015), deskPoint());
}, { passive: false });

canvas.addEventListener('dblclick', (e) => {
  if (busy) return;
  setRay(e);
  const p = pickFigure() ? null : pickPage();
  if (pickFigure() || (p?.region && p.region.kind !== 'read')) return;
  holdFig = 0; setMode('spread');
});

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;     // typing a question
  if (e.key === 'ArrowRight' || e.key === 'PageDown') nudge(1);
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') nudge(-1);
  else if (e.key === 'Home') goTo(0);
  else if (e.key === 'End') goTo(QUIZ);
  else if (e.key === 'Escape' || e.key === '0') { holdFig = 0; tips.classList.remove('on'); slipHide(); setMode('spread'); }
  else if (e.key === 'm' || e.key === 'M') setVoice(!narrator.enabled);
  else if (e.key === '+' || e.key === '=') { if (!busy) { takeCamera(); rig.dolly(0.86); } }
  else if (e.key === '-' || e.key === '_') { if (!busy) { takeCamera(); rig.dolly(1.16); } }
  else if (e.key === '/' && document.body.classList.contains('can-ask')) { askIn.focus(); e.preventDefault(); }
  else if (e.key === ' ' || e.key === 'Enter') { if (kit.figure?.live) kit.figure.primary?.(); e.preventDefault(); }
});

// ------------------------------------------------------------------------------------------
// camera: push in on the figure while the reader is with it, ease back for the text
// ------------------------------------------------------------------------------------------
const figPose = pose([0, 0, 0], 3, 0, 0.6);
function setMode(m) {
  if (m === 'figure' && !kit.figure) m = 'spread';
  mode = m;
  if (free) { free = false; document.body.classList.remove('free'); }      // the book has the camera again
  if (m === 'figure') {
    const f = kit.figure.wide || kit.figure.focus;
    figPose.target.copy(f.target).add(kit.figure.origin);
    figPose.dist = f.dist; figPose.az = f.az; figPose.el = f.el;
    rig.go(figPose, 2.6);
  } else rig.go(POSE[m], m === 'read' ? 2.8 : 2.4);
}

let dwellIn = 0, dwellOut = 0;
function attention(dt) {
  if (busy || free) return;
  const on = pointer.zone === 'figure' || !!pointer.drag;
  dwellIn = on ? dwellIn + dt : 0;
  dwellOut = on ? 0 : dwellOut + dt;
  // while the voice is describing the figure the camera stays on it, unless the reader goes to the text
  const listening = narrator.playing && pointer.zone !== 'page';
  if (mode !== 'figure' && dwellIn > 0.22 && kit.figure?.live) setMode('figure');
  else if (mode === 'figure' && dwellOut > 0.55 && time > holdFig && !listening) setMode('spread');
  else if (mode === 'figure' && kit.figure?.wide !== kit._wide) { kit._wide = kit.figure?.wide; setMode('figure'); }
}

// ------------------------------------------------------------------------------------------
// opening: a dark room, the lamp, the book
// ------------------------------------------------------------------------------------------
async function intro() {
  veil.classList.add('gone');
  await wait(0.5);
  sound('click');
  // an old bulb never just switches on
  await tween(0.5, (k, raw) => stage.setLamp(raw < 0.22 ? raw * 3.2 : raw < 0.36 ? 0.3 : k), ease.out);
  narrator.play('intro');
  rig.go(POSE.closed, 1.5);
  await wait(1.25);
  sound('cover');
  rig.go(POSE.spread, 1.9);
  await tween(1.2, (k) => book.setOpen(k), ease.inOut);
  rig.bump(0.01);
  document.body.classList.remove('hidden-ui');
  await wait(0.25);
  busy = false;
  await goTo(1);
}

function begin(fresh) {
  if (fresh) { tutor.reset(); readFlags(); }
  unlock();
  if (narrator.enabled) narrator.prime();
  intro();
}

async function boot() {
  await loadFonts();
  // behind the veil: print each figure onto its page and compile everything the book will draw
  stage.setLamp(1); rig.snap(POSE.spread);
  book.setPage('L', page(0, 'L').tex); book.setPage('R', page(0, 'R').tex);
  makePrints();
  warmWidgets();
  inkU.uPen.value = 1; inkU.uFill.value = 1;
  if (narrator.enabled) narrator.preload(['intro', lessons[0].id]);
  aiReady().then(updateUI);            // is there a tutor to ask? (a static copy of the book has none)
  const start = params.has('s') ? clamp(Number(params.get('s')) || 0, 0, N - 1) : params.has('check') ? 1 : null;
  cur = start ?? 0;
  book.setSpread(cur);
  book.setPage('L', page(cur, 'L').tex);
  book.setPage('R', page(cur, 'R').tex);

  if (start !== null) {
    // straight to a page: for development and for recovering mid-demo
    stage.setLamp(1); book.setOpen(1); rig.snap(POSE.spread);
    veil.style.display = 'none';
    document.body.classList.remove('hidden-ui');
    enter(cur, { quick: true });
    busy = false;
    // ?check=1 runs every simulation against its formula and lists the results (see check.js)
    if (params.has('check')) import('./check.js').then((mod) => mod.runChecks(window.__prayog));
  } else {
    stage.setLamp(0); book.setOpen(0); rig.snap(POSE.lamp);
    const hint = $('veilHint');
    veil.classList.add('ready');
    if (tutor.report().answered > 0) {
      hint.innerHTML = 'welcome back &nbsp;·&nbsp; <u id="again">continue</u> &nbsp;·&nbsp; <u id="anew">start as a new reader</u>';
      $('again').onclick = (e) => { e.stopPropagation(); begin(false); };
      $('anew').onclick = (e) => { e.stopPropagation(); begin(true); };
    } else {
      hint.textContent = 'click to switch on the lamp';
      veil.addEventListener('click', () => begin(false), { once: true });
    }
  }
}

function resize() {
  if (innerWidth < 2 || innerHeight < 2) return;      // a hidden tab reports no size: keep the last one
  pipe.resize(innerWidth, innerHeight);
  rig.setAspect(innerWidth / innerHeight);
}
addEventListener('resize', resize);
resize();

let last = performance.now(), noteClock = 0;
function advance(dt) {
  time += dt;
  updateTweens(dt);
  const fig = kit.figure;
  if (fig) {
    fig.tick(dt, rig.camera);
    noteClock += dt;
    if (fig.live && kit.notes && noteClock > 0.12) {
      noteClock = 0;
      const lines = fig.notes();
      const key = lines.join('|');
      if (key !== kit.notesKey) { kit.notesKey = key; kit.notes.set(lines); }
    }
  }
  attention(dt);
  narrator.tick(dt);
  rig.update(dt);
  const L = pipe.lens;
  L.show = glassOn && glass && !busy && !pointer.drag && !pointer.cam?.on;
  if (L.show) { L.x = pointer.x; L.y = pointer.y; }
  pipe.render(scene, rig.camera, time, dt);
}
let manual = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!manual) advance(dt);
  requestAnimationFrame(frame);
}
/** Step the book forward by hand at a fixed rate: for tests and for capturing stills. */
async function run(seconds, dt = 1 / 60) {
  manual = true;
  for (let t = 0; t < seconds; t += dt) { advance(dt); await null; await null; }
  manual = false;
}

boot().then(() => requestAnimationFrame(frame));

/** Render one frame at a given size and return it as a JPEG data URL (for stills). */
function snap(w, h) {
  if (w) { pipe.resize(w, h); rig.setAspect(w / h); }
  advance(0);
  const url = canvas.toDataURL('image/jpeg', 0.93);
  if (w) resize();
  return url;
}

// handy while building and for the demo
window.__prayog = {
  scene, book, rig, stage, pipe, tutor, narrator, ask, get free() { return free; },
  // press a printed control by what it is rather than where it is; look again for the tutor
  tap: (side, kind, index = 0) => { const r = cache.get(side + cur)?.regions.filter((x) => x.kind === kind)[index]; if (r) clickRegion(r); return !!r; },
  recheckAI: () => aiReady(true).then((on) => { updateUI(); return on; }),
  goTo, POSE, run, setMode, pointer, canvas, THREE, snap, regions: (side) => cache.get(side + cur)?.regions, st, get kit() { return kit; }, get cur() { return cur; } };
