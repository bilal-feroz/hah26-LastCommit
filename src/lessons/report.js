// The last figure in the book is a chart of the reader: one ink bar per chapter, as tall as the
// tutor's belief that the idea has been mastered. It moves while you answer.

import * as THREE from 'three';
import { Figure, V } from '../engine/figure.js';
import { plate, box } from '../engine/parts.js';
import { SERIF } from '../engine/type.js';
import { damp, lerp } from '../engine/util.js';
import { pose } from '../engine/camera.js';

const MAXH = 0.42, W = 0.105, GAP = 0.185;

export class ReportFigure extends Figure {
  build() {
    this.focus = pose([0, 0.2, 0.02], 2.7, -0.26, 0.56);
    const skills = this.env.report().skills;
    const n = skills.length, x0 = -((n - 1) * GAP) / 2;
    plate(this, 1.26, 0.6);
    this.bars = skills.map((s, i) => {
      const x = x0 + i * GAP;
      const g = box(W, 1, W); g.translate(0, 0.5, 0);
      const bar = this.ink(g, { at: [x, 0.034, 0], scale: [1, 0.02, 1] });
      const capM = new THREE.Color();
      const cap = this.glow(box(W * 0.8, 0.012, W * 0.8), 0xffffff, 1, { at: [x, 0.06, 0] });
      cap.visible = false;
      const pct = this.text('0%', [x, 0.12, 0], { h: 0.062, weight: 700 });
      this.callout(i + 1, [x, 0.036, 0.06], [-0.02, 0.0, 0.2]);
      this.text(`${s.cls} · ${s.chapter}`, [x, 0.036, 0.19], { h: 0.034, family: SERIF, weight: 600, color: '#5a6170' });
      return { bar, cap, pct, h: 0.02, col: capM, shown: -1 };
    });
    // the line a bar must cross before the book calls the idea mastered
    const half = 0.034 + MAXH * 0.5;
    this.line([V(-0.6, half, -0.07), V(0.6, half, -0.07)], { dashed: true, width: 1.2, opacity: 0.6 });
    this.text('even odds', [0.55, half + 0.035, -0.07], { h: 0.05 });
    this.sync();
  }

  sync() {
    const skills = this.env.report().skills;
    skills.forEach((s, i) => { this.bars[i].target = s.evidence ? s.mastery : 0.05; this.bars[i].read = !!s.evidence; });
  }

  update(dt) {
    for (const b of this.bars) {
      b.h = damp(b.h, 0.012 + MAXH * b.target, 4, dt);
      b.bar.scale.y = b.h;
      b.cap.position.y = 0.034 + b.h + 0.007;
      b.cap.visible = b.read;
      b.pct.position.y = 0.034 + b.h + 0.065;
      const p = Math.round((b.h - 0.012) / MAXH * 100);
      if (p !== b.shown) { b.shown = p; b.pct.set(b.read ? `${p}%` : '?'); }
      // red while shaky, gold on the fence, green once the idea is home
      const t = b.target;
      const c = t < 0.5 ? b.col.setRGB(lerp(0.91, 1.0, t * 2), lerp(0.14, 0.81, t * 2), lerp(0.23, 0.1, t * 2)) : b.col.setRGB(lerp(1.0, 0.15, (t - 0.5) * 2), lerp(0.81, 0.78, (t - 0.5) * 2), lerp(0.1, 0.35, (t - 0.5) * 2));
      b.cap.material.color.copy(c).multiplyScalar(2.6);
    }
  }
}
