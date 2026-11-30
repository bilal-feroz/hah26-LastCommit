// Bayesian Knowledge Tracing (Corbett & Anderson, 1995) as pure functions.
//
// One hidden binary state per skill: the reader either has the idea (L) or does not.
// Every graded answer is noisy evidence about that state:
//   slip  = P(wrong answer | has the idea)
//   guess = P(right answer | does not have it)
// pL is the current probability that the reader has the idea.

const EPS = 1e-4;

/** Keep a probability strictly inside (0, 1) so that no update can lock the model. */
export function clampP(p) {
  if (!(p > EPS)) return EPS; // also catches NaN
  if (p > 1 - EPS) return 1 - EPS;
  return p;
}

/** P(next answer is correct) for an item with the given slip and guess. */
export function predictCorrect(pL, { slip, guess }) {
  const p = clampP(pL);
  return p * (1 - slip) + (1 - p) * guess;
}

/** Bayes' rule: P(L | this answer). */
export function posterior(pL, correct, { slip, guess }) {
  const p = clampP(pL);
  const known = correct ? p * (1 - slip) : p * slip;
  const unknown = correct ? (1 - p) * guess : (1 - p) * (1 - guess);
  return clampP(known / (known + unknown));
}

/** Learning transition: with probability pT the idea is picked up at this opportunity. */
export function learn(pL, pT) {
  const p = clampP(pL);
  return clampP(p + (1 - p) * pT);
}

/** One full BKT step: condition on the answer, then apply the learning transition params.pT. */
export function update(pL, correct, params) {
  return learn(posterior(pL, correct, params), params.pT ?? 0);
}

/** Binary entropy in bits. */
export function entropy(p) {
  if (!(p > 0) || !(p < 1)) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

/**
 * Expected reduction in the entropy of P(L) from asking one item with this slip and guess:
 * the mutual information between the hidden state and the answer. Never negative.
 */
export function expectedInfoGain(pL, params) {
  const p = clampP(pL);
  const pc = predictCorrect(p, params);
  const after = pc * entropy(posterior(p, true, params)) + (1 - pc) * entropy(posterior(p, false, params));
  return Math.max(0, entropy(p) - after);
}
