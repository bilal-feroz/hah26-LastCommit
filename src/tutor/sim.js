// Synthetic learners, used only by the evaluation study (tests/evaluate.js) and the unit tests.
// They are a stand-in for classroom data we do not have yet, and they are deliberately simple:
// each learner either has a lesson's idea or does not, and may hold one catalogued misconception.

import { LESSONS } from './items.js';
import { misconceptionsOf } from './misconceptions.js';

/** Small, fast, seedable PRNG. Returns a function giving uniform numbers in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SIM = Object.freeze({
  pKnow: 0.35, // P(a learner already has a lesson's idea)
  pHold: 0.6, // P(a learner without the idea holds one of that lesson's misconceptions)
  slip: 0.1, // P(wrong answer | has the idea)
  attract: 0.7, // P(picks the tagged option | holds that misconception and the item offers it)
  pLearn: 0.12, // P(picks the idea up) after each question on that lesson
});

/** Draw one learner's ground truth: { knows: {lesson: boolean}, holds: {lesson: misconceptionId|null} }. */
export function makeLearner(rng, cfg = SIM) {
  const knows = {};
  const holds = {};
  for (const { id } of LESSONS) {
    knows[id] = rng() < cfg.pKnow;
    holds[id] = null;
    if (!knows[id] && rng() < cfg.pHold) {
      const ids = misconceptionsOf(id);
      holds[id] = ids[Math.floor(rng() * ids.length)];
    }
  }
  return { knows, holds };
}

export function cloneLearner(learner) {
  return { knows: { ...learner.knows }, holds: { ...learner.holds } };
}

/** The learner's true probability of answering this item correctly, given their hidden state. */
export function pTrue(learner, item, cfg = SIM) {
  if (learner.knows[item.lesson]) return 1 - cfg.slip;
  const held = learner.holds[item.lesson];
  const n = item.options.length;
  if (held && item.misconceptions.includes(held)) return (1 - cfg.attract) / n;
  return 1 / n;
}

/** Draw the learner's answer to an item: the index of the option they pick. */
export function respond(learner, item, rng, cfg = SIM) {
  const n = item.options.length;
  if (learner.knows[item.lesson]) {
    if (rng() >= cfg.slip) return item.correct;
    const wrong = [];
    for (let i = 0; i < n; i++) if (i !== item.correct) wrong.push(i);
    return wrong[Math.floor(rng() * wrong.length)];
  }
  const held = learner.holds[item.lesson];
  if (held) {
    const tagged = [];
    for (let i = 0; i < n; i++) if (item.misconceptions[i] === held) tagged.push(i);
    if (tagged.length && rng() < cfg.attract) return tagged[Math.floor(rng() * tagged.length)];
  }
  return Math.floor(rng() * n);
}

/** After a question on a lesson, the learner may pick the idea up, which also clears their misconception. */
export function learnStep(learner, lessonId, rng, cfg = SIM) {
  if (!learner.knows[lessonId] && rng() < cfg.pLearn) {
    learner.knows[lessonId] = true;
    learner.holds[lessonId] = null;
  }
}
