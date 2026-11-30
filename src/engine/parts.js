// Shapes the lessons share: the card a figure stands on, wires, streams of glowing beads,
// arrows for vectors, printed dials.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowMaterial } from './ink.js';
import { SERIF, HAND, font } from './type.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r = 0.012, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, r);
export const cyl = (r, h, seg = 28, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg);
export const ball = (r, seg = 28) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
export const cone = (r, h, seg = 20) => new THREE.ConeGeometry(r, h, seg);
export const torus = (R, r, arc = Math.PI * 2, seg = 40) => new THREE.TorusGeometry(R, r, 10, seg, arc);
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** A wire or pipe through the given points. */
export function tube(points, radius = 0.012, { closed = false, seg = 6, radial = 10, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'catmullrom', tension);
  const g = new THREE.TubeGeometry(curve, Math.max(8, points.length * seg), radius, radial, closed);
  g.userData.curve = curve;
  return g;
}

/** Centre line of a coil wound round the x axis. */
export function helix(radius, turns, length, { seg = 20, lead = 0 } = {}) {
  const pts = [];
  const n = Math.round(turns * seg);
  for (let i = 0; i <= n; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push(V(-length / 2 + (length * i) / n, Math.sin(a) * radius, Math.cos(a) * radius));
  }
  if (lead) { pts.unshift(V(-length / 2 - lead, 0, radius)); pts.push(V(length / 2 + lead, 0, radius)); }
  return pts;
}

/** The white card every figure stands on, with a ruler cut into its front edge. */
export function plate(fig, w, d, { h = 0.034, ticks = 0, tickEvery = 5 } = {}) {
  const mesh = fig.ink(box(w, h, d), { at: [0, h / 2, 0], pen: 0 });
  if (ticks) {
    const z = d / 2 - 0.004, pts = [];
    for (let i = 0; i <= ticks; i++) {
      const x = -w / 2 + 0.03 + ((w - 0.06) * i) / ticks, len = i % tickEvery === 0 ? 0.03 : 0.016;
      fig.line([V(x, h + 0.001, z), V(x, h + 0.001, z - len)], { width: 1.1, opacity: 0.75 });
    }
    void pts;
  }
  return mesh;
}

/** A stream of glowing beads running along a path: charge in a wire, light along a ray. */
export class Beads {
  constructor(fig, points, count, { color, size = 0.0105, strength = 3.4, closed = false, parent } = {}) {
    this.curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'catmullrom', 0.5);
    this.lut = this.curve.getSpacedPoints(Math.max(60, count * 4));
    this.count = count; this.closed = closed; this.phase = 0;
    this.mat = glowMaterial(color, strength);
    this.mat.opacity = 0;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 10, 8), this.mat, count);
    this.mesh.frustumCulled = false;
    (parent || fig.energy).add(this.mesh);
    this.fade = { mat: this.mat, base: 1 };
    fig.fades.push(this.fade);
    this._m = new THREE.Matrix4();
    this.scale = 1;
    this.advance(0);
  }

  /** Move every bead along by `d` (fraction of the whole path; negative runs backwards). */
  advance(d) {
    this.phase = (((this.phase + d) % 1) + 1) % 1;
    const n = this.lut.length - 1, m = this._m;
    for (let i = 0; i < this.count; i++) {
      const u = (i / this.count + this.phase) % 1;
      const f = u * n, a = Math.floor(f), b = Math.min(n, a + 1), t = f - a;
      const p = this.lut[a], q = this.lut[b];
      // beads on an open path fade in and out at its ends instead of popping
      const s = this.closed ? this.scale : this.scale * Math.min(1, Math.min(u, 1 - u) * 14);
      m.makeScale(s, s, s);
      m.setPosition(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t);
      this.mesh.setMatrixAt(i, m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  setColor(color, strength = 3.4) { this.mat.color.set(color).multiplyScalar(strength); }
}

/** A glowing arrow for a vector: length and direction can change every frame. */
export class Arrow {
  constructor(fig, color, { width = 0.008, strength = 3, head = 0.03 } = {}) {
    this.group = new THREE.Group();
    this.head = head;
    const m = glowMaterial(color, strength);
    m.opacity = 0;
    fig.fades.push({ mat: m, base: 1 });
    const shaftGeo = new THREE.CylinderGeometry(width, width, 1, 10);
    shaftGeo.translate(0, 0.5, 0);
    this.shaft = new THREE.Mesh(shaftGeo, m);
    this.tip = new THREE.Mesh(new THREE.ConeGeometry(width * 2.6, head, 14), m);
    this.group.add(this.shaft, this.tip);
    this.group.visible = false;     // nothing to show until it has been given a vector
    fig.energy.add(this.group);
    this._up = V(0, 1, 0); this._d = V(0, 0, 0);
  }

  /** From point `p` along vector `v` (figure units). Hidden when shorter than the head. */
  set(p, v) {
    const len = v.length();
    this.group.visible = len > this.head * 0.6;
    if (!this.group.visible) return;
    this.group.position.copy(p);
    this.group.quaternion.setFromUnitVectors(this._up, this._d.copy(v).divideScalar(len));
    const s = Math.max(0.001, len - this.head);
    this.shaft.scale.y = s;
    this.tip.position.y = s + this.head / 2;
  }
}

/** Something printed flat on a part: a meter face, a scale, a sign. Fades in with the labels. */
export function decal(fig, canvas, w, h, { at = [0, 0, 0], rot = [-Math.PI / 2, 0, 0], parent, opacity = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(...at); mesh.rotation.set(...rot);
  mesh.renderOrder = 3;
  (parent || fig.overlay).add(mesh);
  fig.fades.push({ mat: m, base: opacity });
  mesh.redraw = () => { tex.needsUpdate = true; };
  return mesh;
}

/** A meter dial drawn in ink: arc, ticks, numbers and a unit letter. Zero can sit at the left or the centre. */
export function dialFace({ min = 0, max = 10, step = 1, major = 5, unit = 'V', centreZero = false, size = 256 } = {}) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const cx = size / 2, cy = size * 0.78, R = size * 0.56;
  const a0 = Math.PI * 1.22, a1 = Math.PI * 1.78;
  g.strokeStyle = '#1c2433'; g.fillStyle = '#1c2433'; g.lineCap = 'round';
  g.lineWidth = size * 0.014;
  g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, big = i % major === 0;
    const r0 = R - size * (big ? 0.085 : 0.045);
    g.lineWidth = size * (big ? 0.014 : 0.008);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke();
    if (big) {
      const val = min + i * step;
      g.font = font(size * 0.1, { weight: 700 }); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(centreZero ? Math.abs(val) : val), cx + Math.cos(a) * (r0 - size * 0.07), cy + Math.sin(a) * (r0 - size * 0.07));
    }
  }
  g.font = font(size * 0.17, { weight: 600, italic: true, family: SERIF }); g.textAlign = 'center';
  g.fillText(unit, cx, cy - R * 0.36);
  return { canvas: c, a0, a1, pivot: [cx / size, cy / size], radius: R / size };
}

/** A sign or word lettered onto a small transparent card, for decals. */
export function wordCanvas(str, { size = 96, family = HAND, weight = 700, color = '#1c2433', italic = false } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const f = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
  g.font = f;
  c.width = Math.ceil(g.measureText(str).width) + 16; c.height = Math.ceil(size * 1.2);
  g.font = f; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(str, c.width / 2, c.height / 2 + size * 0.04);
  return c;
}
