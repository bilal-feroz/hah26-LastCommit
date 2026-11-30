// Class XII, Chapter 9: Ray Optics and Optical Instruments.
// An optical bench with a candle, a convex lens and a screen. Slide them, and the rays themselves
// show where the image is, how large it is, and what a card over half the lens really does.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box, rbox, cyl, lathe, torus, decal } from '../engine/parts.js';
import { COLORS } from '../engine/ink.js';
import { SERIF } from '../engine/type.js';
import { clamp, lerp, damp, smooth, smoothstep, tween, wait, ease } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const CM = 0.02;                 // figure units per centimetre
const F = 10;                    // focal length, cm
const LENS_X = -0.12;            // the lens never moves; every distance is measured from here
const AXIS = 0.31;               // height of the principal axis
const PLATE = 0.034;
const RAIL_H = 0.05, RAIL_D = 0.08, RAIL_TOP = 0.104;
const RIDER_TOP = 0.125;
const OBJ = 0.072;               // height of the flame above the axis: the object
const RL = 0.13;                 // radius of the lens
const SCR_HH = 0.185, SCR_HW = 0.135;      // half height and half width of the screen
const U_MIN = 4, U_MAX = 23, S_MIN = 3, S_MAX = 35;
const X_CARD = LENS_X - 0.04, Z_POST = -0.165;
const CARD_LO = AXIS + 0.012, CARD_HI = AXIS + 0.166;
const TIP_H = [0.108, OBJ, 0, -0.054, -0.108];   // where the five rays from the flame tip meet the lens
const BASE_H = [0.085, 0, -0.085];               // and the three from its base
const X_MIN = -0.62, X_MAX = 0.63, Y_MIN = RAIL_TOP + 0.004, Y_MAX = 0.58;
const FLAME = [[0, 0], [0.14, 0.06], [0.22, 0.2], [0.24, 0.33], [0.2, 0.5], [0.12, 0.72], [0.045, 0.9], [0, 1]];

/** The flame as a flat shape one unit tall: this is what lands on the screen. */
function flameShape() {
  const side = FLAME.map(([r, y]) => new THREE.Vector2(r, y));
  const loop = [...side, ...side.slice(1, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y)), side[0].clone()];
  return new THREE.ShapeGeometry(new THREE.Shape(new THREE.SplineCurve(loop).getPoints(48)));
}

/** A soft round patch of light, for an image that is out of focus. */
function softDisc() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The centimetre scale. Zero is at the lens and it counts outward both ways. */
function scaleCanvas(height, hang, numbers) {
  const c = document.createElement('canvas');
  c.width = 2400; c.height = height;
  const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = '#1c2433';
  g.font = `600 44px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const x0 = (LENS_X + 0.6) * 2000;
  for (let k = -24; k <= 36; k++) {
    const x = x0 + k * 40, a = Math.abs(k);
    const len = (a % 10 === 0 ? 0.46 : a % 5 === 0 ? 0.34 : 0.2) * (numbers ? 100 : height * 1.9);
    g.lineWidth = a % 5 === 0 ? 3.4 : 2.2;
    g.beginPath();
    if (hang) { g.moveTo(x, 0); g.lineTo(x, len); } else { g.moveTo(x, height); g.lineTo(x, height - len); }
    g.stroke();
    if (numbers && a % 10 === 0) g.fillText(String(a), x, height - 8);
  }
  return c;
}

const mark = (parent, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); return o; };

class LensFigure extends Figure {
  build() {
    this.focus = pose([0.03, 0.27, 0], 2.6, -0.4, 0.45);
    this.options.card = 0;
    this.u = 16;                 // object distance in cm (the notes give it its NCERT sign)
    this.s = 0;                  // screen distance in cm
    this.v = Infinity; this.m = 0;
    this.real = false; this.sharp = false;
    this.card = false; this.cardK = 0;
    this._p = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    this._open = TIP_H.map(() => true);

    plate(this, 1.26, 0.62);

    // the bench: a rail on two feet, with the scale on its front face and along its top edge
    this.ink(box(1.2, RAIL_H, RAIL_D), { at: [0, RAIL_TOP - RAIL_H / 2, 0] });
    for (const x of [-0.55, 0.55]) this.ink(rbox(0.07, RAIL_TOP - RAIL_H - PLATE, 0.16, 0.004), { at: [x, (PLATE + RAIL_TOP - RAIL_H) / 2, 0] });
    decal(this, scaleCanvas(100, true, true), 1.2, RAIL_H, { at: [0, RAIL_TOP - RAIL_H / 2, RAIL_D / 2 + 0.0008], rot: [0, 0, 0] });
    decal(this, scaleCanvas(60, false, false), 1.2, 0.03, { at: [0, RAIL_TOP + 0.0008, RAIL_D / 2 - 0.015] });

    // principal axis, with F and 2F marked on both sides of the lens
    this.line([V(-0.6, AXIS, 0), V(0.6, AXIS, 0)], { dashed: true, dash: 0.018, gap: 0.014, width: 1, opacity: 0.5 });
    for (const [k, name] of [[-2, '2F'], [-1, 'F'], [1, 'F'], [2, '2F']]) {
      const x = LENS_X + k * F * CM;
      this.line([V(x, AXIS - 0.013, 0), V(x, AXIS + 0.013, 0)], { width: 1.5, opacity: 0.85 });
      this.text(name, [x, AXIS - 0.045, 0], { h: 0.05, weight: 600 });
    }

    // the lens: fat glass in a ring, on a rider that stays put
    this.rider(this.parts, LENS_X);
    this.ink(cyl(0.012, 0.05, 14), { at: [LENS_X, RIDER_TOP + 0.025, 0] });
    const ring = torus(RL + 0.006, 0.011);
    ring.rotateY(Math.PI / 2);
    this.ink(ring, { at: [LENS_X, AXIS, 0] });
    const T = 0.03, E = 0.004, sag = T - E, Rs = (RL * RL + sag * sag) / (2 * sag), prof = [];
    const face = (r) => E + Math.sqrt(Rs * Rs - r * r) - (Rs - sag);
    for (let i = 0; i <= 14; i++) prof.push([(RL * i) / 14, face((RL * i) / 14)]);
    for (let i = 14; i >= 0; i--) prof.push([(RL * i) / 14, -face((RL * i) / 14)]);
    const lensGeo = lathe(prof, 40);
    lensGeo.rotateZ(-Math.PI / 2);                     // optical axis along the bench
    this.glass(lensGeo, { at: [LENS_X, AXIS, 0], rim: 0.84, body: 0.24 });

    // the candle: its flame is the object, base on the axis
    this.candle = new THREE.Group();
    this.parts.add(this.candle);
    this.rider(this.candle, 0);
    this.ink(lathe([[0, 0], [0.04, 0], [0.047, 0.011], [0.037, 0.013], [0, 0.013]], 24), { parent: this.candle, at: [0, RIDER_TOP, 0] });
    const waxTop = AXIS - 0.014, waxH = waxTop - RIDER_TOP - 0.01;
    this.ink(cyl(0.022, waxH, 20), { parent: this.candle, at: [0, waxTop - waxH / 2, 0] });
    this.line([V(0, waxTop, 0), V(0.002, AXIS + 0.004, 0)], { parent: this.candle, width: 1.8 });
    this.flame = this.glow(lathe(FLAME, 16), COLORS.warm, 3.2, { parent: this.candle, at: [0, AXIS, 0], mat: { depthWrite: false } });
    this.flame.scale.setScalar(OBJ);
    this.core = this.glow(lathe(FLAME, 12), COLORS.gold, 4.2, { parent: this.candle, at: [0, AXIS + 0.006, 0] });
    this.core.scale.setScalar(OBJ * 0.5);
    this.core.renderOrder = 1;

    // the screen: light lands on the side that faces the lens
    this.screen = new THREE.Group();
    this.parts.add(this.screen);
    this.rider(this.screen, 0);
    this.ink(box(0.012, SCR_HH * 2, SCR_HW * 2), { parent: this.screen, at: [0.006, AXIS, 0] });   // its lit face is at x = 0
    this.ink(cyl(0.012, SCR_HH * 2 - 0.03, 12), { parent: this.screen, at: [0.024, AXIS - 0.015, 0] });
    const lit = { depthWrite: false, side: THREE.DoubleSide };
    this.blob = this.glow(new THREE.PlaneGeometry(1, 1), COLORS.warm, 2.4, { parent: this.screen, at: [-0.001, AXIS, 0], rot: [0, -Math.PI / 2, 0], opacity: 0, mat: { ...lit, map: softDisc() } });
    this.blobFade = this.fades[this.fades.length - 1];
    this.image = this.glow(flameShape(), COLORS.warm, 3.4, { parent: this.screen, at: [-0.002, AXIS, 0], rot: [0, -Math.PI / 2, 0], opacity: 0, mat: lit });
    this.imageFade = this.fades[this.fades.length - 1];
    this.focusText = this.text('sharp', [0, 0.06, 0.115], { parent: this.screen, h: 0.062, weight: 700 });
    this.sizeText = this.text('same size!', [0, AXIS + SCR_HH + 0.05, 0], { parent: this.screen, h: 0.07, weight: 700, color: '#a23b2a', opacity: 0 });
    this.sizeFade = this.fades[this.fades.length - 1];

    // the card: swings across the top half of the lens on its own post behind the bench
    this.ink(cyl(0.045, 0.012, 20), { at: [X_CARD, PLATE + 0.006, Z_POST] });
    this.ink(cyl(0.012, CARD_HI + 0.012 - PLATE, 12), { at: [X_CARD, (CARD_HI + 0.012 + PLATE) / 2, Z_POST] });
    this.cardArm = new THREE.Group();
    this.cardArm.position.set(X_CARD, 0, Z_POST);
    this.parts.add(this.cardArm);
    this.cardMesh = this.ink(box(0.008, CARD_HI - CARD_LO, 0.31), { parent: this.cardArm, at: [0, (CARD_HI + CARD_LO) / 2, 0.167], tint: 0xf1e7d2 });

    // light: five rays from the tip of the flame, three from its base
    this.tipRays = TIP_H.map(() => this.trail(3, { color: COLORS.warm, glow: 2.6, width: 2.2 }));
    this.baseRays = BASE_H.map(() => this.trail(3, { color: COLORS.gold, glow: 2.2, width: 1.8 }));
    // when the candle is inside the focal length the rays never meet: trace them back in pencil
    this.backRays = TIP_H.map(() => {
      const l = this.line([V(0, 0, 0), V(0.01, 0, 0)], { dashed: true, dash: 0.014, gap: 0.012, width: 1.1, opacity: 0.6 });
      l.visible = false;
      return l;
    });
    this.ghost = this.glow(lathe(FLAME, 16), COLORS.warm, 1.5, { opacity: 0, mat: { depthWrite: false } });
    this.ghostFade = this.fades[this.fades.length - 1];
    this.virtText = this.text('virtual, upright', [0, 0, 0], { h: 0.055, weight: 600, opacity: 0 });
    this.virtFade = this.fades[this.fades.length - 1];

    this.tag(1, this.candle, [0, 0.2, 0.022], [-0.065, -0.02, 0.17]);
    this.callout(2, [LENS_X, AXIS + RL + 0.017, 0], [0.09, 0.085, 0]);
    this.callout(3, [X_CARD, CARD_HI + 0.012, Z_POST], [-0.11, 0.05, 0]);
    this.tag(4, this.screen, [-0.0005, AXIS + 0.1, SCR_HW - 0.012], [0.04, 0.03, 0.11]);
    this.callout(5, [0.585, RAIL_TOP - 0.02, RAIL_D / 2], [0.015, 0, 0.2]);

    // touch: slide the candle and the screen along the bench, tap the card
    this.drag(this.grab(this.candle, 0.11, 0.3, 0.14, [0, 0.25, 0]), {
      plane: 'xz', hint: 0.085, hintOn: mark(this.candle, 0, 0.2, 0.03),
      onStart: (p0) => { this._mine(); this.touch(); this._g = { x: p0.x, at: this.u }; },
      onMove: (p) => { this.setCandle(this._g.at - (p.x - this._g.x) / CM, true); },
    });
    this.drag(this.grab(this.screen, 0.1, SCR_HH * 2 + 0.04, SCR_HW * 2 + 0.02, [0.006, AXIS - 0.02, 0]), {
      plane: 'xz', hint: 0.08, hintOn: mark(this.screen, 0, RIDER_TOP - 0.01, 0.07),
      onStart: (p0) => { this._mine(); this.touch(); this._g = { x: p0.x, at: this.s }; },
      onMove: (p) => { this.setScreen(this._g.at + (p.x - this._g.x) / CM, true); },
    });
    this.tap(this.grab(this.cardArm, 0.05, CARD_HI - CARD_LO + 0.03, 0.33, [0, (CARD_HI + CARD_LO) / 2, 0.167]), () => this.toggleCard(), { hint: 0.075, hintOn: this.cardMesh });

    // open on a sharp, enlarged, upside-down flame
    this.s = this.vOf(this.u);
    this.candle.position.x = LENS_X - this.u * CM;
    this.screen.position.x = LENS_X + this.s * CM;
    this.setCard(false);
  }

  // ------------------------------------------------------------------ small builders
  /** A saddle that sits on the rail, with an index line to read the scale by. */
  rider(parent, x) {
    this.ink(rbox(0.06, 0.034, 0.12, 0.006), { parent, at: [x, RIDER_TOP - 0.017, 0] });
    this.line([V(x, RIDER_TOP - 0.004, 0.0608), V(x, RIDER_TOP - 0.03, 0.0608)], { parent: parent === this.parts ? undefined : parent, width: 1.6, opacity: 0.9 });
  }

  /** An invisible block around a whole part, so the reader can take hold of it anywhere. */
  grab(parent, w, h, d, at) {
    const m = new THREE.Mesh(box(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(...at);
    parent.add(m);
    return m;
  }

  /** A numbered callout that travels with a part that slides. */
  tag(n, parent, anchor, offset) {
    const a = V(...anchor), tip = a.clone().add(V(...offset));
    const mid = a.clone().lerp(tip, 0.5).add(V(0.012, 0.025, 0));
    this.line(new THREE.QuadraticBezierCurve3(tip.clone().lerp(a, 0.16), mid, a).getPoints(12), { width: 1.15, opacity: 0.8, parent });
    return this.text(String(n), tip, { h: 0.075, weight: 600, color: '#1c2433', parent });
  }

  _show(fade, level) { fade.base = level; fade.mat.opacity = level * this._ov; }

  /** Move a two-point dashed line without rebuilding it. */
  _dash(line, x0, y0, x1, y1) {
    const g = line.geometry, seg = g.attributes.instanceStart.data, dist = g.attributes.instanceDistanceStart?.data;
    const a = seg.array;
    a[0] = x0; a[1] = y0; a[2] = 0; a[3] = x1; a[4] = y1; a[5] = 0;
    seg.needsUpdate = true;
    if (dist) { dist.array[0] = 0; dist.array[1] = Math.hypot(x1 - x0, y1 - y0); dist.needsUpdate = true; }
    line.visible = true;
  }

  // ------------------------------------------------------------------ controls
  /** Image distance in cm from the lens formula, 1/v - 1/u = 1/f with u negative. */
  vOf(u) { return Math.abs(u - F) < 0.03 ? Infinity : (F * u) / (u - F); }

  touch() { this._touched = true; this._demo?.cancel?.(); this._home = null; }

  /** The reader has taken hold of the bench: from here on what happens is theirs, and the book stops moving it. */
  _mine() { this._byBook = false; this._act = (this._act || 0) + 1; this._home = null; }

  setCandle(u, user = false) {
    this.u = clamp(u, U_MIN, U_MAX);
    this.candle.position.x = LENS_X - this.u * CM;
    this.solve(user);
  }

  setScreen(s, user = false) {
    s = clamp(s, S_MIN, S_MAX);
    const v = this.vOf(this.u);
    // a gentle magnet at the point of focus, so "sharp" can be found from the back of the room
    if (user && v > 0 && v <= S_MAX && Math.abs(s - v) < 0.3) s = v;
    this.s = s;
    this.screen.position.x = LENS_X + s * CM;
    this.solve(user);
  }

  setCard(on) {
    this.card = !!on;
    if (this.live) return;                  // once standing, update() swings it across
    this.cardK = this.card ? 1 : 0;
    this.cardArm.rotation.y = this.card ? 0 : -Math.PI / 2;
    this.solve();
  }

  toggleCard() {
    this._mine();
    this.touch();
    const next = this.card ? 0 : 1;
    if (this.env.setOption) this.env.setOption('card', next); else this.setOption('card', next);
  }

  setOption(id, i) {
    super.setOption(id, i);
    if (!this._acting && !this._staging) this._byBook = false;    // a choice ringed by the reader is theirs
    if (id === 'card') this.setCard(i === 1);
  }

  primary() { this.toggleCard(); }

  // ------------------------------------------------------------------ the optics
  /** Trace every ray for the present positions, then put the right light on the screen. */
  solve(user = false) {
    const xc = this.candle.position.x, xs = this.screen.position.x - 0.001;
    const du = LENS_X - xc, fu = F * CM;
    const blocking = this.cardK > 0.5;
    const v = (this.v = this.vOf(this.u));
    this.real = v > 0 && v < Infinity;
    this.m = isFinite(v) ? -v / this.u : Infinity;

    let lo = Infinity, hi = -Infinity, tLo = Infinity, tHi = -Infinity, landed = 0;
    const P = this._p;
    const trace = (line, ys, h, tip, k) => {
      const yl = AXIS + h;
      P[0].set(xc, ys, 0);
      if (blocking) {
        const yc = ys + ((yl - ys) * (X_CARD - xc)) / du;
        if (yc > CARD_LO && yc < CARD_HI) {
          P[1].set(X_CARD - 0.0046, yc, 0);
          line.setPoints(P, 2);
          if (tip) this._open[k] = false;
          return;
        }
      }
      if (tip) this._open[k] = true;
      P[1].set(LENS_X, yl, 0);
      const slope = (yl - ys) / du - h / fu;         // a thin lens turns every ray by h / f
      const y = yl + slope * (xs - LENS_X);          // where it crosses the plane of the screen
      if (Math.abs(y - AXIS) <= SCR_HH) { P[2].set(xs, y, 0); landed++; }
      else {
        let xe = X_MAX, ye = yl + slope * (X_MAX - LENS_X);
        if (ye > Y_MAX) { xe = LENS_X + (Y_MAX - yl) / slope; ye = Y_MAX; }
        else if (ye < Y_MIN) { xe = LENS_X + (Y_MIN - yl) / slope; ye = Y_MIN; }
        P[2].set(xe, ye, 0);
      }
      line.setPoints(P, 3);
      lo = Math.min(lo, y); hi = Math.max(hi, y);
      if (tip) { tLo = Math.min(tLo, y); tHi = Math.max(tHi, y); }
    };
    for (let k = 0; k < TIP_H.length; k++) trace(this.tipRays[k], AXIS + OBJ, TIP_H[k], true, k);
    for (let k = 0; k < BASE_H.length; k++) trace(this.baseRays[k], AXIS, BASE_H[k], false, k);

    // the screen: a crisp upside-down flame where the rays meet, a spreading patch where they do not
    const blur = (tHi - tLo) / 2, tipC = (tHi + tLo) / 2;
    const focus = this.real ? 1 - smoothstep(0.003, 0.02, blur) : 0;
    const bright = blocking ? 0.5 : 1;
    const onBoard = (y) => clamp(y, AXIS - SCR_HH + 0.005, AXIS + SCR_HH - 0.005);
    if (landed && isFinite(tipC)) {
      const h = onBoard(tipC) - AXIS;                 // below the axis: the image is inverted
      this.image.scale.set(Math.max(0.004, Math.abs(h)), Math.abs(h) < 0.004 ? -0.004 : h, 1);
      this._show(this.imageFade, focus * bright);
      const y0 = onBoard(Math.min(lo, tLo)), y1 = onBoard(Math.max(hi, tHi));
      const hh = (y1 - y0) / 2 + 0.008, hw = Math.min(SCR_HW - 0.008, Math.abs(h) * 0.24 + blur + 0.008);
      this.blob.position.y = (y0 + y1) / 2;
      this.blob.scale.set(Math.min(hw * 2.4, SCR_HW * 2), Math.min(hh * 2.4, SCR_HH * 2), 1);
      this._show(this.blobFade, (1 - focus) * bright * clamp(0.0016 / (hw * hh), 0.05, 0.75));
    } else { this._show(this.imageFade, 0); this._show(this.blobFade, 0); }

    const sharp = this.real && landed > 0 && blur <= 0.0035;
    this.focusText.set(this.real ? (sharp ? 'sharp' : 'blurred') : 'no image');
    if (user && sharp && !this.sharp) this.env.sound?.('tick');
    this.sharp = sharp;

    // inside the focal length: the rays leave as if from a larger, upright flame behind the candle
    const virtual = isFinite(v) && v < 0;
    let ghost = 0;
    if (virtual) {
      const xv = LENS_X + v * CM, yv = AXIS + this.m * OBJ;
      for (let k = 0; k < TIP_H.length; k++) {
        const line = this.backRays[k], yl = AXIS + TIP_H[k];
        if (!this._open[k]) { line.visible = false; continue; }
        let t = 1;
        if (xv < X_MIN) t = Math.min(t, (X_MIN - LENS_X) / (xv - LENS_X));
        if (yv > Y_MAX) t = Math.min(t, (Y_MAX - yl) / (yv - yl));
        this._dash(line, LENS_X, yl, LENS_X + (xv - LENS_X) * t, yl + (yv - yl) * t);
      }
      if (xv > X_MIN + 0.02 && yv < Y_MAX - 0.01) {
        ghost = 0.42;
        this.ghost.position.set(xv, AXIS, 0);
        this.ghost.scale.setScalar(this.m * OBJ);
      }
      this.virtText.position.set(clamp(xv, X_MIN + 0.14, LENS_X - 0.1), Math.min(yv + 0.05, Y_MAX - 0.02), 0.01);
    } else for (const line of this.backRays) line.visible = false;
    this._show(this.ghostFade, ghost);
    this._show(this.virtFade, virtual ? 1 : 0);

    // the challenge: object at 2F, screen at 2F, image the size of the flame
    const same = sharp && Math.abs(this.u - 2 * F) <= 0.7 && Math.abs(this.s - v) <= 0.7;
    this._show(this.sizeFade, same ? 1 : 0);
    if (same && user) { if (!this._done) this.env.sound?.('chime'); this.done(); }

    // the experiment the question asks about: half the lens covered while a sharp image stands
    // (when it is the book that put the card there, it is a demonstration and is not recorded as theirs)
    const half = blocking && sharp;
    if (half && !this._half && this.live && !this._byBook) this.ran('half-card');
    this._half = half;
    this.notesChanged();
  }

  // ------------------------------------------------------------------ life
  onLive() {
    // nudge the candle and let the rays and the image answer, so the reader sees they are connected
    const u0 = this.u;
    this._home = u0;                     // where the candle belongs while this greeting is still out
    const out = (this._demo = tween(0.55, (k) => this.setCandle(u0 + 3.2 * k), ease.inOut, 0.35));
    out.then((ok) => {
      if (!ok || !this.live || this._touched) return;
      this._demo = tween(0.6, (k) => this.setCandle(u0 + 3.2 * (1 - k)), ease.inOut, 0.15);
      this._demo.then((done) => { if (done) this._home = null; });
    });
  }

  /**
   * The voice says the rays "all meet again at one point": draw the screen back so that point hangs in
   * the air in front of it, then on "put the screen exactly there" slide it home and the image snaps sharp.
   */
  cue(name) {
    const run = (this._script = (this._script || 0) + 1);
    const v = this.vOf(this.u);
    if (name === 'yours' || !(v > 0 && v <= S_MAX)) return;
    const from = this.s, to = name === 'blur' ? Math.min(S_MAX, v + 6) : name === 'focus' ? v : from;
    if (to === from) return;
    tween(name === 'blur' ? 1.2 : 1.3, (k) => { if (run === this._script) this.setScreen(lerp(from, to, k)); }, ease.inOut);
  }

  update(dt) {
    // a flame is never quite still
    const f = 1 + 0.05 * Math.sin(this.t * 13.1) + 0.03 * Math.sin(this.t * 7.7 + 1.3);
    const w = 1.04 - 0.04 * f;
    this.flame.scale.set(OBJ * w, OBJ * f, OBJ * w);
    this.core.scale.set(OBJ * 0.5, OBJ * 0.5 * (2 - f), OBJ * 0.5);

    // the card swings on its post; the rays are cut as it crosses the beam
    const goal = this.card ? 1 : 0;
    if (this.cardK !== goal) {
      const was = this.cardK > 0.5;
      this.cardK = Math.abs(goal - this.cardK) < 0.004 ? goal : damp(this.cardK, goal, 12, dt);
      this.cardArm.rotation.y = (-Math.PI / 2) * (1 - smooth(this.cardK));
      if ((this.cardK > 0.5) !== was) this.solve();
    }
  }

  // ------------------------------------------------------------------ for the book's tutor (src/ai/actions.js)
  _opt(id, i) {
    this._acting = true;
    try { if (this.env.setOption) this.env.setOption(id, i); else this.setOption(id, i); } finally { this._acting = false; }
  }

  /** The figure's live numbers, in the words the tutor is given. */
  snapshot() {
    const v = this.v, finite = isFinite(v) && Math.abs(v) < 1000;
    return {
      object_cm: Number(this.u.toFixed(1)),
      screen_cm: Number(this.s.toFixed(1)),
      image_cm: finite ? Number(v.toFixed(1)) : null,
      magnification: finite && isFinite(this.m) ? Number(this.m.toFixed(2)) : null,
      image: !finite ? 'none: the rays leave the lens parallel'
        : v < 0 ? 'virtual, no image on the screen'
          : this.sharp ? 'sharp on the screen' : 'blurred on the screen',
      card: this.card ? 'top half covered' : 'off',
    };
  }

  /**
   * One command from the tutor: 'candle' or 'screen' (centimetres from the lens), 'focus' (put the screen
   * where the image is sharp) or 'card' (0 off, 1 over the top half). Resolves when it has been carried out.
   * Everything is moved as the book, not as the reader: it cannot win the challenge, and a card the
   * book swings across is not recorded as the reader's experiment.
   */
  async act(name, value) {
    this.cue('yours');
    if (!this.live) return false;
    const home = this._home;                               // set only while the greeting nudge is still out
    this.touch();                                          // calls the greeting off
    this._byBook = true;
    const tok = (this._act = (this._act || 0) + 1);
    const mine = () => this.live && this._byBook && tok === this._act;
    const glide = (from, to, set) => tween(clamp(Math.abs(to - from) * 0.09, 0.45, 1.2), (k) => { if (mine()) set(lerp(from, to, k)); }, ease.inOut);
    // the greeting had the candle part-way out: put it back where it belongs before doing anything else
    if (home != null && name !== 'candle') await glide(this.u, home, (u) => this.setCandle(u));
    if (name === 'candle') {
      await glide(this.u, clamp(Number(value) || this.u, U_MIN, U_MAX), (u) => this.setCandle(u));
      return true;
    }
    if (name === 'screen') {
      await glide(this.s, clamp(Number(value) || this.s, S_MIN, S_MAX), (s) => this.setScreen(s));
      return true;
    }
    if (name === 'focus') {
      const v = this.vOf(this.u);
      if (!(v >= S_MIN && v <= S_MAX)) return true;         // no real image on the bench: nothing to bring into focus
      await glide(this.s, v, (s) => this.setScreen(s));
      if (mine()) this.setScreen(v);
      return true;
    }
    if (name === 'card') {
      this._opt('card', clamp(Math.round(Number(value)) || 0, 0, 1));
      await wait(0.6);                                     // the card takes about that long to swing across
      return true;
    }
    return false;
  }

  /** The tutor's counter-experiment: a sharp, same-size image, then the card over the top half. */
  async stage(key) {
    if (key !== 'half-card' || this._staging) return;
    this._staging = true;
    for (let i = 0; i < 80 && !this.live && !this._gone; i++) await wait(0.05);
    if (!this.live) { this._staging = false; return; }
    this.touch();
    const put = (i) => { if (this.env.setOption) this.env.setOption('card', i); else this.setOption('card', i); };
    if (this.card) { put(0); await wait(0.45); }
    const u0 = this.u, s0 = this.s;
    await tween(0.9, (k) => { this.setCandle(lerp(u0, 2 * F, k)); this.setScreen(lerp(s0, 2 * F, k)); }, ease.inOut);
    await wait(0.8);
    if (this.live) {
      put(1);
      await wait(0.6);
      this.ran('half-card');
    }
    this._staging = false;
  }

  notes() {
    const u = this.u, v = this.v;
    const out = [`u = −${u.toFixed(1)} cm`, `f = +${F} cm`];
    if (!isFinite(v) || Math.abs(v) >= 1000) { out.push('v = infinity', 'rays parallel', 'no image'); return out; }
    const signed = (x, d) => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(d)}`;
    out.push(`v = ${signed(v, Math.abs(v) < 100 ? 1 : 0)} cm`, `m = v/u = ${signed(this.m, Math.abs(this.m) < 9.95 ? 1 : 0)}`);
    if (v > 0) out.push('real, inverted', `screen ${this.s.toFixed(1)} cm`, this.sharp ? (this.cardK > 0.5 ? 'whole, dimmer' : 'sharp') : 'blurred');
    else out.push('virtual, erect', 'no real image');
    return out;
  }
}

export default {
  id: 'lens',
  title: 'The convex lens',
  intro: [
    'A convex lens bends every ray that leaves one point of an object so that they all meet again at one point.',
    'Where they meet, an image forms. Move the object and the meeting point moves, and the image changes size.',
  ],
  equation: [{ frac: ['1', 'v'] }, ' − ', { frac: ['1', 'u'] }, ' = ', { frac: ['1', 'f'] }],
  eqWords: '1 ÷ image distance − 1 ÷ object distance = 1 ÷ focal length',
  eqUnits: 'distances measured from the lens; against the light they are negative  ·  f = +10 cm here',
  terms: [
    ['Focal length', 'distance from the lens to the point where parallel rays meet.'],
    ['Real image', 'formed where rays really cross, so a screen can catch it.'],
    ['Magnification', 'm = v/u: image height over object height; negative means inverted.'],
  ],
  challenge: 'Make a sharp image exactly the same size as the candle.',
  legend: ['candle', 'convex lens, f = 10 cm', 'card', 'screen', 'bench, cm from the lens'],
  caption: 'Orange rays leave the tip of the flame, yellow rays its base. A sharp image appears only where each set meets again. The scale counts centimetres from the lens.',
  instruction: 'Slide the candle (1) and the screen (4). Tap the card (3).',
  options: [{ id: 'card', label: 'Card over lens', choices: ['off', 'top half'], value: 0 }],
  Figure: LensFigure,
};
