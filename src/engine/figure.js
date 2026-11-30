// A Figure is one diagram that lifts off the right-hand page. This base class gives every lesson:
//   - ink solids, glass, glowing "energy" and pen lines
//   - the entrance: drawn flat by a pen, then pulled up into three dimensions
//   - numbered callouts, hand-lettered labels, dashed "touch me" rings
//   - taps and drags on its parts
// A lesson subclasses it and only has to describe its apparatus and its physics.

import * as THREE from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { inkMaterial, glassMaterial, glowMaterial, inkU, INK_LAYER, COLORS } from './ink.js';
import { HAND, SERIF, PENCIL } from './type.js';
import { tween, ease, lerp, clamp, smoothstep, TAU } from './util.js';
import { pose } from './camera.js';

// How far "up" leans "back" while the drawing lies flat: chosen so that, from the reading
// position, the flat drawing and the standing model look the same. Rising then costs no jump.
const SHEAR = 0.68;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function textCanvas(str, { size = 72, family = HAND, weight = 600, color = PENCIL, italic = false, pad = 10 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const f = `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
  g.font = f;
  const w = Math.ceil(g.measureText(str).width) + pad * 2, h = Math.ceil(size * 1.25) + pad * 2;
  c.width = w; c.height = h;
  g.font = f; g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText(str, w / 2, h / 2 + size * 0.04);
  return c;
}

export class Figure {
  constructor(env) {
    this.env = env;
    this.root = new THREE.Group();
    this.root.matrixAutoUpdate = false;
    this.parts = new THREE.Group();      // ink solids: outlined by the compositor
    this.overlay = new THREE.Group();    // pen lines, numbers, labels
    this.energy = new THREE.Group();     // anything that glows
    this.root.add(this.parts, this.overlay, this.energy);
    this.origin = V(0, 0, 0);
    this.hits = [];
    this.proxies = [];
    this.fades = [];                     // { mat, base } faded in after the lift
    this.penMeshes = [];
    this.rings = [];
    this.order = 0;
    this.mats = new Map();
    this.lift = 0;
    this.live = false;
    this.t = 0;
    this.options = {};
    this.focus = pose([0, 0.16, 0.02], 2.55, -0.3, 0.62);
    this.wide = null;
    this.narrated = false;               // a voice is describing this figure and will ask for its moves
    this._ov = 0;
  }

  // ------------------------------------------------------------------ materials and solids
  mat(tint = 0xffffff, shade = 0, side = THREE.FrontSide) {
    const key = `${tint}|${shade}|${side}`;
    if (!this.mats.has(key)) this.mats.set(key, inkMaterial({ tint, shade, side }));
    return this.mats.get(key);
  }

  _add(mesh, o) {
    if (o.at) mesh.position.set(...o.at);
    if (o.rot) mesh.rotation.set(...o.rot);
    if (o.scale) typeof o.scale === 'number' ? mesh.scale.setScalar(o.scale) : mesh.scale.set(...o.scale);
    mesh.userData.pen = o.pen ?? this.order++;
    (o.parent || this.parts).add(mesh);
    this.penMeshes.push(mesh);
    return mesh;
  }

  /** A paper-white solid with pen hatching. opts: at, rot, scale, tint, shade, side, parent, pen, cast */
  ink(geo, o = {}) {
    const mesh = new THREE.Mesh(geo, this.mat(o.tint, o.shade, o.side));
    mesh.castShadow = o.cast !== false; mesh.receiveShadow = true;
    mesh.layers.enable(INK_LAYER);
    return this._add(mesh, o);
  }

  /** Clear glass: only its rim is drawn. */
  glass(geo, o = {}) {
    const mesh = new THREE.Mesh(geo, glassMaterial(o));
    mesh.renderOrder = 4;
    return this._add(mesh, o);
  }

  /** Energy: brighter than the paper, so it blooms. */
  glow(geo, color, strength = 3, o = {}) {
    const m = glowMaterial(color, strength, o.mat);
    const mesh = new THREE.Mesh(geo, m);
    if (o.at) mesh.position.set(...o.at);
    if (o.rot) mesh.rotation.set(...o.rot);
    (o.parent || this.energy).add(mesh);
    this.fades.push({ mat: m, base: o.opacity ?? 1 });
    m.opacity = (o.opacity ?? 1) * this._ov;
    return mesh;
  }

  /** A pen line through 3D points. opts: width (px), color, dashed, dash, gap, opacity, glow (strength), parent */
  line(points, o = {}) {
    const flat = points[0]?.isVector3 ? points.flatMap((p) => [p.x, p.y, p.z]) : points;
    const geo = new LineGeometry();
    geo.setPositions(flat);
    const color = new THREE.Color(o.color ?? COLORS.ink);
    if (o.glow) color.multiplyScalar(o.glow);
    const m = new LineMaterial({
      color, linewidth: o.width ?? 1.6, dashed: !!o.dashed, dashSize: o.dash ?? 0.022, gapSize: o.gap ?? 0.018,
      transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
    });
    const l = new Line2(geo, m);
    if (o.dashed) l.computeLineDistances();
    l.frustumCulled = false;
    l.renderOrder = o.order ?? 5;
    (o.parent || (o.glow ? this.energy : this.overlay)).add(l);
    this.fades.push({ mat: m, base: o.opacity ?? 1 });
    m.opacity = (o.opacity ?? 1) * this._ov;
    return l;
  }

  /** A line whose points change every frame (a trajectory, a ray, a trace). */
  trail(maxPoints, o = {}) {
    const l = this.line(new Array(maxPoints * 3).fill(0), o);
    const data = l.geometry.attributes.instanceStart.data;
    l.geometry.instanceCount = 0;
    l.setPoints = (pts, n = pts.length) => {
      const a = data.array, m = Math.min(n, maxPoints);
      for (let i = 0; i < m - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        a[i * 6] = p.x; a[i * 6 + 1] = p.y; a[i * 6 + 2] = p.z;
        a[i * 6 + 3] = q.x; a[i * 6 + 4] = q.y; a[i * 6 + 5] = q.z;
      }
      l.geometry.instanceCount = Math.max(0, m - 1);
      data.needsUpdate = true;
      if (o.dashed && m > 1) {
        // dash distances are rewritten in place: asking three to recompute them allocates a new buffer every call
        let ds = l.geometry.attributes.instanceDistanceStart;
        if (!ds) { l.computeLineDistances(); ds = l.geometry.attributes.instanceDistanceStart; }
        const d = ds.data.array;
        let acc = 0;
        for (let i = 0; i < m - 1; i++) { d[i * 2] = acc; acc += pts[i].distanceTo(pts[i + 1]); d[i * 2 + 1] = acc; }
        ds.data.needsUpdate = true;
      }
    };
    return l;
  }

  /** Text that always faces the reader. `h` is its height in world units. Returns a sprite with .set(str). */
  text(str, at, o = {}) {
    const h = o.h ?? 0.06;
    const tex = new THREE.CanvasTexture(textCanvas(str, o));
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: o.depthTest ?? false, depthWrite: false });
    const s = new THREE.Sprite(m);
    const fit = () => s.scale.set((h * tex.image.width) / tex.image.height, h, 1);
    fit();
    s.position.copy(at.isVector3 ? at : V(...at));
    s.renderOrder = 8;
    let cur = str;
    s.set = (next) => {
      if (next === cur) return;
      cur = next;
      tex.dispose(); tex.image = textCanvas(next, o); tex.needsUpdate = true; fit();
    };
    (o.parent || this.overlay).add(s);
    this.fades.push({ mat: m, base: o.opacity ?? 1 });
    m.opacity = (o.opacity ?? 1) * this._ov;
    return s;
  }

  /** A numbered callout: a pencilled digit and a thin leader curving to the part it names. */
  callout(n, anchor, offset) {
    const a = anchor.isVector3 ? anchor : V(...anchor);
    const o = offset.isVector3 ? offset : V(...offset);
    const tip = a.clone().add(o);
    const mid = a.clone().lerp(tip, 0.5).add(V(o.z * 0.1 + 0.02, 0.03, -o.x * 0.1));
    const curve = new THREE.QuadraticBezierCurve3(tip.clone().lerp(a, 0.16), mid, a);
    this.line(curve.getPoints(14), { width: 1.15, opacity: 0.8 });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1c2433, transparent: true, opacity: 0 }));
    dot.position.copy(a);
    this.overlay.add(dot);
    this.fades.push({ mat: dot.material, base: 1 });
    return this.text(String(n), tip, { h: 0.075, weight: 600, color: '#1c2433' });
  }

  // ------------------------------------------------------------------ touch
  /** An invisible ball around a part, so small things are easy to grab from the back of the room. */
  handle(parent, radius, at = [0, 0, 0]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(...at);
    parent.add(m);
    return m;
  }

  _hit(target, entry) {
    entry.target = target;
    target.traverse((o) => { o.userData.hit = entry; });
    this.hits.push(entry);
    this.proxies.push(target);
    if (entry.hint !== false) entry.ring = this.ring(entry.hintOn || target, entry.hint || 0.07);
    return entry;
  }

  /** opts: hint (ring radius or false), hintOn (object the ring follows) */
  tap(target, fn, o = {}) { return this._hit(target, { kind: 'tap', tap: fn, ...o }); }

  /**
   * Drag a part. `plane` is 'xz' (slide across the page) or 'xy' (move in the upright plane facing the reader).
   * onMove(p, p0) receives the pointer's position on that plane in figure coordinates.
   */
  drag(target, o) { return this._hit(target, { kind: 'drag', plane: 'xz', ...o }); }

  /** The dashed circle that says "this part moves". It fades for good once the part has been used. */
  ring(follow, radius = 0.07) {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d');
    g.strokeStyle = '#1c2433'; g.lineWidth = 3.2; g.setLineDash([13, 10]); g.lineCap = 'round';
    g.beginPath(); g.arc(80, 80, 72, 0, TAU); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.renderOrder = 7;
    const r = { sprite: s, follow, radius, used: false, k: 0, phase: this.rings.length * 1.3 };
    this.overlay.add(s);
    this.rings.push(r);
    return r;
  }

  /** A ring that opens and fades where something has just happened: a landing, a contact, a hit. */
  pulse(at, { size = 0.12, color = '#1c2433', dur = 0.45 } = {}) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d');
    g.strokeStyle = color; g.lineWidth = 5;
    g.beginPath(); g.arc(48, 48, 40, 0, TAU); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.position.copy(at.isVector3 ? at : V(...at));
    s.renderOrder = 9;
    this.overlay.add(s);
    tween(dur, (k) => {
      const r = size * (0.25 + 0.75 * k);
      s.scale.set(r, r, 1);
      m.opacity = 0.85 * (1 - k) * this._ov;
    }, ease.out).then(() => { s.removeFromParent(); tex.dispose(); m.dispose(); });
  }

  // ------------------------------------------------------------------ entrance and exit
  place(x, y, z) { this.origin.set(x, y, z); this.setLift(this.lift); }

  setLift(k) {
    this.lift = k;
    const o = this.origin, f = lerp(0.012, 1, k), sh = SHEAR * (1 - k);
    this.root.matrix.set(1, 0, 0, o.x, 0, f, 0, o.y, 0, -sh, 1, o.z, 0, 0, 0, 1);
    this.root.matrixWorldNeedsUpdate = true;
    inkU.uFigMat.value.makeTranslation(o.x, o.y, o.z);
    inkU.uFigInv.value.copy(this.root.matrix).invert();
  }

  /** Give every vertex the moment the pen reaches it, object after object, each wiped along its length. */
  bakePen() {
    const n = Math.max(1, ...this.penMeshes.map((m) => m.userData.pen + 1));
    const span = Math.min(0.9, (0.9 / n) * 2.2);
    for (const mesh of this.penMeshes) {
      let g = mesh.geometry;
      if (g.getAttribute('aPen')) { g = mesh.geometry = g.clone(); }
      g.computeBoundingBox();
      const bb = g.boundingBox, size = bb.getSize(V(0, 0, 0));
      const axis = size.x >= size.y && size.x >= size.z ? 0 : size.z >= size.y ? 2 : 1;
      const lo = bb.min.getComponent(axis), len = Math.max(1e-6, size.getComponent(axis));
      const pos = g.getAttribute('position'), a = new Float32Array(pos.count);
      const start = 0.03 + (0.9 - span) * (mesh.userData.pen / Math.max(1, n - 1 || 1));
      for (let i = 0; i < pos.count; i++) a[i] = start + span * ((pos.getComponent(i, axis) - lo) / len);
      g.setAttribute('aPen', new THREE.BufferAttribute(a, 1));
    }
  }

  _fade(k) {
    this._ov = k;
    // Labels and glows stay in the scene at zero opacity from the first frame, so their textures and
    // shaders are ready long before the figure stands up: nothing is uploaded at the moment of lift.
    for (const f of this.fades) f.mat.opacity = f.base * k;
  }

  /** The pen draws the figure flat on the page, then it stands up. */
  async reveal({ quick = false } = {}) {
    this._gone = false;
    this.root.visible = true;
    this.setLift(0); this._fade(0);
    inkU.uFill.value = 0; inkU.uPen.value = 0;
    this.env.sound?.('pen', quick ? 0.5 : 1.7);
    await (this._tw = tween(quick ? 0.5 : 1.7, (k) => { inkU.uPen.value = k * 1.02; }, ease.inOutSine));
    if (this._gone) return;
    inkU.uPen.value = 1.05;
    this.env.sound?.('lift');
    this.env.onLift?.(this);
    await (this._tw = tween(quick ? 0.45 : 0.95, (k, raw) => {
      this.setLift(k);
      inkU.uFill.value = smoothstep(0, 0.5, raw);
      this._fade(smoothstep(0.55, 1, raw));
    }, ease.outBack));
    if (this._gone) return;
    this.setLift(1); inkU.uFill.value = 1; this._fade(1);
    this.live = true;
    this.onLive?.();
  }

  /** Sink back into the paper before the page turns. */
  async retract() {
    this.live = false;
    this._gone = true;
    this._tw?.cancel?.();
    const f0 = this._ov, l0 = this.lift, u0 = inkU.uFill.value;
    await tween(0.32, (k) => {
      this._fade(f0 * (1 - k));
      this.setLift(l0 * (1 - k));
      inkU.uFill.value = u0 * (1 - k);     // the pen lines stay: what is left on the page is the printed drawing
    }, ease.in);
    this.root.visible = false;
  }

  // ------------------------------------------------------------------ per frame
  tick(dt, camera) {
    this.t += dt;
    if (this.live) this.update?.(dt);
    // rings breathe, follow their part, and stay the same size on screen as the camera moves
    for (const r of this.rings) {
      const want = this.live && !r.used ? 1 : 0;
      r.k = lerp(r.k, want, 1 - Math.exp(-6 * dt));
      r.sprite.material.opacity = 0.62 * r.k * this._ov;
      if (r.k < 0.01) { r.sprite.visible = false; continue; }
      r.sprite.visible = true;
      r.follow.getWorldPosition(r.sprite.position);
      this.root.worldToLocal(r.sprite.position);
      const s = r.radius * 2 * (1 + 0.07 * Math.sin(this.t * 2.6 + r.phase));
      r.sprite.scale.set(s, s, 1);
      r.sprite.material.rotation = this.t * 0.25 + r.phase;
    }
  }

  /** World point -> figure coordinates (valid once the figure is standing). */
  local(world, out = V(0, 0, 0)) { return out.copy(world).sub(this.origin); }

  /** Tell the book the reader did something worth recording. */
  ran(key) { this.env.onExperiment?.(key); }
  done() { if (!this._done) { this._done = true; this.env.onChallenge?.(); } }
  notesChanged() { this.env.onNotes?.(); }

  notes() { return []; }
  setOption(id, i) { this.options[id] = i; }
  stage() {}

  /**
   * The narration has reached a line that names something the figure should do (see voice.js).
   * 'yours' always means the same thing: the reader is being handed the controls, stop acting.
   */
  cue() {}

  /**
   * Take the figure away but keep its materials alive. Used for the copies built at start-up to
   * warm the GPU: the renderer keeps a compiled shader only while some material still refers to it.
   */
  retire() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) if (m.map) m.map.dispose();
    });
    this.root.removeFromParent();
  }

  dispose() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) { if (m.map) m.map.dispose(); if (!m.userData?.ink) m.dispose(); }
      }
    });
    for (const m of this.mats.values()) m.dispose();
    this.root.removeFromParent();
  }
}

export { V, SERIF };
