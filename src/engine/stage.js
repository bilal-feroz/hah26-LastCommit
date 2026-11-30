// The room the book lives in: a walnut desk, a brass banker's lamp, and the light they share.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry32, lerp } from './util.js';

function woodCanvas(size = 2048) {
  const rnd = mulberry32(20261130);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');

  // planks run along x; each has its own tone
  const planks = 5, ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const tone = lerp(0.86, 1.1, rnd());
    g.fillStyle = `rgb(${Math.round(98 * tone)}, ${Math.round(62 * tone)}, ${Math.round(36 * tone)})`;
    g.fillRect(0, i * ph, size, ph + 1);
  }
  // long grain streaks, light and dark, wandering slightly
  for (let i = 0; i < 2600; i++) {
    const y0 = rnd() * size, x0 = rnd() * size - size * 0.3, len = lerp(size * 0.15, size * 1.1, rnd());
    const amp = lerp(1, 14, rnd() * rnd()), freq = lerp(0.002, 0.008, rnd()), ph0 = rnd() * 6.28;
    const dark = rnd() < 0.62;
    g.strokeStyle = dark ? `rgba(38, 20, 8, ${lerp(0.03, 0.2, rnd() * rnd())})` : `rgba(196, 140, 86, ${lerp(0.02, 0.12, rnd() * rnd())})`;
    g.lineWidth = lerp(0.6, 3.4, rnd() * rnd());
    g.beginPath();
    for (let x = 0; x <= len; x += 24) {
      const y = y0 + Math.sin((x0 + x) * freq + ph0) * amp;
      if (x === 0) g.moveTo(x0 + x, y); else g.lineTo(x0 + x, y);
    }
    g.stroke();
  }
  // cathedral grain: a few stretched arches per plank
  for (let i = 0; i < 9; i++) {
    const cx = rnd() * size, cy = (Math.floor(rnd() * planks) + 0.5) * ph;
    for (let k = 1; k < 9; k++) {
      g.strokeStyle = `rgba(40, 21, 9, ${0.05 + 0.02 * (k % 2)})`;
      g.lineWidth = 1.4;
      g.beginPath();
      g.ellipse(cx, cy, k * 58, k * 7.5, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  // seams between planks
  for (let i = 1; i < planks; i++) {
    g.fillStyle = 'rgba(20, 10, 4, 0.55)';
    g.fillRect(0, i * ph - 1.5, size, 3);
    g.fillStyle = 'rgba(220, 170, 120, 0.06)';
    g.fillRect(0, i * ph + 1.5, size, 2);
  }
  return c;
}

function lathe(points, segments = 40) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
}

function buildLamp() {
  const lamp = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb98a3a, metalness: 1, roughness: 0.34 });
  const brassDark = new THREE.MeshStandardMaterial({ color: 0x8a6425, metalness: 1, roughness: 0.48 });

  // a stepped brass foot: two rounded slabs and a turned boss
  const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.05, 0.5, 4, 0.018), brassDark);
  plinth.position.y = 0.025;
  const step = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.045, 0.32, 4, 0.018), brass);
  step.position.y = 0.07;
  const boss = new THREE.Mesh(lathe([[0, 0.09], [0.11, 0.09], [0.1, 0.11], [0.06, 0.13], [0.045, 0.17], [0, 0.17]]), brass);
  lamp.add(plinth, step, boss);

  const stem = new THREE.Mesh(lathe([[0.032, 0.1], [0.032, 0.5], [0.05, 0.53], [0.05, 0.56], [0.03, 0.59], [0.03, 1.22], [0.045, 1.25], [0.03, 1.3], [0, 1.3]]), brass);
  lamp.add(stem);

  // yoke: a bar across the top of the stem with two arms that carry the shade
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 12), brass);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.27, 0);
  lamp.add(bar);
  for (const sx of [-1, 1]) {
    // each arm leans forward from the bar to the end of the shade
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.33, 10), brass);
    arm.position.set(sx * 0.44, 1.385, 0.11);
    arm.rotation.x = 0.76;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), brass);
    finial.position.set(sx * 0.46, 1.27, 0);
    lamp.add(arm, finial);
  }

  // shade: half a green glass barrel, white inside
  const shade = new THREE.Group();
  shade.position.set(0, 1.5, 0.22);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c5a33, emissive: 0x18a85a, emissiveIntensity: 0, roughness: 0.18, metalness: 0.1, side: THREE.FrontSide });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.9, side: THREE.BackSide });
  const barrel = new THREE.CylinderGeometry(0.2, 0.2, 0.98, 32, 1, true, -Math.PI / 2, Math.PI);
  barrel.rotateZ(Math.PI / 2);
  shade.add(new THREE.Mesh(barrel, glassMat), new THREE.Mesh(barrel, innerMat));
  for (const sx of [-1, 1]) {
    const cap = new THREE.CircleGeometry(0.2, 24, 0, Math.PI);
    cap.rotateY(sx * Math.PI / 2);
    const m = new THREE.Mesh(cap, glassMat.clone());
    m.material.side = THREE.DoubleSide;
    m.position.x = sx * 0.49;
    shade.add(m);
    shade.userData.caps = (shade.userData.caps || []).concat(m.material);
  }
  const rimGeo = new THREE.BoxGeometry(1.0, 0.014, 0.014);
  for (const sz of [-1, 1]) {
    const rim = new THREE.Mesh(rimGeo, brass);
    rim.position.set(0, 0, sz * 0.2);
    shade.add(rim);
  }
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.5, 6, 16), bulbMat);
  bulb.rotation.z = Math.PI / 2;
  bulb.position.y = 0.06;
  shade.add(bulb);
  shade.rotation.x = 0.16;
  lamp.add(shade);

  // pull chain
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.42, 6), brass);
  chain.position.set(0.3, 1.28, 0.3);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), brass);
  knob.position.set(0.3, 1.06, 0.3);
  lamp.add(chain, knob);

  lamp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  lamp.userData = { glassMat, innerMat, bulbMat, caps: shade.userData.caps, knob, chain };
  return lamp;
}

export function buildStage(scene, renderer) {
  scene.background = new THREE.Color(0x070504);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.04;
  pmrem.dispose();

  // desk
  const canvas = woodCanvas();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  map.repeat.set(3.2, 2.4);
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = bump.wrapT = THREE.MirroredRepeatWrapping;
  bump.repeat.copy(map.repeat);
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 22),
    new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1.4, roughness: 0.5, metalness: 0.0 }),
  );
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(0, 0, -1.5);
  desk.receiveShadow = true;
  scene.add(desk);

  // lamp, behind and a little left of the book
  const lamp = buildLamp();
  lamp.position.set(-0.55, 0, -2.75);
  lamp.rotation.y = 0.14;
  lamp.scale.setScalar(1.12);
  scene.add(lamp);

  // The light that does the work. It sits higher than the visible lamp so shadows stay short and legible.
  const key = new THREE.SpotLight(0xffecd4, 0, 0, 0.62, 0.95, 1.4);
  key.position.set(-1.35, 4.7, -2.9);
  key.target.position.set(0.15, 0, 0.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2.2;
  key.shadow.camera.far = 9;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.012;
  key.shadow.radius = 4;
  scene.add(key, key.target);

  // warm pool directly under the shade
  const pool = new THREE.PointLight(0xffc98a, 0, 6, 2);
  pool.position.set(-0.55, 1.5, -2.45);
  scene.add(pool);

  const fill = new THREE.HemisphereLight(0x9fb2d8, 0x2a1a10, 0.05);
  scene.add(fill);

  const KEY = 34, POOL = 5.5;
  const stage = {
    desk, lamp, key, pool, fill, level: 0,
    /** 0 = dark room, 1 = lamp fully on. */
    setLamp(k) {
      stage.level = k;
      key.intensity = KEY * k;
      pool.intensity = POOL * k;
      fill.intensity = lerp(0.05, 0.42, k);
      scene.environmentIntensity = lerp(0.04, 0.22, k);
      const u = lamp.userData;
      u.glassMat.emissiveIntensity = 1.15 * k;
      for (const m of u.caps) m.emissiveIntensity = 1.15 * k;
      u.innerMat.emissiveIntensity = 2.2 * k;
      u.bulbMat.color.setRGB(7 * k, 5.4 * k, 3.4 * k);
    },
  };
  stage.setLamp(0);
  return stage;
}
