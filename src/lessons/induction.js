// Class XII, Chapter 6: Electromagnetic Induction.
// A magnet, a coil and a galvanometer. Current flows only while the flux through the coil changes,
// and always in the direction that fights the change.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box, rbox, cyl, ball, lathe, torus, tube, helix, Beads, decal, dialFace } from '../engine/parts.js';
import { COLORS } from '../engine/ink.js';
import { clamp, damp, sig, wait, tween, ease, lerp } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const TOP = 0.034;
const AY = 0.23;            // height of the coil's axis
const CX = 0.2;             // centre of the coil
const CL = 0.3;             // coil length
const CR = 0.078;           // former radius
const ML = 0.28;            // magnet length
const X_OUT = -0.2, X_IN = CX;
const TURNS = [50, 100, 200];
const SHOWN = [8, 14, 22];  // turns actually drawn for each option
const METRE = 0.5;          // metres per figure unit
const GAIN = 0.6;           // mV per (100 turns x unit of flux-linkage change per second)
const FULL = 10;            // mV at the end of the galvanometer's scale
const GOAL = 8;             // mV the challenge asks for

class InductionFigure extends Figure {
  build() {
    this.focus = pose([0.02, 0.2, 0.06], 2.65, -0.24, 0.56);
    this.options.turns = 1;
    this.xm = X_OUT; this.flip = 1; this.emf = 0; this.vel = 0;
    this.needle = 0; this.needleV = 0; this.glowK = 0; this.still = 0; this.moved = false;
    this.peak = 0;

    plate(this, 1.26, 0.72);

    // the coil: a card former on two cradles, wound with wire
    const former = new THREE.CylinderGeometry(CR, CR, CL, 36, 1, true);
    former.rotateZ(Math.PI / 2);
    this.ink(former, { at: [CX, AY, 0], side: THREE.DoubleSide });
    for (const sx of [-1, 1]) {
      const flange = torus(CR + 0.012, 0.011, Math.PI * 2, 40);
      flange.rotateY(Math.PI / 2);
      this.ink(flange, { at: [CX + sx * (CL / 2), AY, 0] });
      this.ink(rbox(0.034, AY - CR - TOP + 0.02, 0.19, 0.006), { at: [CX + sx * (CL / 2 - 0.03), TOP + (AY - CR - TOP + 0.02) / 2 - 0.004, 0] });
    }
    this.windings = SHOWN.map((n, i) => {
      const m = this.ink(tube(helix(CR + 0.009, n, CL - 0.05, { seg: 14 }), 0.0075, { seg: 1, radial: 8 }), { at: [CX, AY, 0], pen: this.order });
      m.visible = i === 1;
      return m;
    });
    this.order++;

    // the magnet on its push rod
    this.magnet = new THREE.Group();
    this.magnet.position.set(this.xm, AY, 0);
    this.parts.add(this.magnet);
    this.poleN = this.ink(rbox(ML / 2, 0.066, 0.066, 0.007), { parent: this.magnet, at: [ML / 4, 0, 0], tint: 0xffd6cf });
    this.poleS = this.ink(rbox(ML / 2, 0.066, 0.066, 0.007), { parent: this.magnet, at: [-ML / 4, 0, 0], tint: 0xcfe0ff });
    const rod = cyl(0.011, 0.22, 12); rod.rotateZ(Math.PI / 2);
    this.ink(rod, { parent: this.magnet, at: [-ML / 2 - 0.11, 0, 0] });
    this.knob = this.ink(ball(0.034, 22), { parent: this.magnet, at: [-ML / 2 - 0.235, 0, 0] });
    // a V-block the rod rides on
    this.ink(rbox(0.05, AY - TOP - 0.006, 0.07, 0.006), { at: [-0.5, TOP + (AY - TOP - 0.006) / 2 - 0.006, 0] });

    // labels and field lines that travel with the magnet
    this.mOver = new THREE.Group();
    this.overlay.add(this.mOver);
    this.lblN = this.text('N', [ML / 4, 0.075, 0], { h: 0.08, weight: 700, color: '#b3261e', parent: this.mOver, depthTest: true });
    this.lblS = this.text('S', [-ML / 4, 0.075, 0], { h: 0.08, weight: 700, color: '#1f4fbf', parent: this.mOver, depthTest: true });
    for (const plane of [0, 1]) {
      for (const k of [1, 2]) {
        for (const side of [-1, 1]) {
          const pts = [];
          const w = 0.07 + k * 0.075, len = ML / 2 + 0.03 + k * 0.035;
          for (let i = 0; i <= 28; i++) {
            const a = (i / 28) * Math.PI;
            const x = Math.cos(a) * len, r = side * (0.036 + Math.sin(a) * w);
            pts.push(plane === 0 ? V(x, Math.max(-0.17, r), 0) : V(x, 0, r));
          }
          if (plane === 0 && side < 0) continue;      // would run under the plate
          this.line(pts, { dashed: true, dash: 0.014, gap: 0.014, width: 1.1, opacity: 0.5, parent: this.mOver });
        }
      }
    }

    // galvanometer: leaning back so the dial can be read from above
    this.galvo = new THREE.Group();
    this.galvo.position.set(0.39, TOP, 0.25);
    this.galvo.rotation.x = -0.62;
    this.parts.add(this.galvo);
    this.ink(rbox(0.3, 0.25, 0.09, 0.012), { parent: this.galvo, at: [0, 0.125, 0], shade: -0.4 });
    this.ink(rbox(0.34, 0.03, 0.17, 0.008), { at: [0.39, TOP + 0.015, 0.2] });
    const dial = dialFace({ min: -FULL, max: FULL, step: 1, major: 5, unit: 'mV', centreZero: true, size: 320 });
    decal(this, dial.canvas, 0.25, 0.25, { parent: this.galvo, at: [0, 0.125, 0.047], rot: [0, 0, 0] });
    this.pivot = new THREE.Group();
    this.pivot.position.set(0, 0.125 + (0.5 - dial.pivot[1]) * 0.25, 0.052);
    this.galvo.add(this.pivot);
    const nd = box(0.008, 0.13, 0.004); nd.translate(0, 0.056, 0);
    this.ink(nd, { parent: this.pivot, cast: false, shade: 0.9 });
    this.ink(cyl(0.012, 0.008, 14), { parent: this.pivot, rot: [Math.PI / 2, 0, 0] });
    const termR = V(0.47, TOP + 0.04, 0.13), termL = V(0.31, TOP + 0.04, 0.13);
    for (const t of [termR, termL]) this.ink(cyl(0.014, 0.03, 14), { at: [t.x, t.y - 0.01, t.z] });

    // lamp
    const LX = -0.3, LZ = 0.26;
    this.ink(lathe([[0, 0], [0.06, 0], [0.06, 0.016], [0.034, 0.022], [0.034, 0.06], [0.026, 0.066], [0, 0.066]], 28), { at: [LX, TOP, LZ] });
    this.glass(ball(0.056, 28), { at: [LX, TOP + 0.118, LZ] });
    this.filament = this.glow(ball(0.02, 14), COLORS.warm, 5, { at: [LX, TOP + 0.112, LZ] });
    this.filFade = this.fades[this.fades.length - 1];
    this.halo = this.glow(ball(0.05, 16), COLORS.warm, 1.6, { at: [LX, TOP + 0.118, LZ], mat: { depthWrite: false } });
    this.haloFade = this.fades[this.fades.length - 1];

    // wires: coil -> galvanometer -> lamp -> coil, and the charge inside them
    const y = TOP + 0.011;
    const endR = V(CX + CL / 2 - 0.025, AY - CR - 0.009, 0), endL = V(CX - CL / 2 + 0.025, AY - CR - 0.009, 0);
    const paths = [
      [endR, V(CX + 0.19, 0.1, 0.03), V(0.5, y, 0.07), termR],
      [termL, V(0.2, y, 0.16), V(0.02, y, 0.3), V(-0.2, y, 0.3), V(LX + 0.05, TOP + 0.03, LZ)],
      [V(LX - 0.05, TOP + 0.03, LZ), V(-0.45, y, 0.2), V(-0.42, y, -0.14), V(-0.12, y, -0.2), V(0.02, 0.09, -0.08), endL],
    ];
    this.beads = paths.map((p) => {
      this.glass(tube(p, 0.012, { seg: 8, radial: 10 }), { rim: 0.5, body: 0.42, color: 0xffffff });
      return new Beads(this, p, Math.round(new THREE.CatmullRomCurve3(p).getLength() / 0.03), { color: COLORS.electron, size: 0.0088, strength: 4.2 });
    });

    // induced poles of the coil: Lenz's law, written where it happens
    // each end of the coil can become either pole, so each end has both letters waiting
    this.ind = [-1, 1].map((sx) => ['N', 'S'].map((ch) => {
      this.text(ch, [CX + sx * (CL / 2 + 0.02), AY + 0.15, 0], { h: 0.075, weight: 700, color: ch === 'N' ? '#b3261e' : '#1f4fbf', opacity: 0 });
      return this.fades[this.fades.length - 1];
    }));
    this.leftIsN = true;
    this.readout = this.text('0.0 mV', [0.42, TOP + 0.02, 0.44], { h: 0.085, weight: 700 });

    this.callout(1, [X_OUT + 0.02, AY + 0.033, 0.033], [-0.09, 0.2, 0.06]);
    this.callout(2, [CX + 0.02, AY + CR + 0.012, 0], [0.05, 0.17, -0.06]);
    this.callout(3, [0.5, TOP + 0.13, 0.22], [0.1, 0.1, 0.06]);
    this.callout(4, [LX - 0.04, TOP + 0.13, LZ], [-0.11, 0.1, 0.04]);
    this.callout(5, [X_OUT - ML / 2 - 0.12, AY, 0.012], [-0.03, 0.14, 0.14]);

    // touch
    const grip = this.handle(this.magnet, 0.085, [-ML / 2 - 0.2, 0, 0]);
    this.drag(grip, {
      plane: 'xz', hint: 0.06, hintOn: this.knob,
      onStart: (p) => { this._mine(); this._grab = this.xm - p.x; this._auto = false; },
      onMove: (p) => { this.xm = clamp(p.x + this._grab, X_OUT, X_IN); },
    });
    const body = this.handle(this.magnet, 0.1, [0, 0, 0]);
    this.drag(body, {
      plane: 'xz', hint: false,
      onStart: (p) => { this._mine(); this._grab = this.xm - p.x; this._auto = false; },
      onMove: (p) => { this.xm = clamp(p.x + this._grab, X_OUT, X_IN); },
      onTap: () => this.turnOver(),
    });
    this.linkPrev = this.linkage();
  }

  get n() { return TURNS[this.options.turns]; }

  setOption(id, i) {
    super.setOption(id, i);
    if (!this._acting && !this._staging) this._byBook = false;    // a choice ringed by the reader is theirs
    if (id === 'turns') this.windings.forEach((w, k) => { w.visible = k === i; });
    this.notesChanged();
  }

  /** The reader has taken hold of the magnet: from here on what happens is theirs, and the book stops moving it. */
  _mine() { this._byBook = false; this._act = (this._act || 0) + 1; this._greet = (this._greet || 0) + 1; }

  /** Flux linkage per turn, averaged along the coil (arbitrary units; +x is positive). */
  linkage() {
    const xN = this.xm + (this.flip * ML) / 2, xS = this.xm - (this.flip * ML) / 2, a = CR;
    const h = (d) => d / Math.hypot(d, a);
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      const xl = CX - CL / 2 + (CL * (i + 0.5)) / 9;
      sum += h(xl - xS) - h(xl - xN);
    }
    return sum / 9;
  }

  async turnOver() {
    if (this._turning) return;
    this._turning = true;
    this.env.sound?.('tick');
    const from = this.magnet.rotation.y;
    await tween(0.45, (k) => { this.magnet.rotation.y = from + Math.PI * k; }, ease.inOut);
    this.magnet.rotation.y = 0;
    this.flip *= -1;
    // the poles swap ends: repaint and relabel
    const nRight = this.flip > 0;
    this.poleN.material = this.mat(nRight ? 0xffd6cf : 0xcfe0ff);
    this.poleS.material = this.mat(nRight ? 0xcfe0ff : 0xffd6cf);
    this.lblN.position.x = nRight ? ML / 4 : -ML / 4; this.lblS.position.x = nRight ? -ML / 4 : ML / 4;
    this.linkPrev = this.linkage();
    this._turning = false;
    this.notesChanged();
  }

  async slide(to, dur) {
    const from = this.xm, id = (this._slide = (this._slide || 0) + 1);
    this._auto = true;
    // only the newest slide moves the magnet: an older one that is still running lets go
    await tween(dur, (k) => { if (this._auto && id === this._slide) this.xm = lerp(from, to, k); }, ease.inOut);
  }

  onLive() {
    if (this.narrated) return;          // the voice asks for each move as it describes it (see cue)
    // show the whole idea once without being asked: in, pause, out
    const g = (this._greet = (this._greet || 0) + 1);
    (async () => {
      await wait(0.3);
      if (!this.live || this.moved || g !== this._greet) return;
      await this.slide(X_IN - 0.02, 0.7);
      await wait(0.45);
      if (g !== this._greet) return;    // the reader, or a command from the tutor, has taken over
      if (this._auto) await this.slide(X_OUT, 0.8);
      if (g === this._greet) this._auto = false;
    })();
  }

  /** In on "push the magnet in", left there while it is "held still", out again on "pull it out". */
  cue(name) {
    const run = (this._cued = (this._cued || 0) + 1);
    if (name === 'yours') { this._auto = false; this._told = false; return; }
    if (name !== 'in' && name !== 'out') return;
    this._told = true;
    this._auto = true;                  // from the first word the magnet is the book's to move
    // a brisk push that starts as the instruction ends, so the needle jumps on the word "kicks"
    wait(name === 'in' ? 1.3 : 0.95).then(() => { if (run === this._cued && this.live) this.slide(name === 'in' ? X_IN - 0.02 : X_OUT, 0.55); });
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) {
    this._acting = true;
    try { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); } finally { this._acting = false; }
  }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    const emf = Math.abs(this.emf) < 0.05 ? 0 : this.emf;
    return {
      turns: this.n,
      magnet: Math.abs(this.vel) > 0.02 ? 'moving' : Math.abs(this.xm - CX) < 0.09 ? 'inside the coil' : 'outside the coil',
      pole_facing_coil: this.flip > 0 ? 'north' : 'south',
      emf_mV: Number(emf.toFixed(1)),
      peak_mV: Number(Math.abs(this.peak).toFixed(1)),
    };
  }

  /**
   * One command from the tutor: 'turns' (0, 1 or 2), 'push' or 'pull' (seconds the move takes) or 'flip'.
   * Resolves when it has been carried out. While the book moves the magnet `_auto` is set, so the kick it
   * makes is neither the reader's best nor a win; and a magnet the book has parked in the coil is not
   * the reader holding it still.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    this._greet = (this._greet || 0) + 1;                  // calls off the greeting, if it is still going
    this._byBook = true;
    const tok = (this._act = (this._act || 0) + 1);
    const mine = () => this.live && this._byBook && tok === this._act;
    if (name === 'turns') { this._opt('turns', clamp(Math.round(Number(value)) || 0, 0, TURNS.length - 1)); await wait(0.3); return true; }
    if (name === 'push' || name === 'pull') {
      const push = name === 'push', dur = clamp(Number(value) || 1, 0.3, 3);
      const inside = this.xm > (X_OUT + X_IN) / 2;
      if (push === inside) {
        // it is already where the move would end: take it back briskly, let the needle settle, then do as asked
        await this.slide(push ? X_OUT : X_IN, 0.45);
        if (!mine()) return true;
        await wait(0.6);
        if (!mine()) return true;
      }
      await this.slide(push ? X_IN : X_OUT, dur);
      if (!mine()) return true;
      await wait(0.5);
      if (mine()) { this.moved = false; this.still = 0; }
      return true;
    }
    if (name === 'flip') { await this.turnOver(); await wait(0.25); return true; }
    return false;
  }

  /** The tutor's counter-experiment: push the magnet in, then hold it dead still inside the coil. */
  async stage(key) {
    if (key !== 'hold-still' || this._staging) return;
    this._staging = true;
    await this.slide(X_OUT, 0.5);
    await wait(0.3);
    await this.slide(X_IN, 0.55);
    await wait(2.6);
    this._staging = false;
    this._auto = false;
  }

  update(dt) {
    this.magnet.position.x = this.xm;
    this.mOver.position.set(this.xm, AY, 0);
    this.mOver.rotation.y = this.magnet.rotation.y;

    // Faraday: emf = -N dPhi/dt, from how the linkage changed this frame
    const link = this.linkage();
    const raw = (-GAIN * (this.n / 100) * (link - this.linkPrev)) / Math.max(dt, 1e-3);
    const vRaw = ((this.xm - (this._xPrev ?? this.xm)) / Math.max(dt, 1e-3)) * METRE;
    this._xPrev = this.xm;
    this.linkPrev = link;
    // no ceiling on the emf itself: only the needle has an end stop. A real meter's coil has inertia,
    // which is the smoothing here; it rounds the peak but keeps the area under the pulse (the flux change).
    this.emf = damp(this.emf, clamp(raw, -60, 60), 16, dt);
    this.vel = damp(this.vel, vRaw, 12, dt);
    const byHand = !this._auto && !this._staging;
    if (byHand && Math.abs(this.emf) > Math.abs(this.peak)) this.peak = this.emf;

    // galvanometer needle: a damped spring chasing the emf
    const target = clamp(this.emf / FULL, -1.1, 1.1) * 0.28 * Math.PI;
    this.needleV += (300 * (target - this.needle) - 21 * this.needleV) * dt;
    this.needle += this.needleV * dt;
    this.pivot.rotation.z = -this.needle;

    // charge drifts round the loop in proportion to the current; the lamp glows with its square
    const drift = clamp(this.emf * 0.06, -0.9, 0.9) * dt;
    for (const b of this.beads) b.advance(drift);
    this.glowK = damp(this.glowK, clamp((this.emf / 6) ** 2, 0, 1), 9, dt);
    this.filFade.base = 0.15 + 0.85 * this.glowK; this.filFade.mat.opacity = this.filFade.base * this._ov;
    this.haloFade.base = 0.5 * this.glowK; this.haloFade.mat.opacity = this.haloFade.base * this._ov;

    // Lenz: the coil's near end takes the pole that pushes back
    const k = clamp(Math.abs(this.emf) / 0.6, 0, 1);
    if (Math.abs(this.emf) > 0.15) this.leftIsN = this.emf < 0;   // flux along +x growing -> induced field along -x -> left end is north
    this.ind.forEach((end, e) => end.forEach((fade, pole) => {
      const isN = e === 0 ? this.leftIsN : !this.leftIsN;
      fade.base = (pole === 0) === isN ? k : 0;
      fade.mat.opacity = fade.base * this._ov;
    }));
    const shown = Math.abs(this.emf) < 0.05 ? 0 : this.emf;
    this.readout.set(`${shown >= 0 ? '+' : '−'}${Math.abs(shown).toFixed(1)} mV`);

    // has the reader really tried holding the magnet still inside the coil?
    const inside = Math.abs(this.xm - CX) < 0.09;
    if (Math.abs(vRaw) > 0.04) { this.moved = true; this.still = 0; }
    // (not while the narration or a command from the tutor is the one holding it there)
    else if (inside && this.moved && (this._staging || (!this._told && !this._byBook))) { this.still += dt; if (this.still > 1.6) { this.ran('hold-still'); this.moved = false; } }
    if (byHand && Math.abs(this.emf) >= GOAL) this.done();
    this._nt = (this._nt || 0) + dt;
    if (this._nt > 0.15) { this._nt = 0; this.notesChanged(); }
  }

  notes() {
    const e = Math.abs(this.emf) < 0.05 ? 0 : this.emf, v = Math.abs(this.vel) < 0.01 ? 0 : this.vel;
    const out = [`N = ${this.n} turns`, `v = ${Math.abs(v).toFixed(2)} m/s`, 'ε = −N ΔΦ/Δt', `   = ${e >= 0 ? '+' : '−'}${Math.abs(e).toFixed(1)} mV`];
    out.push(e === 0 ? 'flux steady:' : 'flux changing:');
    out.push(e === 0 ? 'no current' : 'coil fights it');
    if (Math.abs(this.peak) > 0.3) out.push(`best ${sig(Math.abs(this.peak), 2)} mV`);
    return out;
  }
}

export default {
  id: 'induction',
  title: 'Faraday and Lenz',
  intro: [
    'A magnet sitting inside a coil does nothing at all. Move it, and a current appears from nowhere.',
    'It is not the field that drives the current. It is the *change* in the field through the coil.',
  ],
  equation: ['ε = −N ', { frac: ['ΔΦ', 'Δt'] }],
  eqWords: 'induced emf = − turns × rate of change of magnetic flux',
  eqUnits: 'ε in volts  ·  Φ in webers  ·  the minus sign is Lenz’s law',
  terms: [
    ['Magnetic flux', 'how much field threads a loop: Φ = B A cos θ.'],
    ['Induced emf', 'the voltage that exists only while the flux is changing.'],
    ['Lenz’s law', 'the induced current always opposes the change that causes it.'],
  ],
  challenge: 'Swing the needle past 8 mV. Speed helps. So do more turns.',
  legend: ['bar magnet', 'coil on a card former', 'galvanometer, centre zero', 'lamp', 'push rod'],
  caption: 'A magnet, a coil and a galvanometer. Blue beads are the charge in the wire: they drift only while the flux through the coil is changing.',
  instruction: 'Drag the rod (5) to move the magnet. Tap the magnet to turn it round.',
  options: [{ id: 'turns', label: 'Turns on the coil', choices: ['50', '100', '200'], value: 1 }],
  Figure: InductionFigure,
};
