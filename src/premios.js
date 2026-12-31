// Carreras con coche de premio: una cada tres semanas, a veces por un coche de serie (una carrera) y a veces por uno tuneado (un torneo de tres). Qué coche toca, cómo viene preparado y qué pasa al ganarlo. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as BOX from './almacen.js'; import * as MAIL from './correo.js'; import * as PARTS from './parts.js';
import { ALL_IDS, carPrice, ids, isReal, realOn } from './catalogo.js'; import { CARS, TRACKS, partIds } from '../engine/index.ts'; import { LOOK, SLOTS, cleanLook, fitLook, kitOf, stockLook } from './aspecto.js'; import { roce } from './altura.js'; import { skyOf } from './clima.js';
/** Cada cuántas semanas hay una, y en cuál de ellas. La primera sale en la segunda semana de una partida nueva. */
export const EACH = 3, TURN = 2;
/** Lo que cuestan en la tienda los coches que se dan en cada categoría: [desde, hasta]. Si no queda ninguno que no tengas, cualquiera de la categoría. */
const RANGE = { P: [3400, 11000], T: [12000, 45000], X: [40000, 280000] };
/** Un coche regalado se revende por menos que uno comprado: esto es, como mucho, lo que se cuenta que costó (ventas.js). */
const WORTH = M.REVENTA;
export const nameOf = id => CARS[id].name, ratingOf = (id, c) => { const kit = kitOf(c.look); return Math.round(PARTS.sheetOf(id, kit ? { ...c.build, kit } : c.build).pr); }; // con los accesorios que lleva, como en el garaje
const r10 = v => Math.round(v / 10) * 10, eur = v => String(v).replace(/\B(?=(\d{3})+$)/g, '.') + ' €', isWeek = abs => abs % EACH === TURN, isTuned = abs => Math.floor(abs / EACH) % 2 === 0;
const rnd = (C, abs, salt) => M.seq(abs * 48611 + (C.world?.seed || 0) % 99991 * 7 + salt), some = (L, r) => L[Math.floor(r() * L.length)];
/** El coche que está en juego esta semana, o null. Se elige una vez, entre los que no tienes, y ya no cambia aunque lo compres. */
export function prizeOf(C) {
  const abs = C0.absOf(C), q = C.prize; if (!C.pilot || !C.world || !isWeek(abs)) return null; if (q?.w === abs && (C.ran.includes('c' + abs) || q.k === C.cat && isReal(q.id) === realOn())) return q;
  const max = C0.catOf(C.cat).max, free = ids().filter(id => !C.owned[id] && C0.powerOf(id) <= max), mine = free.filter(id => C0.classOf(C0.powerOf(id)).id === C.cat), [a, b] = RANGE[C.cat], good = mine.filter(id => carPrice(id) >= a && carPrice(id) <= b), L = good.length && !realOn() ? good : mine.length ? mine : free.sort((a, b) => carPrice(b) - carPrice(a)).slice(0, 3); // con marcas reales hay solo diez coches
  C.prize = L.length ? { w: abs, k: C.cat, id: some(L, rnd(C, abs, 1)), t: isTuned(abs) } : null; return C.prize;
}
/** Cómo viene ese coche: {color, build, look, hp}. El tuneado trae las piezas, el vinilo y los accesorios de un rival bien preparado de la categoría, con tu dorsal. */
export function carOf(C, q) {
  const r = rnd(C, q.w, 2), i = 1 + Math.floor(r() * 9e4), v = 4 + Math.floor(r() * 2), num = C.pilot?.num || 0, color = some(M.PAINTS, r); if (!q.t) return { color, look: { ...stockLook(), num }, hp: C0.powerOf(q.id) };
  const p = { i, m: q.id, k: q.k, v, d: num, c: color }, build = PARTS.cleanBuild(q.id, M.carOf(p).build), look = fitLook(q.id, { ...stockLook(), ...M.lookFor(p), ads: undefined, rear: 'serie', roof: 'serie' }); for (let t; (t = roce(q.id, look, build));) look[t.slot] = LOOK[t.slot].list[0].id; return { color, build, look, hp: C0.powerOf(q.id, build) };
}
/** Las piezas y accesorios que lleva puestos: al ganarlo son tuyos. Las ruedas van aparte (almacen.js). */
const partsOf = (id, { build, look }) => { const a = partIds(CARS[id]), b = partIds(CARS[id], build); return [...PARTS.ROWS.map(([s]) => s).filter(s => s !== 'tyres' && b[s] && a[s] !== b[s]).map(s => b[s]), ...SLOTS.filter(s => look[s] !== LOOK[s].list[0].id).map(s => `${s}:${look[s]}`)]; };
/** Lo que se cobra en vez del coche si ya lo tienes. */
export const cashOf = q => r10(Math.min(carPrice(q.id) * .5, WORTH[q.k]) * (q.t ? .8 : .6));
const TRACKS_P = id => !TRACKS[id].rally && M.hardOf(id) < 50;
/** La carrera de esta semana, si la hay, con la forma de una carrera suelta (de serie) o de un torneo de la semana (tuneado). */
export function prizes(C) {
  const q = prizeOf(C); if (!q) return []; const r = rnd(C, q.w, 3), free = M.VENUES.filter(id => q.k === 'P' ? TRACKS_P(id) : !TRACKS[id].rally), n = q.t ? 3 : 1, rounds = Array.from({ length: n }, () => { const track = free.splice(Math.floor(r() * free.length), 1)[0]; return { track, weather: skyOf(track, q.w, q.k, r()) }; }), lim = { cv: Math.min(M.catOf(q.k).max, M.RULE.FREE) }, name = q.t ? `Trofeo ${nameOf(q.id)} Tuneado` : `Premio ${nameOf(q.id)}`;
  return [{ id: 'c' + q.w, premio: q, ...(q.t ? { weekly: true, place: rounds.map(t => M.placeOf(t.track)).join(', ').replace(/, ([^,]*)$/, ' y $1') } : { loose: true }), name, the: `el ${name}`, rounds, cv: lim.cv, lim, pay: q.k, race: q.t ? [150, 110, 85, 65, 50, 40, 32, 26, 22, 18, 15, 12] : [0, 205, 155, 115, 90, 70, 55, 45, 35, 30, 25, 20], final: q.t ? [0, 335, 230, 150, 95, 65, 48, 34, 24, 15] : [] }];
}
/** Lo que se gana, en pocas palabras. */
export const says = (C, q) => C.owned[q.id] && !q.got ? `${eur(cashOf(q))}, porque ya tienes el ${nameOf(q.id)}` : `Un ${nameOf(q.id)} ${q.t ? 'tuneado' : 'de serie'}`;
/** Has ganado: el coche va a tu garaje tal como se anunciaba. Si ya tenías ese modelo, cobras. Devuelve lo que se cobra, que lo suma quien llama. */
export function win(C, cup) {
  const q = cup.premio, id = q.id; if (q.got) return 0; const have = !!C.owned[id], cash = have ? cashOf(q) : 0; q.got = have ? 2 : 1; q.see = true;
  if (!have) { const car = carOf(C, q), look = cleanLook(car.look); C.owned[id] = partsOf(id, car); C.gift[id] = [...C.owned[id]]; C.paid[id] = r10(Math.min(carPrice(id) * .5, WORTH[q.k]) * (q.t ? 4 / 3 : 1)); C.colors[id] = car.color; if (car.build) C.builds[id] = car.build; if (look) C.looks[id] = look; C.model ||= id; BOX.setsOf(C, id); }
  M.report(C.world, C0.absOf(C), 'copa', `${C.pilot.first} ${C.pilot.last} gana ${have ? cup.the : `un ${nameOf(id)}`}`, have ? `Ya tenía ese coche y cobra ${eur(cash)}.` : `Primer puesto en ${cup.the} y coche nuevo ${q.t ? 'tuneado' : 'de serie'} para su garaje.`, 'tu'); return cash;
}
/** Una semana más: si hay coche en juego, avisa por correo. */
export function week(C) { const q = prizeOf(C); if (!q) return; const cls = C0.catOf(q.k).name, cup = prizes(C)[0]; MAIL.post(C, { k: 'carrera', from: 'Motor Semanal', t: `Un ${nameOf(q.id)} para el que gane`, x: `${q.t ? `Esta semana, tres carreras y un ${nameOf(q.id)} tuneado de ${carOf(C, q).hp} CV para quien gane la general` : `Esta semana, una sola carrera y un ${nameOf(q.id)} de serie para quien gane`}. Es ${cup.the}, en ${cup.rounds.map(t => M.placeOf(t.track)).join(', ').replace(/, ([^,]*)$/, ' y $1')}, con coches de ${cls}.`, go: 'c-carreras', same: 'premio' }); }
/** Las piezas que venían con un coche ganado, por coche: al venderlo no suman (ventas.js). */
export const cleanGift = (raw, owned) => Object.fromEntries(Object.keys(owned).filter(id => Array.isArray(raw?.gift?.[id])).map(id => [id, owned[id].filter(k => raw.gift[id].includes(k))]));
export function clean(raw, abs) { const q = raw?.prize; return q && q.w <= abs && Number.isInteger(q.w) && ALL_IDS.includes(q.id) && C0.catOf(q.k) ? { w: q.w, k: q.k, id: q.id, t: !!q.t, ...([1, 2].includes(q.got) ? { got: q.got, ...(q.see ? { see: true } : {}) } : {}) } : null; }
