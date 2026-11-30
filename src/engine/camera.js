// The camera is the reader's attention. It never cuts: it glides between a handful of poses,
// pushing in on whatever the reader is touching and easing back when they return to the text.

import * as THREE from 'three';
import { damp, lerp, clamp } from './util.js';

/** A pose is where we look (target), from how far (dist), and from which side (az) and height (el). */
export const pose = (target, dist, az, el, fov = 30) => ({ target: new THREE.Vector3(...target), dist, az, el, fov });

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(30, aspect, 0.1, 60);
    this.cur = pose([0, 1.2, -2.4], 3.0, 0.2, 0.2, 30);
    this.goal = pose([0, 1.2, -2.4], 3.0, 0.2, 0.2, 30);
    this.speed = 3.2;
    this.pointer = new THREE.Vector2();
    this.sway = new THREE.Vector2();
    this.parallax = 1;
    this.fit = 1;
    this.shake = 0;
    this._t = 0;
    this.apply();
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    // Poses are composed for a 16:9 stage. On narrower windows step back so the spread still fits.
    this.fit = Math.max(1, 1.72 / Math.max(0.4, aspect));
    this.camera.updateProjectionMatrix();
  }

  /** Glide to a pose. `speed` is the damping rate: about 3 feels like a hand moving a book closer. */
  go(p, speed = 3.2) {
    this.goal.target.copy(p.target);
    this.goal.dist = p.dist; this.goal.az = p.az; this.goal.el = p.el; this.goal.fov = p.fov ?? 30;
    this.speed = speed;
  }

  /** Jump without animation (used before the intro starts). */
  snap(p) { this.go(p); const c = this.cur, g = this.goal; c.target.copy(g.target); c.dist = g.dist; c.az = g.az; c.el = g.el; c.fov = g.fov; this.apply(); }

  /** A small physical jolt, for the stamp landing or the book thudding open. */
  bump(amount = 0.02) { this.shake = Math.max(this.shake, amount); }

  update(dt) {
    const c = this.cur, g = this.goal, k = this.speed;
    c.target.x = damp(c.target.x, g.target.x, k, dt);
    c.target.y = damp(c.target.y, g.target.y, k, dt);
    c.target.z = damp(c.target.z, g.target.z, k, dt);
    c.dist = damp(c.dist, g.dist, k, dt);
    c.az = damp(c.az, g.az, k, dt);
    c.el = damp(c.el, g.el, k, dt);
    c.fov = damp(c.fov, g.fov, k, dt);
    this.sway.x = damp(this.sway.x, this.pointer.x, 2.2, dt);
    this.sway.y = damp(this.sway.y, this.pointer.y, 2.2, dt);
    this.shake = damp(this.shake, 0, 9, dt);
    this._t += dt;
    this.apply();
  }

  apply() {
    const c = this.cur, cam = this.camera;
    const breathe = Math.sin(this._t * 0.55) * 0.004;
    const az = c.az + this.sway.x * 0.045 * this.parallax;
    const el = clamp(c.el - this.sway.y * 0.03 * this.parallax + breathe, 0.05, 1.5);
    const d = c.dist * lerp(1, this.fit, 0.92);
    const jolt = this.shake * Math.sin(this._t * 70);
    cam.position.set(
      c.target.x + d * Math.sin(az) * Math.cos(el),
      c.target.y + d * Math.sin(el) + jolt,
      c.target.z + d * Math.cos(az) * Math.cos(el),
    );
    cam.lookAt(c.target);
    if (Math.abs(cam.fov - c.fov) > 1e-3) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
  }
}
