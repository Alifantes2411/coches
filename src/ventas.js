// Vender los coches del garaje y saber cuál comprar: lo que dan por cada uno y por qué, los anuncios con compradores que escriben al correo, y lo que recomienda el asesor de coches. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as CARE from './mantenimiento.js'; import * as MAIL from './correo.js'; import * as TEAM from './familia.js'; import * as PARTS from './parts.js';
import { ALL_IDS, carPrice, ids, limitOf, listPrice } from './catalogo.js'; import { CARS } from '../engine/index.ts'; import { manIn, perk, skill } from './plantilla.js'; import { LOOK, option } from './aspecto.js';
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }, r10 = v => Math.round(v / 10) * 10, nameOf = id => CARS[id].name;

// ---------- lo que vale un coche tuyo ----------
/** Lo que costó. Los comprados antes de subir los precios costaron el precio de segunda mano. */
const paidFor = (C, id) => C.paid?.[id] ?? listPrice(id), extra = key => { const [s, i] = key.split(':'); return C0.partPrice(key) || (LOOK[s] ? option(s, i).price : 0); };
/** De dónde sale lo que dan por un coche: {L: [[texto, euros]], total}. El 60 % de lo que costó y el 35 % de lo que lleva puesto; se descuentan el desgaste y los golpes, y un buen asesor saca algo más. */
export function valueOf(C, id) {
  const base = paidFor(C, id) * .6, parts = C.owned[id].reduce((n, k) => n + (C.gift?.[id]?.includes(k) ? 0 : extra(k)), 0) * .35, r = CARE.reliability(C, id), worn = (base + parts) * .2 * (1 - r / 100), hits = Math.min((base + parts) * .3, BOX.repairAllPrice(C, id) * .6), sum = base + parts - worn - hits, more = sum * perk(C, 'coches', 'venta'), L = [['El coche', base]];
  if (parts >= 5) L.push(['Piezas y accesorios', parts]); if (worn >= 5) L.push([`Desgaste, fiabilidad del ${r} %`, -worn]); if (hits >= 5) L.push(['Golpes sin arreglar', -hits]); if (more >= 5) L.push(['Lo que consigue tu asesor', more]); return { L: L.map(([t, v]) => [t, r10(v)]), total: r10(sum + more) };
}

// ---------- anuncios ----------
/** Precio que se pide en un anuncio: [nombre, veces lo que da el concesionario, probabilidad de que llame alguien cada semana]. */
export const ASKS = [['Rápido', 1.1, .8], ['Justo', 1.22, .5], ['Alto', 1.35, .25]];
export const askOf = (C, id, k) => Math.min(r10(valueOf(C, id).total * ASKS[k][1]), r10(carPrice(id) * .95 + C.owned[id].reduce((n, p) => n + extra(p), 0) * .6));
export function list(C, id, k) { if (!C.owned[id] || !ASKS[k] || C0.garage(C).length < 2) return false; C.ads[id] = { k, w: C0.absOf(C) }; return true; }
export function unlist(C, id) { if (!C.ads[id]) return false; delete C.ads[id]; return true; }
const BUYERS = ['Nuria Campos', 'Iván Soler', 'Talleres Riera', 'Marta Lozano', 'Autos Cantabria', 'Óscar Benítez', 'Elena Prado', 'Garaje Montero', 'Raúl Iglesias', 'Colección Valverde'];
/** Una semana más: puede llamar un comprador por cada coche anunciado que no tenga ya una oferta esperando. */
export function week(C) {
  const abs = C0.absOf(C); for (const id in C.ads) {
    const n = ALL_IDS.indexOf(id), h = k => hash(abs * 31 + (C.world?.seed || 0) % 9999, n * 7 + k); if (C.mail.L.some(q => MAIL.waiting(q) && q.ev === 'comprador' && q.p.c === n) || h(1) >= ASKS[C.ads[id].k][2]) continue;
    const ask = askOf(C, id, C.ads[id].k), v = r10(ask * (.92 + h(2) * .08)); MAIL.post(C, { k: 'compras', from: BUYERS[Math.floor(h(3) * BUYERS.length)], t: `Me interesa tu ${nameOf(id)}`, x: `He visto el anuncio. Pides ${ask} € y yo te doy ${v} €, en mano. Dime algo pronto, que estoy mirando otros.`, ev: 'comprador', p: { c: n, v } });
  }
}
/** Las respuestas a un comprador (las usa correo.js). `q.p`: c, el coche; v, lo que ofrece. */
export function answers(C, q) {
  const id = ALL_IDS[q.p.c]; if (!id || !C.owned[id]) return [{ text: 'Ya no lo tienes', run: () => 'Ese coche ya no es tuyo.' }]; const no = C0.garage(C).length < 2 ? 'Es tu único coche' : '', more = r10(q.p.v * 1.08), sell = v => { C0.sellCar(C, id, { price: v }); return `Vendido: cobras ${v} €. El ${nameOf(id)} ya no está en tu garaje.`; };
  return [{ text: `Vender por ${q.p.v} €`, sub: `El concesionario te daría ${valueOf(C, id).total} €`, no, run: () => sell(q.p.v) }, { text: `Pedirle ${more} €`, sub: 'Puede que acepte o que se vaya', no, run: () => hash((C.world?.seed || 0) % 9999 + q.id * 77, q.w + 3) < .4 + skill(C, 'coches') * .07 ? sell(more) : 'Le parece mucho y se busca otro. El anuncio sigue puesto.' }, { text: 'Decirle que no', run: () => 'Seguirá buscando. El anuncio sigue puesto.' }];
}
export function clean(C, raw) { C.ads = {}; for (const id in C.owned) { const a = raw?.ads?.[id]; if (a && ASKS[a.k] && Number.isInteger(a.w) && a.w >= 0 && Object.keys(C.owned).length > 1) C.ads[id] = { k: a.k, w: a.w }; } }

// ---------- qué coche comprar ----------
/** Cuánto se equivoca al juzgar un coche, según su nivel: la familia, el que más. */
const ERR = [.09, .06, .04, .02, .01, 0], HOW = [1, 1, 2, 3, 4, 5];
/** Quién aconseja: el asesor contratado o la familia. */
export const adviser = C => { const m = manIn(C, 'coches'); return { l: skill(C, 'coches'), pro: !!m, name: m ? `${m.f} ${m.l}` : TEAM.nameOf(C.team) }; };
const prOf = (id, build) => PARTS.sheetOf(id, build).pr, eur = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
/** Lo que recomienda comprar, de lo más a lo menos importante: {l, pro, name, L: [{id, k, title, why, miss}], say}. `miss`: lo que falta para pagarlo. Cuanto más nivel, más coches, más motivos y menos errores. */
export function advise(C) {
  const A = adviser(C), cls = C0.catOf(C.cat), max = cls.max, next = C0.nextCat(C.cat), seed = (C.world?.seed || 0) % 9973 + Math.floor(C0.absOf(C) / 4), cash = C.money, L = [], mine = C0.garage(C).filter(id => !C0.over(C, id)), best = mine.map(id => prOf(id, C.builds[id])).sort((a, b) => b - a)[0] || 0;
  const cars = ids().filter(id => !C.owned[id]).map(id => { const hp = C0.powerOf(id), off = 1 + (hash(seed, ALL_IDS.indexOf(id)) - .5) * 2 * ERR[A.l]; return { id, hp, price: carPrice(id), pr: prOf(id) * off, top: Math.min(C0.roomOf(C, id), max) }; }), fit = cars.filter(q => q.hp <= max), pay = fit.filter(q => q.price <= cash), pick = (K, f) => K.filter(q => !L.some(e => e.id === q.id)).sort((a, b) => f(b) - f(a) || a.price - b.price)[0], add = (q, k, title, why) => { if (q) L.push({ id: q.id, k, title, why, miss: Math.max(0, q.price - cash) }); };
  const now = pick(pay, q => q.pr); if (now && now.pr > best) add(now, 'ya', best ? 'Mejor que el tuyo' : 'Para empezar a correr', best ? `De serie ya corre más que el mejor de los tuyos: unos ${Math.max(1, Math.round(now.pr - best))} PR de ventaja.` : `De los que puedes pagar, el que más corre de serie. ${cash > now.price ? `Te quedarían ${eur(cash - now.price)}` : 'Te lo gastas todo en él'}.`);
  if (A.l > 1) { const q = pick(pay, q => q.top / q.hp * 40 + q.pr * .5); if (q && q.top - q.hp > 8 && q.top < 2000) add(q, 'futuro', 'El que más se puede mejorar', `Sale con ${q.hp} CV y en ${cls.name} puede llegar a ${q.top}. Hoy corre menos, pero no se te quedará corto.`); else if (q) add(q, 'futuro', 'Buena base', `Sale con ${q.hp} CV y tiene donde crecer con piezas.`); }
  if (A.l > 2) { const R = [...C0.loose(C), ...C0.tours(C), ...C0.challenges(C)].filter(q => q.lim && !C0.clubGarage(C, q.lim).length), n = q => R.filter(r => !M.RULE.misfit(r.lim, q.id, q.hp)).length, q = pick(cars.filter(q => q.price <= cash && n(q)), q => n(q) * 1e4 + q.pr); if (q) add(q, 'semana', 'Te abre carreras', `Con él entras esta semana en ${n(q) === 1 ? 'una carrera' : `${n(q)} carreras`} por dinero donde ahora no te vale ninguno de los tuyos.`); }
  if (A.l > 3) { const q = pick(fit.filter(q => q.price > cash && q.price <= Math.max(4000, cash * 2.2)), q => q.pr); if (q && q.pr > best) add(q, 'ahorra', 'Merece la pena esperar', `Te faltan ${eur(q.price - cash)}. Es bastante mejor que lo que puedes pagar hoy.`); }
  if (A.l > 4) { const q = next && pick(cars.filter(q => q.hp > max && q.hp <= next.max), q => q.pr / Math.sqrt(q.price)); if (q) add(q, 'sube', `Pensando en ${next.name}`, `Ahora no puede puntuar, pero es el que mejor sale de precio para cuando subas.`); else { const b = pick(pay, q => q.pr / Math.sqrt(q.price)); if (b) add(b, 'precio', 'El mejor por lo que cuesta', 'Nadie da tanto coche por ese dinero.'); } }
  const spare = A.l > 1 && C0.garage(C).length > 2 ? C0.garage(C).filter(id => id !== C.model).sort((a, b) => prOf(a, C.builds[a]) - prOf(b, C.builds[b]))[0] : null, list = L.slice(0, HOW[A.l]);
  return { ...A, L: list, spare, say: list.length ? '' : pay.length ? 'De lo que puedes pagar, nada mejora lo que ya tienes. Yo me gastaría el dinero en piezas.' : fit.length ? `Con ${eur(cash)} no te llega para ninguno que valga la pena. El más barato cuesta ${eur(Math.min(...fit.map(q => q.price)))}.` : 'Ya tienes todos los que caben en tu categoría.' };
}
