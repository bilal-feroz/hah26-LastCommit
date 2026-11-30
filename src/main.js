import '@fontsource-variable/source-serif-4/wght.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/caveat/wght.css';
import './style.css';

import * as THREE from 'three';
import { Pipeline } from './engine/pipeline.js';
import { buildStage } from './engine/stage.js';
import { Book, PW, PH } from './engine/book.js';
import { CameraRig, pose } from './engine/camera.js';
import { updateTweens } from './engine/util.js';
import { inkMaterial, INK_LAYER, inkU } from './engine/ink.js';

const canvas = document.getElementById('stage');
const pipe = new Pipeline(canvas);
const scene = new THREE.Scene();
const stage = buildStage(scene, pipe.renderer);
const rig = new CameraRig(innerWidth / innerHeight);

const book = new Book(pipe.renderer, 9);
scene.add(book.group);

// --- temporary: blank paper and a few ink solids to judge the look ---
const blank = document.createElement('canvas');
blank.width = 64; blank.height = 64;
blank.getContext('2d').fillStyle = '#f1e7d0';
blank.getContext('2d').fillRect(0, 0, 64, 64);
const paper = new THREE.CanvasTexture(blank);
paper.colorSpace = THREE.SRGBColorSpace;
book.setPage('L', paper); book.setPage('R', paper);
book.setSpread(3);

const fig = new THREE.Group();
fig.position.set(0.78, book.topY('R'), -0.35);
const ink = inkMaterial();
const add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, ink); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; m.layers.enable(INK_LAYER); fig.add(m); return m; };
add(new THREE.BoxGeometry(1.2, 0.04, 0.8), 0, 0.02, 0);
add(new THREE.BoxGeometry(0.3, 0.2, 0.2), -0.3, 0.14, 0.1);
add(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 32), 0.1, 0.19, -0.1);
add(new THREE.SphereGeometry(0.12, 32, 24), 0.4, 0.16, 0.15);
scene.add(fig);
fig.updateMatrixWorld(true);
inkU.uFigMat.value.copy(fig.matrixWorld);
inkU.uFigInv.value.copy(fig.matrixWorld).invert();

stage.setLamp(1);
rig.snap(pose([0, 0.1, 0.12], 5.4, 0, 0.95));

function resize() {
  pipe.resize(innerWidth, innerHeight);
  rig.setAspect(innerWidth / innerHeight);
}
addEventListener('resize', resize);
resize();

addEventListener('pointermove', (e) => rig.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));

document.getElementById('veil').classList.add('gone');

let last = performance.now(), time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; time += dt;
  updateTweens(dt);
  rig.update(dt);
  pipe.render(scene, rig.camera, time, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// handy while building
window.__prayog = { scene, book, rig, stage, pipe, pose };
