// Frame pipeline: lit scene (and, under the reading glass, the same scene magnified) -> ink G-buffer -> bloom -> composite.
// The compositor is where the drawing happens: it finds outlines in the G-buffer and inks them,
// adds the glow of anything brighter than paper, then tone-maps onto the screen.

import * as THREE from 'three';
import { INK_LAYER, gBufferMaterial, inkU } from './ink.js';

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BRIGHT_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
  c += texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
  c *= 0.25;
  float peak = max(c.r, max(c.g, c.b));
  float k = max(peak - uThreshold, 0.0) / max(peak, 1e-4);
  gl_FragColor = vec4(min(c * k, vec3(24.0)), 1.0);
}`;

const BLUR_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
  c += texture2D(tSrc, vUv + uDir * 1.384615).rgb * 0.316216;
  c += texture2D(tSrc, vUv - uDir * 1.384615).rgb * 0.316216;
  c += texture2D(tSrc, vUv + uDir * 3.230769).rgb * 0.070270;
  c += texture2D(tSrc, vUv - uDir * 3.230769).rgb * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

const COPY_FRAG = /* glsl */ `
uniform sampler2D tSrc;
varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tSrc, vUv).rgb, 1.0); }`;

const EDGE_FRAG = /* glsl */ `
uniform sampler2D tInk;
uniform vec2 uRes;
uniform float uLine;
varying vec2 vUv;
vec3 octDecode(vec2 e) {
  e = e * 2.0 - 1.0;
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.0);
  n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t);
  return normalize(n);
}
void main() {
  vec2 px = 1.0 / uRes;
  float r = uLine;
  vec4 c0 = texture2D(tInk, vUv);
  vec4 a = texture2D(tInk, vUv + vec2( r,  r) * px);
  vec4 b = texture2D(tInk, vUv + vec2(-r, -r) * px);
  vec4 c = texture2D(tInk, vUv + vec2(-r,  r) * px);
  vec4 d = texture2D(tInk, vUv + vec2( r, -r) * px);
  float dz = abs(a.b + b.b - 2.0 * c0.b) + abs(c.b + d.b - 2.0 * c0.b);
  float zref = max(max(max(a.b, b.b), max(c.b, d.b)), c0.b);
  float eDepth = smoothstep(0.0035, 0.011, dz / max(zref, 1e-5));
  float dn = (1.0 - dot(octDecode(a.rg), octDecode(b.rg))) + (1.0 - dot(octDecode(c.rg), octDecode(d.rg)));
  float eNorm = smoothstep(0.10, 0.42, dn);
  float seen = max(max(max(a.a, b.a), max(c.a, d.a)), c0.a);
  gl_FragColor = vec4(0.0, 0.0, 0.0, max(eDepth, eNorm) * seen);
}`;

const COMPOSITE_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tInk;
uniform sampler2D tBloomA;
uniform sampler2D tBloomB;
uniform vec2 uRes;
uniform float uTime;
uniform float uLine;
uniform float uBloom;
uniform float uExposure;
uniform float uVignette;
uniform float uFade;
uniform float uEdge;
uniform vec3 uInkCol;
uniform sampler2D tLens;
uniform vec4 uLens;      // the reading glass: centre (uv), how far it has come down (0..1), corner radius (pixels)
uniform vec2 uLensHalf;  // half its width and height (pixels)
varying vec2 vUv;

float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
vec3 octDecode(vec2 e) {
  e = e * 2.0 - 1.0;
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.0);
  n.xy += vec2(n.x >= 0.0 ? -t : t, n.y >= 0.0 ? -t : t);
  return normalize(n);
}
// Khronos PBR Neutral: keeps paper the colour of paper, only rolls off the highlights.
vec3 neutral(vec3 color) {
  const float start = 0.8 - 0.04;
  const float desat = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < start) return color;
  float d = 1.0 - start;
  float newPeak = 1.0 - d * d / (peak + d - start);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desat * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}
// signed distance to a box with rounded corners: negative inside
float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  vec2 px = 1.0 / uRes;
  vec2 frag = vUv * uRes;

  // A hand never draws a perfectly straight line: let every outline wander by a fraction of a pixel.
  vec2 wob = (vec2(vnoise(frag / 19.0), vnoise(frag / 19.0 + 41.0)) - 0.5) * 2.2 * px;
  vec2 uv = vUv + wob;
  float r = uLine;

  vec4 c0 = texture2D(tInk, uv);
  vec4 a = texture2D(tInk, uv + vec2( r,  r) * px);
  vec4 b = texture2D(tInk, uv + vec2(-r, -r) * px);
  vec4 c = texture2D(tInk, uv + vec2(-r,  r) * px);
  vec4 d = texture2D(tInk, uv + vec2( r, -r) * px);

  // 1/z is linear across any flat surface, so its second difference is zero there and jumps at a silhouette.
  float dz = abs(a.b + b.b - 2.0 * c0.b) + abs(c.b + d.b - 2.0 * c0.b);
  float zref = max(max(max(a.b, b.b), max(c.b, d.b)), c0.b);
  float eDepth = smoothstep(0.0035, 0.011, dz / max(zref, 1e-5));

  vec3 na = octDecode(a.rg), nb = octDecode(b.rg), nc = octDecode(c.rg), nd = octDecode(d.rg);
  float dn = (1.0 - dot(na, nb)) + (1.0 - dot(nc, nd));
  float eNorm = smoothstep(0.10, 0.42, dn);

  float seen = max(max(max(a.a, b.a), max(c.a, d.a)), c0.a);
  float edge = max(eDepth, eNorm) * seen;
  edge *= 0.84 + 0.16 * vnoise(frag / 2.6);            // slightly dry nib

  vec3 col = texture2D(tColor, vUv).rgb;
  col = mix(col, uInkCol, edge * uEdge);

  vec3 bloom = texture2D(tBloomA, vUv).rgb * 0.55 + texture2D(tBloomB, vUv).rgb * 0.85;
  col += bloom * uBloom;

  // The reading glass: a long bar of glass in a brass frame. Inside it the page is not stretched:
  // it was drawn a second time, magnified.
  if (uLens.z > 0.0) {
    vec2 g = (vUv - uLens.xy) * uRes;                      // pixels from the middle of the glass
    float d = sdBox(g, uLensHalf, uLens.w);
    float rimW = max(3.0, uLensHalf.y * 0.075);
    if (d < rimW * 10.0) {
      vec3 through = texture2D(tLens, clamp(g / (2.0 * uLensHalf) + 0.5, 0.0, 1.0)).rgb;
      through *= 1.0 - 0.13 * smoothstep(-uLensHalf.y * 0.55, 0.0, d);                                   // the thick edge of the glass
      through += 0.04 * smoothstep(1.3, 0.0, length((g - vec2(-0.6, 0.45) * uLensHalf) / uLensHalf.y));   // the lamp, caught in it
      float inside = 1.0 - smoothstep(-1.5, 0.0, d);
      float shade = (1.0 - smoothstep(0.0, rimW * 9.0, sdBox(g - vec2(0.09, -0.16) * uLensHalf.y, uLensHalf, uLens.w))) * (1.0 - inside);
      col *= 1.0 - 0.36 * shade * uLens.z;                                                               // its shadow on the paper
      col = mix(col, through, inside * uLens.z);
      float rim = 1.0 - smoothstep(rimW * 0.5 - 1.5, rimW * 0.5, abs(d - rimW * 0.5));
      float lit = pow(max(0.0, dot(normalize(g / uLensHalf + 1e-5), normalize(vec2(-0.5, 0.86)))), 2.0);
      col = mix(col, vec3(0.5, 0.33, 0.11) * (0.5 + 1.2 * lit), rim * uLens.z);                           // the brass frame
    }
  }

  vec2 q = (vUv - 0.5) * vec2(1.0, 0.86);
  float vig = smoothstep(0.92, 0.22, length(q));
  col *= mix(1.0 - uVignette, 1.0, vig);

  col = neutral(col * uExposure);
  col = toSrgb(col) * uFade;
  col += (hash21(frag + fract(uTime) * 61.0) - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}`;

export class Pipeline {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setClearColor(0x000000, 1);
    r.info.autoReset = true;

    const floatOK = r.extensions.has('EXT_color_buffer_float');
    this.scale = 1;
    this.w = 2; this.h = 2;

    const hdr = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rtColor = new THREE.WebGLRenderTarget(2, 2, { ...hdr, depthBuffer: true, samples: 4 });
    this.rtInk = new THREE.WebGLRenderTarget(2, 2, {
      type: floatOK ? THREE.FloatType : THREE.HalfFloatType,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, samples: 4,
    });
    this.rtA = new THREE.WebGLRenderTarget(2, 2, hdr);
    this.rtA2 = new THREE.WebGLRenderTarget(2, 2, hdr);
    this.rtB = new THREE.WebGLRenderTarget(2, 2, hdr);
    this.rtB2 = new THREE.WebGLRenderTarget(2, 2, hdr);

    // the reading glass: where it is (CSS pixels), how big, how strong, and whether it is wanted
    this.lens = { show: false, k: 0, x: 0, y: 0, w: 520, h: 150, zoom: 2 };
    this.rtLens = new THREE.WebGLRenderTarget(2, 2, { ...hdr, depthBuffer: true, samples: 4 });
    this.lensCam = new THREE.PerspectiveCamera();

    this.gMat = gBufferMaterial();
    this.inkClear = new THREE.Color(0.5, 0.5, 0.0);

    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.fsMesh = new THREE.Mesh(tri, null);
    this.fsMesh.frustumCulled = false;
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.fsMesh);
    this.fsCam = new THREE.Camera();

    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.mBright = mk(BRIGHT_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.18 } });
    this.mBlur = mk(BLUR_FRAG, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.mCopy = mk(COPY_FRAG, { tSrc: { value: null } });
    this.mComp = mk(COMPOSITE_FRAG, {
      tColor: { value: this.rtColor.texture }, tInk: { value: this.rtInk.texture },
      tBloomA: { value: this.rtA.texture }, tBloomB: { value: this.rtB.texture },
      uRes: { value: new THREE.Vector2(2, 2) }, uTime: { value: 0 },
      uLine: { value: 1.1 }, uBloom: { value: 1.0 }, uExposure: { value: 1.0 }, uVignette: { value: 0.42 },
      uFade: { value: 1 }, uEdge: { value: 0.94 }, uInkCol: inkU.uInkCol,
      tLens: { value: this.rtLens.texture }, uLens: { value: new THREE.Vector4(0.5, 0.5, 0, 12) }, uLensHalf: { value: new THREE.Vector2(200, 60) },
    });

    this.mEdge = mk(EDGE_FRAG, { tInk: { value: null }, uRes: { value: new THREE.Vector2(2, 2) }, uLine: { value: 1.4 } });
    this.floatOK = floatOK;
    this._ft = 16; this._slow = 0;
  }

  /**
   * Outline whatever ink objects the camera sees and return the result as RGBA bytes (alpha = ink).
   * Used once per lesson, from straight above, to print the figure's flat drawing onto its page.
   */
  printInk(scene, camera, w, h, line = 1.4) {
    const r = this.renderer;
    if (!this.rtPrintG) {
      this.rtPrintG = new THREE.WebGLRenderTarget(w, h, { type: this.floatOK ? THREE.FloatType : THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, samples: 4 });
      this.rtPrint = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
    }
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.gMat;
    camera.layers.set(INK_LAYER);
    r.setRenderTarget(this.rtPrintG);
    r.setClearColor(this.inkClear, 0);
    r.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    const u = this.mEdge.uniforms;
    u.tInk.value = this.rtPrintG.texture; u.uRes.value.set(w, h); u.uLine.value = line;
    r.setClearColor(0x000000, 0);
    this._pass(this.mEdge, this.rtPrint);
    const px = new Uint8Array(w * h * 4);
    r.readRenderTargetPixels(this.rtPrint, 0, 0, w, h, px);
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 1);
    return px;
  }

  /** Free the print targets once every page has been printed. */
  donePrinting() {
    this.rtPrintG?.dispose(); this.rtPrint?.dispose();
    this.rtPrintG = this.rtPrint = null;
  }

  /** How dark the figure's outlines are drawn (0.94 fresh ink, lower to match a printed page). */
  get inkAlpha() { return this.mComp.uniforms.uEdge.value; }
  set inkAlpha(v) { this.mComp.uniforms.uEdge.value = v; }

  get fade() { return this.mComp.uniforms.uFade.value; }
  set fade(v) { this.mComp.uniforms.uFade.value = v; }

  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const budget = 3.4e6;                                   // pixels we are willing to shade per frame
    const s = Math.min(dpr, Math.sqrt(budget / Math.max(1, cssW * cssH))) * this.scale;
    const w = Math.max(2, Math.round(cssW * s)), h = Math.max(2, Math.round(cssH * s));
    this.cssW = cssW; this.cssH = cssH;
    // the glass is a bar a little under half the window wide, drawn at the screen's own sharpness
    const L = this.lens;
    L.w = Math.max(280, Math.min(680, 0.44 * cssW));
    L.h = Math.max(92, Math.min(190, L.w * 0.29));
    const lw = Math.max(2, Math.round(L.w * (w / cssW))), lh = Math.max(2, Math.round(L.h * (w / cssW)));
    if (this.rtLens.width !== lw || this.rtLens.height !== lh) this.rtLens.setSize(lw, lh);
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.rtColor.setSize(w, h);
    this.rtInk.setSize(w, h);
    const hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1), qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2);
    this.rtA.setSize(hw, hh); this.rtA2.setSize(hw, hh);
    this.rtB.setSize(qw, qh); this.rtB2.setSize(qw, qh);
    this.mComp.uniforms.uRes.value.set(w, h);
    this.mComp.uniforms.uLine.value = Math.max(0.85, Math.min(1.6, h / 1000));
  }

  _pass(mat, target) {
    this.fsMesh.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.fsScene, this.fsCam);
  }

  _blur(src, tmp, w, h) {
    const u = this.mBlur.uniforms;
    u.tSrc.value = src.texture; u.uDir.value.set(1 / w, 0); this._pass(this.mBlur, tmp);
    u.tSrc.value = tmp.texture; u.uDir.value.set(0, 1 / h); this._pass(this.mBlur, src);
  }

  render(scene, camera, time, dt) {
    const r = this.renderer;

    // 1. the lit scene
    r.shadowMap.needsUpdate = true;
    camera.layers.set(0);
    r.setRenderTarget(this.rtColor);
    r.setClearColor(0x000000, 1);
    r.render(scene, camera);

    // 1b. the reading glass: the same scene once more, through a camera that sees only the patch under it,
    // so the words in it are drawn at full sharpness rather than enlarged from the frame
    const L = this.lens;
    L.k += ((L.show ? 1 : 0) - L.k) * (1 - Math.exp(-16 * dt));
    if (L.k < 0.004) L.k = 0;
    if (L.k > 0) {
      const cam = this.lensCam, vw = L.w / L.zoom, vh = L.h / L.zoom;
      cam.copy(camera, false);
      cam.setViewOffset(this.cssW, this.cssH, L.x - vw / 2, L.y - vh / 2, vw, vh);
      r.setRenderTarget(this.rtLens);
      r.render(scene, cam);
    }
    const grow = (0.86 + 0.14 * L.k * (2 - L.k)) * (this.w / this.cssW) * 0.5;
    this.mComp.uniforms.uLens.value.set(L.x / this.cssW, 1 - L.y / this.cssH, L.k, Math.min(L.h * 0.16, 16) * (this.w / this.cssW));
    this.mComp.uniforms.uLensHalf.value.set(L.w * grow, L.h * grow);

    // 2. outlines source: ink objects only, normal + depth + pen
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.gMat;
    camera.layers.set(INK_LAYER);
    r.setRenderTarget(this.rtInk);
    r.setClearColor(this.inkClear, 0);
    r.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;
    camera.layers.set(0);
    r.setClearColor(0x000000, 1);

    // 3. bloom: everything brighter than paper, blurred at half and quarter size
    const b = this.mBright.uniforms;
    b.tSrc.value = this.rtColor.texture; b.uTexel.value.set(1 / this.w, 1 / this.h);
    this._pass(this.mBright, this.rtA);
    this._blur(this.rtA, this.rtA2, this.rtA.width, this.rtA.height);
    this.mCopy.uniforms.tSrc.value = this.rtA.texture;
    this._pass(this.mCopy, this.rtB);
    this._blur(this.rtB, this.rtB2, this.rtB.width, this.rtB.height);
    this._blur(this.rtB, this.rtB2, this.rtB.width, this.rtB.height);

    // 4. ink the outlines, add the glow, tone-map to the screen
    this.mComp.uniforms.uTime.value = time;
    this._pass(this.mComp, null);

    // Keep the book smooth on a projector laptop: if frames run long, shade fewer pixels.
    this._ft += (dt * 1000 - this._ft) * 0.05;
    if (this._ft > 30 && this.scale > 0.6) {
      if (++this._slow > 90) { this.scale *= 0.86; this._slow = 0; this.resize(this.cssW, this.cssH); }
    } else this._slow = 0;
  }
}
