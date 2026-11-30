// What is printed on each page. Every function returns { canvas, regions }: the page as an image,
// plus the rectangles on it that can be touched or read aloud by the hover card.

import { PW, PH, PAGE_PX } from './book.js';
import {
  paper, flow, label, hand, font, equation, mathBox, mathText, toHtml, stripMarks,
  wobblyRect, wobblyLine, scribbleEllipse, tick, cross, arrow,
  INK, INK2, INK3, ACCENT, PENCIL, SERIF,
} from './type.js';

export const PGW = PW * PAGE_PX;
export const PGH = PH * PAGE_PX;

// left page: a wide outer margin for pencil notes, then the text column
const LX0 = 304, LX1 = 1372, LW = LX1 - LX0;
// right page: the figure owns the top; text sits under it
const RX0 = 178, RX1 = 1404, RW = RX1 - RX0;
export const FIG_TEXT_Y = 1206;
export const REPLY = { size: 40, lh: 44, lines: 3 };   // the pencilled reply under a set of answers
export const PRINT_ALPHA = 0.5;       // how dark a printed (not yet inked) drawing is

function sheet() {
  const c = document.createElement('canvas');
  c.width = PGW; c.height = PGH;
  return [c, c.getContext('2d')];
}

function folio(g, n, side) {
  g.font = font(24, { weight: 500 }); g.fillStyle = INK2; g.textBaseline = 'alphabetic';
  g.textAlign = side === 'L' ? 'left' : 'right';
  g.fillText(String(n), side === 'L' ? 120 : PGW - 120, 1972);
  g.textAlign = 'left';
}

function checkbox(g, x, y, s, seed) {
  wobblyRect(g, x, y, s, s, { seed, width: 2.2, color: INK2, jitter: 0.9 });
}

/** Three options with pencil marks. Returns the height used and pushes touch regions. */
function optionList(g, options, x, y, w, { chosen = null, correct = null, reveal = false, kind, regions, size = 33, row = 58, seed = 10 }) {
  options.forEach((opt, i) => {
    const oy = y + i * row;
    checkbox(g, x + 2, oy + 9, 30, seed + i * 7);
    g.font = font(size, { italic: true });
    const tw = Math.min(w - 60, g.measureText(stripMarks(opt)).width);
    flow(g, opt, x + 54, oy, w - 60, { size, italic: true, lh: row });
    if (chosen === i) {
      tick(g, x + 18, oy + 22, 24);
      scribbleEllipse(g, x + 54 + tw / 2, oy + 24, tw / 2 + 22, 25, { seed: seed + i });
    }
    if (reveal && correct === i && chosen !== i) hand(g, '← this one', x + 54 + tw + 26, oy + 2, { size: 36, color: ACCENT });
    if (reveal && chosen === i && correct !== i) cross(g, x + 17, oy + 24, 30);
    regions.push({ kind, index: i, rect: [x - 8, oy, w + 16, row] });
  });
  return options.length * row;
}

// ---------------------------------------------------------------------------------------------
// lesson, left page: the words
// ---------------------------------------------------------------------------------------------
export function lessonLeft(lesson, predict, st, pageNo) {
  const [c, g] = sheet();
  const regions = [];
  paper(g, PGW, PGH, 'L');
  label(g, `Class ${lesson.cls}  ·  Chapter ${lesson.chapter}  ·  ${lesson.chapterTitle}`, 120, 104, { size: 16, color: INK3, track: 4 });

  let y = 208;
  const top = y;
  label(g, `Lesson ${lesson.n}`, LX0, y, { size: 19 });
  y += 40;
  y += flow(g, lesson.title, LX0, y, LW, { size: 88, weight: 700, lh: 94 }) + 14;
  for (const p of lesson.intro) y += flow(g, p, LX0, y, LW, { size: 34, italic: true, lh: 45 }) + 10;
  regions.push({ kind: 'read', rect: [LX0 - 20, top, LW + 40, y - top], card: { k: `Lesson ${lesson.n}  ·  Class ${lesson.cls}`, big: lesson.title, html: lesson.intro.map(toHtml).join('<br>') } });

  // the equation card
  y += 16;
  const box = mathBox(g, lesson.equation, 76);
  const eqScale = Math.min(1, (LW - 60) / box.w);
  const asc = Math.max(70, box.asc * eqScale), desc = Math.max(18, box.desc * eqScale);
  const cardH = 22 + asc + desc + 16 + 32 + (lesson.eqUnits ? 30 : 0) + 14;
  g.strokeStyle = 'rgba(28, 36, 51, 0.16)'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(LX0 - 14, y, LW + 28, cardH, 10); g.stroke();
  g.fillStyle = 'rgba(255, 252, 244, 0.5)'; g.fill();
  const base = y + 22 + asc;
  const drawn = mathBox(g, lesson.equation, 76 * eqScale);
  drawn.draw(LX0 + 18, base);
  flow(g, lesson.eqWords, LX0 + 18, base + desc + 12, LW - 30, { size: 27, italic: true, color: INK });
  if (lesson.eqUnits) flow(g, lesson.eqUnits, LX0 + 18, base + desc + 49, LW - 30, { size: 21, color: INK2 });
  regions.push({ kind: 'read', rect: [LX0 - 14, y, LW + 28, cardH], card: { k: 'The equation', big: mathText(lesson.equation), html: `${toHtml(lesson.eqWords)}${lesson.eqUnits ? `<br><span style="opacity:.6;font-size:.82em">${toHtml(lesson.eqUnits)}</span>` : ''}` } });
  const eqY = y;
  y += cardH + 26;

  // key words
  label(g, 'Key words', LX0, y, { size: 15 });
  y += 30;
  for (const [term, def] of lesson.terms) {
    const h = flow(g, `**${term}**  *${def}*`, LX0, y, LW, { size: 28, lh: 37, color: INK2, boldWeight: 700 });
    regions.push({ kind: 'read', rect: [LX0 - 10, y, LW + 20, h], card: { k: 'Key word', html: `<b>${term}</b> ${toHtml(def)}` } });
    y += h + 3;
  }

  // predict
  y += 26;
  label(g, 'Predict', LX0, y, { size: 15 });
  y += 30;
  const qy = y;
  y += flow(g, predict.q, LX0, y, LW, { size: 36, weight: 650, italic: true, lh: 46 }) + 8;
  regions.push({ kind: 'read', rect: [LX0 - 10, qy, LW + 20, y - qy], card: { k: 'Predict before you touch anything', html: `<b>${toHtml(predict.q)}</b>` } });
  // the right answer is marked the moment the reader commits; the flap keeps the longer reason
  y += optionList(g, predict.options, LX0, y, LW, { chosen: st.choice, correct: predict.correct, reveal: st.choice !== null, kind: 'option', regions });

  // three lines of pencil are kept free here: the book writes its reply to the answer on the spot
  const reply = [LX0 - 6, y + 2, LW + 12, REPLY.lines * REPLY.lh + 12];
  y += reply[3] - 8;

  // the flap, and under it the answer (the gap leaves room for the flap once it is rolled up)
  y += 46;
  const flapH = Math.max(226, Math.min(300, PGH - 150 - y));
  const flap = [LX0 - 16, y, LW + 32, flapH];
  g.fillStyle = 'rgba(120, 92, 50, 0.07)';
  g.fillRect(...flap);
  label(g, st.choice === predict.correct ? 'Why you were right' : 'Why', LX0 + 6, y + 18, { size: 15 });
  flow(g, predict.why, LX0 + 6, y + 48, LW - 12, { size: 29, lh: 39 });
  regions.push({ kind: 'flap', rect: flap, card: st.lifted ? { k: 'Why', html: toHtml(predict.why) } : null });

  // challenge, in the margin
  const cy = flap[1] + 6;
  label(g, 'Challenge', 66, cy, { size: 14 });
  const ch = flow(g, lesson.challenge, 66, cy + 28, 208, { size: 25, italic: true, lh: 32, color: INK });
  regions.push({ kind: 'read', rect: [56, cy, 228, ch + 34], card: { k: 'Challenge', html: toHtml(lesson.challenge) } });

  folio(g, pageNo, 'L');
  return {
    canvas: c, regions, flap, reply,
    notes: [48, eqY - 4, 244, flap[1] - eqY - 20],     // margin strip for pencil working
    stamp: [170, Math.min(PGH - 210, cy + ch + 138)],   // where the challenge stamp lands
  };
}

/** The paper flap that hides the answer. Drawn once per lesson onto its own little canvas. */
export function flapFace(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  const g = c.getContext('2d');
  paper(g, c.width, c.height, 'none', '#ece1c8');
  g.strokeStyle = 'rgba(28, 36, 51, 0.3)'; g.lineWidth = 2;
  g.strokeRect(1, 1, c.width - 2, c.height - 2);
  label(g, 'Why?', 34, 30, { size: 20 });
  flow(g, 'Lift the flap to see the answer', 34, 72, c.width - 300, { size: 46, weight: 650 });
  flow(g, '…after you have made your prediction.', 34, 140, c.width - 300, { size: 29, italic: true, color: INK2 });
  hand(g, 'lift here', c.width - 232, 40, { size: 44 });
  arrow(g, c.width - 150, 104, c.width - 86, 178, { bend: -0.12 });
  return c;
}

// ---------------------------------------------------------------------------------------------
// lesson, right page: everything around the figure
// ---------------------------------------------------------------------------------------------
export function lessonRight(lesson, st, pageNo, print = null) {
  const [c, g] = sheet();
  const regions = [];
  paper(g, PGW, PGH, 'R');
  // the figure as it is printed in the book, before the pen wakes it up
  if (print) { g.save(); g.globalAlpha = PRINT_ALPHA; g.drawImage(print, 0, 0, PGW, PGH); g.restore(); }
  label(g, lesson.title, PGW - 120, 104, { size: 16, color: INK3, track: 4, align: 'right' });

  let y = FIG_TEXT_Y;
  // legend: numbered parts, flowing in rows
  let x = RX0;
  const row = 40, ly = y;
  lesson.legend.forEach((name, i) => {
    g.font = font(29, { weight: 700 }); const nw = g.measureText(String(i + 1)).width;
    g.font = font(27); const tw = g.measureText(name).width;
    if (x + nw + 12 + tw > RX1) { x = RX0; y += row; }
    g.font = font(29, { weight: 700 }); g.fillStyle = INK; g.fillText(String(i + 1), x, y + 27);
    g.font = font(27); g.fillStyle = INK2; g.fillText(name, x + nw + 12, y + 27);
    x += nw + 12 + tw + 44;
  });
  y += row;
  regions.push({ kind: 'read', rect: [RX0 - 10, ly, RW + 20, y - ly], card: { k: 'In the drawing', html: lesson.legend.map((n, i) => `<b>${i + 1}</b> ${n}`).join(' &nbsp; ') } });

  y += 20;
  const capY = y;
  y += flow(g, `Fig. ${lesson.n}  ${lesson.caption}`, RX0, y, RW, { size: 26, italic: true, color: INK2, lh: 34 }) + 10;
  const insY = y;
  y += flow(g, lesson.instruction, RX0, y, RW, { size: 36, weight: 650, italic: true, lh: 45 }) + 14;
  regions.push({ kind: 'read', rect: [RX0 - 10, capY, RW + 20, y - capY], card: { k: `Figure ${lesson.n}`, big: stripMarks(lesson.instruction), html: toHtml(lesson.caption) } });

  // switches printed on the page: the chosen setting is ringed in pencil
  for (const opt of lesson.options || []) {
    g.font = font(29, { italic: true }); g.fillStyle = INK2;
    g.fillText(opt.label, RX0, y + 32);
    let ox = RX0 + g.measureText(opt.label).width + 34;
    opt.choices.forEach((ch, i) => {
      g.font = font(31, { weight: 650 });
      const w = g.measureText(ch).width;
      g.fillStyle = INK; g.fillText(ch, ox, y + 32);
      if ((st.options?.[opt.id] ?? opt.value) === i) scribbleEllipse(g, ox + w / 2, y + 22, w / 2 + 22, 27, { seed: 31 + i });
      regions.push({ kind: 'choice', option: opt.id, index: i, rect: [ox - 20, y - 8, w + 40, 60] });
      ox += w + 62;
    });
    y += 64;
  }

  folio(g, pageNo, 'R');
  return { canvas: c, regions, noteY: Math.max(y + 16, 1650) };
}

// ---------------------------------------------------------------------------------------------
// front matter
// ---------------------------------------------------------------------------------------------
export function frontLeft() {
  const [c, g] = sheet();
  paper(g, PGW, PGH, 'L', '#efe4cc');
  label(g, 'How to read this book', LX0, 420, { size: 19 });
  const steps = [
    ['Predict.', 'Every lesson opens with a question. Commit to an answer before you touch anything.'],
    ['Touch the drawing.', 'The figure on the right-hand page is real. Drag it, tap it, try to break it.'],
    ['Lift the flap.', 'Only then read why. The book notes what you got wrong, and sends you back to the one experiment that will change your mind.'],
  ];
  let y = 500;
  steps.forEach(([head, body], i) => {
    hand(g, String(i + 1), LX0 + 6, y - 6, { size: 86, color: ACCENT, weight: 700 });
    y += flow(g, head, LX0 + 92, y, LW - 92, { size: 46, weight: 700 }) + 4;
    y += flow(g, body, LX0 + 92, y, LW - 110, { size: 31, italic: true, lh: 42, color: INK2 }) + 48;
  });
  hand(g, 'this copy learns how you think', LX0 + 92, y + 30, { size: 50 });
  arrow(g, LX0 + 560, y + 76, LX0 + 690, y + 110, { bend: 0.2 });
  return { canvas: c, regions: [] };
}

export function frontRight(lessons, quizPage) {
  const [c, g] = sheet();
  const regions = [];
  paper(g, PGW, PGH, 'R');
  const cx = (RX0 + RX1) / 2;
  g.textAlign = 'center'; g.fillStyle = INK;
  g.font = font(168, { weight: 600, italic: true });
  g.fillText('Prayog', cx, 420);
  g.fillStyle = ACCENT; g.fillRect(cx - 110, 468, 220, 3);
  g.fillStyle = INK; g.font = font(40, { weight: 500 });
  g.fillText('Physics for Class XI and XII', cx, 548);
  g.fillStyle = INK2; g.font = font(30, { italic: true });
  g.fillText('six experiments from the NCERT syllabus,', cx, 604);
  g.fillText('run on the page instead of described', cx, 644);
  g.textAlign = 'left';

  let y = 800;
  let cls = null;
  lessons.forEach((L) => {
    if (L.cls !== cls) {
      cls = L.cls; y += 26;
      label(g, `Class ${cls}`, RX0 + 60, y, { size: 17 });
      y += 44;
    }
    const page = L.n * 2;
    g.font = font(31, { weight: 500 }); g.fillStyle = INK2;
    g.fillText(`Ch ${L.chapter}`, RX0 + 60, y + 34);
    g.font = font(37, { weight: 650 }); g.fillStyle = INK;
    g.fillText(L.title, RX0 + 180, y + 34);
    const tw = g.measureText(L.title).width;
    g.font = font(31); g.fillStyle = INK2; g.textAlign = 'right';
    g.fillText(String(page), RX1 - 60, y + 34);
    g.textAlign = 'left';
    g.strokeStyle = INK3; g.lineWidth = 1.6; g.setLineDash([2, 9]);
    g.beginPath(); g.moveTo(RX0 + 180 + tw + 18, y + 30); g.lineTo(RX1 - 112, y + 30); g.stroke();
    g.setLineDash([]);
    regions.push({ kind: 'goto', spread: L.n, rect: [RX0 + 40, y - 6, RW - 80, 62] });
    y += 64;
  });
  y += 30;
  g.font = font(37, { weight: 650, italic: true }); g.fillStyle = INK;
  g.fillText('Check yourself, and your report', RX0 + 60, y + 34);
  g.font = font(31); g.fillStyle = INK2; g.textAlign = 'right';
  g.fillText(String(quizPage), RX1 - 60, y + 34);
  g.textAlign = 'left';
  regions.push({ kind: 'goto', spread: lessons.length + 1, rect: [RX0 + 40, y - 6, RW - 80, 62] });
  folio(g, 1, 'R');
  return { canvas: c, regions };
}

// ---------------------------------------------------------------------------------------------
// the closing spread: an adaptive quiz on the left, the reader's report on the right
// ---------------------------------------------------------------------------------------------
export function quizLeft(q, pageNo, printed = false) {
  const [c, g] = sheet();
  const regions = [];
  paper(g, PGW, PGH, 'L');
  label(g, 'Check yourself', 120, 104, { size: 16, color: INK3, track: 4 });

  let y = 208;
  label(g, 'The last lesson is about you', LX0, y, { size: 19 });
  y += 40;
  y += flow(g, 'What do you actually know?', LX0, y, LW, { size: 78, weight: 700, lh: 84 }) + 16;
  y += flow(g, 'Since page one this book has kept a model of its reader. Each question below is the one it expects to learn the most from, given every answer so far.', LX0, y, LW, { size: 33, italic: true, lh: 44 }) + 46;

  if (!q.item) {
    y += flow(g, q.answered ? 'That is every question in the book.' : 'Nothing to ask yet.', LX0, y, LW, { size: 44, weight: 650 }) + 14;
    flow(g, 'Your report is on the facing page. Tap a recommendation there to be taken to the experiment that will help most.', LX0, y, LW, { size: 33, italic: true, lh: 44, color: INK2 });
    hand(g, 'well read!', LX0 + 40, y + 190, { size: 76, color: ACCENT, weight: 700, rotate: -0.06 });
    folio(g, pageNo, 'L');
    return { canvas: c, regions };
  }

  label(g, `Question ${q.index}  ·  ${q.tag}`, LX0, y, { size: 16 });
  y += 36;
  const qy = y;
  y += flow(g, q.item.q, LX0, y, LW, { size: 39, weight: 650, lh: 50 }) + 22;
  regions.push({ kind: 'read', rect: [LX0 - 10, qy, LW + 20, y - qy], card: { k: q.tag, html: `<b>${toHtml(q.item.q)}</b>` } });
  const graded = q.choice !== null;
  y += optionList(g, q.item.options, LX0, y, LW, { chosen: q.choice, correct: q.item.correct, reveal: graded, kind: graded ? 'none' : 'quizopt', regions, size: 34, row: 72, seed: 50 + q.index });

  let reply = null;
  if (graded) {
    y += 26;
    const right = q.choice === q.item.correct;
    hand(g, right ? 'good job!' : 'not quite.', LX0, y, { size: 62, color: right ? '#1f6b3a' : ACCENT, weight: 700 });
    y += 70;
    // the book's own reply to this answer, in pencil (a live note while the page is open, printed once it is not)
    reply = [LX0 - 6, y, LW + 12, REPLY.lines * REPLY.lh + 12];
    if (printed) (q.reply || []).forEach((ln, i) => hand(g, ln.t, reply[0] + 4, reply[1] + 4 + i * REPLY.lh, { size: REPLY.size, color: ln.color, weight: ln.weight }));
    y += reply[3] + 6;
    const wy = y;
    y += flow(g, q.item.why, LX0, y, LW, { size: 30, lh: 41, color: INK }) + 34;
    regions.push({ kind: 'read', rect: [LX0 - 10, wy, LW + 20, y - wy - 30], card: { k: 'Why', html: toHtml(q.item.why) } });
    const w = hand(g, q.left ? 'next question' : 'see your report', LX0 + 6, y, { size: 56, weight: 700 });
    arrow(g, LX0 + w + 30, y + 30, LX0 + w + 120, y + 30);
    wobblyLine(g, LX0 + 4, y + 62, LX0 + w + 8, y + 64, { color: PENCIL, width: 2.4, seed: 9 });
    regions.push({ kind: 'next', rect: [LX0 - 14, y - 12, w + 170, 92] });
  }

  label(g, `${q.answered} answered  ·  ${q.left} left`, LX0, 1900, { size: 15, color: INK3 });
  folio(g, pageNo, 'L');
  return { canvas: c, regions, reply };
}

const pct = (p) => `${Math.round(p * 100)}%`;

export function reportRight(report, lessons, pageNo) {
  const [c, g] = sheet();
  const regions = [];
  paper(g, PGW, PGH, 'R');
  label(g, 'Your report', PGW - 120, 104, { size: 16, color: INK3, track: 4, align: 'right' });

  let y = FIG_TEXT_Y - 46;
  // legend doubles as the table of numbers
  const colW = RW / 2;
  report.skills.forEach((s, i) => {
    const x = RX0 + (i % 2) * colW, yy = y + Math.floor(i / 2) * 44;
    g.font = font(29, { weight: 700 }); g.fillStyle = INK; g.fillText(String(i + 1), x, yy + 30);
    g.font = font(27); g.fillStyle = INK2; g.fillText(s.title, x + 30, yy + 30);
    g.font = font(28, { weight: 650 }); g.fillStyle = s.evidence ? INK : INK3; g.textAlign = 'right';
    g.fillText(s.evidence ? pct(s.mastery) : 'unread', x + colW - 46, yy + 30);
    g.textAlign = 'left';
  });
  y += 3 * 44 + 18;
  y += flow(g, `Fig. ${lessons.length + 1}  What the book believes you have mastered. Each bar is a probability, updated after every answer. Predicted score on a fresh question: **${pct(report.readiness)}**.`, RX0, y, RW, { size: 26, italic: true, color: INK2, lh: 34 }) + 24;
  regions.push({ kind: 'read', rect: [RX0 - 10, FIG_TEXT_Y - 50, RW + 20, y - FIG_TEXT_Y + 40], card: { more: true, k: 'The learner model', big: `${pct(report.readiness)} predicted`, html: 'Bayesian knowledge tracing: one probability of mastery per chapter, updated by every prediction, quiz answer, experiment and challenge.' } });

  label(g, 'Spotted in your answers', RX0, y, { size: 15 });
  y += 34;
  const seen = report.misconceptions.filter((m) => m.status === 'active' || m.status === 'watch' || (m.status === 'cleared' && m.held))
    .sort((a, b) => b.belief - a.belief).slice(0, 4);
  if (!seen.length) {
    y += flow(g, 'Nothing yet. Make a prediction in any lesson and the book starts listening.', RX0, y, RW, { size: 29, italic: true, color: INK2, lh: 39 }) + 10;
  }
  for (const m of seen) {
    const active = m.status === 'active';
    g.font = font(29, { italic: true }); g.fillStyle = active ? INK : INK3;
    const text = `“${m.label}”`;
    g.fillText(text, RX0 + 46, y + 30);
    const tw = g.measureText(text).width;
    if (active) cross(g, RX0 + 16, y + 20, 22);
    else if (m.status === 'cleared') { tick(g, RX0 + 14, y + 20, 22, { color: '#1f6b3a' }); wobblyLine(g, RX0 + 44, y + 22, RX0 + 48 + tw, y + 20, { color: INK3, width: 2, seed: 5 }); }
    else { g.fillStyle = INK3; g.beginPath(); g.arc(RX0 + 16, y + 20, 5, 0, 7); g.fill(); }
    hand(g, active ? `${pct(m.belief)} likely` : m.status === 'cleared' ? 'cleared' : 'watching', RX0 + 46 + tw + 24, y - 2, { size: 36, color: active ? ACCENT : PENCIL });
    y += 46;
  }

  if (report.recommend) {
    y += 22;
    const L = lessons.find((l) => l.id === report.recommend.lesson);
    label(g, 'Read next', RX0, y, { size: 15 });
    y += 30;
    const ry = y;
    y += flow(g, `**${L ? L.title : ''}**, page ${L ? L.n * 2 : ''}.  *${report.recommend.reason}*`, RX0, y, RW - 150, { size: 31, lh: 41 }) + 8;
    hand(g, 'take me there', RX1 - 300, y - 2, { size: 46, weight: 700 });
    arrow(g, RX1 - 70, y + 26, RX1 - 10, y + 26);
    regions.push({ kind: 'recommend', lesson: report.recommend.lesson, stage: report.recommend.stage, rect: [RX0 - 10, ry - 6, RW + 20, y - ry + 66], card: { k: 'Read next', html: toHtml(report.recommend.reason) } });
  }
  folio(g, pageNo, 'R');
  return { canvas: c, regions };
}

/** A sheet nobody will read: what flashes past while several leaves riffle at once. */
export function blurLeaf(side) {
  const [c, g] = sheet();
  paper(g, PGW, PGH, side);
  g.fillStyle = 'rgba(28, 36, 51, 0.16)';
  const x0 = side === 'L' ? LX0 : RX0;
  for (let i = 0; i < 22; i++) g.fillRect(x0, 300 + i * 66, 600 + ((i * 37) % 420), 10);
  return { canvas: c, regions: [] };
}

export { SERIF };
