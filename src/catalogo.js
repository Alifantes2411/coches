// Los coches del juego: los diez de marcas reales y los de las dieciséis marcas inventadas. Opciones, «Marcas reales», decide cuáles salen. Sin dependencias gráficas.
import { CARS, COMPONENTS, engineSpec, partSet, partIds, buildRating } from '../engine/index.ts';
import { CARS as MADE } from './cars/inventados/datos.js';
import { BRANDS as INVENTED } from './cars/inventados/marcas.js';
// Precio de segunda mano de cada coche (estimado para el juego) y lo más que aguanta su motor (CV) sin cambiarlo por otro
const GENUINE = {
  c3: [3200, 165, 'Citroën'], p206: [3000, 165, 'Peugeot'], fiesta: [2100, 155, 'Ford'], ibiza: [2900, 150, 'SEAT'], clio: [2400, 160, 'Renault'],
  corsa: [3900, 190, 'Opel'], polo: [2800, 150, 'Volkswagen'], punto: [3600, 195, 'Fiat'], delta: [34000, 300, 'Lancia'], mini: [8200, 240, 'MINI'],
};
const PAINTED = { c3: '#b0060d', p206: '#08090b', fiesta: '#1a4fa8', ibiza: '#e0b008', clio: '#4f9fd0', corsa: '#9ea4aa', polo: '#0f5a34', punto: '#d9560c', delta: '#b80f0c', mini: '#2f7fb8' };
const ROOM = { a: 1.55, v: 1.32, m: 1.34, t: 1.5, o: 1.5, d: 1.42, h: 1.3, e: 1.25, E: 1.25 }, five = v => Math.round(v / 5) * 5; // lo que da de sí cada tipo de motor; a un eléctrico, lo que admiten sus motores con otro inversor
export const SHOP = { ...GENUINE, ...Object.fromEntries(MADE.map(q => [q.id, [q.price, q.tope || (q.llega ? five(q.llega / 1.7) : Math.max(Math.min(300, five(q.motor.hp * ROOM[q.motor.k])), q.motor.hp > 280 ? five(q.motor.hp * 1.12) : 0)), q.maker]])) };
export const REAL_IDS = Object.keys(GENUINE), MADE_IDS = MADE.map(q => q.id), ALL_IDS = [...REAL_IDS, ...MADE_IDS];
/** Color con el que sale cada coche si no se ha elegido otro. */
export const COLORS = { ...PAINTED, ...Object.fromEntries(MADE.map(q => [q.id, q.color])) };
export const NAMES = Object.fromEntries(ALL_IDS.map(id => [id, { name: CARS[id].name }]));
const SHEET = Object.fromEntries(MADE.map(q => [q.id, q])), KEY = Object.fromEntries(Object.entries(INVENTED).map(([k, b]) => [b.name, k]));
let real = false;
/** Pone las marcas reales o las inventadas en todo el juego. */
export const useReal = on => { real = !!on; }, realOn = () => real, isReal = id => !!GENUINE[id];
/** Coches que se venden y salen a correr ahora. */
export const ids = () => real ? REAL_IDS : MADE_IDS;
/** Lo que cuesta un coche en el modo carrera sale de lo que corre de serie (sus PR) y, en menor parte, de su precio de segunda mano (`listPrice`). Uno que no cabe en Amateur (más de 100 CV, o de 110 si es de marca real) nunca baja de 9.000 €, más de lo que hay al empezar; uno de más de 190, de 26.000. Los cinco más baratos de cada catálogo nunca pasan de los 3.000 € del principio, para que siempre haya entre qué elegir. Los que llevan `fijo` cuestan lo que dice su ficha. */
const cost = {}, worth = id => { if (SHEET[id]?.fijo) return SHOP[id][0]; const hp = engineSpec(CARS[id], partSet(partIds(CARS[id]))).hp, list = SHOP[id][0], fits = hp <= (GENUINE[id] ? 110.5 : 100.5), perf = (hp > 190.5 ? 4500 : 3000) * Math.exp((buildRating(CARS[id]) - 250) / 95), floor = hp > 190.5 ? 26000 + (hp - 190) * 90 : fits ? 0 : 9000 + Math.max(0, hp - 130) * 90, v = Math.max(floor, perf * .7 + list * .3, list * .8), step = v < 20000 ? 100 : 500; return Math.round(v / step) * step; };
/** Dinero con el que se empieza, y lo que cuesta como mucho uno de los cinco primeros coches: el quinto, justo eso, y los otros en proporción. */
export const START = 3000; const firsts = {}, first = id => { const L = firsts[isReal(id)] ||= (isReal(id) ? REAL_IDS : MADE_IDS).map(q => [q, worth(q)]).sort((a, b) => a[1] - b[1]).slice(0, 5), q = L.find(e => e[0] === id), top = L[4][1]; return q && top > START ? Math.round(q[1] * START / top / 100) * 100 : Infinity; };
export const known = id => !!SHOP[id], listPrice = id => SHOP[id][0], carPrice = id => cost[id] ||= Math.min(worth(id), first(id)), /** CV que aguanta el motor: con el interior de serie o, si se da el montaje, con el que lleve. Uno reforzado aguanta más, menos en los coches con tope propio. */ limitOf = (id, build) => SHEET[id]?.tope || five(SHOP[id][1] * (COMPONENTS[build?.parts?.internals]?.strengthFactor || 1)), /** Los CV a los que llega con el motor más reforzado que admite. */ maxOf = id => limitOf(id, { parts: { internals: electric(id) ? 'Battery_Race' : 'Internals_Race' } }), brandOf = id => SHOP[id][2];
const sorted = L => [...new Set(L.map(brandOf))].sort((a, b) => a.localeCompare(b, 'es')), LISTS = { true: sorted(REAL_IDS), false: sorted(MADE_IDS) };
/** Marcas a la venta, por orden alfabético, y los coches de cada una. */
export const brands = () => LISTS[real], carsOf = brand => ids().filter(id => brandOf(id) === brand);
/** CV de los que un coche no pasa nunca, ni en Élite. Lo tienen los seis de la 1.18.2 (`tope`, que ya aguantan de serie) y los dos utilitarios de la 1.19.3 (`llega`, reforzando el motor): los demás, sin tope. */
export const topOf = id => SHEET[id]?.tope || SHEET[id]?.llega || Infinity;
/** Clave del emblema de una marca inventada; nada en las reales. */
export const crestOf = brand => KEY[brand];
export const yearOf = id => CARS[id].year, modelOf = id => SHEET[id]?.model || NAMES[id].name, bodyOf = id => SHEET[id]?.body || 'compacto', electric = id => CARS[id].stock.engine.startsWith('Electric');
