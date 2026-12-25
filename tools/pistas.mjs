// Corre en todos los circuitos con ocho rivales y comprueba que nadie se atasca, vuela, se cae del mapa ni rompe la física: node tools/run.mjs pistas [circuito…]
import { Race } from '../src/race.js'; import { makeTrack } from '../src/trackdata.js'; import { TRACKS } from '../engine/index.ts';
const H = 1 / 240, args = process.argv.slice(2), secs = +(process.env.SEGUNDOS || 60), M = ['clio', 'rovente', 'mezquite', 'c3', 'delta', 'farruca', 'akebono', 'suzaku'], ids = args.length ? args : Object.keys(TRACKS); let bad = 0;
for (const id of ids) {
  const T = makeTrack(id), R = new Race(T, M.map((model, i) => ({ model, hands: { k: .99 - i * .012 } })), 2, 'hard'), out = []; let put = 0; for (const c of R.cars) { const f = c.v.place.bind(c.v); c.v.place = (...a) => { put++; f(...a); }; }
  let off = 0, air = 0, n = 0, top = 0; R.begin(); try { for (let i = 0; i < 240 * secs; i++) { R.step(H, { throttle: 0, brake: 0, steer: 0 }); if (i % 60) continue; for (const c of R.cars) { const v = c.v; if (![v.x, v.z, v.speed].every(Number.isFinite)) throw Error('número roto en ' + c.v.model); n++; const y = v.sim.body.position.y - R.cars[0].v.T.at(v.pr.s, 0).y; if (Math.abs(y) > 4) air++; if (v.speed > 95) out.push(`${c.idx} a ${(v.speed * 3.6).toFixed(0)} km/h`); if (Math.abs(v.pr.l ?? 0) > 60) off++; top = Math.max(top, v.speed); } } } catch (e) { out.push(e.message); }
  const far = R.cars.map(c => c.v.prog), slow = Math.min(...far), fast = Math.max(...far); if (slow < fast * .45) out.push(`uno se queda: ${far.map(Math.round).join()}`); if (put > 2) out.push(`${put} recolocaciones`); if (off) out.push(`${off} fuera`); if (air) out.push(`${air} por el aire`);
  if (out.length) bad++; console.log(out.length ? 'FALLO' : 'bien', id, Math.round(slow), Math.round(fast), (top * 3.6).toFixed(0) + ' km/h', [...new Set(out)].slice(0, 4).join(' · '));
}
console.log(bad ? `${bad} FALLOS de ${ids.length}` : `TODO OK, ${ids.length} circuitos`); process.exitCode = bad ? 1 : 0;
