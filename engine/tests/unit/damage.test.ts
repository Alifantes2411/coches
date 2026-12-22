import { CARS, vehicleAssists } from '../../data/catalog.ts';
import { Damage, ZONE, ZONES } from '../../physics/damage/damage.ts';
import { average, timeBetween } from '../../telemetry/metrics.ts';
import { near, ok, test } from '../harness.ts';
import { rig } from '../rig.ts';

const KMH = 1 / 3.6, WRECK = Array(ZONES * 5).fill(1);
test('daños: un roce a 5 km/h raya pero no hunde nada ni quita potencia', () => {
  const d = new Damage(); d.hit(1, 0, 5 * KMH, -1, 0);
  ok(d.level === 0 && d.power === 1, 'no debía deformarse'); ok(d.scrape[ZONE.F] > 0, 'debía rayarse');
});
test('daños: 50 km/h contra un muro hunden el morro medio metro (Campbell)', () => {
  const d = new Damage(); d.hit(1, 0, 50 * KMH, -1, 0);
  near(d.crush[ZONE.F], (50 * KMH - 1.6) / 27, 1e-9, 'aplastamiento'); ok(d.power < 0.85, `potencia ${d.power}`); ok(d.crush[ZONE.R] === 0 && d.crush[ZONE.LEFT_R] === 0, 'el resto debía quedar sano');
});
test('daños: dos golpes suman energía, no metros', () => {
  const a = new Damage(); a.hit(1, 0, 8, -1, 0); const one = a.crush[ZONE.F]; a.hit(1, 0, 8, -1, 0); near(a.crush[ZONE.F], one * Math.SQRT2, 1e-9);
});
test('daños: un golpe por detrás no toca el motor; uno en la esquina tuerce esa rueda', () => {
  const r = new Damage(); r.hit(-1, 0, 12, 1, 0); ok(r.power === 1 && r.drag > 1, 'golpe trasero');
  const c = new Damage(); c.hit(1, 0.9, 12, -1, 0); ok(c.toe[1] > 0.005 && c.toe[1] > 3 * Math.abs(c.toe[0]), `convergencia ${c.toe[0]}, ${c.toe[1]}`);
});
test('daños: guardar y cargar deja el coche igual', () => {
  const a = new Damage(), b = new Damage(); a.hit(1, -0.7, 9, -0.9, 0.4); b.load(a.save()); near(b.power, a.power, 1e-12); near(b.toe[0], a.toe[0], 1e-12); b.load(null); ok(b.power === 1 && b.level === 0, 'reparado');
});
test('daños: cada parte se repara por separado', () => {
  const d = new Damage(); d.load(WRECK); const p0 = d.power; d.repair('engine'); ok(p0 < 0.6 && d.power === 1, 'motor'); ok(d.crush[ZONE.F] > 0 && d.toe[1] > 0, 'chapa y suspensión debían seguir mal');
  d.repair('suspension'); ok(d.toe[1] === 0 && d.grip[0] === 1, 'suspensión'); ok(d.partLevel('glass') > 0.9, 'cristales'); d.repair('glass'); d.repair('body'); ok(d.level === 0 && d.drag === 1 && d.partLevel('body') === 0, 'chapa');
});
test('daños: con el morro hundido acelera menos y corre menos', () => {
  const run = (hit: boolean): [number, number] => { const a = rig('c3', { seconds: 60 }); if (hit) a.vehicle.damage.hit(1, 0, 14, -1, 0); a.run(50, { throttle: 1 }, () => a.vehicle.speed > 28); const t = timeBetween(a.log, 0.1, 100 * KMH); a.run(40, { throttle: 1 }); return [t, a.vehicle.speed * 3.6]; };
  const [t0, v0] = run(false), [t1, v1] = run(true); ok(t1 > t0 * 1.2, `0-100 ${t0} → ${t1}`); ok(v1 < v0 - 12, `punta ${v0} → ${v1}`);
});
test('daños: con una rueda delantera torcida el coche tira hacia ese lado', () => {
  const a = rig('c3', { speed: 25 }); a.vehicle.damage.hit(1, 0.9, 14, -1, 0); a.run(2, { throttle: 0.3, steerAngle: 0 }); ok(a.vehicle.body.position.z > 1, `desvío ${a.vehicle.body.position.z}`);
});
test('daños: destrozado del todo, cada coche sigue andando y girando', () => {
  for (const id of Object.keys(CARS)) if (CARS[id].real) {
    const a = rig(id, { seconds: 60, assists: vehicleAssists(id) }); a.vehicle.damage.load(WRECK); a.run(40, { throttle: 1 }); ok(a.vehicle.speed * 3.6 > 100, `${id}: solo ${a.vehicle.speed * 3.6} km/h`);
    a.run(2, { throttle: 0.2, brake: 0.4 }); a.run(3, { throttle: 0.4, brake: 0, steerAngle: 0.06 }); ok(average(a.log, 'gLat', 1) > 0.2, `${id}: no gira`);
  }
});
