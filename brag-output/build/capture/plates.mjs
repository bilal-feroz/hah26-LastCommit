// Plates and sounds from the real book: bare paper, bare desk, and each of the book's own sound effects on its own.
import { open } from './rig.mjs';
import path from 'node:path';
import fs from 'node:fs';
const out = path.resolve(import.meta.dirname, '..', 'plates');
fs.mkdirSync(out, { recursive: true });
const cap = await open({ name: 'plates', query: '?s=2&voice=0', dpr: 2, outDir: out });
await cap.page.mouse.click(500, 40);
for (let i = 0; i < 200; i++) { if (await cap.js(() => !!window.__prayog.kit.figure?.live)) break; await cap.frames(1, { grab: false }); }
await cap.frames(150, { grab: false });          // the greeting shot has gone round
await cap.takeCamera();
const POSES = {
  'paper-a': { abs: [0.80, 0.13, 0.64], d: 0.95, az: 0, el: 1.5 },
  'paper-b': { abs: [0.86, 0.13, 0.66], d: 0.8, az: 0.0, el: 1.45 },
  'paper-c': { abs: [0.78, 0.13, 0.60], d: 1.15, az: 0.0, el: 1.5 },
  'desk-a': { abs: [-2.2, 0.0, 0.2], d: 1.5, az: 0.3, el: 0.95 },
  'desk-b': { abs: [-2.3, 0.0, 1.0], d: 1.9, az: 0.0, el: 1.25 },
  'desk-c': { abs: [0.0, 0.0, 1.75], d: 1.3, az: 0.0, el: 1.35 },
  'desk-d': { abs: [2.3, 0.0, 0.6], d: 1.8, az: -0.2, el: 1.1 },
};
for (const [k, p] of Object.entries(POSES)) { await cap.pose(p, 0); await cap.frames(2, { grab: false }); await cap.still(path.join(out, `${k}.jpg`)); }
await cap.frames(2);                               // the sound track starts here
const SOUNDS = [['page'], ['pen', 1.2], ['pen', 2.2], ['lift'], ['stamp'], ['tick'], ['chime'], ['flap'], ['cover'], ['click'], ['riffle'], ['launch'], ['land'], ['no']];
const table = [];
let t = 2 / 30;
for (const [name, arg] of SOUNDS) {
  await cap.js((n, a) => { window.__prayog.kit.figure.env.sound(n, a); }, name, arg ?? null);
  table.push({ name: arg ? `${name}-${arg}` : name, at: +t.toFixed(3), len: 3 });
  await cap.frames(90, { grab: false });
  t += 3;
}
const meta = await cap.close();
fs.writeFileSync(path.join(out, 'sounds.json'), JSON.stringify(table, null, 1));
console.log('peak', meta.soundPeak, 'sounds', table.length);
