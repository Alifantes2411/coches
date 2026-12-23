// Modo carrera: partida con dinero, coches comprados, precios, categorías, límites de cada motor y torneos. Sin dependencias gráficas.
import { CARS, COMPONENTS, engineSpec, partIds, partSet } from '../engine/index.ts';
import { LOOK, NUMBER, PAINT, SLOTS, cleanLook, option, stockLook } from './aspecto.js';
import * as PARTS from './parts.js';
export const START = 6000; // € para empezar: da para un utilitario y algo de taller
// Precio de segunda mano de cada coche (estimado para el juego) y lo más que aguanta su motor (CV) sin cambiarlo por otro
const SHOP = {
  c3: [3200, 165, 'Citroën'], p206: [3000, 165, 'Peugeot'], fiesta: [2100, 155, 'Ford'], ibiza: [2900, 150, 'SEAT'], clio: [2400, 160, 'Renault'],
  corsa: [3900, 190, 'Opel'], polo: [2800, 150, 'Volkswagen'], punto: [3600, 195, 'Fiat'], delta: [34000, 300, 'Lancia'], mini: [8200, 240, 'MINI'],
};
export const carPrice = id => SHOP[id][0], limitOf = id => SHOP[id][1], brandOf = id => SHOP[id][2], BRANDS = Object.values(SHOP).map(s => s[2]).sort((a, b) => a.localeCompare(b, 'es'));
const COST = {
  AirFilter_Sport: 90, Exhaust_Sport: 350, Exhaust_Titanium: 1100, ECU_Remap_Stage1: 300, ECU_Standalone_Stage2: 950, Turbo_Kit_LowBoost: 2400, Turbo_Kit_HighBoost: 3900,
  Weight_Reduction_Stage1: 350, Weight_Reduction_Stage2: 1100, Weight_Reduction_Stage3: 2700, Gearbox_5MT_Stock: 300, Gearbox_6MT_Stock: 450, Gearbox_6MT_CloseRatio: 1400, Gearbox_DCT_Sport: 5200,
  Diff_Open_Stock: 150, Diff_Helical_Torsen: 750, Diff_Clutch_1_5Way: 1100, Diff_Clutch_2Way: 1500, Diff_Active_AWD_Rally: 3800, Susp_Comfort_Soft: 180, Susp_OEM_Sport: 250, Susp_Street_Lowering: 320, Susp_Coilover_Track: 1300, Susp_Rally_Gravel: 1600,
  Tire_Eco_Hard: 180, Tire_AllSeason: 260, Tire_Comfort_Standard: 220, Tire_Sport_Street: 380, Tire_SemiSlick_Track: 640, Tire_Slick_Race: 980, Tire_Rally_Gravel: 720, Brakes_DrumRear_Stock: 90, Brakes_Disc_OEM: 160, Brakes_Sport_Slotted: 290, Brakes_BigBrake_4Piston: 1350,
};
// ---------- categorías, por los CV que tiene el coche ahora mismo ----------
export const CLASSES = [{ id: 'E', name: 'Utilitarios', max: 115 }, { id: 'D', name: 'GTI', max: 150 }, { id: 'C', name: 'Deportivos', max: 200 }, { id: 'B', name: 'Gran turismo', max: 260 }, { id: 'A', name: 'Competición', max: Infinity }];
export const classOf = hp => CLASSES.find(c => hp <= c.max);
export const classText = c => { const i = CLASSES.indexOf(c); return `${c.name}, ${i ? c.max === Infinity ? `más de ${CLASSES[i - 1].max}` : `de ${CLASSES[i - 1].max + 1} a ${c.max}` : `hasta ${c.max}`} CV`; };
export const powerOf = (id, build) => Math.round(engineSpec(CARS[id], partSet(partIds(CARS[id], build))).hp);
/** Piezas que admite un hueco sin pasar del límite del motor, y las que se quedan fuera por él. */
export function fitting(id, build, slot) {
  const c = PARTS.choices(id, build, slot), over = c.list.filter(p => p !== c.now && powerOf(id, PARTS.withPart(id, build, slot, p)) > limitOf(id)); return { ...c, list: c.list.filter(p => !over.includes(p)), over };
}
/** Montaje guardado que se ajusta al límite: si no cabe, vuelve a la serie. */
const legal = (id, b) => { const q = PARTS.cleanBuild(id, b); return q && powerOf(id, q) > limitOf(id) ? undefined : q; };

// ---------- partida ----------
export const newCareer = () => ({ money: START, model: null, owned: {}, builds: {}, colors: {}, looks: {}, cups: {}, races: 0, wins: 0 });
export function cleanCareer(raw) {
  const C = newCareer(); if (!raw || typeof raw !== 'object') return C; const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.min(1e9, Math.round(v)) : d; C.money = n(raw.money, START); C.races = n(raw.races); C.wins = n(raw.wins);
  for (const id in SHOP) if (Array.isArray(raw.owned?.[id])) {
    C.owned[id] = [...new Set(raw.owned[id].filter(p => typeof p === 'string' && (COST[p] || SLOTS.some(s => LOOK[s].list.some(q => p === `${s}:${q.id}`)))))]; const b = legal(id, raw.builds?.[id]), l = cleanLook(raw.looks?.[id]); if (b) C.builds[id] = b; if (l) C.looks[id] = l; if (/^#[0-9a-f]{6}$/i.test(raw.colors?.[id])) C.colors[id] = raw.colors[id];
  }
  C.model = C.owned[raw.model] ? raw.model : Object.keys(C.owned)[0] || null; for (const c in CUPS) for (const { id } of CLASSES) { const k = c + id, v = raw.cups?.[k]; if (Number.isInteger(v) && v > 0 && v < 9) C.cups[k] = v; } return C;
}
export const garage = C => Object.keys(C.owned);
export function buyCar(C, id, color) { const p = carPrice(id); if (C.owned[id] || p > C.money) return false; C.money -= p; C.owned[id] = []; C.colors[id] = color; C.model = id; return true; }
/** Lo que dan por un coche: el 60 % de su precio y el 35 % de lo que se le ha puesto. */
export const resale = (C, id) => Math.round((carPrice(id) * .6 + C.owned[id].reduce((n, p) => n + (COST[p] || lookCost(p)), 0) * .35) / 10) * 10;
export function sellCar(C, id) { if (!C.owned[id] || garage(C).length < 2) return false; C.money += resale(C, id); for (const k of ['owned', 'builds', 'colors', 'looks']) delete C[k][id]; if (C.model === id) C.model = garage(C)[0]; return true; }
const lookCost = key => { const [s, i] = key.split(':'); return LOOK[s] ? option(s, i).price : 0; };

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
/** Premios en euros por puesto: `race`, cada carrera; `final`, la general. */
export const CUPS = { aragon: { id: 'aragon', name: 'Copa de Aragón', place: 'Aragón, España', country: 'ES', region: 'Aragón', rounds: [on('alcaniz'), on('riglos')], race: [1500, 1000, 700, 500, 400, 300, 250, 200], final: [4000, 2200, 1200, 600, 400, 300, 200, 100] } };
export const HARD = { easy: .8, normal: 1, hard: 1.3 }, RICH = { E: 1, D: 1.3, C: 1.7, B: 2.2, A: 3 };
/** Premio de un puesto: sube con la dificultad y con la categoría del coche. */
export const prize = (table, place, level, cls = 'E') => Math.round((table[place - 1] || 0) * HARD[level] * RICH[cls] / 10) * 10;
export function raceDone(C, cup, place, level, cls) { const e = prize(cup.race, place, level, cls); C.money += e; C.races++; if (place === 1) C.wins++; return e; }
export function cupDone(C, cup, place, level, cls = 'E') { const e = prize(cup.final, place, level, cls), k = cup.id + cls; C.money += e; C.cups[k] = Math.min(C.cups[k] || 9, place); return e; }
/** Coches de la tienda que pasan los filtros. */
export const FILTERS = { brand: '', cls: '', drive: '', max: 0, order: 'precio' }, PRICES = [0, 2500, 3500, 5000, 10000];
export function browse(ids, f) { const hp = id => powerOf(id); return ids.filter(id => (!f.brand || brandOf(id) === f.brand) && (!f.cls || classOf(hp(id)).id === f.cls) && (!f.drive || CARS[id].drive === f.drive) && (!f.max || carPrice(id) <= f.max)).sort((a, b) => f.order === 'cv' ? hp(b) - hp(a) || carPrice(a) - carPrice(b) : carPrice(a) - carPrice(b)); }
