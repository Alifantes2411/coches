import { GRAVITY } from '../../physics/math/scalar.ts';
import { average } from '../../telemetry/metrics.ts';
import { near, ok, test } from '../harness.ts';
import { AIDED, RAW, rig } from '../rig.ts';

const CAR = 'rwd300';
test('en reposo: reparto 52/48, recorrido cero y coche inmóvil', () => {
  const { vehicle: v, run } = rig(CAR); run(3, { brake: 0.3 });
  const W = v.corners.map(c => c.load), total = W[0] + W[1] + W[2] + W[3];
  near(total, v.params.mass * GRAVITY, 5, 'peso total'); near((W[0] + W[1]) / total, 0.52, 0.004, 'reparto');
  ok(v.speed < 0.005, `se mueve a ${v.speed}`); near(v.corners[0].travel, 0, 0.001, 'recorrido');
});
test('transferencia longitudinal = m·a·h/L al frenar', () => {
  const { vehicle: v, log, run } = rig(CAR, { assists: RAW, speed: 40 }); run(1.2, { brake: 0.35, clutch: 1 });
  const front = average(log, 'load_DI', 0.2) + average(log, 'load_DD', 0.2), a = -average(log, 'gLong', 0.2) * GRAVITY, p = v.params;
  const wanted = p.mass * GRAVITY * 0.52 + average(log, 'downforce', 0.2) * 0.3 + p.mass * a * p.cgHeight / p.wheelbase;
  near(front, wanted, 170, 'carga delantera');
});
test('transferencia lateral ≈ m·a·h/vía en curva sostenida', () => {
  const { vehicle: v, log, run } = rig(CAR, { speed: 22 }); run(5, { throttle: 0.25, steerAngle: 0.05 });
  const right = average(log, 'load_DD', 1) + average(log, 'load_TD', 1), left = average(log, 'load_DI', 1) + average(log, 'load_TI', 1), a = average(log, 'gLat', 1) * GRAVITY;
  ok(a > 2, `apenas gira: ${a}`); near((left - right) / 2, v.params.mass * a * v.params.cgHeight / 1.565, 260, 'transferencia');
});
test('la carga aerodinámica crece con v²', () => {
  const { vehicle: v, run } = rig(CAR, { speed: 20 }); run(0.05, {}); const a = v.aero.downRear / v.speed ** 2;
  const w = rig(CAR, { speed: 60 }); w.run(0.05, {}); near(w.vehicle.aero.downRear / w.vehicle.speed ** 2, a, 1e-3); ok(a > 0, 'sin carga');
});
test('el piano y el asfalto se leen por rueda', () => {
  const { vehicle: v, run } = rig(CAR, { speed: 20, surface: (_x, z) => (z > 0 ? 1 : 0) }); run(0.1, {});
  ok(v.contacts[0].surface === 0 && v.contacts[1].surface === 1, 'superficies mal asignadas');
});
test('sin ayudas: bloquear ruedas alarga la frenada', () => {
  const stop = (assists: typeof RAW): number => { const r = rig(CAR, { assists, speed: 27.8 }); r.run(8, { brake: 1, clutch: 1 }, () => r.vehicle.speed < 0.2); return r.vehicle.body.position.x; };
  const a = stop(AIDED), b = stop(RAW); ok(b > a * 1.03, `ABS ${a.toFixed(1)} m, bloqueado ${b.toFixed(1)} m`);
});
