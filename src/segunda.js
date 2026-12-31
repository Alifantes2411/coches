// El mercado de segunda mano: coches usados con sus kilómetros, su historia y averías que el vendedor no siempre cuenta. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as CARE from './mantenimiento.js'; import { ids, carPrice, COLORS } from './catalogo.js'; import { CARS, SAVED } from '../engine/index.ts'; import { skill } from './plantilla.js'; import { NATIONS, firstNames, lastNames } from './drivers.js';
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, r50 = v => Math.max(50, Math.round(v / 50) * 50), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MOST = 6, LIFE = 5; // coches a la venta a la vez y semanas que aguanta cada uno
/** Lo que puede traer escondido. `cut`: lo que baja de precio si lo encuentras; `put`: cómo se nota después de comprarlo. */
export const FALLOS = {
  correa: { name: 'La correa de distribución está a punto de saltar', cut: .06, gas: true, put: (C, id) => gasta(C, id, 'belt', 1.35) },
  frenos: { name: 'Pastillas y líquido de frenos acabados', cut: .035, put: (C, id) => gasta(C, id, 'brakes', 1.4) },
  agua: { name: 'Pierde refrigerante', cut: .04, put: (C, id) => gasta(C, id, 'water', 1.35) },
  embrague: { name: 'El embrague patina', cut: .05, gas: true, put: (C, id) => gasta(C, id, 'clutch', 1.45) },
  golpe: { name: 'Tuvo un golpe delantero mal arreglado', cut: .08, put: (C, id) => dana(C, id, { 10: .16, 12: .12, 20: .10, 21: .12 }) },
  lateral: { name: 'Lleva masilla en un lado: recibió un golpe', cut: .05, put: (C, id) => dana(C, id, { 23: .10, 24: .11, 14: .06 }) },
  cuenta: { name: 'Le han quitado kilómetros', cut: .10, put: (C, id) => { CARE.tire(C, id, .3); } },
  papeles: { name: 'Tiene multas sin pagar', cut: .04, put: (C, id, q) => { C.money = Math.max(0, C.money - multa(q)); } },
};
const KEYS = Object.keys(FALLOS), multa = q => r50(q.p * .05), gasta = (C, id, k, v) => { const B = C.care[id] ||= { w: {}, bad: [], km: 0 }; if (CARE.careOf(id).some(q => q.id === k)) B.w[k] = Math.max(B.w[k] || 0, v); }, dana = (C, id, z) => { const L = Array(SAVED).fill(0); const was = C.dmg[id] || []; for (let i = 0; i < SAVED; i++) L[i] = Math.max(was[i] || 0, z[i] || 0); BOX.setDamage(C, id, L); };
/** Quién lo vende y qué cuenta. La historia da pistas, no certezas. */
export const DUENOS = [
  ['Lo llevaba a la compra y poco más', .5, .25], ['Un profesor que apunta cada revisión en una libreta', .7, .12], ['De un chaval que «casi nunca» corría con él', 1.1, .6], ['Tres dueños en cuatro años', 1.2, .55], ['Coche de empresa, siempre en autopista', 1.6, .3], ['Estuvo dos años parado en un garaje', .4, .45],
  ['De una autoescuela: marchas ha visto muchas', 1.5, .5], ['Corrió dos temporadas de aficionados', 1.2, .65], ['Herencia de un tío que lo cuidaba más que a la familia', .6, .15], ['El vendedor tiene mucha prisa y no dice por qué', 1, .75], ['Vino de fuera y falta un sello en los papeles', 1.1, .6], ['Un repartidor: motor, impecable; asientos, no tanto', 1.8, .35],
];
/** C.club.used = { L: [{ n: número, m: coche, o: dueño, km: en miles, f: averías escondidas, k: las que ya sabes, i: si lo has mirado, r: si has regateado, p: precio, c: tono de la pintura, w: hasta cuándo está }], n: contador } */
export const newUsed = () => ({ L: [], n: 0 });
const ficha = (C, s, extra = {}) => {
  const h = k => hash(s, k), cls = C0.catOf(C.cat), next = C0.nextCat(C.cat), up = next && h(1) < .15 ? next : cls, cash = Math.max(1800, C.money * 1.6), K = ids().filter(id => { const hp = C0.powerOf(id); return hp <= up.max && !C.owned[id] && !C.club.used.L.some(q => q.m === id) && C.club.obra?.m !== id; }), fit = K.filter(id => carPrice(id) <= cash && carPrice(id) > cash * .12), P = h(2) < .7 && fit.length > 4 ? fit : K; if (!P.length) return null;
  const m = P[Math.floor(h(3) * P.length)], o = Math.floor(h(4) * DUENOS.length), [, use, risk] = DUENOS[o], old = clamp(2026 - (CARS[m].year || 2010), 3, 32), km = Math.max(9, Math.round((20 + old * 6.5 * use) * (.6 + h(5) * .7))), f = KEYS.filter((k, i) => (!FALLOS[k].gas || !CARE.isElectric(m)) && h(20 + i) < risk * .28 * (k === 'cuenta' || k === 'papeles' ? .6 : 1)).slice(0, 3);
  const base = .93 - clamp(km / 200, 0, 1) * .2, shy = f.length ? 1 - f.reduce((n, k) => n + FALLOS[k].cut, 0) * .25 : 1, p = r50(carPrice(m) * base * shy * (.95 + h(6) * .1)); return { n: 0, m, o, km, f, k: [], i: 0, r: 0, p, c: Math.floor(h(7) * PINTURAS.length), w: C0.absOf(C) + 2 + Math.floor(h(8) * (LIFE - 1)), ...extra };
};
export const PINTURAS = ['', '#1c2126', '#d9dde0', '#7a1420', '#1f3f6b', '#4f5d4a', '#8b8f94', '#b98a2c'];
export const colorOf = q => PINTURAS[q.c] || COLORS[q.m];
/** Llegan coches nuevos y se van los viejos. Algunos se los lleva un rival, que también compra de segunda mano. */
export function week(C) {
  if (!C.world) return; const U = C.club.used, abs = C0.absOf(C), s = (C.world.seed % 9973) * 7 + abs * 131, out = []; U.L = U.L.filter(q => { if (C.owned[q.m]) return false; if (q.w > abs) return true; out.push(q); return false; });
  const q = out.find(q => hash(s, q.n + 3) < .6), p = q && comprador(C, q, s); if (p) M.report(C.world, abs, 'coche', `${M.nameOf(p)} se lleva el ${CARS[q.m].name} de segunda mano`, q.f.length ? 'Lo compró sin mirarlo por debajo y ya lo tiene en el taller. Pagará la avería de su bolsillo.' : 'Buscaba uno de repuesto para rodar. Dicen que ha salido bueno.', 'car', p.i);
  let g = 0; while (U.L.length < MOST && g++ < 12) { const e = ficha(C, s + g * 17); if (e && !U.L.some(q => q.m === e.m)) U.L.push({ ...e, n: ++U.n }); }
}
/** Un rival de tu categoría con dinero de sobra lo compra de verdad: paga y, si trae sorpresa, la paga también. */
function comprador(C, q, s) { const L = C.world.ps.filter(p => p.k === C.cat && p.e > q.p * 1.3); if (!L.length) return null; const p = L[Math.floor(hash(s, 5) * L.length)]; p.e = Math.max(0, Math.round(p.e - q.p * .5 - q.f.reduce((n, k) => n + FALLOS[k].cut, 0) * q.p)); /* recupera la mitad vendiéndolo después */ return p; }
export const find = (C, n) => C.club.used.L.find(q => q.n === n);
// ---------- mirarlo a fondo ----------
/** Lo que se acierta al mirar: solo, poco; con tu mecánico, según su nivel. */
const OJO = [.5, .62, .75, .86, .94, 1];
export const inspectPrice = C => skill(C, 'mecanico') ? 0 : 60 * { P: 1, T: 2, X: 4 }[C.cat];
export const sure = C => Math.round(OJO[skill(C, 'mecanico')] * 100);
export function inspect(C, n) { const q = find(C, n), p = inspectPrice(C); if (!q || q.i || p > C.money) return null; C.money -= p; q.i = 1; const l = skill(C, 'mecanico'); q.k = q.f.filter(k => hash(q.n * 97 + (C.world.seed % 997), KEYS.indexOf(k)) < OJO[l]); return q.k; }
/** Regatear, una vez por coche. Con averías a la vista, el vendedor no tiene donde agarrarse. */
export const dealOf = q => r50(q.p * (1 - .05 - q.k.reduce((n, k) => n + FALLOS[k].cut * 1.1, 0)));
export function haggle(C, n) { const q = find(C, n); if (!q || q.r) return null; q.r = 1; const ok = hash(q.n * 31 + (C.world.seed % 991), 9) < (q.k.length ? .88 : .42) + skill(C, 'coches') * .06; if (ok) q.p = dealOf(q); return ok; }
export const buyBlocked = (C, q) => C.owned[q.m] ? 'Ya tienes uno igual' : q.p > C.money ? 'No te llega' : '';
/** Lo compras: es tuyo con todo lo que trae, lo sepas o no. Devuelve {list: [avería], news: las que no sabías}. */
export function buy(C, n) {
  const q = find(C, n); if (!q || buyBlocked(C, q)) return null; const id = q.m; C.money -= q.p; C.owned[id] = []; C.paid[id] = q.p; C.colors[id] = colorOf(q); C.model = id; BOX.setsOf(C, id); if (C.pilot?.num) C.looks[id] = C0.plainLook(C); const B = C.care[id] = { w: {}, bad: [], km: 0 }; for (const e of CARE.careOf(id)) B.w[e.id] = Math.round(clamp(hash(q.n * 13, e.price) * .75, 0, .7) * 100) / 100; CARE.tire(C, id, Math.min(.6, q.km / 420)); for (const k of q.f) FALLOS[k].put(C, id, q);
  C.club.used.L = C.club.used.L.filter(e => e !== q); return { id, list: q.f, news: q.f.filter(k => !q.k.includes(k)) };
}
/** Nombre de quien lo vende, siempre el mismo para un coche. */
export function seller(q) { const n = NATIONS[q.n * 7 % NATIONS.length], F = firstNames(n), L = lastNames(n); return `${F[q.n * 13 % F.length]} ${L[q.n * 17 % L.length]}`; }
export function clean(raw, C) {
  const U = newUsed(), n = (v, a, b) => Number.isFinite(v) ? clamp(Math.round(v), a, b) : a; if (!raw || typeof raw !== 'object') return U; U.n = n(raw.n, 0, 1e7); const seen = new Set(); for (const q of (Array.isArray(raw.L) ? raw.L : []).slice(0, MOST)) if (q && CARS[q.m] && ids().includes(q.m) && !C.owned[q.m] && !seen.has(q.n) && q.p > 0) { seen.add(q.n); const f = KEYS.filter(k => Array.isArray(q.f) && q.f.includes(k)); U.L.push({ n: n(q.n, 1, 1e7), m: q.m, o: n(q.o, 0, DUENOS.length - 1), km: n(q.km, 1, 999), f, k: f.filter(k => Array.isArray(q.k) && q.k.includes(k)), i: q.i ? 1 : 0, r: q.r ? 1 : 0, p: n(q.p, 50, 1e7), c: n(q.c, 0, PINTURAS.length - 1), w: n(q.w, 0, 1e6) }); } U.n = Math.max(U.n, ...U.L.map(q => q.n), 0); return U;
}
