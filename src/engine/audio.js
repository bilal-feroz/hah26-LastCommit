// Every sound in the book is synthesised here from noise and sine waves: no audio files.
// Nothing plays until the reader has clicked once (browsers require that), and it stays quiet.

let ctx = null, master = null, noise = null;
let muted = false;

export function unlock() {
  if (ctx) { ctx.resume?.(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch { ctx = null; }
}

export const setMuted = (m) => { muted = m; };

function env(gain, t, a, peak, d) {
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function hiss({ dur, peak, f0, f1 = f0, q = 1, attack = 0.01, type = 'bandpass', at = 0 }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noise; src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random()); src.stop(t + dur + attack + 0.05);
  return g;
}

function tone({ dur, peak, f0, f1 = f0, type = 'sine', attack = 0.004, at = 0 }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ctx.createGain();
  env(g, t, attack, peak, dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + attack + 0.05);
}

const cues = {
  click() { hiss({ dur: 0.03, peak: 0.5, f0: 3200, q: 2 }); tone({ dur: 0.05, peak: 0.25, f0: 1400, f1: 500 }); },
  tick() { tone({ dur: 0.04, peak: 0.12, f0: 2100, f1: 1500 }); },
  page() { hiss({ dur: 0.42, peak: 0.26, f0: 700, f1: 3400, q: 0.7, attack: 0.08 }); hiss({ dur: 0.1, peak: 0.16, f0: 1500, f1: 900, q: 1.2, at: 0.46 }); },
  riffle() { for (let i = 0; i < 3; i++) hiss({ dur: 0.16, peak: 0.18, f0: 1100, f1: 3000, q: 0.8, attack: 0.03, at: i * 0.12 }); },
  cover() { hiss({ dur: 0.7, peak: 0.2, f0: 300, f1: 1400, q: 0.6, attack: 0.25 }); tone({ dur: 0.2, peak: 0.42, f0: 90, f1: 48, at: 0.95 }); hiss({ dur: 0.07, peak: 0.3, f0: 500, q: 0.8, at: 0.95 }); },
  pen(dur = 1.5) {
    // short scratches of uneven length: a nib moving in strokes, not a hiss
    let t = 0;
    while (t < dur) {
      const d = 0.05 + Math.random() * 0.16;
      hiss({ dur: d, peak: 0.07 + Math.random() * 0.06, f0: 2600 + Math.random() * 2600, f1: 3600 + Math.random() * 2000, q: 1.6, attack: 0.012, at: t });
      t += d + 0.02 + Math.random() * 0.07;
    }
  },
  lift() { tone({ dur: 0.34, peak: 0.3, f0: 120, f1: 300, attack: 0.02 }); hiss({ dur: 0.3, peak: 0.12, f0: 500, f1: 2600, q: 0.6, attack: 0.05 }); },
  flap() { hiss({ dur: 0.5, peak: 0.2, f0: 900, f1: 2600, q: 0.8, attack: 0.1 }); },
  stamp() { tone({ dur: 0.16, peak: 0.6, f0: 130, f1: 46 }); hiss({ dur: 0.06, peak: 0.4, f0: 900, q: 0.7 }); },
  chime() { tone({ dur: 0.7, peak: 0.12, f0: 880 }); tone({ dur: 0.9, peak: 0.1, f0: 1318.5, at: 0.09 }); },
  launch() { hiss({ dur: 0.09, peak: 0.42, f0: 900, f1: 300, q: 0.8 }); tone({ dur: 0.12, peak: 0.3, f0: 260, f1: 90 }); },
  land() { tone({ dur: 0.09, peak: 0.3, f0: 180, f1: 70 }); hiss({ dur: 0.05, peak: 0.22, f0: 1200, q: 0.8 }); },
  no() { tone({ dur: 0.1, peak: 0.12, f0: 300, f1: 220, type: 'triangle' }); },
};

/** Play a cue by name. Safe to call at any time; silent until unlocked. */
export function sound(name, arg) {
  if (!ctx || muted || ctx.state !== 'running') return;
  try { cues[name]?.(arg); } catch { /* a missed sound is never worth an error */ }
}
