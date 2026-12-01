// Capture rig: films the real Prayog book frame by frame.
// The app exposes window.__prayog.run(seconds, dt) to step itself by hand; this rig turns off the
// real-time loop, replaces the narration player and the sound context with clocks it controls,
// and reads the canvas after every step. Output: an MP4, a WAV of the book's own sounds, a JSON log.

import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const SCR = path.resolve(import.meta.dirname, '..');
const SITE = path.join(SCR, 'site');
const ORIGIN = 'http://localhost:5199';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.json': 'application/json', '.svg': 'image/svg+xml' };
const VOICE_DUR = { intro: 4.72, projectile: 30.88, orbit: 33.84, pendulum: 28.32, charges: 28.8, induction: 26.72, lens: 29.28 };
const FPS = 30, SUB = 2;                 // 30 captured frames a second, two physics steps each
const AUDIO_MAX = 150;                   // seconds of sound the offline context can hold
const SR = 44100;

function inject(VOICE, AUDIO_MAX, SR) {
  // 1. the book's own real-time loop never starts: frames come only from __prayog.run()
  window.requestAnimationFrame = () => 0;
  window.cancelAnimationFrame = () => {};
  window.__vt = 0;
  window.__log = [];

  // 2. the narration player: same interface, but its clock is ours
  const players = new Set();
  class FakeAudio extends EventTarget {
    constructor() { super(); this.preload = 'auto'; this.muted = false; this.volume = 1; this._src = ''; this.paused = true; this._t = 0; players.add(this); }
    get src() { return this._src; }
    set src(v) { this._src = String(v); this._t = 0; this.paused = true; }
    get currentTime() { return this._t; }
    set currentTime(v) { this._t = Number(v) || 0; }
    get id() { const m = this._src.match(/voice\/(\w+)\.mp3/); return m ? m[1] : ''; }
    get duration() { return VOICE[this.id] ?? 0; }
    play() {
      this.paused = false;
      if (!this.muted) window.__log.push({ k: 'voice', id: this.id, t: window.__vt, at: this._t });
      return Promise.resolve();
    }
    pause() { if (!this.paused && !this.muted) window.__log.push({ k: 'voiceStop', id: this.id, t: window.__vt, at: this._t }); this.paused = true; }
    load() {}
  }
  window.Audio = FakeAudio;

  // 3. the sound effects: an offline context kept in step with the film, so the result is a
  //    sound track that lines up with the pictures frame for frame
  const Real = window.OfflineAudioContext;
  let cap = null;
  class CapContext extends Real {
    constructor() { super(1, AUDIO_MAX * SR, SR); cap = this; this.__started = false; }
    get state() { return 'running'; }
    resume() { return Promise.resolve(); }
  }
  window.AudioContext = CapContext;
  window.webkitAudioContext = CapContext;
  window.__audio = {
    get on() { return !!cap; },
    async to(t) {
      if (!cap) return;
      if (t >= AUDIO_MAX - 1) return;
      const p = Real.prototype.suspend.call(cap, t);
      if (!cap.__started) { cap.__started = true; cap.__done = cap.startRendering(); }
      else Real.prototype.resume.call(cap);
      await p;
    },
    async finish(seconds) {
      if (!cap || !cap.__started) return null;
      Real.prototype.resume.call(cap);
      const buf = await cap.__done;
      const n = Math.min(buf.length, Math.ceil(seconds * SR));
      const f = buf.getChannelData(0);
      const pcm = new Int16Array(n);
      let peak = 0;
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, f[i])); if (Math.abs(v) > peak) peak = Math.abs(v); pcm[i] = Math.round(v * 32767); }
      const bytes = new Uint8Array(pcm.buffer);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      return { b64: btoa(s), n, peak };
    },
  };

  window.__tick = (dt) => {
    window.__vt += dt;
    for (const p of players) {
      if (p.paused) continue;
      p._t += dt;
      if (p.duration && p._t >= p.duration) { p.paused = true; p.dispatchEvent(new Event('ended')); }
    }
  };

  // one captured frame: SUB physics steps, then the canvas as a JPEG.
  // dtApp is how far the book moves on, dtClock how far the sound track does: they differ in slow motion.
  window.__ct = 0;
  window.__frame = async (sub, dtApp, q, grab, dtClock) => {
    for (let i = 0; i < sub; i++) {
      window.__tick(dtApp);
      window.__ct += dtClock;
      if (window.__audio.on) await window.__audio.to(window.__ct);
      window.__prayog.pipe.scale = 1; window.__prayog.pipe._slow = 0;
      await window.__prayog.run(dtApp * 0.5, dtApp);
    }
    return grab ? window.__prayog.canvas.toDataURL('image/jpeg', q) : null;
  };
}

export async function open({ query = '', dpr = 2, w = 1920, h = 1080, tutor = {}, name = 'clip', outDir = path.join(SCR, 'clips'), quality = 0.95, crf = 14 } = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    defaultViewport: { width: w, height: h, deviceScaleFactor: dpr },
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--hide-scrollbars',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--window-size=${w},${h}`],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[page error]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.evaluateOnNewDocument(inject, VOICE_DUR, AUDIO_MAX, SR);
  await page.setRequestInterception(true);
  const asked = [];
  page.on('request', (req) => {
    const u = new URL(req.url());
    if (u.origin !== ORIGIN) return req.abort();
    if (u.pathname === '/api/tutor') {
      // no key is used and nothing leaves this machine: the tutor's side is played back from a script
      if (req.method() === 'GET') return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ai: !!tutor.on }) });
      let body = {};
      try { body = JSON.parse(req.postData() || '{}'); } catch { /* answered as an error below */ }
      asked.push(body);
      const out = tutor.reply ? tutor.reply(body) : null;
      const send = () => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(out || { ok: false, reason: 'off' }) });
      return tutor.hold ? tutor.hold(body, send) : send();
    }
    let file = path.join(SITE, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!file.startsWith(SITE) || !fs.existsSync(file)) return req.respond({ status: 404, body: 'not found' });
    req.respond({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__prayog && (document.getElementById('veil').classList.contains('ready') || document.getElementById('veil').style.display === 'none'), { timeout: 60000 });

  const size = await page.evaluate(() => ({ w: window.__prayog.canvas.width, h: window.__prayog.canvas.height, gl: (() => { const g = window.__prayog.pipe.renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })() }));

  const mp4 = path.join(outDir, `${name}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-vf', `scale=${w}:${h}:flags=lanczos+accurate_rnd+full_chroma_int:in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-g', '15', '-bf', '0', '-pix_fmt', 'yuv420p',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((res) => ff.on('close', res));

  let frame = 0, soundAt = null, skippedAfter = 0;
  const marks = [];
  const t0 = Date.now();
  const cap = {
    page, size, asked,
    get frame() { return frame; },
    get t() { return frame / FPS; },
    /** Remember that something happened at this frame. */
    mark(k, extra = {}) { marks.push({ k, f: frame, t: +(frame / FPS).toFixed(3), ...extra }); },
    /** Run something in the page. */
    js(fn, ...args) { return page.evaluate(fn, ...args); },
    /** Film n frames. rate < 1 is slow motion, rate > 1 runs the book faster than the film. */
    async frames(n, { grab = true, rate = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        if (grab && soundAt === null) soundAt = await page.evaluate(() => window.__ct);
        const url = await page.evaluate((sub, dt, q, g, dc) => window.__frame(sub, dt, q, g, dc), SUB, rate / (FPS * SUB), quality, grab, 1 / (FPS * SUB));
        if (grab) {
          const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
          if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
          frame++;
        } else if (soundAt !== null) skippedAfter++;
      }
    },
    /** Film `film` seconds while the book moves on by `app` seconds. */
    warp(app, film) { const n = Math.max(1, Math.round(film * FPS)); return cap.frames(n, { rate: (app * FPS) / n }); },
    secs(s, o) { return cap.frames(Math.round(s * FPS), o); },
    /** Step one frame and save it as a still instead of adding it to the film. */
    async still(file) {
      const url = await page.evaluate((sub, dt, q, dc) => window.__frame(sub, dt, q, true, dc), SUB, 1 / (FPS * SUB), 0.9, 1 / (FPS * SUB));
      fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    },
    /** Take the camera out of the book's hands (as a reader does by scrolling), so poses we set stay put. */
    async takeCamera() {
      await page.evaluate(() => window.__prayog.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 0, clientX: 960, clientY: 540, bubbles: true, cancelable: true })));
    },
    /** Glide (speed > 0) or jump (speed 0) to a pose given relative to the figure's foot. */
    async pose(p, speed = 0) {
      await page.evaluate((p, speed) => {
        const P = window.__prayog, o = P.kit.figure ? P.kit.figure.origin : new P.THREE.Vector3(0.775, 0.12, -0.37);
        const q = { target: p.abs ? new P.THREE.Vector3(...p.abs) : new P.THREE.Vector3(o.x + p.t[0], o.y + p.t[1], o.z + p.t[2]), dist: p.d, az: p.az, el: p.el, fov: p.fov ?? 30 };
        if (speed > 0) P.rig.go(q, speed); else P.rig.snap(q);
      }, p, speed);
    },
    /** Film until a condition in the page holds (or the limit runs out). Returns seconds filmed. */
    async until(fn, max = 20, ...args) {
      const f0 = frame;
      while ((frame - f0) / FPS < max) {
        if (await page.evaluate(fn, ...args)) break;
        await cap.frames(1);
      }
      return (frame - f0) / FPS;
    },
    /** Step the book without filming (to get somewhere). */
    skip(s) { return cap.frames(Math.round(s * FPS), { grab: false }); },
    async mouse(x, y, steps = 1) { await page.mouse.move(x, y, { steps }); },
    async close() {
      const log = await page.evaluate(() => window.__log);
      const total = await page.evaluate(() => window.__ct);
      const snd = await page.evaluate((s) => window.__audio.finish(s), total);
      ff.stdin.end();
      await ffDone;
      let wav = null;
      if (snd) {
        let pcm = Buffer.from(snd.b64, 'base64');
        const cut = Math.round((soundAt ?? 0) * SR) * 2;      // drop what sounded before the first filmed frame
        pcm = pcm.subarray(Math.min(cut, pcm.length));
        const head = Buffer.alloc(44);
        head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVE', 8); head.write('fmt ', 12);
        head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(SR, 24);
        head.writeUInt32LE(SR * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
        wav = path.join(outDir, `${name}.wav`);
        fs.writeFileSync(wav, Buffer.concat([head, pcm]));
      }
      const meta = { name, frames: frame, seconds: +(frame / FPS).toFixed(3), size, marks, voice: log.map((e) => ({ ...e, f: Math.round(e.t * FPS) })), soundPeak: snd?.peak ?? null, soundAt, skippedAfter, tookSec: Math.round((Date.now() - t0) / 1000) };
      fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(meta, null, 1));
      await browser.close();
      return meta;
    },
  };
  return cap;
}
