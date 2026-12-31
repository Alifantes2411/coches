// El legado: el museo con tus coches y trofeos, las leyendas del equipo y la retirada, para seguir como jefe de un piloto joven o con alguien de tu familia. Sin dependencias gráficas.
import * as C0 from './carrera.js'; import * as M from './mundo.js'; import * as NUM from './numeros.js'; import * as VAL from './valoracion.js'; import * as FAMA from './fama.js'; import * as FIS from './fisico.js'; import * as SEDE from './sede.js'; import * as BOX from './almacen.js'; import { CARS } from '../engine/index.ts'; import { NATIONS, firstNames, lastNames } from './drivers.js'; import { womanName } from './equipacion.js'; import { cleanLook } from './aspecto.js';
const hash = (a, b) => { let t = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x6D2B79F5, 0x85EBCA77); t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
export const CUPS = 80, HALL = 8;
/** C.club.leg = { cars: [{ m, c: color, l: aspecto, y: temporada, k: tuyo o clasico, v: nota de la restauración, w: victorias con él }], cups: [{ t: título, y, p: puesto, c: categoría, k: gp, copa, sube }], hall: [{ f, l, n, a: edad al dejarlo, y0, y1, r: carreras, w: victorias, pod: podios, c: mejor categoría, g: equipación, how }], gen: generación, jefe: si llevas a un piloto contratado } */
export const newLeg = () => ({ cars: [], cups: [], hall: [], gen: 1, jefe: false });
/** Un trofeo para la vitrina. Con la vitrina llena se quita el de menos valor. */
export function trophy(C, q) { const L = C.club.leg.cups; L.push({ t: q.t.slice(0, 70), y: C.season, p: q.p, c: C.cat, k: q.k, g: C.club.leg.gen }); if (L.length > CUPS) L.splice(L.map((e, i) => [value(e), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1], 1); }
export const value = e => ({ gp: 10, copa: 4, sube: 14 }[e.k] || 1) * { 1: 3, 2: 1.6, 3: 1 }[e.p] * { P: 1, T: 2, X: 4 }[e.c];
/** Lo que impresiona tu museo, de 0 a 100. */
export const prestige = C => { const L = C.club.leg; return Math.min(100, Math.round(L.cups.reduce((n, e) => n + value(e), 0) / 12 + L.cars.reduce((n, q) => n + 2.2 + (q.v || 0) / 40, 0) + L.hall.length * 6)); };
/** Entradas del museo: cobra algo cada mes desde que hay cuartel general. Nunca llega a pagar el mantenimiento de la sede. */
export const tickets = C => C.club.sede.lv < 3 ? 0 : Math.round(prestige(C) * (C.club.sede.lv > 3 ? 7 : 3) * (.6 + C.fame / 160) / 5) * 5;
// ---------- los coches ----------
export const room = C => SEDE.perk(C, 'plazas') - C.club.leg.cars.length;
export const giveBlocked = (C, id) => !C.owned[id] ? 'No es tuyo' : C0.garage(C).length < 2 ? 'Es el único que tienes' : room(C) < 1 ? 'No cabe: amplía la sede' : '';
/** Un coche tuyo pasa al museo, tal como está. Ya no se corre con él, pero no se vende. */
export function give(C, id) { if (giveBlocked(C, id)) return false; const q = { m: id, c: C.colors[id], y: C.season, k: 'tuyo', ...(C.looks[id] ? { l: structuredClone(C.looks[id]) } : {}) }; if (!C0.sellCar(C, id, { price: 0 })) return false; C.club.leg.cars.push(q); FAMA.gain(C, .5); M.report(C.world, C0.absOf(C), 'tu', `El ${CARS[id].name} de ${C.pilot.last}, al museo`, 'Con el barro de la última carrera todavía puesto. Así lo ha pedido.', 'tu'); return true; }
/** Lo sacas otra vez a la pista: vuelve de serie, porque las piezas de carreras se quitaron al exponerlo. */
export const takeBlocked = (C, i) => { const q = C.club.leg.cars[i]; return !q ? 'No está' : C.owned[q.m] ? 'Ya tienes uno igual en el garaje' : C.money < service(q.m) ? 'No te llega para ponerlo a punto' : ''; };
export const service = id => Math.round(C0.carPrice(id) * .06 / 10) * 10;
export function take(C, i) { if (takeBlocked(C, i)) return false; const [q] = C.club.leg.cars.splice(i, 1); C.money -= service(q.m); C.owned[q.m] = []; C.colors[q.m] = q.c; C.paid[q.m] = Math.round(C0.carPrice(q.m) * .4); C.care[q.m] = { w: {}, bad: [], km: 0 }; BOX.setsOf(C, q.m); C.looks[q.m] = C0.plainLook(C); return true; }

// ---------- la retirada ----------
/** Desde cuándo se puede: a los 33 años, o con seis temporadas corridas. */
export const retireBlocked = C => !C.pilot || !C.world ? 'Aún no hay piloto' : C.pilot.age >= 33 || C.season - lastStart(C) >= 6 ? '' : `Podrás a los 33 años o con seis temporadas: tienes ${C.pilot.age} años y llevas ${C.season - lastStart(C)}`;
const lastStart = C => C.club.leg.hall.at(-1)?.y1 || 1;
const RICH = { P: 1, T: 3, X: 8 };
/** Los tres jóvenes que se ofrecen a correr para ti si te quedas de jefe. */
export const youths = C => [0, 1, 2].map(j => { const s = (C.world.seed % 9973) * 5 + C.season * 131 + C.club.leg.gen * 17, h = k => hash(s, j * 50 + k), n = j ? NATIONS[Math.floor(h(1) * NATIONS.length)] : C.pilot.nat, F = firstNames(n), L = lastNames(n), first = F[Math.floor(h(2) * F.length)]; return { first, last: L[Math.floor(h(3) * L.length)], nat: n, age: 18 + Math.floor(h(4) * 4), sex: womanName(first) ? 'm' : 'h', pay: Math.round(110 * RICH[C.cat] * (.8 + h(5) * .5) / 10) * 10, fame: Math.round(4 + h(6) * 12 + 'PTX'.indexOf(C.cat) * 6), text: ['Sale de una escuela de karts y no ha perdido una carrera en dos años', 'Corre de noche en simuladores y de día reparte pan', 'Lleva pidiendo un volante desde que llegó a los pedales', 'Nadie sabe de dónde ha salido, pero frena tardísimo'][Math.floor(h(7) * 4)] }; });
/** Quién de la familia puede seguir: un hijo o una hija si por edad encaja; si no, alguien más cercano en años. */
export const heirIs = C => C.pilot.age >= 36 ? ['Tu hija', 'Tu hijo'] : C.pilot.age >= 30 ? ['Tu sobrina', 'Tu sobrino'] : ['Tu hermana pequeña', 'Tu hermano pequeño'];
export const heir = (C, sex) => { const F = firstNames(C.pilot.nat).filter(n => womanName(n) === (sex === 'm')), L = F.length ? F : firstNames(C.pilot.nat); return { first: L[Math.floor(hash(C.world.seed % 9973 + C.season, sex === 'm' ? 5 : 9) * L.length)], last: C.pilot.last, nat: C.pilot.nat, age: 18, sex }; };
/** Lo que conserva quien sigue, para contarlo antes de decidir. */
export const KEPT = { jefe: ['Sigue en tu categoría, con tus coches, tu gente y tus marcas', 'La fama es la suya más una parte de la tuya', 'Cobra un sueldo cada mes'], familia: ['Hereda el dinero, los coches, la sede y la gente', 'Conserva casi la mitad de tu fama', 'Empieza desde Amateur, con tus licencias guardadas'] };
/** Lo dejas. `how`: jefe, con `q` de `youths`; familia, con `q` de `heir`. El mundo, los rivales y la sede siguen; el piloto y su ficha empiezan. */
export function retire(C, how, q) {
  if (retireBlocked(C) || !['jefe', 'familia'].includes(how)) return false; const was = C.pilot, K = C.club, L = K.leg, abs = C0.absOf(C), fame = C.fame, np = C0.cleanPilot({ first: q.first, last: q.last, nat: q.nat, age: q.age, num: was.num, from: 'karting', garb: { ...(was.garb || {}), sex: q.sex } }); if (!np) return false;
  L.hall.push({ f: was.first, l: was.last, n: was.nat, a: was.age, y0: lastStart(C), y1: C.season, r: C.races, w: C.wins, pod: C.stat.p, c: best(C), how, ...(was.garb ? { g: was.garb } : {}) }); if (L.hall.length > HALL) L.hall.splice(1, 1); L.gen++; L.jefe = how === 'jefe'; K.sueldo = how === 'jefe' ? q.pay : 0;
  C.pilot = np; C.races = C.wins = 0; C.stat = NUM.newStat(); C.form = VAL.newForm(); C.best = 0; C.pts = []; C.end = null; C.prep.aim = null; C.talk.q = null; C.phone.q = null; C.phone.oath = null; C.phone.due = []; K.rueda.q = null; K.fit = FIS.newFit(np.age); C.numAt = C.season; C.fame = Math.round((how === 'jefe' ? q.fame + fame * .35 : fame * .45) * 10) / 10; C.foe = null; C.rub = {}; for (const i in K.vs) { const e = K.vs[i]; e.r = Math.round(30 + (e.r - 30) * .4); e.me = e.he = 0; e.h *= .5; e.at = abs; e.n = 1; e.y = C.season; }
  if (how === 'familia' && C.cat !== 'P') { C.cat = 'P'; M.sitio(C.world, 'P', abs); C.tours.P = Math.max(C.tours.P, 0); } for (const d of C.deals) d.sat = Math.max(35, d.sat - 12); C.world.mine = np.num;
  M.report(C.world, abs, 'tu', how === 'jefe' ? `${was.first} ${was.last} se baja del coche y se queda de jefe` : `${was.first} ${was.last} deja el volante en casa`, how === 'jefe' ? `Correrá ${np.first} ${np.last}, ${np.age} años. «Ahora me toca sufrir desde el muro».` : `${np.first} ${np.last}, ${np.age} años, toma el relevo desde abajo. «El apellido pesa, pero frena igual que los demás».`, 'tu');
  C0.MAIL.post(C, { k: 'equipo', from: `${was.first} ${was.last}`, t: 'Ahora te toca a ti', x: 'Te dejo el volante, el garaje y todas mis manías. Mira siempre la curva siguiente. Y no me despeines a los mecánicos.', go: 'c-museo' }); return true;
}
const best = C => C.world?.h?.g?.length && C.cat || C.cat;
/** Una semana más: cada mes se cobra la entrada del museo y se paga al piloto contratado. Devuelve {in, out}. */
export function week(C) { const K = C.club, r = { in: 0, out: 0 }; if (C0.dateOf(C0.absOf(C)).i !== 0) return r; r.in = tickets(C); C.money += r.in; if (K.leg.jefe && K.sueldo) { r.out = Math.min(C.money, K.sueldo); C.money -= r.out; } return r; }
export function clean(raw) {
  const L = newLeg(), n = (v, m, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(m, Math.round(v)) : d, txt = (v, m) => typeof v === 'string' ? v.replace(/[<>&"]/g, '').slice(0, m) : ''; if (!raw || typeof raw !== 'object') return L; L.gen = n(raw.gen, 99, 1) || 1; L.jefe = raw.jefe === true;
  for (const q of (Array.isArray(raw.cars) ? raw.cars : []).slice(0, 24)) if (q && CARS[q.m]) { const l = cleanLook(q.l); L.cars.push({ m: q.m, c: /^#[0-9a-f]{6}$/i.test(q.c) ? q.c : '#d9dde0', y: n(q.y, 999, 1), k: q.k === 'clasico' ? 'clasico' : 'tuyo', ...(q.v ? { v: n(q.v, 100) } : {}), ...(l ? { l } : {}) }); }
  for (const e of (Array.isArray(raw.cups) ? raw.cups : []).slice(-CUPS)) if (e && txt(e.t, 70) && [1, 2, 3].includes(e.p) && ['P', 'T', 'X'].includes(e.c) && ['gp', 'copa', 'sube'].includes(e.k)) L.cups.push({ t: txt(e.t, 70), y: n(e.y, 999, 1), p: e.p, c: e.c, k: e.k, g: n(e.g, 99, 1) });
  for (const h of (Array.isArray(raw.hall) ? raw.hall : []).slice(0, HALL)) if (h && txt(h.f, 18) && txt(h.l, 18)) { const g = C0.cleanPilot({ first: 'A', last: 'B', garb: h.g })?.garb; L.hall.push({ f: txt(h.f, 18), l: txt(h.l, 18), n: NATIONS.includes(h.n) ? h.n : 'es', a: n(h.a, 99, 33), y0: n(h.y0, 999, 1), y1: n(h.y1, 999, 1), r: n(h.r, 99999), w: n(h.w, 99999), pod: n(h.pod, 99999), c: ['P', 'T', 'X'].includes(h.c) ? h.c : 'P', how: h.how === 'jefe' ? 'jefe' : 'familia', ...(g ? { g } : {}) }); } return L;
}
