// The takes. Each one opens the real book, directs it, and films it.  node shots.mjs <take> [args]
// Takes that play under narration are choreographed against the film's clock (brag-output/build/edl.mjs):
// cap.warp(app, film) lets the book run a little slower or faster than the film so that what happens
// on the page lands on the word that says it.
import { open } from './rig.mjs';

const P = {
  low: { t: [0, 0.14, 0], d: 1.9, az: -0.35, el: 0.38 },
  hero: { t: [0.02, 0.1, 0.05], d: 1.45, az: -0.52, el: 0.3 },
  front: { t: [0, 0.16, 0], d: 1.7, az: 0, el: 0.22 },
};
const live = () => !!window.__prayog.kit.figure?.live;
const unlockSound = (cap) => cap.page.mouse.click(500, 40);         // a click on the bare desk: the book may now make sounds
const act = (cap, name, value) => cap.js((n, v) => { window.__prayog.kit.figure.act(n, v); }, name, value);
const skipUntil = async (cap, fn, max = 20) => { for (let i = 0; i < max * 30; i++) { if (await cap.js(fn)) return true; await cap.frames(1, { grab: false }); } return false; };
const skip = (cap, s) => cap.frames(Math.round(s * 30), { grab: false });

// the tutor's side, played back: the two real replies quoted in the project's README
const TUTOR = {
  on: true,
  reply: (b) => (b.kind === 'feedback'
    ? { ok: true, text: 'Both land at the same spot: the flatter shot crosses faster but stays up less time. Fire 30° then 60° and compare the dashed arcs.' }
    : b.kind === 'ask'
      ? { ok: true, text: 'Yes, and you can watch it happen. I will fire at 30° and then at 60°, both at 4 m/s. Each should land about 1.41 m away.', actions: [{ do: 'aim', value: 30 }, { do: 'fire' }, { do: 'aim', value: 60 }, { do: 'fire' }] }
      : null),
};

const TAKES = {
  // S4. the opening: a dark room, the lamp, the cover, the first page, the pen, the figure stands and fires
  async A() {
    const cap = await open({ name: 'A-intro' });
    await cap.secs(0.5);
    cap.mark('click');
    await cap.js(() => document.getElementById('veil').click());
    await cap.until(live, 14);
    cap.mark('live');
    await cap.secs(5.5);
    return cap.close();
  },

  // S5 (film 27.30 to 36.90). Lesson 1 sinks back into print, the page turns, the pen draws Newton's cannon,
  // it stands up, and then it is used: the lever is dragged, the cannon fired, the shot brought down.
  async B() {
    const cap = await open({ name: 'B-turn', query: '?s=1&voice=0' });
    await unlockSound(cap);
    await skipUntil(cap, live);
    await skip(cap, 3.2);                                     // the greeting shot flies and lands
    await cap.js(() => { window.__prayog.setMode('spread'); });
    await skip(cap, 3);                                       // the camera settles over the whole spread
    cap.mark('goTo');
    await cap.js(() => { window.__prayog.goTo(2); });
    await cap.warp(1.22, 1.22);                               // sink 0.32 s, turn 0.9 s
    cap.mark('pen');
    await cap.warp(1.70, 2.08);                               // "...and a pen draws the diagram."
    cap.mark('lift');
    await cap.warp(0.02, 0.85);                               // a held breath
    await cap.warp(0.93, 1.30);                               // "Then the diagram stands up off the paper,"
    const isLive = await cap.js(live);
    cap.mark('live', { isLive });
    await cap.takeCamera();
    await cap.pose({ t: [-0.04, 0.2, 0], d: 2.25, az: -0.32, el: 0.6 }, 0.7);
    await cap.secs(1.6);                                      // the first shot goes into orbit by itself
    cap.mark('drag');
    await act(cap, 'speed', 6);                               // "...drag,"
    await cap.secs(0.7);
    cap.mark('fire');
    await act(cap, 'fire');                                   // "fire,"
    const t = await cap.until(() => { const s = window.__prayog.kit.figure.shot; return s && s.over; }, 2.2);
    cap.mark('down', { after: t, how: await cap.js(() => window.__prayog.kit.figure.shot?.how) });
    await cap.secs(Math.max(0.5, 9.6 - cap.t));
    return cap.close();
  },

  // S7 (film 42.90 to 48.60). The left-hand page, close: the question, a tick in the wrong box, the pencilled reply.
  async P() {
    const cap = await open({ name: 'P-predict', query: '?s=1&voice=0', tutor: TUTOR });
    await unlockSound(cap);
    await skipUntil(cap, live);
    await skip(cap, 3.2);
    await cap.takeCamera();
    await cap.pose({ abs: [-0.70, 0.13, 0.30], d: 1.62, az: 0.07, el: 0.96 }, 0);
    await skip(cap, 0.2);
    await cap.pose({ abs: [-0.72, 0.13, 0.385], d: 1.3, az: 0.0, el: 1.1 }, 0.9);
    await cap.secs(2.1);
    cap.mark('tick');
    await cap.js(() => window.__prayog.tap('L', 'option', 0));
    await cap.secs(4.2);
    return cap.close();
  },

  // S11 insert. The right-hand page under the figure: the note the reader model chose, written in pencil.
  async P2() {
    const cap = await open({ name: 'P2-note', query: '?s=1&voice=0', tutor: TUTOR });
    await unlockSound(cap);
    await skipUntil(cap, live);
    await skip(cap, 3.2);
    await cap.takeCamera();
    await cap.pose({ abs: [0.62, 0.13, 0.60], d: 1.5, az: -0.04, el: 1.0 }, 0);
    await skip(cap, 0.2);
    await cap.pose({ abs: [0.58, 0.13, 0.72], d: 1.2, az: 0.0, el: 1.05 }, 0.8);
    await cap.secs(0.5);
    cap.mark('tick');
    await cap.js(() => window.__prayog.tap('L', 'option', 0));
    await cap.secs(4.5);
    return cap.close();
  },

  // S9 (film 56.00 to 64.30). "Ask the book": the launcher is aimed at 30 degrees and fired, then at 60, by the tutor's steps.
  async Q() {
    const cap = await open({ name: 'Q-ask', query: '?s=1&voice=0', tutor: TUTOR });
    await unlockSound(cap);
    await skipUntil(cap, () => !!window.__prayog.kit.figure);
    await cap.js(() => { window.__prayog.kit.figure._byBook = true; });        // no greeting shot: the page starts clean
    await skipUntil(cap, live);
    await skip(cap, 1.2);
    await cap.takeCamera();
    const own = await cap.js(() => { const f = window.__prayog.kit.figure, p = f.wide || f.focus; return { t: [p.target.x, p.target.y, p.target.z], d: p.dist, az: p.az, el: p.el }; });
    cap.mark('own', own);
    await cap.pose({ t: [own.t[0] + 0.05, own.t[1], own.t[2]], d: own.d * 0.98, az: own.az - 0.06, el: own.el + 0.06 }, 0);
    await skip(cap, 0.2);
    await cap.pose({ t: [own.t[0] + 0.1, own.t[1] - 0.04, own.t[2]], d: own.d * 0.86, az: own.az + 0.1, el: Math.max(0.3, own.el - 0.12) }, 0.28);
    await cap.secs(2.9);                                      // the question is typed (drawn over the film afterwards)
    cap.mark('ask');
    await cap.js(() => { window.__prayog.ask('Do 30 and 60 degrees really land in the same place?'); });
    const f0 = cap.frame;
    await cap.frames(Math.round(4.2 * 30), { rate: 1.45 });   // six seconds of experiment in a little over four: the app already shows flight three times slower than real
    cap.mark('shots', { n: await cap.js(() => window.__prayog.kit.figure.shots.map((s) => [Math.round(s.th * 180 / Math.PI), +s.R.toFixed(2)])), frames: cap.frame - f0 });
    await cap.secs(Math.max(0.4, 8.3 - cap.t));
    return cap.close();
  },

  // S8 (film 48.60 to 56.00). The book speaks: the induction lesson with its narration, the figure doing what the voice says.
  async V() {
    const cap = await open({ name: 'V-voice', query: '?s=5' });
    await unlockSound(cap);
    await skipUntil(cap, live);
    await cap.takeCamera();
    await cap.pose({ t: [0, 0.13, 0], d: 1.95, az: -0.46, el: 0.4 }, 0);
    const ok = await skipUntil(cap, () => window.__prayog.narrator.audio.currentTime >= 2.4);
    cap.mark('narrationAt', { ok, at: await cap.js(() => window.__prayog.narrator.audio.currentTime) });
    await cap.pose({ t: [0.02, 0.12, 0], d: 1.6, az: -0.2, el: 0.32 }, 0.32);
    await cap.secs(8.4);
    cap.mark('end', { at: await cap.js(() => window.__prayog.narrator.audio.currentTime) });
    return cap.close();
  },

  // S11 inserts. The last spread: a reader's history, the bars, an answer that moves them, the next question, the whole report.
  async R() {
    const cap = await open({ name: 'R-report', query: '?s=0&voice=0' });
    await unlockSound(cap);
    await cap.js(() => {
      const T = window.__prayog.tutor;
      const ev = [['predict', 'projectile', 2], ['predict', 'orbit', 0], ['predict', 'pendulum', 2], ['predict', 'charges', 0], ['predict', 'induction', 0], ['predict', 'lens', 2]];
      for (const [type, lesson, choice] of ev) T.observe({ type, lesson, choice });
      for (const lesson of ['projectile', 'orbit', 'pendulum', 'charges', 'induction', 'lens']) T.observe({ type: 'explain', lesson });
      T.observe({ type: 'experiment', lesson: 'projectile', key: 'pair-30-60' });
      T.observe({ type: 'experiment', lesson: 'orbit', key: 'circular' });
      T.observe({ type: 'experiment', lesson: 'pendulum', key: 'swap-bob' });
      T.observe({ type: 'challenge', lesson: 'projectile' });
      T.observe({ type: 'challenge', lesson: 'pendulum' });
      window.__prayog.goTo(7);
    });
    await skipUntil(cap, live);
    await skip(cap, 0.7);
    const rep = () => { const r = window.__prayog.tutor.report(); return { skills: r.skills.map((k) => [k.id, +k.mastery.toFixed(2)]), mis: r.misconceptions.filter((m) => m.status !== 'unseen').map((m) => [m.id, +m.belief.toFixed(2), m.status]) }; };
    cap.mark('report', { r: await cap.js(rep) });
    await cap.takeCamera();
    // 1. the bars, close, with a slow drift
    await cap.pose({ t: [0.0, 0.1, 0.12], d: 2.05, az: -0.1, el: 0.86 }, 0);
    await skip(cap, 0.2);
    await cap.pose({ t: [0.02, 0.09, 0.14], d: 2.2, az: 0.06, el: 0.92 }, 0.3);
    await cap.secs(5.2);
    // 2. two answers: one right, one wrong. The bars follow.
    for (let k = 0; k < 2; k++) {
      const info = await cap.js((k) => {
        const Q = window.__prayog, it = Q.tutor.nextItem();
        const choice = k === 1 ? (it.correct + 1) % it.options.length : it.correct;
        Q.tap('L', 'quizopt', choice);
        return { id: it.id, lesson: it.lesson, choice, right: choice === it.correct };
      }, k);
      cap.mark('answer', info);
      await cap.secs(2.2);
      if (k === 0) { await cap.js(() => window.__prayog.tap('L', 'next')); await cap.secs(0.3); }
    }
    cap.mark('reportAfter', { r: await cap.js(rep) });
    // 3. across to the question page; the book picks the next question
    cap.mark('toQuestion');
    await cap.pose({ abs: [-0.72, 0.13, -0.3], d: 1.7, az: 0.05, el: 1.02 }, 2.4);
    await cap.secs(1.5);
    cap.mark('next');
    await cap.js(() => window.__prayog.tap('L', 'next'));
    await cap.secs(2.0);
    // 4. back out to the whole spread
    cap.mark('wide');
    await cap.js(() => { const Q = window.__prayog; Q.rig.go(Q.POSE.spread, 1.6); });
    await cap.secs(3.2);
    return cap.close();
  },

  // S6. One lesson in action, from a low moving camera.
  async M(s = '3') {
    s = Number(s);
    const cap = await open({ name: `M${s}`, query: `?s=${s}&voice=0` });
    await unlockSound(cap);
    await skipUntil(cap, live);
    await cap.takeCamera();
    const plan = {
      3: { from: { t: [0, 0.2, 0], d: 1.75, az: 0.12, el: 0.24 }, to: { t: [0, 0.18, 0], d: 1.95, az: -0.38, el: 0.36 }, go: [[0.05, 'release', 36]] },
      4: { from: P.low, to: { t: [0.02, 0.12, 0.05], d: 1.5, az: -0.5, el: 0.3 }, go: [[1.5, 'chargeB', 1], [3.4, 'separation', 0.2]] },
      5: { from: { t: [0, 0.13, 0], d: 1.8, az: -0.42, el: 0.36 }, to: { t: [0.03, 0.12, 0], d: 1.55, az: -0.12, el: 0.3 }, go: [[2.7, 'push', 0.35], [4.3, 'pull', 0.35]] },
      6: { from: { t: [0, 0.16, 0], d: 1.75, az: -0.5, el: 0.3 }, to: { t: [0.05, 0.15, 0], d: 1.6, az: -0.05, el: 0.26 }, go: [[2.0, 'card', 1], [4.2, 'card', 0]] },
    }[s];
    await cap.pose(plan.from, 0);
    await skip(cap, 0.1);
    await cap.pose(plan.to, 0.55);
    const go = [...plan.go];
    for (let f = 0; f < 6.4 * 30; f++) {
      while (go.length && f / 30 >= go[0][0]) { const [, n, v] = go.shift(); cap.mark(n, { v }); await act(cap, n, v); }
      await cap.frames(1);
    }
    return cap.close();
  },
};

const [name, ...args] = process.argv.slice(2);
const meta = await TAKES[name](...args);
console.log(JSON.stringify({ name: meta.name, seconds: meta.seconds, marks: meta.marks, voice: meta.voice, soundPeak: meta.soundPeak, soundAt: meta.soundAt, skippedAfter: meta.skippedAfter, took: meta.tookSec }));
