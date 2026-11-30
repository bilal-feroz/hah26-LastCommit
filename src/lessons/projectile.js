// Class XI, Chapter 3: Motion in a Plane.
// A spring launcher on a range. Aim it, fire it, and watch two independent motions draw a parabola.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box, cyl, ball, lathe, rbox, Arrow, decal, wordCanvas } from '../engine/parts.js';
import { COLORS } from '../engine/ink.js';
import { SERIF } from '../engine/type.js';
import { clamp, lerp, rad, deg, sig, wait, tween, ease } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const G = 9.8;
const S = 0.4;                 // figure units per metre
const X0 = -0.47;              // launch point
const TOP = 0.084;             // height of the landing tray: launch and landing are level
const PLATE = 0.034;
const TRAY_END = 0.6;
const SPEEDS = [3, 4, 5];
const CUP = 1.2;               // metres from the launcher
const SLOW = 1 / 3;
const STROBE = 0.05;           // seconds between ink dots
const BALL = 0.022;            // ball radius
const Y0 = TOP + BALL;         // height of the ball's centre at launch, and again when it lands on the tray

class ProjectileFigure extends Figure {
  build() {
    this.focus = pose([0.03, 0.2, 0.0], 2.75, -0.2, 0.5);
    this.angle = rad(45);
    this.options.speed = 1;
    this.shots = [];
    this.flight = null;
    this.sunk = { low: false, high: false };
    this.last = null;

    plate(this, 1.26, 0.62);
    this.ink(box(TRAY_END + 0.42, TOP - PLATE, 0.22), { at: [(TRAY_END - 0.42) / 2, (TOP + PLATE) / 2, 0] });

    // launcher: two cheeks carrying a barrel that pivots at tray height
    for (const z of [-0.05, 0.05]) this.ink(rbox(0.11, Y0 - PLATE + 0.05, 0.02, 0.005), { at: [X0, PLATE + (Y0 - PLATE + 0.05) / 2, z] });
    this.barrel = new THREE.Group();
    this.barrel.position.set(X0, Y0, 0);
    this.parts.add(this.barrel);
    const tubeGeo = cyl(0.031, 0.21, 28);
    tubeGeo.rotateZ(-Math.PI / 2); tubeGeo.translate(0.062, 0, 0);
    this.tube = this.ink(tubeGeo, { parent: this.barrel });
    const collar = cyl(0.037, 0.026, 28); collar.rotateZ(-Math.PI / 2); collar.translate(0.156, 0, 0);
    this.ink(collar, { parent: this.barrel });
    const rod = cyl(0.008, 0.08, 10); rod.rotateZ(-Math.PI / 2); rod.translate(-0.08, 0, 0);
    this.ink(rod, { parent: this.barrel });
    this.knob = this.ink(ball(0.024, 20), { parent: this.barrel, at: [-0.125, 0, 0] });

    // protractor: a quarter disc standing behind the barrel
    const pro = new THREE.CylinderGeometry(0.26, 0.26, 0.008, 48, 1, false, Math.PI / 2, Math.PI / 2);
    pro.rotateX(Math.PI / 2);
    this.ink(pro, { at: [X0, Y0, -0.072], cast: false });
    for (let a = 0; a <= 90; a += 5) {
      const big = a % 15 === 0, r0 = big ? 0.215 : 0.236, c = Math.cos(rad(a)), s = Math.sin(rad(a));
      this.line([V(X0 + c * r0, Y0 + s * r0, -0.067), V(X0 + c * 0.257, Y0 + s * 0.257, -0.067)], { width: big ? 1.6 : 1, opacity: 0.85 });
    }
    for (const a of [30, 45, 60]) this.text(`${a}°`, [X0 + Math.cos(rad(a)) * 0.3, Y0 + Math.sin(rad(a)) * 0.3, -0.067], { h: 0.046, family: SERIF, weight: 600, color: '#1c2433' });

    // the cup, sunk into the tray 1.2 m down range
    this.cupX = X0 + CUP * S;
    this.ink(lathe([[0.04, 0], [0.054, 0], [0.054, 0.034], [0.044, 0.034], [0.044, 0.01], [0, 0.01]], 32), { at: [this.cupX, TOP, 0] });
    this.cupGlow = this.glow(new THREE.CylinderGeometry(0.042, 0.042, 0.004, 28), COLORS.gold, 3.2, { at: [this.cupX, TOP + 0.014, 0] });
    this.cupGlow.visible = false;

    // metre scale along the front of the tray
    for (let d = 0; d <= 25; d++) {
      const x = X0 + d * 0.1 * S, big = d % 5 === 0;
      if (x > TRAY_END) break;
      this.line([V(x, TOP + 0.001, 0.109), V(x, TOP + 0.001, 0.109 - (big ? 0.034 : 0.017))], { width: big ? 1.4 : 1, opacity: 0.8 });
      if (big && d > 0) decal(this, wordCanvas(`${(d / 10).toFixed(1)}`, { family: SERIF, weight: 600, size: 72 }), 0.085, 0.044, { at: [x, PLATE + 0.001, 0.155] });
    }
    decal(this, wordCanvas('metres', { family: SERIF, weight: 500, italic: true, size: 64 }), 0.14, 0.043, { at: [TRAY_END - 0.06, PLATE + 0.001, 0.215] });

    // the ball, its trail, its two velocity components, and the strobe dots
    this.ball = this.ink(ball(BALL, 22), { at: [0, 0, 0] });
    this.path = this.trail(90, { color: COLORS.kinetic, glow: 2.6, width: 3 });
    this.vx = new Arrow(this, COLORS.kinetic, { width: 0.005, head: 0.022 });
    this.vy = new Arrow(this, COLORS.warm, { width: 0.005, head: 0.022 });
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0085, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0 }), 64);
    this.dots.count = 0; this.dots.frustumCulled = false;
    this.overlay.add(this.dots);
    this.fades.push({ mat: this.dots.material, base: 0.85 });
    this.angleText = this.text('45°', [X0 - 0.05, Y0 + 0.33, 0.03], { h: 0.1, weight: 700 });
    this.inText = this.text('in!', [this.cupX, TOP + 0.13, 0], { h: 0.1, weight: 700, color: '#a23b2a', opacity: 0 });
    this.inFade = this.fades[this.fades.length - 1];

    this.callout(1, [X0 - 0.02, TOP + 0.02, 0.06], [-0.07, 0.12, 0.2]);
    this.callout(2, [X0 + 0.2, TOP + 0.13, -0.067], [0.2, 0.2, -0.04]);
    this.callout(3, [this.cupX, TOP + 0.036, 0.04], [0.12, 0.16, 0.1]);
    this.callout(4, [X0 + 2.0 * S, TOP, 0.1], [0.1, 0.1, 0.15]);

    // touch: drag the barrel to aim, tap the launcher to fire
    const grip = this.handle(this.barrel, 0.09, [0.12, 0, 0]);
    this.drag(grip, {
      plane: 'xy', hint: 0.1,
      onStart: () => { this._act = (this._act || 0) + 1; },      // the reader has the barrel: the book lets go of it
      onMove: (p) => { this.setAngle(Math.atan2(p.y - Y0, p.x - X0)); },
      onTap: () => this.fire(),
    });
    const trig = this.handle(this.barrel, 0.06, [-0.11, 0, 0]);
    this.tap(trig, () => this.fire(), { hint: 0.05, hintOn: this.knob });
    this.setAngle(this.angle);
  }

  get u() { return SPEEDS[this.options.speed]; }

  primary() { this._showing = false; this.fire(); }

  /** While the voice explains the two arrows there is always a ball in the air to look at. */
  cue(name) { this._showing = name === 'watch'; this._gap = 0; }

  setAngle(a) {
    this.angle = clamp(a, rad(5), rad(85));
    this.barrel.rotation.z = this.angle;
    this.angleText.set(`${Math.round(deg(this.angle))}°`);
    if (!this.flight) this.restBall();
    this.notesChanged();
  }

  restBall() {
    this.ball.position.set(X0 + Math.cos(this.angle) * 0.17, Y0 + Math.sin(this.angle) * 0.17, 0);
  }

  setOption(id, i) { super.setOption(id, i); this.notesChanged(); }

  /** `book` marks a shot the book fires itself (narration, the tutor's commands): a demonstration, not the reader's try. */
  fire(book = false) {
    if (this.flight) return;
    const th = this.angle, u = this.u;
    this.env.sound?.('launch');
    this.flight = { t: 0, th, u, vx: u * Math.cos(th), vy: u * Math.sin(th), pts: [], nextDot: 0, landed: false, book: book === true };
    this.dots.count = 0;
    this.cupGlow.visible = false;
    this.inFade.base = 0; this.inFade.mat.opacity = 0;
    // recoil
    this.knob.position.x = -0.095;
  }

  onLive() {
    this.restBall();
    this._auto = wait(0.5).then(() => { if (this.live && !this.shots.length && !this._byBook) this.fire(); });
  }

  ground(x) {
    if (x >= X0 - 0.06 && x <= TRAY_END) return TOP;
    if (Math.abs(x) < 0.63) return PLATE;
    return -1;
  }

  update(dt) {
    this.knob.position.x += (-0.125 - this.knob.position.x) * Math.min(1, dt * 8);
    if (this._showing && !this.flight && !this._staging && (this._gap -= dt) <= 0) this.fire(true);
    const f = this.flight;
    if (!f) { this.vx.set(V(0, 0, 0), V(0, 0, 0)); this.vy.set(V(0, 0, 0), V(0, 0, 0)); return; }
    f.t += dt * SLOW;
    const x = X0 + S * f.vx * f.t;
    const y = Y0 + S * (f.vy * f.t - 0.5 * G * f.t * f.t);
    const vyNow = f.vy - G * f.t;
    const floor = this.ground(x);
    const m = new THREE.Matrix4();
    while (f.nextDot <= f.t && this.dots.count < 64) {
      const td = f.nextDot;
      m.makeTranslation(X0 + S * f.vx * td, Y0 + S * (f.vy * td - 0.5 * G * td * td), 0);
      this.dots.setMatrixAt(this.dots.count++, m);
      this.dots.instanceMatrix.needsUpdate = true;
      f.nextDot += STROBE;
    }
    if (vyNow < 0 && y <= floor + BALL) { this.land(f, x, floor); return; }
    if (y < -0.3) { this.flight = null; this.restBall(); return; }
    this.ball.position.set(x, y, 0);
    f.pts.push(V(x, y, 0));
    if (f.pts.length > 88) f.pts.splice(1, 1);
    this.path.setPoints(f.pts);
    // the two motions, drawn on the ball: sideways never changes, vertical does
    this.vx.set(this.ball.position, V(f.vx * 0.028, 0, 0));
    this.vy.set(this.ball.position, V(0, vyNow * 0.028, 0));
  }

  land(f, x, floor) {
    const level = floor === TOP;
    // on the level tray the landing point is known exactly; do not let the frame rate round it
    if (level) x = X0 + (S * f.vx * 2 * f.vy) / G;
    const R = (x - X0) / S;
    this.env.sound?.('land');
    this.ball.position.set(x, floor + BALL, 0);
    this.pulse([x, floor + 0.004, 0], { size: 0.13 });
    f.pts.push(V(x, floor + BALL, 0));
    // the flight becomes a dashed ink arc; only the last few stay on the page
    const ghost = this.line(f.pts.map((p) => p.clone()), { dashed: true, dash: 0.016, gap: 0.014, width: 1.2, opacity: 0.55 });
    const tag = this.text(`${Math.round(deg(f.th))}°`, [x, floor + 0.062, 0.02], { h: 0.058, weight: 600 });
    this.shots.push({ th: f.th, u: f.u, R, level, ghost, tag, book: f.book });
    if (this.shots.length > 4) {
      const old = this.shots.shift();
      old.ghost.removeFromParent(); old.tag.removeFromParent();
    }
    this.path.setPoints([], 0);
    this.last = { th: f.th, u: f.u, R, level };
    this.flight = null;
    this._gap = 0.75;
    this.notesChanged();

    const inCup = level && Math.abs(R - CUP) < 0.1;
    if (inCup) {
      this.ball.position.set(this.cupX, TOP + 0.026, 0);
      this.cupGlow.visible = true;
      this.pulse([this.cupX, TOP + 0.03, 0], { size: 0.26, color: '#c8961e', dur: 0.7 });
      this.inFade.base = 1; this.inFade.mat.opacity = 1;
      this.env.sound?.('chime');
      // the challenge is the reader's to win: a shot the book fired lands in the cup but does not count
      if (!f.book) {
        if (f.th < rad(45)) this.sunk.low = true; else this.sunk.high = true;
        if (this.sunk.low && this.sunk.high) this.done();
      }
    }
    // two shots at the same speed whose angles add to 90 degrees: the comparison the question asks about
    // (both must be the reader's own: the book's shots never pair with them)
    const twin = !f.book && this.shots.slice(0, -1).find((s) => !s.book && s.u === f.u && Math.abs(deg(s.th) + deg(f.th) - 90) < 3.5 && Math.abs(deg(s.th) - deg(f.th)) > 12);
    if (twin) this.ran('pair-30-60');
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    const last = this.last;
    return {
      angle_deg: Math.round(deg(this.angle)),
      speed_m_s: this.u,
      last_range_m: last ? Number(last.R.toFixed(2)) : null,
      last_angle_deg: last ? Math.round(deg(last.th)) : null,
      last_speed_m_s: last ? last.u : null,
    };
  }

  /**
   * One command from the tutor: 'aim' (degrees), 'speed' (0, 1 or 2) or 'fire'. Resolves when it has been
   * carried out. What the book does here is a demonstration: its shots are tagged, so they can neither
   * win the challenge nor count as the reader's own experiment.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    this._byBook = true;                                   // also calls off the greeting shot
    const tok = (this._act = (this._act || 0) + 1);
    const mine = () => this.live && tok === this._act;
    const landed = async () => { for (let t = 0; t < 6 && this.flight && mine(); t += 0.05) await wait(0.05); };
    if (name === 'aim') {
      const from = this.angle, to = rad(clamp(Number(value) || 45, 5, 85));
      await tween(0.5, (k) => { if (mine()) this.setAngle(lerp(from, to, k)); }, ease.inOut);
      return true;
    }
    if (name === 'speed') {
      this._opt('speed', clamp(Math.round(Number(value)) || 0, 0, SPEEDS.length - 1));
      await wait(0.3);
      return true;
    }
    if (name === 'fire') {
      await landed();                                      // one ball at a time
      if (!mine()) return true;
      this.fire(true);
      await landed();
      await wait(0.25);
      return true;
    }
    return false;
  }

  /** The tutor's counter-experiment: fire 30 degrees, then 60, and let them land together. */
  async stage(key) {
    if (key !== 'pair-30-60' || this._staging) return;
    this._staging = true;
    this._showing = false;
    const until = async () => { while (this.flight && this.live) await wait(0.05); };
    await until();
    this.env.setOption?.('speed', 1);
    this.setAngle(rad(30)); await wait(0.45); this.fire(); await until();
    await wait(0.35);
    this.setAngle(rad(60)); await wait(0.45); this.fire(); await until();
    this._staging = false;
  }

  notes() {
    const th = this.angle, u = this.u;
    const R = (u * u * Math.sin(2 * th)) / G, T = (2 * u * Math.sin(th)) / G, H = (u * Math.sin(th)) ** 2 / (2 * G);
    const out = [`θ = ${Math.round(deg(th))}°`, `u = ${u.toFixed(1)} m/s`, 'R = u² sin2θ/g', `   = ${sig(R)} m`, `T = ${sig(T, 2)} s`, `H = ${sig(H, 2)} m`];
    if (this.last?.level) out.push(`landed ${sig(this.last.R)} m`);
    return out;
  }
}

export default {
  id: 'projectile',
  title: 'Projectile motion',
  intro: [
    'Throw anything and it does two things at once: it drifts sideways at a steady speed, and it falls.',
    'Neither motion knows the other exists. Together they draw a parabola.',
  ],
  equation: ['R = ', { frac: [[{ sup: ['u', '2'] }, ' ', { rm: 'sin' }, ' 2θ'], 'g'] }],
  eqWords: 'range = speed² × sin(2 × launch angle) ÷ g',
  eqUnits: 'R in metres  ·  u in m/s  ·  g = 9.8 m/s²',
  terms: [
    ['Projectile', 'a body moving under gravity alone once it has left the launcher.'],
    ['Range', 'the horizontal distance covered before it lands at launch height.'],
    ['Time of flight', 'how long it stays up: T = 2u sin θ / g.'],
  ],
  challenge: 'Sink the ball in the cup twice: once with a low shot, once with a high one.',
  legend: ['spring launcher', 'protractor', 'cup, 1.2 m away', 'metre scale'],
  caption: 'One launcher, any angle. Flight is shown three times slower than real; the ink dots are 1/20 s apart. Blue is sideways velocity, orange is vertical.',
  instruction: 'Drag the barrel (1) to aim. Tap the launcher to fire.',
  options: [{ id: 'speed', label: 'Launch speed', choices: ['3 m/s', '4 m/s', '5 m/s'], value: 1 }],
  Figure: ProjectileFigure,
};
