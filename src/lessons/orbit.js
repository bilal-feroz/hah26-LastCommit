// Class XI, Chapter 7: Gravitation.
// Newton's cannon on a desk globe. Fire sideways from a mountain top: too slow and the shot falls
// back to the ground, 7.9 km/s and it keeps falling without ever landing, 11.2 km/s and it never comes home.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, cyl, ball, lathe, rbox, Arrow, decal, wordCanvas } from '../engine/parts.js';
import { COLORS } from '../engine/ink.js';
import { SERIF } from '../engine/type.js';
import { clamp, lerp, rad, wait, tween, ease, smoothstep, TAU } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const PLATE = 0.034;
const GX = -0.22, GY = 0.34, GZ = -0.12;    // centre of the globe; orbits lie in the level plane through it
const RG = 0.21;                             // radius of the globe
const R0 = 0.27;                             // launch radius: the mountain top
const R_HIT = RG + 0.004;                    // a shot that comes this close has hit the ground
const R_GONE = 1.3;                          // an escaping shot is let go out here
const VC = 7.9;                              // km/s: circular speed at the launch radius
const T_CIRC = 4.5;                          // seconds on screen for one circular orbit
const VU = (TAU * R0) / T_CIRC;              // figure units per second that stand for 7.9 km/s
const GM = VU * VU * R0;
const H = 1 / 240;                           // integration step (leapfrog)
const STROBE = T_CIRC / 16;                  // time between ink dots
const WARP_R = 0.9;                          // farther out than this the clock is sped up
const SPEEDS = [6, 7.9, 9.5, 11.2];
const V_MIN = 4, V_MAX = 12;
const ZS = 0.215;                            // the lever's rail runs along x at this z
const XS0 = -0.42, XS1 = 0.42;
const T_SURFACE = (TAU * 6400) / VC / 60;    // minutes round an Earth of radius 6400 km at 7.9 km/s: about 85
const MAXPTS = 420, MAXDOTS = 96, SAMPLE = 0.011;
const V_ARROW = 0.12, G_ARROW = 0.11;        // arrow lengths at 7.9 km/s and at the launch radius

const xOf = (v) => XS0 + ((XS1 - XS0) * (v - V_MIN)) / (V_MAX - V_MIN);
const vOf = (x) => V_MIN + ((V_MAX - V_MIN) * (x - XS0)) / (XS1 - XS0);

function circle(fn, n = 48) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(fn((i / n) * TAU));
  return pts;
}

/** What a shot fired level from the mountain top will do, from its launch speed alone. */
function orbitOf(v) {
  const lam = (v / VC) ** 2;                             // (v / circular speed) squared
  const bound = lam < 2;
  const far = bound ? (R0 * lam) / (2 - lam) : Infinity;  // distance of the turning point opposite the cannon
  const falls = lam < 1 && far < R_HIT;
  const kind = !bound ? 'escape' : falls ? 'fall' : Math.abs(v - VC) < 0.051 ? 'circle' : 'ellipse';
  const a = bound ? (R0 + far) / 2 : Infinity;            // semi-major axis
  return { lam, bound, far, falls, kind, e: Math.abs(lam - 1), a, period: bound ? T_CIRC * (a / R0) ** 1.5 : Infinity };
}

class OrbitFigure extends Figure {
  build() {
    this.focus = pose([-0.04, 0.24, -0.02], 2.7, -0.18, 0.84);
    this.widePose = pose([0.1, 0.2, 0.0], 4.5, -0.1, 0.9);
    this.options.speed = 1;
    this.speed = SPEEDS[1];
    this.shot = null;
    this.fired = false;
    this.ghosts = [];
    this.pts = [];
    this.pool = [];
    this.markAt = 0;
    this._p = V(0, 0, 0); this._v = V(0, 0, 0); this._g = V(0, 0, 0);
    this._m = new THREE.Matrix4();
    this._ff = false;

    plate(this, 1.26, 0.7);

    // the stand: a turned pedestal whose cup holds the globe
    this.ink(lathe([[0.13, 0], [0.13, 0.014], [0.105, 0.025], [0.058, 0.036], [0.034, 0.052], [0.03, 0.07], [0.036, 0.084], [0.058, 0.096], [0.078, 0.118]], 36),
      { at: [GX, PLATE, GZ], side: THREE.DoubleSide });
    this.ink(ball(RG, 44), { at: [GX, GY, GZ] });
    this.ink(cyl(0.012, 0.034, 12), { at: [GX, GY + RG + 0.012, GZ] });
    this.ink(ball(0.015, 14), { at: [GX, GY + RG + 0.034, GZ] });

    // the mountain, far too tall, pointing out of the equator on the left; its top is the launch point
    const peak = cyl(0.09, 0.09, 22, 0.024);
    peak.rotateZ(Math.PI / 2);                 // the narrow end now points along -x
    this.ink(peak, { at: [GX - 0.215, GY, GZ] });

    // the cannon lies along z: it fires level, toward the reader
    this.cannon = new THREE.Group();
    this.cannon.position.set(GX - R0, GY, GZ);
    this.parts.add(this.cannon);
    const barrel = cyl(0.021, 0.09, 16, 0.016);
    barrel.rotateX(Math.PI / 2);               // muzzle (the narrow end) toward +z
    barrel.translate(0, 0, -0.012);
    this.barrel = this.ink(barrel, { parent: this.cannon });
    this.ink(ball(0.015, 12), { parent: this.cannon, at: [0, 0, -0.064] });

    // launch-speed lever on its rail along the front of the plate
    this.ink(rbox(0.92, 0.02, 0.05, 0.006), { at: [0, PLATE + 0.01, ZS] });
    this.lever = new THREE.Group();
    this.lever.position.set(xOf(this.speed), PLATE + 0.012, ZS);
    this.parts.add(this.lever);
    this.ink(rbox(0.07, 0.036, 0.076, 0.008), { parent: this.lever, at: [0, 0.018, 0] });
    this.ink(cyl(0.013, 0.08, 12), { parent: this.lever, at: [0, 0.076, 0] });
    this.grip = this.ink(ball(0.028, 18), { parent: this.lever, at: [0, 0.132, 0] });

    // the scale in front of the rail: ticks, numbers, and two speeds pencilled in underneath
    const yS = PLATE + 0.001, zT = ZS + 0.041;
    for (let v = V_MIN; v <= V_MAX; v++) {
      const x = xOf(v), big = v % 2 === 0;
      this.line([V(x, yS, zT), V(x, yS, zT + (big ? 0.022 : 0.014))], { width: big ? 1.4 : 1, opacity: 0.8 });
      if (big) {
        const c = wordCanvas(String(v), { family: SERIF, weight: 600, size: 72 });
        decal(this, c, (0.034 * c.width) / c.height, 0.034, { at: [x, yS, zT + 0.041] });
      }
    }
    const unit = wordCanvas('km/s', { family: SERIF, weight: 500, italic: true, size: 64 });
    decal(this, unit, (0.032 * unit.width) / unit.height, 0.032, { at: [0.545, yS, zT + 0.041] });
    for (const [v, word, lean] of [[VC, 'orbit', -0.026], [11.2, 'escape', 0]]) {
      const x = xOf(v);
      this.line([V(x, yS, zT + 0.002), V(x + lean, yS, zT + 0.058)], { width: 1.5, color: 0x2c3f66, opacity: 0.9 });
      const c = wordCanvas(word, { size: 84, color: '#2c3f66' });
      decal(this, c, (0.034 * c.width) / c.height, 0.034, { at: [x + lean, yS, zT + 0.075] });
    }

    // pen lines on the globe so it reads as a globe: three parallels and four meridians
    const R1 = RG * 1.012;
    for (const lat of [-40, 0, 40]) {
      const c = Math.cos(rad(lat)) * R1, y = Math.sin(rad(lat)) * R1;
      this.line(circle((a) => V(GX + c * Math.cos(a), GY + y, GZ + c * Math.sin(a))), { width: lat === 0 ? 1.3 : 1, opacity: 0.5 });
    }
    for (const lon of [0, 45, 90, 135]) {
      const cx = Math.cos(rad(lon)), cz = Math.sin(rad(lon));
      this.line(circle((a) => V(GX + R1 * Math.cos(a) * cx, GY + R1 * Math.sin(a), GZ + R1 * Math.cos(a) * cz)), { width: 1, opacity: 0.42 });
    }
    // the circle a perfect orbit would follow
    this.line(circle((a) => V(GX + R0 * Math.cos(a), GY, GZ + R0 * Math.sin(a)), 72), { dashed: true, dash: 0.012, gap: 0.014, width: 1, opacity: 0.4 });

    // the shot, its trail, its velocity and the pull on it, and the strobe dots
    this.sat = this.ink(ball(0.017, 18), { at: [GX - R0, GY, GZ + 0.045] });
    this.path = this.trail(MAXPTS, { color: COLORS.kinetic, glow: 2.6, width: 3 });
    this.pathFade = this.fades[this.fades.length - 1];
    this.vel = new Arrow(this, COLORS.kinetic, { width: 0.0055, head: 0.022 });
    this.pull = new Arrow(this, COLORS.warm, { width: 0.0055, head: 0.02 });
    this.vel.group.visible = false;
    this.pull.group.visible = false;
    this.pull.shaft.renderOrder = this.pull.tip.renderOrder = 6;
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0 }), MAXDOTS);
    this.dots.count = 0; this.dots.frustumCulled = false;
    this.overlay.add(this.dots);
    this.fades.push({ mat: this.dots.material, base: 0.85 });
    this.marks = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0 }));
      m.visible = false;
      this.overlay.add(m);
      this.fades.push({ mat: m.material, base: 0.9 });
      this.marks.push(m);
    }

    const hidden = (str, at, o) => { const s = this.text(str, at, { ...o, opacity: 0 }); return [s, this.fades[this.fades.length - 1]]; };
    this.speedText = this.text(`${this.speed.toFixed(1)} km/s`, [0, 0, 0], { h: 0.066, weight: 700 });
    [this.outText, this.outFade] = hidden('escaped', [0, 0, 0], { h: 0.085, weight: 700, color: '#a23b2a' });
    [this.ffText, this.ffFade] = hidden('fast forward', [0.4, 0.52, -0.22], { h: 0.058, weight: 600 });
    [this.vTag, this.vFade] = hidden('v', [0, 0, 0], { h: 0.062, weight: 700, color: '#0a7f93' });
    [this.gTag, this.gFade] = hidden('g', [0, 0, 0], { h: 0.062, weight: 700, color: '#c05a10' });

    this.callout(1, [GX + 0.108, GY + 0.154, GZ + 0.103], [0.2, 0.08, 0.04]);
    this.callout(2, [GX - 0.2, GY + 0.066, GZ + 0.03], [-0.11, 0.16, -0.03]);
    this.callout(3, [GX - R0 - 0.004, GY + 0.02, GZ - 0.03], [-0.13, -0.06, -0.06]);
    this.callout(4, [XS0 - 0.03, PLATE + 0.022, ZS], [-0.1, 0.13, 0.05]);

    // touch: slide the lever to set the speed, tap the cannon to fire
    const grab = this.handle(this.lever, 0.075, [0, 0.09, 0]);
    this.drag(grab, {
      plane: 'xz', hint: 0.06, hintOn: this.grip,
      onStart: () => { this._act = (this._act || 0) + 1; this._leverX0 = this.lever.position.x; },   // the reader has the lever: the book lets go
      onMove: (p, p0) => { this.setSpeed(vOf((this._leverX0 ?? this.lever.position.x) + (p.x - p0.x))); },
    });
    const trig = this.handle(this.cannon, 0.07, [-0.02, 0, -0.01]);
    this.tap(trig, () => this.fire('hand'), { hint: 0.06, hintOn: this.barrel });

    this.setSpeed(this.speed);
  }

  primary() { this.fire('hand'); }

  setSpeed(v) {
    v = clamp(Math.round((Number.isFinite(v) ? v : this.speed) * 10) / 10, V_MIN, V_MAX);
    this.speed = v;
    const x = xOf(v);
    this.lever.position.x = x;
    this.speedText.position.set(x + (x > 0.3 ? -0.14 : 0.14), PLATE + 0.15, ZS + 0.01);
    this.speedText.set(`${v.toFixed(1)} km/s`);
    this.notesChanged();
  }

  setOption(id, i) {
    super.setOption(id, i);
    if (id === 'speed' && SPEEDS[i] !== undefined) this.setSpeed(SPEEDS[i]);
  }

  show(fade, on) { fade.base = on ? 1 : 0; fade.mat.opacity = fade.base * this._ov; }

  /**
   * source is 'hand' (the reader), 'tutor' (a staged experiment), 'auto' (the shot that greets you)
   * or 'book' (fired at the tutor's command: a demonstration, never the reader's experiment).
   */
  fire(source = 'hand', speed = this.speed) {
    if (!this.live) return;
    if (source === 'hand') this._hand = true;
    const old = this.shot;
    if (old && !old.over && this.pts.length > 8) this.ghost(old);
    const o = orbitOf(speed);
    this.shot = { ...o, v0: speed, source, x: -R0, z: 0, vx: 0, vz: (speed / VC) * VU, t: 0, swept: 0, turned: false, nextDot: 0, over: false, how: null };
    this.fired = true;
    this.dots.count = 0;
    this.sat.visible = true;
    this.show(this.outFade, false);
    this.pathFade.base = 1; this.path.material.opacity = this._ov;
    this.wide = !o.bound || o.far > 0.85 ? this.widePose : null;
    this.cannon.position.z = GZ - 0.022;      // recoil
    while (this.pts.length) this.pool.push(this.pts.pop());
    this.addPoint(); this.addPoint();
    this.env.sound?.('launch');
    this.notesChanged();
  }

  addPoint() {
    const s = this.shot, p = this.pool.pop() || V(0, 0, 0);
    p.set(GX + s.x, GY, GZ + s.z);
    p.t = s.t;
    this.pts.push(p);
  }

  /** One leapfrog step of a body falling toward the centre of the globe. */
  step(s, h) {
    let r2 = s.x * s.x + s.z * s.z;
    let k = -GM / (r2 * Math.sqrt(r2));
    s.vx += k * s.x * h * 0.5; s.vz += k * s.z * h * 0.5;
    const nx = s.x + s.vx * h, nz = s.z + s.vz * h;
    s.swept += Math.atan2(s.x * nz - s.z * nx, s.x * nx + s.z * nz);
    s.x = nx; s.z = nz;
    r2 = nx * nx + nz * nz;
    const r = Math.sqrt(r2);
    k = -GM / (r2 * r);
    s.vx += k * nx * h * 0.5; s.vz += k * nz * h * 0.5;
    s.t += h;
    if (!Number.isFinite(r + s.vx + s.vz) || r < 1e-4) return this.lost(s);
    if (r <= R_HIT) return this.hitGround(s, r);
    if (!s.bound && r >= R_GONE) return this.leftForGood(s, r);
    if (!s.turned) {
      // equal times between dots: they spread out close in and bunch up far out
      if (s.t >= s.nextDot) {
        if (r < 1.05 && this.dots.count < MAXDOTS) {
          this._m.makeTranslation(GX + s.x, GY, GZ + s.z);
          this.dots.setMatrixAt(this.dots.count++, this._m);
          this.dots.instanceMatrix.needsUpdate = true;
        }
        s.nextDot += STROBE;
      }
      if (Math.abs(s.swept) >= TAU) this.cameRound(s);
    }
    return undefined;
  }

  /** All the way round without touching the ground: an orbit. */
  cameRound(s) {
    s.turned = true;
    if (s.source === 'auto') return;          // the greeting shot is nobody's experiment
    this.env.sound?.('chime');
    if (s.source === 'book') return;          // nor is one the book fired when it was asked to show something
    this.ran('circular');
    if (s.source === 'hand' && Math.abs(s.v0 - VC) <= 0.12) this.done();
  }

  hitGround(s, r) {
    const ux = s.x / r, uz = s.z / r;
    s.over = true; s.how = 'crash';
    s.x = ux * (RG + 0.012); s.z = uz * (RG + 0.012);
    this.sat.position.set(GX + s.x, GY, GZ + s.z);
    const m = this.marks[this.markAt++ % this.marks.length];
    m.position.set(GX + ux * (RG + 0.003), GY, GZ + uz * (RG + 0.003));
    m.visible = true;
    const head = this.pts[this.pts.length - 1];
    if (head) head.set(GX + s.x, GY, GZ + s.z);
    this.ghost(s);
    this.wide = null;
    this.env.sound?.('land');
    this.notesChanged();
  }

  leftForGood(s, r) {
    s.over = true; s.how = 'gone';
    this.sat.visible = false;
    this.outText.position.set(clamp(GX + (s.x / r) * 0.5, -0.5, 0.5), GY + 0.07, clamp(GZ + (s.z / r) * 0.5, -0.3, 0.28));
    this.show(this.outFade, true);
    this.ghost(s);
    this.wide = null;
    this.notesChanged();
  }

  lost(s) {
    s.over = true; s.how = 'lost';
    this.sat.visible = false;
    this.path.setPoints(this.pts, 0);
    this.wide = null;
  }

  /** A finished flight stays on the page as a dashed ink curve, like the family of paths Newton drew. */
  ghost(s) {
    const src = this.pts, stride = Math.max(1, Math.ceil(src.length / 160));
    let best = [], run = [];
    for (let i = 0; i < src.length; i += stride) {
      const p = src[i];
      if (Math.hypot(p.x - GX, p.z - GZ) < 1.0) run.push(p);
      else { if (run.length > best.length) best = run; run = []; }
    }
    if (run.length > best.length) best = run;
    // one curve per launch speed (the fuller one wins); the circle is already drawn as the dashed guide
    const twin = this.ghosts.findIndex((g) => g.userData.v0 === s.v0);
    const fuller = twin < 0 || best.length > this.ghosts[twin].userData.n;
    if (best.length > 3 && s.kind !== 'circle' && fuller) {
      if (twin >= 0) this.erase(this.ghosts.splice(twin, 1)[0]);
      const g = this.line(best.map((p) => p.clone()), { dashed: true, dash: 0.014, gap: 0.013, width: 1.15, opacity: 0.5 });
      g.userData.v0 = s.v0; g.userData.n = best.length;
      this.ghosts.push(g);
      if (this.ghosts.length > 4) this.erase(this.ghosts.shift());
    }
    this.path.setPoints(src, 0);
  }

  erase(line) { line.removeFromParent(); line.geometry.dispose(); line.material.dispose(); }

  onLive() {
    wait(0.4).then(() => { if (this.live && !this.fired && !this._byBook) this.fire('auto', VC); });
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    const s = this.shot;
    const last = !s || s.how === 'lost' ? 'none' : s.how === 'crash' ? 'hit the ground' : s.how === 'gone' ? 'escaped' : s.turned ? 'orbiting' : 'in flight';
    return { speed_km_s: this.speed, last_shot: last, last_shot_speed_km_s: last === 'none' ? null : s.v0 };
  }

  /**
   * One command from the tutor: 'speed' (km/s) or 'fire'. Resolves when it has been carried out; a shot
   * is followed until it lands, escapes or comes once round, for six seconds at most.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    this._byBook = true;                                   // also calls off the greeting shot
    const tok = (this._act = (this._act || 0) + 1);
    const mine = () => this.live && tok === this._act;
    if (name === 'speed') {
      const from = this.speed, to = clamp(Math.round((Number(value) || VC) * 10) / 10, V_MIN, V_MAX);
      await tween(0.6, (k) => { if (mine()) this.setSpeed(lerp(from, to, k)); }, ease.inOut);
      if (!mine()) return true;
      this.setSpeed(to);
      const i = SPEEDS.findIndex((v) => Math.abs(v - to) < 0.051);
      if (i >= 0) this._opt('speed', i);                   // one of the four printed speeds: ring it on the page too
      return true;
    }
    if (name === 'fire') {
      this.fire('book');
      const s = this.shot;
      for (let t = 0; t < 6 && mine() && this.shot === s && !s.over && !s.turned; t += 0.05) await wait(0.05);
      return true;
    }
    return false;
  }

  /** "At 7.9 kilometres a second...": make sure the circular shot is in the air while it is explained. */
  cue(name) {
    if (name === 'orbit' && !this._hand && (!this.shot || this.shot.over)) this.fire('auto', VC);
  }

  idle() {
    this.vel.group.visible = false;
    this.pull.group.visible = false;
    this.vTag.visible = false;
    this.gTag.visible = false;
    if (this._ff) { this._ff = false; this.show(this.ffFade, false); }
  }

  update(dt) {
    this.cannon.position.z += (GZ - this.cannon.position.z) * Math.min(1, dt * 7);
    const s = this.shot;
    if (!s || s.over) { this.idle(); return; }

    // far from the page nothing happens quickly, so the clock runs faster there
    const far = Math.hypot(s.x, s.z);
    const warp = far > WARP_R ? Math.min(400, (far / WARP_R) ** 2) : 1;
    const n = clamp(Math.ceil(dt / H), 1, 14);
    const h = (dt * warp) / n;
    for (let i = 0; i < n && !s.over; i++) this.step(s, h);
    if (s.over) { this.idle(); return; }
    if (this._ff !== warp > 1.4) { this._ff = warp > 1.4; this.show(this.ffFade, this._ff); }

    const r = Math.hypot(s.x, s.z);
    const p = this._p.set(GX + s.x, GY, GZ + s.z);
    this.sat.position.copy(p);

    // the trail: one moving head, a new sample every centimetre or so, and never more than one revolution
    const head = this.pts[this.pts.length - 1], prev = this.pts[this.pts.length - 2];
    head.copy(p); head.t = s.t;
    if (head.distanceToSquared(prev) > SAMPLE * SAMPLE) this.addPoint();
    const keep = s.bound && !s.falls ? s.period : Infinity;
    while (this.pts.length > 3 && (this.pts.length > MAXPTS || s.t - this.pts[0].t > keep)) this.pool.push(this.pts.shift());
    this.path.setPoints(this.pts);
    if (!s.bound) this.path.material.opacity = this._ov * (1 - smoothstep(0.85, R_GONE, r));

    // velocity along the path; gravity always toward the centre, weaker with the square of the distance
    const v = this._v.set(s.vx, 0, s.vz).multiplyScalar(V_ARROW / VU);
    this.vel.set(p, v);
    const g = this._g.set(-s.x / r, 0, -s.z / r).multiplyScalar(G_ARROW * (R0 / r) ** 2);
    this.pull.set(p, g);
    // near the globe the arrow would bury its head in the ground: draw it over the globe, except behind it
    this.pull.shaft.material.depthTest = s.z < -0.6 * r;
    this.vTag.visible = this.vel.group.visible;
    this.gTag.visible = this.pull.group.visible;
    if (!this.vFade.base) { this.show(this.vFade, true); this.show(this.gFade, true); }
    this.vTag.position.copy(p).add(v); this.vTag.position.y += 0.045;
    this.gTag.position.copy(p).addScaledVector(g, 0.6); this.gTag.position.y += 0.05;
  }

  /** The tutor's counter-experiment: 7.9 km/s, and watch gravity pull it all the way round. */
  async stage(key) {
    if (key !== 'circular' || this._staging) return;
    this._staging = true;
    for (let i = 0; i < 120 && !this.live; i++) await wait(0.05);
    if (this.live) {
      this.env.setOption?.('speed', 1);
      this.setSpeed(VC);
      await wait(0.5);
      if (this.live) this.fire('tutor');
    }
    this._staging = false;
  }

  notes() {
    const s = this.shot, flying = !!s && !s.over;
    const v = flying ? s.v0 : this.speed;
    const o = flying ? s : orbitOf(v);
    const out = [`v = ${v.toFixed(1)} km/s`];
    if (o.kind === 'fall') out.push('falls back', 'needs 7.9 km/s');
    else if (o.kind === 'escape') out.push('path: escapes', 'never returns');
    else {
      const T = T_SURFACE * (o.a / R0) ** 1.5;      // Kepler's third law, scaled from the 85 minute orbit
      out.push(`path: ${o.kind}`, `e = ${o.e.toFixed(2)}`, T < 100 ? `T = ${Math.round(T)} min` : T < 6000 ? `T = ${(T / 60).toFixed(1)} h` : `T = ${Math.round(T / 1440)} days`);
    }
    if (flying) {
      const r = Math.hypot(s.x, s.z), now = (Math.hypot(s.vx, s.vz) / VU) * VC;
      out.push(`now ${now.toFixed(1)} km/s`, `r = ${(r / R0).toFixed(1)} R`, `g here = ${Math.round(100 * (R0 / r) ** 2)}%`);
    } else if (s && s.v0 === v) {
      if (s.how === 'crash') out.push('hit the ground');
      if (s.how === 'gone') out.push('gone for good');
    }
    return out;
  }
}

export default {
  id: 'orbit',
  title: 'Satellites and escape',
  intro: [
    'Fire a cannonball sideways from a mountain top. The faster it leaves, the farther round the Earth it lands.',
    'Fast enough, and the ground curves away as quickly as the ball falls. It never lands: it is in orbit.',
  ],
  equation: ['v = ', { sqrt: { frac: ['GM', 'r'] } }],
  eqWords: 'orbital speed = √(G × mass of the Earth ÷ orbit radius)',
  eqUnits: 'near the surface v ≈ 7.9 km/s  ·  escape speed = √2 × v ≈ 11.2 km/s',
  terms: [
    ['Orbital speed', 'the one sideways speed that keeps a satellite circling at a given height.'],
    ['Escape speed', 'the least launch speed that never falls back: √2 times orbital speed.'],
    ['Weightlessness', 'free fall, not zero gravity: at 400 km g is still about 90% of 9.8 m/s².'],
  ],
  challenge: 'Put the shot into a perfectly circular orbit and let it come all the way round.',
  legend: ['the Earth', 'mountain', 'cannon', 'launch-speed lever'],
  caption: "Newton's cannon. Blue is velocity, orange is gravity's pull; ink dots mark equal times. Mountain and orbit height are not to scale; far from the Earth the film runs faster.",
  instruction: 'Slide the lever (4) to set the speed. Tap the cannon (3).',
  options: [{ id: 'speed', label: 'Launch speed', choices: ['6', '7.9', '9.5', '11.2 km/s'], value: 1 }],
  Figure: OrbitFigure,
};
