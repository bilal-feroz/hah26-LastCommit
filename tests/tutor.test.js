import { test } from 'node:test';
import assert from 'node:assert/strict';

import { clampP, posterior, learn, predictCorrect, update, entropy, expectedInfoGain } from '../src/tutor/bkt.js';
import { MISCONCEPTIONS, COUNTER_EXPERIMENT, misconceptionsOf, updateBelief } from '../src/tutor/misconceptions.js';
import { LESSONS, ITEMS, getPredict, quizItems, itemById } from '../src/tutor/items.js';
import { Tutor, PARAMS, STORAGE_KEY, allNotes } from '../src/tutor/engine.js';
import { mulberry32, makeLearner, respond, learnStep, pTrue, SIM } from '../src/tutor/sim.js';

const MCQ = { slip: 0.1, guess: 1 / 3 };
const near = (actual, expected, eps = 1e-4) =>
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${expected}, got ${actual}`);

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    map,
  };
}

// ---------------------------------------------------------------------------- BKT

test('BKT posterior matches hand-computed values', () => {
  // correct: 0.25*0.9 / (0.25*0.9 + 0.75/3) = 0.225 / 0.475
  near(posterior(0.25, true, MCQ), 0.225 / 0.475);
  near(posterior(0.25, true, MCQ), 0.4737);
  // wrong: 0.25*0.1 / (0.25*0.1 + 0.75*2/3) = 0.025 / 0.525
  near(posterior(0.25, false, MCQ), 0.025 / 0.525);
  near(posterior(0.25, false, MCQ), 0.0476);
  // prediction: 0.25*0.9 + 0.75/3 = 0.475
  near(predictCorrect(0.25, MCQ), 0.475, 1e-12);
  // challenge evidence: 0.225 / (0.225 + 0.75*0.05) = 0.857142...
  near(posterior(0.25, true, { slip: 0.1, guess: 0.05 }), 0.225 / 0.2625);
});

test('BKT learning transition and combined update', () => {
  near(learn(0.4, 0.25), 0.55, 1e-12);
  near(learn(0.4, 0), 0.4, 1e-12);
  near(update(0.25, true, { ...MCQ, pT: 0.12 }), learn(0.225 / 0.475, 0.12), 1e-12);
  near(update(0.25, false, MCQ), posterior(0.25, false, MCQ), 1e-12); // pT defaults to 0
});

test('BKT is monotonic: a right answer raises pL, a wrong one lowers it', () => {
  let previousRight = -1;
  let previousWrong = -1;
  let previousPrediction = -1;
  for (let p = 0.05; p < 1; p += 0.05) {
    const right = posterior(p, true, MCQ);
    const wrong = posterior(p, false, MCQ);
    assert.ok(right > p && wrong < p, `at pL=${p}`);
    assert.ok(right > previousRight && wrong > previousWrong, 'posteriors increase with the prior');
    assert.ok(predictCorrect(p, MCQ) > previousPrediction, 'prediction increases with pL');
    previousRight = right;
    previousWrong = wrong;
    previousPrediction = predictCorrect(p, MCQ);
  }
});

test('probabilities are clamped away from 0 and 1', () => {
  assert.equal(clampP(0), 1e-4);
  assert.equal(clampP(1), 1 - 1e-4);
  assert.equal(clampP(NaN), 1e-4);
  assert.equal(posterior(1, false, MCQ) > 0, true);
  assert.equal(posterior(0, true, MCQ) < 1, true);
  assert.equal(posterior(0.5, true, { slip: 0.1, guess: 0 }), 1 - 1e-4);
  assert.equal(learn(0.5, 1), 1 - 1e-4);
});

test('entropy and expected information gain behave', () => {
  assert.equal(entropy(0.5), 1);
  assert.equal(entropy(0), 0);
  assert.equal(entropy(1), 0);
  near(entropy(0.2), entropy(0.8), 1e-12);
  near(entropy(0.25), 0.811278, 1e-6);

  // gain at 0.25: H(0.25) - [0.475*H(0.4737) + 0.525*H(0.0476)]
  const expected = entropy(0.25) - (0.475 * entropy(0.225 / 0.475) + 0.525 * entropy(0.025 / 0.525));
  near(expectedInfoGain(0.25, MCQ), expected, 1e-12);

  for (let p = 0.02; p < 1; p += 0.02) {
    const gain = expectedInfoGain(p, MCQ);
    assert.ok(gain >= 0 && gain <= entropy(p) + 1e-12, `gain in range at pL=${p}`);
  }
  assert.ok(expectedInfoGain(0.5, MCQ) > expectedInfoGain(0.05, MCQ));
  assert.ok(expectedInfoGain(0.5, MCQ) > expectedInfoGain(0.97, MCQ));
  // an item that anyone can guess and anyone can slip on tells us nothing
  near(expectedInfoGain(0.5, { slip: 0.5, guess: 0.5 }), 0, 1e-12);
  // a sharper item is more informative than a noisier one
  assert.ok(expectedInfoGain(0.5, { slip: 0.05, guess: 0.05 }) > expectedInfoGain(0.5, MCQ));
});

// ---------------------------------------------------------------------------- misconceptions

test('misconception belief updates on the odds scale', () => {
  // prior 0.25 -> odds 1/3; x (0.7/0.15) = 1.5556 -> 0.6087
  near(updateBelief(0.25, 0.7 / 0.15), 0.6087);
  near(updateBelief(0.4, 1), 0.4, 1e-12);
  near(updateBelief(updateBelief(0.3, 4), 1 / 4), 0.3, 1e-12);
  assert.ok(updateBelief(0.3, 0.35) < 0.3);
  assert.ok(updateBelief(0.9999, 1e9) < 1 && updateBelief(0.0001, 1e-9) > 0);
});

test('catalogue: eighteen misconceptions, three per lesson, one wrong pick is enough to flag', () => {
  const ids = Object.keys(MISCONCEPTIONS);
  assert.equal(ids.length, 18);
  for (const lesson of LESSONS) {
    assert.equal(misconceptionsOf(lesson.id).length, 3, lesson.id);
    assert.equal(typeof COUNTER_EXPERIMENT[lesson.id], 'string');
  }
  assert.deepEqual(COUNTER_EXPERIMENT, {
    projectile: 'pair-30-60',
    orbit: 'circular',
    pendulum: 'swap-bob',
    charges: 'double-distance',
    induction: 'hold-still',
    lens: 'half-card',
  });
  for (const [id, m] of Object.entries(MISCONCEPTIONS)) {
    assert.ok(LESSONS.some((l) => l.id === m.lesson), `${id} has a known lesson`);
    assert.ok(m.label.length > 0 && m.label.length <= 48, `${id} label is short`);
    assert.ok(m.prior > 0 && m.prior < 0.5, `${id} prior is below the flag threshold`);
    assert.ok(updateBelief(m.prior, PARAMS.lrPicked) > 0.5, `${id}: one tagged pick flags it`);
  }
});

test('every margin note fits the margin and uses plain punctuation', () => {
  const notes = allNotes();
  assert.ok(notes.length >= 18);
  for (const lines of notes) {
    assert.ok(lines.length >= 1 && lines.length <= 4, `too many lines: ${lines.join(' / ')}`);
    for (const line of lines) {
      assert.ok(line.length <= 34, `line too long (${line.length}): "${line}"`);
      assert.ok(!/[—–]/.test(line), `dash in "${line}"`);
    }
  }
});

// ---------------------------------------------------------------------------- item bank

test('item bank: 24 well-formed items, one prediction and three quiz questions per lesson', () => {
  assert.equal(ITEMS.length, 24);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, 24);
  assert.equal(quizItems().length, 18);
  assert.deepEqual(LESSONS.map((l) => l.id), ['projectile', 'orbit', 'pendulum', 'charges', 'induction', 'lens']);

  const covered = new Set();
  for (const lesson of LESSONS) {
    const mine = ITEMS.filter((i) => i.lesson === lesson.id);
    assert.equal(mine.filter((i) => i.kind === 'predict').length, 1, lesson.id);
    assert.deepEqual(mine.filter((i) => i.kind === 'quiz').map((i) => i.id), [1, 2, 3].map((n) => `${lesson.id}.q${n}`));
    assert.equal(getPredict(lesson.id).id, `predict.${lesson.id}`);
  }

  for (const item of ITEMS) {
    assert.equal(itemById(item.id), item);
    assert.equal(item.options.length, 3, item.id);
    assert.equal(new Set(item.options).size, 3, `${item.id}: options differ`);
    assert.ok(Number.isInteger(item.correct) && item.correct >= 0 && item.correct < 3, item.id);
    assert.equal(item.misconceptions.length, 3, item.id);
    assert.equal(item.misconceptions[item.correct], null, `${item.id}: the correct option carries no tag`);
    for (const tag of item.misconceptions) {
      if (tag === null) continue;
      assert.ok(tag in MISCONCEPTIONS, `${item.id}: unknown tag ${tag}`);
      assert.equal(MISCONCEPTIONS[tag].lesson, item.lesson, `${item.id}: tag ${tag} belongs to another lesson`);
      covered.add(tag);
    }
    assert.ok(item.misconceptions.some(Boolean), `${item.id}: at least one distractor is diagnostic`);
    assert.ok(item.q.length > 20 && item.why.length > 60, item.id);
    assert.ok(item.difficulty >= -1 && item.difficulty <= 1, item.id);
    for (const text of [item.q, item.why, ...item.options]) {
      assert.ok(!/[—–]/.test(text), `${item.id}: dash in "${text}"`);
    }
  }
  assert.equal(covered.size, 18, 'every catalogued misconception is tested by at least one item');
  assert.equal(itemById('nope'), null);
  assert.equal(getPredict('nope'), null);

  // the answer key is not guessable from position
  const positions = [0, 0, 0];
  for (const item of quizItems()) positions[item.correct] += 1;
  assert.deepEqual(positions, [6, 6, 6]);
});

test('the six prediction items are the ones printed in the book', () => {
  const fixed = {
    projectile: {
      q: 'Two shots leave the launcher at the same speed, one at 30° and one at 60°. Which lands farther away?',
      options: ['The 30° shot', 'The 60° shot', 'They land at the same spot'],
      correct: 2,
      misconceptions: ['flatter_is_farther', 'steeper_is_farther', null],
    },
    orbit: {
      q: 'Astronauts float inside the space station because…',
      options: [
        'there is no gravity that high up',
        'they and the station are falling together around the Earth',
        "the station's engines hold everything up",
      ],
      correct: 1,
      misconceptions: ['no_gravity_in_orbit', null, 'needs_thrust_to_orbit'],
    },
    pendulum: {
      q: 'You swap the brass bob for a lead one four times heavier, keeping the string the same. The time for one swing…',
      options: ['gets longer', 'gets shorter', 'stays the same'],
      correct: 2,
      misconceptions: ['heavier_swings_slower', 'heavier_swings_faster', null],
    },
    charges: {
      q: 'You pull two charged spheres apart to twice the distance. The force between them becomes…',
      options: ['half as strong', 'a quarter as strong', 'the same, since the charges have not changed'],
      correct: 1,
      misconceptions: ['force_inverse_linear', null, 'force_ignores_distance'],
    },
    induction: {
      q: 'You hold a strong magnet perfectly still inside the coil. The galvanometer shows…',
      options: ['a steady current', 'nothing at all', 'a current that slowly dies away'],
      correct: 1,
      misconceptions: ['steady_field_induces', null, 'induction_lingers'],
    },
    lens: {
      q: 'You cover the top half of the lens with a card. The image on the screen…',
      options: ['loses its top half', 'loses its bottom half', 'stays whole, but gets dimmer'],
      correct: 2,
      misconceptions: ['half_lens_half_image', 'half_lens_half_image', null],
    },
  };
  for (const [lesson, want] of Object.entries(fixed)) {
    const item = getPredict(lesson);
    assert.equal(item.kind, 'predict');
    assert.equal(item.q, want.q);
    assert.deepEqual(item.options, want.options);
    assert.equal(item.correct, want.correct);
    assert.deepEqual(item.misconceptions, want.misconceptions);
  }
});

// ---------------------------------------------------------------------------- engine

test('a fresh tutor knows nothing and says nothing', () => {
  const t = new Tutor();
  const r = t.report();
  assert.equal(r.skills.length, 6);
  assert.equal(r.misconceptions.length, 18);
  assert.equal(r.answered, 0);
  for (const k of r.skills) {
    assert.equal(k.mastery, 0.25);
    near(k.pNext, 0.475, 1e-12);
    assert.equal(k.evidence, 0);
    assert.deepEqual(t.noteFor(k.id).lines, []);
    assert.equal(t.noteFor(k.id).stage, null);
  }
  near(r.readiness, 0.475, 1e-12);
  assert.ok(r.misconceptions.every((m) => m.status === 'unseen' && m.belief === MISCONCEPTIONS[m.id].prior));
  assert.equal(r.recommend.lesson, 'projectile');
  assert.equal(r.recommend.stage, null);
  assert.equal(t.nextItem().kind, 'quiz');
});

test('a wrong prediction flags the tagged misconception and sends the reader to its experiment', () => {
  for (const lesson of LESSONS) {
    const item = getPredict(lesson.id);
    item.misconceptions.forEach((tag, choice) => {
      if (!tag) return;
      const t = new Tutor();
      const out = t.observe({ type: 'predict', lesson: lesson.id, choice });
      assert.equal(out.correct, false);
      assert.equal(out.misconception, tag);
      near(out.pL, 0.025 / 0.525);
      assert.ok(out.delta < 0);

      const m = t.report().misconceptions.find((x) => x.id === tag);
      assert.ok(m.belief > 0.5, `${tag} belief ${m.belief}`);
      assert.equal(m.status, 'active');

      const note = t.noteFor(lesson.id);
      assert.equal(note.stage, COUNTER_EXPERIMENT[lesson.id]);
      assert.equal(note.misconception, tag);
      assert.deepEqual(note.lines, MISCONCEPTIONS[tag].note);

      const rec = t.report().recommend;
      assert.equal(rec.lesson, lesson.id);
      assert.equal(rec.stage, COUNTER_EXPERIMENT[lesson.id]);
      assert.equal(t.flags(lesson.id).predicted, choice);
    });
  }
});

test('a right prediction raises mastery, lowers the tagged beliefs and earns a nudge', () => {
  const t = new Tutor();
  const out = t.observe({ type: 'predict', lesson: 'induction', choice: 1 });
  assert.equal(out.correct, true);
  assert.equal(out.misconception, null);
  near(out.pL, 0.225 / 0.475);
  near(out.delta, 0.225 / 0.475 - 0.25);

  const r = t.report();
  const steady = r.misconceptions.find((m) => m.id === 'steady_field_induces');
  near(steady.belief, updateBelief(0.3, 0.25 / 0.75), 1e-12);
  assert.equal(steady.status, 'cleared');
  assert.equal(r.misconceptions.find((m) => m.id === 'induced_aids_change').status, 'unseen');
  assert.equal(r.answered, 1);

  const note = t.noteFor('induction');
  assert.equal(note.stage, null);
  assert.equal(note.kind, 'nudge');
  assert.ok(note.lines.join(' ').includes('challenge'));
});

test('the counter-experiment and then right answers clear a misconception', () => {
  const t = new Tutor();
  t.observe({ type: 'predict', lesson: 'induction', choice: 0 });
  const flagged = t.state.mis.steady_field_induces.b;
  near(flagged, 2 / 3); // prior 0.3 -> odds 3/7 x 14/3 = 2

  const run = t.observe({ type: 'experiment', lesson: 'induction', key: 'hold-still' });
  assert.equal(run.misconception, 'steady_field_induces');
  assert.ok(run.delta > 0, 'the experiment is a learning opportunity');
  const after = t.state.mis.steady_field_induces.b;
  near(after, 0.7 / 1.7); // odds 2 x 0.35 = 0.7
  assert.equal(t.report().misconceptions.find((m) => m.id === 'steady_field_induces').status, 'watch');
  assert.equal(t.noteFor('induction').stage, null);

  // running the same experiment again proves nothing more
  const again = t.observe({ type: 'experiment', lesson: 'induction', key: 'hold-still' });
  assert.equal(again.repeat, true);
  assert.equal(again.delta, 0);
  assert.equal(t.state.mis.steady_field_induces.b, after);

  const quiz = t.observe({ type: 'quiz', item: 'induction.q3', choice: 0 });
  assert.equal(quiz.correct, true);
  const m = t.report().misconceptions.find((x) => x.id === 'steady_field_induces');
  assert.ok(m.belief < 0.3, `belief ${m.belief}`);
  assert.equal(m.status, 'cleared');

  // a relapse re-arms the experiment
  t.observe({ type: 'quiz', item: 'induction.q2', choice: 0 });
  assert.equal(t.state.mis.steady_field_induces.used, false);
});

test('an unrelated experiment teaches but does not touch beliefs', () => {
  const t = new Tutor();
  t.observe({ type: 'predict', lesson: 'lens', choice: 0 });
  const belief = t.state.mis.half_lens_half_image.b;
  const out = t.observe({ type: 'experiment', lesson: 'lens', key: 'something-else' });
  assert.equal(out.misconception, null);
  near(out.pL, learn(0.025 / 0.525, 0.2), 1e-12);
  assert.equal(t.state.mis.half_lens_half_image.b, belief);
});

test('quiz answers apply the learning transition and are asked once', () => {
  const t = new Tutor();
  const out = t.observe({ type: 'quiz', item: 'charges.q2', choice: 1 });
  assert.equal(out.correct, false);
  assert.equal(out.misconception, 'force_inverse_linear');
  near(out.pL, learn(0.025 / 0.525, 0.12), 1e-12);

  const repeat = t.observe({ type: 'quiz', item: 'charges.q2', choice: 0 });
  assert.equal(repeat.repeat, true);
  assert.equal(repeat.delta, 0);
  assert.equal(t.report().answered, 1);

  // the item object is accepted as well as its id
  const viaObject = t.observe({ type: 'quiz', item: itemById('charges.q3'), choice: 2 });
  assert.equal(viaObject.correct, true);
  assert.equal(t.report().answered, 2);
});

test('only the first prediction counts; explain and challenge count once', () => {
  const t = new Tutor();
  t.observe({ type: 'predict', lesson: 'pendulum', choice: 0 });
  const pL = t.mastery('pendulum');
  const second = t.observe({ type: 'predict', lesson: 'pendulum', choice: 2 });
  assert.equal(second.repeat, true);
  assert.equal(second.correct, true);
  assert.equal(t.mastery('pendulum'), pL);
  assert.equal(t.flags('pendulum').predicted, 0);

  const explain = t.observe({ type: 'explain', lesson: 'pendulum' });
  near(explain.pL, learn(pL, 0.25), 1e-12);
  assert.equal(t.observe({ type: 'explain', lesson: 'pendulum' }).repeat, true);

  const before = t.mastery('pendulum');
  const challenge = t.observe({ type: 'challenge', lesson: 'pendulum' });
  assert.equal(challenge.correct, true);
  near(challenge.pL, learn(posterior(before, true, { slip: 0.1, guess: 0.05 }), 0.2), 1e-12);
  assert.ok(challenge.pL > 0.6);
  assert.equal(t.observe({ type: 'challenge', lesson: 'pendulum' }).repeat, true);
  assert.equal(t.report().answered, 1, 'only questions count as answered');
  assert.equal(t.report().skills.find((k) => k.id === 'pendulum').evidence, 3);
});

test('notes follow the model: nudge, then solid, and cleared after a change of mind', () => {
  const t = new Tutor();
  t.observe({ type: 'predict', lesson: 'lens', choice: 0 });
  assert.equal(t.noteFor('lens').kind, 'misconception');
  t.observe({ type: 'experiment', lesson: 'lens', key: 'half-card' });
  assert.equal(t.noteFor('lens').kind, 'nudge');
  t.observe({ type: 'explain', lesson: 'lens' });
  t.observe({ type: 'challenge', lesson: 'lens' });
  t.observe({ type: 'quiz', item: 'lens.q3', choice: 0 });
  const note = t.noteFor('lens');
  assert.equal(note.kind, 'cleared');
  assert.equal(note.stage, null);

  const u = new Tutor();
  u.observe({ type: 'predict', lesson: 'orbit', choice: 1 });
  u.observe({ type: 'challenge', lesson: 'orbit' });
  assert.equal(u.noteFor('orbit').kind, 'solid');
  assert.deepEqual(u.noteFor('pendulum').lines, []);
});

test('report: statuses, readiness and recommendation', () => {
  const t = new Tutor();
  t.observe({ type: 'predict', lesson: 'projectile', choice: 2 }); // right
  t.observe({ type: 'predict', lesson: 'orbit', choice: 0 }); // wrong: no_gravity_in_orbit
  const r = t.report();
  assert.equal(r.answered, 2);
  assert.equal(r.recommend.lesson, 'orbit');
  assert.equal(r.recommend.stage, 'circular');
  assert.equal(r.recommend.misconception, 'no_gravity_in_orbit');
  assert.ok(r.readiness > 0 && r.readiness < 1);
  near(r.readiness, r.skills.reduce((s, k) => s + k.pNext, 0) / 6, 1e-12);
  for (const k of r.skills) near(k.pNext, predictCorrect(k.mastery, MCQ), 1e-12);
  assert.deepEqual(Object.keys(r.skills[0]).sort(), ['chapter', 'chapterTitle', 'cls', 'evidence', 'id', 'mastery', 'pNext', 'title']);
  for (const m of r.misconceptions) assert.ok(['active', 'watch', 'cleared', 'unseen'].includes(m.status));

  // once every read lesson is solid, the tutor points at the next unread one; when none is left, at nothing
  const done = new Tutor();
  for (const lesson of LESSONS) {
    done.observe({ type: 'predict', lesson: lesson.id, choice: getPredict(lesson.id).correct });
    done.observe({ type: 'challenge', lesson: lesson.id });
    if (lesson.id !== 'lens') assert.equal(done.report().recommend.lesson, LESSONS[LESSONS.indexOf(lesson) + 1].id);
  }
  assert.equal(done.report().recommend, null);
});

test('nextItem asks each quiz question once, then stops', () => {
  const t = new Tutor();
  const seen = new Set();
  for (let i = 0; i < 18; i++) {
    const item = t.nextItem();
    assert.ok(item, `item ${i}`);
    assert.equal(item.kind, 'quiz');
    assert.ok(!seen.has(item.id), `${item.id} repeated`);
    seen.add(item.id);
    t.observe({ type: 'quiz', item: item.id, choice: i % 2 ? item.correct : (item.correct + 1) % 3 });
  }
  assert.equal(seen.size, 18);
  assert.equal(t.nextItem(), null);
  assert.equal(t.report().answered, 18);
});

test('nextItem goes where the model is least sure', () => {
  const t = new Tutor();
  // settle five lessons firmly; leave charges untouched
  for (const lesson of LESSONS) {
    if (lesson.id === 'charges') continue;
    t.observe({ type: 'predict', lesson: lesson.id, choice: getPredict(lesson.id).correct });
    t.observe({ type: 'challenge', lesson: lesson.id });
  }
  assert.equal(t.nextItem().lesson, 'charges');
});

test('serialize and load round-trip, and storage persists between visits', () => {
  const storage = memoryStorage();
  const t = new Tutor({ storage });
  t.observe({ type: 'predict', lesson: 'charges', choice: 0 });
  t.observe({ type: 'explain', lesson: 'charges' });
  t.observe({ type: 'experiment', lesson: 'charges', key: 'double-distance' });
  t.observe({ type: 'quiz', item: 'charges.q2', choice: 0 });
  assert.ok(storage.map.has(STORAGE_KEY));
  assert.equal(STORAGE_KEY, 'prayog.tutor.v1');

  const copy = Tutor.load(t.serialize());
  assert.deepEqual(copy.report(), t.report());
  assert.deepEqual(copy.state, t.state);
  assert.deepEqual(Tutor.load(JSON.parse(t.serialize())).report(), t.report());

  // both continue identically
  const a = t.observe({ type: 'quiz', item: 'charges.q3', choice: 2 });
  const b = copy.observe({ type: 'quiz', item: 'charges.q3', choice: 2 });
  assert.deepEqual(a, b);
  assert.equal(copy.nextItem().id, t.nextItem().id);

  // a second visit picks the stored model up
  const returning = new Tutor({ storage });
  assert.deepEqual(returning.report(), t.report());

  returning.reset();
  assert.equal(returning.report().answered, 0);
  assert.equal(new Tutor({ storage }).report().answered, 0);

  assert.throws(() => Tutor.load('not json'));
  assert.throws(() => Tutor.load({ v: 99 }));
  // corrupt storage falls back to a fresh model instead of throwing
  storage.setItem(STORAGE_KEY, '{broken');
  assert.equal(new Tutor({ storage }).report().answered, 0);
});

test('bad input is rejected loudly and the log is capped', () => {
  const t = new Tutor();
  assert.throws(() => t.observe({ type: 'predict', lesson: 'nope', choice: 0 }), RangeError);
  assert.throws(() => t.observe({ type: 'predict', lesson: 'lens', choice: 3 }), RangeError);
  assert.throws(() => t.observe({ type: 'quiz', item: 'predict.lens', choice: 0 }), RangeError);
  assert.throws(() => t.observe({ type: 'dance', lesson: 'lens' }), RangeError);
  assert.throws(() => t.observe(null), TypeError);
  assert.equal(t.report().answered, 0, 'rejected events leave no trace');
  assert.equal(t.state.log.length, 0);

  for (let i = 0; i < PARAMS.logCap + 60; i++) t.observe({ type: 'experiment', lesson: 'lens', key: 'half-card' });
  assert.equal(t.state.log.length, PARAMS.logCap);
  assert.equal(typeof t.state.log[0].t, 'number');
  near(t.mastery('lens'), learn(0.25, 0.2), 1e-12);
});

// ---------------------------------------------------------------------------- simulator

test('the simulator is seeded and behaves as specified', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const c = mulberry32(43);
  const first = [a(), a(), a()];
  assert.deepEqual(first, [b(), b(), b()]);
  assert.notDeepEqual(first, [c(), c(), c()]);
  assert.ok(first.every((x) => x >= 0 && x < 1));

  const rng = mulberry32(1);
  const n = 20000;
  let knows = 0;
  let holds = 0;
  for (let i = 0; i < n; i++) {
    const learner = makeLearner(rng);
    if (learner.knows.lens) knows++;
    if (learner.holds.lens) {
      holds++;
      assert.equal(learner.knows.lens, false, 'a learner who knows holds no misconception');
      assert.equal(MISCONCEPTIONS[learner.holds.lens].lesson, 'lens');
    }
  }
  near(knows / n, SIM.pKnow, 0.015);
  near(holds / n, (1 - SIM.pKnow) * SIM.pHold, 0.015);

  const item = getPredict('lens');
  const knower = { knows: { lens: true }, holds: { lens: null } };
  const holder = { knows: { lens: false }, holds: { lens: 'half_lens_half_image' } };
  const guesser = { knows: { lens: false }, holds: { lens: null } };
  const rate = (learner, hit) => {
    let count = 0;
    for (let i = 0; i < n; i++) if (hit(respond(learner, item, rng))) count++;
    return count / n;
  };
  near(rate(knower, (c) => c === item.correct), 0.9, 0.012);
  near(rate(holder, (c) => item.misconceptions[c] === 'half_lens_half_image'), 0.7 + 0.3 * (2 / 3), 0.012);
  near(rate(holder, (c) => c === item.correct), 0.1, 0.012);
  near(rate(guesser, (c) => c === item.correct), 1 / 3, 0.012);
  near(pTrue(knower, item), 0.9, 1e-12);
  near(pTrue(holder, item), 0.1, 1e-12);
  near(pTrue(guesser, item), 1 / 3, 1e-12);

  let learned = 0;
  for (let i = 0; i < n; i++) {
    const learner = { knows: { lens: false }, holds: { lens: 'half_lens_half_image' } };
    learnStep(learner, 'lens', rng);
    if (learner.knows.lens) {
      learned++;
      assert.equal(learner.holds.lens, null);
    }
  }
  near(learned / n, SIM.pLearn, 0.012);
});

test('on simulated learners the tutor tells knowers from non-knowers', () => {
  const rng = mulberry32(11);
  let rightSide = 0;
  let total = 0;
  for (let i = 0; i < 300; i++) {
    const learner = makeLearner(rng);
    const t = new Tutor();
    for (const lesson of LESSONS) {
      const item = getPredict(lesson.id);
      t.observe({ type: 'predict', lesson: lesson.id, choice: respond(learner, item, rng) });
    }
    for (let item = t.nextItem(); item; item = t.nextItem()) {
      t.observe({ type: 'quiz', item: item.id, choice: respond(learner, item, rng) });
    }
    for (const lesson of LESSONS) {
      total++;
      if (t.mastery(lesson.id) > 0.5 === learner.knows[lesson.id]) rightSide++;
    }
  }
  assert.ok(rightSide / total > 0.8, `mastery classification accuracy ${rightSide / total}`);
});
