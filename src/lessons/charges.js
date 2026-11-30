// Class XII, Chapter 1: Electric Charges and Fields.
// Two charged spheres on a rail and a pith ball to probe the space around them.
// Slide a sphere, flip a sign, and the field redraws itself as streams of beads.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box, rbox, cyl, ball, lathe, torus, Arrow, decal } from '../engine/parts.js';
import { COLORS, glowMaterial } from '../engine/ink.js';
import { SERIF, ACCENT } from '../engine/type.js';
import { clamp, lerp, sig, wait, tween, ease, rad } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const K = 9e9;                        // Coulomb's constant, N m² C⁻²
const S = 1.5;                        // figure units per metre
const PLATE = 0.034;
const RAIL = PLATE + 0.022;           // top of the rail
const XA = -0.47;                     // sphere A is clamped here; the scale reads zero under it
const YC = 0.3;                       // all three charges sit at this height, so the pith ball can reach the line joining the spheres
const RS = 0.07;                      // sphere radius
const RT = 0.028;                     // pith ball radius
const R_MIN = 0.15, R_MAX = 0.6;      // separation of the centres, metres
const QB = [-2, 2, 4];                // sphere B's charge in μC, one per printed choice
const POS = 0xf9d2d5, NEG = 0xd2e1ff; // the faintest wash: red for plus, blue for minus
const ARM = 0.125;                    // the pith ball is held this far behind its own stand
const KEEP = RS + RT + 0.012;         // closest the pith ball's centre may come to a sphere's
const SNAP = 0.026;                   // this near the point of no force, the pith ball settles onto it
const TX_LIM = 0.58, TZ_LO = 0, TZ_HI = 0.2;

// Field lines are traced in a half-plane (x along the line of centres, rho out from it) and then
// swung about that line: two flat half-planes through the centres and two that rise over the plate.
const STEP = 0.011, MAX_PTS = 200, START = RS + 0.014, CATCH = RS + 0.005;
const X_LO = -0.74, X_HI = 0.72;
const MAX_LINES = 36, MAX_BEADS = 340, SHOW = 104;
const SPEED = 0.2;                    // how fast the beads run, figure units per second
const AXIS = { flat: true, sin: 0, cos: 1, rhoMax: 0.5 };
const PLANES = [0, 180, 60, 120].map((d) => {
  const flat = d % 180 === 0, s = Math.sin(rad(d)), c = Math.cos(rad(d));
  return { flat, sin: flat ? 0 : s, cos: flat ? Math.sign(c) : c, rhoMax: flat ? 0.5 : 0.285 / s };
});

/** Starting directions round a charge: more charge, more lines. Never along the axis itself. */
function seeds(absQ, flat) {
  const n = flat ? (absQ > 2 ? 6 : 3) : (absQ > 2 ? 3 : 2);
  return Array.from({ length: n }, (_, k) => (Math.PI * (k + 0.5)) / n);
}

const chargeText = (q) => `${q > 0 ? '+' : '−'}${Math.abs(q)} µC`;

function fieldText(E) {
  const k = E / 1000;
  if (k >= 1000) return `E = ${sig(k / 1000, 2)} MN/C`;
  if (k >= 100) return `E = ${Math.round(k / 10) * 10} kN/C`;
  if (k >= 10) return `E = ${Math.round(k)} kN/C`;
  return `E = ${k.toFixed(1)} kN/C`;
}

/** The scale printed along the rail: a tick every centimetre, a number every ten. */
function rulerCanvas(cm, px) {
  const c = document.createElement('canvas');
  c.width = (cm + 4) * px; c.height = Math.round(px * 4.4);
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = '#1c2433';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i <= cm; i++) {
    const x = (i + 2) * px, ten = i % 10 === 0, five = i % 5 === 0;
    g.lineWidth = ten ? 3.2 : five ? 2.6 : 1.8;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, px * (ten ? 1.9 : five ? 1.45 : 0.95)); g.stroke();
    if (ten) { g.font = `600 ${Math.round(px * 1.75)}px ${SERIF}`; g.fillText(String(i), x, px * 3.75); }
  }
  g.font = `italic 500 ${Math.round(px * 1.5)}px ${SERIF}`;
  g.fillText('cm', (cm + 3) * px, px * 3.72);
  return c;
}

class ChargesFigure extends Figure {
  build() {
    this.focus = pose([-0.02, 0.27, 0.03], 2.95, -0.2, 0.5);
    this.options.qb = 0;
    this.qa = 2; this.qb = QB[0];
    this.r = 0.3; this.xB = XA + S * this.r;
    this.F = 0;
    this.cs = [{ x: XA, q: this.qa }, { x: this.xB, q: this.qb }];
    this.rests = [];
    this.tags = [];
    this.quarter = false;
    this.atNull = false; this.hold = 0;
    this.dirty = false; this.since = 1; this.flow = 0; this.used = 0;
    this._run = 0; this._glide = 0; this._ex = 0; this._er = 0;
    this._p = V(0, 0, 0); this._v = V(0, 0, 0); this._m = new THREE.Matrix4();
    this._tmp = Array.from({ length: SHOW }, () => V(0, 0, 0));
    this.mat(POS); this.mat(NEG);

    plate(this, 1.26, 0.74);

    // the rail, its end stops, and the scale printed in front of it
    this.ink(box(1.14, RAIL - PLATE, 0.07), { at: [0, (RAIL + PLATE) / 2, 0] });
    for (const sx of [-1, 1]) this.ink(rbox(0.03, 0.05, 0.094, 0.006), { at: [sx * 0.586, PLATE + 0.025, 0] });
    const cm = S / 100;
    decal(this, rulerCanvas(62, 24), 66 * cm, 4.4 * cm, { at: [XA - 2 * cm + 33 * cm, PLATE + 0.001, 0.045 + 2.2 * cm] });

    // two metal spheres on insulating stands; A is clamped, B rides the rail
    this.A = new THREE.Group(); this.A.position.x = XA;
    this.B = new THREE.Group(); this.B.position.x = this.xB;
    this.parts.add(this.A, this.B);
    this.sA = this.stand(this.A, POS);
    this.sB = this.stand(this.B, NEG);
    this.signA = this.text('+', [0, YC, 0], { parent: this.A, h: 0.125, weight: 700 });
    this.signB = this.text('−', [0, YC, 0], { parent: this.B, h: 0.125, weight: 700 });
    this.qTextA = this.text(chargeText(this.qa), [0, 0.165, 0.085], { parent: this.A, h: 0.05 });
    this.qTextB = this.text(chargeText(this.qb), [0, 0.165, 0.085], { parent: this.B, h: 0.05 });

    // the test charge: a pith ball held out on a cranked arm, so its stand stays clear of the rail
    this.T = new THREE.Group(); this.T.position.set(0.27, 0, 0.15);
    this.parts.add(this.T);
    this.ink(rbox(0.078, 0.024, 0.078, 0.006), { parent: this.T, at: [0, PLATE + 0.012, ARM] });
    const postH = YC + 0.012 - (PLATE + 0.024);
    this.ink(cyl(0.0095, postH, 14), { parent: this.T, at: [0, PLATE + 0.024 + postH / 2, ARM] });
    const arm = cyl(0.0075, ARM - 0.012, 12); arm.rotateX(Math.PI / 2);
    this.ink(arm, { parent: this.T, at: [0, YC, (ARM + 0.012) / 2] });
    this.ink(ball(0.0135, 14), { parent: this.T, at: [0, YC, ARM] });
    this.pith = this.ink(ball(RT, 22), { parent: this.T, at: [0, YC, 0], tint: POS });
    this.text('+', [0, YC, 0], { parent: this.T, h: 0.062, weight: 700 });

    // the field: thin pencil lines, and one pool of beads that run along them
    this.lines = [];
    for (let i = 0; i < MAX_LINES; i++) {
      this.lines.push({
        xy: new Float32Array(MAX_PTS * 2), n: 0, rev: false, sin: 0, cos: 1, len: 0, beads: 0, b0: 0, shown: false,
        pencil: this.trail(SHOW, { width: 1.1, opacity: 0.3 }),
      });
    }
    const beadMat = glowMaterial(COLORS.field, 3.2);
    beadMat.opacity = 0;
    this.fades.push({ mat: beadMat, base: 1 });
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0095, 10, 8), beadMat, MAX_BEADS);
    this.beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beads.frustumCulled = false;
    this.beads.count = 0;
    this.energy.add(this.beads);

    // forces: one arrow on each sphere, never different in length, and one on the test charge
    this.fa = new Arrow(this, COLORS.warm, { width: 0.007, head: 0.03 });
    this.fb = new Arrow(this, COLORS.warm, { width: 0.007, head: 0.03 });
    this.ft = new Arrow(this, COLORS.kinetic, { width: 0.006, head: 0.026 });
    this.fText = this.text('F = 0.40 N', [0, 0.545, 0], { h: 0.085, weight: 700 });
    this.eText = this.text('E', [0, YC + 0.082, 0], { h: 0.052 });
    this.nullGlow = this.glow(torus(0.046, 0.0045, Math.PI * 2, 36), COLORS.gold, 3.2, { rot: [Math.PI / 2, 0, 0] });
    this.nullGlow.visible = false;

    // numbers: the fixed parts get ordinary callouts, the moving ones carry theirs along
    this.callout(1, [XA - 0.03, YC + 0.055, 0.02], [-0.11, 0.2, 0]);
    this.tagOn(this.B, 2, [0.035, YC + 0.05, 0.02], [0.12, 0.2, 0]);
    this.tagOn(this.T, 3, [0.018, YC - 0.018, 0.012], [0.1, -0.11, 0.1]);
    this.callout(4, [XA - 0.147, YC, 0.085], [-0.02, -0.13, 0.17]);
    this.callout(5, [0.44, PLATE + 0.002, 0.085], [0.09, 0.08, 0.19]);

    // touch
    this.tap(this.handle(this.A, 0.085, [0, YC, 0]), () => { this._mine(); this.flipA(); }, { hint: 0.1, hintOn: this.sA });
    this.drag(this.handle(this.B, 0.09, [0, YC, 0]), {
      plane: 'xz', hint: 0.105, hintOn: this.sB,
      onStart: () => { this._mine(); this._run++; this._glide++; this.clearTags(); this.grabX = this.xB; this.rest(); },
      onMove: (p, p0) => this.setR((this.grabX + p.x - p0.x - XA) / S),
      onEnd: () => this.rest(),
      onTap: () => this.cycleB(),
    });
    this.drag(this.handle(this.T, 0.065, [0, YC, 0]), {
      plane: 'xz', hint: 0.058, hintOn: this.pith,
      onStart: () => { this._mine(); this.gx = this.T.position.x; this.gz = this.T.position.z; },
      onMove: (p, p0) => this.placeTest(this.gx + p.x - p0.x, this.gz + p.z - p0.z, true),
    });

    this.setR(this.r);
    this.applyCharges();
  }

  /** Rider, index arm, turned insulating post and sphere. Returns the sphere. */
  stand(group, tint) {
    this.ink(rbox(0.09, 0.034, 0.104, 0.008), { parent: group, at: [0, RAIL + 0.017, 0] });
    this.ink(box(0.009, 0.009, 0.026), { parent: group, at: [0, RAIL + 0.005, 0.063], cast: false });
    this.ink(lathe([[0.031, 0], [0.031, 0.01], [0.018, 0.022], [0.0135, 0.04], [0.0135, 0.105], [0.02, 0.112], [0.02, 0.122], [0.0135, 0.13], [0.0135, 0.152]], 24), { parent: group, at: [0, RAIL + 0.034, 0] });
    return this.ink(ball(RS, 36), { parent: group, at: [0, YC, 0], tint });
  }

  /** A callout that travels with the part it names. */
  tagOn(parent, n, anchor, offset) {
    const a = V(...anchor), tip = a.clone().add(V(...offset));
    const mid = a.clone().lerp(tip, 0.5).add(V(0.02, 0.03, 0));
    const curve = new THREE.QuadraticBezierCurve3(tip.clone().lerp(a, 0.16), mid, a);
    this.line(curve.getPoints(12), { width: 1.15, opacity: 0.8, parent });
    return this.text(String(n), tip, { h: 0.075, weight: 600, color: '#1c2433', parent });
  }

  // ------------------------------------------------------------------ what the reader changes
  primary() { this._mine(); this.flipA(); }

  /** The reader has touched the apparatus: from here on what happens is theirs, and the book stops moving it. */
  _mine() { this._byBook = false; this._act = (this._act || 0) + 1; this._home = null; }

  flipA() {
    this.qa = -this.qa;
    this.env.sound?.('tick');
    this.applyCharges();
  }

  cycleB() {
    const next = (this.options.qb + 1) % QB.length;
    if (this.env.setOption) this.env.setOption('qb', next); else this.setOption('qb', next);
  }

  setOption(id, i) {
    super.setOption(id, i);
    if (!this._acting && !this._staging) this._byBook = false;    // a choice ringed by the reader is theirs
    if (id !== 'qb') return;
    this.qb = QB[clamp(Math.round(Number(i)) || 0, 0, QB.length - 1)];
    this.applyCharges();
  }

  applyCharges() {
    this.sA.material = this.mat(this.qa > 0 ? POS : NEG);
    this.sB.material = this.mat(this.qb > 0 ? POS : NEG);
    this.signA.set(this.qa > 0 ? '+' : '−');
    this.signB.set(this.qb > 0 ? '+' : '−');
    this.qTextA.set(chargeText(this.qa));
    this.qTextB.set(chargeText(this.qb));
    this._run++;
    this.clearTags();
    this.rests.length = 0;
    this.placeTest(this.T.position.x, this.T.position.z, false);
    this.refresh();
    if (this.live) this.dirty = true; else this.rebuild();
    this.notesChanged();
  }

  /** Separation of the centres, in metres. */
  setR(r) {
    this.r = clamp(Number.isFinite(r) ? r : this.r, R_MIN, R_MAX);
    this.xB = XA + S * this.r;
    this.B.position.x = this.xB;
    this.placeTest(this.T.position.x, this.T.position.z, false);
    this.refresh();
    if (this.live) this.dirty = true; else this.rebuild();
    this.notesChanged();
  }

  glide(r1, dur = 1) {
    const id = ++this._glide, r0 = this.r;
    return tween(dur, (k) => { if (id === this._glide) this.setR(lerp(r0, r1, k)); }, ease.inOut);
  }

  /** Where between two like charges their pushes cancel, or null if there is no such reachable point. */
  nullX() {
    if (this.qa * this.qb <= 0) return null;
    const nx = XA + (this.xB - XA) / (1 + Math.sqrt(Math.abs(this.qb / this.qa)));
    const room = RS + RT + 0.004;
    return nx - XA >= room && this.xB - nx >= room ? nx : null;
  }

  placeTest(x, z, settle) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    x = clamp(x, -TX_LIM, TX_LIM); z = clamp(z, TZ_LO, TZ_HI);
    const nx = this.nullX();
    this.atNull = nx !== null && Math.hypot(x - nx, z) < (settle ? SNAP : 0.003);
    if (this.atNull) { x = nx; z = 0; } else {
      // never inside a sphere: slide round its front instead
      for (const cx of [XA, this.xB]) {
        const dx = x - cx;
        if (dx * dx + z * z < KEEP * KEEP) z = Math.min(TZ_HI, Math.sqrt(Math.max(0, KEEP * KEEP - dx * dx)));
      }
    }
    this.T.position.set(x, 0, z);
    this.probe();
  }

  /** B has come to rest. Two rests at least 1.9 times apart are the experiment the question asks for. */
  rest() {
    const list = this.rests, r = this.r;
    if (!list.length || Math.abs(list[list.length - 1] - r) > 0.004) list.push(r);
    if (list.length > 5) list.shift();
    if (Math.max(...list) / Math.min(...list) >= 1.9) {
      list.length = 0; list.push(r);
      this.quarter = true;
      this.notesChanged();
      this.ran('double-distance');
    }
  }

  // ------------------------------------------------------------------ forces
  refresh() {
    const F = (K * Math.abs(this.qa * this.qb) * 1e-12) / (this.r * this.r);
    this.F = F;
    const pull = this.qa * this.qb < 0, L = clamp(0.2 * F, 0.03, 0.24);
    this.fa.set(this._p.set(XA, 0.41, 0), this._v.set(pull ? L : -L, 0, 0));
    this.fb.set(this._p.set(this.xB, 0.455, 0), this._v.set(pull ? -L : L, 0, 0));
    this.fText.position.set((XA + this.xB) / 2, 0.545, 0);
    this.fText.set(`F = ${sig(F, 2)} N`);
  }

  /** The field at the pith ball, in N/C, and the arrow that shows which way it is pushed. */
  probe() {
    const tx = this.T.position.x, tz = this.T.position.z;
    let ex = 0, ez = 0;
    if (!this.atNull) {
      for (let i = 0; i < 2; i++) {
        const cx = i ? this.xB : XA, q = i ? this.qb : this.qa;
        const dx = (tx - cx) / S, dz = tz / S;
        const d2 = Math.max(dx * dx + dz * dz, 1e-4);
        const w = (K * q * 1e-6) / (d2 * Math.sqrt(d2));
        ex += dx * w; ez += dz * w;
      }
    }
    const E = Math.hypot(ex, ez);
    if (E > 1) {
      const ux = ex / E, uz = ez / E, L = Math.min(0.2, 0.2 * Math.sqrt(E / 8e5));
      this.ft.set(this._p.set(tx + ux * (RT + 0.006), YC, tz + uz * (RT + 0.006)), this._v.set(ux * L, 0, uz * L));
    } else this.ft.set(this._p.set(tx, YC, tz), this._v.set(0, 0, 0));
    this.eText.position.set(tx, YC + 0.082, tz);
    this.eText.set(this.atNull ? 'no force here' : fieldText(E));
    this.nullGlow.visible = this.atNull;
    this.nullGlow.position.set(tx, YC, tz);
  }

  // ------------------------------------------------------------------ field lines
  /** Unit direction of the field at (x, rho), stored in _ex, _er. False where there is no field to follow. */
  dirAt(x, rho, dir) {
    const cs = this.cs;
    let ex = 0, er = 0;
    for (let i = 0; i < 2; i++) {
      const dx = x - cs[i].x;
      const d2 = Math.max(dx * dx + rho * rho, 0.0036);     // never evaluated deep inside a sphere
      const w = cs[i].q / (d2 * Math.sqrt(d2));
      ex += dx * w; er += rho * w;
    }
    const m = Math.hypot(ex, er);
    if (!(m > 0.05)) return false;
    this._ex = (ex / m) * dir; this._er = (er / m) * dir;
    return true;
  }

  /** Follow the field from charge `ci` (midpoint steps). Returns the charge it ended on, or -1. */
  traceLine(ln, ci, alpha, dir, rhoMax) {
    const cs = this.cs, xy = ln.xy;
    let x = cs[ci].x + START * Math.cos(alpha), rho = Math.abs(START * Math.sin(alpha));
    if (rho < 1e-6) rho = 0;
    let n = 1, px = 0, pr = 0, end = -1;
    xy[0] = x; xy[1] = rho;
    while (n < MAX_PTS) {
      if (!this.dirAt(x, rho, dir)) break;                                   // a point of no force: the line stops
      const ex = this._ex, er = this._er;
      if (n > 1 && ex * px + er * pr < -0.2) break;                          // stepped across one
      if (!this.dirAt(x + ex * STEP * 0.5, Math.max(0, rho + er * STEP * 0.5), dir)) break;
      px = this._ex; pr = this._er;
      x += px * STEP; rho = Math.max(0, rho + pr * STEP);
      xy[n * 2] = x; xy[n * 2 + 1] = rho; n++;
      if (x < X_LO || x > X_HI || rho > rhoMax) break;
      for (let j = 0; j < 2; j++) { const dx = x - cs[j].x; if (dx * dx + rho * rho < CATCH * CATCH) end = j; }
      if (end >= 0) break;
    }
    ln.n = n;
    return end;
  }

  rebuild() {
    this.dirty = false; this.since = 0;
    const cs = this.cs;
    cs[0].x = XA; cs[0].q = this.qa; cs[1].x = this.xB; cs[1].q = this.qb;
    let used = 0;
    const add = (ci, alpha, pl) => {
      if (used >= MAX_LINES) return;
      const ln = this.lines[used], dir = cs[ci].q > 0 ? 1 : -1;
      const end = this.traceLine(ln, ci, alpha, dir, pl.rhoMax);
      // a line followed backwards from a minus charge to a plus one has already been drawn from the plus
      if (dir < 0 && end >= 0 && cs[end].q > 0) return;
      if (ln.n < 4) return;
      ln.rev = dir < 0; ln.sin = pl.sin; ln.cos = pl.cos; ln.len = (ln.n - 1) * STEP;
      used++;
    };
    for (let ci = 0; ci < 2; ci++) {
      add(ci, 0, AXIS); add(ci, Math.PI, AXIS);
      for (const pl of PLANES) for (const al of seeds(Math.abs(cs[ci].q), pl.flat)) add(ci, al, pl);
    }
    this.used = used;

    // share the beads out by length, so they are evenly spaced everywhere
    let total = 0;
    for (let i = 0; i < used; i++) total += this.lines[i].len;
    const gap = Math.max(0.058, total / (MAX_BEADS - used));
    let b = 0;
    const tmp = this._tmp;
    for (let i = 0; i < MAX_LINES; i++) {
      const ln = this.lines[i];
      if (i >= used) {
        if (ln.shown) { ln.pencil.setPoints(tmp, 0); ln.shown = false; }
        ln.beads = 0;
        continue;
      }
      ln.beads = Math.min(MAX_BEADS - b, Math.max(2, Math.round(ln.len / gap)));
      ln.b0 = b; b += ln.beads;
      const xy = ln.xy, last = ln.n - 1, stride = Math.ceil(ln.n / 100);
      let m = 0;
      for (let j = 0; j < last; j += stride) tmp[m++].set(xy[j * 2], YC + xy[j * 2 + 1] * ln.sin, xy[j * 2 + 1] * ln.cos);
      tmp[m++].set(xy[last * 2], YC + xy[last * 2 + 1] * ln.sin, xy[last * 2 + 1] * ln.cos);
      ln.pencil.setPoints(tmp, m);
      ln.shown = true;
    }
    this.beads.count = b;
    this.run(0);
  }

  /** Move the beads on: out of plus, into minus, swelling and shrinking at the ends. */
  run(dt) {
    this.flow = (this.flow + dt * SPEED) % 1000;
    const m = this._m;
    for (let i = 0; i < this.used; i++) {
      const ln = this.lines[i];
      if (!ln.beads) continue;
      const L = ln.len, xy = ln.xy, last = ln.n - 1;
      for (let k = 0; k < ln.beads; k++) {
        const s = ((k / ln.beads) * L + this.flow) % L;
        const f = (ln.rev ? L - s : s) / STEP;
        const a = Math.max(0, Math.min(last - 1, Math.floor(f))), t = f - a;
        const x = xy[a * 2] + (xy[a * 2 + 2] - xy[a * 2]) * t;
        const rho = xy[a * 2 + 1] + (xy[a * 2 + 3] - xy[a * 2 + 1]) * t;
        const e = Math.min(1, Math.min(s, L - s) / 0.045);
        m.makeScale(e, e, e);
        m.setPosition(x, YC + rho * ln.sin, rho * ln.cos);
        this.beads.setMatrixAt(ln.b0 + k, m);
      }
    }
    this.beads.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------------ time
  onLive() {
    // breathe once, so the reader sees the field is alive and that B moves
    const r0 = this.r, run = this._run;
    this._home = r0;                     // where B belongs while this greeting is still out
    this.glide(Math.min(R_MAX, r0 + 0.11), 0.55)
      .then(() => (this.live && run === this._run ? this.glide(r0, 0.6) : null))
      .then(() => { this._home = null; });
  }

  /** "Drag the right-hand sphere away, and watch the force fall": do exactly that once, then put it back. */
  cue(name) {
    if (name !== 'apart' || this._staging) return;
    const r0 = this.r, run = this._run;
    this.glide(Math.min(R_MAX, r0 + 0.2), 1.5)
      .then(() => wait(0.7))
      .then(() => { if (this.live && run === this._run) this.glide(r0, 1.2); });
  }

  update(dt) {
    this.since += dt;
    if (this.dirty && this.since > 0.09) this.rebuild();
    this.run(dt);
    // the challenge is the reader's: an arrangement the book has just made cannot win it for them
    if (this.atNull && this.qa > 0 && this.qb > 0 && !this._byBook) {
      this.hold += dt;
      if (this.hold > 0.35 && !this._done) { this.env.sound?.('chime'); this.done(); }
    } else this.hold = 0;
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) {
    this._acting = true;
    try { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); } finally { this._acting = false; }
  }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    return {
      charge_A_uC: this.qa,
      charge_B_uC: this.qb,
      separation_m: Number(this.r.toFixed(2)),
      force_N: Number(this.F.toPrecision(3)),
      force_is: this.qa * this.qb < 0 ? 'attraction' : 'repulsion',
    };
  }

  /**
   * One command from the tutor: 'separation' (metres between centres), 'chargeB' (0, 1 or 2) or 'flipA'.
   * Resolves when it has been carried out. B is moved without being "rested", so nothing the book
   * does here is recorded as the reader's own doubling of the distance.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    this._byBook = true;
    const tok = (this._act = (this._act || 0) + 1);
    this._run++;                                           // calls off the greeting and any staged sequence
    if (this._home != null) {
      // the greeting had B part-way out: put it back where it belongs before doing anything else
      const home = this._home;
      this._home = null;
      if (name !== 'separation') await this.glide(home, 0.25);
    }
    if (name === 'separation') {
      const to = clamp(Number(value) || this.r, R_MIN, R_MAX);
      this.clearTags();
      const glide = this.glide(to, clamp(Math.abs(to - this.r) * 4, 0.5, 1.6));
      // if the reader takes hold of B the glide stops by itself (their grip bumps _glide)
      await glide;
      if (this.live && tok === this._act) await wait(0.25);     // let the field lines redraw
      return true;
    }
    if (name === 'chargeB') { this._opt('qb', clamp(Math.round(Number(value)) || 0, 0, QB.length - 1)); await wait(0.35); return true; }
    if (name === 'flipA') { this.flipA(); await wait(0.35); return true; }
    return false;
  }

  clearTags() {
    if (!this.tags.length) return;
    for (const s of this.tags) {
      s.removeFromParent();
      this.fades = this.fades.filter((f) => f.mat !== s.material);
      s.material.map?.dispose(); s.material.dispose();
    }
    this.tags.length = 0;
  }

  pin(r, F) {
    this.tags.push(this.text(`${Math.round(r * 100)} cm: ${sig(F, 2)} N`, [XA + S * r, 0.12, 0.2], { h: 0.058, weight: 700, color: ACCENT }));
  }

  /** The tutor's counter-experiment: read the force, double the gap, read it again. */
  async stage(key) {
    if (key !== 'double-distance' || this._staging) return;
    this._staging = true;
    try {
      for (let i = 0; i < 100 && !this.live && !this._gone; i++) await wait(0.05);
      const run = ++this._run;
      const ok = () => this.live && run === this._run;
      if (!ok()) return;
      this.clearTags();
      let r1 = this.r;
      if (r1 > 0.3 || r1 < 0.2) { await this.glide(0.25, 0.8); r1 = 0.25; }
      if (!ok()) return;
      await wait(0.3);
      if (!ok()) return;
      this.pin(r1, this.F);
      await wait(0.9);
      if (!ok()) return;
      await this.glide(2 * r1, 1.7);
      if (!ok()) return;
      this.pin(2 * r1, this.F);
      this.tags.push(this.text('twice the gap, a quarter of the force', [XA + S * r1 * 1.5, 0.045, 0.32], { h: 0.052, weight: 600, color: ACCENT }));
      this.quarter = true;
      this.notesChanged();
      await wait(0.5);
      if (!ok()) return;
      this.rests.length = 0;
      this.ran('double-distance');
    } finally {
      this._staging = false;
    }
  }

  notes() {
    const out = [
      `q1 = ${chargeText(this.qa)}`,
      `q2 = ${chargeText(this.qb)}`,
      `r = ${this.r.toFixed(2)} m`,
      'F = k q1 q2/r²',
      `   = ${sig(this.F, 2)} N`,
      this.qa * this.qb < 0 ? 'they attract' : 'they repel',
    ];
    if (this.quarter) out.push('r ×2: F ÷4');
    return out;
  }
}

export default {
  id: 'charges',
  title: "Coulomb's law and field lines",
  intro: [
    'Charges push and pull across empty space. The force is fierce up close and fades fast with distance.',
    'Mark the push a small positive charge would feel at every point, and you have drawn the electric field.',
  ],
  equation: ['F = k ', { frac: [[{ sub: ['q', '1'] }, ' ', { sub: ['q', '2'] }], { sup: ['r', '2'] }] }],
  eqWords: 'force = k × charge 1 × charge 2 ÷ distance²',
  eqUnits: 'k = 9 × 10⁹ N m² C⁻²  ·  q in coulombs  ·  r in metres',
  terms: [
    ["Coulomb's law", 'point charges attract or repel with a force that falls as 1/r².'],
    ['Electric field', 'the force on each coulomb of positive charge placed at a point: E = F/q.'],
    ['Field line', 'its tangent is the force direction on a positive charge; lines never cross.'],
  ],
  challenge: 'Make both spheres positive, then park the test charge where it feels no force.',
  legend: ['sphere A, clamped', 'sphere B, slides', 'test charge, +1 nC', 'field line', 'centimetre scale'],
  caption: 'Pink beads run the way a positive charge is pushed: out of plus, into minus. Orange: the forces on the spheres, always equal. Blue: the push on the test charge.',
  instruction: 'Drag B (2) or the test charge (3). Tap a sphere to flip it.',
  options: [{ id: 'qb', label: 'Sphere B', choices: ['−2 μC', '+2 μC', '+4 μC'], value: 0 }],
  Figure: ChargesFigure,
};
