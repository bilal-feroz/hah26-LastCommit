// The ink look: every figure in the book is white paper, shaded only by pen hatching.
//
// Three pieces work together:
//   1. `inkMaterial`   paints an object as paper and hatches it by how much light it gets
//                      (a fixed "drawing light" plus the desk lamp's real shadow map).
//   2. `gBufferMaterial` writes normal + depth + pen progress for the same objects, so the
//                      compositor (pipeline.js) can find their outlines and draw them in ink.
//   3. shared uniforms let one figure be "drawn" by a pen (uPen) and then filled in (uFill),
//      and let it be squashed flat onto the page without its shading changing (uFigInv / uFigMat).

import * as THREE from 'three';

export const INK_LAYER = 1;

export const inkU = {
  uPen: { value: 1 },                       // 0..1: how far the pen has got through the figure
  uFill: { value: 1 },                      // 0..1: paper fill (0 = bare line drawing on the page)
  uFigInv: { value: new THREE.Matrix4() },  // world -> figure space (undoes the flattening shear)
  uFigMat: { value: new THREE.Matrix4() },  // figure space -> world, as if it stood up straight
  uKeyDir: { value: new THREE.Vector3(-0.46, 0.71, -0.52).normalize() },
  uHatch: { value: 74 },                    // hatch lines per world unit
  uPaper: { value: new THREE.Color(1.06, 1.045, 1.0) },
  uInkCol: { value: new THREE.Color(0.055, 0.062, 0.085) },
};

const NOISE = /* glsl */ `
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}`;

const inkVert = /* glsl */ `
attribute float aPen;
uniform mat4 uFigInv;
varying vec3 vFig;
varying vec3 vNFig;
varying float vPen;
#include <common>
#include <shadowmap_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  mat4 rel = uFigInv * m;
  vFig = (rel * vec4(position, 1.0)).xyz;
  vNFig = mat3(rel) * normal;
  vPen = aPen;
}`;

const inkFrag = /* glsl */ `
uniform vec3 uTint;
uniform float uShade;
uniform float uPen;
uniform float uFill;
uniform vec3 uKeyDir;
uniform float uHatch;
uniform vec3 uPaper;
uniform vec3 uInkCol;
varying vec3 vFig;
varying vec3 vNFig;
varying float vPen;
#include <common>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${NOISE}

// One family of parallel pen strokes. Width grows with darkness; strokes wobble and thin out like a real nib.
float strokes(vec3 p, vec3 n, vec3 dirA, vec3 dirB, float freq, float width) {
  vec3 dir = abs(dot(n, dirA)) > 0.9 ? dirB : dirA;   // never hatch a face edge-on to the stroke planes
  float c = dot(p, dir) * freq + 0.42 * vnoise(p.xz * 11.0 + p.y * 8.0);
  float w = fwidth(c);
  float d = abs(fract(c) - 0.5);
  float nib = width * (0.72 + 0.5 * vnoise(vec2(c * 0.13, dot(p, dir.zxy) * 5.0)));
  float line = 1.0 - smoothstep(nib - w, nib + w, d);
  return mix(line, nib * 2.0, smoothstep(0.5, 1.0, w));   // too small to resolve: fall back to flat tone
}

void main() {
  float pen = smoothstep(vPen - 0.01, vPen + 0.01, uPen);
  float alpha = uFill * pen;
  if (alpha < 0.004) discard;

  vec3 n = normalize(vNFig);
  if (!gl_FrontFacing) n = -n;

  // Faces turned from the lamp get one layer of hatching, never black: this is a drawing, not a render.
  float ndl = dot(n, uKeyDir);
  float lit = smoothstep(-0.35, 0.6, ndl);
  float shadow = mix(1.0, getShadowMask(), smoothstep(0.02, 0.3, ndl));
  float tone = clamp(mix(0.47, 1.0, lit) * mix(0.5, 1.0, shadow) - uShade, 0.0, 1.0);

  float w1 = smoothstep(0.84, 0.2, tone) * 0.2;
  float w2 = smoothstep(0.3, 0.02, tone) * 0.18;
  float h = 0.0;
  if (w1 > 0.002) h = strokes(vFig, n, normalize(vec3(1.0, 0.8, 0.6)), normalize(vec3(0.2, 1.0, -0.7)), uHatch, w1);
  if (w2 > 0.002) h = max(h, strokes(vFig, n, normalize(vec3(-0.7, 0.75, 0.85)), normalize(vec3(1.0, 0.3, 0.2)), uHatch * 0.91, w2));

  vec3 paper = uPaper * uTint * mix(0.84, 1.0, smoothstep(0.1, 0.9, tone));
  vec3 col = mix(paper, uInkCol, h * 0.84);
  gl_FragColor = vec4(col, alpha);
}`;

/** Paper-and-hatching material. `tint` washes the paper with a little colour; `shade` darkens it overall. */
export function inkMaterial({ tint = 0xffffff, shade = 0, side = THREE.FrontSide } = {}) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: inkVert,
    fragmentShader: inkFrag,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      { uTint: { value: new THREE.Color(tint) }, uShade: { value: shade } },
    ]),
    lights: true,
    side,
  });
  for (const k of Object.keys(inkU)) mat.uniforms[k] = inkU[k];
  mat.userData.ink = true;
  return mat;
}

// ---------------------------------------------------------------------------------------------
// G-buffer: view-space normal (octahedral), 1/depth, pen progress. Rendered with scene.overrideMaterial
// for objects on INK_LAYER only. Depth and normals are taken from the *unflattened* figure so the
// outlines stay the same while the drawing lies flat on the page.
// ---------------------------------------------------------------------------------------------
const gVert = /* glsl */ `
attribute float aPen;
uniform mat4 uFigInv;
uniform mat4 uFigMat;
varying vec3 vN;
varying float vZ;
varying float vPen;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = m * instanceMatrix;
  #endif
  mat4 rel = uFigInv * m;
  vec4 upright = viewMatrix * (uFigMat * (rel * vec4(position, 1.0)));
  vZ = -upright.z;
  vN = mat3(viewMatrix) * (mat3(uFigMat) * (mat3(rel) * normal));
  vPen = aPen;
  gl_Position = projectionMatrix * viewMatrix * (m * vec4(position, 1.0));
}`;

const gFrag = /* glsl */ `
uniform float uPen;
varying vec3 vN;
varying float vZ;
varying float vPen;
vec2 octEncode(vec3 n) {
  n /= (abs(n.x) + abs(n.y) + abs(n.z));
  vec2 e = n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return e * 0.5 + 0.5;
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float pen = smoothstep(vPen - 0.01, vPen + 0.01, uPen);
  gl_FragColor = vec4(octEncode(n), 1.0 / max(vZ, 1e-4), pen);
}`;

export function gBufferMaterial() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: gVert,
    fragmentShader: gFrag,
    uniforms: { uPen: inkU.uPen, uFigInv: inkU.uFigInv, uFigMat: inkU.uFigMat },
    side: THREE.DoubleSide,
  });
  return mat;
}

// ---------------------------------------------------------------------------------------------
// Glass: a bulb or a lens is just its outline, so draw only the rim where the surface turns away.
// ---------------------------------------------------------------------------------------------
const glassVert = /* glsl */ `
attribute float aPen;
varying vec3 vN;
varying vec3 vV;
varying float vPen;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal;
  vV = -mv.xyz;
  vPen = aPen;
  gl_Position = projectionMatrix * mv;
}`;

const glassFrag = /* glsl */ `
uniform float uPen;
uniform float uFill;
uniform vec3 uInkCol;
uniform vec3 uGlass;
uniform float uRim;
uniform float uBody;
varying vec3 vN;
varying vec3 vV;
varying float vPen;
void main() {
  float pen = smoothstep(vPen - 0.01, vPen + 0.01, uPen);
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = smoothstep(uRim, uRim + 0.16, f);
  float body = uBody * (0.35 + 0.65 * f * f) * uFill;
  float a = max(rim * 0.9, body) * pen;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(uGlass, uInkCol, rim), a);
}`;

export function glassMaterial({ rim = 0.74, body = 0.16, color = 0xdfeaf2 } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: glassVert,
    fragmentShader: glassFrag,
    uniforms: {
      uPen: inkU.uPen, uFill: inkU.uFill, uInkCol: inkU.uInkCol,
      uGlass: { value: new THREE.Color(color) }, uRim: { value: rim }, uBody: { value: body },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Energy made visible: an unlit colour brighter than paper white, so the bloom pass picks it up. */
export function glowMaterial(color, strength = 3.2, opts = {}) {
  const c = new THREE.Color(color).multiplyScalar(strength);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: 1, ...opts });
}

/**
 * Decode a material's colour map from sRGB in its shader instead of at upload.
 * Chrome sends an sRGB canvas texture to the GPU through a slow path (tens of milliseconds for a page);
 * the same canvas as plain RGBA goes in about a millisecond. Pages, notes and flaps are redrawn while
 * things are moving, so they use this and leave their textures with no colour space set.
 */
export function decodeMapInShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D( map, vMapUv );
  sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb / 12.92, pow( ( sampledDiffuseColor.rgb + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, sampledDiffuseColor.rgb ) );
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  material.customProgramCacheKey = () => 'map-srgb-in-shader';
  return material;
}

export const COLORS = {
  ink: 0x121722,
  electron: 0x2f7bff,   // moving charge
  warm: 0xff8a2a,       // light and heat
  kinetic: 0x18c4dc,    // motion
  field: 0xff3fb4,      // field lines from positive charge
  north: 0xe8233a,
  south: 0x2f7bff,
  gold: 0xffcf1a,
  green: 0x26c75a,
  violet: 0x8a4dff,
};
