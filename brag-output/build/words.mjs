// Every spoken word of the film with its time on the film's clock, and the subtitle groups made from them.
// Narration timings come from vo/words/*.json (measured from the audio, never guessed); the text shown is the script's.

import fs from 'node:fs';
import path from 'node:path';
import { VO, BOOK } from './edl.mjs';

const VO_DIR = path.resolve(import.meta.dirname, '..', 'vo');
const pretty = (s) => s.replace(/"(\S)/g, '“$1').replace(/(\S)"/g, '$1”').replace(/'/g, '’');
const bare = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const r3 = (x) => Math.round(x * 1000) / 1000;

// the book's own voice: word times inside the recordings (public/voice), measured the same way
const BOOK_WORDS = {
  intro: [['This', 0.16, 0.32], ['is', 0.32, 0.48], ['Prayog.', 0.48, 1.35], ['A', 1.6, 1.76], ['physics', 1.76, 2.24], ['book', 2.24, 2.56], ['that', 2.56, 2.72], ['performs', 2.72, 3.2], ['its', 3.2, 3.44], ['own', 3.44, 3.76], ['experiments.', 3.76, 4.56]],
  induction: [['Push', 6.44, 6.64], ['the', 6.64, 6.8], ['magnet', 6.8, 7.28], ['in,', 7.28, 7.52], ['and', 7.6, 7.84], ['the', 7.84, 8.08], ['needle', 8.08, 8.64], ['kicks.', 8.64, 9.13]],
};

export function loadLines() {
  const rows = fs.readFileSync(path.join(VO_DIR, 'lines.tsv'), 'utf8').trim().split('\n').map((l) => l.split('\t'));
  const lines = [];
  for (const [id, raw] of rows) {
    const asr = JSON.parse(fs.readFileSync(path.join(VO_DIR, 'words', `l${id}.json`), 'utf8'));
    const script = pretty(raw).split(/\s+/);
    let timed = asr.map((w) => [w.start, w.end]);
    if (timed.length === script.length - 1) {
      // the recogniser wrote "forty thousand" as one token (40,000): give each word its share
      const i = asr.findIndex((w) => /\d,\d/.test(w.text));
      if (i < 0) throw new Error(`line ${id}: cannot align`);
      const [s, e] = timed[i], m = s + (e - s) * 0.42;
      timed = [...timed.slice(0, i), [s, m], [m, e], ...timed.slice(i + 1)];
    }
    if (timed.length !== script.length) throw new Error(`line ${id}: ${timed.length} timings for ${script.length} words`);
    const at = VO[id];
    lines.push({ id, who: 'narrator', start: at, end: r3(at + timed[timed.length - 1][1]), text: pretty(raw), words: script.map((t, k) => ({ t, s: r3(at + timed[k][0]), e: r3(at + timed[k][1]) })) });
  }
  for (const b of BOOK) {
    const ws = BOOK_WORDS[b.file].filter((w) => w[1] >= b.from - 0.05 && w[2] <= b.from + b.dur + 0.05);
    lines.push({ id: b.id, who: 'book', start: b.at, end: r3(b.at + b.dur), text: ws.map((w) => w[0]).join(' '), words: ws.map(([t, s, e]) => ({ t, s: r3(b.at + s - b.from), e: r3(b.at + e - b.from) })) });
  }
  lines.sort((a, b) => a.start - b.start);
  return lines;
}

/** When a word of a narration line is spoken: at(lines, '07', 'stands') or at(lines, '08', 'one', 2) for its second use. */
export function at(lines, id, word, nth = 1) {
  const L = lines.find((l) => l.id === id);
  let n = 0;
  for (const w of L.words) if (bare(w.t) === bare(word) && ++n === nth) return w.s;
  throw new Error(`no word "${word}" (${nth}) in line ${id}`);
}

/** Subtitle groups: a few words at a time, broken where the voice breaks. */
export function groups(lines) {
  const out = [];
  for (const L of lines) {
    let cur = [];
    const flush = () => { if (cur.length) { out.push({ who: L.who, words: cur }); cur = []; } };
    L.words.forEach((w, i) => {
      cur.push(w);
      const next = L.words[i + 1];
      const chars = cur.reduce((n, x) => n + x.t.length + 1, 0);
      const stop = /[.?!:”]$/.test(w.t);
      const comma = /,$/.test(w.t);
      const gap = next ? next.s - w.e : 0;
      if (!next || stop || (comma && cur.length >= 3) || cur.length >= 6 || chars >= 30 || gap > 0.3) flush();
    });
  }
  // a lone short word reads badly: fold it into its neighbour when they belong to the same breath
  for (let i = out.length - 1; i > 0; i--) {
    const g = out[i], p = out[i - 1];
    if (g.words.length === 1 && p.who === g.who && g.words[0].s - p.words[p.words.length - 1].e < 0.2 && p.words.length <= 6 && !/[.?!]$/.test(p.words[p.words.length - 1].t)) {
      p.words.push(...g.words); out.splice(i, 1);
    }
  }
  out.forEach((g, i) => {
    const next = out[i + 1];
    const first = g.words[0].s, last = g.words[g.words.length - 1].e;
    g.start = r3(Math.max(0.15, first - 0.08));
    g.end = r3(next && next.words[0].s - last < 0.55 ? next.words[0].s - 0.08 : last + 0.35);
    g.text = g.words.map((w) => w.t).join(' ');
  });
  return out;
}
