// Restaurar clásicos: aparece un coche abandonado, se compra por poco y se arregla pieza a pieza, eligiendo si con piezas originales o con apaños. Al acabar te lo quedas, lo expones o lo vendes a un coleccionista. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as FAMA from './fama.js'; import * as SEDE from './sede.js'; import { ids, carPrice, COLORS } from './catalogo.js'; import { skill } from './plantilla.js'; import { yearOf } from './catalogo.js'; import { CARS } from '../engine/index.ts';
const eur = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, r10 = v => Math.max(10, Math.round(v / 10) * 10), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Las ocho partes de una restauración, en el orden en que conviene hacerlas, con lo que se lleva cada una del presupuesto. */
export const PARTES = [
  ['chasis', 'Chasis y óxido', .18, 'Cortar lo podrido y soldar chapa nueva'], ['motor', 'Motor', .22, 'Abrirlo, medirlo todo y volverlo a cerrar'], ['caja', 'Caja y embrague', .11, 'Sincronizadores, retenes y disco'], ['bajos', 'Suspensión y dirección', .11, 'Silentblocks, rótulas y muelles'],
  ['frenos', 'Frenos', .08, 'Latiguillos, bombines y discos'], ['cables', 'Electricidad', .08, 'Treinta años de empalmes, uno a uno'], ['dentro', 'Interior', .10, 'Asientos, techo y ese volante'], ['pintura', 'Pintura y cromados', .12, 'Lijar, lijar y volver a lijar'],
];
/** Cómo se hace cada parte: lo que cuesta y lo bien que queda. */
export const MODOS = { original: { name: 'Con piezas originales', k: 1.25, q: 1 }, taller: { name: 'Con piezas de ahora', k: 1, q: .72 }, apano: { name: 'Con lo que hay', k: .62, q: .38 } };
const PISTAS = ['en un pajar, debajo de una lona y de dos gallinas', 'en el garaje de una casa en venta', 'en una nave que van a derribar', 'detrás de una gasolinera cerrada desde hace años', 'en un huerto, con un naranjo saliendo por el capó', 'en el fondo de un aparcamiento, con multas de otro siglo', 'en un monasterio, y nadie sabe cómo llegó', 'en el desguace, a un día de la prensa'];
/** C.club.obra = { m: coche, st: lo hecho en cada parte (0, sin hacer; si no, lo bien que ha quedado), g: gastado, w: última semana de trabajo, x: sitio donde estaba } o nada. C.club.hallazgo = { m, p: precio, w: hasta cuándo, x } o nada. */
export const isClassic = id => yearOf(id) <= 2002;
const RICH = { P: 1, T: 1.7, X: 2.8 };
/** Valor del coche ya restaurado, por lo que se parte el presupuesto. */
export const valueOf = m => carPrice(m), budget = m => valueOf(m) * .5;
export function week(C) {
  const K = C.club, abs = C0.absOf(C); if (!C.world) return; if (K.hallazgo && K.hallazgo.w <= abs) K.hallazgo = null; if (K.hallazgo || K.obra || abs - (K.obraAt || 0) < 6 || hash(C.world.seed % 9973 + abs, 401) > .14) return;
  const max = C0.catOf(C.cat).max, L = ids().filter(id => isClassic(id) && !C.owned[id] && C0.powerOf(id) <= Math.max(max, 130) && !K.used.L.some(q => q.m === id) && !K.leg.cars.some(q => q.m === id) && valueOf(id) < Math.max(9000, C.money * 2.5)); if (!L.length) return; const m = L[Math.floor(hash(abs, C.world.seed % 991) * L.length)], x = Math.floor(hash(abs, 77) * PISTAS.length);
  K.hallazgo = { m, p: r10(valueOf(m) * (.12 + hash(abs, 78) * .08)), w: abs + 4, x }; C0.MAIL.post(C, { k: 'compras', from: 'Un vecino del pueblo', t: 'Creo que he encontrado un coche de los buenos', x: `Un ${CARS[m].name} de ${yearOf(m)} ${PISTAS[x]}. Está para llorar, pero está entero. Piden ${eur(K.hallazgo.p)} y se lo llevan en un mes si nadie lo quiere.`, go: 'c-clasico', same: 'clasico' });
}
export const placeOf = x => PISTAS[x] || PISTAS[0];
export function rescue(C) { const K = C.club, h = K.hallazgo; if (!h || K.obra || h.p > C.money || C.owned[h.m]) return false; C.money -= h.p; K.obra = { m: h.m, st: PARTES.map(() => 0), g: h.p, w: 0, x: h.x }; K.hallazgo = null; return true; }
export const stepPrice = (C, i, modo) => r10(budget(C.club.obra.m) * PARTES[i][2] * MODOS[modo].k * (1 - SEDE.perk(C, 'obra')));
/** Un maestro mecánico adelanta trabajo él solo: cada tres semanas hace una parte sin gastar tus acciones. */
export const helps = C => skill(C, 'mecanico') > 2 && C0.absOf(C) - (C.club.obra?.w || 0) >= 3;
export const costActs = C => helps(C) ? 0 : 1;
export function stepBlocked(C, i, modo = 'apano') { const O = C.club.obra; return !O ? 'No tienes ningún clásico entre manos' : O.st[i] ? 'Esta parte ya está hecha' : i > 1 && !O.st[0] ? 'Antes hay que arreglar el chasis' : i === 7 && O.st.slice(0, 7).some(v => !v) ? 'La pintura va la última' : stepPrice(C, i, modo) > C.money ? 'No te llega' : C.acts < costActs(C) ? 'Sin acciones esta semana' : ''; }
/** Se hace una parte. Queda mejor o peor según las piezas, la mano de tu mecánico y un poco de suerte. */
export function work(C, i, modo) { if (!MODOS[modo] || stepBlocked(C, i, modo)) return null; const O = C.club.obra, p = stepPrice(C, i, modo), a = costActs(C), q = clamp(MODOS[modo].q * .82 + skill(C, 'mecanico') * .03 + (hash(C0.absOf(C) * 31 + i, C.world.seed % 991) - .4) * .16, .15, 1); C.money -= p; C.acts -= a; if (!a) O.w = C0.absOf(C); O.g += p; O.st[i] = Math.round(q * 100); return { p, q: O.st[i], done: done(C), a }; }
export const done = C => !!C.club.obra && C.club.obra.st.every(v => v > 0), made = C => C.club.obra ? C.club.obra.st.filter(v => v > 0).length : 0;
/** Nota final, de 0 a 100: la media, pesada por lo que cuenta cada parte. */
export const grade = O => Math.round(PARTES.reduce((n, p, i) => n + p[2] * (O.st[i] || 0), 0));
export const gradeText = v => v >= 85 ? 'De concurso' : v >= 68 ? 'Como salió de fábrica' : v >= 48 ? 'Muy digno' : 'Con remiendos, pero anda';
/** Lo que paga un coleccionista: lo que has gastado y un jornal por tu trabajo, más alto cuanto mejor ha quedado. Se gana algo más que en el taller, no una fortuna. */
export const collector = C => { const O = C.club.obra; return r10(O.g + 8 * 175 * RICH[C.cat] * clamp((grade(O) - 20) / 55, .1, 1.35)); };
/** Se acaba. `how`: quedar (es tuyo), museo o vender. */
export function finish(C, how) {
  const K = C.club, O = K.obra; if (!done(C)) return null; const v = grade(O), m = O.m, name = CARS[m].name; let text = ''; if (how === 'quedar' && C.owned[m]) return null; if (how === 'museo' && K.leg.cars.length >= SEDE.perk(C, 'plazas')) return null;
  if (how === 'vender') { const p = collector(C); C.money += p; text = `Un coleccionista se lo lleva por ${eur(p)}. Has gastado ${eur(O.g)}.`; } else if (how === 'museo') { K.leg.cars.push({ m, c: COLORS[m], y: C.season, k: 'clasico', v }); text = `El ${name} ya está en tu museo, con una placa que cuenta su historia.`; } else { C.owned[m] = []; C.paid[m] = Math.min(O.g, carPrice(m)); C.colors[m] = COLORS[m]; C.care[m] = { w: {}, bad: [], km: 0 }; BOX.setsOf(C, m); if (C.pilot?.num) C.looks[m] = C0.plainLook(C); text = `El ${name} es tuyo y anda. Ya puedes correr con él donde lo admitan.`; }
  FAMA.gain(C, .6 + v / 60); K.hechos = Math.min(999, (K.hechos || 0) + 1); M.report(C.world, C0.absOf(C), 'tu', `${C.pilot.last} devuelve a la vida un ${name}`, `Estaba ${PISTAS[O.x]}. ${gradeText(v)}, dicen quienes lo han visto.`, 'tu'); K.obra = null; K.obraAt = C0.absOf(C); return { text, v };
}
/** Dejarlo a medias: el desguace paga una parte de lo gastado. */
export function giveUp(C) { const K = C.club, O = K.obra; if (!O) return 0; const p = r10(O.g * .45); C.money += p; K.obra = null; K.obraAt = C0.absOf(C); return p; }
export function cleanObra(raw, C) { const n = (v, m) => Number.isFinite(v) && v >= 0 ? Math.min(m, Math.round(v)) : 0; return raw && CARS[raw.m] && ids().includes(raw.m) && Array.isArray(raw.st) ? { m: raw.m, st: PARTES.map((_, i) => n(raw.st[i], 100)), g: n(raw.g, 1e7), w: n(raw.w, 1e6), x: n(raw.x, PISTAS.length - 1) } : null; }
export function cleanHallazgo(raw, C) { const n = (v, m) => Number.isFinite(v) && v >= 0 ? Math.min(m, Math.round(v)) : 0; return raw && CARS[raw.m] && ids().includes(raw.m) && !C.owned[raw.m] && raw.p > 0 ? { m: raw.m, p: n(raw.p, 1e7), w: n(raw.w, 1e6), x: n(raw.x, PISTAS.length - 1) } : null; }
