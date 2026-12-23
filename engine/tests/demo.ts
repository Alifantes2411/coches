/**
 * Runner de consola: aceleración, frenada y giro con telemetría.
 *   npm run fisica               → coche de ejemplo RWD de 300 CV
 *   npm run fisica -- corsa a.csv → otro coche, y guarda la grabación
 */
import fs from 'node:fs';
import { CARS, average, distance, peak, timeBetween, toCsv } from '../index.ts';
import { rig } from './rig.ts';

const car = process.argv[3] ?? 'rwd300', csv = process.argv[4], data = CARS[car];
if (!data) { console.log(`Coches: ${Object.keys(CARS).join(', ')}`); process.exit(1); }
const num = (v: number, w: number, d = 1): string => v.toFixed(d).padStart(w);
const four = (r: ReturnType<typeof rig>, c: string, i: number, k: number, d: number): string => ['DI', 'DD', 'TI', 'TD'].map(w => num(r.log.get(i, `${c}_${w}`) * k, 6, d)).join('');

function table(title: string, r: ReturnType<typeof rig>, every: number): void {
  console.log(`\n── ${title}\n  t(s)  km/h M   rpm  gLon  gLat |  desliz. long. (%)     |  deriva (°)            |  carga (kN)            |  amortig. (mm)         | goma °C`);
  for (let i = 0; i < r.log.length; i += Math.round(240 * every)) {
    const g = (c: string): number => r.log.get(i, c);
    console.log(num(g('time'), 6, 2) + num(g('speed') * 3.6, 6) + ' ' + g('gear') + num(g('rpm'), 6, 0) + num(g('gLong'), 6, 2) + num(g('gLat'), 6, 2) + ' |' + four(r, 'slipRatio', i, 100, 1) + ' |' + four(r, 'slipAngle', i, 57.3, 1) + ' |' + four(r, 'load', i, 0.001, 2) + ' |' + four(r, 'travel', i, 1000, 0) + ' |' + num(g(`tyreTemp_${data.drive === 'FWD' ? 'DI' : 'TI'}`), 6, 0));
  }
}
console.log(`${data.name} · ${data.version} · ${data.engine.baseHorsepower} CV · ${data.mass} kg · ${data.drive} · reparto ${Math.round(data.frontWeight * 100)}/${Math.round(100 - data.frontWeight * 100)}`);

const a = rig(car); a.run(40, { throttle: 1 }, () => a.vehicle.speed > 160 / 3.6);
table('ACELERACIÓN 0-160 km/h', a, 1);
const b = rig(car, { speed: 100 / 3.6 }); b.run(8, { brake: 1 }, () => b.vehicle.speed < 0.1);
table('FRENADA 100-0 km/h', b, 0.25);
const c = rig(car, { speed: 80 / 3.6 }); c.run(1, { throttle: 0.2 }); c.run(3, { throttle: 0.3, steerAngle: 0.07 }); c.run(3, { throttle: 0.4, steerAngle: 0.14 });
table('GIRO a 80 km/h, volante en dos escalones', c, 0.5);

console.log(`\n── RESUMEN
  0-100 km/h        ${timeBetween(a.log, 0.1, 100 / 3.6).toFixed(2)} s${data.real ? `   (ficha real: ${data.real.zeroToHundred} s)` : ''}
  80-120 km/h       ${timeBetween(a.log, 80 / 3.6, 120 / 3.6).toFixed(2)} s
  100-0 km/h        ${distance(b.log).toFixed(1)} m, máximo ${peak(b.log, 'gLong').toFixed(2)} g
  Lateral sostenido ${average(c.log, 'gLat', 1).toFixed(2)} g
  Régimen máximo    ${peak(a.log, 'rpm').toFixed(0)} rpm`);
if (csv) { fs.writeFileSync(csv, toCsv(a.log, 4)); console.log(`  Grabación         ${csv}`); }
