import { toTyre } from '../../data/assembly.ts';
import { materials } from '../../data/catalog.ts';
import { COMPONENTS, type TyrePart } from '../../data/components.ts';
import { magic, solveStiffness } from '../../physics/tyres/magicFormula.ts';
import { Tyre } from '../../physics/tyres/tyre.ts';
import { near, ok, test } from '../harness.ts';

const p = toTyre(COMPONENTS.Tire_Comfort_Standard as TyrePart, 3000), dry = materials[0];
/** Estado estacionario a 30 m/s con un deslizamiento dado. */
function steady(slipRatio: number, slipAngle: number, load = p.nominalLoad, surface = dry): Tyre {
  const t = new Tyre(p), v = 30;
  t.surfaceTemp = t.coreTemp = p.thermal.optimal;
  for (let i = 0; i < 40; i++) { t.surfaceTemp = t.coreTemp = p.thermal.optimal; t.update(1 / 480, v, v * Math.tan(slipAngle), v * (1 + slipRatio) / 0.3, 0.3, load, 0, surface); }
  return t;
}
test('Magic Formula: el pico cae en deslizamiento normalizado 1 y vale 1', () => {
  const b = solveStiffness(1.5, 0.1);
  near(magic(1, b, 1.5, 0.1), 1, 1e-9); ok(magic(0.9, b, 1.5, 0.1) < 1 && magic(1.2, b, 1.5, 0.1) < 1, 'no es un máximo');
});
test('fuerza máxima = μ·N en longitudinal y lateral', () => {
  near(steady(p.peakSlipRatio, 0).fx, p.muX * p.nominalLoad, 15); near(steady(0, p.peakSlipAngle).fy, -p.muY * p.nominalLoad, 15);
});
test('combinado: frenar girando quita agarre lateral', () => {
  const a = Math.abs(steady(0, p.peakSlipAngle).fy), t = steady(-p.peakSlipRatio, p.peakSlipAngle);
  ok(Math.abs(t.fy) < a * 0.8, 'el lateral no baja'); ok(Math.hypot(t.fx, t.fy) < p.muX * p.nominalLoad * 1.01, 'se sale de la elipse');
});
test('más carga da más fuerza, pero menos por kilo', () => {
  const a = -steady(0, 0.13, 3000).fy, b = -steady(0, 0.14, 6000).fy;
  ok(b > a * 1.6 && b < a * 1.97, `relación ${b / a}`);
});
test('la hierba y la grava dan menos agarre que el asfalto', () => {
  const f = materials.map(m => -steady(0, 0.15, 3000, m).fy); ok(f[0] > f[1] && f[1] > f[2] && f[2] > f[3], f.join(' '));
});
test('patinar calienta y desgasta; rodar libre no', () => {
  const s = new Tyre(p), r = new Tyre(p);
  for (let i = 0; i < 2400; i++) { s.update(1 / 480, 20, 6, 60, 0.3, 3000, 0, dry); r.update(1 / 480, 20, 0, 20 / 0.3, 0.3, 3000, 0, dry); }
  ok(s.surfaceTemp > r.surfaceTemp + 12, `${s.surfaceTemp} / ${r.surfaceTemp}`); ok(s.wear > 0 && r.wear < 1e-6, 'desgaste');
});
