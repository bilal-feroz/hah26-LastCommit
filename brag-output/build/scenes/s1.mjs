// Act one, on paper: the still picture, the formula beside it, and the three things that go wrong.
// One sheet twice as wide as the frame; "and moves on" slides it across.
import { C, SERIF, HAND, words } from '../shared.mjs';

export default function s1({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);

  // ---- the printed figure: one projectile, frozen ----
  const P0 = [70, 470], P1 = [300, 70], P2 = [530, 470];
  const B = (k) => [P0[0] * (1 - k) ** 2 + 2 * P1[0] * k * (1 - k) + P2[0] * k * k, P0[1] * (1 - k) ** 2 + 2 * P1[1] * k * (1 - k) + P2[1] * k * k];
  const dots = [0.1, 0.2, 0.3, 0.4, 0.5, 0.72, 0.82, 0.92].map(B);
  const ball = B(0.62);
  const hatch = Array.from({ length: 19 }, (_, i) => `<path d="M${40 + i * 28} 484 l-14 16"/>`).join('');
  const fig = `
<svg id="s1-figsvg" viewBox="0 0 600 560" width="600" height="560" overflow="visible">
  <g class="pg-ink" style="stroke-width:2.2;opacity:.55" id="s1-hatch">${hatch}</g>
  <path id="s1-ground" class="pg-ink pg-draw" pathLength="100" d="M22 471 C160 468 420 473 578 470"/>
  <path id="s1-arc" class="pg-ink pg-draw" pathLength="100" style="stroke-width:4.5" d="M${P0} Q${P1} ${P2}"/>
  <g id="s1-dots">${dots.map((d, i) => `<circle id="s1-dot-${i}" cx="${d[0].toFixed(1)}" cy="${d[1].toFixed(1)}" r="6.5" fill="${C.ink}"/>`).join('')}</g>
  <g id="s1-ball"><circle cx="${ball[0].toFixed(1)}" cy="${ball[1].toFixed(1)}" r="22" fill="${C.paper}" stroke="${C.ink}" stroke-width="4.5"/>
    <path class="pg-ink" style="stroke-width:2.2" d="M${(ball[0] - 13).toFixed(1)} ${(ball[1] + 9).toFixed(1)} l22 -22 M${(ball[0] - 5).toFixed(1)} ${(ball[1] + 15).toFixed(1)} l20 -20"/></g>
  <g id="s1-u"><path class="pg-pencil" d="M70 470 L118 387 M118 387 l-17 9 M118 387 l1 19"/><text x="128" y="388" font-family='${HAND}' font-weight="700" font-size="46" fill="${C.pencil}">u</text></g>
  <g id="s1-th"><path class="pg-pencil" d="M134 470 A64 64 0 0 0 102 415"/><text x="146" y="446" font-family='${SERIF}' font-style="italic" font-size="38" fill="${C.pencil}">θ</text></g>
  <g id="s1-r"><path class="pg-pencil" d="M70 512 L530 512 M70 500 v24 M530 500 v24"/><text x="286" y="552" font-family='${HAND}' font-weight="700" font-size="46" fill="${C.pencil}">R</text></g>
  <path id="s1-ring" class="pg-red pg-draw" pathLength="100" d="M36 300 C30 150 190 34 322 40 C470 46 588 150 572 300 C560 420 420 462 300 458 C160 454 44 420 36 300 Z"/>
</svg>`;

  const pre = words('s1-pre', 'Physics is taught from');
  const h1 = words('s1-h1', 'still pictures');
  const h2 = words('s1-h2', 'of moving');
  const h3 = words('s1-h3', 'things.');

  // ---- panel two: three things go wrong ----
  const col = (i, x, num, title) => {
    const w = words(`s1-c${i}t`, title);
    return { ids: w.ids, html: `<div class="s1-col" style="left:${x}px"><div class="s1-num" id="s1-c${i}n">${num}</div><div class="s1-title">${w.html}</div></div>` };
  };
  const c1 = col(1, 192, '1', 'The picture can’t answer “what if?”');
  const c2 = col(2, 725, '2', 'Wrong ideas survive right answers.');
  const c3 = col(3, 1258, '3', 'In a class of forty, nobody is watching the individual.');
  const grid = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) grid.push([55 + c * 52, 26 + r * 44]);
  const hot = 2 * 8 + 5;

  const css = `
#s1-cam { position: absolute; left: 0; top: 0; width: 3840px; height: 1080px; }
#s1-black { position: absolute; inset: 0; background: ${C.dark}; }
.s1-panel { position: absolute; top: 0; width: 1920px; height: 1080px; }
#s1-pre { position: absolute; left: 196px; top: 214px; font: italic 500 54px/1 ${SERIF}; color: rgba(28,36,51,0.78); white-space: nowrap; }
.s1-hero { position: absolute; left: 190px; font: 800 132px/1 ${SERIF}; letter-spacing: -0.022em; color: ${C.ink}; white-space: nowrap; }
#s1-under { position: absolute; left: 190px; top: 418px; }
#s1-fig { position: absolute; left: 1126px; top: 236px; width: 600px; height: 600px; }
#s1-figcap { position: absolute; left: 22px; top: 566px; font: italic 400 25px/1 ${SERIF}; color: rgba(28,36,51,0.72); white-space: nowrap; }
#s1-case { position: absolute; left: 372px; top: -52px; font-size: 52px; white-space: nowrap; }
#s1-eq { position: absolute; left: 1150px; top: 372px; display: flex; align-items: center; gap: 22px; font: italic 500 98px/1 ${SERIF}; color: ${C.ink}; white-space: nowrap; }
#s1-eq .fr { display: flex; flex-direction: column; align-items: center; }
#s1-eq .fr span:first-child { padding: 0 14px 10px; border-bottom: 5px solid ${C.ink}; }
#s1-eq .fr span:last-child { padding-top: 6px; }
#s1-eq sup { font-size: 0.56em; }
#s1-eq .rm { font-style: normal; font-weight: 500; }
#s1-box { position: absolute; left: 1108px; top: 330px; }
#s1-mem { position: absolute; left: 1402px; top: 604px; font-size: 62px; color: ${C.accent}; white-space: nowrap; }
#s1-memline { position: absolute; left: 1396px; top: 668px; }
#s1-k2 { position: absolute; left: 196px; top: 150px; }
.s1-col { position: absolute; top: 214px; width: 470px; }
.s1-num { font: italic 800 84px/1 ${SERIF}; color: ${C.accent}; }
.s1-title { margin-top: 20px; font: 800 43px/1.12 ${SERIF}; letter-spacing: -0.012em; color: ${C.ink}; }
.s1-ill { position: absolute; top: 560px; width: 470px; height: 240px; }
.s1-note { position: absolute; font-size: 44px; white-space: nowrap; }
#s1-ans { position: absolute; left: 0; top: 96px; width: 300px; height: 104px; border: 3.5px solid ${C.ink}; border-radius: 7px; background: ${C.paper}; display: flex; align-items: center; padding-left: 26px; font: italic 500 50px/1 ${SERIF}; white-space: nowrap; }
#s1-ans .rm { font-style: normal; }
`;

  const html = `
<div class="pg-paper"></div>
<div id="s1-cam">
  <div class="s1-panel" style="left:0">
    <div id="s1-pre">${pre.html}</div>
    <div class="s1-hero" id="s1-l1" style="top:286px">${h1.html}</div>
    <svg id="s1-under" width="330" height="26" viewBox="0 0 330 26"><path id="s1-underp" class="pg-red pg-draw" pathLength="100" style="stroke-width:7" d="M6 14 C80 6 210 20 322 9"/></svg>
    <div class="s1-hero" id="s1-l2" style="top:432px">${h2.html}</div>
    <div class="s1-hero" id="s1-l3" style="top:578px">${h3.html}</div>
    <div id="s1-fig">${fig}
      <div id="s1-figcap">Fig. 3.1 &nbsp; A projectile, printed once.</div>
      <div id="s1-case" class="pg-hand" style="color:${C.accent}">exactly one case</div>
    </div>
    <svg id="s1-box" width="640" height="250" viewBox="0 0 640 250"><path id="s1-boxp" class="pg-pencil pg-draw" pathLength="100" d="M14 18 C200 8 470 14 624 20 C632 90 630 170 622 232 C440 242 180 238 16 230 C8 160 10 80 14 18 Z"/></svg>
    <div id="s1-eq"><span id="s1-eqa">R&thinsp;=</span><span class="fr" id="s1-eqb"><span>u<sup>2</sup>&thinsp;<span class="rm">sin</span>&thinsp;2θ</span><span>g</span></span></div>
    <div id="s1-mem" class="pg-hand">memorise.</div>
    <svg id="s1-memline" width="250" height="30" viewBox="0 0 250 30"><path id="s1-memp" class="pg-red pg-draw" pathLength="100" d="M6 10 C70 4 170 14 244 6 M14 22 C90 16 170 26 236 18"/></svg>
  </div>
  <div class="s1-panel" style="left:1920px">
    <div class="pg-kicker" id="s1-k2">Three things go wrong</div>
    ${c1.html}${c2.html}${c3.html}
    <div class="s1-ill" style="left:192px">
      <svg width="470" height="240" viewBox="0 0 470 240" overflow="visible">
        <path id="s1-i1g" class="pg-ink pg-draw" pathLength="100" style="stroke-width:3.4" d="M10 206 C150 203 330 208 458 205"/>
        <path id="s1-i1a" class="pg-ink pg-draw" pathLength="100" d="M40 205 Q210 -12 380 205"/>
        <path id="s1-i1b" class="pg-pencil pg-draw" pathLength="100" stroke-dasharray="none" style="stroke-dasharray:100 120" d="M40 205 Q150 -150 262 205"/>
        <text id="s1-i1q" x="276" y="120" font-family='${HAND}' font-weight="700" font-size="88" fill="${C.accent}">?</text>
      </svg>
      <div id="s1-n1" class="pg-hand s1-note" style="left:120px;top:-62px;">what if I fire at 60°?</div>
    </div>
    <div class="s1-ill" style="left:725px">
      <div id="s1-ans"><span id="s1-anst">R = 1.41 <span class="rm">m</span></span></div>
      <svg style="position:absolute;left:300px;top:92px" width="130" height="120" viewBox="0 0 130 120"><path id="s1-tick" class="pg-draw" pathLength="100" fill="none" stroke="${C.green}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" d="M22 66 L52 96 L112 22"/></svg>
      <div id="s1-n2" class="pg-hand s1-note" style="left:4px;top:-74px;font-size:43px;line-height:1.02;color:${C.accent}">“a steeper shot always<br>goes farther”</div>
      <svg style="position:absolute;left:-22px;top:-96px" width="470" height="150" viewBox="0 0 470 150" overflow="visible"><path id="s1-n2r" class="pg-red pg-draw" pathLength="100" style="stroke-width:3.2" d="M20 78 C10 24 150 4 250 8 C370 12 462 30 452 84 C444 130 300 142 210 140 C110 138 28 128 20 78 Z"/></svg>
    </div>
    <div class="s1-ill" style="left:1258px">
      <svg width="470" height="240" viewBox="0 0 470 240" overflow="visible">
        ${grid.map((g, i) => `<circle id="s1-g${i}" cx="${g[0]}" cy="${g[1]}" r="13" fill="${i === hot ? C.accent : C.paper}" stroke="${i === hot ? C.accent : C.ink}" stroke-width="3.2"/>`).join('')}
        <circle id="s1-hotring" cx="${grid[hot][0]}" cy="${grid[hot][1]}" r="27" fill="none" stroke="${C.accent}" stroke-width="3.2"/>
        <path id="s1-n3a" class="pg-red pg-draw" pathLength="100" style="stroke-width:3" d="M${grid[hot][0] - 8} ${grid[hot][1] + 30} C${grid[hot][0] - 30} ${grid[hot][1] + 70} 250 190 214 212"/>
      </svg>
      <div id="s1-n3" class="pg-hand s1-note" style="left:0;top:218px;font-size:41px;line-height:1.02;color:${C.accent}">thinks a magnet at rest<br>drives a current</div>
    </div>
  </div>
</div>
<div id="s1-black"></div>`;

  const seq = (ids, times, fn = 'word') => ids.map((id, i) => `PG.${fn}(tl, "#${id}", ${times[i]});`).join('\n');
  const js = `
// ---- 0.0 the pen draws the textbook figure ----
tl.fromTo("#s1-black", { opacity: 1 }, { opacity: 0, duration: 0.35, ease: "power2.out" }, 0);
PG.draw(tl, "#s1-ground", 0.12, 0.42);
tl.fromTo("#s1-hatch", { opacity: 0 }, { opacity: 0.55, duration: 0.3 }, 0.4);
PG.draw(tl, "#s1-arc", 0.42, 0.95, "power1.inOut");
${dots.map((_, i) => `PG.pop(tl, "#s1-dot-${i}", ${(0.55 + i * 0.09).toFixed(2)}, 0.2);`).join('\n')}
tl.set(["#s1-dot-0","#s1-dot-1","#s1-dot-2","#s1-dot-3","#s1-dot-4","#s1-dot-5","#s1-dot-6","#s1-dot-7","#s1-ball"], { transformOrigin: "50% 50%", transformBox: "fill-box" }, 0);
PG.pop(tl, "#s1-ball", 1.18, 0.3);
PG.word(tl, "#s1-u", 1.34, 0.2);
PG.word(tl, "#s1-th", 1.46, 0.2);
PG.word(tl, "#s1-r", 1.58, 0.2);
PG.word(tl, "#s1-figcap", 1.75, 0.25);
// ---- 0.7 "Physics is taught from still pictures of moving things." ----
${seq(pre.ids, [t('01', 'Physics'), t('01', 'is'), t('01', 'taught'), t('01', 'from')])}
PG.slam(tl, "#${h1.ids[0]}", ${t('01', 'still')});
PG.slam(tl, "#${h1.ids[1]}", ${t('01', 'pictures')});
PG.draw(tl, "#s1-underp", ${t('01', 'still') + 0.12}, 0.3, "power2.out");
PG.word(tl, "#${h2.ids[0]}", ${t('01', 'of')});
// the only thing on the page that moves is the word "moving"
tl.fromTo("#${h2.ids[1]}", { opacity: 0, x: -150, skewX: -16, filter: "blur(16px)" }, { opacity: 1, x: 0, skewX: 0, filter: "blur(0px)", duration: 0.34, ease: "expo.out" }, ${t('01', 'moving')});
PG.slam(tl, "#${h3.ids[0]}", ${t('01', 'things')});
// ---- 4.1 "A student sees one printed parabola, memorises the formula beside it, and moves on." ----
tl.to(["#s1-pre", "#s1-l1", "#s1-l2", "#s1-l3", "#s1-under"], { opacity: 0, y: -34, filter: "blur(12px)", duration: 0.34, ease: "power2.in", stagger: 0.03 }, ${t('02', 'A') - 0.02});
tl.fromTo("#s1-fig", { x: 0, y: 0, scale: 1 }, { x: -846, y: -34, scale: 1.16, duration: 0.85, ease: "power3.inOut", transformOrigin: "0% 0%" }, ${t('02', 'A') + 0.06});
PG.draw(tl, "#s1-ring", ${t('02', 'one')}, 0.62, "power1.inOut");
PG.write(tl, "#s1-case", ${t('02', 'printed')}, 0.5);
PG.rise(tl, "#s1-eqa", ${t('02', 'memorises') - 0.1}, 0.4, 18);
PG.rise(tl, "#s1-eqb", ${t('02', 'memorises') + 0.06}, 0.4, 18);
PG.draw(tl, "#s1-boxp", ${t('02', 'formula')}, 0.6, "power1.inOut");
PG.write(tl, "#s1-mem", ${t('02', 'beside')}, 0.34);
PG.draw(tl, "#s1-memp", ${t('02', 'beside') + 0.32}, 0.3, "power1.out");
// ---- "...and moves on": the sheet slides across ----
tl.fromTo("#s1-cam", { x: 0 }, { x: -1920, duration: 0.62, ease: "power3.inOut" }, ${t('02', 'moves') + 0.16});
tl.fromTo("#s1-cam", { filter: "blur(0px)" }, { filter: "blur(18px)", duration: 0.31, ease: "power2.in" }, ${t('02', 'moves') + 0.16});
tl.to("#s1-cam", { filter: "blur(0px)", duration: 0.31, ease: "power2.out" }, ${t('02', 'moves') + 0.47});
// ---- 9.9 three things go wrong ----
PG.word(tl, "#s1-k2", ${t('02', 'on') + 0.3}, 0.25);
PG.pop(tl, "#s1-c1n", ${t('03', 'But') - 0.08});
${seq(c1.ids, [t('03', 'the'), t('03', 'picture'), t('03', 'can’t'), t('03', 'answer'), t('03', 'what'), t('03', 'if')])}
PG.draw(tl, "#s1-i1g", ${t('03', 'But') + 0.1}, 0.3);
PG.draw(tl, "#s1-i1a", ${t('03', 'picture')}, 0.5);
PG.write(tl, "#s1-n1", ${t('03', 'what') - 0.12}, 0.55);
PG.draw(tl, "#s1-i1b", ${t('03', 'what') + 0.1}, 0.45);
PG.pop(tl, "#s1-i1q", ${t('03', 'if') + 0.16});
PG.pop(tl, "#s1-c2n", ${t('04', 'Wrong') - 0.08});
${seq(c2.ids, [t('04', 'Wrong'), t('04', 'ideas'), t('04', 'survive'), t('04', 'right'), t('04', 'answers')])}
PG.write(tl, "#s1-n2", ${t('04', 'ideas') - 0.2}, 0.7);
PG.draw(tl, "#s1-n2r", ${t('04', 'survive')}, 0.5);
PG.rise(tl, "#s1-ans", ${t('04', 'right') - 0.3}, 0.35, 16);
PG.draw(tl, "#s1-tick", ${t('04', 'right')}, 0.26, "power2.out");
PG.pop(tl, "#s1-c3n", ${t('05', 'And') - 0.08});
${seq(c3.ids, [t('05', 'in'), t('05', 'a'), t('05', 'class'), t('05', 'of'), t('05', 'forty'), t('05', 'nobody'), t('05', 'is'), t('05', 'watching'), t('05', 'the'), t('05', 'individual')])}
${grid.map((_, i) => `tl.fromTo("#s1-g${i}", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.22, ease: "back.out(2)", transformOrigin: "50% 50%", transformBox: "fill-box" }, ${(t('05', 'class') + i * 0.019).toFixed(3)});`).join('\n')}
tl.fromTo("#s1-g${hot}", { fill: "${C.paper}", stroke: "${C.ink}" }, { fill: "${C.accent}", stroke: "${C.accent}", duration: 0.12 }, ${t('05', 'individual')});
tl.fromTo("#s1-hotring", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.2)", transformOrigin: "50% 50%", transformBox: "fill-box" }, ${t('05', 'individual')});
PG.draw(tl, "#s1-n3a", ${t('05', 'individual') + 0.18}, 0.3);
PG.write(tl, "#s1-n3", ${t('05', 'individual') + 0.3}, 0.6);
// ---- the lamp goes out ----
tl.to("#s1-black", { opacity: 1, duration: 0.32, ease: "power2.in" }, ${(scene.dur - 0.45).toFixed(3)});
`;
  return { id: 's1', css, html, js };
}
