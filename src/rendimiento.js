// Rendimiento de un coche en números: cómo corre de serie, cómo va ahora, hasta dónde llega con piezas en una categoría y en qué gana o pierde frente a otro. Sin dependencias gráficas.
import { CARS, buildRating } from '../engine/index.ts';
import * as PARTS from './parts.js';
import { catOf, powerOf, roomOf } from './carrera.js';
import { gradeOf, topGrade } from './grados.js';
import { ids } from './catalogo.js';
import { kitOf } from './aspecto.js';
/** Lo que se mide: [clave, nombre, unidad, decimales, peor, mejor]. Peor y mejor son los extremos de la barra; en segundos y metros, menos es mejor. */
export const MEDIDAS = [['pr', 'Rendimiento', ' PR', 0, 200, 1100], ['hp', 'Potencia', ' CV', 0, 30, 700], ['kg', 'Peso', ' kg', 0, 2000, 700], ['sprint', '0-100 km/h', ' s', 1, 16, 3], ['top', 'Velocidad', ' km/h', 0, 130, 340], ['grip', 'Agarre en curva', ' g', 2, .65, 1.45], ['stop', 'Frenada desde 100', ' m', 1, 56, 26]];
/** Todas las medidas de un coche con un montaje y, si se da, con su aspecto, que también pesa y roza. */
export function medir(id, build, look) { const kit = look && kitOf(look), b = kit ? { ...build, kit } : build; return { ...PARTS.sheetOf(id, b), ...PARTS.roadOf(id, b), hp: powerOf(id, build) }; }
const best = new Map();
/** El mejor montaje de un coche en una categoría: pieza a pieza, la que más PR da, sin pasar de los CV permitidos, de lo que aguanta el motor ni del grado que se vende en ella. */
export function mejorMontaje(id, cat) {
  const key = id + cat; if (best.has(key)) return best.get(key); const c = catOf(cat), top = topGrade(cat); let b, now = buildRating(CARS[id]); const cap = n => Math.min(c.max, roomOf({ cat }, id, n));
  for (let step = 0; step < 40; step++) { let win = null, most = now + .5; for (const [s] of PARTS.ROWS) { const q = PARTS.choices(id, b, s); for (const p of q.list) { if (p === q.now || gradeOf(p) > top) continue; const n = PARTS.withPart(id, b, s, p); if (powerOf(id, n) > Math.max(cap(n), powerOf(id))) continue; const v = buildRating(CARS[id], n); if (v > most) { most = v; win = n; } } } if (!win) break; b = win; now = most; }
  best.set(key, b); return b;
}
const part = ([, , , , lo, hi], v) => Math.max(.02, Math.min(1, (v - lo) / (hi - lo)));
/** Las barras de un coche: `now`, cómo está; `was`, de serie; `far`, con todas las piezas de la categoría `cat`; `vs`, el coche con el que se compara. Cada fila: {k, name, unit, dec, value, far, a, b, c, diff, good}, con `a` (de serie), `b` (ahora) y `c` (tope) de 0 a 1. */
export function barras(id, { build, look, cat, vs } = {}) {
  const now = medir(id, build, look), was = medir(id), far = cat ? medir(id, mejorMontaje(id, cat)) : null, ref = vs && medir(vs.id, vs.build, vs.look);
  return MEDIDAS.map(m => { const [k, name, unit, dec, lo, hi] = m, r = v => +v.toFixed(dec), better = far && (hi > lo ? far[k] > now[k] : far[k] < now[k]), d = ref ? r(r(now[k]) - r(ref[k])) : r(r(now[k]) - r(was[k])); return { k, name, unit, dec, value: r(now[k]), far: better ? r(far[k]) : null, a: Math.min(part(m, was[k]), part(m, now[k])), b: part(m, now[k]), c: better ? part(m, far[k]) : part(m, now[k]), diff: d, good: d ? d > 0 === hi > lo : null }; });
}
/** Puesto de un coche de serie entre los que se venden, por PR: [puesto, cuántos hay]. */
export function puesto(id) { const L = ids(), v = buildRating(CARS[id]); return [1 + L.filter(q => buildRating(CARS[q]) > v).length, L.length]; }
