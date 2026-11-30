// Evaluation study for the tutor, on simulated learners (src/tutor/sim.js).
//
//   node tests/evaluate.js        (or: npm run eval)
//
// Deterministic: seed 7, 4000 learners, each answering all 24 items (the six predictions in book
// order, then the eighteen quiz questions in the order a policy chooses). Prints a plain table and
// writes the same numbers to docs/eval-results.json.
//
// What this can and cannot show: the learners are synthetic, so the study checks that the model
// recovers a known ground truth, how well calibrated it is when its assumptions are partly wrong
// (simulated learners who hold a misconception guess worse than the model's 1-in-3), and what the
// adaptive question order buys. It says nothing yet about real students.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Tutor, PARAMS } from '../src/tutor/engine.js';
import { LESSONS, getPredict, quizItems } from '../src/tutor/items.js';
import { MISCONCEPTIONS } from '../src/tutor/misconceptions.js';
import { entropy } from '../src/tutor/bkt.js';
import { mulberry32, makeLearner, cloneLearner, respond, learnStep, pTrue, SIM } from '../src/tutor/sim.js';

// Under `node --test tests/` this file is picked up too: run a quick smoke version and write nothing.
const SMOKE = !!process.env.NODE_TEST_CONTEXT;
const SEED = 7;
const N = SMOKE ? 300 : 4000;
const CHECKPOINTS = [0, 3, 6, 9, 12, 18];
const POLICIES = ['adaptive', 'random', 'book'];
const MIS_IDS = Object.keys(MISCONCEPTIONS);
const QUIZ = quizItems();

// ------------------------------------------------------------------ metrics

/** Area under the ROC curve by the rank-sum (Mann-Whitney) formula, with average ranks for ties. */
function auc(scores, labels) {
  const n = scores.length;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => scores[a] - scores[b]);
  let rankSum = 0;
  let positives = 0;
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && scores[order[j + 1]] === scores[order[i]]) j++;
    const averageRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      if (labels[order[k]]) {
        rankSum += averageRank;
        positives++;
      }
    }
    i = j + 1;
  }
  const negatives = n - positives;
  if (!positives || !negatives) return NaN;
  return (rankSum - (positives * (positives + 1)) / 2) / (positives * negatives);
}

// self-checks on the metric code before trusting it
assert.equal(auc([0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1]), 0.75);
assert.equal(auc([0.5, 0.5, 0.5, 0.5], [0, 1, 0, 1]), 0.5);
assert.equal(auc([0.1, 0.2, 0.8, 0.9], [0, 0, 1, 1]), 1);

function scoreProbabilities(preds, labels) {
  const n = preds.length;
  let hits = 0;
  let brier = 0;
  let logLoss = 0;
  for (let i = 0; i < n; i++) {
    const p = Math.min(1 - 1e-6, Math.max(1e-6, preds[i]));
    const y = labels[i];
    if (p > 0.5 === (y === 1)) hits++;
    brier += (p - y) ** 2;
    logLoss -= y ? Math.log(p) : Math.log(1 - p);
  }
  return { auc: auc(preds, labels), acc: hits / n, brier: brier / n, logLoss: logLoss / n };
}

function precisionRecall(predicted, truth) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let positives = 0;
  for (let i = 0; i < truth.length; i++) {
    if (truth[i]) positives++;
    if (predicted[i] && truth[i]) tp++;
    else if (predicted[i]) fp++;
    else if (truth[i]) fn++;
  }
  const precision = tp + fp ? tp / (tp + fp) : NaN;
  const recall = tp + fn ? tp / (tp + fn) : NaN;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : NaN;
  return { baseRate: positives / truth.length, precision, recall, f1 };
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ------------------------------------------------------------------ the simulated classroom

const cohortRng = mulberry32(SEED);
const cohort = Array.from({ length: N }, () => makeLearner(cohortRng));

/** Run every learner through the book under one question-ordering policy. */
function run(policy) {
  const responses = { pred: [], truth: [], y: [], learner: [], quiz: [] };
  const checkpoints = CHECKPOINTS.map(() => ({ right: 0, total: 0, entropy: 0 }));
  const detection = { peak: [], final: [], heldAtStart: [], heldAtEnd: [] };
  const mastery = { predicted: [], truth: [] };

  cohort.forEach((start, index) => {
    const learner = cloneLearner(start);
    const rng = mulberry32((SEED * 1000003 + index * 7919 + 17) >>> 0); // same answer stream for every policy
    const tutor = new Tutor();

    const answer = (item, type) => {
      responses.pred.push(tutor.pCorrect(item));
      responses.truth.push(pTrue(learner, item));
      const choice = respond(learner, item, rng);
      responses.y.push(choice === item.correct ? 1 : 0);
      responses.learner.push(index);
      responses.quiz.push(type === 'quiz');
      tutor.observe(type === 'quiz' ? { type, item: item.id, choice } : { type, lesson: item.lesson, choice });
      learnStep(learner, item.lesson, rng);
    };

    const checkpoint = (slot) => {
      for (const { id } of LESSONS) {
        const pL = tutor.mastery(id);
        if (pL > 0.5 === learner.knows[id]) checkpoints[slot].right++;
        checkpoints[slot].total++;
        checkpoints[slot].entropy += entropy(pL);
      }
    };

    for (const { id } of LESSONS) answer(getPredict(id), 'predict');
    checkpoint(0);

    const fixedOrder =
      policy === 'random' ? shuffled(QUIZ, mulberry32((SEED * 31 + index * 104729 + 5) >>> 0)) : policy === 'book' ? QUIZ : null;
    for (let k = 1; k <= QUIZ.length; k++) {
      const item = fixedOrder ? fixedOrder[k - 1] : tutor.nextItem();
      answer(item, 'quiz');
      const slot = CHECKPOINTS.indexOf(k);
      if (slot > 0) checkpoint(slot);
    }
    assert.equal(tutor.nextItem(), null);

    for (const id of MIS_IDS) {
      const lesson = MISCONCEPTIONS[id].lesson;
      const m = tutor.state.mis[id];
      detection.peak.push(m.peak);
      detection.final.push(m.b);
      detection.heldAtStart.push(start.holds[lesson] === id);
      detection.heldAtEnd.push(learner.holds[lesson] === id);
    }
    for (const { id } of LESSONS) {
      mastery.predicted.push(tutor.mastery(id) > 0.5);
      mastery.truth.push(learner.knows[id]);
    }
  });

  return { responses, checkpoints, detection, mastery };
}

const runs = Object.fromEntries(POLICIES.map((policy) => [policy, run(policy)]));
const main = runs.adaptive; // the policy the book actually uses

// ------------------------------------------------------------------ (a) next-response prediction

const { pred, truth, y, learner: who, quiz: isQuiz } = main.responses;
const baseRate = y.reduce((s, v) => s + v, 0) / y.length;

// baseline 1: one number for everyone (the cohort's own proportion correct, which flatters the baseline)
const constant = y.map(() => baseRate);
// baseline 2: each learner's running proportion correct so far, started from the base rate (weight 2)
const running = [];
{
  let current = -1;
  let right = 0;
  let seen = 0;
  for (let i = 0; i < y.length; i++) {
    if (who[i] !== current) {
      current = who[i];
      right = 0;
      seen = 0;
    }
    running.push((right + 2 * baseRate) / (seen + 2));
    right += y[i];
    seen += 1;
  }
}

const pick = (list, keep) => list.filter((_, i) => keep[i]);
const predictionRows = (keep) => {
  const labels = keep ? pick(y, keep) : y;
  const of = (list) => scoreProbabilities(keep ? pick(list, keep) : list, labels);
  return {
    responses: labels.length,
    proportionCorrect: labels.reduce((s, v) => s + v, 0) / labels.length,
    tutor: of(pred),
    baseRate: of(constant),
    runningMean: of(running),
    oracle: of(truth),
  };
};
const prediction = { all: predictionRows(null), quizOnly: predictionRows(isQuiz) };

// ------------------------------------------------------------------ (b) misconception detection

const d = main.detection;
const over = (beliefs, threshold) => beliefs.map((b) => b > threshold);
const asLabels = (flags) => flags.map((v) => (v ? 1 : 0));
const detection = {
  pairs: d.heldAtStart.length,
  everFlaggedVsHeldAtFirstMeeting: {
    ...precisionRecall(over(d.peak, PARAMS.active), d.heldAtStart),
    auc: auc(d.peak, asLabels(d.heldAtStart)),
  },
  finalBeliefVsStillHeldAtEnd: {
    ...precisionRecall(over(d.final, PARAMS.active), d.heldAtEnd),
    auc: auc(d.final, asLabels(d.heldAtEnd)),
  },
  finalBeliefVsHeldAtFirstMeeting: {
    ...precisionRecall(over(d.final, PARAMS.active), d.heldAtStart),
    auc: auc(d.final, asLabels(d.heldAtStart)),
  },
  // the same final beliefs against "still held at the end", at stricter thresholds
  thresholdSweep: [0.5, 0.7, 0.9].map((threshold) => {
    const { precision, recall, f1 } = precisionRecall(over(d.final, threshold), d.heldAtEnd);
    return { threshold, flagged: over(d.final, threshold).filter(Boolean).length / d.final.length, precision, recall, f1 };
  }),
};

// ------------------------------------------------------------------ (c) mastery classification

const knowsRate = main.mastery.truth.filter(Boolean).length / main.mastery.truth.length;
const masteryResult = {
  pairs: main.mastery.truth.length,
  accuracy: main.mastery.truth.filter((t, i) => t === main.mastery.predicted[i]).length / main.mastery.truth.length,
  baseRateKnows: knowsRate,
  majorityBaseline: Math.max(knowsRate, 1 - knowsRate),
  ...(() => {
    const { precision, recall, f1 } = precisionRecall(main.mastery.predicted, main.mastery.truth);
    return { precision, recall, f1 };
  })(),
};

// ------------------------------------------------------------------ (d) question-order policies

const policyTable = CHECKPOINTS.map((k, slot) => {
  const row = { k };
  for (const policy of POLICIES) {
    const c = runs[policy].checkpoints[slot];
    row[policy] = { accuracy: c.right / c.total, entropy: c.entropy / c.total };
  }
  return row;
});

// ------------------------------------------------------------------ (e) calibration

const bins = Array.from({ length: 10 }, (_, b) => ({ lo: b / 10, hi: (b + 1) / 10, n: 0, sumPred: 0, sumY: 0 }));
for (let i = 0; i < pred.length; i++) {
  const b = bins[Math.min(9, Math.floor(pred[i] * 10))];
  b.n++;
  b.sumPred += pred[i];
  b.sumY += y[i];
}
const calibration = bins.map((b) => ({
  bin: `${b.lo.toFixed(1)}-${b.hi.toFixed(1)}`,
  n: b.n,
  meanPredicted: b.n ? b.sumPred / b.n : null,
  observed: b.n ? b.sumY / b.n : null,
}));
const ece = bins.reduce((s, b) => s + (b.n ? (b.n / pred.length) * Math.abs(b.sumY / b.n - b.sumPred / b.n) : 0), 0);

// ------------------------------------------------------------------ print

const f = (x) => (x === null || Number.isNaN(x) ? '   n/a' : x.toFixed(4));
const pad = (s, w) => String(s).padEnd(w);
const lpad = (s, w) => String(s).padStart(w);
const out = [];
const line = (s = '') => out.push(s);

line('Prayog tutor: evaluation on simulated learners');
line(`seed ${SEED} | ${N} learners | 24 items each: 6 predictions in book order, then 18 quiz items`);
line(
  `simulator: P(knows) ${SIM.pKnow}, P(holds a misconception | does not know) ${SIM.pHold}, slip ${SIM.slip}, ` +
    `attraction ${SIM.attract}, P(learns per question) ${SIM.pLearn}`,
);
line();

line('(a) Predicting the next response, before it is given (adaptive quiz order)');
for (const [label, block] of [
  ['all 24 responses', prediction.all],
  ['the 18 quiz responses only', prediction.quizOnly],
]) {
  line(`    ${label}: ${block.responses} responses, proportion correct ${f(block.proportionCorrect)}`);
  line(`    ${pad('', 34)}${lpad('AUC', 8)}${lpad('acc@0.5', 10)}${lpad('Brier', 9)}${lpad('log-loss', 10)}`);
  for (const [name, key] of [
    ['Tutor (BKT)', 'tutor'],
    ['Baseline: global base rate', 'baseRate'],
    ['Baseline: learner running mean', 'runningMean'],
    ['Ceiling: true simulator state', 'oracle'],
  ]) {
    const m = block[key];
    line(`    ${pad(name, 34)}${lpad(f(m.auc), 8)}${lpad(f(m.acc), 10)}${lpad(f(m.brier), 9)}${lpad(f(m.logLoss), 10)}`);
  }
  line();
}

line(`(b) Misconception detection at belief > 0.5 (${detection.pairs} learner x misconception pairs)`);
line(`    ${pad('', 50)}${lpad('base rate', 10)}${lpad('precision', 11)}${lpad('recall', 9)}${lpad('F1', 9)}${lpad('AUC', 9)}`);
for (const [name, key] of [
  ['ever flagged vs held when the lesson was first met', 'everFlaggedVsHeldAtFirstMeeting'],
  ['final belief vs still held at the end', 'finalBeliefVsStillHeldAtEnd'],
  ['final belief vs held when the lesson was first met', 'finalBeliefVsHeldAtFirstMeeting'],
]) {
  const m = detection[key];
  line(`    ${pad(name, 50)}${lpad(f(m.baseRate), 10)}${lpad(f(m.precision), 11)}${lpad(f(m.recall), 9)}${lpad(f(m.f1), 9)}${lpad(f(m.auc), 9)}`);
}
line('    stricter thresholds, final belief vs still held at the end:');
line(`    ${pad('belief above', 50)}${lpad('flagged', 10)}${lpad('precision', 11)}${lpad('recall', 9)}${lpad('F1', 9)}`);
for (const row of detection.thresholdSweep) {
  line(`    ${pad(row.threshold.toFixed(1), 50)}${lpad(f(row.flagged), 10)}${lpad(f(row.precision), 11)}${lpad(f(row.recall), 9)}${lpad(f(row.f1), 9)}`);
}
line();

line(`(c) Mastery classification after all 24 items: pL > 0.5 vs ground truth (${masteryResult.pairs} learner x lesson pairs)`);
line(
  `    accuracy ${f(masteryResult.accuracy)} | majority-class baseline ${f(masteryResult.majorityBaseline)} | ` +
    `base rate (knows) ${f(masteryResult.baseRateKnows)}`,
);
line(`    precision ${f(masteryResult.precision)} | recall ${f(masteryResult.recall)} | F1 ${f(masteryResult.f1)}`);
line();

line('(d) Question order: mastery classification accuracy and remaining uncertainty after k quiz items');
line('    (accuracy over learner x lesson pairs against the truth at that moment; entropy H in bits per lesson.');
line('     H can rise with k: every question is also a chance to learn, which the model has to allow for.)');
line(
  `    ${lpad('k', 3)}${lpad('adaptive', 12)}${lpad('random', 10)}${lpad('book order', 12)}   |` +
    `${lpad('adaptive H', 12)}${lpad('random H', 10)}${lpad('book H', 9)}`,
);
for (const row of policyTable) {
  line(
    `    ${lpad(row.k, 3)}${lpad(f(row.adaptive.accuracy), 12)}${lpad(f(row.random.accuracy), 10)}${lpad(f(row.book.accuracy), 12)}   |` +
      `${lpad(f(row.adaptive.entropy), 12)}${lpad(f(row.random.entropy), 10)}${lpad(f(row.book.entropy), 9)}`,
  );
}
line();

line("(e) Calibration of the tutor's prediction (all 24 responses, 10 bins)");
line(`    ${pad('predicted', 12)}${lpad('n', 8)}${lpad('mean predicted', 17)}${lpad('observed', 11)}`);
for (const row of calibration) {
  line(`    ${pad(row.bin, 12)}${lpad(row.n, 8)}${lpad(f(row.meanPredicted), 17)}${lpad(f(row.observed), 11)}`);
}
line(`    expected calibration error ${f(ece)}`);

console.log(out.join('\n'));

// ------------------------------------------------------------------ save

if (!SMOKE) {
  const round = (value) => {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 1e4) / 1e4 : null;
    if (Array.isArray(value)) return value.map(round);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, round(v)]));
    return value;
  };
  const results = round({
    study: {
      seed: SEED,
      learners: N,
      itemsPerLearner: 24,
      data: 'simulated learners (src/tutor/sim.js), not real students',
      simulator: { ...SIM },
      model: {
        priorL: PARAMS.priorL,
        slip: PARAMS.slip,
        guess: 1 / 3,
        pTQuiz: PARAMS.pT.quiz,
        lrPicked: PARAMS.lrPicked,
        lrAvoided: PARAMS.lrAvoided,
      },
    },
    prediction,
    misconceptionDetection: detection,
    masteryClassification: masteryResult,
    questionOrder: policyTable,
    calibration: { bins: calibration, expectedCalibrationError: ece },
  });
  const file = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'eval-results.json');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`);
  console.log(`\nwrote ${file}`);
}
