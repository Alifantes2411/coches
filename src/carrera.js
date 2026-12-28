// Modo carrera: partida con dinero, coches comprados, precios, límites de cada motor, licencias y torneos. Sin dependencias gráficas.
import * as NUM from './numeros.js'; import * as VAL from './valoracion.js';
import { cleanGarb, womanName } from './equipacion.js';
import { PREP } from './conduccion.js';
import { cleanDrive } from './conduccion.js';
import { CARS, COMPONENTS, TRACKS, engineSpec, partIds, partSet } from '../engine/index.ts';
import { LOOK, NUMBER, PAINT, SLOTS, TONES, cleanLook, option, stockLook, styleOf } from './aspecto.js';
import * as PARTS from './parts.js';
import { SHOP, brandOf, brands, carPrice, limitOf, listPrice } from './catalogo.js';
import { NATIONS, firstNames, lastNames } from './drivers.js';
import * as M from './mundo.js';
import * as FAMA from './fama.js';
import * as FOE from './enemigo.js';
import * as CARE from './mantenimiento.js';
import * as BOX from './almacen.js';
import { GRADES, NEED, RISE, gradeAt, gradeOf, needFor } from './grados.js';
import { YEAR, dateOf, from48 } from './calendario.js';
import { cleanLength } from './duracion.js';
import { CLASSES, catOf, classOf, classText, nextCat, prevCat } from './mundo.js';
export { NOTE as TYRE_NOTE } from './tyres.js';
export { BOX, CARE, CLASSES, YEAR, catOf, classOf, classText, nextCat, prevCat };
export const START = 6000; // € para empezar: da para un utilitario y poco más
export { carPrice, limitOf, brandOf, brands };
M.setShop(limitOf, listPrice); // la economía de los rivales va aparte de la tuya
// cada pieza cuesta según los PR que da: unos 25-55 € por punto las primeras y 60-110 las de competición
const COST = {
  AirFilter_Sport: 250, Exhaust_Sport: 600, Exhaust_Titanium: 1900, ECU_Remap_Stage1: 750, ECU_Standalone_Stage2: 2200, Turbo_Kit_LowBoost: 4200, Turbo_Kit_HighBoost: 7500,
  Weight_Reduction_Stage1: 800, Weight_Reduction_Stage2: 2400, Weight_Reduction_Stage3: 5200, Gearbox_5MT_Stock: 300, Gearbox_6MT_Stock: 500, Gearbox_6MT_CloseRatio: 1600, Gearbox_DCT_Sport: 5200,
  Diff_Open_Stock: 150, Diff_Helical_Torsen: 750, Diff_Clutch_1_5Way: 1100, Diff_Clutch_2Way: 1500, Diff_Active_AWD_Rally: 3800, Susp_Comfort_Soft: 180, Susp_OEM_Sport: 250, Susp_Street_Lowering: 320, Susp_Coilover_Track: 1300, Susp_Rally_Gravel: 1600,
  Tire_Eco_Hard: 90, Tire_AllSeason: 130, Tire_Comfort_Standard: 110, Tire_Sport_Street: 320, Tire_SemiSlick_Track: 700, Tire_Slick_Race: 1200, Tire_Rally_Gravel: 380, /* las gomas se pagan por juegos, porque se gastan */ Brakes_DrumRear_Stock: 90, Brakes_Disc_OEM: 160, Brakes_Sport_Slotted: 290, Brakes_BigBrake_4Piston: 1350,
};
export const partPrice = p => COST[p] || 0;
/** Hasta qué grado de pieza te venden ahora, y lo que falta para el siguiente: {g, next, left, done, all: [[grado, torneos]]}. */
export function gradeNow(C) { const n = C.tours?.[C.cat] || 0, g = gradeAt(C.cat, n), i = RISE[C.cat].indexOf(g) + 1; return { g, done: n, next: RISE[C.cat][i] || 0, left: i < NEED.length ? NEED[i] - n : 0, all: RISE[C.cat].map((v, k) => [v, NEED[k]]) }; }
/** Una frase con el grado que te venden y cuándo llega el siguiente. */
export const gradeText = C => { const q = gradeNow(C); return `Te venden piezas hasta grado ${q.g}, ${GRADES[q.g].toLowerCase()}. ${q.next ? `El ${q.next}, ${GRADES[q.next].toLowerCase()}, al terminar ${q.left === 1 ? 'un torneo' : `${q.left} torneos`} más` : nextCat(C.cat) ? `El ${q.g + 1}, ${GRADES[q.g + 1].toLowerCase()}, en ${nextCat(C.cat).name}` : 'No hay más'}.`; };
/** Por qué no te venden una pieza, o '' si te la venden. Lo que ya es tuyo se puede montar siempre. */
export function lockOf(C, id, key) {
  const g = gradeOf(key); if (C.free || !C.cat || g <= gradeNow(C).g || C.owned?.[id]?.includes(key) || C.sets?.[id]?.L.some(q => q.t === key)) return ''; const n = needFor(C.cat, g), left = n - gradeNow(C).done;
  if (n < 0) return `Grado ${g}, ${GRADES[g]}: no se permite en ${catOf(C.cat).name}. Se vende a partir de ${CLASSES.find(c => needFor(c.id, g) >= 0).name}`; return `Grado ${g}, ${GRADES[g]}: ${left === 1 ? 'te lo venden cuando termines un torneo más' : `te lo venden cuando termines ${left} torneos más`}`;
}
/** Licencia que hay que comprar para poder subir a cada categoría. Es para siempre. */
export const LICENSE = { T: 12000, X: 45000 };
// ---------- potencia ----------
export const powerOf = (id, build) => Math.round(engineSpec(CARS[id], partSet(partIds(CARS[id], build))).hp);
/** Piezas que admite un hueco sin pasar del límite del motor, y las que se quedan fuera por él. */
export function fitting(id, build, slot) {
  const c = PARTS.choices(id, build, slot), over = c.list.filter(p => p !== c.now && powerOf(id, PARTS.withPart(id, build, slot, p)) > limitOf(id)); return { ...c, list: c.list.filter(p => !over.includes(p)), over };
}
/** CV a los que puede llegar un coche en una partida: en Élite, lo que den las piezas; por debajo, lo que aguanta su motor de serie. */
export const roomOf = (C, id) => C.cat === 'X' ? Infinity : limitOf(id);
/** Montaje guardado que se ajusta al límite: si no cabe, vuelve a la serie. */
const legal = (id, b, cat) => { const q = PARTS.cleanBuild(id, b); return q && cat !== 'X' && powerOf(id, q) > limitOf(id) ? undefined : q; };

// ---------- partida ----------
export const arcadeIn = C => C.drive === 'arcade';
export const newCareer = () => ({ stat: NUM.newStat(), form: VAL.newForm(), yr: YEAR, length: 'corta', money: START, model: null, owned: {}, builds: {}, colors: {}, looks: {}, cups: {}, races: 0, wins: 0, pilot: null, season: 1, week: 0, acts: ACTS, ran: [], pace: 0, fame: 0, buzz: 0, talk: FAMA.newTalk(), deals: [], offers: [], pts: [], tours: { P: 0, T: 0, X: 0 }, best: 0, cat: 'P', lic: [], end: null, world: null, drive: 'real', care: {}, box: { lv: 0, p: {} }, sets: {}, dmg: {}, paid: {}, foe: null, rub: {}, laps: {} });
/** Partidas de cuando el año tenía 48 semanas: cada fecha pasa a la que le toca en el de 52. */
function modern(raw) {
  if (raw.yr === YEAR) return raw; let R; try { R = structuredClone(raw); } catch { return raw; } const L = v => Array.isArray(v) ? v.filter(Array.isArray) : [], go = v => L(v).forEach(q => { q[0] = from48(q[0]); }); if (Number.isFinite(R.week)) R.week = from48(R.week % 48); go(R.pts); if (R.end) R.end.abs = from48(R.end.abs); if (R.foe) R.foe.since = from48(R.foe.since); if (Array.isArray(R.ran)) R.ran = R.ran.map(k => typeof k === 'string' ? k.replace(/^([skdq])(\d+)/, (_, a, w) => a + from48(+w)) : k);
  const W = R.world; if (W && typeof W === 'object') { W.done = from48(W.done); W.asc = from48(W.asc); for (const p of Array.isArray(W.ps) ? W.ps : []) go(p?.r); for (const q of Array.isArray(W.news) ? W.news : []) if (q) q.w = from48(q.w); go(W.h?.g); go(W.h?.r); } return R;
}
export function cleanCareer(raw, length) {
  const C = newCareer(); if (!raw || typeof raw !== 'object') return C; raw = modern(raw); C.length = cleanLength(raw.length || length); const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(1e9, Math.round(v)) : d; C.money = n(raw.money, START); C.races = n(raw.races); C.stat = NUM.cleanStat(raw.stat, TRACKS); C.form = VAL.cleanForm(raw.form); C.wins = n(raw.wins);
  C.drive = cleanDrive(raw.drive); C.pilot = cleanPilot(raw.pilot); C.season = n(raw.season, 1) || 1; C.week = n(raw.week) % YEAR; C.acts = Math.min(ACTS, n(raw.acts, ACTS)); C.pace = Math.min(100, n(raw.pace)); C.fame = Number.isFinite(raw.fame) ? +Math.max(0, Math.min(100, raw.fame)).toFixed(1) : 0; C.buzz = Number.isFinite(raw.buzz) ? Math.max(0, Math.min(6, raw.buzz)) : 0; C.talk = FAMA.cleanTalk(raw.talk); C.ran = (Array.isArray(raw.ran) ? raw.ran : []).filter(k => CUPS[k] || /^(gp|tt|s\d+-\d|[kdq]\d+)$/.test(k));
  const deals = (L, max) => (Array.isArray(L) ? L : []).filter(d => SPONSORS.includes(d?.name) && n(d.weeks)).slice(0, max).map(d => ({ name: d.name, weeks: Math.min(16, n(d.weeks)), pay: Math.min(1000, n(d.pay)), win: Math.min(3000, n(d.win)) })); C.deals = deals(raw.deals, 2); C.offers = deals(raw.offers, 2);
  for (const id in SHOP) if (Array.isArray(raw.owned?.[id])) {
    C.owned[id] = [...new Set(raw.owned[id].filter(p => typeof p === 'string' && (COST[p] || SLOTS.some(s => LOOK[s].list.some(q => p === `${s}:${q.id}`)))))]; const b = legal(id, raw.builds?.[id], raw.cat), l = cleanLook(raw.looks?.[id]); if (b) C.builds[id] = b; if (l) C.looks[id] = l; if (/^#[0-9a-f]{6}$/i.test(raw.colors?.[id])) C.colors[id] = raw.colors[id];
  }
  for (const t in raw.laps || {}) if (TRACKS[t] && raw.laps[t] > 10 && raw.laps[t] < 2000) C.laps[t] = +(+raw.laps[t]).toFixed(3); C.best = n(raw.best); C.care = CARE.cleanCare(raw.care, C.owned); BOX.clean(C, raw); for (const id in C.owned) if (n(raw.paid?.[id])) C.paid[id] = Math.min(n(raw.paid[id]), carPrice(id));
  C.model = C.owned[raw.model] ? raw.model : Object.keys(C.owned)[0] || null; const known = !!catOf(raw.cat); C.cat = known ? raw.cat : C.model ? classOf(powerOf(C.model, C.builds[C.model])).id : 'P'; // una partida de antes de las licencias entra en la categoría de su coche
  C.lic = ['T', 'X'].filter(k => raw.lic?.includes?.(k) || C.cat === k || C.cat === 'X'); C.pts = (Array.isArray(raw.pts) ? raw.pts : []).filter(q => Array.isArray(q) && n(q[0]) === q[0] && n(q[1]) === q[1]).slice(-60).map(q => known ? [q[0], q[1], catOf(q[2]) ? q[2] : C.cat, Math.min(15, n(q[3], 8)), Math.min(12, n(q[4])), n(q[5], -1)] : [q[0], Math.round(q[1] * .4), C.cat, 8, 0]); for (const { id } of CLASSES) C.tours[id] = raw.tours ? n(raw.tours[id]) : C.pts.filter(q => q[2] === id).length; /* las de antes de los grados cuentan los torneos de su último año */
  const e = raw.end; C.end = e && catOf(e.cls) && n(e.place) ? { abs: n(e.abs), cls: e.cls, place: Math.min(25, n(e.place)), up: !!e.up, down: !!e.down } : null; if (C.pilot) { C.world = M.cleanWorld(raw.world, absOf(C), arcadeIn(C)); C.foe = FOE.cleanFoe(raw.foe, absOf(C)); if (!C.world.ps.some(p => p.i === C.foe?.i)) C.foe = null; C.rub = FOE.cleanRub(raw.rub, C.world); } const old = { E: 'P', D: 'T', C: 'T', B: 'X', A: 'X' };
  for (const c in CUPS) for (const { id } of CLASSES) { const k = c + id, v = raw.cups?.[k] ?? raw.cups?.[c + Object.keys(old).find(q => old[q] === id)]; if (Number.isInteger(v) && v > 0 && v <= 15) C.cups[k] = v; } return C;
}
export const garage = C => Object.keys(C.owned);
// ---------- tres partidas ----------
// La que se juega está en `cfg.career`; las otras dos esperan en `cfg.saves`, donde el hueco de la que se juega (`cfg.slot`) va vacío.
export const SAVES = 3;
export const inUse = C => !!C && !!(C.pilot || C.races || garage(C).length);
/** Lee las partidas guardadas. Quien solo tenía una la encuentra en el primer hueco. */
export function cleanSaves(raw) { const slot = [0, 1, 2].includes(raw?.slot) ? raw.slot : 0; const S = { slot, career: cleanCareer(raw?.career, raw?.length), saves: Array.from({ length: SAVES }, (_, i) => { const q = i !== slot && raw?.saves?.[i], C = q ? cleanCareer(q, raw.length) : null; return inUse(C) ? C : null; }) }; settle(S); return S; }
/** Las tres partidas en orden, con null en los huecos libres. */
export const listSaves = cfg => Array.from({ length: SAVES }, (_, i) => { const C = i === cfg.slot ? cfg.career : cfg.saves[i]; return inUse(C) ? C : null; });
export function pickSave(cfg, i) { if (i === cfg.slot || !(i in cfg.saves)) return; cfg.saves[cfg.slot] = inUse(cfg.career) ? cfg.career : null; cfg.career = cfg.saves[i] || newCareer(); cfg.saves[i] = null; cfg.slot = i; }
/** Borra una partida. Si era la que se jugaba, pasa a otra que haya. */
export function dropSave(cfg, i) { if (i === cfg.slot) { cfg.career = newCareer(); settle(cfg); } else if (i in cfg.saves) cfg.saves[i] = null; }
/** No deja elegido un hueco libre si hay alguna partida empezada. */
export function settle(cfg) { if (inUse(cfg.career)) return; const k = cfg.saves.findIndex(inUse); if (k >= 0) pickSave(cfg, k); }
export function buyCar(C, id, color) { const p = carPrice(id); if (C.owned[id] || p > C.money) return false; C.money -= p; C.paid[id] = p; C.owned[id] = []; C.colors[id] = color; C.model = id; BOX.setsOf(C, id); if (C.pilot?.num) C.looks[id] = { ...stockLook(), num: C.pilot.num }; return true; }
/** Lo que dan por un coche: el 60 % de su precio y el 35 % de lo que se le ha puesto. */
/** Lo que costó: al vender se recupera una parte de eso. Los comprados antes de subir los precios costaron el precio de segunda mano. */
const paidFor = (C, id) => C.paid?.[id] ?? listPrice(id);
export const resale = (C, id) => Math.round((paidFor(C, id) * .6 + C.owned[id].reduce((n, p) => n + (COST[p] || lookCost(p)), 0) * .35) / 10) * 10;
export function sellCar(C, id) { if (!C.owned[id] || garage(C).length < 2) return false; C.money += resale(C, id); for (const k of ['owned', 'builds', 'colors', 'looks', 'care', 'paid']) delete C[k][id]; BOX.drop(C, id); if (C.model === id) C.model = garage(C)[0]; return true; }
const lookCost = key => { const [s, i] = key.split(':'); return LOOK[s] ? option(s, i).price : 0; };

// ---------- piloto ----------
export const ORIGINS = {
  karting: ['Karting', 'Sabe hacer una vuelta rápida: sale dos puestos más adelante aunque no entrene.'], taller: ['Mecánico', 'Trabajar en el taller le da un 50 % más de dinero.'],
  redes: ['Famoso en redes', 'Empieza con 30 de fama, lo que otros tardan un año en ganar: los patrocinadores pagan más desde el principio.'], ahorros: ['Ahorrador', 'Empieza con 1.500 € más.'],
};
export const AGES = [16, 45];
/** Solo letras, espacios, guion y apóstrofo: lo que escribe el jugador acaba en las tablas. */
export const cleanName = v => String(v ?? '').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 18);
export function cleanPilot(p) { const first = cleanName(p?.first).trim(), last = cleanName(p?.last).trim(), int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d; return first && last ? { first, last, nat: NATIONS.includes(p.nat) ? p.nat : 'es', age: int(p.age, AGES[0], 99, 20), num: int(p.num, 0, 99, 0), from: ORIGINS[p.from] ? p.from : 'karting', ...(g => g && { garb: g })(cleanGarb(p.garb)) } : null; }
/** Piloto de partida para la pantalla de creación. */
export function draftPilot(nat, rnd = Math.random) { const pick = L => L[Math.floor(rnd() * L.length)]; const first = pick(firstNames(nat)); return { first, last: pick(lastNames(nat)), nat, age: 20, num: 0, from: 'karting', garb: { sex: womanName(first) ? 'm' : 'h' } }; }
/** Un nombre de ese país que cuadre con hombre o mujer. */
export function nameFor(nat, sex, not = '') { const L = firstNames(nat).filter(n => womanName(n) === (sex === 'm')), K = L.filter(n => n !== not); return (K.length ? K : L.length ? L : firstNames(nat))[Math.floor(Math.random() * (K.length || L.length || firstNames(nat).length))]; }
/** Ficha al piloto y fija para siempre la conducción, `raw.drive`, y lo que duran las carreras, `raw.length`. Una partida anterior a los pilotos conserva dinero y coches, y no vuelve a cobrar la ayuda inicial. */
export function signPilot(C, raw, seed) { const p = cleanPilot(raw); if (!p || C.pilot) return false; const fresh = !C.races && !garage(C).length; C.pilot = p; if (p.from === 'karting') C.pace = Math.max(C.pace, 30); if (p.from === 'redes') C.fame = Math.max(C.fame, 30); if (p.from === 'ahorros' && fresh) C.money += 1500; C.drive = cleanDrive(raw.drive); C.length = cleanLength(raw.length); C.world = M.newWorld(seed, absOf(C), arcadeIn(C)); return true; }

// ---------- calendario: se pasa semana a semana y en cada una caben unas pocas acciones ----------
export const ACTS = 3, RACING = 2, SINGLE = 1; // acciones por semana y las que gastan un torneo y una carrera suelta
export { MONTHS, dateOf, daysText, monthSize, monthStart, shortDays, weekText } from './calendario.js';
export const SPONSORS = ['Aceites Lubrimar', 'Agua del Valle', 'Baterías Trueno', 'Bujías Chispa', 'Frenos Tormes', 'Neumáticos Rodal', 'Talleres Hermanos Gil'];
export const wage = C => C.pilot?.from === 'taller' ? 220 : 150;
/** Puesto de salida en los torneos: entrenar sube el ritmo y cada semana sin hacerlo se pierde un poco. */
export const gridPlace = (C, n = M.GRID) => Math.max(2, n - Math.floor(C.pace / 15));
/** Dos ofertas distintas: una paga más cada semana y la otra, cada victoria. Siempre las mismas para una semana y una fama. */
function pitch(C) { const s = (C.season * YEAR + C.week) * 7 + C.acts, free = SPONSORS.filter(n => !C.deals.some(d => d.name === n)), r10 = v => Math.round(v / 10) * 10, at = i => free[(s * 3 + i) % free.length]; const k = SPONSOR[C.cat]; return [{ name: at(0), weeks: 8, pay: r10((30 + C.fame) * k), win: 0 }, { name: at(1), weeks: 8, pay: r10((15 + C.fame * .4) * k), win: r10((40 + C.fame) * k) }]; }
const SPONSOR = { P: 1, T: 1.7, X: 3 }; // cuanto más alta la categoría, más pagan
/** Lo que se puede hacer en una semana, además de correr. La pantalla de la semana (ui-semana.js) pinta una tarjeta por cada una sin saber cuáles son: para añadir otra basta con ponerla aquí.
 *  name   Título de la tarjeta.
 *  icon   Icono de iconos.js.
 *  foto   Foto de fondo: {track: circuito}, {solo: 'part:…' | 'rim:…'} (una pieza), 'coche' (el tuyo) o 'piloto' (el tuyo). Sin foto sale el icono en grande.
 *  note   (C) => qué es y para qué sirve, en una frase corta.
 *  gain   (C) => qué ganas, en tres o cuatro palabras: «+150 €», «Fama 12 → 15». Opcional.
 *  cost   Acciones que gasta; si no se dice, 1.
 *  can    (C) => por qué no se puede hacer ahora, o '' si se puede. Que falten acciones no hace falta decirlo: ya se mira aparte.
 *  run    (C) => la hace y devuelve lo que ha pasado, en una frase. Las acciones las descuenta `act`.
 *  page   (C) => página a la que lleva la tarjeta en vez de hacerla al momento, o '' si se hace sin más: un minijuego, unas ofertas. Desde esa página se llama luego a `act`, y si deja escrito `ui.news` sale en la pantalla de la semana al volver. Una tarea con `page` se puede abrir aunque no queden acciones. Opcional. */
export const TASKS = {
  entrenar: { name: 'Entrenar en pista', icon: 'volante', foto: { track: 'sierra' }, note: () => 'Sales más adelante si no haces la clasificación.', gain: C => `Ahora sales el ${gridPlace(C)}.º`, can: C => C.pace < 100 ? '' : 'Ya tienes el mejor ritmo', run(C) { const was = gridPlace(C); C.pace = Math.min(100, C.pace + 10); const now = gridPlace(C); return now < was ? `Has mejorado: ahora sales el ${now}.º.` : `Buen entrenamiento. Sigues saliendo el ${now}.º, pero estás más cerca de subir un puesto.`; } },
  trabajar: { name: 'Trabajar en el taller', icon: 'llave', foto: { solo: 'part:Turbo_Kit_HighBoost' }, note: () => 'Una jornada arreglando los coches de otros. Dinero seguro.', gain: C => `+${wage(C)} €`, can: () => '', run(C) { C.money += wage(C); return `Una jornada en el taller: ganas ${wage(C)} €.`; } },
  promo: { name: 'Acto con aficionados', icon: 'casco', foto: 'piloto', note: C => C.buzz >= 1.5 ? 'La gente ya te ha visto mucho: deja pasar unas semanas.' : 'Fotos y firmas. Con más fama, los patrocinadores pagan más.', gain: C => `${FAMA.promoOf(C, styleOf(C.looks[C.model])) > .5 ? 'Un poco de fama' : 'Casi nada de fama'}, ahora ${Math.round(C.fame)}`, can: C => C.fame < 100 ? '' : 'Ya tienes toda la fama', run(C) { const style = styleOf(C.looks[C.model]), tired = C.buzz >= 1.5, d = FAMA.promo(C, style); return `${tired ? 'Ha venido poca gente: ya te tienen muy vista la cara' : 'Fotos, firmas y muchas preguntas'}. Fama: +${String(d).replace('.', ',')}.${style > 40 && !tired ? ' Tu coche ha llamado la atención.' : ''}`; } },
  patro: { name: 'Buscar patrocinador', icon: 'moneda', foto: 'coche', note: C => C.offers.length ? 'Dos marcas esperan tu respuesta. Elige antes de pasar de semana.' : C.deals.length ? `Tienes a ${C.deals.map(d => `${d.name}, ${d.weeks} ${d.weeks === 1 ? 'semana' : 'semanas'}`).join(', y a ')}.` : 'Sales a llamar puertas y vuelves con dos ofertas.', gain: C => C.offers.length ? 'Ver las ofertas' : 'Dinero cada semana', can: C => C.deals.length > 1 ? 'Ya tienes dos patrocinadores' : '', page: C => C.offers.length ? 'c-ofertas' : '', run(C) { C.offers = pitch(C); return 'Dos marcas quieren verte en su coche. Elige una.'; } },
};
export const costOf = t => t.cost || 1;
/** Por qué no se puede hacer una acción de la semana, o '' si se puede. */
export const taskBlocked = (C, id) => { const t = TASKS[id]; return !t ? 'No existe' : t.page?.(C) ? '' : t.can(C) || (C.acts < costOf(t) ? C.acts ? `Necesitas ${costOf(t)} acciones` : 'Sin acciones esta semana' : ''); };
/** Hace una acción de la semana. Devuelve lo que ha pasado, o nada si no se puede. */
export function act(C, id) { const t = TASKS[id]; if (!t || C.acts < costOf(t) || t.can(C) || id === 'patro' && C.offers.length) return ''; const text = t.run(C); C.acts -= costOf(t); return text; }
export function signDeal(C, i) { const d = C.offers[i]; if (!d || C.deals.length > 1) return false; C.deals.push({ ...d }); C.offers = []; return true; }
/** Pasa a la semana siguiente: cobran los contratos, caducan los que acaban y vuelven las acciones. */
export function nextWeek(C) {
  const cat = C.cat, was = C.world ? myRank(C).pos : 0; if (C.world) { const me = { ...meIn(C), pr: level0(C).pr }; M.live(C.world, absOf(C), false, me); if (me.fell) demote(C, me.fell, 0); FOE.week(C, absOf(C), standing(C)); C.pts = C.pts.filter(q => q[0] >= absOf(C) + 1 - YEAR); }
  CARE.age(C); const out = { pay: 0, ended: [], season: false }; for (const d of C.deals) { out.pay += d.pay; if (--d.weeks < 1) out.ended.push(d.name); } C.money += out.pay; C.deals = C.deals.filter(d => d.weeks > 0); C.offers = []; const raced = C.ran.length > 0; C.ran = []; C.acts = ACTS; C.pace = Math.max(C.pilot?.from === 'karting' ? 30 : 0, C.pace - 2); FAMA.week(C, raced);
  if (++C.week >= YEAR) { C.week = 0; C.season++; out.season = true; if (C.pilot) C.pilot.age = Math.min(99, C.pilot.age + 1); } if (C.world) { out.wk = C.world.wk; out.pos = [was, myRank(C).pos]; NUM.week(C.stat, absOf(C), myRank(C), C.cat); out.moved = cat !== C.cat; FAMA.press(C, absOf(C), cat !== C.cat ? { kinds: ['baja'], odds: .8 } : { odds: absOf(C) - C.talk.at > 2 ? .2 : 0 }); } return out;
}

/** Lo que se queda sin hacer si la semana acaba ahora, de lo más a lo menos importante: [{k, icon, text}]. */
export function undone(C) {
  if (!C.world) return []; const L = [], n = C.acts, tw = trialBlocked(C), low = danger(C)?.inside, last = finalWeek(C) === absOf(C) && !C.ran.includes('tt');
  if (last && low) L.push({ k: 'fase', icon: 'copa', text: 'La <b>fase de descenso</b>, que es esta semana. Si no la corres, bajas de categoría.' }); else if (last && !['cima', 'puesto', 'licencia'].includes(tw)) L.push({ k: 'fase', icon: 'copa', text: 'La <b>fase de ascenso</b>, que es esta semana. Si no la corres, no subes.' });
  const e = event(C); if (e && !C.ran.includes('gp')) L.push({ k: 'torneo', icon: 'meta', text: `${M.named(e, levelNow(C).lv).the.replace(/^el (.*)/, 'El <b>$1</b>')}, que da puntos.${eventBlocked(C) === 'acciones' ? ' Ya no tienes acciones para él.' : ''}` });
  if (C.offers.length) L.push({ k: 'ofertas', icon: 'moneda', text: 'Las <b>ofertas de patrocinio</b>: si no contestas, se pierden.' });
  if (n) L.push({ k: 'acciones', icon: 'volante', text: `<b>${n === 1 ? '1 acción' : `${n} acciones`}</b> sin gastar, que no se ${n === 1 ? 'guarda' : 'guardan'} para la semana que viene.` }); return L;
}

// ---------- talleres: se prueba sobre un borrador y se paga al montar ----------
/** Cambios de `draft` {build, look, color} respecto a lo que lleva el coche, con lo que cuesta cada uno (0 si ya es tuyo). */
export function bill(C, id, draft) {
  const own = C.owned?.[id], stock = partIds(CARS[id]), now = partIds(CARS[id], C.builds[id]), next = partIds(CARS[id], draft.build), L0 = C.looks[id] || stockLook(), L1 = draft.look || stockLook(), items = [];
  if (C.free) { const same = d => JSON.stringify([d.build || 0, d.look || stockLook(), d.color]); return { items, total: 0, changed: same({ build: C.builds[id], look: { ...stockLook(), ...L0 }, color: C.colors[id] }) !== same({ ...draft, look: L1 }) }; } // garaje libre: todo gratis
  for (const [slot] of PARTS.ROWS) if (now[slot] !== next[slot]) items.push({ key: next[slot], name: COMPONENTS[next[slot]].name, price: slot === 'tyres' ? BOX.bestSet(C, id, next[slot]) >= 0 ? 0 : COST[next[slot]] : next[slot] === stock[slot] || own.includes(next[slot]) ? 0 : COST[next[slot]] || 0, own: slot === 'tyres' ? BOX.bestSet(C, id, next[slot]) >= 0 : own.includes(next[slot]) });
  for (const s of SLOTS) if (L0[s] !== L1[s]) { const q = option(s, L1[s]), key = `${s}:${q.id}`; items.push({ key, name: `${LOOK[s].name}: ${q.name[0].toLowerCase() + q.name.slice(1)}`, price: own.includes(key) ? 0 : q.price, own: own.includes(key) }); }
  if (draft.color && draft.color !== C.colors[id]) items.push({ key: '', name: 'Pintura', price: PAINT }); if (L0.num !== L1.num && L1.num) items.push({ key: '', name: `Dorsal ${L1.num}`, price: NUMBER });
  const free = JSON.stringify([C.builds[id]?.settings || {}, L0.num, TONES.map(k => L0[k])]) !== JSON.stringify([draft.build?.settings || {}, L1.num, TONES.map(k => L1[k])]); return { items, total: items.reduce((n, q) => n + q.price, 0), changed: items.length > 0 || free, lock: items.map(q => q.price ? lockOf(C, id, q.key) : '').find(Boolean) || '' };
}
export function pay(C, id, draft) {
  const b = bill(C, id, draft); if (!b.changed || b.lock || b.total > C.money || powerOf(id, draft.build) > roomOf(C, id)) return false; C.money -= b.total; for (const q of b.items) if (COMPONENTS[q.key]?.slot === 'tyres') BOX.swapTo(C, id, q.key); else if (q.key && q.price && !C.owned[id].includes(q.key)) C.owned[id].push(q.key);
  const build = PARTS.cleanBuild(id, draft.build), look = cleanLook(draft.look); if (build) C.builds[id] = build; else delete C.builds[id]; if (look) C.looks[id] = look; else delete C.looks[id]; if (draft.color) C.colors[id] = draft.color; return true;
}

// ---------- copas ----------
const on = (track, weather = 'despejado') => ({ track, weather });
/** Premios en euros por puesto: `race`, cada carrera; `final`, la general. `weeks`: semanas del mes en que se corre. No puntúan. */
export const CUPS = {
  aragon: { id: 'aragon', name: 'Copa de Aragón', the: 'la Copa de Aragón', short: 'Aragón', place: 'Aragón, España', country: 'ES', region: 'Aragón', weeks: [1, 3], rounds: [on('zaragoza'), on('alcaniz'), on('riglos')], race: [175, 125, 95, 75, 55, 45, 35, 30, 25, 20, 15, 10], final: [480, 320, 220, 140, 90, 60, 45, 30, 20, 10] },
  ciudades: { id: 'ciudades', name: 'Copa de las Ciudades', the: 'la Copa de las Ciudades', short: 'Ciudades', place: 'Barcelona, Lisboa y Nápoles', country: 'ES', region: 'Cataluña', city: true, weeks: [0, 2], rounds: [on('urbbarcelona'), on('urblisboa'), on('urbnapoles')], race: [330, 240, 180, 135, 105, 80, 65, 50, 40, 30, 25, 20], final: [620, 420, 290, 190, 125, 85, 60, 40, 30, 20] },
  nocturna: { id: 'nocturna', name: 'Copa Nocturna', the: 'la Copa Nocturna', short: 'Nocturna', place: 'Dubái, Tokio y Nueva York', country: 'US', region: '', city: true, weeks: [1, 3], rounds: [on('urbdubai'), on('urbtokio', 'lluvia'), on('urbnuevayork')], race: [360, 260, 195, 145, 110, 85, 70, 55, 45, 35, 25, 20], final: [760, 510, 350, 225, 145, 95, 70, 45, 30, 20] },
  toscana: { id: 'toscana', name: 'Trofeo de la Toscana', the: 'el Trofeo de la Toscana', short: 'Toscana', place: 'Toscana, Italia', country: 'IT', region: 'Toscana', weeks: [0, 1, 2, 3], rounds: [on('autodromo'), on('costa')], race: [210, 155, 115, 90, 70, 55, 45, 35, 30, 25, 20, 15], final: [340, 230, 160, 100, 70, 50, 35, 25, 20, 10] },
};
export const cupsIn = country => Object.values(CUPS).filter(c => c.country === country), runs = (cup, week) => { const { i } = dateOf(week); return cup.weeks.includes(i) || i === 4 && cup.weeks.includes(0); }; // la quinta semana de un mes largo cuenta como la primera
/** Primera semana, desde esta, en que se puede correr un torneo que no se haya corrido ya. */
export function nextDate(C, cup) { for (let i = C.ran.includes(cup.id) ? 1 : 0; ; i++) if (runs(cup, C.week + i)) return (C.week + i) % YEAR; }
/** El coche con el que corres pasa de los CV de tu categoría. */
export const over = (C, id = C.model) => !!id && powerOf(id, C.builds[id]) > catOf(C.cat).max;
/** Por qué no se puede correr ahora una copa: '' si se puede, 'corrido', 'fecha' o 'acciones'. */
export const blocked = (C, cup) => C.ran.includes(cup.id) ? 'corrido' : !runs(cup, C.week) ? 'fecha' : C.acts < RACING ? 'acciones' : '';
/** `stake`: lo que se pone encima de la mesa en una carrera con apuesta; se paga al salir. */
export function enterCup(C, cup, stake = 0) { if (cup.loose ? looseBlocked(C, cup) : blocked(C, cup)) return false; if (cup.bet) { if (!stakes(C).includes(stake)) return false; C.money -= stake; } C.acts -= cup.loose ? SINGLE : RACING; C.ran.push(cup.id); return true; }
// ---------- clasificación y torneos puntuables ----------
/** Semana contada desde el principio de los tiempos: la que usan los puntos, que caducan al año. */
export const absOf = C => C.season * YEAR + C.week, meIn = C => ({ i: 0, c: C.colors[C.model], f: C.pilot.first, l: C.pilot.last, n: C.pilot.nat, a: C.pilot.age, m: C.model, k: C.cat, s: C.form.v.s || 0, g: C.form.v.g || 0, t: C.form.t, st: C.form.v.st, q: C.races, fa: C.fame, e: C.money, r: C.pts, w: C.wins, o: C.best });
/** Clasificación de una categoría (la tuya si no se dice): solo cuentan los puntos ganados en ella, y tú solo sales en la tuya. */
export const standing = (C, cls = C.cat) => M.ranking(C.world, absOf(C), meIn(C), cls), myRank = (C, cls = C.cat) => standing(C, cls).find(q => !q.p.i) || { pos: 0, pts: 0 }, myClass = C => catOf(C.cat);
/** El torneo de esta semana, si lo hay, y el siguiente que se puede correr. */
export const event = C => M.eventOf(absOf(C), C.cat), nextEvent = C => { for (let i = C.ran.includes('gp') ? 1 : 0; ; i++) { const e = M.eventOf(absOf(C) + i, C.cat); if (e) return e; } };
export const eventBlocked = C => !event(C) ? 'fecha' : C.ran.includes('gp') ? 'corrido' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : '';
/** Premios de los torneos puntuables: cada carrera y la general. */
export const TOUR = { race: [180, 140, 115, 95, 82, 72, 64, 56, 50, 44, 40, 36, 30, 30, 30], final: [500, 340, 240, 170, 130, 105, 85, 70, 55, 45, 35, 30, 25, 25, 25] };
/** Un torneo puntuable con la forma de una copa, para correrlo. */
export const TOURNAMENT = ev => ({ id: 'gp', gp: true, name: ev.name, the: ev.the, rounds: ev.rounds, ...TOUR });
/** Lo que sirve para buscarte rivales en las carreras que no puntúan: puesto en tu categoría, nota del coche y tu rival personal. */
const level0 = C => ({ pos: myRank(C).pos, pr: C.model ? PARTS.sheetOf(C.model, C.builds[C.model]).pr : 0, foe: C.foe?.i });
/** Los niveles del torneo de una semana, repartidos por la clasificación. En las listas, 0 eres tú. */
export const levels = (C, abs = absOf(C)) => M.groups(C.world, abs, C.cat, meIn(C), C.foe ? [C.foe.i] : [], Math.min(abs, absOf(C)));
/** Tu nivel: {lv, of, list, from, to}. `list`: los que corren, contigo; `from` y `to`: los puestos de la clasificación que abarca. Antes de su semana es una previsión con los puntos de ahora. */
export function levelNow(C, abs = absOf(C)) { const G = levels(C, abs), lv = M.levelIn(G), list = G[lv - 1], at = new Map(standing(C).map(q => [q.p.i, q.pos])), P = list.map(p => at.get(p ? p.i : 0)); return { lv, of: G.length, list, from: Math.min(...P), to: Math.max(...P) }; }
/** Lo que hay que mejorar en un torneo puntuable: {was, same, goal, most}. `was`: lo que hiciste el año pasado, o nada; `same`: en tu categoría de ahora, así que cuenta; `goal`: el peor puesto que lo mejora si lo repites en las tres carreras (0, ni ganándolo todo). */
export function lastYear(C, abs, lv, size) { const was = M.yearAgo(C.pts, abs), same = was?.cls === C.cat; return { was, same, goal: same ? M.placeFor(C.cat, lv, size, was.pts) : size, most: M.mostOf(C.cat, lv) }; }
/** Los que corren contigo esta semana. */
export const field = C => levelNow(C).list;
export function enterEvent(C) { if (eventBlocked(C)) return null; const G = levels(C), lv = M.levelIn(G), gp = { ev: M.named(event(C), lv), cls: C.cat, G, lv }; C.acts -= RACING; C.ran.push('gp'); C.form.q = []; return gp; }
const countryIn = ev => ev.the.replace(/^el (?:Torneo|Gran Trofeo|Gran Premio) (de la|del|de) /, (_, a) => a === 'de la' ? 'la ' : a === 'del' ? 'el ' : '').replace(/ \d+$/, ''); // «Japón», sin el nivel
const fullName = C => `${C.pilot.first} ${C.pilot.last}`;
/** Acaba el torneo: reparte los puntos de tu nivel, corre los demás y te paga la general. `T`: la clasificación, [{p, pts, places}], con p = 0 para ti. Devuelve lo que has ganado y cómo quedas en tu categoría y en el mundo. */
export function eventDone(C, gp, T, level) {
  const cls = gp.cls, abs = gp.ev.abs, was = M.ranking(C.world, abs - 1, meIn(C), cls).find(q => !q.p.i)?.pos || myRank(C, cls).pos, before = new Map(gp.G[gp.lv - 1].map(p => { const y = M.yearAgo(p ? p.r : C.pts, abs); return [p ? p.i : 0, y && y.cls === cls ? y.pts : null]; })), all = M.playEvent(C.world, gp.ev, gp.cls, gp.G, T), mine = all[gp.lv - 1], place = (mine.forEach(e => { e.old = before.get(e.p ? e.p.i : 0) ?? null; e.diff = e.total - (e.old || 0); }), mine.findIndex(e => !e.p) + 1), me = mine[place - 1], money = prize(TOUR.final, place, level, gp.cls), top = all[0][0]; M.BOOK.logWin(C.world.h, gp.ev.abs, gp.cls, top.p || meIn(C), top.total); if (place === 1 && gp.lv > 1) M.BOOK.logWin(C.world.h, gp.ev.abs, gp.cls, meIn(C), me.total, gp.lv); C.pts.push([absOf(C), me.total, gp.cls, place, gp.lv, me.old ?? -1]); const g0 = gradeNow(C).g; C.tours[gp.cls]++; const grade = gradeNow(C).g > g0 ? gradeNow(C).g : 0; C.money += money; const fame = FAMA.earn(C, 'event', place, mine.length, gp.cls, gp.lv), q0 = mine.findIndex(e => e.p && e.p.i === C.foe?.i) + 1; FAMA.press(C, absOf(C), { kinds: FAMA.moods(C, place, mine.length, { foe: q0, hits: C.talk.hits }), l: countryIn(gp.ev), p: place, odds: place === 1 || C.talk.hits > 5 ? .6 : .42 }); C.talk.hits = 0;
  { const q = mine.findIndex(e => e.p && e.p.i === C.foe?.i) + 1; if (q) FOE.speak(C, absOf(C), place < q ? 'pierde' : 'gana', countryIn(gp.ev)); else FOE.spark(C, absOf(C), standing(C), countryIn(gp.ev)); }
  const now = myRank(C, C.cat).pos, name = fullName(C), cat = catOf(gp.cls).name; C.best = Math.min(C.best || 999, now); M.report(C.world, absOf(C), 'tu', place === 1 ? `¡${name} gana ${gp.ev.the}!` : place < 4 ? `${name}, al podio en ${gp.ev.the}` : `${name} acaba ${place}.º en ${gp.ev.the}`, `${me.total} puntos${me.old != null ? `, ${me.diff < 0 ? `${-me.diff} menos que` : me.diff ? `${me.diff} más que` : 'los mismos que'} el año pasado` : ''}. ${now < was ? `Sube del ${was}.º al ${now}.º de ${cat}.` : now > was ? `Baja al ${now}.º de ${cat}.` : `Sigue ${now}.º de ${cat}.`}`, 'tu');
  return { form: VAL.judge(C.form, abs, C.pilot.age), grade, fame, place, old: me.old, diff: me.diff, races: me.pts, extra: me.extra, pts: me.total, money, from: was, to: now, table: mine };
}
// ---------- récords de los circuitos ----------
export const recordOf = (C, track, cls = C.cat) => M.recordOf(C.world?.rec, track, cls, arcadeIn(C));
/** Apunta las vueltas de una carrera, [{p, t}] con p = 0 para ti, y cuenta en las noticias si cae el récord. */
export function setLaps(C, track, L, cls = C.cat) { const b = L.filter(q => q.t > 0).sort((x, y) => x.t - y.t)[0]; if (!b || !C.world) return false; const p = b.p || meIn(C); if (!M.setRecord(C.world.rec, track, cls, M.holder(p, b.t), arcadeIn(C))) return false; M.BOOK.logRecord(C.world.h, absOf(C), track, cls, p, b.t); const N = C.world.news, k = N.findIndex(q => q.k === 'rec' && q.w === absOf(C) && q.img === 'pista:' + track); if (k >= 0) N.splice(k, 1); M.report(C.world, absOf(C), 'rec', `${M.nameOf(p)} bate el récord de ${M.placeOf(track)}`, `${M.clock(b.t)} con su ${CARS[p.m].name}, en ${catOf(cls).name}.`, 'pista:' + track, p.i || undefined); return true; }
// ---------- licencias y fase de ascenso ----------
export function buyLicense(C, k) { const p = LICENSE[k]; if (!p || C.lic.includes(k) || p > C.money || nextCat(C.cat)?.id !== k) return false; C.money -= p; C.lic.push(k); return true; }
/** Semana en que se corre la próxima fase de ascenso. */
export const finalWeek = C => absOf(C) - C.week + YEAR - 1;
/** Cómo vas para subir: {next, pos, pts, cut, gap, inside, lic, price, abs, ev}. `gap`: lo que te falta para entrar entre los 25, o lo que le sacas al 26.º. Nada si ya estás arriba del todo. */
export function climb(C) { const next = nextCat(C.cat); if (!next) return null; const R = standing(C, C.cat), me = R.find(q => !q.p.i), inside = me.pos <= M.CUT && me.pts > 0, rival = R[inside ? M.CUT : M.CUT - 1]; return { next, pos: me.pos, pts: me.pts, cut: M.CUT, inside, gap: rival ? Math.abs(rival.pts - me.pts) : 0, lic: C.lic.includes(next.id), price: LICENSE[next.id], abs: finalWeek(C), ev: M.trialOf(finalWeek(C), C.cat) }; }
/** Cómo vas para no bajar, en Turismos y en Élite: {to, pos, inside, from, gap, abs, ev}. `inside`: estás entre los que se lo juegan; `from`: el puesto en que empieza la zona; `gap`: lo que te falta para salir o lo que le sacas al primero de ella. Nada en Amateur. */
export function danger(C) { const to = prevCat(C.cat); if (!to) return null; const R = standing(C, C.cat), me = R.find(q => !q.p.i), from = Math.max(R.length - M.CUT, nextCat(C.cat) ? M.CUT : 0) + 1, inside = me.pos >= from || !!nextCat(C.cat) && !me.pts, edge = R[inside ? from - 2 : from - 1]; return { to, pos: me.pos, pts: me.pts, from, inside, gap: edge ? Math.abs(edge.pts - me.pts) : 0, abs: finalWeek(C), ev: M.trialOf(finalWeek(C), C.cat, true) }; }
/** Por qué no se puede correr la fase que te toca, la de ascenso o la de descenso: '' si se puede. */
export function trialBlocked(C) { const q = climb(C), z = danger(C); if (z?.inside) return absOf(C) !== z.abs ? 'fecha' : C.ran.includes('tt') ? 'corrido' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : ''; return !q ? 'cima' : absOf(C) !== q.abs ? 'fecha' : C.ran.includes('tt') ? 'corrido' : !q.inside ? 'puesto' : !q.lic ? 'licencia' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : ''; }
/** Empieza la fase: {ev, cls, down, rivals: [{p, times}], mine: []}. */
/** Tiempos de los rivales en la clasificación de esta carrera. `F`: la parrilla, [{p, pr}], sin ti. */
export const qualify = (C, F, q, round, level) => { const T = M.gridTimes(q, F.map(e => [e.p, e.pr]), level, arcadeIn(C), absOf(C) * 5 + round + q.track.length * 977); return F.map((e, i) => ({ p: e.p, times: [T[i]] })); };
/** Previsión: los coches de la parrilla, del más rápido al más lento en ese circuito, todos con las mismas manos. `F`: [{p, m, hp, pr}]; tú eres p = 0. */
export const forecast = (C, F, q) => F.map(e => ({ ...e, t: M.carLap(q, e.pr, .84, arcadeIn(C)) })).sort((a, b) => a.t - b.t || b.hp - a.hp);
/** Apunta tu mejor vuelta en un circuito, sea en pruebas, en clasificación o en carrera. */
export const myLap = (C, track, t) => { if (t && !(C.laps[track] <= t)) C.laps[track] = +t.toFixed(3); };
export function enterTrial(C, level) { if (trialBlocked(C)) return null; const down = !!danger(C)?.inside, ev = M.trialOf(absOf(C), C.cat, down); C.acts -= RACING; C.ran.push('tt'); const rivals = (down ? M.strugglers : M.finalists)(C.world, absOf(C), C.cat, meIn(C)).filter(Boolean).map(p => ({ p, times: M.trialTimes(ev, p, level, arcadeIn(C)) })); M.trialRecords(C.world, ev, C.cat, rivals); return { ev, cls: C.cat, down, rivals, mine: [] }; }
/** El último puesto que vale en una fase: subir en la de ascenso, salvarse en la de descenso. */
export const lineOf = tt => tt.down ? tt.rivals.length + 1 - M.UP : M.UP;
/** Tabla de la fase con las contrarrelojes corridas hasta ahora. */
export function trialTable(tt, n = tt.mine.length) { const sum = t => t.slice(0, n).reduce((a, b) => a + b, 0); return [...tt.rivals, { p: 0, times: tt.mine }].map(e => ({ ...e, sum: sum(e.times) })).sort((a, b) => a.sum - b.sum); }
/** Puesto que daría una vuelta en el circuito que se está corriendo. */
export const lapPlace = (tt, t) => 1 + tt.rivals.filter(e => e.times[tt.mine.length] < t).length;
/** La fase de ascenso con la forma de una copa, para correrla. */
export const TRIAL = ev => ({ id: 'tt', tt: true, name: ev.name, the: ev.the, rounds: ev.rounds });
/** Bajas de categoría. `place`: tu puesto en la fase, o 0 si no la has corrido. */
function demote(C, cls, place) { const to = prevCat(cls), from = catOf(cls).name; C.end = { abs: absOf(C), cls, place, up: false, down: true }; C.cat = to.id; C.best = 0; FAMA.gain(C, FAMA.FAME.down); M.report(C.world, absOf(C), 'tu', `${fullName(C)} baja a ${to.name}`, `${place ? `${place}.º en la fase de descenso: bajaban los ${M.UP} más lentos.` : `Entre los ${M.CUT} últimos de ${from} y sin correr la fase de descenso.`} Conserva la licencia de ${from} para volver.`, 'tu'); }
/** Se acaba la fase: suben los diez primeros o bajan los diez últimos. Devuelve {place, up, down, table}. */
export function trialDone(C, tt, level) { const T = M.promote(C.world, absOf(C), meIn(C), { cls: tt.cls, times: tt.mine, down: tt.down }, level), place = T.findIndex(e => !e.p) + 1; if (tt.down) { const down = place > lineOf(tt), next = prevCat(tt.cls); if (down) demote(C, tt.cls, place); else { C.end = { abs: absOf(C), cls: tt.cls, place, up: false, down: false }; M.report(C.world, absOf(C), 'tu', `${fullName(C)} se salva y sigue en ${catOf(tt.cls).name}`, `${place}.º en la fase de descenso: bajaban los ${M.UP} más lentos.`, 'tu'); } return { place, up: false, down, table: T, next }; } const up = place <= M.UP, next = nextCat(tt.cls); C.end = { abs: absOf(C), cls: tt.cls, place, up, down: false }; if (up) { C.cat = next.id; C.best = 0; FAMA.gain(C, FAMA.FAME.up); } FAMA.press(C, absOf(C), { kinds: up ? ['sube'] : ['medio'], l: 'la fase de ascenso', p: place, odds: up ? .9 : .3 }); M.report(C.world, absOf(C), 'tu', up ? `¡${fullName(C)} asciende a ${next.name}!` : `${fullName(C)} se queda a las puertas de ${next.name}`, up ? `${place}.º en la fase de ascenso. La temporada que viene corre con coches ${M.limitText(next).replace('hasta', 'de hasta')}.` : `${place}.º en la fase de ascenso: subían los ${M.UP} primeros. Conserva la licencia para el año que viene.`, 'tu'); return { place, up, down: false, table: T, next }; }
const CITY_PRIZE = [360, 260, 195, 145, 110, 85, 65, 50, 40, 30, 25, 20]; // una carrera urbana paga más: entre muros, cualquier fallo se paga en el taller
const CLUB_PAY = [.9, 1, 1.4, 1.7, 2.1, 2.5, 2.9, 3.4]; // cuanto más coche hace falta, más se cobra
/** Carreras sueltas de la semana, una por límite de potencia, con la misma forma que un torneo de una carrera. `cv`: los caballos que se admiten. */
export const loose = C => M.looseOf(absOf(C)).map(q => ({ id: q.id, loose: true, city: q.city, name: M.looseName(q), the: q.city ? `el ${M.looseName(q)}`.replace('el Vuelta', 'la Vuelta') : `«${M.looseName(q)}»`, rounds: [on(q.track, q.weather)], cv: q.cv, race: (q.city ? CITY_PRIZE : [280, 205, 155, 115, 90, 70, 55, 45, 35, 30, 25, 20]).map(v => Math.round(v * CLUB_PAY[M.CLUBS.indexOf(q.cv)] / 5) * 5), final: [] }));
export const looseBlocked = (C, q) => C.ran.includes(q.id) ? 'corrido' : C.acts < SINGLE ? 'acciones' : !C.model ? 'coche' : q.cv && powerOf(C.model, C.builds[C.model]) > q.cv ? 'limite' : q.bet && !stakes(C).length ? 'dinero' : '';
/** Límite con el que se corre una prueba que no puntúa: el suyo o, en copas y retos, el escalón en el que cae tu coche. */
export const clubFor = (C, cup) => cup?.cv || M.clubOf(C.model ? powerOf(C.model, C.builds[C.model]) : 0);
/** Tus coches que pueden correr una prueba con ese límite. */
export const clubGarage = (C, cv) => garage(C).filter(m => powerOf(m, C.builds[m]) <= cv);
/** Los rivales de una copa, un reto o una carrera suelta: de la categoría que corresponde a esa potencia y con coches que entran en el límite. */
export const rivalsOf = (C, cup) => { const q = level0(C), n = (cup?.n || M.GRID) - 1, foe = !cup?.kind || cup.kind !== 'cuatro' ? q.foe : undefined, cv = clubFor(C, cup), cls = cup?.cv ? M.clubClass(cv) : C.cat; return M.opponents(C.world, absOf(C), cls, n, { cv, pos: cls === C.cat ? q.pos : 0, foe, salt: cup?.kind ? cup.kind.length : 0 }); };
/** Los coches con los que vienen esos rivales: en una carrera con límite, cada uno con lo que ha podido mejorar el suyo; en copas y retos, con lo que más se parece al tuyo. */
export const buildsOf = (C, L, level, cup) => { const pr = level0(C).pr * (level === 'hard' ? PREP : 1), cv = clubFor(C, cup); return L.map(p => cup?.cv ? M.clubCar(p, cv) : M.matched(p, pr, C.cat, cv)); };
// ---------- retos de la semana ----------
const BETS = [100, 250, 500, 1000, 2500, 5000]; export const MOST = { P: 250, T: 1000, X: 5000 };
/** Lo que se puede apostar: según la categoría y lo que haya en la cuenta. */
export const stakes = C => BETS.filter(v => v <= MOST[C.cat] && v <= C.money);
/** Lo que cobras de una apuesta, con lo tuyo dentro. Contra uno, el doble; contra tres, todo el bote, y el segundo recupera lo suyo. La dificultad cambia la parte que ganas. */
export const winnings = (cup, stake, place, level) => place === 1 ? stake + Math.round(stake * (cup.n - 1) * { easy: .5, normal: 1, hard: 1.3 }[level] / 10) * 10 : cup.n > 2 && place === 2 ? stake : 0;
/** Una eliminación, un duelo y una carrera de cuatro cada semana, con la forma de una carrera suelta. */
export const challenges = C => M.challengesOf(absOf(C)).map(q => { const l = M.placeOf(q.track), base = { id: q.id, loose: true, kind: q.kind, rounds: [on(q.track, q.weather)], race: [], final: [] }, foe = FOE.foeOf(C), T = { elim: { name: `Eliminación en ${l}`, the: `la eliminación de ${l}`, n: 8, race: [400, 290, 215, 155, 110, 80, 55, 40] }, duelo: { name: foe && foe.k === C.cat ? `Duelo con ${foe.l}` : `Duelo en ${l}`, the: `el duelo de ${l}`, bet: true, n: 2 }, cuatro: { name: `Todo al ganador en ${l}`, the: `el todo al ganador de ${l}`, bet: true, n: 4 } }[q.kind]; return { ...base, ...T }; });
/** Se ha cambiado entre marcas reales e inventadas: cada piloto pasa al coche que tiene en el otro catálogo. Los tuyos no se tocan. */
export const switchCars = C => { if (C.world) M.recast(C.world); };
export { M as WORLD, NUM, VAL, FOE, FAMA, GRADES, gradeOf };
export const HARD = { easy: .8, normal: 1, hard: 1.3 }, RICH = { P: 1, T: 1.9, X: 3 };
/** Premio de un puesto: sube con la dificultad y con la categoría. */
export const prize = (table, place, level, cls = 'P') => Math.round((table[place - 1] || 0) * HARD[level] * RICH[cls] / 10) * 10; // no depende de lo que duren las carreras
/** Lo que paga una prueba. Las que tienen límite de CV ya llevan el premio puesto y no dependen de tu categoría. */
export const payOf = (cup, table, place, level, cls) => prize(cup[table], place, level, cup.cv ? 'P' : cls);
/** Lo que añaden los patrocinadores por ganar una carrera. */
export const bonus = (C, place) => place === 1 ? C.deals.reduce((n, d) => n + d.win, 0) : 0;
/** `r`: {stake, foe, hits, field}: la apuesta, el puesto de tu rival, los golpes que os habéis dado y lo cerca que han acabado los demás, [{i, place, gap, hits}]. */
export function raceDone(C, cup, place, level, cls, r = {}) { const e = cup.bet ? winnings(cup, r.stake || 0, place, level) : payOf(cup, 'race', place, level, cls); C.money += e; if (cup.gp) VAL.note(C.form, r.eye); if (r.foe) FOE.met(C, absOf(C), place, r.foe, r.hits || 0, M.placeOf(r.track || cup.rounds[0].track), !!cup.gp); if (r.field && C.world) { FOE.rub(C, place, r.field); if (!cup.gp) FOE.spark(C, absOf(C), standing(C), M.placeOf(r.track || cup.rounds[0].track)); } C.races++; FAMA.earn(C, 'race', place, cup.n || 12, cls || C.cat, cup.gp ? cup.lv : 2); const knocks = (r.field || []).reduce((n, e) => n + (e.hits || 0), 0); if (cup.gp) C.talk.hits += knocks; else if (cup.loose) FAMA.press(C, absOf(C), { kinds: place === 1 ? ['copa'] : FAMA.moods(C, place, cup.n || 12, { foe: r.foe, hits: knocks }), l: M.placeOf(r.track || cup.rounds[0].track), p: place, odds: .16 }); if (place === 1) C.wins++; NUM.race(C.stat, { place, of: r.field ? r.field.length + 1 : cup.n, from: r.from, pole: r.pole, foe: r.foe, id: C.foe?.i, track: r.track || cup.rounds[0].track, abs: absOf(C) }); C.money += bonus(C, place); if (cup.bet && C.world) M.report(C.world, absOf(C), 'copa', place === 1 ? `${fullName(C)} se lleva ${cup.the}` : `${fullName(C)} pierde la apuesta en ${cup.the}`, place === 1 ? `Cobra ${e} €, con los ${r.stake} € que había puesto.` : e ? `Acaba 2.º y recupera sus ${e} €.` : `Se quedan por el camino ${r.stake} €.`, 'tu'); else if (cup.loose && C.world && place < 4) M.report(C.world, absOf(C), 'copa', place === 1 ? `Victoria en ${cup.the}` : `Podio en ${cup.the}`, `${C.pilot.first} ${C.pilot.last} acaba ${place}.º y se lleva ${e} €.`, 'tu'); return e; }
export function cupDone(C, cup, place, level, cls = 'P') { const e = prize(cup.final, place, level, cls), k = cup.id + cls; C.money += e; FAMA.earn(C, 'cup', place, 12, cls); FAMA.press(C, absOf(C), { kinds: [place === 1 ? 'copa' : place < 4 ? 'podio' : 'medio'], l: M.placeOf(cup.rounds[0].track), p: place, odds: .3 }); C.cups[k] = Math.min(C.cups[k] || 9, place); if (C.world && place < 4) M.report(C.world, absOf(C), 'copa', place === 1 ? `${C.pilot.first} ${C.pilot.last} gana ${cup.the}` : `Podio final en ${cup.the}`, `${place}.º en la general de ${cup.name}.`, 'tu'); return e; }
/** Coches de la tienda que pasan los filtros. */
export const FILTERS = { brand: '', cls: '', drive: '', max: 0, order: 'precio' }, PRICES = [0, 2500, 3500, 5000, 10000, 20000, 40000];
export function browse(ids, f) { const hp = id => powerOf(id); return ids.filter(id => (!f.brand || brandOf(id) === f.brand) && (!f.cls || classOf(hp(id)).id === f.cls) && (!f.drive || CARS[id].drive === f.drive) && (!f.max || carPrice(id) <= f.max)).sort((a, b) => f.order === 'cv' ? hp(b) - hp(a) || carPrice(a) - carPrice(b) : carPrice(a) - carPrice(b)); }
