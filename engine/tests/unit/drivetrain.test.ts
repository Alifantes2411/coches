import { vehicleParams } from '../../data/catalog.ts';
import { Driveline } from '../../physics/drivetrain/driveline.ts';
import { Engine } from '../../physics/drivetrain/engine.ts';
import { Gearbox } from '../../physics/drivetrain/gearbox.ts';
import type { DiffType, Drive } from '../../physics/types.ts';
import { near, ok, test } from '../harness.ts';

function bench(drive: Drive, type: DiffType, road: number[]) {
  const p = vehicleParams('rwd300'), d = { type, preload: 60, powerLock: 0.4, coastLock: 0.2 };
  Object.assign(p, { drive, frontSplit: 0.4, frontDiff: d, rearDiff: d, centreDiff: d });
  const e = new Engine(p.engine), g = new Gearbox(p.gearbox), l = new Driveline(p), w = new Float64Array(4).fill(40);
  g.force(2); e.speed = l.inputSpeed(w, g.ratio);
  const R = Float64Array.from(road), I = new Float64Array(4).fill(1.2), B = new Float64Array(4);
  for (let i = 0; i < 60; i++) { e.torque = 300; l.step(1 / 480, e, g, w, R, I, B, 600); }
  return { w, e, g, l };
}
test('embrague acoplado: motor y ruedas giran juntos', () => { const { w, e, g, l } = bench('RWD', 'lsd', [0, 0, 700, 700]); near(e.speed, l.inputSpeed(w, g.ratio), 1e-6); });
test('RWD no manda par delante; FWD no manda par detrás', () => {
  ok(bench('RWD', 'open', [0, 0, 500, 500]).l.driveTorque[0] === 0, 'RWD'); ok(bench('FWD', 'open', [500, 500, 0, 0]).l.driveTorque[2] === 0, 'FWD');
});
test('AWD reparte según el diferencial central', () => { const T = bench('AWD', 'open', [400, 400, 600, 600]).l.driveTorque; ok(T[0] > 0 && T[2] > T[0], [...T].join(' ')); });
test('con una rueda en el aire: abierto patina, LSD menos, bloqueado nada', () => {
  const gap = (t: DiffType): number => { const { w } = bench('RWD', t, [0, 0, 0, 1500]); return w[2] - w[3]; };
  const o = gap('open'), l = gap('lsd'), k = gap('locked'); ok(o > l * 1.15 && l > k && Math.abs(k) < 1e-6, `${o} ${l} ${k}`);
});
test('el corte de inyección limita el régimen', () => {
  const p = vehicleParams('rwd300'), e = new Engine(p.engine); let top = 0;
  for (let i = 0; i < 4800; i++) { e.speed += e.update(1, true) / p.engine.inertia / 480; top = Math.max(top, e.speed); }
  ok(top < p.engine.limiter * 1.02 && top > p.engine.limiter * 0.99, `${top}`);
});
test('el freno para la rueda sin invertirla', () => {
  const p = vehicleParams('rwd300'), l = new Driveline(p), g = new Gearbox(p.gearbox), e = new Engine(p.engine), w = new Float64Array(4).fill(3); g.force(0);
  for (let i = 0; i < 100; i++) { l.step(1 / 480, e, g, w, new Float64Array(4), new Float64Array(4).fill(1), new Float64Array(4).fill(2000), 0); ok(w.every(x => x >= 0), 'invertida'); }
  ok(w[0] === 0, 'no se para');
});
