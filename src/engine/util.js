// Small maths, easing and timing helpers shared by the whole book.

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const smoothstep = (a, b, x) => smooth(invLerp(a, b, x));
export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;

/** Frame-rate independent exponential approach: the "glide" every camera and needle uses. */
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
  },
};

/** Deterministic random numbers, so the wood grain and paper fibres look the same on every run. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------------------------
// A tiny tween scheduler driven by the render loop's clock (so everything pauses together).
// ---------------------------------------------------------------------------------------------
const active = new Set();

/**
 * Animate a number from 0 to 1. Resolves when finished; `cancel()` on the returned promise stops it.
 * @param {number} dur seconds
 * @param {(k:number, raw:number)=>void} fn called every frame with the eased and raw progress
 */
export function tween(dur, fn, easing = ease.inOut, delay = 0) {
  let resolve;
  const p = new Promise((r) => (resolve = r));
  const tw = { t: -delay, dur: Math.max(1e-4, dur), fn, easing, resolve, dead: false };
  active.add(tw);
  p.cancel = () => { tw.dead = true; active.delete(tw); resolve(false); };
  if (delay <= 0) fn(easing(0), 0);
  return p;
}

export const wait = (sec) => tween(sec, () => {}, ease.linear);

export function updateTweens(dt) {
  for (const tw of [...active]) {
    if (tw.dead) continue;
    tw.t += dt;
    if (tw.t < 0) continue;
    const raw = clamp(tw.t / tw.dur);
    tw.fn(tw.easing(raw), raw);
    if (raw >= 1) { active.delete(tw); tw.resolve(true); }
  }
}

/** Format a number the way a student would write it in a margin: 3 significant figures, no trailing noise. */
export function sig(x, n = 3) {
  if (!isFinite(x)) return '∞';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1000 || a < 0.01) {
    const e = Math.floor(Math.log10(a));
    const m = x / Math.pow(10, e);
    return `${m.toFixed(n - 1)}×10${sup(e)}`;
  }
  const d = Math.max(0, n - 1 - Math.floor(Math.log10(a)));
  return x.toFixed(d);
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sup = (n) => String(n).split('').map((c) => SUP[c] ?? c).join('');
