// The drawn scenes of the second half: how the AI works, setup, scale, what comes next, the name.
import { C, SERIF, HAND, words } from '../shared.mjs';
import { cut } from '../edl.mjs';

const vid = (key, scene, id, extra = '') => {
  const c = cut(key);
  return `<video id="${id}" class="clip pg-vid" data-start="${(c.at - scene.start).toFixed(3)}" data-duration="${c.dur}" data-media-start="${c.in}" data-track-index="0" muted playsinline src="assets/video/${c.take}.mp4" ${extra}></video>`;
};
const span = (key, scene) => { const c = cut(key); return `data-start="${(c.at - scene.start).toFixed(3)}" data-duration="${c.dur}"`; };
const seq = (ids, times, fn = 'word') => ids.map((id, i) => `PG.${fn}(tl, "#${id}", ${times[i]});`).join('\n');

// ---------------------------------------------------------------- s10: two kinds of AI
export function s10({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const h = words('s10-h', 'Two kinds of AI,');
  const h2 = words('s10-g', 'kept apart on purpose.');
  const css = `
#s10-wipe { position: absolute; inset: 0; }
#s10-k { position: absolute; left: 0; width: 1920px; top: 138px; text-align: center; }
#s10-h { position: absolute; left: 0; width: 1920px; top: 186px; text-align: center; font: 800 112px/1 ${SERIF}; letter-spacing: -0.02em; white-space: nowrap; }
#s10-g { position: absolute; left: 0; width: 1920px; top: 318px; text-align: center; font: italic 500 62px/1 ${SERIF}; color: ${C.accent}; white-space: nowrap; }
.s10-card { position: absolute; top: 468px; width: 640px; height: 350px; padding: 34px 44px; border: 3.5px solid ${C.ink}; border-radius: 10px; background: rgba(246,239,223,0.72); box-shadow: 10px 12px 0 rgba(28,36,51,0.10); }
.s10-card i { display: block; font: italic 800 104px/0.9 ${SERIF}; color: ${C.accent}; }
.s10-card b { display: block; margin-top: 16px; font: 800 45px/1.06 ${SERIF}; letter-spacing: -0.012em; white-space: nowrap; }
.s10-card em { display: block; margin-top: 12px; font: italic 400 29px/1.2 ${SERIF}; color: rgba(28,36,51,0.78); white-space: nowrap; }
.s10-card .pg-kicker { position: absolute; right: 40px; top: 50px; font-size: 30px; }
#s10-div { position: absolute; left: 940px; top: 452px; }`;
  const html = `<div id="s10-wipe"><div class="pg-paper"></div>
<div class="pg-kicker" id="s10-k">Under the paper</div>
<div id="s10-h">${h.html}</div><div id="s10-g">${h2.html}</div>
<div class="s10-card" id="s10-a" style="left:250px"><i>A</i><b>A model of the reader</b><em>a small probability model, in the browser</em><span class="pg-kicker">decides</span></div>
<div class="s10-card" id="s10-b" style="left:1030px"><i>B</i><b>Claude, holding the pencil</b><em>a large language model, behind our server</em><span class="pg-kicker">writes</span></div>
<svg id="s10-div" width="40" height="390" viewBox="0 0 40 390"><path id="s10-divp" class="pg-red" style="stroke-width:5;stroke-dasharray:16 14" d="M20 6 C16 120 24 260 20 384"/></svg></div>`;
  const js = `
// a page turns across the last shot
tl.fromTo("#s10-wipe", { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.42, ease: "power3.inOut" }, 0);
PG.word(tl, "#s10-k", ${t('12', 'Under')}, 0.25);
${seq(h.ids, [t('12', 'two'), t('12', 'kinds'), t('12', 'of'), t('12', 'AI')], 'slam')}
PG.rise(tl, "#s10-a", ${t('12', 'kinds') + 0.1}, 0.5, 40);
PG.rise(tl, "#s10-b", ${t('12', 'AI') + 0.05}, 0.5, 40);
${seq(h2.ids, [t('12', 'kept'), t('12', 'apart'), t('12', 'on'), t('12', 'purpose')])}
tl.fromTo("#s10-div", { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "power2.out" }, ${t('12', 'apart')});
tl.to("#s10-a", { x: -26, duration: 0.5, ease: "expo.out" }, ${t('12', 'apart')});
tl.to("#s10-b", { x: 26, duration: 0.5, ease: "expo.out" }, ${t('12', 'apart')});`;
  return { id: 's10', css, html, js };
}

// ---------------------------------------------------------------- s11: a model of the reader
const IDEAS = ['A flatter shot always goes farther', 'A steeper shot always goes farther', 'Moving sideways delays the fall', 'There is no gravity in orbit', 'A satellite needs its engines to stay up', 'A heavier satellite needs a different speed', 'A heavier bob swings more slowly', 'A heavier bob swings faster', 'A wider swing takes longer', 'Twice the distance means half the force', 'Distance does not change the force', 'The bigger charge pushes harder', 'A magnet at rest still drives a current', 'Induced current fades away slowly', 'The induced current helps the change', 'Half a lens gives half an image', 'No screen means no image', 'A real image is the right way up'];

export function s11({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const loc = (x) => +(x - scene.start).toFixed(3);
  const HOT = { 9: '67%', 12: '67%' }, WATCH = { 3: '41%' };
  const chips = IDEAS.map((s, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const cls = HOT[i] ? 'hot' : WATCH[i] ? 'watch' : '';
    return `<div id="s11-c${i}" class="s11-chip ${cls}" style="left:${192 + col * 518}px;top:${372 + row * 72}px"><span>${s}</span>${HOT[i] || WATCH[i] ? `<b>${HOT[i] || WATCH[i]}</b>` : ''}</div>`;
  }).join('');
  const css = `
#s11-A { position: absolute; left: 196px; top: 150px; font: italic 800 150px/0.9 ${SERIF}; color: ${C.accent}; }
#s11-h { position: absolute; left: 196px; top: 318px; font: 800 104px/1.02 ${SERIF}; letter-spacing: -0.02em; white-space: nowrap; }
.s11-f { position: absolute; left: 200px; font: italic 500 46px/1 ${SERIF}; color: rgba(28,36,51,0.82); white-space: nowrap; }
.s11-f::before { content: "—"; margin-right: 18px; color: ${C.accent}; font-style: normal; }
#s11-bayes { position: absolute; left: 1210px; top: 250px; }
#s11-grid { position: absolute; inset: 0; }
#s11-18 { position: absolute; left: 190px; top: 138px; font: italic 800 190px/1 ${SERIF}; color: ${C.accent}; letter-spacing: -0.03em; }
#s11-18t { position: absolute; left: 470px; top: 196px; font: 800 60px/1.06 ${SERIF}; letter-spacing: -0.015em; white-space: nowrap; }
#s11-18s { position: absolute; left: 474px; top: 276px; font: italic 400 34px/1 ${SERIF}; color: rgba(28,36,51,0.78); white-space: nowrap; }
.s11-chip { position: absolute; width: 500px; height: 60px; display: flex; align-items: center; justify-content: space-between; padding: 0 20px 0 22px; border: 2.6px solid rgba(28,36,51,0.6); border-radius: 30px; font: italic 500 22.5px/1 ${SERIF}; white-space: nowrap; color: ${C.ink}; }
.s11-chip.hot { background: ${C.accent}; border-color: ${C.accent}; color: #fdf6e6; }
.s11-chip.watch { border-color: ${C.accent}; border-style: dashed; }
.s11-chip b { font: 700 23px/1 ${SERIF}; font-style: normal; margin-left: 10px; }
.s11-chip.watch b { color: ${C.accent}; }
.s11-lab { position: absolute; font-size: 74px; }`;
  const html = `<div class="pg-paper"></div>
<div id="s11-title" class="clip" data-start="0" data-duration="${loc(cut('r1').at)}" data-track-index="3"><div id="s11-A">A</div><div id="s11-h">A model of the reader</div>
<div class="s11-f" id="s11-f1" style="top:480px">a small probability model</div>
<div class="s11-f" id="s11-f2" style="top:552px">it runs in the browser</div>
<div class="s11-f" id="s11-f3" style="top:624px">every number can be explained to a teacher</div></div>
${vid('r1', scene, 's11-r1')}
<div id="s11-l1w" class="clip" ${span('r1', scene)} data-track-index="1"><div id="s11-l1" class="pg-chalk s11-lab" style="left:150px;top:690px">one number for every chapter</div>
  <div id="s11-bkt" class="pg-tag" style="left:96px;top:66px"><span class="pg-kicker">How it knows</span><b>Bayesian Knowledge Tracing</b></div></div>
<div id="s11-grid" class="clip" data-start="${loc(cut('r1').at + cut('r1').dur)}" data-duration="${(cut('r2').at - cut('r1').at - cut('r1').dur).toFixed(3)}" data-track-index="2"><div class="pg-paper"></div>
  <div id="s11-18">18</div><div id="s11-18t">wrong ideas students really hold</div><div id="s11-18s">each one with its own number</div>
  ${chips}</div>
${vid('r2', scene, 's11-r2')}
<div id="s11-l2w" class="clip" ${span('r2', scene)} data-track-index="1"><div id="s11-l2" class="pg-chalk s11-lab" style="left:150px;top:690px">every answer moves the numbers</div></div>
${vid('n', scene, 's11-n')}
<div id="s11-t1w" class="clip" ${span('n', scene)} data-track-index="1"><div id="s11-t1" class="pg-tag" style="left:96px;top:66px"><span class="pg-kicker">It decides · 1</span><b>The note under the figure</b></div></div>
${vid('r3', scene, 's11-r3')}
<div id="s11-t2w" class="clip" ${span('r3', scene)} data-track-index="1"><div id="s11-t2" class="pg-tag" style="left:1330px;top:760px"><span class="pg-kicker">It decides · 2</span><b>The next question</b></div></div>
${vid('r4', scene, 's11-r4')}
<div id="s11-t3w" class="clip" ${span('r4', scene)} data-track-index="1"><div id="s11-t3" class="pg-tag" style="left:96px;top:66px"><span class="pg-kicker">It decides · 3</span><b>The report</b></div></div>`;
  const g0 = loc(cut('r1').at + cut('r1').dur);
  const js = `
PG.pop(tl, "#s11-A", ${t('13', 'The')}, 0.4);
PG.slam(tl, "#s11-h", ${t('13', 'first') + 0.1}, 0.3);
PG.rise(tl, "#s11-f1", ${t('13', 'small')}, 0.4, 16);
PG.rise(tl, "#s11-f2", ${t('13', 'reader') - 0.1}, 0.4, 16);
PG.rise(tl, "#s11-f3", ${t('13', 'reader') + 0.35}, 0.4, 16);
PG.write(tl, "#s11-l1", ${loc(cut('r1').at) + 0.25}, 0.7);
PG.rise(tl, "#s11-bkt", ${loc(cut('r1').at) + 0.15}, 0.4, -14);
PG.slam(tl, "#s11-18", ${g0 + 0.08}, 0.3);
PG.word(tl, "#s11-18t", ${g0 + 0.3}, 0.25);
PG.word(tl, "#s11-18s", ${g0 + 0.6}, 0.3);
${IDEAS.map((_, i) => `tl.fromTo("#s11-c${i}", { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.24, ease: "back.out(1.8)" }, ${(g0 + 0.35 + i * 0.045).toFixed(3)});`).join('\n')}
PG.write(tl, "#s11-l2", ${t('14', 'answer') - 0.1}, 0.8);
PG.rise(tl, "#s11-t1", ${loc(cut('n').at) + 0.1}, 0.35, -14);
PG.rise(tl, "#s11-t2", ${loc(cut('r3').at) + 0.08}, 0.3, -14);
PG.rise(tl, "#s11-t3", ${loc(cut('r4').at) + 0.08}, 0.3, -14);`;
  return { id: 's11', css, html, js };
}

// ---------------------------------------------------------------- s12: Claude, holding the pencil
export function s12({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const css = `
#s12-B { position: absolute; left: 196px; top: 132px; font: italic 800 150px/0.9 ${SERIF}; color: ${C.accent}; }
#s12-h { position: absolute; left: 330px; top: 160px; font: 800 96px/1.02 ${SERIF}; letter-spacing: -0.02em; white-space: nowrap; }
.s12-line { position: absolute; left: 204px; font-size: 68px; white-space: nowrap; }
.s12-rule { position: absolute; left: 196px; width: 1528px; height: 2px; background: rgba(44,63,102,0.22); }
.s12-chip { position: absolute; top: 566px; padding: 13px 26px; border-radius: 30px; border: 2.6px solid ${C.ink}; font: 650 30px/1 ${SERIF}; white-space: nowrap; }
.s12-box { position: absolute; top: 676px; height: 158px; padding: 20px 26px; border: 3.2px solid ${C.ink}; border-radius: 9px; background: rgba(246,239,223,0.72); }
.s12-box b { display: block; font: 800 34px/1 ${SERIF}; white-space: nowrap; }
.s12-box em { display: block; margin-top: 10px; font: italic 400 28px/1.2 ${SERIF}; color: rgba(28,36,51,0.8); white-space: nowrap; }
.s12-arrow { position: absolute; top: 722px; }
#s12-never { position: absolute; left: 1150px; top: 562px; font-size: 54px; color: ${C.accent}; white-space: nowrap; }
#s12-punch { position: absolute; left: 196px; top: 288px; font: italic 500 50px/1 ${SERIF}; color: rgba(28,36,51,0.82); white-space: nowrap; }
#s12-punch b { font-weight: 800; font-style: normal; color: ${C.ink}; }`;
  const arrow = (id, x) => `<svg id="${id}" class="s12-arrow" style="left:${x}px" width="110" height="60" viewBox="0 0 110 60"><path class="pg-ink" style="stroke-width:4" d="M8 30 H96 M96 30 l-18 -12 M96 30 l-18 12"/></svg>`;
  const html = `<div class="pg-paper"></div>
<div id="s12-B">B</div><div id="s12-h">Claude, holding the pencil</div>
<div id="s12-punch"><b>The model decides.</b> Claude writes.</div>
<div class="s12-rule" style="top:462px"></div><div class="s12-rule" style="top:542px"></div>
<div id="s12-w1" class="pg-hand s12-line" style="top:392px"><span style="color:${C.accent};font-weight:700">Not quite.</span> Both land at the same spot: the flatter shot</div>
<div id="s12-w2" class="pg-hand s12-line" style="top:472px">crosses faster but stays up less time.</div>
<div id="s12-c1" class="s12-chip" style="left:196px">one sentence</div>
<div id="s12-c2" class="s12-chip" style="left:446px">or one question, 45 words at most</div>
<div id="s12-never" class="pg-hand">it never sees or sets a probability</div>
<div class="s12-box" id="s12-b1" style="left:196px;width:400px"><b>The reader’s browser</b><em>the book · the reader model</em></div>
${arrow('s12-a1', 612)}
<div class="s12-box" id="s12-b2" style="left:738px;width:566px"><b>Our server function</b><em>holds the key · writes every prompt<br>physics only · rate limits</em></div>
${arrow('s12-a2', 1314)}
<div class="s12-box" id="s12-b3" style="left:1446px;width:290px"><b>Claude API</b><em>one reply, capped</em></div>`;
  const js = `
PG.pop(tl, "#s12-B", ${t('15', 'The')}, 0.4);
PG.slam(tl, "#s12-h", ${t('15', 'Claude') - 0.05}, 0.3);
PG.write(tl, "#s12-w1", ${t('15', 'writes') - 0.05}, 1.0);
PG.write(tl, "#s12-w2", ${t('15', 'writes') + 0.95}, 0.7);
PG.pop(tl, "#s12-c1", ${t('15', 'one')}, 0.3);
PG.pop(tl, "#s12-c2", ${t('15', 'one', 2)}, 0.3);
PG.rise(tl, "#s12-b1", ${t('15', 'answers') - 0.2}, 0.4, 24);
PG.word(tl, "#s12-a1", ${t('15', 'answers') + 0.05}, 0.2);
PG.rise(tl, "#s12-b2", ${t('15', 'answers') + 0.15}, 0.4, 24);
PG.word(tl, "#s12-a2", ${t('15', 'one', 2) - 0.05}, 0.2);
PG.rise(tl, "#s12-b3", ${t('15', 'one', 2) + 0.05}, 0.4, 24);
PG.write(tl, "#s12-never", ${t('15', 'never') - 0.1}, 0.8);
PG.word(tl, "#s12-punch", ${t('15', 'never') - 0.25}, 0.3);`;
  return { id: 's12', css, html, js };
}

// ---------------------------------------------------------------- s14: setup is one link
export function s14({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const URL = 'hah26-lastcommit.vercel.app';
  const chars = URL.split('').map((ch, i) => `<span id="s14-u${i}" class="pg-w">${ch}</span>`).join('');
  const c = cut('lamp');
  const css = `
#s14-dim { position: absolute; inset: 0; background: ${C.dark}; }
.s14-h { position: absolute; left: 0; width: 1920px; top: 128px; text-align: center; font: 800 100px/1 ${SERIF}; letter-spacing: -0.02em; color: #fbf3df; white-space: nowrap; }
.s14-h i { color: ${C.gold}; font-style: italic; }
#s14-bar { position: absolute; left: 500px; top: 276px; width: 920px; height: 96px; display: flex; align-items: center; gap: 20px; padding: 0 34px; border-radius: 999px; background: rgba(246,239,223,0.96); box-shadow: 0 14px 44px rgba(0,0,0,0.5); font: 500 46px/1 ${SERIF}; color: ${C.ink}; white-space: nowrap; }
#s14-win { position: absolute; left: 608px; top: 424px; width: 704px; height: 396px; border-radius: 18px; overflow: hidden; box-shadow: 0 30px 80px rgba(0,0,0,0.7), 0 0 0 3px rgba(214,165,70,0.55); background: ${C.dark}; }
#s14-v { position: absolute; left: 0; top: 0; width: 704px; height: 396px; object-fit: cover; }
.s14-st { position: absolute; top: 560px; padding: 16px 26px 14px; border: 6px solid ${C.accent}; border-radius: 10px; color: ${C.accent}; background: rgba(246,239,223,0.94); font: 800 50px/1 ${SERIF}; letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
.s14-stw { position: absolute; left: 0; top: 0; }`;
  const html = `<div class="pg-desk"></div>
<div class="s14-h" id="s14-h1">Setup is one link.</div>
<div class="s14-h" id="s14-h2">Any teacher. <i>Thirty seconds.</i></div>
<div id="s14-bar"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="${C.accent}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg><span>${chars}</span></div>
<div id="s14-win"><video id="s14-v" class="clip" data-start="${(c.at - scene.start).toFixed(3)}" data-duration="${c.dur}" data-media-start="${c.in}" data-track-index="0" muted playsinline src="assets/video/${c.take}.mp4"></video></div>
<div class="s14-stw" style="transform:rotate(-7deg)"><div class="s14-st" id="s14-s1" style="left:150px">No install</div></div>
<div class="s14-stw" style="transform:rotate(5deg)"><div class="s14-st" id="s14-s2" style="left:1400px;top:440px">No account</div></div>
<div id="s14-dim"></div>`;
  const type0 = t('16', 'Setup') + 0.05, per = 0.85 / URL.length;
  const js = `
tl.fromTo("#s14-dim", { opacity: 1 }, { opacity: 0, duration: 0.4, ease: "power2.out" }, 0);
PG.slam(tl, "#s14-h1", ${t('16', 'Setup')}, 0.3);
PG.rise(tl, "#s14-bar", ${t('16', 'Setup') - 0.1}, 0.45, 26);
${URL.split('').map((_, i) => `tl.fromTo("#s14-u${i}", { opacity: 0 }, { opacity: 1, duration: 0.02 }, ${(type0 + i * per).toFixed(3)});`).join('\n')}
tl.fromTo("#s14-win", { opacity: 0, scale: 0.9, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: "expo.out" }, ${(c.at - scene.start - 0.1).toFixed(3)});
tl.fromTo("#s14-s1", { opacity: 0, scale: 1.9 }, { opacity: 1, scale: 1, duration: 0.16, ease: "power4.in" }, ${t('16', 'install') - 0.12});
tl.fromTo("#s14-s2", { opacity: 0, scale: 1.9 }, { opacity: 1, scale: 1, duration: 0.16, ease: "power4.in" }, ${t('16', 'account') - 0.12});
PG.out(tl, "#s14-h1", ${t('16', 'Any') - 0.22}, 0.18);
PG.slam(tl, "#s14-h2", ${t('16', 'Any')}, 0.3);`;
  return { id: 's14', css, html, js };
}

// ---------------------------------------------------------------- s15: it scales
export function s15({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const FILES = ['projectile.js', 'orbit.js', 'pendulum.js', 'charges.js', 'induction.js', 'lens.js'];
  const cards = FILES.map((f, i) => `<div class="s15-card" id="s15-f${i}" style="left:${196 + i * 258}px"><span class="pg-kicker">Lesson ${i + 1}</span><b>${f}</b></div>`).join('')
    + [6, 7].map((i) => `<div class="s15-card ghost" id="s15-f${i}" style="left:${196 + i * 258}px"><b>+</b></div>`).join('');
  const dots = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) dots.push(`<i id="s15-d${r * 8 + c}" style="left:${c * 50}px;top:${r * 44}px"></i>`);
  const css = `
.s15-h { position: absolute; left: 196px; top: 132px; font: 800 108px/1 ${SERIF}; letter-spacing: -0.02em; color: #fbf3df; white-space: nowrap; }
#s15-p1, #s15-p2 { position: absolute; inset: 0; }
#s15-row { position: absolute; left: 0; top: 392px; width: 2400px; height: 200px; }
.s15-card { position: absolute; top: 0; width: 234px; height: 176px; padding: 24px 22px; border-radius: 6px 22px 6px 6px; background: #f6efdf; box-shadow: 0 16px 40px rgba(0,0,0,0.5); display: flex; flex-direction: column; justify-content: space-between; }
.s15-card .pg-kicker { font-size: 18px; }
.s15-card b { font: 700 30px/1 ${SERIF}; color: ${C.ink}; white-space: nowrap; }
.s15-card.ghost { background: transparent; box-shadow: none; border: 3px dashed rgba(246,239,223,0.55); align-items: center; justify-content: center; }
.s15-card.ghost b { font-size: 70px; color: rgba(246,239,223,0.7); }
#s15-eq { position: absolute; left: 196px; top: 628px; font: italic 500 54px/1 ${SERIF}; color: ${C.gold}; white-space: nowrap; }
#s15-dev { position: absolute; left: 196px; top: 286px; font: italic 500 48px/1.22 ${SERIF}; color: #fbf3df; white-space: nowrap; }
#s15-dev b { font-style: normal; font-weight: 800; color: ${C.gold}; }
#s15-grid { position: absolute; left: 196px; top: 520px; width: 400px; height: 220px; }
#s15-grid i { position: absolute; width: 34px; height: 26px; border-radius: 5px; border: 2.6px solid #fbf3df; background: rgba(214,165,70,0.25); }
#s15-field { position: absolute; left: 640px; top: 506px; width: 1090px; height: 230px; background-image: radial-gradient(circle, rgba(251,243,223,0.85) 1.6px, transparent 2.2px); background-size: 11px 11px; }
#s15-count { position: absolute; left: 1040px; top: 232px; width: 690px; text-align: right; font: 800 190px/1 ${SERIF}; letter-spacing: -0.03em; color: ${C.gold}; white-space: nowrap; font-variant-numeric: tabular-nums; }
#s15-countl { position: absolute; left: 1040px; top: 420px; width: 686px; text-align: right; font: 650 30px/1 ${SERIF}; letter-spacing: 0.24em; text-transform: uppercase; color: #fbf3df; white-space: nowrap; }
#s15-same { position: absolute; left: 196px; top: 770px; font: italic 800 96px/1 ${SERIF}; color: #fbf3df; white-space: nowrap; }`;
  const html = `<div class="pg-desk"></div>
<div class="s15-h" id="s15-h1">It scales.</div>
<div id="s15-p1"><div id="s15-row">${cards}</div><div id="s15-eq">one lesson = one file</div></div>
<div id="s15-p2"><div id="s15-dev">The reader model runs on<br>the <b>student’s own device</b>.<br>No server to grow.</div>
<div id="s15-grid">${dots.join('')}</div><div id="s15-field"></div>
<div id="s15-count">40</div><div id="s15-countl">students</div><div id="s15-same">Same page.</div></div>`;
  const js = `
PG.slam(tl, "#s15-h1", ${t('17', 'scales') - 0.15}, 0.3);
${FILES.map((_, i) => `tl.fromTo("#s15-f${i}", { opacity: 0, y: 60, rotation: ${i % 2 ? 5 : -5} }, { opacity: 1, y: 0, rotation: 0, duration: 0.5, ease: "expo.out" }, ${(t('17', 'Each') + i * 0.11).toFixed(3)});`).join('\n')}
PG.word(tl, "#s15-eq", ${t('17', 'single')}, 0.25);
PG.pop(tl, "#s15-f6", ${t('17', 'file') + 0.1}, 0.3);
PG.pop(tl, "#s15-f7", ${t('17', 'file') + 0.22}, 0.3);
tl.fromTo("#s15-row", { x: 0 }, { x: -330, duration: 1.1, ease: "power2.inOut" }, ${t('17', 'file')});
PG.out(tl, "#s15-p1", ${t('17', 'and', 2) + 0.1}, 0.25);
tl.fromTo("#s15-p2", { opacity: 0 }, { opacity: 1, duration: 0.01 }, ${t('17', 'and', 2) + 0.3});
PG.rise(tl, "#s15-dev", ${t('17', 'reader') - 0.05}, 0.45, 20);
PG.hide(tl, "#s15-grid"); PG.hide(tl, "#s15-field"); PG.hide(tl, "#s15-count"); PG.hide(tl, "#s15-countl"); PG.hide(tl, "#s15-same");
tl.to("#s15-grid", { opacity: 1, duration: 0.2 }, ${t('17', 'Forty') - 0.1});
${Array.from({ length: 40 }, (_, i) => `tl.fromTo("#s15-d${i}", { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }, ${(t('17', 'Forty') + i * 0.012).toFixed(3)});`).join('\n')}
PG.slam(tl, "#s15-count", ${t('17', 'Forty')}, 0.25);
PG.word(tl, "#s15-countl", ${t('17', 'students', 2)}, 0.2);
tl.fromTo("#s15-field", { opacity: 0, clipPath: "inset(0% 100% 0% 0%)" }, { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, ease: "power2.out" }, ${t('17', 'forty', 2)});
const s15n = { v: 40 };
tl.to(s15n, { v: 40000, duration: 0.9, ease: "power3.inOut", onUpdate: () => { document.getElementById("s15-count").textContent = Math.round(s15n.v).toLocaleString("en-US"); } }, ${t('17', 'forty', 2)});
PG.slam(tl, "#s15-same", ${t('17', 'same')}, 0.3);`;
  return { id: 's15', css, html, js };
}

// ---------------------------------------------------------------- s16: what comes next
export function s16({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const ICON = {
    Physics: '<ellipse cx="60" cy="60" rx="46" ry="24" transform="rotate(-28 60 60)"/><circle cx="60" cy="60" r="9" fill="#f3ead6" stroke="none"/>',
    Chemistry: '<path d="M48 14h24M52 14v32L26 96a8 8 0 0 0 7 12h54a8 8 0 0 0 7-12L68 46V14"/><path d="M36 82h48"/>',
    Biology: '<path d="M22 98C22 46 56 18 100 18c0 46-28 80-78 80z"/><path d="M22 98C46 74 66 54 86 34"/>',
    Mathematics: '<path d="M18 16v88h88"/><path d="M26 92c26-4 30-66 44-66s16 40 34 42"/>',
    Geography: '<ellipse cx="60" cy="60" rx="46" ry="38"/><ellipse cx="58" cy="58" rx="30" ry="24"/><ellipse cx="56" cy="56" rx="14" ry="10"/>',
    Economics: '<path d="M18 16v88h88"/><path d="M28 86l22-24 18 12 32-42"/><path d="M84 32h16v16"/>',
  };
  const B = [['Physics', '#1d2a3f'], ['Chemistry', '#1d3a30'], ['Biology', '#4a2230'], ['Mathematics', '#2b2a4a'], ['Geography', '#3f3420'], ['Economics', '#213840']];
  const books = B.map(([name, col], i) => `<div class="s16-book" id="s16-b${i}" style="left:${178 + i * 264}px;background:${col}"><div class="fr"></div><svg width="120" height="120" viewBox="0 0 120 120" fill="none" stroke="${C.gold}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg><b>${name}</b><span>${i === 0 ? 'Prayog' : 'next'}</span></div>`).join('');
  const css = `
.s16-l { position: absolute; left: 196px; font: 800 78px/1 ${SERIF}; letter-spacing: -0.018em; color: #fbf3df; white-space: nowrap; }
#s16-l3 { font: italic 500 47px/1 ${SERIF}; letter-spacing: 0; color: #fbf3df; }
#s16-l3 b { color: ${C.gold}; font-weight: 700; }
.s16-book { position: absolute; top: 470px; width: 238px; height: 330px; border-radius: 5px 12px 12px 5px; box-shadow: 0 26px 60px rgba(0,0,0,0.65), inset 9px 0 0 rgba(0,0,0,0.28); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; }
.s16-book .fr { position: absolute; inset: 15px 15px 15px 24px; border: 2.2px solid rgba(214,165,70,0.75); border-radius: 3px; }
.s16-book b { font: italic 600 35px/1 ${SERIF}; color: ${C.gold}; white-space: nowrap; }
.s16-book span { font: 650 20px/1 ${SERIF}; letter-spacing: 0.26em; text-transform: uppercase; color: rgba(243,234,214,0.7); white-space: nowrap; }
#s16-k { position: absolute; left: 196px; top: 838px; font-size: 22px; }`;
  const html = `<div class="pg-desk"></div>
<div class="s16-l" id="s16-l1" style="top:130px">Next: the rest of physics.</div>
<div class="s16-l" id="s16-l2" style="top:226px;color:${C.gold}">Then chemistry.</div>
<div class="s16-l" id="s16-l3" style="top:330px">Then every subject with a diagram, and <b>a wrong idea worth fixing.</b></div>
${books}
<div class="pg-kicker on-dark" id="s16-k">The engine needs one file per lesson</div>`;
  const js = `
PG.slam(tl, "#s16-l1", ${t('18', 'Next')}, 0.3);
tl.fromTo("#s16-b0", { opacity: 0, y: 90, rotation: -6 }, { opacity: 1, y: 0, rotation: 0, duration: 0.6, ease: "expo.out" }, ${t('18', 'rest') - 0.1});
PG.slam(tl, "#s16-l2", ${t('18', 'then')}, 0.3);
tl.fromTo("#s16-b1", { opacity: 0, y: 90, rotation: 6 }, { opacity: 1, y: 0, rotation: 0, duration: 0.6, ease: "expo.out" }, ${t('18', 'chemistry') - 0.1});
PG.word(tl, "#s16-l3", ${t('18', 'then', 2)}, 0.3);
${[2, 3, 4, 5].map((i, k) => `tl.fromTo("#s16-b${i}", { opacity: 0, y: 90, rotation: ${k % 2 ? 6 : -6} }, { opacity: 1, y: 0, rotation: 0, duration: 0.6, ease: "expo.out" }, ${(t('18', 'every') + k * 0.13).toFixed(3)});`).join('\n')}
PG.word(tl, "#s16-k", ${t('18', 'diagram')}, 0.3);`;
  return { id: 's16', css, html, js };
}

// ---------------------------------------------------------------- s17: the name
export function s17({ T, scene }) {
  const t = (id, w, n) => +(T(id, w, n) - scene.start).toFixed(3);
  const name = 'Prayog'.split('').map((ch, i) => `<span id="s17-n${i}" class="pg-w">${ch}</span>`).join('');
  const l1 = words('s17-a', 'The textbook that performs its own experiments,');
  const l2 = words('s17-b', 'and learns its reader.');
  const css = `
@font-face { font-family: "Nirmala UI"; src: local("Nirmala UI"); }
.s17-c { position: absolute; left: 0; width: 1920px; text-align: center; white-space: nowrap; }
#s17-dv { top: 150px; font: 400 54px/1 "Nirmala UI", sans-serif; color: rgba(214,165,70,0.85); }
#s17-name { top: 216px; font: italic 600 250px/1 ${SERIF}; letter-spacing: -0.012em; color: ${C.gold}; }
#s17-rule { position: absolute; left: 730px; top: 506px; width: 460px; height: 3px; background: ${C.gold}; opacity: 0.8; }
#s17-t1 { top: 548px; font: italic 400 54px/1 ${SERIF}; color: #fbf3df; }
#s17-t2 { top: 622px; font: italic 600 54px/1 ${SERIF}; color: #fbf3df; }
#s17-url { position: absolute; left: 0; width: 1920px; top: 742px; display: flex; justify-content: center; }
#s17-url span { padding: 16px 34px; border-radius: 999px; background: rgba(246,239,223,0.95); font: 600 36px/1 ${SERIF}; color: ${C.ink}; white-space: nowrap; }
#s17-team { top: 838px; font: 650 28px/1 ${SERIF}; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(251,243,223,0.82); }`;
  const html = `<div class="pg-desk"></div>
<div class="s17-c" id="s17-dv">प्रयोग</div>
<div class="s17-c" id="s17-name">${name}</div><div id="s17-rule"></div>
<div class="s17-c" id="s17-t1">${l1.html}</div><div class="s17-c" id="s17-t2">${l2.html}</div>
<div id="s17-url"><span id="s17-urls">hah26-lastcommit.vercel.app</span></div>
<div class="s17-c" id="s17-team">Team LastCommit &nbsp;·&nbsp; Hack After Hours 2026 &nbsp;·&nbsp; EdTech / Future of Learning</div>`;
  const on = t('bk-name', 'Prayog');
  const js = `
${'Prayog'.split('').map((_, i) => `tl.fromTo("#s17-n${i}", { opacity: 0, filter: "blur(14px)", y: 26 }, { opacity: 1, filter: "blur(0px)", y: 0, duration: 0.42, ease: "expo.out" }, ${(on + i * 0.075).toFixed(3)});`).join('\n')}
PG.word(tl, "#s17-dv", ${on + 0.35}, 0.4);
tl.fromTo("#s17-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: "expo.out" }, ${on + 0.5});
${seq(l1.ids, ['The', 'textbook', 'that', 'performs', 'its', 'own', 'experiments'].map((w) => t('19', w)))}
${seq(l2.ids, [t('19', 'and'), t('19', 'learns'), t('19', 'its', 2), t('19', 'reader')])}
PG.rise(tl, "#s17-urls", ${t('19', 'experiments')}, 0.5, 20);
PG.word(tl, "#s17-team", ${t('19', 'and')}, 0.4);`;
  return { id: 's17', css, html, js };
}
