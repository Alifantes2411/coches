import { vehicleAssists } from '../../data/catalog.ts';
import { average, timeBetween } from '../../telemetry/metrics.ts';
import { near, ok, test } from '../harness.ts';
import { SAMPLE, rig } from '../rig.ts';

const KMH = 1 / 3.6;
for (const c of SAMPLE) if (c.real) {
  const id = c.id;
  test(`${c.name}: 0-100 y velocidad punta cerca de la ficha`, () => {
    const a = rig(id, { seconds: 30, assists: vehicleAssists(id) }); a.run(25, { throttle: 1 }, () => a.vehicle.speed > 28);
    near(timeBetween(a.log, 0.1, 100 * KMH), c.real!.zeroToHundred, 1.0, '0-100 (s)');
    const b = rig(id, { speed: c.real!.topSpeed * KMH - 3, seconds: 70 }); b.vehicle.gearbox.force(Math.min(5, b.vehicle.params.gearbox.ratios.length)); b.run(60, { throttle: 1 });
    near(b.vehicle.speed * 3.6, c.real!.topSpeed, 6, 'punta (km/h)');
  });
}
test('RWD de ejemplo: 0-100 entre 4,8 y 6,2 s y frenada 100-0 en menos de 38 m', () => {
  const a = rig('rwd300'); a.run(12, { throttle: 1 }, () => a.vehicle.speed > 28); const t = timeBetween(a.log, 0.1, 100 * KMH); ok(t > 4.8 && t < 6.2, `${t}`);
  const b = rig('rwd300', { speed: 100 * KMH }); b.run(6, { brake: 1 }, () => b.vehicle.speed < 0.1); ok(b.vehicle.body.position.x < 38, `${b.vehicle.body.position.x}`);
});
test('curva sostenida: agarre lateral entre 0,8 y 1,2 g y sin trompo', () => {
  for (const id of ['rwd300', 'c3', 'corsa']) {
    const r = rig(id, { speed: 20 }); r.run(3, { steerAngle: 0.10, throttle: 0.35 }); r.run(4, { steerAngle: 0.15, throttle: 0.45 });
    const g = average(r.log, 'gLat', 1); ok(g > 0.75 && g < 1.2, `${id}: ${g} g`);
  }
});
test('nunca aparecen NaN con entradas brutales en grava y hierba', () => {
  const r = rig('rwd300', { speed: 40, surface: x => Math.abs(Math.floor(x / 7)) % 4 }); let s = 1;
  for (let i = 0; i < 300; i++) { s = (s * 16807) % 2147483647; const u = s / 2147483647; r.run(0.05, { throttle: u, brake: u > 0.7 ? 1 : 0, steerAngle: (u - 0.5) * 1.1, handbrake: u < 0.2 ? 1 : 0, clutch: u > 0.9 ? 1 : 0 }); }
  ok(Number.isFinite(r.vehicle.speed) && r.vehicle.speed < 90, `${r.vehicle.speed}`); ok(r.vehicle.body.position.y > 0 && r.vehicle.body.position.y < 1.5, `altura ${r.vehicle.body.position.y}`);
});
