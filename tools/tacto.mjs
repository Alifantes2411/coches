// Mide el tacto de conducción en una explanada: node tools/tacto.mjs [coches]
import { makeTrack } from '../src/trackdata.js'; import { Vehicle } from '../src/vehicle.js';
const T = makeTrack(), dt = 1 / 240, D = 57.3, ids = (process.argv[2] || 'c3,p206,fiesta,ibiza').split(',');
const flat = { ...T, project: () => ({ i: 0, s: 0, lat: 0, tx: 1, tz: 0, y: 0, grade: 0, bL: 99, bR: 99 }), surface: () => 0 };
const mk = (id, kmh) => { const v = new Vehicle(id, T); v.place(0, 0); v.T = flat; v.vx = kmh / 3.6; v.w.fill(v.vx / v.p.R); v.gear = kmh < 55 ? 2 : kmh < 85 ? 3 : 4; return v; };
const hold = (v, k) => ({ throttle: Math.max(0, Math.min(1, .25 + (k / 3.6 - v.vx) * .8)), brake: 0 });
for (const id of ids) {
  console.log('== ' + id);
  for (const k of [50, 90, 130]) for (const st of [.4, 1]) {
    const v = mk(id, k), ay = [], r = []; let be = 0, sf = 0, sr = 0; for (let i = 0; i < 240 * .3; i++) v.step(dt, { ...hold(v, k), steer: 0 });
    for (let i = 0; i < 240 * 3; i++) { v.step(dt, { ...hold(v, k), steer: st }); ay.push(v.r * v.vx / 9.81); r.push(v.r); be = Math.max(be, Math.abs(Math.atan2(v.vy, v.vx)) * D); if (i > 480) { sf = Math.max(sf, v.slip[0], v.slip[1]); sr = Math.max(sr, v.slip[2], v.slip[3]); } }
    const e = ay.slice(480).reduce((a, b) => a + b) / 240, t9 = ay.findIndex(x => x > .9 * e) / 240, ov = Math.max(...ay.slice(0, 360)) / e - 1; console.log(`${k} km/h volante ${st}: ${e.toFixed(2)} g | 90% en ${(t9 * 1000).toFixed(0)} ms | sobrepaso ${(ov * 100).toFixed(0)}% | desliz. del ${sf.toFixed(2)} tras ${sr.toFixed(2)} | deriva ${be.toFixed(1)}° | v final ${v.kmh.toFixed(0)}`);
  }
  // soltar gas y frenar en pleno apoyo: cuánto cierra la curva
  for (const [n, c] of [['a fondo', { throttle: 1, brake: 0 }], ['suelta gas', { throttle: 0, brake: 0 }], ['freno 40%', { throttle: 0, brake: .4 }], ['freno 100%', { throttle: 0, brake: 1 }]]) {
    const v = mk(id, 90); for (let i = 0; i < 480; i++) v.step(dt, { ...hold(v, 90), steer: .7 }); const k0 = v.r / v.vx, th = v.th; let b = 0, km = 0; for (let i = 0; i < 240; i++) { v.step(dt, { ...c, steer: .7 }); b = Math.max(b, Math.abs(Math.atan2(v.vy, Math.max(3, v.vx))) * D); if (i === 119) km = v.r / v.vx; } console.log(`  ${n}: curvatura x${(km / k0).toFixed(2)} a 0,5 s, deriva ${b.toFixed(1)}°, v ${v.kmh.toFixed(0)}`);
  }
  // eslalon a 90: retraso entre volante y giro
  { const v = mk(id, 90), S = [], R = []; for (let i = 0; i < 240 * 6; i++) { const s = Math.sin(i * dt * 2 * Math.PI * .7) * .6; v.step(dt, { ...hold(v, 90), steer: s }); if (i > 480) { S.push(s); R.push(v.r); } } let best = -1, bl = 0; for (let l = 0; l < 120; l++) { let q = 0; for (let i = l; i < R.length; i++) q += R[i] * S[i - l]; q /= R.length - l; if (q > best) { best = q; bl = l; } } console.log(`  eslalon: retraso ${(bl / .24).toFixed(0)} ms, giro máx ${(Math.max(...R) * D).toFixed(0)}°/s`); }
  // derrape con freno de mano y contravolante
  { const v = mk(id, 65); let b = 0, t = 0, rec = 0; for (let i = 0; i < 240 * 4; i++) { const be = Math.atan2(v.vy, Math.max(2, v.vx)); t = i * dt; const c = t < .55 ? { throttle: 0, steer: 1, hand: true } : { throttle: .8, steer: Math.max(-1, Math.min(1, be * 2.2)) }; v.step(dt, { brake: 0, ...c }); b = Math.max(b, Math.abs(be) * D); if (t > .55 && Math.abs(be) * D > 5) rec = t; } console.log(`  freno de mano: deriva ${b.toFixed(0)}°, recto a los ${rec.toFixed(1)} s, sale a ${v.kmh.toFixed(0)}`); }
}
