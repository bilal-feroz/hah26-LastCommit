// Things that sit on a page but move: the answer flap that rolls up, pencil notes that write
// themselves, and the rubber stamp for a finished challenge.

import * as THREE from 'three';
import { PW, PH, PAGE_PX } from './book.js';
import { flapFace } from './pages.js';
import { hand, font, HAND, ACCENT, PENCIL, paper } from './type.js';
import { tween, ease, clamp, TAU, mulberry32 } from './util.js';
import { decodeMapInShader } from './ink.js';

/** Page pixel -> position on the open book (x, z); y is supplied by the book. */
export function pagePoint(side, px, py) {
  return [side === 'L' ? -PW + px / PAGE_PX : px / PAGE_PX, -PH / 2 + py / PAGE_PX];
}

function pagePlane(side, rect, y) {
  const [px, py, pw, ph] = rect;
  const geo = new THREE.PlaneGeometry(pw / PAGE_PX, ph / PAGE_PX);
  geo.rotateX(-Math.PI / 2);
  const [x, z] = pagePoint(side, px + pw / 2, py + ph / 2);
  const mesh = new THREE.Mesh(geo);
  mesh.position.set(x, y, z);
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// the flap
// ---------------------------------------------------------------------------------------------
const FLAP_SEG = 64;

export class Flap {
  constructor(side, rect, y) {
    this.rect = rect;
    const [px, py, pw, ph] = rect;
    this.w = pw / PAGE_PX; this.h = ph / PAGE_PX;
    const [x0, z0] = pagePoint(side, px, py);
    this.group = new THREE.Group();
    this.group.position.set(x0, y + 0.0016, z0);

    const n = (FLAP_SEG + 1) * 2;
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.nrm = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= FLAP_SEG; i++) {
      const v = 1 - i / FLAP_SEG;
      uv.set([0, v, 1, v], i * 4);
      if (i < FLAP_SEG) { const a = i * 2, b = a + 1, c = a + 2, e = a + 3; idx.push(a, c, b, b, c, e); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.pos); geo.setAttribute('normal', this.nrm);
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);

    this.canvas = flapFace(pw, ph);
    const tex = new THREE.CanvasTexture(this.canvas);
    tex.anisotropy = 8;
    this.front = new THREE.Mesh(geo, decodeMapInShader(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92 })));
    this.back = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: 0.95, side: THREE.BackSide }));
    this.front.castShadow = true; this.front.receiveShadow = true; this.back.receiveShadow = true;
    this.front.material.shadowSide = THREE.DoubleSide;
    this.front.frustumCulled = this.back.frustumCulled = false;
    this.group.add(this.front, this.back);
    this.k = 0;
    this.shape(0);
  }

  /** k = 0 lying flat over the answer, 1 = rolled up into a scroll along its top edge. */
  shape(k) {
    this.k = k;
    const P = this.pos.array, N = this.nrm.array, ds = this.h / FLAP_SEG;
    const flat = this.h * (1 - k);                  // how much is still lying down
    const r = 0.011 + 0.008 * k;                    // the roll fattens as it takes up paper
    let z = 0, y = 0, prev = 0;
    for (let i = 0; i <= FLAP_SEG; i++) {
      const s = i * ds;
      const th = Math.max(0, s - flat) / r;
      if (i > 0) { const mid = (prev + th) / 2; z += ds * Math.cos(mid); y += ds * Math.sin(mid); }
      prev = th;
      P.set([0, y, z, this.w, y, z], i * 6);
      N.set([0, Math.cos(th), -Math.sin(th), 0, Math.cos(th), -Math.sin(th)], i * 6);
    }
    this.pos.needsUpdate = true; this.nrm.needsUpdate = true;
  }

  lift() { return tween(0.85, (k) => this.shape(k), ease.inOut); }

  /** Not yet: the flap twitches but will not open. */
  async refuse() {
    await tween(0.14, (k) => this.shape(0.1 * k), ease.out);
    await tween(0.3, (k) => this.shape(0.1 * (1 - k)), ease.outBack);
  }

  dispose() {
    this.front.material.map.dispose(); this.front.material.dispose(); this.back.material.dispose();
    this.front.geometry.dispose(); this.group.removeFromParent();
  }
}

// ---------------------------------------------------------------------------------------------
// pencil notes
// ---------------------------------------------------------------------------------------------
export class HandNote {
  /** opts: size (px), lh, color, tilt (radians), align */
  constructor(side, rect, y, opts = {}) {
    this.rect = rect;
    this.o = { size: 40, lh: 46, color: PENCIL, tilt: -0.03, weight: 500, ...opts };
    this.canvas = document.createElement('canvas');
    this.canvas.width = Math.round(rect[2]); this.canvas.height = Math.round(rect[3]);
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.anisotropy = 8;
    this.mesh = pagePlane(side, rect, y + 0.0012);
    this.mesh.material = decodeMapInShader(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, color: 0xd9d2c0 }));
    this.mesh.renderOrder = 2;
    this.lines = [];
    this.shown = [];       // per line: fraction written so far
    this.busy = false;
  }

  draw() {
    const g = this.g, o = this.o;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.save();
    g.translate(4, 4); g.rotate(o.tilt);
    this.lines.forEach((ln, i) => {
      const f = this.shown[i] ?? 1;
      if (f <= 0) return;
      const y = i * o.lh + (o.tilt < 0 ? this.canvas.width * -o.tilt : 0);
      g.save();
      if (f < 1) { g.beginPath(); g.rect(-10, y - 6, (this.canvas.width + 20) * f, o.lh + 12); g.clip(); }
      const str = typeof ln === 'string' ? ln : ln.t;
      // a line may open with a word or two in another colour ("Good job!"), then carry on in pencil
      const x0 = ln.lead ? hand(g, ln.lead.t, 0, y, { size: ln.size ?? o.size, color: ln.lead.color ?? o.color, weight: ln.lead.weight ?? 700 }) + (ln.size ?? o.size) * 0.3 : 0;
      hand(g, str, x0, y, { size: (ln.size ?? o.size), color: ln.color ?? o.color, weight: ln.weight ?? o.weight });
      if (ln.underline) {
        g.font = font(ln.size ?? o.size, { family: HAND, weight: ln.weight ?? o.weight });
        const w = g.measureText(str).width;
        g.strokeStyle = ln.color ?? o.color; g.lineWidth = 2.4; g.lineCap = 'round';
        g.beginPath(); g.moveTo(0, y + o.size * 0.92); g.quadraticCurveTo(w / 2, y + o.size * 1.0, w, y + o.size * 0.9); g.stroke();
      }
      g.restore();
    });
    g.restore();
    this.tex.needsUpdate = true;
  }

  /** Replace the notes. Lines that are new get written out stroke by stroke; changed numbers just update. */
  set(lines, { write = true } = {}) {
    const had = this.lines.length;
    this.lines = lines;
    for (let i = 0; i < lines.length; i++) {
      if (i >= had) this.shown[i] = write ? 0 : 1;
      else if (this.shown[i] === undefined) this.shown[i] = 1;
    }
    this.shown.length = lines.length;
    this.draw();
    if (!this.busy && this.shown.some((f) => f < 1)) this._write();
  }

  async _write() {
    this.busy = true;
    for (let i = 0; i < this.lines.length; i++) {
      if (this.shown[i] >= 1) continue;
      const ln = this.lines[i];
      const len = (typeof ln === 'string' ? ln : ln.t).length;
      const from = this.shown[i] || 0;          // a line that is already part written carries on from there
      await tween(Math.min(0.5, 0.1 + len * 0.014), (k) => { if (i < this.shown.length) { this.shown[i] = from + (1 - from) * k; this.draw(); } }, ease.linear);
      if (i < this.shown.length) this.shown[i] = 1;
    }
    this.busy = false;
    this.draw();
    if (this.shown.some((f) => f < 1)) this._write();
  }

  /** Rewrite from scratch (the tutor has something new to say). */
  rewrite(lines) { this.lines = []; this.shown = []; return this.set(lines); }

  clear() { this.lines = []; this.shown = []; this.draw(); }

  dispose() { this.tex.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}

// ---------------------------------------------------------------------------------------------
// the stamp
// ---------------------------------------------------------------------------------------------
export function stampCanvas(n, size = 256) {
  const rnd = mulberry32(400 + n);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const cx = size / 2, R = size * 0.44;
  g.translate(cx, cx); g.rotate(-0.21);
  g.strokeStyle = ACCENT; g.fillStyle = ACCENT;
  g.lineWidth = size * 0.03;
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
  g.lineWidth = size * 0.012;
  g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.stroke();
  g.font = font(size * 0.085, { weight: 700 });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const ring = `CHALLENGE ${n}  ·  DONE  ·  PRAYOG  ·  `;
  for (let i = 0; i < ring.length; i++) {
    const a = -Math.PI / 2 + (i / ring.length) * TAU;
    g.save(); g.rotate(a + Math.PI / 2); g.fillText(ring[i], 0, -R * 0.9); g.restore();
  }
  g.lineWidth = size * 0.06; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(-R * 0.36, 0); g.lineTo(-R * 0.08, R * 0.28); g.lineTo(R * 0.42, -R * 0.34); g.stroke();
  // a rubber stamp never prints evenly
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 420; i++) {
    g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.6})`;
    g.beginPath(); g.arc(rnd() * size, rnd() * size, rnd() * size * 0.012, 0, TAU); g.fill();
  }
  return c;
}

export class Stamp {
  constructor(side, centre, y, n) {
    const s = 190;
    this.canvas = stampCanvas(n);
    const tex = new THREE.CanvasTexture(this.canvas);
    this.mesh = pagePlane(side, [centre[0] - s / 2, centre[1] - s / 2, s, s], y + 0.0013);
    this.mesh.material = decodeMapInShader(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, color: 0xd8cfc0 }));
    this.mesh.renderOrder = 2;
    this.rect = [centre[0] - s / 2, centre[1] - s / 2, s, s];
  }

  show() { this.mesh.material.opacity = 0.9; this.mesh.scale.setScalar(1); }

  /** Comes down hard, slightly oversized, and bites into the paper. */
  async thunk() {
    await tween(0.16, (k) => {
      this.mesh.scale.setScalar(2.4 - 1.4 * k);
      this.mesh.material.opacity = 0.9 * clamp(k * 1.6);
    }, ease.in);
    this.show();
  }

  dispose() { this.mesh.material.map.dispose(); this.mesh.material.dispose(); this.mesh.geometry.dispose(); this.mesh.removeFromParent(); }
}

export { paper };
