// A small typesetter on Canvas2D: paper, running text with *italic* and **bold**, hand lettering,
// hand-drawn marks, and textbook equations (fractions, roots, sub- and superscripts).

import { mulberry32 } from './util.js';

export const SERIF = '"Source Serif 4 Variable", "Source Serif 4", Georgia, serif';
export const HAND = '"Caveat Variable", "Caveat", "Segoe Print", cursive';
export const INK = '#1c2433';
export const INK2 = 'rgba(28, 36, 51, 0.76)';
export const INK3 = 'rgba(28, 36, 51, 0.5)';
export const ACCENT = '#a23b2a';
export const PENCIL = '#2c3f66';

export const font = (size, { weight = 400, italic = false, family = SERIF } = {}) =>
  `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;

/** Every glyph the pages use, so the browser fetches the right font subsets before we draw. */
export async function loadFonts() {
  const probe = 'Prayog θπεΦλμΔφω√×÷°²₀';
  const specs = [
    font(32), font(32, { weight: 700 }), font(32, { italic: true }), font(32, { weight: 600, italic: true }),
    font(32, { family: HAND, weight: 500 }), font(32, { family: HAND, weight: 700 }),
  ];
  await Promise.all(specs.map((s) => document.fonts.load(s, probe).catch(() => {})));
  await document.fonts.ready;
}

// ---------------------------------------------------------------------------------------------
// paper
// ---------------------------------------------------------------------------------------------
let fibre = null;
function fibreTile() {
  if (fibre) return fibre;
  const rnd = mulberry32(1903);
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 512, y = rnd() * 512, a = rnd() * Math.PI, l = 3 + rnd() * 11;
    g.strokeStyle = rnd() < 0.5 ? `rgba(120, 96, 60, ${0.03 + rnd() * 0.05})` : `rgba(255, 252, 240, ${0.05 + rnd() * 0.08})`;
    g.lineWidth = 0.6 + rnd() * 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return (fibre = c);
}

/** A sheet of cream book paper. `side` is 'L' or 'R': the gutter shadow falls on the spine edge. */
export function paper(g, W, H, side, tone = '#f4ecd9') {
  g.fillStyle = tone;
  g.fillRect(0, 0, W, H);
  g.fillStyle = g.createPattern(fibreTile(), 'repeat');
  g.fillRect(0, 0, W, H);
  // the page darkens a touch toward its edges, and more into the gutter
  const edge = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
  edge.addColorStop(0, 'rgba(110, 80, 40, 0)'); edge.addColorStop(1, 'rgba(110, 80, 40, 0.13)');
  g.fillStyle = edge; g.fillRect(0, 0, W, H);
  if (side !== 'L' && side !== 'R') return;
  const gx = side === 'R' ? 0 : W, dir = side === 'R' ? 1 : -1;
  const gut = g.createLinearGradient(gx, 0, gx + dir * 250, 0);
  gut.addColorStop(0, 'rgba(70, 48, 22, 0.38)'); gut.addColorStop(0.35, 'rgba(70, 48, 22, 0.12)'); gut.addColorStop(1, 'rgba(70, 48, 22, 0)');
  g.fillStyle = gut; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------------------------------------
// running text
// ---------------------------------------------------------------------------------------------
/** "a *b* **c**" -> [{t:'a ', i:false, b:false}, ...] */
export function parseRuns(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    const s = m[0];
    if (s.startsWith('**')) out.push({ t: s.slice(2, -2), b: true });
    else out.push({ t: s.slice(1, -1), i: true });
    last = m.index + s.length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

export const stripMarks = (text) => text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
export const toHtml = (text) => text
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>');

/**
 * Flow marked-up text into a column. Returns the height used.
 * opts: size, lh (line height), weight, italic, color, family, align ('left' | 'center'), boldWeight
 */
export function flow(g, text, x, y, maxW, opts = {}) {
  const { size = 32, lh = size * 1.32, weight = 400, italic = false, color = INK, family = SERIF, align = 'left', boldWeight = 700, measure = false } = opts;
  const runs = parseRuns(text);
  const words = [];
  for (const r of runs) {
    const f = font(size, { weight: r.b ? boldWeight : weight, italic: r.i ? !italic : italic, family });
    g.font = f;
    for (const piece of r.t.split(/(\s+)/)) {
      if (!piece) continue;
      words.push({ t: piece, f, w: g.measureText(piece).width, space: /^\s+$/.test(piece) });
    }
  }
  const lines = [[]];
  let w = 0;
  for (const wd of words) {
    if (!wd.space && w + wd.w > maxW && lines[lines.length - 1].length) { lines.push([]); w = 0; }
    if (wd.space && w === 0) continue;
    lines[lines.length - 1].push(wd); w += wd.w;
  }
  if (!measure) {
    g.fillStyle = color; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    lines.forEach((line, i) => {
      while (line.length && line[line.length - 1].space) line.pop();
      const lw = line.reduce((a, b) => a + b.w, 0);
      let cx = align === 'center' ? x + (maxW - lw) / 2 : x;
      const by = y + i * lh + size * 0.82;
      for (const wd of line) { g.font = wd.f; g.fillText(wd.t, cx, by); cx += wd.w; }
    });
  }
  return lines.length * lh;
}

/** Small capitals with wide tracking: lesson labels and running heads. */
export function label(g, text, x, y, { size = 21, color = ACCENT, track = 5, align = 'left', weight = 650 } = {}) {
  g.font = font(size, { weight });
  g.letterSpacing = `${track}px`;
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(text.toUpperCase(), x, y + size * 0.82);
  g.letterSpacing = '0px'; g.textAlign = 'left';
}

/** Pencil handwriting. Returns the width drawn. */
export function hand(g, text, x, y, { size = 40, color = PENCIL, weight = 500, align = 'left', rotate = 0 } = {}) {
  g.save();
  g.translate(x, y); g.rotate(rotate);
  g.font = font(size, { family: HAND, weight });
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillText(text, 0, size * 0.74);
  const w = g.measureText(text).width;
  g.restore();
  return w;
}

// ---------------------------------------------------------------------------------------------
// hand-drawn marks
// ---------------------------------------------------------------------------------------------
/** A pen line that is not quite straight. */
let measurer = null;
/** How wide a piece of handwriting is. */
export function handWidth(text, { size = 40, weight = 500 } = {}) {
  measurer ||= document.createElement('canvas').getContext('2d');
  measurer.font = font(size, { family: HAND, weight });
  return measurer.measureText(text).width;
}

/**
 * Break a sentence into lines of handwriting no wider than maxW. `first` is how much narrower the
 * first line is (it may open with a word in another colour). At most `max` lines: the rest is dropped
 * at a word, with an ellipsis.
 */
export function handLines(text, maxW, { size = 40, weight = 500, first = 0, max = 99 } = {}) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    const room = maxW - (out.length === 0 ? first : 0);
    if (line && handWidth(next, { size, weight }) > room) { out.push(line); line = word; } else line = next;
  }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/[\s,;:.]+\S*$/, '') + ' …'; }
  return out;
}

export function wobblyLine(g, x0, y0, x1, y1, { seed = 1, width = 2, color = INK, jitter = 1.4 } = {}) {
  const rnd = mulberry32(seed);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26));
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    g.lineTo(x0 + (x1 - x0) * t + (rnd() - 0.5) * jitter * 2, y0 + (y1 - y0) * t + (rnd() - 0.5) * jitter * 2);
  }
  g.stroke();
}

export function wobblyRect(g, x, y, w, h, o = {}) {
  const s = o.seed ?? 1;
  wobblyLine(g, x, y, x + w, y, { ...o, seed: s });
  wobblyLine(g, x + w, y, x + w, y + h, { ...o, seed: s + 1 });
  wobblyLine(g, x + w, y + h, x, y + h, { ...o, seed: s + 2 });
  wobblyLine(g, x, y + h, x, y, { ...o, seed: s + 3 });
}

/** The loop a pencil makes when it circles an answer: slightly open, slightly lopsided. */
export function scribbleEllipse(g, cx, cy, rx, ry, { seed = 3, width = 2.4, color = PENCIL } = {}) {
  const rnd = mulberry32(seed);
  const a0 = -2.5 + rnd() * 0.4, turns = 1.08 + rnd() * 0.06;
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = a0 + t * turns * Math.PI * 2;
    const k = 1 + 0.05 * Math.sin(a * 2 + seed) + t * 0.05;
    const px = cx + Math.cos(a) * rx * k, py = cy + Math.sin(a) * ry * k + Math.cos(a) * ry * 0.08;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.stroke();
}

export function tick(g, x, y, s, { color = PENCIL, width = 4 } = {}) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x - s * 0.5, y); g.lineTo(x - s * 0.12, y + s * 0.42); g.lineTo(x + s * 0.62, y - s * 0.62); g.stroke();
}

export function cross(g, x, y, s, { color = ACCENT, width = 4 } = {}) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - s * 0.45, y - s * 0.45); g.lineTo(x + s * 0.45, y + s * 0.45);
  g.moveTo(x + s * 0.45, y - s * 0.45); g.lineTo(x - s * 0.45, y + s * 0.45); g.stroke();
}

export function arrow(g, x0, y0, x1, y1, { color = PENCIL, width = 2.6, head = 16, bend = 0 } = {}) {
  const mx = (x0 + x1) / 2 + (y1 - y0) * bend, my = (y0 + y1) / 2 - (x1 - x0) * bend;
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
  const a = Math.atan2(y1 - my, x1 - mx);
  g.beginPath();
  g.moveTo(x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head);
  g.lineTo(x1, y1);
  g.lineTo(x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head);
  g.stroke();
}

// ---------------------------------------------------------------------------------------------
// equations
//   'R = '                      plain: letters italic, everything else upright
//   { rm: 'sin' }               upright word
//   { sub: ['v', '0'] }         { sup: ['u', '2'] }
//   { frac: [num, den] }        { sqrt: body }
//   [ ... ]                     a row of any of the above
// ---------------------------------------------------------------------------------------------
const LETTER = /[A-Za-zͰ-Ͽἀ-῿]/;

function textBox(g, str, size, upright, color) {
  const segs = [];
  let cur = null;
  for (const ch of str) {
    const it = !upright && LETTER.test(ch);
    if (!cur || cur.it !== it) { cur = { it, t: '' }; segs.push(cur); }
    cur.t += ch;
  }
  let w = 0;
  for (const s of segs) {
    s.f = font(size, { italic: s.it, weight: s.it ? 500 : 400 });
    g.font = s.f; s.w = g.measureText(s.t).width; w += s.w;
  }
  return {
    w, asc: size * 0.72, desc: size * 0.24,
    draw(x, y) {
      g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      for (const s of segs) { g.font = s.f; g.fillText(s.t, x, y); x += s.w; }
    },
  };
}

export function mathBox(g, node, size, color = INK) {
  if (typeof node === 'string') return textBox(g, node, size, false, color);
  if (Array.isArray(node)) {
    const kids = node.map((n) => mathBox(g, n, size, color));
    return {
      w: kids.reduce((a, k) => a + k.w, 0),
      asc: Math.max(...kids.map((k) => k.asc)), desc: Math.max(...kids.map((k) => k.desc)),
      draw(x, y) { for (const k of kids) { k.draw(x, y); x += k.w; } },
    };
  }
  if (node.rm !== undefined) return textBox(g, node.rm, size, true, color);
  if (node.sub || node.sup) {
    const [b, s] = node.sub || node.sup;
    const base = mathBox(g, b, size, color), small = mathBox(g, s, size * 0.6, color);
    const dy = node.sub ? size * 0.2 : -size * 0.4;
    return {
      w: base.w + small.w + size * 0.03,
      asc: Math.max(base.asc, small.asc - dy), desc: Math.max(base.desc, small.desc + dy),
      draw(x, y) { base.draw(x, y); small.draw(x + base.w + size * 0.02, y + dy); },
    };
  }
  if (node.frac) {
    const num = mathBox(g, node.frac[0], size * 0.84, color), den = mathBox(g, node.frac[1], size * 0.84, color);
    const pad = size * 0.16, gap = size * 0.13, axis = size * 0.27;
    const w = Math.max(num.w, den.w) + pad * 2;
    return {
      w: w + size * 0.08,
      asc: axis + gap + num.asc + num.desc, desc: gap + den.asc + den.desc - axis,
      draw(x, y) {
        x += size * 0.04;
        num.draw(x + (w - num.w) / 2, y - axis - gap - num.desc);
        den.draw(x + (w - den.w) / 2, y - axis + gap + den.asc);
        g.fillStyle = color; g.fillRect(x, y - axis - size * 0.022, w, size * 0.044);
      },
    };
  }
  if (node.sqrt) {
    const body = mathBox(g, node.sqrt, size, color);
    const hook = size * 0.5, over = size * 0.14;
    return {
      w: hook + body.w + size * 0.12,
      asc: body.asc + over + size * 0.06, desc: body.desc,
      draw(x, y) {
        const top = y - body.asc - over, bot = y + body.desc * 0.9;
        g.strokeStyle = color; g.lineWidth = size * 0.05; g.lineJoin = 'miter'; g.lineCap = 'butt';
        g.beginPath();
        g.moveTo(x + size * 0.04, y - size * 0.24);
        g.lineTo(x + size * 0.14, y - size * 0.3);
        g.lineTo(x + size * 0.28, bot);
        g.lineTo(x + hook - size * 0.04, top);
        g.lineTo(x + hook + body.w + size * 0.08, top);
        g.stroke();
        body.draw(x + hook, y);
      },
    };
  }
  return textBox(g, String(node), size, false, color);
}

/** Draw an equation centred on (cx, baseline). Shrinks to fit maxW. Returns the box. */
export function equation(g, node, cx, baseline, size, maxW = Infinity, color = INK) {
  let box = mathBox(g, node, size, color);
  if (box.w > maxW) { size *= maxW / box.w; box = mathBox(g, node, size, color); }
  box.draw(cx - box.w / 2, baseline);
  return box;
}

/** Plain-text reading of an equation node, for the hover card and the text version. */
export function mathText(node) {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(mathText).join('');
  if (node.rm !== undefined) return node.rm;
  if (node.sub) return `${mathText(node.sub[0])}<sub>${mathText(node.sub[1])}</sub>`;
  if (node.sup) return `${mathText(node.sup[0])}<sup>${mathText(node.sup[1])}</sup>`;
  if (node.frac) return `(${mathText(node.frac[0])}) / (${mathText(node.frac[1])})`;
  if (node.sqrt) return `√(${mathText(node.sqrt)})`;
  return '';
}
