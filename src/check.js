// Physics self-check. Open the book with ?check=1 and every simulation is run against the
// closed-form result it is supposed to obey. The figures are the real ones on the page, stepped
// at a fixed 1/60 s; nothing here is a separate model that could drift from what the reader sees.

import { lessons } from './lessons/index.js';

const G = 9.8;
const rad = (d) => (d * Math.PI) / 180;

export async function runChecks(P) {
  const rows = [];
  const add = (lesson, what, simulated, expected, tol, unit = '') => {
    rows.push({ lesson, what, simulated, expected, unit, ok: Math.abs(simulated - expected) <= tol });
    paint(rows);
  };
  const spreadOf = (id) => lessons.findIndex((l) => l.id === id) + 1;
  const open = async (id) => {
    const n = spreadOf(id);
    if (P.cur !== n) P.goTo(n);
    for (let i = 0; i < 1200 && !(P.cur === n && P.kit.figure?.live); i++) await P.run(1 / 30);
    await P.run(5);                      // let the figure finish greeting the reader
    return P.kit.figure;
  };

  // ---------------------------------------------------------------- projectile
  {
    const f = await open('projectile');
    const shoot = async (speedIndex, deg) => {
      while (f.flight) await P.run(1 / 60);
      f.env.setOption('speed', speedIndex);
      f.setAngle(rad(deg));
      await P.run(0.05);
      f.fire();
      const flight = f.flight;
      while (f.flight) await P.run(1 / 120);
      return { R: f.last.R, T: flight.t };
    };
    const a = await shoot(1, 30), b = await shoot(1, 60), c = await shoot(2, 70);
    add('Projectile', 'range, 4 m/s at 30°', a.R, (16 * Math.sin(rad(60))) / G, 0.002, 'm');
    add('Projectile', 'range, 4 m/s at 60° (must equal 30°)', b.R, a.R, 0.002, 'm');
    add('Projectile', 'time of flight, 5 m/s at 70°', c.T, (10 * Math.sin(rad(70))) / G, 0.01, 's');
  }

  // ---------------------------------------------------------------- orbit
  {
    const f = await open('orbit');
    const R0 = 0.27, VC = 7.9;
    const fly = async (v) => {
      f.setSpeed(v);
      await P.run(0.05);
      f.fire('tutor', v);
      const s = f.shot;
      let far = 0;
      for (let i = 0; i < 9000 && !s.over && !s.turned; i++) { await P.run(1 / 60); far = Math.max(far, Math.hypot(s.x, s.z)); }
      return { far, period: s.t, how: s.how };
    };
    const circle = await fly(7.9), ellipse = await fly(9.5), escape = await fly(11.2);
    const lam = (9.5 / VC) ** 2, farK = (R0 * lam) / (2 - lam), a = (R0 + farK) / 2;
    add('Orbit', 'far point of the 9.5 km/s orbit (launch radius = 1)', ellipse.far / R0, farK / R0, 0.005);
    add('Orbit', 'Kepler III: period at 9.5 km/s over circular period', ellipse.period / circle.period, (a / R0) ** 1.5, 0.02);
    add('Orbit', '11.2 km/s never returns (1 = escaped)', escape.how === 'gone' ? 1 : 0, 1, 0);
  }

  // ---------------------------------------------------------------- pendulum
  {
    const f = await open('pendulum');
    const agm = (x, y) => { for (let i = 0; i < 30; i++) { const m = (x + y) / 2; y = Math.sqrt(x * y); x = m; } return x; };
    const time = async (L, g, bob, deg) => {
      f.env.setOption('g', g); f.env.setOption('bob', bob);
      f.setLength(L);
      await P.run(0.05);
      f.release(rad(deg));
      const T0 = 2 * Math.PI * Math.sqrt(f.Lm / (g ? 1.62 : 9.8));
      f.Tm = null;
      await P.run(2.6 * T0 + 0.3);
      return { T: f.Tm, exact: T0 / agm(1, Math.cos(rad(deg) / 2)) };
    };
    const cork = await time(0.994, 0, 0, 5), brass = await time(0.994, 0, 1, 5), lead = await time(0.994, 0, 2, 5);
    const moon = await time(0.62, 1, 1, 5), wide = await time(0.62, 0, 1, 40);
    add('Pendulum', 'period, L = 0.994 m, brass bob', brass.T, brass.exact, 0.004, 's');
    add('Pendulum', 'cork bob, same string (must equal brass)', cork.T, brass.T, 0.002, 's');
    add('Pendulum', 'lead bob, same string (must equal brass)', lead.T, brass.T, 0.002, 's');
    add('Pendulum', 'period on the Moon, L = 0.62 m', moon.T, moon.exact, 0.006, 's');
    add('Pendulum', '40° swing, L = 0.62 m (exact pendulum, not small-angle)', wide.T, wide.exact, 0.012, 's');
    f.env.setOption('g', 0); f.env.setOption('bob', 1);
  }

  // ---------------------------------------------------------------- charges
  {
    const f = await open('charges');
    f.env.setOption('qb', 0);
    const F = [];
    for (const r of [0.2, 0.3, 0.6]) { f.setR(r); await P.run(0.2); F.push(f.F); }
    add('Charges', 'force, ±2 μC at 0.3 m', F[1], (9e9 * 4e-12) / 0.09, 0.001, 'N');
    add('Charges', 'twice the distance: force ratio', F[2] / F[1], 0.25, 0.001);
    f.env.setOption('qb', 2);
    f.setR(0.4);
    await P.run(0.2);
    const xA = f.xB - 1.5 * f.r;                       // 1.5 figure units per metre
    add('Charges', 'null point between +2 and +4 μC, 0.4 m apart, from A', (f.nullX() - xA) / 1.5, 0.4 / (1 + Math.SQRT2), 0.001, 'm');
    f.env.setOption('qb', 0);
  }

  // ---------------------------------------------------------------- induction
  {
    const f = await open('induction');
    const push = async (dur) => {
      f.slide(-0.2, 0.4);
      await P.run(1.2);
      let area = 0, peak = 0;
      f.slide(0.2, dur);
      for (let i = 0; i < (dur + 1.2) * 120; i++) { await P.run(1 / 120); area += f.emf / 120; peak = Math.max(peak, Math.abs(f.emf)); }
      const rest = Math.abs(f.emf);
      f._auto = false;
      return { area: Math.abs(area), peak, rest };
    };
    f.env.setOption('turns', 1);
    const slow = await push(2), fast = await push(0.5);
    f.env.setOption('turns', 2);
    const many = await push(2);
    f.env.setOption('turns', 1);
    add('Induction', 'magnet at rest inside the coil', slow.rest, 0, 0.001, 'mV');
    add('Induction', '∫ε dt, fast push over slow push (same ΔΦ)', fast.area / slow.area, 1, 0.01);
    add('Induction', 'peak emf, 4× faster push over slow push (> 2)', fast.peak / slow.peak > 2 ? 1 : 0, 1, 0);
    add('Induction', '200 turns over 100 turns, same push', many.area / slow.area, 2, 0.01);
  }

  // ---------------------------------------------------------------- lens
  {
    const f = await open('lens');
    f.touch?.();
    f.setCandle(15, false); f.setScreen(30, false);
    await P.run(0.3);
    add('Lens', 'image distance, u = −15 cm, f = 10 cm', f.v, 30, 0.01, 'cm');
    add('Lens', 'magnification there', f.m, -2, 0.001);
    add('Lens', 'image on a screen at v is sharp (1 = yes)', f.sharp ? 1 : 0, 1, 0);
    f.setCandle(8, false);
    await P.run(0.3);
    add('Lens', 'u = −8 cm: virtual image at', f.v, -40, 0.01, 'cm');
    f.setCandle(20, false); f.setScreen(20, false);
  }

  paint(rows, true);
  console.table(rows);
  return rows;
}

function paint(rows, done = false) {
  let el = document.getElementById('checks');
  if (!el) {
    el = document.createElement('div');
    el.id = 'checks';
    el.style.cssText = 'position:fixed;left:16px;top:16px;z-index:20;max-height:calc(100vh - 32px);overflow:auto;padding:14px 18px;border-radius:12px;' +
      'background:rgba(250,245,232,.96);color:#1c2433;box-shadow:0 14px 40px rgba(0,0,0,.4);font:500 13px/1.5 "Source Serif 4 Variable",Georgia,serif;';
    document.body.appendChild(el);
  }
  const fmt = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(4));
  const pass = rows.filter((r) => r.ok).length;
  el.innerHTML = `<div style="font:650 11px/1 inherit;letter-spacing:.22em;text-transform:uppercase;color:#a23b2a;margin-bottom:8px">Physics self-check ${done ? `· ${pass} of ${rows.length} agree` : '· running'}</div>` +
    '<table style="border-collapse:collapse">' +
    rows.map((r) => `<tr><td style="padding-right:10px;color:${r.ok ? '#1f6b3a' : '#a23b2a'};font-weight:700">${r.ok ? '✓' : '✗'}</td><td style="padding-right:12px;font-weight:650">${r.lesson}</td><td style="padding-right:14px">${r.what}</td><td style="padding-right:12px;text-align:right">${fmt(r.simulated)} ${r.unit}</td><td style="opacity:.6;text-align:right">${fmt(r.expected)} ${r.unit}</td></tr>`).join('') +
    '</table>';
}
