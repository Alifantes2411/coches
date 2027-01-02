// Modo carrera: partida con dinero, coches comprados, precios, límites de cada motor, licencias y torneos. Sin dependencias gráficas.
import * as NUM from './numeros.js'; import * as VAL from './valoracion.js';
import { cleanGarb, womanName } from './equipacion.js';
import { prepOf } from './conduccion.js';
import { cleanDrive } from './conduccion.js';
import { CARS, COMPONENTS, TRACKS, engineSpec, partIds, partSet } from '../engine/index.ts';
import { tocaSuelo } from './altura.js';
import { LOOK, NUMBER, PAINT, SLOTS, TONES, cleanLook, fitLook, fitsCar, option, stockLook, styleOf } from './aspecto.js';
import * as PARTS from './parts.js';
import { SHOP, START, brandOf, brands, carPrice, limitOf, listPrice, maxOf, realOn, topOf } from './catalogo.js';
import { NATIONS, firstNames, lastNames } from './drivers.js';
import * as M from './mundo.js'; import { skyOf } from './clima.js';
import * as DOR from './dorsales.js';
import * as FAMA from './fama.js';
import * as FOE from './enemigo.js';
import * as CARE from './mantenimiento.js';
import * as BOX from './almacen.js'; import * as PRIZE from './premios.js'; import * as TEAM from './familia.js'; import { cleanResets } from './reinicios.js'; import { cleanTuto, newTuto } from './tutorial.js'; import * as STAFF from './personal.js'; import * as MAIL from './correo.js'; import * as TIPS from './consejos.js'; import * as SELL from './ventas.js'; import * as DEBT from './apuros.js'; import * as PHONE from './llamadas.js'; import * as PRESS from './prensa.js'; import { special } from './semanas.js'; import * as CLUB from './club.js';
import * as TAR from './tareas.js'; import * as SPON from './patrocinio.js'; import * as ESC from './escuderias.js'; import * as JEFE from './jefe.js'; import * as PREV from './prevision.js';
import { GRADES, NEED, RISE, gradeAt, gradeOf, needFor, partNeed } from './grados.js';
import { YEAR, dateOf, from48 } from './calendario.js'; import * as CAL from './calendario.js';
import { careerLength } from './duracion.js';
import { CLASSES, catOf, classOf, classText, nextCat, prevCat } from './mundo.js';
export { NOTE as TYRE_NOTE } from './tyres.js';
export { GRUPOS, TASKS, TRADE_OF, act, actGain, aimName, costOf, endJob, jobs, scout, scouted, startJob, taskBlocked, tasksNow, trialJob, junkWorth, wage } from './tareas.js';
export { CLUB, ESC, PREV, JEFE, PRIZE, SELL, DEBT, PHONE, special, STAFF, MAIL, TIPS, TEAM, BOX, CARE, DOR, CLASSES, YEAR, catOf, classOf, classText, nextCat, prevCat };
export { START }; // € para empezar: da para elegir entre cinco coches
export { carPrice, limitOf, maxOf, brandOf, brands };
M.setShop(limitOf, listPrice); // la economía de los rivales va aparte de la tuya
// cada pieza cuesta según los PR que da: unos 25-55 € por punto las primeras y 60-110 las de competición
const COST = {
  AirFilter_Sport: 250, Exhaust_Sport: 600, Exhaust_Titanium: 1900, ECU_Remap_Stage1: 750, ECU_Standalone_Stage2: 2200, Turbo_Kit_LowBoost: 4200, Turbo_Kit_HighBoost: 7500,
  AirFilter_Carbon: 700, Exhaust_Race: 3400, ECU_Race_Stage3: 4600, Inverter_Sport: 1100, Inverter_Race: 4200, Supercharger_Kit: 5600, Turbo_Kit_Race: 13500, Turbo_Hybrid: 3600, Turbo_Hybrid_Race: 9800, Weight_Reduction_Stage4: 9800, Internals_Forged: 3400, Internals_Race: 9500, Battery_Race: 8200, Camshaft_Sport: 650, Camshaft_Race: 2300, Intercooler_Sport: 850, Intercooler_Race: 2400, Clutch_Sport: 420, Clutch_Race: 1500, Gearbox_SEQ_Race: 9200, Diff_Electronic: 3600, Susp_Race_3Way: 3900, Brakes_Carbon_6Piston: 6800,
  Weight_Reduction_Stage1: 800, Weight_Reduction_Stage2: 2400, Weight_Reduction_Stage3: 5200, Gearbox_5MT_Stock: 300, Gearbox_6MT_Stock: 500, Gearbox_6MT_CloseRatio: 1600, Gearbox_DCT_Sport: 5200,
  Diff_Open_Stock: 150, Diff_Helical_Torsen: 750, Diff_Clutch_1_5Way: 1100, Diff_Clutch_2Way: 1500, Diff_Active_AWD_Rally: 3800, Susp_Comfort_Soft: 180, Susp_OEM_Sport: 250, Susp_Street_Lowering: 320, Susp_Coilover_Track: 1300, Susp_Rally_Gravel: 1600,
  Tire_Eco_Hard: 90, Tire_AllSeason: 130, Tire_Comfort_Standard: 110, Tire_Sport_Street: 320, Tire_SemiSlick_Track: 700, Tire_Slick_Race: 1200, Tire_Rally_Gravel: 380, Tire_Rain: 240, /* las gomas se pagan por juegos, porque se gastan */ Brakes_DrumRear_Stock: 90, Brakes_Disc_OEM: 160, Brakes_Sport_Slotted: 290, Brakes_BigBrake_4Piston: 1350,
};
export const partPrice = p => COST[p] || 0, partName = p => COMPONENTS[p].name;
/** Lo que te cuesta una pieza a ti, con el descuento de quien lleve las compras o los neumáticos. */
export const priceOf = (C, p) => !COST[p] ? 0 : COMPONENTS[p].slot === 'tyres' ? STAFF.tyrePrice(C, p) : Math.round(COST[p] * (1 - STAFF.perk(C, 'piezas', 'pieza')) / 5) * 5;
/** Hasta qué grado de pieza te venden ahora, y lo que falta para el siguiente: {g, next, left, done, all: [[grado, torneos]]}. */
export function gradeNow(C) { const n = C.tours?.[C.cat] || 0, g = gradeAt(C.cat, n), i = RISE[C.cat].indexOf(g) + 1; return { g, done: n, next: RISE[C.cat][i] || 0, left: i < NEED.length ? NEED[i] - n : 0, all: RISE[C.cat].map((v, k) => [v, NEED[k]]) }; }
/** Una frase con el grado que te venden y cuándo llega el siguiente. */
export const gradeText = C => { const q = gradeNow(C), soon = C.model ? Math.min(...ALL_PARTS.filter(p => fits(C.model, p)).map(p => partNeed(C.cat, p)).filter(n => n > q.done)) - q.done : Infinity; return `Te venden piezas hasta grado ${q.g}, ${GRADES[q.g].toLowerCase()}. ${soon < Infinity ? soon === 1 ? 'Al terminar el próximo torneo llegan más.' : `Llegan más al terminar ${soon} torneos.` : nextCat(C.cat) ? `Las de grado ${q.g + 1}, ${GRADES[q.g + 1].toLowerCase()}, en ${nextCat(C.cat).name}.` : 'No hay más.'}`; };
const ALL_PARTS = Object.keys(COST), fits = (id, p) => PARTS.ROWS.some(([s]) => PARTS.choices(id, undefined, s).list.includes(p));
/** Torneos que pide cada pieza en una categoría. */
export const NEEDS = cls => Object.fromEntries(ALL_PARTS.map(p => [p, partNeed(cls, p)]));
/** Las piezas que te empiezan a vender al terminar tu torneo número `n` en la categoría y que admite tu coche, por su nombre. */
export const arrivals = (C, n) => ALL_PARTS.filter(p => partNeed(C.cat, p) === n && n > 0 && fits(C.model, p) && !lockOf({ cat: C.cat, tours: { [C.cat]: n } }, C.model, p)).map(p => COMPONENTS[p].name);
/** Por qué no te venden una pieza, o '' si te la venden. Lo que ya es tuyo se puede montar siempre. */
export function lockOf(C, id, key) {
  const g = gradeOf(key); if (C.free || !C.cat) return ''; const n = partNeed(C.cat, key), left = n - gradeNow(C).done; if (n >= 0 && left <= 0 || C.owned?.[id]?.includes(key) || C.sets?.[id]?.L.some(q => q.t === key)) return '';
  if (n < 0) return `Grado ${g}, ${GRADES[g]}: no se permite en ${catOf(C.cat).name}. Se vende a partir de ${CLASSES.find(c => needFor(c.id, g) >= 0).name}`; return `Grado ${g}, ${GRADES[g]}: ${left === 1 ? 'te lo venden cuando termines un torneo más' : `te lo venden cuando termines ${left} torneos más`}`;
}
/** Licencia que hay que comprar para poder subir a cada categoría. Es para siempre. */
export const LICENSE = { T: 12000, X: 45000 };
// ---------- potencia ----------
export const powerOf = (id, build) => Math.round(engineSpec(CARS[id], partSet(partIds(CARS[id], build))).hp);
/** Piezas que admite un hueco sin pasar del límite del motor, y las que se quedan fuera por él. */
export function fitting(id, build, slot) {
  const c = PARTS.choices(id, build, slot), over = c.list.filter(p => p !== c.now && (b => powerOf(id, b) > limitOf(id, b))(PARTS.withPart(id, build, slot, p))); return { ...c, list: c.list.filter(p => !over.includes(p)), over };
}
/** CV a los que puede llegar un coche en una partida: en Élite, lo que den las piezas (o su tope, si lo tiene); por debajo, lo que aguanta su motor tal como lo lleva ese montaje. */
export const roomOf = (C, id, build) => C.cat === 'X' ? topOf(id) : limitOf(id, build);
/** Montaje guardado que se ajusta al límite: si no cabe, vuelve a la serie. */
const legal = (id, b, cat) => { const q = PARTS.cleanBuild(id, b); return q && powerOf(id, q) > roomOf({ cat }, id, q) ? undefined : q; };

// ---------- partida ----------
export const arcadeIn = C => C.drive === 'arcade';
export const LEVEL_IDS = ['easy', 'normal', 'hard', 'elite'], newCareer = () => ({ lim: '100-250', stat: NUM.newStat(), form: VAL.newForm(), yr: YEAR, length: 'corta', resets: 0, level: null, fix: false, tuto: newTuto(), money: START, model: null, owned: {}, builds: {}, colors: {}, looks: {}, cups: {}, races: 0, wins: 0, pilot: null, season: 1, week: 0, acts: ACTS, ran: [], prep: TAR.newPrep(), fame: 0, buzz: 0, talk: FAMA.newTalk(), deals: [], livery: '', offers: [], brands: {}, pts: [], tours: { P: 0, T: 0, X: 0 }, best: 0, cat: 'P', lic: [], end: null, world: null, numAt: 0, drive: 'real', care: {}, box: { lv: 0, p: {} }, sets: {}, dmg: {}, paid: {}, foe: null, rub: {}, abajo: [], laps: {}, tempo: 0, team: TEAM.newTeam(), staff: STAFF.newStaff(), mail: MAIL.newMail(), ads: {}, owed: 0, prize: null, gift: {}, phone: PHONE.newPhone(), club: CLUB.newClub(), esc: null });
/** Partidas de cuando el año tenía 48 semanas: cada fecha pasa a la que le toca en el de 52. */
function modern(raw) {
  if (raw.yr === YEAR) return raw; let R; try { R = structuredClone(raw); } catch { return raw; } const L = v => Array.isArray(v) ? v.filter(Array.isArray) : [], go = v => L(v).forEach(q => { q[0] = from48(q[0]); }); if (Number.isFinite(R.week)) R.week = from48(R.week % 48); go(R.pts); if (R.end) R.end.abs = from48(R.end.abs); if (R.foe) R.foe.since = from48(R.foe.since); if (Array.isArray(R.ran)) R.ran = R.ran.map(k => typeof k === 'string' ? k.replace(/^([skdq])(\d+)/, (_, a, w) => a + from48(+w)) : k);
  const W = R.world; if (W && typeof W === 'object') { W.done = from48(W.done); W.asc = from48(W.asc); for (const p of Array.isArray(W.ps) ? W.ps : []) go(p?.r); for (const q of Array.isArray(W.news) ? W.news : []) if (q) q.w = from48(q.w); go(W.h?.g); go(W.h?.r); } return R;
}
/** Lo comprado antes de medir los coches y que no encaja se quita, y se devuelve lo que costó. */
const refund = (C, id) => { C.owned[id] = C.owned[id].filter(p => { const [s, q] = p.split(':'); if (!q || fitsCar(id, s, q)) return true; C.money += option(s, q).price; return false; }); };
export function cleanCareer(raw, length) {
  const C = newCareer(); if (!raw || typeof raw !== 'object') return C; raw = modern(raw); C.length = careerLength(raw.length || length); C.resets = cleanResets(raw.resets); C.level = LEVEL_IDS.includes(raw.level) ? raw.level : null; /* sin elegir, como antes: la de las opciones */ C.fix = !!C.level && raw.fix === true; C.tuto = cleanTuto(raw.tuto); const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(1e9, Math.round(v)) : d; C.money = n(raw.money, START); C.races = n(raw.races); C.stat = NUM.cleanStat(raw.stat, TRACKS); C.form = VAL.cleanForm(raw.form); C.wins = n(raw.wins); C.tempo = raw.tempo > .6 && raw.tempo < 1.7 ? raw.tempo : 0;
  C.drive = cleanDrive(raw.drive); C.pilot = cleanPilot(raw.pilot); C.team = TEAM.cleanTeam(raw.team); C.staff = STAFF.clean(raw.staff); C.mail = MAIL.clean(raw.mail); C.season = n(raw.season, 1) || 1; C.week = n(raw.week) % YEAR; C.acts = Math.min(ACTS, n(raw.acts, ACTS)); C.prep = TAR.cleanPrep(raw.prep); C.fame = Number.isFinite(raw.fame) ? +Math.max(0, Math.min(100, raw.fame)).toFixed(1) : 0; C.buzz = Number.isFinite(raw.buzz) ? Math.max(0, Math.min(6, raw.buzz)) : 0; C.talk = FAMA.cleanTalk(raw.talk); C.ran = (Array.isArray(raw.ran) ? raw.ran : []).filter(k => CUPS[k] || /^(gp|tt|[st]\d+-\d|[ckdq]\d+)$/.test(k));
  for (const id in SHOP) if (Array.isArray(raw.owned?.[id])) {
    C.owned[id] = [...new Set(raw.owned[id].filter(p => typeof p === 'string' && (COST[p] || SLOTS.some(s => LOOK[s].list.some(q => p === `${s}:${q.id}`)))))]; const b = legal(id, raw.builds?.[id], raw.cat), l = cleanLook(fitLook(id, cleanLook(raw.looks?.[id]))); refund(C, id); if (b) C.builds[id] = b; if (l) C.looks[id] = l; if (/^#[0-9a-f]{6}$/i.test(raw.colors?.[id])) C.colors[id] = raw.colors[id];
  }
  for (const t in raw.laps || {}) if (TRACKS[t] && raw.laps[t] > 10 && raw.laps[t] < 2000) C.laps[t] = +(+raw.laps[t]).toFixed(3); C.best = n(raw.best); C.care = CARE.cleanCare(raw.care, C.owned); BOX.clean(C, raw); SELL.clean(C, raw); C.prize = PRIZE.clean(raw, absOf(C)); C.gift = PRIZE.cleanGift(raw, C.owned); C.owed = n(raw.owed); for (const id in C.owned) if (n(raw.paid?.[id])) C.paid[id] = Math.min(n(raw.paid[id]), carPrice(id));
  C.model = C.owned[raw.model] ? raw.model : Object.keys(C.owned)[0] || null; const known = !!catOf(raw.cat); C.cat = known ? raw.cat : C.model ? classOf(powerOf(C.model, C.builds[C.model])).id : 'P'; // una partida de antes de las licencias entra en la categoría de su coche
  C.lic = ['T', 'X'].filter(k => raw.lic?.includes?.(k) || C.cat === k || C.cat === 'X'); C.abajo = (Array.isArray(raw.abajo) ? raw.abajo : []).filter(v => Number.isInteger(v) && v >= 0).slice(-200); C.pts = (Array.isArray(raw.pts) ? raw.pts : []).filter(q => Array.isArray(q) && n(q[0]) === q[0] && n(q[1]) === q[1]).slice(-60).map(q => known ? [q[0], q[1], catOf(q[2]) ? q[2] : C.cat, Math.min(15, n(q[3], 8)), Math.min(12, n(q[4])), n(q[5], -1)] : [q[0], Math.round(q[1] * .4), C.cat, 8, 0]); for (const { id } of CLASSES) C.tours[id] = raw.tours ? n(raw.tours[id]) : C.pts.filter(q => q[2] === id).length; /* las de antes de los grados cuentan los torneos de su último año */
  const e = raw.end; C.end = e && catOf(e.cls) && n(e.place) ? { abs: n(e.abs), cls: e.cls, place: Math.min(25, n(e.place)), up: !!e.up, down: !!e.down } : null; if (C.pilot) { C.world = M.cleanWorld(raw.world, absOf(C), arcadeIn(C), C.laps, C.cat); if (C.level) M.setLevel(C.world, C.level); C.world.mine = C.pilot.num; C.numAt = n(raw.numAt); DOR.deal(C.world); C.foe = FOE.cleanFoe(raw.foe, absOf(C)); if (!C.world.ps.some(p => p.i === C.foe?.i)) C.foe = null; C.rub = FOE.cleanRub(raw.rub, C.world); C.phone = PHONE.clean(raw.phone); } const old = { E: 'P', D: 'T', C: 'T', B: 'X', A: 'X' };
  for (const c in CUPS) for (const { id } of CLASSES) { const k = c + id, v = raw.cups?.[k] ?? raw.cups?.[c + Object.keys(old).find(q => old[q] === id)]; if (Number.isInteger(v) && v > 0 && v <= 15) C.cups[k] = v; } SPON.clean(C, raw); CLUB.clean(C, raw.club); ESC.limpia(C, raw); if (raw.lim !== C.lim && C.pilot && C.cat === 'P') lend(C); return C;
}
/** Partida de Amateur de cuando el tope eran 130 CV: si ninguno de sus coches cabe en el de ahora, la organización le regala uno que sí, y conserva los suyos. */
function lend(C) {
  const L = Object.keys(C.owned), max = catOf('P').max; if (!L.length || L.some(id => powerOf(id) <= max)) return; const id = realOn() ? 'ibiza' : 'arashi';
  C.owned[id] = []; C.colors[id] = '#d9dde0'; C.model = id; BOX.setsOf(C, id); if (C.pilot.num) C.looks[id] = { ...stockLook(), num: C.pilot.num };
  M.report(C.world, absOf(C), 'tu', `Amateur pasa a ${max} CV y te llevas un coche`, `Ninguno de los tuyos cabía en el nuevo límite. La organización te regala un ${CARS[id].name} para que sigas corriendo; los demás siguen en tu garaje.`, 'car');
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
/** El aspecto de serie, con tu número. */
export const plainLook = C => ({ ...stockLook(), ...(C.pilot?.num ? { num: C.pilot.num } : {}) });
export function buyCar(C, id, color) { const p = carPrice(id); if (C.owned[id] || p > C.money) return false; C.money -= p; C.paid[id] = p; C.owned[id] = []; C.colors[id] = color; C.model = id; BOX.setsOf(C, id); if (C.pilot?.num) C.looks[id] = { ...stockLook(), num: C.pilot.num }; return true; }
/** Lo que dan ahora por un coche (ventas.js). */
export const resale = (C, id) => SELL.valueOf(C, id).total;
/** Vende un coche. `price`: lo que paga un particular; sin él, lo que da el concesionario. `last`: deja vender el único que queda, para pagar deudas. */
export function sellCar(C, id, { price, last } = {}) { if (!C.owned[id] || garage(C).length < 2 && !last) return false; C.money += price ?? resale(C, id); for (const k of ['owned', 'builds', 'colors', 'looks', 'care', 'paid', 'ads', 'gift']) delete C[k][id]; BOX.drop(C, id); if (C.model === id) C.model = garage(C)[0] || null; if (garage(C).length < 2) C.ads = {}; return true; }

// ---------- piloto ----------
export const ORIGINS = {
  karting: ['Karting', 'Da clases en la escuela de karts donde empezó: puede hacerlo todas las semanas y le pagan el doble.'], taller: ['Mecánico', 'Trabajar en el taller le da un 50 % más de dinero.'],
  redes: ['Famoso en redes', 'Empieza con 30 de fama, lo que otros tardan un año en ganar: los patrocinadores pagan más desde el principio.'], ahorros: ['Ahorrador', 'Empieza con 1.500 € más.'],
};
export const AGES = [18, 45];
/** Solo letras, espacios, guion y apóstrofo: lo que escribe el jugador acaba en las tablas. */
export const cleanName = v => String(v ?? '').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 18);
export function cleanPilot(p) { const first = cleanName(p?.first).trim(), last = cleanName(p?.last).trim(), int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d; return first && last ? { first, last, nat: NATIONS.includes(p.nat) ? p.nat : 'es', age: Math.max(AGES[0], int(p.age, 1, 99, 20)), num: int(p.num, 0, DOR.LAST, 0), from: ORIGINS[p.from] ? p.from : 'karting', ...(g => g && { garb: g })(cleanGarb(p.garb)) } : null; }
/** Piloto de partida para la pantalla de creación. */
export function draftPilot(nat, rnd = Math.random) { const pick = L => L[Math.floor(rnd() * L.length)]; const first = pick(firstNames(nat)); return { first, last: pick(lastNames(nat)), nat, age: 20, from: 'karting', team: TEAM.newTeam(), garb: { sex: womanName(first) ? 'm' : 'h' } }; }
/** Un nombre de ese país que cuadre con hombre o mujer. */
export function nameFor(nat, sex, not = '') { const L = firstNames(nat).filter(n => womanName(n) === (sex === 'm')), K = L.filter(n => n !== not); return (K.length ? K : L.length ? L : firstNames(nat))[Math.floor(Math.random() * (K.length || L.length || firstNames(nat).length))]; }
/** Ficha al piloto y fija para siempre la conducción, `raw.drive`, y lo que duran las carreras, `raw.length`. Una partida anterior a los pilotos conserva dinero y coches, y no vuelve a cobrar la ayuda inicial. */
export function signPilot(C, raw, seed) { const p = cleanPilot(raw); if (!p || C.pilot) return false; const fresh = !C.races && !garage(C).length; C.pilot = p; if (p.from === 'redes') C.fame = Math.max(C.fame, 30); if (p.from === 'ahorros' && fresh) C.money += 1500; C.drive = cleanDrive(raw.drive); C.length = careerLength(raw.length); C.resets = cleanResets(raw.resets); C.level = LEVEL_IDS.includes(raw.level) ? raw.level : null; C.fix = !!C.level && raw.fix === true; C.tuto = newTuto(raw.tuto === true); C.team = TEAM.cleanTeam(raw.team); C.world = M.newWorld(seed, absOf(C), arcadeIn(C), C.level || undefined); C.world.mine = p.num; if (raw.num !== undefined) C.numAt = C.season; /* sin número, se elige nada más entrar */ DOR.deal(C.world); ESC.estrena(C); MAIL.welcome(C); CLUB.start(C); return true; }

// ---------- calendario: se pasa semana a semana y en cada una caben unas pocas acciones ----------
export const ACTS = 3, RACING = 2, SINGLE = 1; // acciones por semana y las que gastan un torneo y una carrera suelta
export { MONTHS, dateOf, daysText, monthSize, monthStart, shortDays, weekText } from './calendario.js';
/** Semanas que faltan para el día de cobro del equipo: la primera de cada mes. */
export const payDay = C => { const d = dateOf(C.week); return CAL.monthSize(d.m) - d.i; };
/** Las pruebas de esta semana que no están en el calendario del mundo: retos, copas y la del coche de premio. Las que no corras se disputan sin ti al pasar la semana. */
function restOfWeek(C) { const of = (k, q, c, n) => ({ id: q.id, k, name: q.name, c, n, lim: q.lim, rounds: q.rounds, ...(q.bet ? { bet: true } : {}), ...(q.kind === 'duelo' && C.foe ? { foe: C.foe.i } : {}), ...(q.premio ? { premio: { id: q.premio.id, t: q.premio.t } } : {}) }); return [...prizes(C).map(q => of('premio', q, C.cat)), ...challenges(C).map(q => of('reto', q, M.clubClass(q.lim), q.n)), ...Object.values(CUPS).filter(q => runs(q, C.week)).map(q => of('copa', cupNow({ ...C, ran: [] }, q), C.cat))]; }
/** Pasa a la semana siguiente: cobran los contratos, caducan los que acaban y vuelven las acciones. */
export function nextWeek(C) {
  const mood = Object.fromEntries(C.deals.map(d => [d.name, d.sat])), cat = C.cat, was = C.world ? myRank(C).pos : 0; let general = null; if (C.world) { const me = { ...meIn(C), pr: level0(C).pr }; M.live(C.world, absOf(C), false, me, restOfWeek(C)); general = entrega(C); if (me.fell) demote(C, me.fell, 0); M.sitio(C.world, C.cat, absOf(C) + 1); DOR.deal(C.world, C.season); FOE.week(C, absOf(C), standing(C)); C.pts = C.pts.filter(q => q[0] >= absOf(C) + 1 - YEAR); }
  CARE.age(C); const raced = C.ran.length > 0, S = SPON.week(C, !!C.world && !!event(C) && !C.ran.includes('gp')), out = { pay: S.pay, ended: S.ended, deals: S.log, season: false, general }; C.money += S.pay; out.esc = C.esc ? ESC.semana(C) : []; C.ran = []; C.acts = ACTS; C.prep.did = []; FAMA.week(C, raced);
  if (C.world && dateOf(absOf(C)).m !== dateOf(absOf(C) + 1).m) { const abs = absOf(C); M.HUM.mercado(C.world, abs, STAFF.market(C).map(q => ({ ...q, no: (C.staff.no[q.id] || 0) > abs })), (p, k, t, x, v) => M.report(C.world, abs, k, t, x, 'car', p.i)); } // quien no ha firmado contigo se va con otro
  if (++C.week >= YEAR) { C.week = 0; C.season++; out.season = true; if (C.pilot) C.pilot.age = Math.min(99, C.pilot.age + 1); if (C.world) DOR.shuffle(C.world, C.season); } SPON.renew(C); if (C.esc) ESC.llega(C); if (C.world) { const lv = STAFF.skill(C, 'prensa'); if (lv > 2 && !C.offers.length && C.deals.length < SPON.capOf(C) && absOf(C) % (6 - lv) === 0) C.offers = SPON.pitch(C).slice(0, lv - 2); const s = STAFF.week(C); out.staff = s.paid; out.gone = s.gone; if (STAFF.skill(C, 'ojeador') > 2) C.prep.scout = nextEvent(C).abs; if (cat !== C.cat) MAIL.season(C, false, catOf(C.cat).name); MAIL.welcome(C); MAIL.week(C, out, mood); SELL.week(C); PRIZE.week(C); STAFF.runAuto(C); out.wk = C.world.wk; out.pos = [was, myRank(C).pos]; NUM.week(C.stat, absOf(C), myRank(C), C.cat); out.moved = cat !== C.cat; FAMA.press(C, absOf(C), cat !== C.cat ? { kinds: ['baja'], odds: .8 } : { odds: absOf(C) - C.talk.at > 2 ? .2 : 0 }); const club = CLUB.week(C, out.season); Object.assign(out, club); PRESS.week(C); PHONE.week(C); } return out;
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
  for (const [slot] of PARTS.ROWS) if (now[slot] !== next[slot]) items.push({ key: next[slot], name: COMPONENTS[next[slot]].name, price: slot === 'tyres' ? BOX.bestSet(C, id, next[slot]) >= 0 ? 0 : priceOf(C, next[slot]) : next[slot] === stock[slot] || own.includes(next[slot]) ? 0 : priceOf(C, next[slot]), own: slot === 'tyres' ? BOX.bestSet(C, id, next[slot]) >= 0 : own.includes(next[slot]) });
  for (const s of SLOTS) if (L0[s] !== L1[s]) { const q = option(s, L1[s]), key = `${s}:${q.id}`; items.push({ key, name: `${LOOK[s].name}: ${q.name[0].toLowerCase() + q.name.slice(1)}`, price: own.includes(key) ? 0 : q.price, own: own.includes(key) }); }
  if (draft.color && draft.color !== C.colors[id]) items.push({ key: '', name: 'Pintura', price: PAINT }); if (L0.num !== L1.num && L1.num) items.push({ key: '', name: `Dorsal ${L1.num}`, price: NUMBER });
  const free = JSON.stringify([C.builds[id]?.settings || {}, L0.num, TONES.map(k => L0[k])]) !== JSON.stringify([draft.build?.settings || {}, L1.num, TONES.map(k => L1[k])]); const off = TAR.valeOff(C, items); if (off) items.push({ key: '', name: 'Vale de la tienda', price: -off, vale: true }); return { items, total: items.reduce((n, q) => n + q.price, 0), changed: items.length > 0 || free, lock: SLOTS.some(s => !fitsCar(id, s, L1[s])) ? 'Lleva una pieza que no encaja en este coche' : tocaSuelo({ look: L0, build: C.builds[id] }, { id, look: L1, build: draft.build }) || items.map(q => q.price > 0 ? lockOf(C, id, q.key) : '').find(Boolean) || '' };
}
export function pay(C, id, draft) {
  const b = bill(C, id, draft); if (!b.changed || b.lock || b.total > C.money || powerOf(id, draft.build) > roomOf(C, id, draft.build)) return false; C.money -= b.total; if (b.items.some(q => q.vale)) C.prep.vale = 0; for (const q of b.items) if (COMPONENTS[q.key]?.slot === 'tyres') BOX.swapTo(C, id, q.key); else if (q.key && q.price && !C.owned[id].includes(q.key)) C.owned[id].push(q.key);
  const build = PARTS.cleanBuild(id, draft.build), look = cleanLook(draft.look); if (build) C.builds[id] = build; else delete C.builds[id]; if (C.livery && (look?.wrap || 'nada') !== (C.looks[id]?.wrap || 'nada')) C.livery = ''; /* si te pones un vinilo tuyo, se quita el del patrocinador */ if (look) C.looks[id] = look; else delete C.looks[id]; if (draft.color) C.colors[id] = draft.color; return true;
}

// ---------- copas ----------
const on = (track, weather = 'despejado') => ({ track, weather });
/** Premios en euros por puesto: `race`, cada carrera; `final`, la general. `weeks`: semanas del mes en que se corre. No puntúan. */
export const CUPS = {
  aragon: { id: 'aragon', name: 'Copa de Aragón', the: 'la Copa de Aragón', short: 'Aragón', place: 'Aragón, España', country: 'ES', region: 'Aragón', weeks: [1, 3], rounds: [on('zaragoza'), on('alcaniz'), on('riglos')], race: [175, 125, 95, 75, 55, 45, 35, 30, 25, 20, 15, 10], final: [480, 320, 220, 140, 90, 60, 45, 30, 20, 10] },
  ciudades: { id: 'ciudades', name: 'Copa de las Ciudades', the: 'la Copa de las Ciudades', short: 'Ciudades', place: 'Barcelona, Lisboa y Nápoles', country: 'ES', region: 'Cataluña', city: true, weeks: [0, 2], rounds: [on('urbbarcelona'), on('urblisboa'), on('urbnapoles')], race: [330, 240, 180, 135, 105, 80, 65, 50, 40, 30, 25, 20], final: [620, 420, 290, 190, 125, 85, 60, 40, 30, 20] },
  nocturna: { id: 'nocturna', name: 'Copa Nocturna', the: 'la Copa Nocturna', short: 'Nocturna', place: 'Dubái, Tokio y Nueva York', country: 'US', region: '', city: true, weeks: [1, 3], rounds: [on('urbdubai'), on('urbtokio'), on('urbnuevayork')], race: [360, 260, 195, 145, 110, 85, 70, 55, 45, 35, 25, 20], final: [760, 510, 350, 225, 145, 95, 70, 45, 30, 20] },
  toscana: { id: 'toscana', name: 'Trofeo de la Toscana', the: 'el Trofeo de la Toscana', short: 'Toscana', place: 'Toscana, Italia', country: 'IT', region: 'Toscana', weeks: [0, 1, 2, 3], rounds: [on('autodromo'), on('costa')], race: [210, 155, 115, 90, 70, 55, 45, 35, 30, 25, 20, 15], final: [340, 230, 160, 100, 70, 50, 35, 25, 20, 10] },
};
export const cupsIn = country => Object.values(CUPS).filter(c => c.country === country), runs = (cup, week) => { const { i } = dateOf(week); return cup.weeks.includes(i) || i === 4 && cup.weeks.includes(0); }; // la quinta semana de un mes largo cuenta como la primera
/** Lo que dice tu equipo de unas carreras. `week`: semana del año en que se corren. */
export const advice = (C, rounds, week = C.week) => TEAM.advice(C, rounds, week, C.model && C.owned[C.model] ? fitting(C.model, C.builds[C.model], 'tyres').list.filter(t => !lockOf(C, C.model, t)) : []);
/** Una copa con el tiempo que hará la próxima vez que se corra: las copas no tienen puesto el clima, sale de la época del año. */
export function cupNow(C, cup) { let i = C.ran.includes(cup.id) ? 1 : 0; while (!runs(cup, C.week + i)) i++; const abs = absOf(C) + i, r = M.seq(abs * 7919 + cup.id.length * 131 + cup.id.charCodeAt(0)); return { ...cup, rounds: cup.rounds.map(q => on(q.track, skyOf(q.track, abs, C.cat, r()))) }; }
/** Primera semana, desde esta, en que se puede correr un torneo que no se haya corrido ya. */
export function nextDate(C, cup) { if (cup.weekly) return C.week; for (let i = C.ran.includes(cup.id) ? 1 : 0; ; i++) if (runs(cup, C.week + i)) return (C.week + i) % YEAR; }
/** El coche con el que corres pasa de los CV de tu categoría. */
export const over = (C, id = C.model) => !!id && powerOf(id, C.builds[id]) > catOf(C.cat).max;
/** Si un coche tuyo entra, tal como está, en una prueba con limitación (limites.js). */
export const admits = (C, q, id = C.model) => !q.lim || !M.RULE.misfit(q.lim, id, powerOf(id, C.builds[id]));
/** Por qué no se puede correr ahora una copa: '' si se puede, 'corrido', 'fecha' o 'acciones'; en los torneos de la semana, también 'coche' o 'limite'. */
export const blocked = (C, cup) => C.ran.includes(cup.id) ? 'corrido' : !cup.weekly && !runs(cup, C.week) ? 'fecha' : C.acts < RACING ? 'acciones' : !cup.lim ? '' : !C.model ? 'coche' : admits(C, cup) ? '' : 'limite';
/** `stake`: lo que se pone encima de la mesa en una carrera con apuesta; se paga al salir. */
export function enterCup(C, cup, stake = 0) { if (cup.loose ? looseBlocked(C, cup) : blocked(C, cup)) return false; if (cup.bet) { if (!stakes(C).includes(stake)) return false; C.money -= stake; } C.acts -= cup.loose ? SINGLE : RACING; C.ran.push(cup.id); return true; }
// ---------- clasificación y torneos puntuables ----------
/** Semana contada desde el principio de los tiempos: la que usan los puntos, que caducan al año. */
export const absOf = C => C.season * YEAR + C.week, meIn = C => ({ i: 0, d: C.pilot.num, c: C.colors[C.model], f: C.pilot.first, l: C.pilot.last, n: C.pilot.nat, a: C.pilot.age, m: C.model, k: C.cat, s: C.form.v.s || 0, g: C.form.v.g || 0, t: C.form.t, st: C.form.v.st, q: C.races, fa: C.fame, e: C.money, r: C.pts, w: C.wins, o: C.best });
/** Clasificación de una categoría (la tuya si no se dice): solo cuentan los puntos ganados en ella, y tú solo sales en la tuya. */
export const standing = (C, cls = C.cat) => M.ranking(C.world, absOf(C), meIn(C), cls), myRank = (C, cls = C.cat) => standing(C, cls).find(q => !q.p.i) || { pos: 0, pts: 0 }, myClass = C => catOf(C.cat);
/** El torneo de esta semana, si lo hay, y el siguiente que se puede correr. */
export const event = C => M.eventOf(absOf(C), C.cat), nextEvent = C => { for (let i = C.ran.includes('gp') ? 1 : 0; ; i++) { const e = M.eventOf(absOf(C) + i, C.cat); if (e) return e; } };
export const eventBlocked = C => !event(C) ? 'fecha' : C.ran.includes('gp') ? 'corrido' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : '';
/** Premios de los torneos puntuables: cada carrera y la general. */
export const TOUR = { race: [180, 140, 115, 95, 82, 72, 64, 56, 50, 44, 40, 36, 30, 30, 30], final: [500, 340, 240, 170, 130, 105, 85, 70, 55, 45, 35, 30, 25, 25, 25] };
/** Un torneo puntuable con la forma de una copa, para correrlo. */
export const TOURNAMENT = (ev, lv = 1, f = 1) => ({ id: 'gp', gp: true, lv, f, name: ev.name, the: ev.the, rounds: ev.rounds, ...TOUR });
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
export function enterEvent(C) { if (eventBlocked(C)) return null; const G = levels(C), lv = M.levelIn(G), gp = { ev: M.named(event(C), lv), cls: C.cat, G, lv, f: bolsaGp(C) }; if (C.esc) ESC.apunta(C); C.acts -= RACING; C.ran.push('gp'); C.form.q = []; return gp; }
const countryIn = ev => ev.the.replace(/^el (?:Torneo|Gran Trofeo|Gran Premio) (de la|del|de) /, (_, a) => a === 'de la' ? 'la ' : a === 'del' ? 'el ' : '').replace(/ \d+ cat$/, ''); // «Japón», sin la cat
const fullName = C => `${C.pilot.first} ${C.pilot.last}`;
/** Acaba el torneo: reparte los puntos de tu nivel, corre los demás y te paga la general. `T`: la clasificación, [{p, pts, places}], con p = 0 para ti. Devuelve lo que has ganado y cómo quedas en tu categoría y en el mundo. */
export function eventDone(C, gp, T, level) {
  const cls = gp.cls, abs = gp.ev.abs, was = M.ranking(C.world, abs - 1, meIn(C), cls).find(q => !q.p.i)?.pos || myRank(C, cls).pos, before = new Map(gp.G[gp.lv - 1].map(p => { const y = M.yearAgo(p ? p.r : C.pts, abs); return [p ? p.i : 0, y && y.cls === cls ? y.pts : null]; })), all = M.playEvent(C.world, gp.ev, gp.cls, gp.G, T), mine = all[gp.lv - 1], place = (mine.forEach(e => { e.old = before.get(e.p ? e.p.i : 0) ?? null; e.diff = e.total - (e.old || 0); }), mine.findIndex(e => !e.p) + 1), me = mine[place - 1], money = premioGp('final', place, level, gp.cls, gp.lv, gp.f), top = all[0][0]; M.BOOK.logWin(C.world.h, gp.ev.abs, gp.cls, top.p || meIn(C), top.total); if (place === 1 && gp.lv > 1) M.BOOK.logWin(C.world.h, gp.ev.abs, gp.cls, meIn(C), me.total, gp.lv); C.pts.push([absOf(C), me.total, gp.cls, place, gp.lv, me.old ?? -1]); const g0 = gradeNow(C).g; C.tours[gp.cls]++; const grade = gradeNow(C).g > g0 ? gradeNow(C).g : 0, parts = C.cat === gp.cls ? arrivals(C, C.tours[gp.cls]) : []; C.money += money; const fame = FAMA.earn(C, 'event', place, mine.length, gp.cls, gp.lv), q0 = mine.findIndex(e => e.p && e.p.i === C.foe?.i) + 1; FAMA.press(C, absOf(C), { kinds: FAMA.moods(C, place, mine.length, { foe: q0, hits: C.talk.hits }), l: countryIn(gp.ev), p: place, odds: place === 1 || C.talk.hits > 5 ? .6 : .42 }); const knocks = C.talk.hits; C.talk.hits = 0;
  { const q = mine.findIndex(e => e.p && e.p.i === C.foe?.i) + 1; if (q) FOE.speak(C, absOf(C), place < q ? 'pierde' : 'gana', countryIn(gp.ev)); else FOE.spark(C, absOf(C), standing(C), countryIn(gp.ev)); }
  const now = myRank(C, C.cat).pos, name = fullName(C), cat = catOf(gp.cls).name; C.best = Math.min(C.best || 999, now); M.report(C.world, absOf(C), 'tu', place === 1 ? `¡${name} gana ${gp.ev.the}!` : place < 4 ? `${name}, al podio en ${gp.ev.the}` : `${name} acaba ${place}.º en ${gp.ev.the}`, `${me.total} puntos${me.old != null ? `, ${me.diff < 0 ? `${-me.diff} menos que` : me.diff ? `${me.diff} más que` : 'los mismos que'} el año pasado` : ''}. ${now < was ? `Sube del ${was}.º al ${now}.º de ${cat}.` : now > was ? `Baja al ${now}.º de ${cat}.` : `Sigue ${now}.º de ${cat}.`}`, 'tu');
  const form = VAL.judge(C.form, abs, C.pilot.age, C.prep.aim?.k), taught = TAR.lesson(C, form); if (form) { form.lesson = taught; delete form.raw; } const deals = SPON.eventDone(C, place, me.total, mine.length); STAFF.eventDone(C, place, mine.length); MAIL.eventDone(C, place, gp.ev.the, me.total); MAIL.tiron(C, tiron(C)); PHONE.eventDone(C, place, mine, knocks); const rueda = CLUB.eventDone(C, place, mine, knocks, countryIn(gp.ev), M.named(gp.ev, gp.lv).name);
  return { form, deals, rueda, grade, parts, fame, place, old: me.old, diff: me.diff, races: me.pts, extra: me.extra, pts: me.total, money, from: was, to: now, table: mine };
}
// ---------- récords de los circuitos ----------
export const recordOf = (C, track, cls = C.cat) => M.recordOf(C.world?.rec, track, cls, arcadeIn(C), C.world?.lv);
/** Apunta las vueltas de una carrera, [{p, t}] con p = 0 para ti, y cuenta en las noticias si cae el récord. */
export function setLaps(C, track, L, cls = C.cat) { const b = L.filter(q => q.t > 0).sort((x, y) => x.t - y.t)[0]; if (!b || !C.world) return false; const p = b.p || meIn(C); if (!M.setRecord(C.world.rec, track, cls, M.holder(p, b.t), arcadeIn(C), C.world.lv)) return false; M.BOOK.logRecord(C.world.h, absOf(C), track, cls, p, b.t); const N = C.world.news, k = N.findIndex(q => q.k === 'rec' && q.w === absOf(C) && q.img === 'pista:' + track); if (k >= 0) N.splice(k, 1); M.report(C.world, absOf(C), 'rec', `${M.nameOf(p)} bate el récord de ${M.placeOf(track)}`, `${M.clock(b.t)} con su ${CARS[p.m].name}, en ${catOf(cls).name}.`, 'pista:' + track, p.i || undefined); return true; }
// ---------- licencias y fase de ascenso ----------
/** Lo que dan por devolver una licencia: la mitad. Solo se vende si no hay para pagar, y primero la más alta. */
export const licenseValue = k => LICENSE[k] / 2, topLicense = C => { const k = ['X', 'T'].find(k => C.lic.includes(k)); return k ? { id: k, v: licenseValue(k), down: C.cat === k } : null; };
/** Vende la licencia más alta. Si es la de tu categoría, bajas a la anterior. */
export function sellLicense(C) { const q = topLicense(C); if (!q) return false; C.money += q.v; C.lic = C.lic.filter(k => k !== q.id); if (q.down) { const from = catOf(q.id).name, to = prevCat(q.id); if (C.esc) ESC.despide(C, 'Sin licencia no hay carreras', `Has vendido la licencia de ${from} y aquí corremos en esa categoría, así que tu contrato se acaba. Cuando vuelvas, llámame.`); C.cat = to.id; C.best = 0; C.end = null; FAMA.gain(C, FAMA.FAME.down); M.report(C.world, absOf(C), 'tu', `${fullName(C)} vende su licencia de ${from}`, `Necesitaba el dinero para pagar a su equipo. Vuelve a correr en ${to.name}.`, 'tu'); M.sitio(C.world, C.cat, absOf(C)); } return true; }
export function buyLicense(C, k) { const p = LICENSE[k]; if (!p || C.lic.includes(k) || p > C.money || nextCat(C.cat)?.id !== k) return false; C.money -= p; C.lic.push(k); return true; }
/** Semana en que se corre la próxima fase de ascenso. */
export const finalWeek = C => absOf(C) - C.week + YEAR - 1;
/** Cómo vas para subir: {next, pos, pts, cut, gap, inside, lic, price, abs, ev}. `gap`: lo que te falta para entrar entre los 24, o lo que le sacas al 25.º. Nada si ya estás arriba del todo. */
export function climb(C) { const next = nextCat(C.cat); if (!next) return null; const R = standing(C, C.cat), me = R.find(q => !q.p.i), inside = me.pos <= M.CUT && me.pts > 0, rival = R[inside ? M.CUT : M.CUT - 1]; return { next, pos: me.pos, pts: me.pts, cut: M.CUT, inside, gap: rival ? Math.abs(rival.pts - me.pts) : 0, lic: C.lic.includes(next.id), price: LICENSE[next.id], abs: finalWeek(C), ev: M.trialOf(finalWeek(C), C.cat) }; }
/** Cómo vas para no bajar, en Turismos y en Élite: {to, pos, inside, from, gap, abs, ev}. `inside`: estás entre los que se lo juegan; `from`: el puesto en que empieza la zona; `gap`: lo que te falta para salir o lo que le sacas al primero de ella. Nada en Amateur. */
export function danger(C) { const to = prevCat(C.cat); if (!to) return null; const R = standing(C, C.cat), me = R.find(q => !q.p.i), from = Math.max(R.length - M.CUT, nextCat(C.cat) ? M.CUT : 0) + 1, inside = me.pos >= from || !!nextCat(C.cat) && !me.pts, edge = R[inside ? from - 2 : from - 1]; return { to, pos: me.pos, pts: me.pts, from, inside, gap: edge ? Math.abs(edge.pts - me.pts) : 0, abs: finalWeek(C), ev: M.trialOf(finalWeek(C), C.cat, true) }; }
/** Por qué no se puede correr la fase que te toca, la de ascenso o la de descenso: '' si se puede. */
export function trialBlocked(C) { const q = climb(C), z = danger(C); if (z?.inside) return absOf(C) !== z.abs ? 'fecha' : C.ran.includes('tt') ? 'corrido' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : ''; return !q ? 'cima' : absOf(C) !== q.abs ? 'fecha' : C.ran.includes('tt') ? 'corrido' : !q.inside ? 'puesto' : !q.lic ? 'licencia' : C.acts < RACING ? 'acciones' : !C.model ? 'coche' : over(C) ? 'limite' : ''; }
/** Empieza la fase: {ev, cls, down, rivals: [{p, times}], mine: []}. */
/** Tiempos de los rivales en la clasificación de esta carrera. `F`: la parrilla, [{p, pr}], sin ti. */
export const qualify = (C, F, q, round, level) => { const T = M.gridTimes(q, F.map(e => [e.p, e.pr]), level, arcadeIn(C), absOf(C) * 5 + round + q.track.length * 977); return F.map((e, i) => ({ p: e.p, times: [T[i]] })); };
/** Tu vuelta según el papel: con tu coche y la habilidad `s` (sin ella, la media de los que corren). */
function paper(C, F, pr, q, round, level, s = F.reduce((n, e) => n + M.levelOf(e.p), 0) / (F.length || 1)) { const me = { ...meIn(C), s, g: s, q: -210 * Math.log(1 - Math.min(99, s) / 100), t: 'constante' }; return M.gridTimes(q, [[me, pr]], level === 'elite' ? 'hard' : level, arcadeIn(C), absOf(C) * 5 + round + q.track.length * 977)[0]; }
const EASE = 1.002; // correrla tú tiene premio: dos milésimas por segundo
/** Parrilla cuando no corres la clasificación: los rivales, con los mismos tiempos que harían en ella, y tú, con el que te toca por tu coche y por cómo has corrido las últimas carreras (`C.tempo`); si aún no has corrido ninguna, por tu habilidad. Si has rodado en las pruebas libres y vas más rápido, cuenta esa vuelta (`lap`). `F`: los rivales, [{p, pr, slot}]; `pr`: la nota de tu coche. Devuelve [{p, slot, t}], del primero al último. */
export function autoGrid(C, F, pr, q, round, level, lap = 0) { const t = C.tempo ? paper(C, F, pr, q, round, level) * C.tempo : paper(C, F, pr, q, round, level, C.form.v.s); return [{ p: 0, slot: 0, t: +((lap ? Math.min(lap, t) : t) * EASE).toFixed(3) }, ...qualify(C, F, q, round, level).map((e, i) => ({ p: e.p, slot: F[i].slot, t: e.times[0] }))].sort((a, b) => a.t - b.t); }
/** Puesto en el que saldrías sin correr la clasificación. */
export const gridPlace = (C, F, pr, q, round, level, lap) => autoGrid(C, F, pr, q, round, level, lap).findIndex(e => !e.p) + 1;
/** Aprende tu ritmo de una carrera: lo que tu mejor vuelta se aparta de la del papel, descontando lo que se apartan los rivales de la suya. `best`: tu mejor vuelta; `F`: los rivales, con la suya en `best`. */
export function learnTempo(C, F, pr, q, round, level, best) { const T = qualify(C, F, q, round, level), R = F.map((e, i) => e.best / T[i].times[0]).filter(v => v > .5 && v < 2).sort((a, b) => a - b), v = best / paper(C, F, pr, q, round, level) / R[R.length >> 1]; if (v > .6 && v < 1.7) C.tempo = +(C.tempo ? C.tempo * .5 + v * .5 : v).toFixed(4); }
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
/** ¿Vas en cabeza de la general de una categoría? Quien la gana sube con correr la fase, quede como quede. */
export const campeonDe = (C, cls) => { const q = M.ranking(C.world, absOf(C), meIn(C), cls)[0]; return !!q && !q.p.i && q.pts > 0; };
export function trialDone(C, tt, level) { const T = M.promote(C.world, absOf(C), meIn(C), { cls: tt.cls, times: tt.mine, down: tt.down }, level), place = T.findIndex(e => !e.p) + 1, campeon = C.world.gen?.[1] === tt.cls && C.world.gen[2] === 1; if (tt.down) { const down = place > lineOf(tt), next = prevCat(tt.cls); if (down) { demote(C, tt.cls, place); M.sitio(C.world, C.cat, absOf(C)); } else { C.end = { abs: absOf(C), cls: tt.cls, place, up: false, down: false }; M.report(C.world, absOf(C), 'tu', `${fullName(C)} se salva y sigue en ${catOf(tt.cls).name}`, `${place}.º en la fase de descenso: bajaban los ${M.UP} más lentos.`, 'tu'); } return { place, up: false, down, table: T, next }; } const up = place <= M.UP || campeon, next = nextCat(tt.cls); C.end = { abs: absOf(C), cls: tt.cls, place, up, down: false }; if (up) { C.money += M.AYUDA[next.id]; C.cat = next.id; C.best = 0; M.sitio(C.world, C.cat, absOf(C)); FAMA.gain(C, FAMA.FAME.up); MAIL.season(C, true, next.name, M.AYUDA[next.id]); } FAMA.press(C, absOf(C), { kinds: up ? ['sube'] : ['medio'], l: 'la fase de ascenso', p: place, odds: up ? .9 : .3 }); M.report(C.world, absOf(C), 'tu', up ? `¡${fullName(C)} asciende a ${next.name}!` : `${fullName(C)} se queda a las puertas de ${next.name}`, up ? `${place > M.UP ? 'Ganar la general da plaza aunque la fase salga mal' : `${place}.º en la fase de ascenso`}. La temporada que viene corre con coches ${M.limitText(next).replace('hasta', 'de hasta')}.` : `${place}.º en la fase de ascenso: subían los ${M.UP} primeros. Conserva la licencia para el año que viene.`, 'tu'); return { place, up, down: false, table: T, next }; }
/** Lo que te pagan fuera de los torneos que puntúan, de .5 a 1: menos si llevas un año ganándolo todo en Amateur y no subes. */
export const tiron = C => C.world ? M.tiron(C.world, 0, C.cat, absOf(C)) : 1;
/** En Élite alcanza también a los premios de los torneos oficiales: a los tuyos y a los de los rivales. */
export const bolsaGp = C => C.cat === 'X' ? tiron(C) : 1;
/** Lo mismo para quien ya ha subido y baja a ganar las pruebas de una categoría menor: desde la séptima ganada en un año, un 6 % menos por cada una, hasta la mitad. Los rivales, cuando suben, ya no las corren. */
export const menor = (C, cup) => 'PTX'.indexOf(cup.pay || C.cat) < 'PTX'.indexOf(C.cat), abajo = C => Math.max(.5, 1 - Math.max(0, C.abajo.filter(w => w > absOf(C) - YEAR).length - 6) * .06);
const noteAbajo = (C, cup, place) => { if (place !== 1 || cup.bet || cup.gp || !menor(C, cup)) return; C.abajo = [...C.abajo.filter(w => w > absOf(C) - YEAR), absOf(C)]; MAIL.abajo(C, abajo(C)); };
const rebaja = (C, L) => { const t = tiron(C), b = abajo(C); return L.map(q => { const f = t * (menor(C, q) ? b : 1); return f === 1 ? q : { ...q, race: q.race.map(v => v * f), final: q.final.map(v => v * f) }; }); };
const CITY_PRIZE = [360, 260, 195, 145, 110, 90, 78, 68, 60, 54, 50, 46]; // una carrera urbana paga más: entre muros, cualquier fallo se paga en el taller
/** Carreras sueltas de la semana, con la misma forma que un torneo de una carrera. `cv`: los caballos que se admiten. */
export const loose = C => rebaja(C, M.looseOf(absOf(C)).map(q => ({ id: q.id, loose: true, city: q.city, name: M.looseName(q), the: q.city ? `el ${M.looseName(q)}`.replace('el Vuelta', 'la Vuelta') : `«${M.looseName(q)}»`, rounds: [on(q.track, q.weather)], cv: q.cv, lim: q.lim, pay: M.clubClass(q.lim), race: (q.city ? CITY_PRIZE : [280, 205, 155, 115, 90, 75, 65, 58, 52, 46, 42, 38]), final: [] }))); // ni el último pierde dinero por correr: con eso se paga el desgaste
/** Torneos de la semana, de tres carreras y con limitación, con la forma de una copa. No puntúan. */
export const tours = C => rebaja(C, M.toursOf(absOf(C)).map(q => { const name = q.the.replace(/^(el|la) /, ''); return { id: q.id, weekly: true, name, the: q.the, place: q.rounds.map(t => M.placeOf(t.track)).join(', ').replace(/, ([^,]*)$/, ' y $1'), rounds: q.rounds.map(t => on(t.track, t.weather)), cv: q.cv, lim: q.lim, pay: M.clubClass(q.lim), race: [190, 140, 105, 80, 65, 56, 50, 45, 41, 38, 35, 32], final: [500, 335, 230, 150, 95, 65, 48, 34, 24, 15] }; }));
/** La carrera con coche de premio de esta semana, si la hay (premios.js). */
export const prizes = C => rebaja(C, PRIZE.prizes(C));
/** Por qué no se puede correr una prueba de las que no puntúan, sea la que sea. */
export const shut = (C, q) => q.loose ? looseBlocked(C, q) : blocked(C, q);
export const looseBlocked = (C, q) => C.ran.includes(q.id) ? 'corrido' : C.acts < SINGLE ? 'acciones' : !C.model ? 'coche' : !admits(C, q) ? 'limite' : q.bet && !stakes(C).length ? 'dinero' : '';
/** Límite con el que se corre una prueba que no puntúa: el suyo o, en copas y retos, el escalón en el que cae tu coche. */
export const clubFor = (C, cup) => cup?.cv || M.clubOf(C.model ? powerOf(C.model, C.builds[C.model]) : 0);
/** Tus coches que pueden correr una prueba con ese límite. */
export const clubGarage = (C, lim) => garage(C).filter(m => admits(C, { lim: M.RULE.ruleOf(lim) }, m));
/** Los rivales de una copa, un reto o una carrera suelta: de la categoría que corresponde a esa potencia y con coches que entran en el límite. */
export const rivalsOf = (C, cup) => { const q = level0(C), n = (cup?.n || M.GRID) - 1, foe = !cup?.kind || cup.kind !== 'cuatro' ? q.foe : undefined, cv = clubFor(C, cup), cls = cup?.cv ? M.clubClass(cv) : C.cat; return M.opponents(C.world, absOf(C), cls, n, { cv: cup?.lim || cv, pos: cls !== C.cat ? 0 : cup?.premio ? Math.ceil((q.pos || 60) * .6) : q.pos, /* por un coche vienen pilotos mejores que tú */ foe, salt: cup?.kind ? cup.kind.length : 0 }); };
/** Los coches con los que vienen esos rivales: en una carrera con límite, cada uno con lo que ha podido mejorar el suyo; en copas y retos, con lo que más se parece al tuyo. */
export const buildsOf = (C, L, level, cup) => { const pr = level0(C).pr * prepOf(level), cv = clubFor(C, cup); return L.map(p => cup?.cv ? M.clubCar(p, cup.lim || cv, level) : M.matched(p, pr, C.cat, cv)); };
// ---------- retos de la semana ----------
const BETS = [100, 150, 250, 500, 1000, 1500]; export const MOST = { P: 150, T: 500, X: 1500 }; // con más, quien corre bien vivía de apostar
/** Lo que se puede apostar: según la categoría y lo que haya en la cuenta. */
export const stakes = C => BETS.filter(v => v <= MOST[C.cat] && v <= C.money);
/** Lo que cobras de una apuesta, con lo tuyo dentro. Contra uno, el doble; contra tres, todo el bote, y el segundo recupera lo suyo. La dificultad cambia la parte que ganas. */
export const winnings = (cup, stake, place, level) => place === 1 ? stake + Math.round(stake * (cup.n - 1) * HARD[level] / 10) * 10 : cup.n > 2 && place === 2 ? stake : 0;
/** Una eliminación, un duelo y una carrera de cuatro cada semana, con la forma de una carrera suelta. */
export const challenges = C => rebaja(C, M.challengesOf(absOf(C)).map(q => { const l = M.placeOf(q.track), base = { id: q.id, loose: true, kind: q.kind, cv: q.cv, lim: q.lim, pay: M.clubClass(q.lim), rounds: [on(q.track, q.weather)], race: [], final: [] }, foe = FOE.foeOf(C), T = { elim: { name: `Eliminación en ${l}`, the: `la eliminación de ${l}`, n: 12, race: [400, 300, 230, 175, 135, 105, 80, 62, 48, 38, 30, 24] }, duelo: { name: foe && foe.k === C.cat ? `Duelo con ${foe.l}` : `Duelo en ${l}`, the: `el duelo de ${l}`, bet: true, n: 2 }, cuatro: { name: `Todo al ganador en ${l}`, the: `el todo al ganador de ${l}`, bet: true, n: 4 } }[q.kind]; return { ...base, ...T }; }));
/** Se ha cambiado entre marcas reales e inventadas: cada piloto pasa al coche que tiene en el otro catálogo. Los tuyos no se tocan. */
export const switchCars = C => { if (C.world) M.recast(C.world); };
export { SPON, M as WORLD, NUM, VAL, FOE, FAMA, GRADES, gradeOf };
export const HARD = { easy: .9, normal: 1, hard: 1.1, elite: 1.2 }, RICH = { P: 1, T: 1.9, X: 3 };
/** Premio de un puesto: sube con la dificultad y con la categoría. */
export const prize = (table, place, level, cls = 'P') => Math.round((table[place - 1] || 0) * HARD[level] * RICH[cls] / 10) * 10; // no depende de lo que duren las carreras
/** En Turismos y Élite, los torneos puntuables pagan más que las pruebas de fuera, y más cuanto más alto es el nivel en que los corres. `table`: 'race' o 'final'. */
export const GP = { P: 1, T: 2, X: 4.6 }, premioGp = (table, place, level, cls, lv = 1, f = 1) => Math.round((TOUR[table][place - 1] || 0) * HARD[level] * GP[cls] * M.bolsa(lv, cls) * f / 10) * 10;
/** Lo que cobras al acabar el año por tu puesto en la general. */
export const premioGeneral = (pos, cls, level) => Math.round(M.premioGeneral(cls, pos) * HARD[level] / 10) * 10;
/** El día de la entrega: el puesto de la general se cobra una vez, en la última semana del año. Devuelve {pos, cls, v, fame, text} o null. */
function entrega(C) {
  const q = C.world?.gen; if (!q || q[0] !== absOf(C)) return null; delete C.world.gen; const [, cls, pos] = q, v = Math.round(premioGeneral(pos, cls, C.level || 'normal') * (cls === 'X' ? M.tiron(C.world, 0, 'X', absOf(C)) : 1) / 10) * 10, cat = catOf(cls).name; C.money += v; const fame = FAMA.gain(C, M.GENERAL.fa[pos - 1]), text = `${pos === 1 ? `Eres el campeón de ${cat}` : `Acabas ${pos}.º de ${cat}`}: cobras ${String(v).replace(/\B(?=(\d{3})+$)/g, '.')} € de la general.`;
  MAIL.post(C, { k: 'carrera', from: 'Federación de Automovilismo', t: pos === 1 ? `Campeón de ${cat}` : `Tu premio por acabar ${pos}.º`, x: `${text} Cobran los diez primeros de cada categoría, y el campeón de Amateur y el de Turismos tienen el ascenso seguro si corren la fase con la licencia comprada.`, go: 'c-ranking' }); return { pos, cls, v, fame, text };
}
/** Lo que paga una prueba. En las que tienen limitación manda lo que corre en ellas (`pay`: con más CV se cobra más) y no tu categoría. */
export const payOf = (cup, table, place, level, cls) => cup.gp ? premioGp(table, place, level, cls, cup.lv, cup.f) : prize(cup[table], place, level, cup.pay || cls);
/** Lo que añaden los patrocinadores por ganar una carrera: entero en los torneos que puntúan, que es donde se les ve, y un tercio en las demás. */
export const bonus = (C, place, cup) => place === 1 ? C.deals.reduce((n, d) => n + SPON.winOf(d, !cup || !!cup.gp), 0) : 0;
/** `r`: {stake, foe, hits, field}: la apuesta, el puesto de tu rival, los golpes que os habéis dado y lo cerca que han acabado los demás, [{i, place, gap, hits}]. */
export function raceDone(C, cup, place, level, cls, r = {}) { const raced = () => CLUB.raced(C, place, r); if (cup.loose) noteAbajo(C, cup, place); const e = cup.bet ? winnings(cup, r.stake || 0, place, level) : payOf(cup, 'race', place, level, cls) + (cup.premio && cup.loose && place === 1 ? PRIZE.win(C, cup) : 0); C.money += e; if (cup.gp) VAL.note(C.form, r.eye); if (r.foe) FOE.met(C, absOf(C), place, r.foe, r.hits || 0, M.placeOf(r.track || cup.rounds[0].track), !!cup.gp); if (r.field && C.world) { FOE.rub(C, place, r.field); if (!cup.gp) FOE.spark(C, absOf(C), standing(C), M.placeOf(r.track || cup.rounds[0].track)); } if (cup.loose && r.field) { const ps = new Map(C.world?.ps.map(p => [p.i, p])), T = r.field.map(e => [e.place, ps.get(e.i)]).filter(e => e[1]); noteMine(C, cup, [...T, [place, 0]].sort((a, b) => a[0] - b[0]).map(e => e[1]), r.stake); } C.races++; FAMA.earn(C, 'race', place, cup.n || 12, cls || C.cat, cup.gp ? 1 : 2); const knocks = (r.field || []).reduce((n, e) => n + (e.hits || 0), 0); if (cup.gp) C.talk.hits += knocks; else if (cup.loose) FAMA.press(C, absOf(C), { kinds: place === 1 ? ['copa'] : FAMA.moods(C, place, cup.n || 12, { foe: r.foe, hits: knocks }), l: M.placeOf(r.track || cup.rounds[0].track), p: place, odds: .16 }); if (cup.gp) { SPON.raced(C, place, r.eye, knocks); STAFF.raced(C, place); } if (place === 1) C.wins++; NUM.race(C.stat, { place, of: r.field ? r.field.length + 1 : cup.n, from: r.from, pole: r.pole, foe: r.foe, id: C.foe?.i, track: r.track || cup.rounds[0].track, abs: absOf(C) }); C.money += bonus(C, place, cup); if (cup.bet && C.world) M.report(C.world, absOf(C), 'copa', place === 1 ? `${fullName(C)} se lleva ${cup.the}` : `${fullName(C)} pierde la apuesta en ${cup.the}`, place === 1 ? `Cobra ${e} €, con los ${r.stake} € que había puesto.` : e ? `Acaba 2.º y recupera sus ${e} €.` : `Se quedan por el camino ${r.stake} €.`, 'tu'); else if (cup.loose && C.world && place < 4 && !(cup.premio && place === 1)) M.report(C.world, absOf(C), 'copa', place === 1 ? `Victoria en ${cup.the}` : `Podio en ${cup.the}`, `${C.pilot.first} ${C.pilot.last} acaba ${place}.º y se lleva ${e} €.`, 'tu'); raced(); return e; }
/** Apunta en los resultados de la semana una carrera tuya. `T`: los que la han corrido, en orden, con 0 si eres tú. */
const noteMine = (C, cup, T, stake = 0) => { if (!C.world) return; const c = cup.lim ? M.clubClass(cup.lim) : C.cat; M.noteResult(C.world, absOf(C), { id: cup.id, k: cup.premio ? 'premio' : cup.kind ? 'reto' : cup.weekly ? 'torneo' : cup.loose ? 'suelta' : 'copa', c, n: cup.name, t: cup.rounds.at(-1).track, T }); M.conmigo(C.world, absOf(C), { k: cup.kind ? 'reto' : cup.loose ? 'suelta' : 'copa', c, n: cup.rounds.length, bet: cup.bet ? stake : 0, premio: T[0] && cup.premio ? cup.premio : null }, T); };
export function cupDone(C, cup, place, level, cls = 'P', T) { if (T) noteMine(C, cup, T); if (cup.weekly) noteAbajo(C, cup, place); const e = payOf(cup, 'final', place, level, cls) + (cup.premio && place === 1 ? PRIZE.win(C, cup) : 0), k = cup.id + cls; C.money += e; FAMA.earn(C, 'cup', place, 12, cls); FAMA.press(C, absOf(C), { kinds: [place === 1 ? 'copa' : place < 4 ? 'podio' : 'medio'], l: M.placeOf(cup.rounds[0].track), p: place, odds: .3 }); if (!cup.weekly) C.cups[k] = Math.min(C.cups[k] || 9, place); if (C.world && place < 4 && !(cup.premio && place === 1)) M.report(C.world, absOf(C), 'copa', place === 1 ? `${C.pilot.first} ${C.pilot.last} gana ${cup.the}` : `Podio final en ${cup.the}`, `${place}.º en la general de ${cup.name}.`, 'tu'); return e; }
/** Si un coche de la tienda sirve para una limitación: tal como sale o, si le faltan CV, con piezas. */
export const reaches = (id, lim) => M.RULE.typeFits(lim, id) && powerOf(id) <= lim.cv && Math.max(powerOf(id), maxOf(id)) >= (lim.min || 0);
/** Coches de la tienda que pasan los filtros. */
export const FILTERS = { brand: '', cls: '', drive: '', max: 0, order: 'precio', lim: null }, PRICES = [0, 2500, 3500, 5000, 10000, 20000, 40000];
export function browse(ids, f) { const hp = id => powerOf(id); return ids.filter(id => (!f.brand || brandOf(id) === f.brand) && (!f.cls || classOf(hp(id)).id === f.cls) && (!f.drive || CARS[id].drive === f.drive) && (!f.max || carPrice(id) <= f.max) && (!f.lim || reaches(id, f.lim))).sort((a, b) => f.order === 'cv' ? hp(b) - hp(a) || carPrice(a) - carPrice(b) : carPrice(a) - carPrice(b)); }
