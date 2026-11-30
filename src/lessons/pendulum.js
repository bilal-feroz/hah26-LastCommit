// Class XI, Chapter 13: Oscillations.
// A bob on a string, a stopwatch, and a strip of paper sliding underneath. Change the length,
// the bob or the planet, and find out which of them the period actually listens to.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box, rbox, cyl, ball, torus, decal } from '../engine/parts.js';
import { COLORS } from '../engine/ink.js';
import { SERIF, font } from '../engine/type.js';
import { clamp, lerp, rad, deg, wait, tween, ease, TAU } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const PLATE = 0.034;
const S = 0.5;                     // figure units per metre
const ZP = -0.1;                   // the upright plane the pendulum swings in
const PX = 0.04, PY = 0.615;       // the pivot: where the string leaves the cork
const ARM_Y = PY + 0.022;
const ROD_X = -0.5, TAIL_X = -0.4;
const L_MIN = 0.25, L_MAX = 1.05;  // metres
const TAIL_AT_MAX = 0.07;          // string left hanging when the pendulum is at full length
const MAX_TH = rad(40);
const GRAV = [9.8, 1.62];          // Earth, Moon (m/s²)
const BOBS = [
  { grams: 10, r: 0.027, tint: 0xfff8ec, shade: 0 },       // cork
  { grams: 100, r: 0.034, tint: 0xf1dfaa, shade: 0.07 },   // brass
  { grams: 400, r: 0.041, tint: 0xc6ccd6, shade: 0.22 },   // lead
];
const DAMP = 0.035;                // air drag, per second: the swing dies away over minutes
const TAPE_W = 0.72, TAPE_Z0 = -0.235, TAPE_Z1 = 0.31;
const YT = PLATE + 0.0072;         // just above the paper
const TAPE_V = 0.13;               // tape speed: this far every second
const TRACE_Z1 = TAPE_Z1 - 0.012;
const TRACE_MAX = 0.35;
const DT_S = 1 / 40;               // spacing of the samples the trace is drawn through
const NS = 124;
const WX = 0.52, WZ = 0.19, RW = 0.082, TILT = 0.48;   // the stopwatch
const PRO_R = 0.17;                // protractor card
const NUM = { h: 0.075, weight: 600, color: '#1c2433' };

/** The stopwatch dial: one turn of the hand is two seconds. */
function watchFace(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const m = size / 2, R = size * 0.47;
  g.strokeStyle = '#1c2433'; g.fillStyle = '#1c2433'; g.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const a = -Math.PI / 2 + (i / 40) * TAU, big = i % 10 === 0, mid = i % 2 === 0;
    const r0 = R - (big ? 28 : mid ? 17 : 9);
    g.lineWidth = big ? 4.5 : mid ? 2.6 : 1.5;
    g.beginPath();
    g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0);
    g.lineTo(m + Math.cos(a) * R, m + Math.sin(a) * R);
    g.stroke();
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = font(size * 0.11, { weight: 600 });
  for (const [s, d] of [['0', -90], ['0.5', 0], ['1', 90], ['1.5', 180]]) {
    g.fillText(s, m + Math.cos(rad(d)) * (R - 52), m + Math.sin(rad(d)) * (R - 52));
  }
  g.font = font(size * 0.07, { weight: 500, italic: true });
  g.fillText('seconds', m, m - R * 0.3);
  return c;
}

class PendulumFigure extends Figure {
  build() {
    this.focus = pose([0.02, 0.28, -0.02], 3.0, -0.22, 0.5);
    this.options.bob = 1;
    this.options.g = 0;
    this.Lm = 0.62;                  // string length in metres
    this.th = 0; this.om = 0;        // angle from the vertical (rad, positive to the right) and its rate
    this.held = false; this.heldT = 0;
    this.simT = 0; this.swingT = 0;
    this.cross = null;               // when the bob last passed the middle moving right
    this.peak = 0; this.Tm = null; this.amp = 0; this.ticks = 0;
    this.seenKey = ''; this.seen = new Set();
    this.hist = new Float32Array(NS); this.head = 0; this.count = 0; this.sAcc = 0;
    this._gold = new THREE.Color(COLORS.gold);
    this._kin = new THREE.Color(COLORS.kinetic);

    plate(this, 1.26, 0.7);

    // ---- a strip of paper between two rollers: it slides toward the reader under the bob
    this.ink(box(TAPE_W, 0.006, TAPE_Z1 - TAPE_Z0), { at: [PX, PLATE + 0.003, (TAPE_Z0 + TAPE_Z1) / 2], tint: 0xf8efdc, cast: false });
    for (const z of [TAPE_Z0 - 0.012, TAPE_Z1 + 0.008]) {
      const roll = cyl(0.017, TAPE_W + 0.05, 20);
      roll.rotateZ(Math.PI / 2);
      this.ink(roll, { at: [PX, PLATE + 0.017, z] });
    }
    this.xa = PX - TAPE_W / 2; this.xb = PX + TAPE_W / 2;
    this.line([V(this.xa, YT, TAPE_Z0), V(this.xb, YT, TAPE_Z0), V(this.xb, YT, TAPE_Z1), V(this.xa, YT, TAPE_Z1), V(this.xa, YT, TAPE_Z0)], { width: 1.2, opacity: 0.8 });
    this.line([V(PX, YT, TAPE_Z0 + 0.012), V(PX, YT, TAPE_Z1 - 0.012)], { dashed: true, dash: 0.02, gap: 0.016, width: 1, opacity: 0.5 });

    // ---- retort stand: heavy base, upright rod, boss head, and a long arm ending in a split cork
    this.ink(rbox(0.24, 0.05, 0.3, 0.012), { at: [ROD_X, PLATE + 0.025, ZP] });
    const rodH = ARM_Y + 0.02 - (PLATE + 0.05);
    this.ink(cyl(0.014, rodH, 16), { at: [ROD_X, PLATE + 0.05 + rodH / 2, ZP] });
    this.ink(rbox(0.06, 0.05, 0.06, 0.01), { at: [ROD_X, ARM_Y, ZP] });
    const screw = cyl(0.011, 0.05, 12);
    screw.rotateX(Math.PI / 2);
    this.ink(screw, { at: [ROD_X, ARM_Y, ZP + 0.052] });
    this.ink(box(0.05, 0.014, 0.01), { at: [ROD_X, ARM_Y, ZP + 0.08] });
    const armX0 = ROD_X - 0.05, armX1 = PX - 0.02;
    const arm = cyl(0.012, armX1 - armX0, 14);
    arm.rotateZ(Math.PI / 2);
    this.ink(arm, { at: [(armX0 + armX1) / 2, ARM_Y, ZP] });
    const collar = cyl(0.019, 0.016, 16);
    collar.rotateZ(Math.PI / 2);
    this.ink(collar, { at: [TAIL_X, ARM_Y, ZP] });
    this.ink(rbox(0.05, 0.044, 0.05, 0.008), { at: [PX, PY + 0.022, ZP] });
    for (const dz of [-0.031, 0.031]) this.ink(box(0.074, 0.018, 0.012), { at: [PX - 0.004, PY + 0.024, ZP + dz] });
    this.line([V(PX, PY + 0.045, ZP + 0.0262), V(PX, PY - 0.001, ZP + 0.0262)], { width: 1.3 });   // the split in the cork

    // ---- a protractor card behind the string, for reading how wide the swing is
    const fan = new THREE.CylinderGeometry(PRO_R, PRO_R, 0.005, 40, 1, false, -Math.PI / 4, Math.PI / 2);
    fan.rotateX(Math.PI / 2);
    this.ink(fan, { at: [PX, PY, ZP - 0.05], cast: false });
    for (let a = -40; a <= 40; a += 5) {
      const big = a % 15 === 0, s = Math.sin(rad(a)), c = Math.cos(rad(a));
      const r0 = PRO_R - (big ? 0.034 : 0.017), r1 = PRO_R - 0.003;
      this.line([V(PX + s * r0, PY - c * r0, ZP - 0.046), V(PX + s * r1, PY - c * r1, ZP - 0.046)], { width: big ? 1.5 : 1, opacity: 0.8 });
    }
    for (const a of [-30, -15, 15, 30]) {
      const r = PRO_R + 0.032;
      this.text(`${Math.abs(a)}°`, [PX + Math.sin(rad(a)) * r, PY - Math.cos(rad(a)) * r, ZP - 0.046], { h: 0.036, family: SERIF, weight: 500, color: '#1c2433' });
    }

    // ---- the free end of the string: over the arm and down to a ring you can pull
    this.ringG = new THREE.Group();
    this.parts.add(this.ringG);
    this.ink(torus(0.026, 0.009, TAU, 28), { parent: this.ringG });
    this.text('3', [0.08, 0, 0], { ...NUM, parent: this.ringG });

    // ---- the bob: three to choose from, one on the string at a time
    this.bobG = new THREE.Group();
    this.rock = new THREE.Group();
    this.bobG.add(this.rock);
    this.parts.add(this.bobG);
    const pen = this.order++;
    this.bobs = BOBS.map((b, i) => {
      const g = new THREE.Group();
      this.ink(ball(b.r, 30), { parent: g, tint: b.tint, shade: b.shade, pen });
      this.ink(cyl(0.008, 0.026, 10), { parent: g, at: [0, b.r + 0.009, 0], tint: b.tint, shade: b.shade, pen });
      g.visible = i === this.options.bob;
      this.rock.add(g);
      return g;
    });
    this.text('2', [0.09, 0.012, 0.02], { ...NUM, parent: this.bobG });

    // ---- stopwatch on a little easel, leaning back so its face looks up at the reader
    this.ink(rbox(0.16, 0.022, 0.12, 0.006), { at: [WX, PLATE + 0.011, WZ - 0.015] });
    this.ink(box(0.05, 0.078, 0.012), { at: [WX, PLATE + 0.055, WZ - 0.055], rot: [0.44, 0, 0] });
    this.watch = new THREE.Group();
    this.watch.position.set(WX, PLATE + 0.022, WZ + 0.02);
    this.watch.rotation.x = -TILT;
    this.parts.add(this.watch);
    const shell = cyl(RW, 0.036, 44);
    shell.rotateX(Math.PI / 2);
    this.ink(shell, { parent: this.watch, at: [0, RW, 0] });
    this.ink(torus(RW, 0.008, TAU, 48), { parent: this.watch, at: [0, RW, 0.018] });
    this.ink(cyl(0.016, 0.034, 16), { parent: this.watch, at: [0, RW * 2 + 0.015, 0] });
    this.ink(torus(0.021, 0.006, TAU, 24), { parent: this.watch, at: [0, RW * 2 + 0.05, 0] });
    this.ink(cyl(0.01, 0.028, 12), { parent: this.watch, at: [Math.sin(0.62) * (RW + 0.012), RW + Math.cos(0.62) * (RW + 0.012), 0], rot: [0, 0, -0.62] });
    decal(this, watchFace(), RW * 1.66, RW * 1.66, { at: [0, RW, 0.0195], rot: [0, 0, 0], parent: this.watch });
    const needle = box(0.012, 0.064, 0.006);
    needle.translate(0, 0.022, 0);
    this.hand = this.ink(needle, { parent: this.watch, at: [0, RW, 0.025], cast: false });
    const hub = cyl(0.011, 0.012, 14);
    hub.rotateX(Math.PI / 2);
    this.ink(hub, { parent: this.watch, at: [0, RW, 0.027], cast: false });

    // ---- string, tail, the bob's mark on the paper, and the trace it leaves
    this._str = [V(PX, PY, ZP), V(PX, PY - 0.3, ZP)];
    this._tl = [V(PX, PY + 0.046, ZP), V(TAIL_X + 0.006, ARM_Y + 0.019, ZP + 0.004), V(TAIL_X, ARM_Y + 0.004, ZP + 0.02), V(TAIL_X, 0.3, ZP + 0.02)];
    this._dr = [V(0, 0, 0), V(0, 0, 0)];
    this._mk = Array.from({ length: 12 }, () => V(0, 0, 0));
    this._tr = Array.from({ length: NS + 2 }, () => V(0, 0, 0));
    this.string = this.trail(2, { width: 1.9 });
    this.tail = this.trail(4, { width: 1.9 });
    this.drop = this.trail(2, { width: 1, opacity: 0.4 });
    this.marks = this.trail(12, { width: 1, opacity: 0.35 });
    this.trace = this.trail(NS + 2, { color: COLORS.kinetic, glow: 2.6, width: 3 });
    this.spot = this.glow(new THREE.CylinderGeometry(0.015, 0.015, 0.002, 20), COLORS.gold, 3.2, { at: [PX, YT, ZP] });

    // ---- pencilled readings
    this.lenText = this.text('L = 0.62 m', [PX + 0.215, PY + 0.04, ZP], { h: 0.078, weight: 600 });
    this.readout = this.text('T = ?', [WX - 0.03, 0.39, WZ - 0.03], { h: 0.105, weight: 700 });
    this.winText = this.text('seconds pendulum!', [WX - 0.06, 0.5, WZ - 0.03], { h: 0.07, weight: 700, color: '#a23b2a', opacity: 0 });
    this.winFade = this.fades[this.fades.length - 1];
    this.angText = this.text('10°', [0, -0.095, 0.02], { h: 0.07, weight: 700, opacity: 0, parent: this.bobG });
    this.angFade = this.fades[this.fades.length - 1];

    this.callout(1, [ROD_X, 0.36, ZP + 0.014], [-0.085, 0.05, 0.13]);
    this.callout(4, [WX + 0.08, 0.137, WZ], [0.09, 0.02, 0.12]);
    this.callout(5, [PX - 0.27, PLATE + 0.007, 0.2], [-0.13, 0.07, 0.09]);

    // ---- touch: pull the bob aside and let go; pull the ring to pay the string in or out
    const grip = this.handle(this.bobG, 0.07);
    this.drag(grip, {
      plane: 'xy', hint: 0.085,
      onStart: (p0) => {
        this._mine();
        this.held = true; this.heldT = 0; this.om = 0;
        this._th0 = this.th;
        this._a0 = Math.atan2(p0.x - PX, PY - p0.y);
      },
      onMove: (p) => {
        const a = Math.atan2(p.x - PX, PY - p.y);
        if (!isFinite(a) || !isFinite(this._a0)) return;
        this.held = true; this.heldT = 0; this.om = 0;
        this.th = clamp(this._th0 + (a - this._a0), -MAX_TH, MAX_TH);
        this.angText.set(`${Math.round(Math.abs(deg(this.th)))}°`);
        this._show(this.angFade, true);
      },
      onEnd: () => this.release(this.th),
      onTap: () => this.release(rad(8)),
    });
    const pull = this.handle(this.ringG, 0.065);
    this.drag(pull, {
      plane: 'xy', hint: 0.062,
      onStart: () => { this._mine(); this._L0 = this.Lm; },
      onMove: (p, p0) => {
        // the ring and the bob share one string: ring up, bob down
        const dy = p.y - p0.y;
        if (isFinite(dy) && isFinite(this._L0)) this.setLength(this._L0 + dy / S);
      },
    });

    this._tailPose();
    this._pose();
  }

  _show(fade, on) { fade.base = on ? 1 : 0; fade.mat.opacity = fade.base * this._ov; }

  primary() { this._mine(); this.release(rad(8)); }

  /** The reader has touched the pendulum: from here on what it does is theirs, and the book stops moving it. */
  _mine() { this._byBook = false; this._act = (this._act || 0) + 1; }

  onLive() { this.release(rad(10)); }

  /** Let the bob go from rest at angle th0. */
  release(th0) {
    this.held = false; this.heldT = 0;
    this.th = clamp(isFinite(th0) ? th0 : 0, -MAX_TH, MAX_TH);
    this.om = 0;
    this.cross = null; this.peak = Math.abs(this.th);
    this.swingT = 0; this.ticks = 0;
    this._show(this.angFade, false);
    this.env.sound?.('tick');
  }

  setLength(m) {
    const L = clamp(m, L_MIN, L_MAX);
    if (!isFinite(L) || Math.abs(L - this.Lm) < 1e-5) return;
    this.Lm = L;
    this.cross = null; this.Tm = null;       // the old timing no longer describes this pendulum
    this.readout.set('T = ?');
    this.lenText.set(`L = ${L.toFixed(2)} m`);
    this._tailPose();
    this._pose();
    this.notesChanged();
  }

  setOption(id, i) {
    super.setOption(id, i);
    if (!this._acting && !this._staging) this._byBook = false;    // a choice ringed by the reader makes the swing theirs
    if (id === 'bob') {
      this.bobs?.forEach((g, k) => { g.visible = k === i; });
      this.cross = null;                     // time the next swing wholly with the new bob
    } else if (id === 'g') {
      this.cross = null; this.Tm = null;
      this.readout?.set('T = ?');
    }
    this.notesChanged();
  }

  /** The bob has just passed the middle, moving right, at simulated time tc. */
  _crossing(tc) {
    const swinging = this.peak > rad(0.6);
    if (this.cross !== null && swinging) this._period(tc - this.cross, this.peak);
    if (swinging && this.ticks < 12) { this.ticks++; this.env.sound?.('tick'); }
    this.cross = tc;
    this.peak = 0;
  }

  _period(T, amp) {
    if (!isFinite(T) || T <= 0) return;
    this.Tm = T; this.amp = amp;
    this.readout.set(`T = ${T.toFixed(2)} s`);
    // a swing the book set going is a demonstration: it is timed, but it is not the reader's experiment
    // and it cannot win the challenge
    if (this._byBook) { this.notesChanged(); return; }
    // has the reader now timed two different bobs on the same string, under the same gravity?
    const key = `${this.Lm.toFixed(2)}|${this.options.g}`;
    if (key !== this.seenKey) { this.seenKey = key; this.seen.clear(); }
    this.seen.add(this.options.bob);
    if (this.seen.size >= 2 && !this._staging) this.ran('swap-bob');
    // the challenge: a small swing on Earth that takes two seconds
    if (this.options.g === 0 && amp < rad(15) && Math.abs(T - 2) <= 0.03) {
      if (!this._done) { this.env.sound?.('chime'); this._show(this.winFade, true); }
      this.done();
    }
    this.notesChanged();
  }

  _sample() {
    this.head = (this.head + 1) % NS;
    this.hist[this.head] = clamp(this.Lm * S * Math.sin(this.th), -TRACE_MAX, TRACE_MAX);
    if (this.count < NS) this.count++;
  }

  _tailPose() {
    const y = PY - (TAIL_AT_MAX + (L_MAX - this.Lm) * S);
    this.ringG.position.set(TAIL_X, y, ZP + 0.02);
    this._tl[3].set(TAIL_X, y + 0.026, ZP + 0.02);
    this.tail.setPoints(this._tl);
  }

  _pose() {
    const Lu = this.Lm * S, s = Math.sin(this.th), c = Math.cos(this.th);
    const bx = PX + Lu * s, by = PY - Lu * c;
    this.bobG.position.set(bx, by, ZP);
    this.rock.rotation.z = this.th;
    this._str[1].set(bx, by, ZP);
    this.string.setPoints(this._str);
    const r = (BOBS[this.options.bob] ?? BOBS[1]).r;
    const sx = PX + clamp(Lu * s, -TRACE_MAX, TRACE_MAX);
    this._dr[0].set(bx, by - r, ZP); this._dr[1].set(sx, YT, ZP);
    this.drop.setPoints(this._dr);
    this.spot.position.set(sx, YT, ZP);
  }

  update(dt) {
    const g = GRAV[this.options.g] ?? GRAV[0];
    const w2 = g / this.Lm;
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (!this.held) {
        // the real pendulum equation, not the small-angle one: wide swings take a little longer
        const th0 = this.th;
        this.om += (-w2 * Math.sin(this.th) - DAMP * this.om) * h;
        this.th += this.om * h;
        const a = Math.abs(this.th);
        if (a > this.peak) this.peak = a;
        if (th0 < 0 && this.th >= 0) this._crossing(this.simT + h * (th0 / (th0 - this.th)));
      }
      this.simT += h;
      this.sAcc += h;
      if (this.sAcc >= DT_S) { this.sAcc -= DT_S; this._sample(); }
    }
    if (!isFinite(this.th) || !isFinite(this.om)) { this.th = 0; this.om = 0; this.cross = null; }
    if (this.held) {
      this.heldT += dt;
      if (this.heldT > 12) this.release(this.th);   // a grip that never let go
    }
    this._pose();

    // energy under the bob: gold while it is stored as height, blue while it is motion
    const ke = 0.5 * (this.Lm * this.om) ** 2, pe = g * this.Lm * (1 - Math.cos(this.th));
    this.spot.material.color.copy(this._gold).lerp(this._kin, ke / (ke + pe + 1e-9)).multiplyScalar(3.2);

    // the stopwatch runs while the pendulum does: one turn of the hand is two seconds
    if (!this.held && ke + pe > g * this.Lm * 4e-5) this.swingT += dt;
    this.hand.rotation.z = -TAU * ((this.swingT % 2) / 2);

    // the trace: where the bob was, carried toward the reader by the tape
    const tr = this._tr;
    tr[0].set(this.spot.position.x, YT, ZP);
    let m = 1;
    for (let k = 0; k < this.count; k++) {
      const z = ZP + (this.sAcc + k * DT_S) * TAPE_V;
      if (z > TRACE_Z1) break;
      tr[m++].set(PX + this.hist[(this.head - k + NS) % NS], YT, z);
    }
    this.trace.setPoints(tr, m);

    // cross lines ruled on the tape one second apart, riding along with it
    const mk = this._mk, z1 = TAPE_Z1 - 0.012;
    let q = 0, z = TAPE_Z0 + 0.012 + ((this.simT * TAPE_V) % TAPE_V);
    for (let k = 0; z <= z1 && q < 12; k++, z += TAPE_V) {
      const fromLeft = k % 2 === 0;
      mk[q++].set(fromLeft ? this.xa : this.xb, YT, z);
      mk[q++].set(fromLeft ? this.xb : this.xa, YT, z);
    }
    this.marks.setPoints(mk, q);
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) {
    this._acting = true;
    try { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); } finally { this._acting = false; }
  }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    const k = BOBS[this.options.bob] ? this.options.bob : 1;
    return {
      length_m: Number(this.Lm.toFixed(2)),
      bob: `${['cork', 'brass', 'lead'][k]} ${BOBS[k].grams} g`,
      gravity: this.options.g === 1 ? 'Moon' : 'Earth',
      measured_period_s: this.Tm ? Number(this.Tm.toFixed(2)) : null,
    };
  }

  /**
   * One command from the tutor: 'length' (metres), 'bob' (0, 1 or 2), 'gravity' (0 Earth, 1 Moon) or
   * 'release' (degrees). Resolves when it has been carried out; a release is watched for about two swings.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    this._byBook = true;
    const tok = (this._act = (this._act || 0) + 1);
    const mine = () => this.live && this._byBook && tok === this._act;
    if (name === 'length') {
      const from = this.Lm, to = clamp(Number(value) || from, L_MIN, L_MAX);
      await tween(0.8, (k) => { if (mine()) this.setLength(lerp(from, to, k)); }, ease.inOut);
      return true;
    }
    if (name === 'bob') { this._opt('bob', clamp(Math.round(Number(value)) || 0, 0, BOBS.length - 1)); await wait(0.3); return true; }
    if (name === 'gravity') { this._opt('g', clamp(Math.round(Number(value)) || 0, 0, GRAV.length - 1)); await wait(0.3); return true; }
    if (name === 'release') {
      this.release(rad(clamp(Number(value) || 10, 2, 40)));
      const g = GRAV[this.options.g] ?? GRAV[0];
      const until = Math.min(6, 2.1 * TAU * Math.sqrt(this.Lm / g) + 0.3);
      for (let t = 0; t < until && mine(); t += 0.05) await wait(0.05);
      return true;
    }
    return false;
  }

  /** The tutor's counter-experiment: same string, same gravity, three very different bobs. */
  async stage(key) {
    if (key !== 'swap-bob' || this._staging) return;
    this._staging = true;
    for (let i = 0; i < BOBS.length && this.live; i++) {
      this.env.setOption?.('bob', i);
      if (this.options.bob !== i) this.setOption('bob', i);
      this.release(rad(10));
      const g = GRAV[this.options.g] ?? GRAV[0];
      await wait(2.1 * TAU * Math.sqrt(this.Lm / g) + 0.5);
    }
    this._staging = false;
    if (this.live) this.ran('swap-bob');
  }

  notes() {
    const gi = this.options.g === 1 ? 1 : 0, g = GRAV[gi];
    const b = BOBS[this.options.bob] ?? BOBS[1];
    const T0 = TAU * Math.sqrt(this.Lm / g);
    return [
      `L = ${this.Lm.toFixed(2)} m`,
      `g = ${gi ? '1.62' : '9.8'} m/s²`,
      'T = 2π√(L/g)',
      `   = ${T0.toFixed(2)} s`,
      this.Tm ? `timed ${this.Tm.toFixed(2)} s` : 'timed  ...',
      `m = ${b.grams} g`,
      'm is not in T',
    ];
  }
}

export default {
  id: 'pendulum',
  title: 'The simple pendulum',
  intro: [
    'Pull a bob aside and let go: gravity drags it back to the middle, it overshoots, and it does it all again.',
    'For small swings the time of each round trip is fixed by just two things: the length of the string and g.',
  ],
  equation: ['T = 2π', { sqrt: { frac: ['L', 'g'] } }],
  eqWords: 'period = 2π × √(length ÷ g)',
  eqUnits: 'T in seconds  ·  L in metres  ·  g = 9.8 m/s² on Earth, 1.62 on the Moon',
  terms: [
    ['Period', 'the time for one complete swing, there and back.'],
    ['Amplitude', 'the largest angle the string makes with the vertical.'],
    ['Restoring force', 'the part of the weight that pulls the bob back to the middle.'],
  ],
  challenge: 'Build a seconds pendulum: one complete swing in exactly 2.00 s.',
  legend: ['stand and clamp', 'bob', 'string tail', 'stopwatch', 'paper tape'],
  caption: "A real pendulum, timed swing by swing. The watch hand turns once in 2 s; the tape's cross lines are 1 s apart. The formula holds for small swings.",
  instruction: 'Pull the bob (2) aside and let go. Ring (3) sets length.',
  options: [
    { id: 'bob', label: 'Bob', choices: ['cork 10 g', 'brass 100 g', 'lead 400 g'], value: 1 },
    { id: 'g', label: 'Gravity', choices: ['Earth', 'Moon'], value: 0 },
  ],
  Figure: PendulumFigure,
};
