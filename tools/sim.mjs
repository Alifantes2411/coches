import { makeTrack } from '../src/trackdata.js'; import { Vehicle } from '../src/vehicle.js'; import { Race } from '../src/race.js';
const T = makeTrack(), dt = 1 / 240;
for (const id of ['c3', 'p206']) {
  const v = new Vehicle(id, T); v.place(T.len - 420, 0); let t = 0, t100 = 0, d = 0; const hold = { throttle: 1, brake: 0 };
  while (t < 22) { const e = -v.pr.lat * 0.02 - v.vy * 0.0 - (Math.atan2(Math.sin(v.th), Math.cos(v.th))) * 0.6; v.step(dt, { ...hold, delta: e }); t += dt; if (!t100 && v.kmh >= 100) t100 = t; if (t % 4 < dt) process.stdout.write(`${t.toFixed(0)}s ${v.kmh.toFixed(0)}km/h g${v.gear} ${v.rpm.toFixed(0)}rpm | `); }
  const v0 = v.kmh; let b0 = null, x0; while (v.vx > 0.3) { if (b0 === null && v.kmh <= 100) { b0 = 0; x0 = v.x; } v.step(dt, { throttle: 0, brake: 1, delta: -v.pr.lat * 0.02 - Math.atan2(Math.sin(v.th), Math.cos(v.th)) * 0.6 }); }
  console.log(`\n${id}: 0-100 ${t100.toFixed(1)}s, a 22s ${v0.toFixed(0)}, frenada 100-0 ${(v.x - x0).toFixed(1)}m`);
  // apoyo lateral
  const w = new Vehicle(id, T); w.place(0, 0); w.T = { ...T, project: () => ({ i: 0, s: 0, lat: 0, tx: 1, tz: 0, y: 0, grade: 0, bL: 99, bR: 99 }), surface: () => 0 }; w.vx = 20; w.w.fill(20 / w.p.R); let g = 0, bm = 0; for (let i = 0; i < 240 * 6; i++) { w.step(dt, { throttle: w.vx < 20 ? 0.6 : 0, brake: 0, steer: 1 }); if (i > 700) { g = Math.max(g, Math.abs(w.ay) / 9.81); bm = Math.max(bm, Math.abs(Math.atan2(w.vy, w.vx))); } } console.log('  g lateral', g.toFixed(2), 'deriva', (bm * 57.3).toFixed(1), 'v', w.vx.toFixed(1), 'slips', w.slip.map(s => s.toFixed(2)).join(' '));
  const h = new Vehicle(id, T); h.place(0, 0); h.T = w.T; h.vx = 18; h.w.fill(18 / h.p.R); let b2 = 0; for (let i = 0; i < 240 * 3; i++) { h.step(dt, { throttle: i > 200 ? .7 : 0, steer: i < 200 ? 1 : -0.4, hand: i < 110 && i > 20 }); b2 = Math.max(b2, Math.abs(Math.atan2(h.vy, h.vx))); } console.log('  freno de mano: deriva max', (b2 * 57.3).toFixed(0), 'final', (Math.atan2(h.vy, h.vx) * 57.3).toFixed(1));
}
const R = new Race(T, [{ model: 'p206', rank: 0 }, { model: 'c3', rank: 1 }, { model: 'p206', rank: 2 }, { model: 'c3', rank: 0 }], 3); R.begin(); let hits = 0, off = 0, last = R.cars.map(() => 0), swaps = 0, po = ''; const t0 = Date.now();
while (R.cars.some(c => !c.done) && R.t < 500) { R.step(dt, {}); R.cars.forEach((c, i) => { if (c.v.hit > 0.15 && last[i] <= 0.15) hits++; last[i] = c.v.hit; if (c.v.off) off += dt; }); const o = R.cars.map(c => c.pos).join(''); if (o !== po) { swaps++; po = o; } }
console.log('carrera', R.t.toFixed(1), 'toques', hits, 'fuera s', off.toFixed(1), 'cambios pos', swaps, 'ms', Date.now() - t0); for (const c of R.order) console.log(c.pos, c.v.id, 'vueltas', c.times.map(t => t.toFixed(2)).join(' '), 'total', c.total.toFixed(2));
