// What every scene shares: the book's own palette and typefaces, and a few drawing helpers.
// The values come straight from the project (src/style.css, src/engine/type.js, src/engine/ink.js).

export const W = 1920, H = 1080;
export const C = {
  paper: '#f6efdf', page: '#eedfc2', ink: '#1c2433', pencil: '#2c3f66', accent: '#a23b2a', gold: '#d6a546',
  dark: '#0d0a08', cream: '#efe6d2', green: '#1f6b3a', field: '#ff3fb4', electron: '#2f7bff', warm: '#ff8a2a', kinetic: '#18c4dc',
  navy: '#1d2a3f',
};
export const SERIF = '"Source Serif 4", serif';
export const HAND = '"Caveat", cursive';

export const FONT_CSS = `
@font-face { font-family: "Source Serif 4"; font-style: normal; font-weight: 200 900; font-display: block; src: url('assets/fonts/SourceSerif4-latin-normal.woff2') format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Source Serif 4"; font-style: italic; font-weight: 200 900; font-display: block; src: url('assets/fonts/SourceSerif4-latin-italic.woff2') format('woff2'); unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: "Source Serif 4"; font-style: normal; font-weight: 200 900; font-display: block; src: url('assets/fonts/SourceSerif4-greek-normal.woff2') format('woff2'); unicode-range: U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF; }
@font-face { font-family: "Source Serif 4"; font-style: italic; font-weight: 200 900; font-display: block; src: url('assets/fonts/SourceSerif4-greek-italic.woff2') format('woff2'); unicode-range: U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF; }
@font-face { font-family: "Caveat"; font-style: normal; font-weight: 400 700; font-display: block; src: url('assets/fonts/Caveat-latin-normal.woff2') format('woff2'); }
`;

// Shared look. Class names start with pg- so that scenes mounted on one page cannot collide.
export const BASE_CSS = `
#root { position: absolute; inset: 0; overflow: hidden; font-family: ${SERIF}; color: ${C.ink}; -webkit-font-smoothing: antialiased; font-kerning: normal; }
.pg-fill { position: absolute; inset: 0; }
.pg-paper { position: absolute; inset: 0; background: ${C.page} url('assets/img/paper.jpg') center / cover no-repeat; }
.pg-desk { position: absolute; inset: 0; background: #1b0f07 url('assets/img/desk.jpg') center / cover no-repeat; }
.pg-desk::after { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse 62% 58% at 50% 34%, rgba(13,10,8,0.30) 0%, rgba(13,10,8,0.74) 62%, rgba(13,10,8,0.93) 100%); }
.pg-kicker { font: 650 28px/1 ${SERIF}; letter-spacing: 0.26em; text-transform: uppercase; color: ${C.accent}; white-space: nowrap; }
.pg-kicker.on-dark { color: ${C.gold}; }
.pg-hand { font-family: ${HAND}; font-weight: 600; color: ${C.pencil}; line-height: 1.08; }
.pg-w { display: inline-block; white-space: pre; }
.pg-ink { fill: none; stroke: ${C.ink}; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.pg-pencil { fill: none; stroke: ${C.pencil}; stroke-width: 3.2; stroke-linecap: round; stroke-linejoin: round; }
.pg-red { fill: none; stroke: ${C.accent}; stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
.pg-draw { stroke-dasharray: 100 120; stroke-dashoffset: 110; }
.pg-vid { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; }
.pg-tag { position: absolute; display: flex; flex-direction: column; gap: 9px; padding: 15px 26px 17px; border-radius: 14px; background: rgba(246,239,223,0.94); box-shadow: 0 10px 34px rgba(0,0,0,0.38), inset 0 0 0 1px rgba(28,36,51,0.08); }
.pg-tag .pg-kicker { font-size: 26px; letter-spacing: 0.2em; }
.pg-tag b { font: 700 36px/1.05 ${SERIF}; color: ${C.ink}; letter-spacing: -0.005em; white-space: nowrap; }
.pg-chalk { font-family: ${HAND}; font-weight: 700; color: #fbf3df; text-shadow: 0 2px 3px rgba(0,0,0,0.9), 0 0 18px rgba(0,0,0,0.75), 0 0 40px rgba(0,0,0,0.5); line-height: 1.02; white-space: nowrap; }
`;

/** Words as separate spans, so each can arrive on the syllable that says it. Returns { html, ids }. */
export function words(prefix, text, cls = '') {
  const parts = text.split(' ');
  const ids = parts.map((_, i) => `${prefix}-${i}`);
  const html = parts.map((w, i) => `<span id="${ids[i]}" class="pg-w ${cls}">${w}${i < parts.length - 1 ? ' ' : ''}</span>`).join('');
  return { html, ids };
}

/** The little GSAP vocabulary every scene uses. Inlined into each scene so a scene file stands on its own. */
export const PG_JS = `
const PG = {
  // a pen stroke: the line is drawn from its start to its end
  draw(tl, sel, t, d = 0.5, ease = "power2.inOut") { tl.fromTo(sel, { strokeDashoffset: 110 }, { strokeDashoffset: 0, duration: d, ease }, t); },
  // a word lands: no slide, just focus
  word(tl, sel, t, d = 0.16) { tl.fromTo(sel, { opacity: 0, filter: "blur(9px)" }, { opacity: 1, filter: "blur(0px)", duration: d, ease: "power3.out" }, t); },
  // a heavy word lands: slightly large, then still
  slam(tl, sel, t, d = 0.24) { tl.fromTo(sel, { opacity: 0, scale: 1.14, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: d, ease: "expo.out" }, t); },
  // handwriting: revealed left to right at the speed of a hand
  write(tl, sel, t, d = 0.6) { tl.fromTo(sel, { clipPath: "inset(-10% 100% -10% 0%)" }, { clipPath: "inset(-10% 0% -10% 0%)", duration: d, ease: "power1.inOut" }, t); },
  // something small pops into place
  pop(tl, sel, t, d = 0.34) { tl.fromTo(sel, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: d, ease: "back.out(1.6)" }, t); },
  rise(tl, sel, t, d = 0.45, y = 26) { tl.fromTo(sel, { opacity: 0, y, filter: "blur(8px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: d, ease: "expo.out" }, t); },
  out(tl, sel, t, d = 0.2) { tl.to(sel, { opacity: 0, filter: "blur(10px)", duration: d, ease: "power2.in" }, t); },
  hide(tl, sel) { tl.set(sel, { opacity: 0 }, 0); },
};
`;

/** One scene file. Everything a scene needs sits inside <template>, as the renderer expects. */
export function sceneFile({ id, css, html, js }) {
  return `<!-- ${id}: generated by brag-output/build/build.mjs from build/scenes. Edit freely; re-running the build overwrites it. -->
<template>
  <style>
${FONT_CSS}${BASE_CSS}${css}
  </style>
  <div id="root" data-composition-id="${id}" data-width="${W}" data-height="${H}">
${html}
  </div>
  <script>
(() => {
${PG_JS}
const tl = gsap.timeline({ paused: true });
${js}
window.__timelines["${id}"] = tl;
})();
  </script>
</template>
`;
}
