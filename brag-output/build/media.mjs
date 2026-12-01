// Brings the media into the composition: plates, takes, narration, the book's voice, sound effects.
// Reads from the scratch capture folder (pass it as the first argument) and from ../vo.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { VO, BOOK, CUTS, FX, TOTAL } from './edl.mjs';

const SCR = process.argv[2];
if (!SCR) throw new Error('usage: node media.mjs <capture scratch folder>');
const ROOT = path.resolve(import.meta.dirname, '..');
const A = path.join(ROOT, 'composition', 'assets');
const ff = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
for (const d of ['img', 'video', 'audio']) fs.mkdirSync(path.join(A, d), { recursive: true });

// 1. plates: real paper and real desk, photographed inside the book
ff('-i', path.join(SCR, 'plates', 'paper-b.jpg'), '-vf', 'scale=1920:1080:flags=lanczos', '-q:v', '2', path.join(A, 'img', 'paper.jpg'));
ff('-i', path.join(SCR, 'plates', 'desk-c.jpg'), '-vf', 'scale=1920:1080:flags=lanczos', '-q:v', '2', path.join(A, 'img', 'desk.jpg'));

// 2. takes
const takes = [...new Set(CUTS.map((c) => c.take))];
for (const t of takes) fs.copyFileSync(path.join(SCR, 'clips', `${t}.mp4`), path.join(A, 'video', `${t}.mp4`));

// 3. narration: every line at its place on the film's clock, one file. +5.6 dB brings Kokoro's level to about -16 LUFS.
const ids = Object.keys(VO).sort();
const inputs = ids.flatMap((id) => ['-i', path.join(ROOT, 'vo', `l${id}.wav`)]);
const graph = ids.map((id, i) => `[${i}:a]aresample=48000,adelay=${Math.round(VO[id] * 1000)}:all=1[a${i}]`).join(';')
  + `;${ids.map((_, i) => `[a${i}]`).join('')}amix=inputs=${ids.length}:normalize=0:dropout_transition=0,volume=5.6dB,alimiter=limit=0.79:attack=3:release=60:level=0,apad=whole_dur=${TOTAL}[out]`;
ff(...inputs, '-filter_complex', graph, '-map', '[out]', '-ac', '1', '-ar', '48000', '-t', String(TOTAL), path.join(A, 'audio', 'vo.wav'));

// 4. the book's own voice (public/voice), cut where it pauses
for (const b of BOOK) {
  ff('-ss', String(b.from), '-t', String(b.dur), '-i', path.join(ROOT, '..', 'public', 'voice', `${b.file}.mp3`),
    '-af', `afade=t=in:d=0.02,afade=t=out:st=${(b.dur - 0.09).toFixed(3)}:d=0.09,volume=1.0dB`, '-ac', '1', '-ar', '48000', path.join(A, 'audio', `${b.id}.wav`));
}

// 5. the sound of each take, cut to the part that is shown
for (const c of CUTS.filter((x) => x.sfx)) {
  ff('-ss', String(c.in), '-t', String(c.dur), '-i', path.join(SCR, 'clips', `${c.take}.wav`),
    '-af', `afade=t=in:d=0.03,afade=t=out:st=${(c.dur - 0.08).toFixed(3)}:d=0.08`, '-ac', '1', '-ar', '48000', path.join(A, 'audio', `take-${c.key}.wav`));
}

// 6. the book's sound effects, one file each
const LEN = { page: 0.75, 'pen-1.2': 1.45, 'pen-2.2': 2.45, lift: 0.55, stamp: 0.4, tick: 0.18, chime: 1.2, flap: 0.75, cover: 1.35, click: 0.22, riffle: 0.65, launch: 0.35, land: 0.3, no: 0.25 };
const table = JSON.parse(fs.readFileSync(path.join(SCR, 'plates', 'sounds.json'), 'utf8'));
for (const name of new Set(FX.map((f) => f[1]))) {
  const s = table.find((x) => x.name === name);
  if (!s) throw new Error(`no recorded sound "${name}"`);
  const d = LEN[name];
  ff('-ss', String(Math.max(0, s.at - 0.01)), '-t', String(d), '-i', path.join(SCR, 'plates', 'plates.wav'),
    '-af', `afade=t=out:st=${(d - 0.06).toFixed(3)}:d=0.06`, '-ac', '1', '-ar', '48000', path.join(A, 'audio', `fx-${name}.wav`));
}
fs.writeFileSync(path.join(A, 'audio', 'fx-len.json'), JSON.stringify(LEN));
console.log('media ready:', fs.readdirSync(path.join(A, 'audio')).length, 'audio files,', takes.length, 'takes');
