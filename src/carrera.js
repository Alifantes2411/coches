// Modo carrera: partida con dinero, coches comprados, precios, categorías, límites de cada motor y torneos. Sin dependencias gráficas.
import { CARS, COMPONENTS, engineSpec, partIds, partSet } from '../engine/index.ts';
import { LOOK, NUMBER, PAINT, SLOTS, cleanLook, option, stockLook, styleOf } from './aspecto.js';
import * as PARTS from './parts.js';
import { NATIONS, firstNames, lastNames } from './drivers.js';
import * as M from './mundo.js';
import { CLASSES, YEAR, classOf, classText } from './mundo.js';
export { CLASSES, YEAR, classOf, classText };
export const START = 6000; // € para empezar: da para un utilitario y algo de taller
// Precio de segunda mano de cada coche (estimado para el juego) y lo más que aguanta su motor (CV) sin cambiarlo por otro
const SHOP = {
  c3: [3200, 165, 'Citroën'], p206: [3000, 165, 'Peugeot'], fiesta: [2100, 155, 'Ford'], ibiza: [2900, 150, 'SEAT'], clio: [2400, 160, 'Renault'],
  corsa: [3900, 190, 'Opel'], polo: [2800, 150, 'Volkswagen'], punto: [3600, 195, 'Fiat'], delta: [34000, 300, 'Lancia'], mini: [8200, 240, 'MINI'],
};
export const carPrice = id => SHOP[id][0], limitOf = id => SHOP[id][1], brandOf = id => SHOP[id][2], BRANDS = Object.values(SHOP).map(s => s[2]).sort((a, b) => a.localeCompare(b, 'es'));
M.setShop(limitOf, carPrice);
const COST = {
  AirFilter_Sport: 90, Exhaust_Sport: 350, Exhaust_Titanium: 1100, ECU_Remap_Stage1: 300, ECU_Standalone_Stage2: 950, Turbo_Kit_LowBoost: 2400, Turbo_Kit_HighBoost: 3900,
  Weight_Reduction_Stage1: 350, Weight_Reduction_Stage2: 1100, Weight_Reduction_Stage3: 2700, Gearbox_5MT_Stock: 300, Gearbox_6MT_Stock: 450, Gearbox_6MT_CloseRatio: 1400, Gearbox_DCT_Sport: 5200,
  Diff_Open_Stock: 150, Diff_Helical_Torsen: 750, Diff_Clutch_1_5Way: 1100, Diff_Clutch_2Way: 1500, Diff_Active_AWD_Rally: 3800, Susp_Comfort_Soft: 180, Susp_OEM_Sport: 250, Susp_Street_Lowering: 320, Susp_Coilover_Track: 1300, Susp_Rally_Gravel: 1600,
  Tire_Eco_Hard: 180, Tire_AllSeason: 260, Tire_Comfort_Standard: 220, Tire_Sport_Street: 380, Tire_SemiSlick_Track: 640, Tire_Slick_Race: 980, Tire_Rally_Gravel: 720, Brakes_DrumRear_Stock: 90, Brakes_Disc_OEM: 160, Brakes_Sport_Slotted: 290, Brakes_BigBrake_4Piston: 1350,
};
export const partPrice = p => COST[p] || 0;
// ---------- categorías, por los CV que tiene el coche ahora mismo ----------
export const powerOf = (id, build) => Math.round(engineSpec(CARS[id], partSet(partIds(CARS[id], build))).hp);
/** Piezas que admite un hueco sin pasar del límite del motor, y las que se quedan fuera por él. */
export function fitting(id, build, slot) {
  const c = PARTS.choices(id, build, slot), over = c.list.filter(p => p !== c.now && powerOf(id, PARTS.withPart(id, build, slot, p)) > limitOf(id)); return { ...c, list: c.list.filter(p => !over.includes(p)), over };
}
/** Montaje guardado que se ajusta al límite: si no cabe, vuelve a la serie. */
const legal = (id, b) => { const q = PARTS.cleanBuild(id, b); return q && powerOf(id, q) > limitOf(id) ? undefined : q; };

// ---------- partida ----------
export const newCareer = () => ({ money: START, model: null, owned: {}, builds: {}, colors: {}, looks: {}, cups: {}, races: 0, wins: 0, pilot: null, season: 1, week: 0, acts: ACTS, ran: [], pace: 0, fame: 0, deals: [], offers: [], pts: [], best: 0, world: null });
export function cleanCareer(raw) {
  const C = newCareer(); if (!raw || typeof raw !== 'object') return C; const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(1e9, Math.round(v)) : d; C.money = n(raw.money, START); C.races = n(raw.races); C.wins = n(raw.wins);
  C.pilot = cleanPilot(raw.pilot); C.season = n(raw.season, 1) || 1; C.week = n(raw.week) % YEAR; C.acts = Math.min(ACTS, n(raw.acts, ACTS)); C.pace = Math.min(100, n(raw.pace)); C.fame = Math.min(100, n(raw.fame)); C.ran = (Array.isArray(raw.ran) ? raw.ran : []).filter(k => CUPS[k] || /^(gp|s\d+-\d)$/.test(k));
  const deals = (L, max) => (Array.isArray(L) ? L : []).filter(d => SPONSORS.includes(d?.name) && n(d.weeks)).slice(0, max).map(d => ({ name: d.name, weeks: Math.min(16, n(d.weeks)), pay: Math.min(1000, n(d.pay)), win: Math.min(3000, n(d.win)) })); C.deals = deals(raw.deals, 2); C.offers = deals(raw.offers, 2);
  for (const id in SHOP) if (Array.isArray(raw.owned?.[id])) {
    C.owned[id] = [...new Set(raw.owned[id].filter(p => typeof p === 'string' && (COST[p] || SLOTS.some(s => LOOK[s].list.some(q => p === `${s}:${q.id}`)))))]; const b = legal(id, raw.builds?.[id]), l = cleanLook(raw.looks?.[id]); if (b) C.builds[id] = b; if (l) C.looks[id] = l; if (/^#[0-9a-f]{6}$/i.test(raw.colors?.[id])) C.colors[id] = raw.colors[id];
  }
  C.pts = (Array.isArray(raw.pts) ? raw.pts : []).filter(q => Array.isArray(q) && n(q[0]) === q[0] && n(q[1]) === q[1]).slice(-60); C.best = n(raw.best); if (C.pilot) C.world = M.cleanWorld(raw.world, absOf(C)); const old = { E: 'P', D: 'T', C: 'T', B: 'X', A: 'X' };
  C.model = C.owned[raw.model] ? raw.model : Object.keys(C.owned)[0] || null; for (const c in CUPS) for (const { id } of CLASSES) { const k = c + id, v = raw.cups?.[k] ?? raw.cups?.[c + Object.keys(old).find(q => old[q] === id)]; if (Number.isInteger(v) && v > 0 && v < 9) C.cups[k] = v; } return C;
}
export const garage = C => Object.keys(C.owned);
export function buyCar(C, id, color) { const p = carPrice(id); if (C.owned[id] || p > C.money) return false; C.money -= p; C.owned[id] = []; C.colors[id] = color; C.model = id; if (C.pilot?.num) C.looks[id] = { ...stockLook(), num: C.pilot.num }; return true; }
/** Lo que dan por un coche: el 60 % de su precio y el 35 % de lo que se le ha puesto. */
export const resale = (C, id) => Math.round((carPrice(id) * .6 + C.owned[id].reduce((n, p) => n + (COST[p] || lookCost(p)), 0) * .35) / 10) * 10;
export function sellCar(C, id) { if (!C.owned[id] || garage(C).length < 2) return false; C.money += resale(C, id); for (const k of ['owned', 'builds', 'colors', 'looks']) delete C[k][id]; if (C.model === id) C.model = garage(C)[0]; return true; }
const lookCost = key => { const [s, i] = key.split(':'); return LOOK[s] ? option(s, i).price : 0; };

// ---------- piloto ----------
export const ORIGINS = {
  karting: ['Karting', 'Sabe hacer una vuelta rápida: sale el 6.º en vez del 8.º aunque no entrene.'], taller: ['Mecánico', 'Trabajar en el taller le da el doble de dinero.'],
  redes: ['Famoso en redes', 'Empieza con 30 de fama: los patrocinadores pagan más desde el principio.'], ahorros: ['Ahorrador', 'Empieza con 1.500 € más.'],
};
export const AGES = [16, 45];
/** Solo letras, espacios, guion y apóstrofo: lo que escribe el jugador acaba en las tablas. */
export const cleanName = v => String(v ?? '').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 18);
export function cleanPilot(p) { const first = cleanName(p?.first).trim(), last = cleanName(p?.last).trim(), int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d; return first && last ? { first, last, nat: NATIONS.includes(p.nat) ? p.nat : 'es', age: int(p.age, AGES[0], 99, 20), num: int(p.num, 0, 99, 0), from: ORIGINS[p.from] ? p.from : 'karting' } : null; }
/** Piloto de partida para la pantalla de creación. */
export function draftPilot(nat, rnd = Math.random) { const pick = L => L[Math.floor(rnd() * L.length)]; return { first: pick(firstNames(nat)), last: pick(lastNames(nat)), nat, age: 20, num: 0, from: 'karting' }; }
/** Ficha al piloto. Una partida anterior a los pilotos conserva dinero y coches, y no vuelve a cobrar la ayuda inicial. */
export function signPilot(C, raw, seed) { const p = cleanPilot(raw); if (!p || C.pilot) return false; const fresh = !C.races && !garage(C).length; C.pilot = p; if (p.from === 'karting') C.pace = Math.max(C.pace, 30); if (p.from === 'redes') C.fame = Math.max(C.fame, 30); if (p.from === 'ahorros' && fresh) C.money += 1500; C.world = M.newWorld(seed, absOf(C)); return true; }

// ---------- calendario: se pasa semana a semana y en cada una caben unas pocas acciones ----------
export const ACTS = 3, RACING = 2, SINGLE = 1; // acciones por semana, semanas por temporada (12 meses de 4) y acciones que gasta correr un torneo
export const MONTHS = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
export const weekText = w => `semana ${w % 4 + 1} de ${MONTHS[Math.floor(w % YEAR / 4)]}`;
export const SPONSORS = ['Aceites Lubrimar', 'Agua del Valle', 'Baterías Trueno', 'Bujías Chispa', 'Frenos Tormes', 'Neumáticos Rodal', 'Talleres Hermanos Gil'];
export const wage = C => C.pilot?.from === 'taller' ? 500 : 250;
/** Puesto de salida en los torneos: entrenar sube el ritmo y cada semana sin hacerlo se pierde un poco. */
export const gridPlace = C => Math.max(2, 8 - Math.floor(C.pace / 15));
const fame = (C, d) => { C.fame = Math.min(100, C.fame + d); };
/** Dos ofertas distintas: una paga más cada semana y la otra, cada victoria. Siempre las mismas para una semana y una fama. */
function pitch(C) { const s = (C.season * YEAR + C.week) * 7 + C.acts, free = SPONSORS.filter(n => !C.deals.some(d => d.name === n)), r10 = v => Math.round(v / 10) * 10, at = i => free[(s * 3 + i) % free.length]; return [{ name: at(0), weeks: 8, pay: r10(120 + C.fame * 5), win: 0 }, { name: at(1), weeks: 8, pay: r10(40 + C.fame * 2), win: r10(300 + C.fame * 8) }]; }
/** Lo que se puede hacer en una semana. `can`: por qué no, si no se puede. */
export const TASKS = {
  entrenar: { name: 'Entrenar en pista', can: C => C.pace < 100 ? '' : 'Ya tienes el mejor ritmo', run(C) { const was = gridPlace(C); C.pace = Math.min(100, C.pace + 10); const now = gridPlace(C); return now < was ? `Has mejorado: ahora sales el ${now}.º.` : `Buen entrenamiento. Sigues saliendo el ${now}.º, pero estás más cerca de subir un puesto.`; } },
  trabajar: { name: 'Trabajar en el taller', can: () => '', run(C) { C.money += wage(C); return `Una jornada en el taller: ganas ${wage(C)} €.`; } },
  promo: { name: 'Acto con aficionados', can: C => C.fame < 100 ? '' : 'Ya tienes toda la fama', run(C) { const more = Math.round(styleOf(C.looks[C.model]) / 20); fame(C, 6 + more); return `Fotos, firmas y entrevistas: tu fama sube a ${C.fame}.${more > 1 ? ' Tu coche ha llamado la atención.' : ''}`; } },
  patro: { name: 'Buscar patrocinador', can: C => C.deals.length > 1 ? 'Ya tienes dos patrocinadores' : C.offers.length ? 'Tienes ofertas sin contestar' : '', run(C) { C.offers = pitch(C); return 'Dos marcas quieren verte en su coche. Elige una.'; } },
};
/** Hace una acción de la semana. Devuelve lo que ha pasado, o nada si no se puede. */
export function act(C, id) { const t = TASKS[id]; if (!t || C.acts < 1 || t.can(C)) return ''; const text = t.run(C); C.acts--; return text; }
export function signDeal(C, i) { const d = C.offers[i]; if (!d || C.deals.length > 1) return false; C.deals.push({ ...d }); C.offers = []; return true; }
/** Pasa a la semana siguiente: cobran los contratos, caducan los que acaban y vuelven las acciones. */
export function nextWeek(C) {
  if (C.world) { M.live(C.world, absOf(C)); C.pts = C.pts.filter(q => q[0] > absOf(C) + 1 - YEAR); }
  const out = { pay: 0, ended: [], season: false }; for (const d of C.deals) { out.pay += d.pay; if (--d.weeks < 1) out.ended.push(d.name); } C.money += out.pay; C.deals = C.deals.filter(d => d.weeks > 0); C.offers = []; C.ran = []; C.acts = ACTS; C.pace = Math.max(C.pilot?.from === 'karting' ? 30 : 0, C.pace - 2);
  if (++C.week >= YEAR) { C.week = 0; C.season++; out.season = true; if (C.pilot) C.pilot.age = Math.min(99, C.pilot.age + 1); } return out;
}

// ---------- talleres: se prueba sobre un borrador y se paga al montar ----------
/** Cambios de `draft` {build, look, color} respecto a lo que lleva el coche, con lo que cuesta cada uno (0 si ya es tuyo). */
export function bill(C, id, draft) {
  const own = C.owned[id], stock = partIds(CARS[id]), now = partIds(CARS[id], C.builds[id]), next = partIds(CARS[id], draft.build), L0 = C.looks[id] || stockLook(), L1 = draft.look || stockLook(), items = [];
  for (const [slot] of PARTS.ROWS) if (now[slot] !== next[slot]) items.push({ key: next[slot], name: COMPONENTS[next[slot]].name, price: next[slot] === stock[slot] || own.includes(next[slot]) ? 0 : COST[next[slot]] || 0 });
  for (const s of SLOTS) if (L0[s] !== L1[s]) { const q = option(s, L1[s]), key = `${s}:${q.id}`; items.push({ key, name: `${LOOK[s].name}: ${q.name[0].toLowerCase() + q.name.slice(1)}`, price: own.includes(key) ? 0 : q.price }); }
  if (draft.color && draft.color !== C.colors[id]) items.push({ key: '', name: 'Pintura', price: PAINT }); if (L0.num !== L1.num && L1.num) items.push({ key: '', name: `Dorsal ${L1.num}`, price: NUMBER });
  const free = JSON.stringify([C.builds[id]?.settings || {}, L0.c1, L0.c2, L0.num]) !== JSON.stringify([draft.build?.settings || {}, L1.c1, L1.c2, L1.num]); return { items, total: items.reduce((n, q) => n + q.price, 0), changed: items.length > 0 || free };
}
export function pay(C, id, draft) {
  const b = bill(C, id, draft); if (!b.changed || b.total > C.money || powerOf(id, draft.build) > limitOf(id)) return false; C.money -= b.total; for (const q of b.items) if (q.key && q.price && !C.owned[id].includes(q.key)) C.owned[id].push(q.key);
  const build = PARTS.cleanBuild(id, draft.build), look = cleanLook(draft.look); if (build) C.builds[id] = build; else delete C.builds[id]; if (look) C.looks[id] = look; else delete C.looks[id]; if (draft.color) C.colors[id] = draft.color; return true;
}

// ---------- torneos ----------
const on = (track, weather = 'despejado') => ({ track, weather });
/** Premios en euros por puesto: `race`, cada carrera; `final`, la general. `weeks`: semanas del mes en que se corre. Ninguno pide categoría ni nivel. */
export const CUPS = {
  aragon: { id: 'aragon', name: 'Copa de Aragón', the: 'la Copa de Aragón', short: 'Aragón', place: 'Aragón, España', country: 'ES', region: 'Aragón', weeks: [1, 3], rounds: [on('alcaniz'), on('riglos')], race: [1500, 1000, 700, 500, 400, 300, 250, 200], final: [4000, 2200, 1200, 600, 400, 300, 200, 100] },
  toscana: { id: 'toscana', name: 'Trofeo de la Toscana', the: 'el Trofeo de la Toscana', short: 'Toscana', place: 'Toscana, Italia', country: 'IT', region: 'Toscana', weeks: [0, 1, 2, 3], rounds: [on('autodromo'), on('costa')], race: [1100, 750, 550, 400, 300, 250, 200, 150], final: [2600, 1500, 900, 500, 300, 200, 150, 100] },
};
export const cupsIn = country => Object.values(CUPS).filter(c => c.country === country), runs = (cup, week) => cup.weeks.includes(week % 4);
/** Primera semana, desde esta, en que se puede correr un torneo que no se haya corrido ya. */
export function nextDate(C, cup) { for (let i = C.ran.includes(cup.id) ? 1 : 0; ; i++) if (runs(cup, C.week + i)) return (C.week + i) % YEAR; }
/** Por qué no se puede correr ahora un torneo: '' si se puede, 'corrido', 'fecha' o 'acciones'. */
export const blocked = (C, cup) => C.ran.includes(cup.id) ? 'corrido' : !runs(cup, C.week) ? 'fecha' : C.acts < RACING ? 'acciones' : '';
export function enterCup(C, cup) { if (cup.loose ? looseBlocked(C, cup) : blocked(C, cup)) return false; C.acts -= cup.loose ? SINGLE : RACING; C.ran.push(cup.id); return true; }
// ---------- clasificación mundial y carreras sueltas ----------
/** Semana contada desde el principio de los tiempos: la que usan los puntos, que caducan al año. */
export const absOf = C => C.season * YEAR + C.week, meIn = C => ({ i: 0, f: C.pilot.first, l: C.pilot.last, n: C.pilot.nat, a: C.pilot.age, m: C.model, s: 0, r: C.pts, w: C.wins, o: C.best });
export const standing = C => M.ranking(C.world, absOf(C), meIn(C)), myRank = C => standing(C).find(q => !q.p.i), myClass = C => C.model ? classOf(powerOf(C.model, C.builds[C.model])) : CLASSES[0];
/** La prueba puntuable de esta semana, si la hay, y la siguiente. */
export const event = C => M.eventOf(absOf(C)), nextEvent = C => { for (let i = C.ran.includes('gp') ? 1 : 0; ; i++) { const e = M.eventOf(absOf(C) + i); if (e) return e; } };
export const eventBlocked = C => !event(C) ? 'fecha' : C.ran.includes('gp') ? 'corrido' : C.acts < RACING ? 'acciones' : '';
/** Tus rivales de la semana: los 15 inscritos de tu categoría y tú, en dos semifinales. En cada lista, 0 eres tú. */
export function field(C) { const W = C.world, abs = absOf(C), cls = myClass(C).id, L = M.entrants(W, abs, cls, M.FIELD - 1); if (L.length < M.FIELD - 1) L.push(...W.ps.filter(p => !L.includes(p)).sort((a, b) => Math.abs(M.carOf(a).hp - powerOf(C.model, C.builds[C.model])) - Math.abs(M.carOf(b).hp - powerOf(C.model, C.builds[C.model]))).slice(0, M.FIELD - 1 - L.length)); const pts = p => M.sumOf(p ? p.r : C.pts, abs); const [A, B] = M.heats([...L, 0].sort((a, b) => pts(b) - pts(a) || !a - !b)); return A.includes(0) ? { cls, mine: A, other: B } : { cls, mine: B, other: A }; }
export function enterEvent(C) { if (eventBlocked(C)) return null; const f = { ...field(C), ev: event(C) }; C.acts -= RACING; C.ran.push('gp'); return f; }
/** Se acaba tu semifinal: orden de la otra y quiénes pasan. */
export function semiDone(C, gp, mine) { gp.mine = mine; gp.other = M.simulate(C.world, gp.other, ['lluvia', 'tormenta', 'cambiante'].includes(gp.ev.weather)); gp.through = mine.indexOf(0) < 4; return gp.through ? [...mine.slice(0, 4), ...gp.other.slice(0, 4)] : null; }
/** Cierra la prueba y te paga. `final`: orden de la final, o nada si no llegaste. Devuelve {place, pts, money, from, to}: tu puesto, lo ganado y tu posición antes y después. */
export function eventDone(C, gp, final, level) { const from = myRank(C).pos, q = M.closeEvent(C.world, gp.ev, gp.cls, gp.mine, gp.other, final), pts = M.pointsFor(gp.cls, q.place), money = Math.round(M.purseFor(gp.cls, q.place) * HARD[level] / 10) * 10, name = `${C.pilot.first} ${C.pilot.last}`; if (pts) C.pts.push([absOf(C), pts]); C.money += money; C.races += final ? 2 : 1; fame(C, q.place === 1 ? 12 : q.place < 4 ? 7 : q.place < 9 ? 4 : 1); if (q.place === 1) { C.wins++; C.money += bonus(C, 1); }
  const to = myRank(C).pos; C.best = Math.min(C.best || 999, to); const win = q.order[0]; M.report(C.world, absOf(C), 'tu', q.place === 1 ? `¡${name} gana en ${M.placeOf(gp.ev.track)}!` : q.place < 4 ? `${name}, al podio en ${M.placeOf(gp.ev.track)}` : q.place < 9 ? `${name} llega a la final` : `${name} se queda en semifinales`, `${q.place}.º y ${pts} puntos. ${to < from ? `Sube del ${from}.º al ${to}.º del mundo.` : to > from ? `Baja al ${to}.º del mundo.` : `Sigue ${to}.º del mundo.`}${win ? ` Gana ${M.nameOf(win)}.` : ''}`, 'tu'); return { place: q.place, pts, money, from, to, order: q.order }; }
/** Carreras sueltas de la semana, con la misma forma que un torneo de una carrera. */
export const loose = C => M.looseOf(absOf(C)).map(q => ({ id: q.id, loose: true, name: M.LOOSE[q.cup], the: `«${M.LOOSE[q.cup]}»`, rounds: [on(q.track, q.weather)], race: [700, 480, 340, 250, 190, 140, 100, 70], final: [] }));
export const looseBlocked = (C, q) => C.ran.includes(q.id) ? 'corrido' : C.acts < SINGLE ? 'acciones' : '';
/** Los siete rivales de una copa o de una carrera suelta: de tu categoría y con coches parecidos al tuyo. */
export const rivalsOf = C => { const L = M.opponents(C.world, absOf(C), myClass(C).id, PARTS.sheetOf(C.model, C.builds[C.model]).pr); return L.length > 6 ? L : [...L, ...C.world.ps.filter(p => !L.includes(p)).slice(0, 7 - L.length)]; };
export { M as WORLD };
export const HARD = { easy: .8, normal: 1, hard: 1.3 }, RICH = { P: 1, T: 1.6, X: 2.8 };
/** Premio de un puesto: sube con la dificultad y con la categoría del coche. */
export const prize = (table, place, level, cls = 'P') => Math.round((table[place - 1] || 0) * HARD[level] * RICH[cls] / 10) * 10;
/** Lo que añaden los patrocinadores por ganar una carrera. */
export const bonus = (C, place) => place === 1 ? C.deals.reduce((n, d) => n + d.win, 0) : 0;
export function raceDone(C, cup, place, level, cls) { const e = prize(cup.race, place, level, cls); C.money += e; C.races++; fame(C, place === 1 ? 5 : place < 4 ? 3 : 1); if (place === 1) C.wins++; C.money += bonus(C, place); if (cup.loose && C.world && place < 4) M.report(C.world, absOf(C), 'copa', place === 1 ? `Victoria en ${cup.the}` : `Podio en ${cup.the}`, `${C.pilot.first} ${C.pilot.last} acaba ${place}.º y se lleva ${e} €.`, 'tu'); return e; }
export function cupDone(C, cup, place, level, cls = 'P') { const e = prize(cup.final, place, level, cls), k = cup.id + cls; C.money += e; fame(C, place === 1 ? 8 : place < 4 ? 4 : 0); C.cups[k] = Math.min(C.cups[k] || 9, place); if (C.world && place < 4) M.report(C.world, absOf(C), 'copa', place === 1 ? `${C.pilot.first} ${C.pilot.last} gana ${cup.the}` : `Podio final en ${cup.the}`, `${place}.º en la general de ${cup.name}.`, 'tu'); return e; }
/** Coches de la tienda que pasan los filtros. */
export const FILTERS = { brand: '', cls: '', drive: '', max: 0, order: 'precio' }, PRICES = [0, 2500, 3500, 5000, 10000];
export function browse(ids, f) { const hp = id => powerOf(id); return ids.filter(id => (!f.brand || brandOf(id) === f.brand) && (!f.cls || classOf(hp(id)).id === f.cls) && (!f.drive || CARS[id].drive === f.drive) && (!f.max || carPrice(id) <= f.max)).sort((a, b) => f.order === 'cv' ? hp(b) - hp(a) || carPrice(a) - carPrice(b) : carPrice(a) - carPrice(b)); }
