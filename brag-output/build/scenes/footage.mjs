// The scenes made of real footage of the book (s4 to s9): the take, plus a little lettering on top.
import { C, SERIF, HAND, words } from '../shared.mjs';
import { cut } from '../edl.mjs';

const vid = (key, scene, id) => {
  const c = cut(key);
  return `<video id="${id}" class="clip pg-vid" data-start="${(c.at - scene.start).toFixed(3)}" data-duration="${c.dur}" data-media-start="${c.in}" data-track-index="0" muted playsinline src="assets/video/${c.take}.mp4"></video>`;
};
const tag = (id, kicker, title, style = 'left:96px;top:66px') => `<div id="${id}" class="pg-tag" style="${style}"><span class="pg-kicker">${kicker}</span><b>${title}</b></div>`;
const voiceTag = (id) => `<div id="${id}" class="pg-tag" style="left:96px;top:66px;flex-direction:row;align-items:center;gap:14px;padding:13px 24px 13px 18px"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="${C.accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.6h3.1L11.6 6v12l-4.5-3.6H4z"/><path d="M15 9.3a4 4 0 0 1 0 5.4M17.6 6.8a7.6 7.6 0 0 1 0 10.4"/></svg><b style="font-size:28px;font-weight:650">the book’s own voice</b></div>`;

export function s4({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const name = 'Prayog'.split('').map((ch, i) => `<span id="s4-n${i}" class="pg-w">${ch}</span>`).join('');
  const css = `
#s4-lock { position: absolute; left: 150px; top: 596px; }
#s4-name { font: italic 600 176px/1 ${SERIF}; letter-spacing: -0.012em; color: ${C.gold}; text-shadow: 0 4px 30px rgba(0,0,0,0.75), 0 0 80px rgba(0,0,0,0.6); white-space: nowrap; }
#s4-rule { width: 430px; height: 3px; margin: 16px 0 18px 8px; background: ${C.gold}; opacity: 0.8; }
#s4-sub { margin-left: 8px; font: italic 400 38px/1.2 ${SERIF}; color: ${C.cream}; text-shadow: 0 2px 4px rgba(0,0,0,0.9), 0 0 24px rgba(0,0,0,0.8); white-space: nowrap; }
#s4-sub .dv { font-family: "Nirmala UI", sans-serif; font-style: normal; color: ${C.gold}; }
@font-face { font-family: "Nirmala UI"; src: local("Nirmala UI"); }
#s4-bg { position: absolute; inset: 0; background: ${C.dark}; }`;
  const html = `<div id="s4-bg"></div>${vid('a', scene, 's4-v')}
${voiceTag('s4-voice')}
<div id="s4-lock"><div id="s4-name">${name}</div><div id="s4-rule"></div><div id="s4-sub"><span class="dv">प्रयोग</span> &nbsp;·&nbsp; Hindi for “experiment”</div></div>`;
  const on = t(T('bk-intro', 'Prayog'));
  const js = `
PG.rise(tl, "#s4-voice", ${t(T('bk-intro', 'This')) - 0.15}, 0.4, -14);
PG.out(tl, "#s4-voice", ${t(T('bk-intro', 'experiments')) + 0.75}, 0.25);
${'Prayog'.split('').map((_, i) => `tl.fromTo("#s4-n${i}", { opacity: 0, filter: "blur(10px)" }, { opacity: 1, filter: "blur(0px)", duration: 0.3, ease: "power3.out" }, ${(on + i * 0.07).toFixed(3)});`).join('\n')}
tl.fromTo("#s4-rule", { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "expo.out", transformOrigin: "0% 50%" }, ${on + 0.35});
PG.word(tl, "#s4-sub", ${on + 0.6}, 0.3);
PG.out(tl, "#s4-lock", ${on + 2.5}, 0.3);`;
  return { id: 's4', css, html, js };
}

export function s5({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const css = `
.s5-lab { position: absolute; font-size: 66px; }
.s5-big { position: absolute; left: 130px; font: italic 700 104px/1 ${SERIF}; color: ${C.cream}; text-shadow: 0 3px 5px rgba(0,0,0,0.9), 0 0 34px rgba(0,0,0,0.7); white-space: nowrap; }`;
  const html = `${vid('b', scene, 's5-v')}
<div id="s5-a" class="pg-hand s5-lab" style="left:1090px;top:640px;color:#a23b2a;white-space:nowrap">a pen draws the diagram</div>
<div id="s5-b" class="pg-chalk s5-lab" style="left:150px;top:96px">then it stands up</div>
<div id="s5-w1" class="s5-big" style="top:300px">drag,</div><div id="s5-w2" class="s5-big" style="top:420px">fire,</div><div id="s5-w3" class="s5-big" style="top:540px;color:${C.gold}">break.</div>`;
  const js = `
PG.write(tl, "#s5-a", ${t(T('06', 'pen')) - 0.1}, 0.6);
PG.out(tl, "#s5-a", ${t(T('07', 'Then')) - 0.05}, 0.22);
PG.write(tl, "#s5-b", ${t(T('07', 'stands')) - 0.1}, 0.5);
PG.out(tl, "#s5-b", ${t(T('07', 'As')) - 0.05}, 0.22);
PG.slam(tl, "#s5-w1", ${t(T('07', 'drag'))});
PG.slam(tl, "#s5-w2", ${t(T('07', 'fire'))});
PG.slam(tl, "#s5-w3", ${t(T('07', 'break'))});`;
  return { id: 's5', css, html, js };
}

export function s6({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const L = [['m3', 'Lesson 3 · Class XI', 'The simple pendulum'], ['m4', 'Lesson 4 · Class XII', 'Coulomb’s law and field lines'], ['m5', 'Lesson 5 · Class XII', 'Faraday and Lenz'], ['m6', 'Lesson 6 · Class XII', 'The convex lens']];
  const css = `
.s6-r { position: absolute; right: 110px; text-align: right; font: 800 92px/1 ${SERIF}; letter-spacing: -0.015em; color: #fbf3df; text-shadow: 0 3px 5px rgba(0,0,0,0.9), 0 0 36px rgba(0,0,0,0.75); white-space: nowrap; }
#s6-six { position: absolute; right: 110px; top: 250px; text-align: right; }
#s6-six b { display: block; font: 800 124px/1 ${SERIF}; color: #fbf3df; text-shadow: 0 3px 5px rgba(0,0,0,0.9), 0 0 36px rgba(0,0,0,0.75); white-space: nowrap; }
#s6-six span { display: block; margin-top: 14px; font: 650 30px/1 ${SERIF}; letter-spacing: 0.2em; text-transform: uppercase; color: ${C.gold}; text-shadow: 0 2px 4px rgba(0,0,0,0.95), 0 0 20px rgba(0,0,0,0.8); white-space: nowrap; }`;
  const html = `${L.map(([k]) => vid(k, scene, `s6-${k}`)).join('\n')}
${L.map(([k, a, b]) => { const c = cut(k); return `<div id="s6-t${k}" class="clip" data-start="${(c.at - scene.start).toFixed(3)}" data-duration="${c.dur}" data-track-index="1">${tag(`s6-tg${k}`, a, b)}</div>`; }).join('\n')}
<div id="s6-six"><b id="s6-sixb">Six lessons</b><span id="s6-sixs">NCERT · CBSE Class XI &amp; XII</span></div>
<div id="s6-o1" class="s6-r" style="top:250px">One page.</div><div id="s6-o2" class="s6-r" style="top:360px">One idea.</div><div id="s6-o3" class="s6-r" style="top:470px;color:${C.gold}">One experiment.</div>`;
  const js = `
PG.slam(tl, "#s6-sixb", ${t(T('08', 'Six'))});
PG.word(tl, "#s6-sixs", ${t(T('08', 'straight'))}, 0.25);
PG.out(tl, "#s6-six", ${t(T('08', 'One')) - 0.3}, 0.2);
PG.slam(tl, "#s6-o1", ${t(T('08', 'One', 1))});
PG.slam(tl, "#s6-o2", ${t(T('08', 'one', 2))});
PG.slam(tl, "#s6-o3", ${t(T('08', 'one', 3))});`;
  return { id: 's6', css, html, js };
}

export function s7({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const css = `#s7-n { position: absolute; left: 1130px; top: 700px; font-size: 52px; color: ${C.accent}; white-space: nowrap; line-height: 1.02; }`;
  const html = `${vid('p', scene, 's7-v')}
${tag('s7-tag', 'Step one', 'Predict first')}
<div id="s7-n" class="pg-hand">written by Claude,<br>in the book’s handwriting</div>`;
  const js = `
PG.rise(tl, "#s7-tag", 0.2, 0.4, -14);
PG.write(tl, "#s7-n", ${t(T('09', 'on'))}, 0.8);`;
  return { id: 's7', css, html, js };
}

export function s8({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const html = `${vid('v', scene, 's8-v')}
${tag('s8-tag', 'Step two', 'It explains itself out loud')}
${voiceTag('s8-voice')}`;
  const js = `
PG.rise(tl, "#s8-tag", 0.2, 0.4, -14);
PG.out(tl, "#s8-tag", ${t(T('bk-push', 'Push')) - 0.45}, 0.2);
PG.rise(tl, "#s8-voice", ${t(T('bk-push', 'Push')) - 0.2}, 0.35, -14);`;
  return { id: 's8', css: '', html, js };
}

export function s9({ T, scene }) {
  const t = (x) => +(x - scene.start).toFixed(3);
  const Q = 'Do 30 and 60 degrees really land in the same place?';
  const A = 'Yes, and you can watch it happen. I will fire at 30° and then at 60°, both at 4 m/s. Each should land about 1.41 m away.';
  const qs = Q.split('').map((ch, i) => `<span id="s9-q${i}" class="pg-w">${ch === ' ' ? ' ' : ch}</span>`).join('');
  const aw = words('s9-a', A);
  const css = `
#s9-pill { position: absolute; left: 1004px; top: 792px; width: 820px; height: 84px; display: flex; align-items: center; gap: 16px; padding: 0 12px 0 28px; border-radius: 999px; background: rgba(246,239,223,0.96); box-shadow: 0 10px 34px rgba(0,0,0,0.4), inset 0 0 0 2px rgba(162,59,42,0.45); }
#s9-qt { flex: 1; font: italic 500 28px/1 ${SERIF}; color: ${C.ink}; white-space: nowrap; overflow: hidden; }
#s9-go { width: 62px; height: 62px; border-radius: 50%; background: ${C.ink}; color: ${C.paper}; display: grid; place-items: center; font: 600 30px/1 ${SERIF}; }
#s9-slipw { position: absolute; left: 1166px; top: 64px; width: 660px; }
#s9-slip { padding: 26px 36px 30px; border-radius: 4px 4px 26px 4px; background: #f9f1dc; box-shadow: 0 22px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.6); }
#s9-sq { font: italic 500 25px/1.3 ${SERIF}; color: ${C.accent}; margin-bottom: 12px; }
#s9-sa { font: 600 44px/1.1 ${HAND}; color: ${C.pencil}; min-height: 196px; }`;
  const html = `${vid('q', scene, 's9-v')}
${tag('s9-tag', 'Step three', 'Ask the book')}
<div id="s9-slipw"><div id="s9-slip"><div id="s9-sq">${Q}</div><div id="s9-sa">${aw.html}</div></div></div>
<div id="s9-pill"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="${C.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.2L16.6 4.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.2 19z"/><path d="M14.8 6l3.2 3.2"/></svg><div id="s9-qt">${qs}</div><div id="s9-go">↵</div></div>`;
  const type0 = t(T('11', 'ask')) + 0.1, per = 1.9 / Q.length;
  const ans = t(cut('q').at + 2.9) + 0.12;
  const js = `
PG.rise(tl, "#s9-tag", 0.2, 0.4, -14);
PG.rise(tl, "#s9-pill", 0.25, 0.45, 30);
${Q.split('').map((_, i) => `tl.fromTo("#s9-q${i}", { opacity: 0 }, { opacity: 1, duration: 0.02 }, ${(type0 + i * per).toFixed(3)});`).join('\n')}
tl.fromTo("#s9-go", { scale: 1 }, { scale: 0.82, duration: 0.08, ease: "power2.in", yoyo: true, repeat: 1 }, ${(ans - 0.3).toFixed(3)});
tl.fromTo("#s9-slipw", { opacity: 0, y: 30, rotation: 0 }, { opacity: 1, y: 0, rotation: -0.8, duration: 0.35, ease: "expo.out", transformOrigin: "100% 100%" }, ${(ans - 0.2).toFixed(3)});
${aw.ids.map((id, i) => `tl.fromTo("#${id}", { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.22, ease: "power2.out" }, ${(ans + 0.15 + i * 0.075).toFixed(3)});`).join('\n')}`;
  return { id: 's9', css, html, js };
}
