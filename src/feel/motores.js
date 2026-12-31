// Cómo suena cada motor: cuántos cilindros tiene, cómo los enciende, su cilindrada, si es diésel, turbo o de altas vueltas, y qué escape lleva. De aquí salen los timbres que sintetiza ProceduralVehicleAudio.js, para tu coche y para los de los rivales.
import { CARS, partIds } from '../../engine/index.ts';
const BOXER = ['ilmari', 'aldori'], hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return ((h ^ h >>> 13) >>> 0) % 1000 / 1000; };
/** Reparto de la fuerza entre los armónicos. c: cilindros; half: los de medio encendido; odd: los sueltos; fires: explosiones de más peso cada cierto número (el borboteo de un V8, el galope de un bóxer). */
const ORDEN = { 2: { half: .5, odd: .5, beat: 1 }, 3: { half: 0, odd: .26, beat: 0 }, 4: { half: .22, odd: .10, beat: 0 }, b4: { half: .62, odd: .30, beat: 2 }, 5: { half: 0, odd: .34, beat: 0 }, 6: { half: .10, odd: .06, beat: 0 }, v6: { half: .34, odd: .12, beat: 0 }, b6: { half: .24, odd: .10, beat: 0 }, 8: { half: .55, odd: .34, beat: 4 }, 10: { half: .3, odd: .16, beat: 0 }, 12: { half: .12, odd: .05, beat: 0 } };
export const ESCAPES = { Exhaust_Stock: { hz: 145, db: 9, top: 3200, k: 1 }, Exhaust_Sport: { hz: 128, db: 10.5, top: 3500, k: 1.12 }, Exhaust_Titanium: { hz: 215, db: 8, top: 5200, k: 1.35 }, Exhaust_Race: { hz: 168, db: 11.5, top: 4600, k: 1.55 } };
const got = new Map();
/** {c: cilindros, o: clave de orden, l: litros, kind: normal | altas | turbo | viejo | diesel, u: rasgo propio del coche, de 0 a 1, key: timbres iguales comparten bucles}. Sin explosiones, `null`. */
export function motorDe(id) {
  if (got.has(id)) return got.get(id); const car = CARS[id], e = car.stock.engine, v = String(car.version || ''), l = parseFloat((v.match(/(\d\.\d+)/) || [])[1]) || (/Integrale/.test(v) ? 2 : 1.6), brand = car.maker || car.brand || '', box = BOXER.some(b => String(brand).toLowerCase().includes(b) || String(car.name).toLowerCase().includes(b)); if (/^Electric/.test(e)) { got.set(id, null); return null; }
  const kind = /Diesel/.test(e) ? 'diesel' : /OldSchool/.test(e) ? 'viejo' : /Turbo/.test(e) ? 'turbo' : /HighRev/.test(e) ? 'altas' : 'normal', V = +(v.match(/\bV(\d+)/) || [])[1] || 0;
  let c = V || (l < .8 ? 3 : l <= 1.25 && car.year >= 2008 || l <= 1.05 ? 3 : l < 2.35 ? 4 : l <= 2.55 ? kind === 'diesel' ? 4 : 5 : l < 4 ? 6 : l < 6.5 ? 8 : 12); if (kind === 'altas' && l < 4 && !V) c = l > 2.6 ? 6 : l < .8 ? 3 : 4;
  const o = box && c === 4 ? 'b4' : box && c === 6 ? 'b6' : c === 6 && V ? 'v6' : ORDEN[c] ? String(c) : c < 6 ? '4' : c < 10 ? '8' : '12', q = { c, o, l, kind, u: hash(id), key: `${o}-${kind}-${l < 1.3 ? 's' : l < 2.6 ? 'm' : 'l'}` }; got.set(id, q); return q;
}
/** Escape montado. */
export const escapeDe = (id, build) => ESCAPES[partIds(CARS[id], build).exhaust] || ESCAPES.Exhaust_Stock;
const G4 = { c: 4, o: '4', l: 1.8, kind: 'normal', u: .5, key: '4-normal-m' };
/** Timbre: resonancias [Hz, ancho, ganancia] y cuánto pesan los armónicos que no son del encendido. `l`: régimen, de 0 a 1; `on`: con carga o en retención. */
export function voz(m, l, on) {
  const q = m || G4, W = ORDEN[q.o], s = Math.max(.72, Math.min(1.3, (1.8 / q.l) ** .28)) * (.95 + q.u * .10), D = q.kind === 'diesel', A = q.kind === 'altas', T = q.kind === 'turbo' || q.kind === 'viejo', F = on ? [[95, 60, 1], [190, 90, .9], [340, 140, .62], [620, 220, .38], [1150, 420, .20 + .14 * l], [2300, 900, .07 + .08 * l]] : [[70, 45, 1], [135, 60, .85], [240, 90, .75], [430, 130, .50], [820, 240, .16 + .10 * l]];
  const tilt = f => (D ? f > 900 ? 1.5 : f > 300 ? .8 : 1.15 : A ? f > 900 ? 1.7 : f > 300 ? 1.25 : .85 : T ? f > 900 ? .62 : 1.05 : 1), form = F.map(([f, w, g]) => [f * s, w * s, g * tilt(f)]);
  return { c: q.c, form, half: on ? W.half : Math.min(.8, W.half + .33), odd: on ? W.odd : Math.min(.6, W.odd + .20), beat: W.beat, hiss: (on ? .5 + .7 * l : .25) * (D ? 1.9 : A ? 1.2 : T ? .85 : 1), uneven: on ? D ? .22 : q.o === '8' || q.o === 'b4' ? .16 : 0 : D ? .3 : .55, knock: D ? .55 : 0, top: (on ? 4200 : 2300) * (A ? 1.15 : T ? .85 : 1), seed: 7 + Math.floor(q.u * 9000) };
}
