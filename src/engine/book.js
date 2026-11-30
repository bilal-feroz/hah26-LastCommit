// The physical book: boards, two page blocks that trade thickness as you read, and a leaf that
// really bends when it turns. Page content arrives as textures from pages.js.

import * as THREE from 'three';
import { clamp, lerp, smooth, ease, tween, mulberry32 } from './util.js';
import { decodeMapInShader } from './ink.js';

export const PW = 1.5;            // page width  (world units, x)
export const PH = 2.0;            // page height (world units, z)
export const PAGE_PX = 1024;      // canvas pixels per world unit
const BOARD = 0.032;              // cover board thickness
const OVER = 0.05;                // how far the boards overhang the pages
const T_MIN = 0.032;              // thinnest a page block gets
const T_SPAN = 0.15;              // how much thickness moves from right to left across the book
const GUTTER = 0.26;              // width of the curve down into the spine
const DIP = 0.2;                  // depth of that curve, as a fraction of block thickness
const LEAF_SEG = 34;

const dipAt = (d) => { const s = clamp(d / GUTTER); return 1 - DIP * (1 - s) * (1 - s); };

function clothCanvas(hex, size = 512) {
  const rnd = mulberry32(77);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = hex; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 2) {
    g.fillStyle = `rgba(255,255,255,${0.02 + rnd() * 0.035})`; g.fillRect(0, i, size, 1);
    g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.05})`; g.fillRect(i, 0, 1, size);
  }
  return c;
}

function coverArt() {
  const W = 1100, H = 1466;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(clothCanvas('#1b2638', 512), 0, 0, W, H);
  const grad = g.createRadialGradient(W * 0.45, H * 0.4, 100, W / 2, H / 2, H * 0.8);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)'); grad.addColorStop(1, 'rgba(0,0,0,0.32)');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);

  const gold = '#d6a546';
  g.strokeStyle = gold; g.lineWidth = 3.5;
  g.beginPath(); g.roundRect(84, 84, W - 168, H - 168, 44); g.stroke();
  g.lineWidth = 1.2; g.globalAlpha = 0.55;
  g.beginPath(); g.roundRect(100, 100, W - 200, H - 200, 32); g.stroke();
  g.globalAlpha = 1;

  // emblem: a thrown ball's arc closing into an orbit
  g.save();
  g.translate(W / 2, 470);
  g.lineWidth = 3;
  g.beginPath(); g.ellipse(0, 0, 178, 78, -0.42, 0, Math.PI * 2); g.stroke();
  g.setLineDash([3, 11]); g.lineWidth = 2.4;
  g.beginPath(); g.ellipse(0, 0, 250, 122, -0.42, 0, Math.PI * 2); g.stroke();
  g.setLineDash([]);
  g.fillStyle = gold;
  g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(163, -74, 11, 0, Math.PI * 2); g.fill();
  g.restore();

  g.fillStyle = gold; g.textAlign = 'center';
  g.font = 'italic 600 176px "Source Serif 4 Variable", Georgia, serif';
  g.fillText('Prayog', W / 2, 860);
  g.fillRect(W / 2 - 120, 908, 240, 2.5);
  g.font = '500 37px "Source Serif 4 Variable", Georgia, serif';
  g.letterSpacing = '9px';
  g.fillText('PHYSICS  ·  CLASS XI & XII', W / 2 + 4, 986);
  g.letterSpacing = '0px';
  g.font = 'italic 400 39px "Source Serif 4 Variable", Georgia, serif';
  g.globalAlpha = 0.85;
  g.fillText('with the experiments inside', W / 2, 1050);
  g.font = '500 26px "Source Serif 4 Variable", Georgia, serif';
  g.letterSpacing = '6px'; g.globalAlpha = 0.7;
  g.fillText('FOR THE NCERT SYLLABUS', W / 2 + 3, 1304);
  return c;
}

/** Walls of a page block (fore-edge, head and tail) at thickness 1; scaled in y to the real thickness. */
function blockGeometry(sign) {
  const pos = [], idx = [];
  const N = 22;
  // head (z = -PH/2) and tail (z = +PH/2) walls follow the dip into the gutter
  for (const zs of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const d = (i / N) ** 1.6 * PW;
      pos.push(sign * d, 0, zs * PH / 2, sign * d, dipAt(d), zs * PH / 2);
    }
    for (let i = 0; i < N; i++) {
      const a = base + i * 2, b = a + 1, c = a + 2, e = a + 3;
      if (zs * sign > 0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
    }
  }
  // fore-edge
  const f = pos.length / 3;
  pos.push(sign * PW, 0, -PH / 2, sign * PW, 1, -PH / 2, sign * PW, 0, PH / 2, sign * PW, 1, PH / 2);
  if (sign > 0) idx.push(f, f + 1, f + 2, f + 1, f + 3, f + 2); else idx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The top surface of a block: where the page texture goes. u runs 0..1 across the page as printed. */
function pageGeometry(sign) {
  const N = 28, pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const d = (i / N) ** 1.5 * PW;
    const u = sign > 0 ? d / PW : 1 - d / PW;
    pos.push(sign * d, dipAt(d), -PH / 2, sign * d, dipAt(d), PH / 2);
    uv.push(u, 1, u, 0);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2, b = a + 1, c = a + 2, e = a + 3;
    if (sign > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function edgeMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xddd2bc, roughness: 0.96 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWy = (modelMatrix * vec4(position, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWy;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float pc = vWy * 460.0;
        float pw = fwidth(pc);
        float leafLine = smoothstep(0.5 - pw, 0.5 + pw, abs(fract(pc) - 0.5) * 2.0);
        diffuseColor.rgb *= mix(0.86, mix(0.72, 1.0, leafLine), smoothstep(1.4, 0.35, pw));`);
  };
  return m;
}

export class Book {
  /** @param {number} nSpreads how many double pages the book has */
  constructor(renderer, nSpreads) {
    this.n = nSpreads;
    this.spread = 0;
    this.turning = false;
    this.group = new THREE.Group();
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();

    const cloth = new THREE.CanvasTexture(clothCanvas('#1b2638'));
    cloth.colorSpace = THREE.SRGBColorSpace;
    cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
    cloth.repeat.set(3, 4);
    const clothMat = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.88, metalness: 0 });
    const boardGeo = new THREE.BoxGeometry(PW + OVER, BOARD, PH + OVER * 2);
    const edgeMat = edgeMaterial();
    // page images are redrawn often, so their textures skip the slow sRGB upload (see decodeMapInShader)
    const paperMat = () => decodeMapInShader(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0 }));

    // ---- right half: fixed on the desk ----
    this.right = new THREE.Group();
    const backBoard = new THREE.Mesh(boardGeo, clothMat);
    backBoard.position.set((PW + OVER) / 2, BOARD / 2, 0);
    this.blockR = new THREE.Group();
    this.blockR.position.y = BOARD;
    this.pageR = new THREE.Mesh(pageGeometry(1), paperMat());
    this.pageR.position.y = 0.006;
    this.blockR.add(new THREE.Mesh(blockGeometry(1), edgeMat), this.pageR);
    this.right.add(backBoard, this.blockR);

    // ---- left half: swings about the middle of the spine when the cover opens ----
    this.pivotY = BOARD + (T_MIN * 2 + T_SPAN) / 2;
    this.left = new THREE.Group();
    this.left.position.y = this.pivotY;
    const leftInner = new THREE.Group();
    leftInner.position.y = -this.pivotY;
    const frontBoard = new THREE.Mesh(boardGeo, clothMat);
    frontBoard.position.set(-(PW + OVER) / 2, BOARD / 2, 0);
    this.blockL = new THREE.Group();
    this.blockL.position.y = BOARD;
    this.pageL = new THREE.Mesh(pageGeometry(-1), paperMat());
    this.pageL.position.y = 0.006;
    this.blockL.add(new THREE.Mesh(blockGeometry(-1), edgeMat), this.pageL);

    const art = new THREE.CanvasTexture(coverArt());
    art.colorSpace = THREE.SRGBColorSpace;
    art.anisotropy = this.maxAniso;
    const artGeo = new THREE.PlaneGeometry(PW + OVER, PH + OVER * 2);
    artGeo.rotateX(Math.PI / 2); artGeo.rotateY(Math.PI);     // faces down while open, reads right way up when closed
    const artMesh = new THREE.Mesh(artGeo, new THREE.MeshStandardMaterial({ map: art, roughness: 0.7, metalness: 0.15 }));
    artMesh.position.set(-(PW + OVER) / 2, -0.0008, 0);
    leftInner.add(frontBoard, this.blockL, artMesh);
    this.left.add(leftInner);

    // spine: a strip under the gutter once open, a wall while the book is shut
    const spineH = BOARD * 2 + T_MIN * 2 + T_SPAN;
    this.spine = new THREE.Group();
    const spineWall = new THREE.Mesh(new THREE.BoxGeometry(0.022, spineH, PH + OVER * 2), clothMat);
    spineWall.position.set(-0.011, spineH / 2, 0);
    this.spine.add(spineWall);

    // ---- the turning leaf ----
    const nV = (LEAF_SEG + 1) * 2;
    this.leafPos = new THREE.BufferAttribute(new Float32Array(nV * 3), 3);
    this.leafNrm = new THREE.BufferAttribute(new Float32Array(nV * 3), 3);
    const uvF = new Float32Array(nV * 2), uvB = new Float32Array(nV * 2), idx = [];
    for (let i = 0; i <= LEAF_SEG; i++) {
      const u = i / LEAF_SEG;
      uvF.set([u, 1, u, 0], i * 4);
      uvB.set([1 - u, 1, 1 - u, 0], i * 4);
      if (i < LEAF_SEG) { const a = i * 2, b = a + 1, c = a + 2, e = a + 3; idx.push(a, b, c, b, e, c); }
    }
    const mkLeafGeo = (uv) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', this.leafPos);
      g.setAttribute('normal', this.leafNrm);
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      return g;
    };
    this.leafFront = new THREE.Mesh(mkLeafGeo(uvF), paperMat());
    this.leafBack = new THREE.Mesh(mkLeafGeo(uvB), paperMat());
    this.leafBack.material.side = THREE.BackSide;
    this.leafFront.material.shadowSide = THREE.DoubleSide;
    this.leaf = new THREE.Group();
    this.leaf.add(this.leafFront, this.leafBack);
    this.leaf.visible = false;
    this.leafFront.frustumCulled = this.leafBack.frustumCulled = false;

    this.group.add(this.right, this.left, this.spine, this.leaf);
    this.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.leafBack.castShadow = false;
    this.pageL.castShadow = this.pageR.castShadow = false;

    this._tmpN = new THREE.Vector3();
    this.setThickness(0);
    this.setOpen(1);
  }

  thick(side, s = this.spread) {
    const f = this.n > 1 ? s / (this.n - 1) : 0;
    return T_MIN + T_SPAN * (side === 'L' ? f : 1 - f);
  }

  /** Block thicknesses for a (possibly fractional) spread position. */
  setThickness(s) {
    this.tL = this.thick('L', s); this.tR = this.thick('R', s);
    this.blockL.scale.y = this.tL; this.blockR.scale.y = this.tR;
  }

  /** World height of the flat part of a page. */
  topY(side) { return BOARD + (side === 'L' ? this.tL : this.tR) + 0.0012; }

  /** 0 = shut with the cover on top, 1 = lying open. */
  setOpen(k) {
    this.open = k;
    this.left.rotation.z = -Math.PI * (1 - k);
    this.spine.rotation.z = (Math.PI / 2) * k;
    this.spine.visible = k < 0.999;
  }

  setPage(side, tex) {
    const m = (side === 'L' ? this.pageL : this.pageR).material;
    if (m.map !== tex) { m.map = tex; m.needsUpdate = true; }
  }

  /** Shape the leaf for turn progress t (0 = lying on the right, 1 = lying on the left). */
  _leafShape(t, sFrom, sTo) {
    const k = 0.55, ds = PW / LEAF_SEG;
    const sMix = lerp(sFrom, sTo, smooth(t));
    const tR = this.thick('R', sMix), tL = this.thick('L', sMix);
    const tBlock = lerp(tR, tL, smooth(t));
    const y0 = BOARD + tBlock + 0.004 + 0.012 * Math.sin(Math.PI * t);
    const P = this.leafPos.array;
    let x = 0, y = 0, prev = null;
    for (let i = 0; i <= LEAF_SEG; i++) {
      const s = i * ds;
      // the free edge leads, the bound edge follows: the page peels up and rolls down
      const u = clamp(t * (1 + k) - k * (1 - s / PW));
      const th = Math.PI * ease.inOutSine(u);
      if (prev !== null) { const mid = (prev + th) / 2; x += ds * Math.cos(mid); y += ds * Math.sin(mid); }
      prev = th;
      const c = Math.cos(th);
      const yy = y0 + y - tBlock * (1 - dipAt(s)) * c * c;
      P.set([x, yy, -PH / 2, x, yy, PH / 2], i * 6);
    }
    this.leafPos.needsUpdate = true;
    // normals from the profile
    const N = this.leafNrm.array;
    for (let i = 0; i <= LEAF_SEG; i++) {
      const a = Math.max(0, i - 1), b = Math.min(LEAF_SEG, i + 1);
      const dx = P[b * 6] - P[a * 6], dy = P[b * 6 + 1] - P[a * 6 + 1];
      const l = Math.hypot(dx, dy) || 1;
      N.set([-dy / l, dx / l, 0, -dy / l, dx / l, 0], i * 6);
    }
    this.leafNrm.needsUpdate = true;
  }

  /**
   * Turn one leaf. `tex` supplies the four faces involved:
   *   forward:  front = current right page, back = next left page, under = next right page
   *   backward: back = current left page, front = previous right page, under = previous left page
   */
  async turn(dir, tex, dur = 0.95, easing = ease.inOut) {
    if (this.turning) return false;
    const from = this.spread, to = from + dir;
    if (to < 0 || to >= this.n) return false;
    this.turning = true;
    this.leafFront.material.map = tex.front; this.leafFront.material.needsUpdate = true;
    this.leafBack.material.map = tex.back; this.leafBack.material.needsUpdate = true;
    this._leafShape(dir > 0 ? 0 : 1, from, to);
    this.leaf.visible = true;
    this.setPage(dir > 0 ? 'R' : 'L', tex.under);
    await tween(dur, (k) => {
      const t = dir > 0 ? k : 1 - k;
      const s = lerp(from, to, k);
      this.setThickness(s);
      this._leafShape(t, dir > 0 ? from : to, dir > 0 ? to : from);
    }, easing);
    this.setPage(dir > 0 ? 'L' : 'R', dir > 0 ? tex.back : tex.front);
    this.leaf.visible = false;
    this.spread = to;
    this.setThickness(to);
    this.turning = false;
    return true;
  }

  /** Jump without animation. */
  setSpread(s) { this.spread = s; this.setThickness(s); }
}
