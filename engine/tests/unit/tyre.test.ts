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

const compound = (id: string): Tyre => new Tyre(toTyre(COMPONENTS[id] as TyrePart, 3000));
/** Fuerza lateral máxima de una goma en su temperatura ideal sobre un firme. */
function peakForce(id: string, surface = dry, camber = 0): number {
  let best = 0;
  for (let a = 0.04; a < 0.4; a += 0.01) { const t = compound(id); for (let i = 0; i < 40; i++) { t.surfaceTemp = t.coreTemp = t.p.thermal.optimal; t.update(1 / 480, 30, 30 * Math.tan(a), 100, 0.3, 3000, camber, surface); } best = Math.max(best, -t.fy); }
  return best;
}
test('cada tipo de goma tiene su sitio: slick en asfalto, rally en tierra', () => {
  const [, , grass, gravel] = materials, slick = 'Tire_Slick_Race', rally = 'Tire_Rally_Gravel', road = 'Tire_Comfort_Standard';
  ok(peakForce(slick) > peakForce('Tire_SemiSlick_Track') && peakForce('Tire_SemiSlick_Track') > peakForce('Tire_Sport_Street') && peakForce('Tire_Sport_Street') > peakForce(road), 'asfalto');
  for (const s of [grass, gravel]) ok(peakForce(rally, s) > peakForce('Tire_AllSeason', s) && peakForce('Tire_AllSeason', s) > peakForce(road, s) && peakForce(road, s) > peakForce(slick, s), s.id);
});
test('la slick sale fría, y al forzarla se gasta más que la de calle', () => {
  const road = 'Tire_Comfort_Standard', grip = (id: string): number => compound(id).condition();
  ok(grip('Tire_Slick_Race') < 0.93 && grip('Tire_AllSeason') > 0.99, 'agarre en la salida');
  const worn = (id: string): number => { const t = compound(id); for (let i = 0; i < 4800; i++) t.update(1 / 480, 30, 2.2, 100, 0.3, 3000, 0, dry); return t.wear; };
  ok(worn('Tire_Slick_Race') > 3 * worn(road) && worn('Tire_Eco_Hard') < worn(road), 'desgaste');
});
test('una rueda muy inclinada pierde agarre, así que el coche desliza antes de volcar', () => {
  const flat = peakForce('Tire_SemiSlick_Track'), lean = peakForce('Tire_SemiSlick_Track', dry, -0.25); ok(lean < flat * 0.65, `${lean} / ${flat}`); near(peakForce('Tire_SemiSlick_Track', dry, 0.001) / flat, 1, 0.01);
});
