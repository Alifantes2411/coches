// Frenar a fondo girando no puede dejar sin dirección a ningún coche, y cada uno se conduce a su manera: node tools/run.mjs freno
import { CARS, vehicleAssists, vehicleParams } from '../engine/index.ts'; import { rig } from '../engine/tests/rig.ts'; import { brakingDistance, lateralGrip } from '../engine/simulation/bench.ts';
const D = 180 / Math.PI, ids = Object.keys(CARS); let bad = 0; const ok = (n, b, x = '') => { if (!b) bad++; console.log(b ? 'OK  ' : 'FALLO', n, x); };
/** Volante a fondo durante un segundo: grados que gira la trayectoria y deriva máxima. */
function gira(m, kmh, brake, throttle = 0, sec = 1) {
  const q = rig(m, { speed: kmh / 3.6, assists: vehicleAssists(m), seconds: 5 }), v = q.vehicle; q.run(.2, {}); let was = null, path = 0, beta = 0;
  q.world.onVehicleTick = () => { if (v.speed < 4) return; beta = Math.max(beta, Math.abs(Math.atan2(v.vy, v.vx))); const c = v.body.velocity, h = Math.atan2(c.z, c.x); if (was !== null) path += Math.abs(Math.atan2(Math.sin(h - was), Math.cos(h - was))); was = h; };
  q.run(sec, { steer: 1, brake, throttle }); return { path: path * D, beta: beta * D };
}
for (const kmh of [60, 100, 160]) { const L = ids.map(m => { const f = gira(m, kmh, 1); return { m, k: f.path / gira(m, kmh, 0).path, beta: f.beta }; }), a = L.reduce((p, q) => q.k < p.k ? q : p), b = L.reduce((p, q) => q.beta > p.beta ? q : p); ok(`a ${kmh} km/h, frenando a fondo se sigue girando`, a.k > .65, `el que menos, ${a.m}: ${(a.k * 100).toFixed(0)} % de lo que gira sin frenar`); ok('  y sin cruzarse', b.beta < 15, `${b.m} ${b.beta.toFixed(0)}°`); }
const S = ids.filter((_, i) => i % 3 === 0), gap = (n, f, k) => { const L = S.map(f), a = Math.min(...L), b = Math.max(...L); ok(`cada coche a su manera: ${n}`, b / a > k, `de ${a.toFixed(2)} a ${b.toFixed(2)}`); };
gap('agarre en curva (g)', m => lateralGrip(vehicleParams(m)), 1.25); gap('frenada desde 100 (m)', m => brakingDistance(vehicleParams(m)), 1.15); gap('lo que se cruza al dar gas (°)', m => gira(m, 55, 0, 1, 2.5).beta, 5);
console.log(bad ? `${bad} FALLOS` : `TODO OK, ${ids.length} coches`); process.exitCode = bad ? 1 : 0;
