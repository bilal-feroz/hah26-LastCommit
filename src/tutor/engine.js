// The tutor: a small probabilistic model of one reader, updated by everything they do in the book.
//
//   mastery        one Bayesian Knowledge Tracing estimate per lesson (bkt.js)
//   misconceptions one belief per catalogued wrong idea, updated by Bayes on the odds (misconceptions.js)
//   policy         which quiz question to ask next, which note to pencil in the margin,
//                  and which experiment to send the reader back to
//
// It runs entirely on the reader's device. No DOM, no network, no dependencies.

import { LESSONS, getPredict, quizItems, itemById } from './items.js';
import { MISCONCEPTIONS, COUNTER_EXPERIMENT, misconceptionsOf, updateBelief } from './misconceptions.js';
import { clampP, posterior, learn, predictCorrect, expectedInfoGain } from './bkt.js';

export const STORAGE_KEY = 'prayog.tutor.v1';

export const PARAMS = Object.freeze({
  priorL: 0.25, // P(reader already has the idea) before any evidence
  slip: 0.1, // P(wrong | has the idea); guess is 1 / number of options
  challengeGuess: 0.05, // a figure challenge is hard to complete by luck
  pT: Object.freeze({ quiz: 0.12, explain: 0.25, experiment: 0.2, challenge: 0.2 }), // learning transitions
  lrPicked: 0.7 / 0.15, // odds multiplier when the reader picks an option tagged with a misconception
  lrAvoided: 0.25 / 0.75, // ... when they answer correctly an item that offered that misconception
  lrCounter: 0.35, // ... when they run the counter-experiment for a misconception they hold
  active: 0.5, // belief above this is treated as "holds it"
  watch: 0.3, // belief from here up to `active`, with evidence, is worth watching
  solid: 0.6, // mastery from here up needs no nudge
  needsWork: 0.8, // mastery below this keeps a lesson on the "revisit" list
  logCap: 500,
});

const LESSON_IDS = LESSONS.map((l) => l.id);
const QUIZ_IDS = new Set(quizItems().map((item) => item.id));

const NOTES = Object.freeze({
  right: ['Right call. Now prove it:', 'try the challenge on this page.'],
  wrong: ['Not quite. Lift the flap,', 'then try the challenge', 'and let the figure show you.'],
  shown: ['The figure has shown you why.', 'Now make the idea yours:', 'try the challenge on this page.'],
  unpredicted: ['Make your prediction first,', 'then test it on the figure.'],
  review: ['Shaky on the questions.', 'Lift the flap, read the why,', 'then run the figure again.'],
  solid: ['This one looks solid.', "Turn the page when you're ready."],
  cleared: ['You tested it and changed', 'your mind. That is physics.'],
});

/** Every note the tutor can write, for the tests that check they fit the margin. */
export function allNotes() {
  return [...Object.values(NOTES), ...Object.values(MISCONCEPTIONS).map((m) => m.note)];
}

function freshState() {
  const pL = {};
  const ev = {};
  const flags = {};
  for (const id of LESSON_IDS) {
    pL[id] = PARAMS.priorL;
    ev[id] = 0;
    flags[id] = { predicted: null, explained: false, challenge: false, experiments: [] };
  }
  const mis = {};
  for (const [id, m] of Object.entries(MISCONCEPTIONS)) mis[id] = { b: m.prior, n: 0, peak: m.prior, used: false };
  return { v: 1, pL, ev, flags, mis, asked: [], graded: 0, log: [] };
}

const isProb = (x) => typeof x === 'number' && x >= 0 && x <= 1;

/** Rebuild a valid state from stored data, filling anything missing with defaults. Null if unusable. */
function normalise(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const s = freshState();
  for (const id of LESSON_IDS) {
    if (isProb(raw.pL?.[id])) s.pL[id] = clampP(raw.pL[id]);
    if (Number.isFinite(raw.ev?.[id])) s.ev[id] = Math.max(0, Math.floor(raw.ev[id]));
    const f = raw.flags?.[id];
    if (f && typeof f === 'object') {
      s.flags[id] = {
        predicted: Number.isInteger(f.predicted) ? f.predicted : null,
        explained: !!f.explained,
        challenge: !!f.challenge,
        experiments: Array.isArray(f.experiments) ? f.experiments.filter((k) => typeof k === 'string') : [],
      };
    }
  }
  for (const id of Object.keys(MISCONCEPTIONS)) {
    const m = raw.mis?.[id];
    if (m && isProb(m.b)) {
      s.mis[id] = {
        b: m.b,
        n: Number.isFinite(m.n) ? Math.max(0, Math.floor(m.n)) : 0,
        peak: isProb(m.peak) ? Math.max(m.peak, m.b) : m.b,
        used: !!m.used,
      };
    }
  }
  if (Array.isArray(raw.asked)) s.asked = [...new Set(raw.asked.filter((id) => QUIZ_IDS.has(id)))];
  if (Number.isFinite(raw.graded)) s.graded = Math.max(0, Math.floor(raw.graded));
  if (Array.isArray(raw.log)) s.log = raw.log.slice(-PARAMS.logCap);
  return s;
}

function statusOf(m) {
  if (m.n === 0) return 'unseen';
  if (m.b > PARAMS.active) return 'active';
  if (m.b >= PARAMS.watch) return 'watch';
  return 'cleared';
}

export class Tutor {
  /**
   * @param {{storage?: {getItem(key: string): string|null, setItem(key: string, value: string): void}, state?: object}} [options]
   *   `storage` (for example window.localStorage) makes the model persist between visits.
   */
  constructor({ storage = null, state = null } = {}) {
    this.storage = storage;
    this.state = normalise(state) ?? this._restore() ?? freshState();
  }

  // ------------------------------------------------------------------ evidence in

  /**
   * Feed the model one thing the reader did. Returns what the model made of it:
   * { correct?, misconception?, pL, delta } and `repeat: true` when the event carried no new evidence.
   *
   *   { type: 'predict',    lesson, choice }   the cold prediction on a lesson's left page
   *   { type: 'quiz',       item, choice }     a quiz answer (item is the item id)
   *   { type: 'explain',    lesson }           lifted the answer flap
   *   { type: 'experiment', lesson, key }      ran a targeted experiment on the figure
   *   { type: 'challenge',  lesson }           completed the figure's challenge
   */
  observe(event) {
    if (!event || typeof event !== 'object') throw new TypeError('Tutor.observe: expected an event object');
    const s = this.state;
    let lesson = event.lesson;
    let out;

    switch (event.type) {
      case 'predict': {
        const item = getPredict(this._lesson(lesson));
        const f = s.flags[lesson];
        if (f.predicted !== null) {
          // Only the first, cold prediction is evidence. A changed tick after the reveal is not.
          const choice = this._choice(item, event.choice);
          const correct = choice === item.correct;
          out = { correct, misconception: correct ? null : item.misconceptions[choice] ?? null, pL: s.pL[lesson], delta: 0, repeat: true };
          break;
        }
        out = this._grade(item, event.choice, 0);
        f.predicted = event.choice;
        break;
      }

      case 'quiz': {
        const id = typeof event.item === 'string' ? event.item : event.item?.id;
        const item = itemById(id);
        if (!item || item.kind !== 'quiz') throw new RangeError(`Tutor.observe: unknown quiz item "${id}"`);
        lesson = item.lesson;
        if (s.asked.includes(item.id)) {
          const choice = this._choice(item, event.choice);
          const correct = choice === item.correct;
          out = { correct, misconception: correct ? null : item.misconceptions[choice] ?? null, pL: s.pL[lesson], delta: 0, repeat: true };
          break;
        }
        out = this._grade(item, event.choice, PARAMS.pT.quiz);
        s.asked.push(item.id);
        break;
      }

      case 'explain': {
        const f = s.flags[this._lesson(lesson)];
        const before = s.pL[lesson];
        if (!f.explained) {
          f.explained = true;
          s.pL[lesson] = learn(before, PARAMS.pT.explain);
          s.ev[lesson] += 1;
        }
        out = { pL: s.pL[lesson], delta: s.pL[lesson] - before };
        if (out.delta === 0) out.repeat = true;
        break;
      }

      case 'experiment': {
        const f = s.flags[this._lesson(lesson)];
        const key = String(event.key ?? '');
        const before = s.pL[lesson];
        let changed = false;
        if (key && !f.experiments.includes(key)) {
          // Each distinct experiment is one learning opportunity; repeating it adds nothing.
          f.experiments.push(key);
          s.pL[lesson] = learn(before, PARAMS.pT.experiment);
          changed = true;
        }
        let misconception = null;
        if (key && key === COUNTER_EXPERIMENT[lesson]) {
          // Seeing the counter-experiment weakens every wrong idea the reader currently holds here.
          // It counts once per relapse: `used` is cleared when they pick that wrong idea again.
          const held = misconceptionsOf(lesson)
            .filter((id) => s.mis[id].b > PARAMS.active && !s.mis[id].used)
            .sort((a, b) => s.mis[b].b - s.mis[a].b);
          for (const id of held) {
            const m = s.mis[id];
            m.b = updateBelief(m.b, PARAMS.lrCounter);
            m.n += 1;
            m.used = true;
          }
          if (held.length) {
            misconception = held[0];
            changed = true;
          }
        }
        if (changed) s.ev[lesson] += 1;
        out = { misconception, pL: s.pL[lesson], delta: s.pL[lesson] - before };
        if (!changed) out.repeat = true;
        break;
      }

      case 'challenge': {
        const f = s.flags[this._lesson(lesson)];
        const before = s.pL[lesson];
        if (!f.challenge) {
          f.challenge = true;
          const hit = posterior(before, true, { slip: PARAMS.slip, guess: PARAMS.challengeGuess });
          s.pL[lesson] = learn(hit, PARAMS.pT.challenge);
          s.ev[lesson] += 1;
        }
        out = { correct: true, pL: s.pL[lesson], delta: s.pL[lesson] - before };
        if (out.delta === 0) out.repeat = true;
        break;
      }

      default:
        throw new RangeError(`Tutor.observe: unknown event type "${event.type}"`);
    }

    const entry = { ...event, lesson, t: Date.now(), pL: out.pL };
    if (typeof entry.item === 'object' && entry.item) entry.item = entry.item.id;
    if ('correct' in out) entry.correct = out.correct;
    if (out.misconception) entry.misconception = out.misconception;
    s.log.push(entry);
    if (s.log.length > PARAMS.logCap) s.log.splice(0, s.log.length - PARAMS.logCap);
    this._persist();
    return out;
  }

  // ------------------------------------------------------------------ decisions out

  /** P(the reader has this lesson's idea). */
  mastery(lessonId) {
    return this.state.pL[this._lesson(lessonId)];
  }

  /** P(the reader answers this item correctly), given an item, an item id or a lesson id (fresh 3-option item). */
  pCorrect(target) {
    const item = typeof target === 'string' ? itemById(target) : target;
    const lesson = item ? item.lesson : this._lesson(target);
    const guess = item ? 1 / item.options.length : 1 / 3;
    return predictCorrect(this.state.pL[lesson], { slip: PARAMS.slip, guess });
  }

  /** What the reader has already done on a lesson: { predicted, explained, challenge, experiments }. */
  flags(lessonId) {
    const f = this.state.flags[this._lesson(lessonId)];
    return { ...f, experiments: [...f.experiments] };
  }

  /**
   * The pencilled margin note for a lesson, chosen from the model's current state.
   * `stage` names the experiment the figure should set up, or is null.
   */
  noteFor(lessonId) {
    const s = this.state;
    this._lesson(lessonId);
    const none = { lines: [], stage: null, kind: 'none', misconception: null };
    if (!s.ev[lessonId]) return none;

    const ids = misconceptionsOf(lessonId);
    let top = null;
    for (const id of ids) {
      if (s.mis[id].b > PARAMS.active && (top === null || s.mis[id].b > s.mis[top].b)) top = id;
    }
    if (top) {
      return { lines: [...MISCONCEPTIONS[top].note], stage: COUNTER_EXPERIMENT[lessonId], kind: 'misconception', misconception: top };
    }

    const f = s.flags[lessonId];
    if (s.pL[lessonId] < PARAMS.solid) {
      let lines;
      if (f.challenge) lines = NOTES.review;
      else if (f.predicted === null) lines = NOTES.unpredicted;
      else if (f.predicted === getPredict(lessonId).correct) lines = NOTES.right;
      else lines = f.explained ? NOTES.shown : NOTES.wrong;
      return { lines: [...lines], stage: null, kind: 'nudge', misconception: null };
    }

    const cleared = ids.some((id) => s.mis[id].peak > PARAMS.active && s.mis[id].b < PARAMS.watch);
    return { lines: [...(cleared ? NOTES.cleared : NOTES.solid)], stage: null, kind: cleared ? 'cleared' : 'solid', misconception: null };
  }

  /**
   * The most informative quiz question still unasked, or null when the bank is exhausted.
   * score = expected information gain about the lesson's mastery
   *       + 0.15 x the strongest undecided misconception the item can test (b x closeness of b to 0.5)
   * Ties go to the item whose difficulty best matches the reader's mastery.
   */
  nextItem() {
    const s = this.state;
    let best = null;
    let bestScore = -Infinity;
    for (const item of quizItems()) {
      if (s.asked.includes(item.id)) continue;
      const pL = s.pL[item.lesson];
      const gain = expectedInfoGain(pL, { slip: PARAMS.slip, guess: 1 / item.options.length });
      let probe = 0;
      for (const id of item.misconceptions) {
        if (!id) continue;
        const b = s.mis[id].b;
        probe = Math.max(probe, b * (1 - Math.abs(2 * b - 1)));
      }
      const fit = 1 - Math.abs(item.difficulty - (2 * pL - 1)) / 2; // 0..1, only ever a tie-break
      const score = gain + 0.15 * probe + 1e-3 * fit;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }

  /** Everything the progress page shows. */
  report() {
    const s = this.state;
    const fresh = { slip: PARAMS.slip, guess: 1 / 3 };

    const skills = LESSONS.map((l) => ({
      id: l.id,
      cls: l.cls,
      chapter: l.chapter,
      chapterTitle: l.chapterTitle,
      title: l.title,
      mastery: s.pL[l.id],
      pNext: predictCorrect(s.pL[l.id], fresh),
      evidence: s.ev[l.id],
    }));

    const misconceptions = Object.entries(MISCONCEPTIONS).map(([id, m]) => ({
      id,
      lesson: m.lesson,
      label: m.label,
      belief: s.mis[id].b,
      status: statusOf(s.mis[id]),
      held: s.mis[id].peak > PARAMS.active, // was it ever more likely than not?
    }));

    // Where to send the reader next: the read lesson that most needs work, else the next unread one.
    let recommend = null;
    let bestScore = -Infinity;
    for (const k of skills) {
      if (k.evidence === 0) continue;
      let held = null;
      for (const id of misconceptionsOf(k.id)) {
        if (s.mis[id].b > PARAMS.active && (held === null || s.mis[id].b > s.mis[held].b)) held = id;
      }
      if (k.mastery >= PARAMS.needsWork && !held) continue;
      const score = 1 - k.mastery + 0.6 * (held ? s.mis[held].b : 0);
      if (score > bestScore) {
        bestScore = score;
        recommend = held
          ? {
              lesson: k.id,
              stage: COUNTER_EXPERIMENT[k.id],
              reason: `You may still think: ${MISCONCEPTIONS[held].label.toLowerCase()}. Run the experiment again.`,
              misconception: held,
            }
          : {
              lesson: k.id,
              stage: null,
              reason: `Mastery here is about ${Math.round(k.mastery * 100)}%. ${s.flags[k.id].challenge ? 'Read the answer again and retry the questions.' : 'Try the challenge on its page.'}`,
              misconception: null,
            };
      }
    }
    if (!recommend) {
      const unread = skills.find((k) => k.evidence === 0);
      if (unread) recommend = { lesson: unread.id, stage: null, reason: 'Not read yet. Start with the prediction.', misconception: null };
    }

    const readiness = skills.reduce((sum, k) => sum + k.pNext, 0) / skills.length;
    return { skills, misconceptions, recommend, readiness, answered: s.graded };
  }

  // ------------------------------------------------------------------ persistence

  reset() {
    this.state = freshState();
    this._persist();
  }

  serialize() {
    return JSON.stringify(this.state);
  }

  /** Rebuild a tutor from serialize() output (a JSON string or the parsed object). */
  static load(json, options = {}) {
    let raw = json;
    if (typeof json === 'string') {
      try {
        raw = JSON.parse(json);
      } catch {
        raw = null;
      }
    }
    const state = normalise(raw);
    if (!state) throw new Error('Tutor.load: not a saved tutor state');
    return new Tutor({ ...options, state });
  }

  // ------------------------------------------------------------------ internals

  _lesson(id) {
    if (!LESSON_IDS.includes(id)) throw new RangeError(`Tutor: unknown lesson "${id}"`);
    return id;
  }

  _choice(item, choice) {
    if (!Number.isInteger(choice) || choice < 0 || choice >= item.options.length) {
      throw new RangeError(`Tutor.observe: choice ${choice} is not an option of "${item.id}"`);
    }
    return choice;
  }

  /** Grade one multiple-choice answer: BKT on the lesson, Bayes on the misconceptions it touches. */
  _grade(item, rawChoice, pT) {
    const s = this.state;
    const choice = this._choice(item, rawChoice);
    const lesson = item.lesson;
    const before = s.pL[lesson];
    const correct = choice === item.correct;

    let pL = posterior(before, correct, { slip: PARAMS.slip, guess: 1 / item.options.length });
    if (pT) pL = learn(pL, pT);
    s.pL[lesson] = pL;

    let misconception = null;
    if (correct) {
      // They walked past every trap this item set: mild evidence against each one.
      for (const id of new Set(item.misconceptions.filter(Boolean))) this._belief(id, PARAMS.lrAvoided, false);
    } else {
      misconception = item.misconceptions[choice] ?? null;
      if (misconception) this._belief(misconception, PARAMS.lrPicked, true);
    }

    s.ev[lesson] += 1;
    s.graded += 1;
    return { correct, misconception, pL, delta: pL - before };
  }

  _belief(id, likelihoodRatio, relapse) {
    const m = this.state.mis[id];
    m.b = updateBelief(m.b, likelihoodRatio);
    m.n += 1;
    if (m.b > m.peak) m.peak = m.b;
    if (relapse) m.used = false;
  }

  _restore() {
    if (!this.storage) return null;
    try {
      const text = this.storage.getItem(STORAGE_KEY);
      return text ? normalise(JSON.parse(text)) : null;
    } catch {
      return null; // unreadable or blocked storage: start fresh
    }
  }

  _persist() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, this.serialize());
    } catch {
      // storage full or blocked: the model still works for this visit
    }
  }
}
