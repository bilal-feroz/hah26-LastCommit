// The edit decision list: one clock for the whole film. Every scene, voice line, take and caption
// is placed from here, so the footage, the narration and the subtitles cannot drift apart.

export const FPS = 30;
export const TOTAL = 125.0;

// narration: when each line starts (seconds of film)
export const VO = {
  '01': 0.70, '02': 4.10, '03': 10.00, '04': 12.50, '05': 15.05,
  '06': 25.60, '07': 30.85, '08': 37.05, '09': 43.05, '10': 48.75, '11': 56.25,
  '12': 64.50, '13': 68.90, '14': 76.50, '15': 83.40,
  '16': 91.60, '17': 98.00, '18': 108.20, '19': 118.60,
};

// the book's own recorded voice (public/voice): file, where in the file, where in the film
export const BOOK = [
  { id: 'bk-intro', file: 'intro', from: 0, dur: 4.72, at: 20.53, text: ['This is Prayog.', 'A physics book that performs its own experiments.'], cut: [0, 1.64] },
  { id: 'bk-push', file: 'induction', from: 6.40, dur: 2.80, at: 52.60, text: ['Push the magnet in, and the needle kicks.'], cut: [0] },
  { id: 'bk-name', file: 'intro', from: 0, dur: 1.45, at: 116.70, text: ['This is Prayog.'], cut: [0] },
];

// scenes: [id, start, end]
export const SCENES = [
  ['s1', 0.00, 18.95],     // the still picture, and three things that go wrong
  ['s4', 18.95, 27.30],    // the lamp comes on
  ['s5', 27.30, 36.90],    // turn a page: pen, stand, fire
  ['s6', 36.90, 42.90],    // six lessons
  ['s7', 42.90, 48.60],    // predict first
  ['s8', 48.60, 56.00],    // it explains itself out loud
  ['s9', 56.00, 64.30],    // ask the book
  ['s10', 64.30, 68.70],   // two kinds of AI
  ['s11', 68.70, 83.20],   // a model of the reader
  ['s12', 83.20, 91.40],   // Claude, holding the pencil
  ['s14', 91.40, 97.85],   // one link
  ['s15', 97.85, 108.00],  // it scales
  ['s16', 108.00, 116.40], // what comes next
  ['s17', 116.40, 125.00], // the name
];
export const scene = (id) => { const s = SCENES.find((x) => x[0] === id); return { id, start: s[1], end: s[2], dur: +(s[2] - s[1]).toFixed(3) }; };

// footage: which part of which take plays where. `in` is seconds into the take, `at` is seconds of film.
// The takes were filmed against this clock (scratch capture scripts), so their action already sits on the narration.
export const CUTS = [
  { scene: 's4', key: 'a', take: 'A-intro', in: 0.0, at: 19.0, dur: 8.3, sfx: 1.5 },
  { scene: 's5', key: 'b', take: 'B-turn', in: 0.0, at: 27.3, dur: 9.6, sfx: 1.5 },
  { scene: 's6', key: 'm3', take: 'M3', in: 1.2, at: 36.9, dur: 1.5 },
  { scene: 's6', key: 'm4', take: 'M4', in: 0.9, at: 38.4, dur: 1.5 },
  { scene: 's6', key: 'm5', take: 'M5', in: 2.3, at: 39.9, dur: 1.5 },
  { scene: 's6', key: 'm6', take: 'M6', in: 1.5, at: 41.4, dur: 1.5 },
  { scene: 's7', key: 'p', take: 'P-predict', in: 0.0, at: 42.9, dur: 5.7, sfx: 1.7 },
  { scene: 's8', key: 'v', take: 'V-voice', in: 0.0, at: 48.6, dur: 7.4 },
  { scene: 's9', key: 'q', take: 'Q-ask', in: 0.0, at: 56.0, dur: 8.3, sfx: 1.6 },
  { scene: 's11', key: 'r1', take: 'R-report', in: 1.0, at: 71.4, dur: 2.15 },
  { scene: 's11', key: 'r2', take: 'R-report', in: 4.7, at: 76.3, dur: 2.6, sfx: 1.6 },
  { scene: 's11', key: 'n', take: 'P2-note', in: 0.3, at: 78.9, dur: 2.05, sfx: 1.6 },
  { scene: 's11', key: 'r3', take: 'R-report', in: 11.0, at: 80.95, dur: 1.25, sfx: 1.4 },
  { scene: 's11', key: 'r4', take: 'R-report', in: 14.6, at: 82.2, dur: 1.0 },
  { scene: 's14', key: 'lamp', take: 'A-intro', in: 0.35, at: 92.95, dur: 4.9, sfx: 1.2 },
];
export const cut = (key) => CUTS.find((c) => c.key === key);

// the book's own sound effects (synthesised by src/engine/audio.js, recorded one by one), placed on the drawn scenes
export const FX = [
  [0.12, 'pen-1.2', 1.5], [5.15, 'pen-1.2', 1.2], [7.35, 'pen-1.2', 1.1], [8.9, 'page', 1.5],
  [11.3, 'pen-1.2', 1.0], [13.78, 'tick', 1.3], [15.4, 'riffle', 1.1], [17.77, 'tick', 1.3], [18.5, 'click', 1.3],
  [58.72, 'tick', 1.2], [64.02, 'page', 1.5], [67.38, 'pen-1.2', 1.0],
  [73.7, 'riffle', 1.2], [86.25, 'pen-2.2', 1.4],
  [91.3, 'page', 1.3], [93.44, 'stamp', 1.5], [94.4, 'stamp', 1.5],
  [99.1, 'riffle', 1.1], [104.45, 'riffle', 1.1],
  [108.0, 'page', 1.2], [110.6, 'cover', 1.2], [112.0, 'riffle', 1.2],
  [116.35, 'page', 1.2], [117.15, 'lift', 1.4],
];
