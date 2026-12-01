// Writes the composition from the edit list:  node build.mjs
//   composition/index.html            the root: scene hosts, subtitles, every sound
//   composition/compositions/*.html   one file per scene
import fs from 'node:fs';
import path from 'node:path';
import { SCENES, TOTAL, BOOK, CUTS, FX } from './edl.mjs';
import { loadLines, at, groups } from './words.mjs';
import { C, SERIF, W, H, sceneFile } from './shared.mjs';
import s1 from './scenes/s1.mjs';
import { s4, s5, s6, s7, s8, s9 } from './scenes/footage.mjs';
import { s10, s11, s12, s14, s15, s16, s17 } from './scenes/design.mjs';

const OUT = path.resolve(import.meta.dirname, '..', 'composition');
fs.mkdirSync(path.join(OUT, 'compositions'), { recursive: true });
const lines = loadLines();
const T = (id, word, nth) => at(lines, id, word, nth);
const r3 = (x) => +x.toFixed(3);

// a scene may start a little early so that it can wipe in over the one before
const LEAD = { s10: 0.25 };
const MAKE = { s1, s4, s5, s6, s7, s8, s9, s10, s11, s12, s14, s15, s16, s17 };
const hosts = [];
for (const [id, start, end] of SCENES) {
  const s0 = r3(start - (LEAD[id] || 0));
  const scene = { id, start: s0, end, dur: r3(end - s0) };
  fs.writeFileSync(path.join(OUT, 'compositions', `${id}.html`), sceneFile(MAKE[id]({ T, scene, lines })));
  hosts.push(`      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${s0}" data-duration="${scene.dur}" data-track-index="${hosts.length % 2 ? 2 : 1}" data-track-kind="graphics" data-width="${W}" data-height="${H}"></div>`);
}

// ---- subtitles: every spoken word, a few at a time, each word brightening as it is said ----
const G = groups(lines);
const capHtml = G.map((g, i) => `<div id="cap-${i}" class="clip cap${g.who === 'book' ? ' book' : ''}" data-start="${g.start}" data-duration="${r3(g.end - g.start)}" data-track-index="${i % 2}"><div class="cap-in" id="cap-${i}-in">${g.words.map((w, k) => `<span id="cap-${i}-${k}" class="cw">${w.t}</span>`).join(' ')}</div></div>`).join('\n');
const capJs = G.map((g, i) => [
  `tl.fromTo("#cap-${i}-in", { y: 14, scale: 0.97 }, { y: 0, scale: 1, duration: 0.18, ease: "power3.out" }, ${g.start});`,
  ...g.words.map((w, k) => `tl.fromTo("#cap-${i}-${k}", { opacity: 0.42 }, { opacity: 1, duration: 0.09, ease: "power1.out" }, ${r3(Math.max(g.start, w.s - 0.03))});`),
  `tl.to("#cap-${i}", { opacity: 0, duration: 0.1, ease: "power2.in" }, ${r3(g.end - 0.1)});`,
].join('\n')).join('\n');
fs.writeFileSync(path.join(OUT, 'compositions', 'captions.html'), sceneFile({
  id: 'captions',
  css: `
.cap { position: absolute; left: 0; width: 1920px; bottom: 84px; display: flex; justify-content: center; }
.cap-in { padding: 12px 30px 15px; border-radius: 16px; background: rgba(13,10,8,0.82); font: 600 44px/1.1 ${SERIF}; color: #fbf3df; white-space: nowrap; }
.cap.book .cap-in { font-style: italic; color: ${C.gold}; }
.cw { display: inline-block; }`,
  html: capHtml,
  js: capJs,
}));

// ---- sound: narration, the book's own voice, the sound of each take, and the book's sound effects ----
const fxLen = JSON.parse(fs.readFileSync(path.join(OUT, 'assets', 'audio', 'fx-len.json'), 'utf8'));
const audio = [
  `      <audio id="vo" class="clip" data-start="0" data-duration="${TOTAL}" data-track-index="20" data-volume="1" src="assets/audio/vo.wav"></audio>`,
  ...BOOK.map((b) => `      <audio id="${b.id}" class="clip" data-start="${b.at}" data-duration="${b.dur}" data-track-index="21" data-volume="1" src="assets/audio/${b.id}.wav"></audio>`),
  ...CUTS.filter((c) => c.sfx).map((c) => `      <audio id="take-${c.key}" class="clip" data-start="${c.at}" data-duration="${c.dur}" data-track-index="22" data-volume="${c.sfx}" src="assets/audio/take-${c.key}.wav"></audio>`),
  ...FX.map(([t, name, vol], i) => `      <audio id="fx-${i}" class="clip" data-start="${t}" data-duration="${fxLen[name]}" data-track-index="${23 + (i % 2)}" data-volume="${vol}" src="assets/audio/fx-${name}.wav"></audio>`),
];

const vars = [
  { id: 'color-ground', type: 'color', label: 'Dark ground', default: C.dark },
  { id: 'color-paper', type: 'color', label: 'Paper', default: C.page },
  { id: 'color-ink', type: 'color', label: 'Ink', default: C.ink },
  { id: 'color-accent', type: 'color', label: 'Accent', default: C.accent },
  { id: 'color-gold', type: 'color', label: 'Gold', default: C.gold },
];
fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="en" data-resolution="landscape" data-composition-variables='${JSON.stringify(vars)}'>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>Prayog: the textbook that performs its own experiments</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.dark}; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: ${C.dark}; }
    </style>
  </head>
  <body>
    <!-- Generated by ../build/build.mjs from ../build/edl.mjs (the film's clock). Scenes live in compositions/. -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
${hosts.join('\n')}
      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-start="0" data-duration="${TOTAL}" data-track-index="9" data-track-kind="captions" data-width="${W}" data-height="${H}"></div>
${audio.join('\n')}
    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`);
console.log(`built ${hosts.length} scenes, ${G.length} subtitle groups, ${audio.length} sounds, ${TOTAL}s`);
console.log(G.map((g) => `${g.start.toFixed(2)}-${g.end.toFixed(2)} ${g.who === 'book' ? '[book] ' : ''}${g.text}`).join('\n'));
