// Qué coches entran en las carreras sueltas, los torneos y los retos de la semana: tope y mínimo de CV, tracción, año y tipo de coche. Aquí están todas las limitaciones que pueden salir. Sin dependencias gráficas.
import { CARS } from '../engine/index.ts';
import { START, bodyOf, carPrice, ids, realOn } from './catalogo.js';
export const FREE = 9999; // sin tope de CV
const engine = id => CARS[id].stock.engine, of = (...L) => id => L.includes(bodyOf(id));
/** Tipos de coche con carrera propia: [cómo se dice, cómo se llama su copa, quién entra, lo que se le dice al que no entra]. */
const KINDS = {
  pickup: ['solo pick-up', 'el Trofeo Pick-up', of('pickup', 'camperita'), 'no es un pick-up'],
  todoterreno: ['solo todoterrenos', 'la Copa Todoterreno', of('todoterreno', 'gransuv'), 'no es un todoterreno'],
  suv: ['solo SUV', 'el Trofeo SUV', of('suv', 'gransuv'), 'no es un SUV'],
  familiar: ['solo familiares', 'la Copa de Familiares', of('familiar'), 'no es un familiar'],
  furgon: ['solo monovolúmenes', 'el Trofeo de los Monovolúmenes', of('monovolumen'), 'no es un monovolumen'],
  urbano: ['solo urbanos', 'la Copa de Urbanos', of('urbano', 'kei'), 'no es un urbano'],
  berlina: ['solo berlinas', 'el Trofeo de Berlinas', of('berlina'), 'no es una berlina'],
  coupe: ['solo cupés', 'la Copa de Cupés', of('coupe'), 'no es un cupé'],
  muscular: ['solo muscle cars', 'el Trofeo Muscle', of('muscular'), 'no es un muscle car'],
  central: ['solo motor central', 'la Copa de Motor Central', of('central'), 'no lleva el motor en el centro'],
  diesel: ['solo diésel', 'el Trofeo Diésel', id => engine(id).startsWith('Diesel'), 'no es diésel'],
  electrico: ['solo eléctricos', 'la Copa Eléctrica', id => engine(id).startsWith('Electric'), 'no es eléctrico'],
}, DRIVE = { FWD: 'delantera', RWD: 'trasera', AWD: 'total' };
const L = (cv, o) => ({ cv, ...o });
/** Limitaciones por escalones. `P`: caben los coches con los que se empieza. En la semana salen todas las de un escalón antes de repetir ninguna. Las que no tienen bastantes coches en el catálogo que se usa no salen (mundo.js). */
const RULES = {
  P: [L(80), L(85), L(90), L(100), L(85, { drive: 'FWD' }), L(100, { drive: 'FWD' }), L(110), L(110, { drive: 'FWD' })],
  T: [L(200), L(120, { min: 100, drive: 'RWD' }), L(150, { kind: 'pickup' }), L(150), L(100, { before: 1985 }), L(200, { drive: 'RWD' }), L(200, { kind: 'familiar' }), L(130), L(200, { min: 150 }), L(180, { kind: 'todoterreno' }), L(85, { kind: 'urbano' }), L(200, { drive: 'FWD' }), L(150, { min: 120, drive: 'FWD' }), L(200, { kind: 'pickup' }), L(100, { drive: 'RWD' }), L(150, { before: 2000 }), L(200, { kind: 'diesel' }), L(180, { kind: 'furgon' }), L(250), L(200, { drive: 'AWD' }), L(200, { kind: 'suv' }), L(160, { drive: 'RWD' }), L(200, { kind: 'berlina' })],
  X: [L(500), L(300, { drive: 'RWD' }), L(300, { kind: 'pickup' }), L(300), L(400, { min: 300 }), L(300, { kind: 'coupe' }), L(400), L(300, { drive: 'AWD' }), L(350, { kind: 'muscular' }), L(300, { before: 2000 }), L(FREE), L(300, { kind: 'todoterreno' }), L(350, { kind: 'central' }), L(300, { kind: 'electrico' }), L(300, { min: 250 }), L(500, { drive: 'RWD' }), L(300, { kind: 'berlina' }), L(300, { drive: 'FWD' }), L(250, { drive: 'FWD' }), L(280)],
};
/** Un número vale como limitación: es el tope de CV. */
export const ruleOf = v => typeof v === 'number' ? { cv: v } : v;
export const ruleKey = q => `${q.cv}.${q.min || 0}.${q.drive || ''}.${q.kind || ''}.${q.before || ''}`;
/** Lo que un coche tiene de serie y no se cambia con piezas: '' si vale, o qué falla ('kind', 'drive' o 'before'). */
const born = (q, id) => q.kind && !KINDS[q.kind][2](id) ? 'kind' : q.drive && CARS[id].drive !== q.drive ? 'drive' : q.before && !(CARS[id].year < q.before) ? 'before' : '';
/** Por qué no entra un coche con esos CV: '' si entra, o 'kind', 'drive', 'before', 'cv' (le sobran) o 'min' (le faltan). */
export const misfit = (q, id, hp) => born(q, id) || (hp > q.cv ? 'cv' : hp < (q.min || 0) ? 'min' : '');
/** Si el coche es de los que entran, tenga los CV que tenga. */
export const typeFits = (q, id) => !born(q, id);
/** Se admiten carrocerías que en las demás carreras no se ven, como los pick-up. */
export const special = q => !!q.kind;
const power = q => q.min ? `entre ${q.min} y ${q.cv} CV` : q.cv >= FREE ? 'sin límite de CV' : `hasta ${q.cv} CV`;
/** La limitación en palabras: «hasta 200 CV», «entre 100 y 120 CV, tracción trasera», «solo pick-up, hasta 200 CV». */
export const ruleText = v => { const q = ruleOf(v); return [q.kind && KINDS[q.kind][0], power(q), q.drive && `tracción ${DRIVE[q.drive]}`, q.before && `anteriores a ${q.before}`].filter(Boolean).join(', '); };
/** Lo que se le dice a quien elige un coche que no entra. */
export const misfitText = (q, id, hp) => ({ kind: () => `Este coche ${KINDS[q.kind][3]}.`, drive: () => `Tiene tracción ${DRIVE[CARS[id].drive]} y aquí solo entran los de tracción ${DRIVE[q.drive]}.`, before: () => `Es de ${CARS[id].year} y aquí solo entran los anteriores a ${q.before}.`, cv: () => `Tiene ${hp} CV y aquí el tope son ${q.cv}.`, min: () => `Tiene ${hp} CV y aquí hacen falta al menos ${q.min}.` })[misfit(q, id, hp)]?.() || '';
/** Nombre del torneo de tres carreras con esa limitación, con su artículo. */
export const cupTitle = q => q.kind ? KINDS[q.kind][1] : q.before ? `la Copa de Clásicos ${q.before}` : q.min ? `el Trofeo ${q.min}-${q.cv}${q.drive ? ` de Tracción ${DRIVE[q.drive][0].toUpperCase() + DRIVE[q.drive].slice(1)}` : ''}` : q.drive ? `la Copa de Tracción ${DRIVE[q.drive][0].toUpperCase() + DRIVE[q.drive].slice(1)}` : q.cv >= FREE ? 'el Trofeo Sin Límite' : `la Copa de los ${q.cv} CV`;
/** Con cualquiera de los coches que se pueden comprar al empezar se entra, tal como salen de la tienda. `hp`: (id) => CV. */
export const forStarters = (q, hp) => ids().filter(id => carPrice(id) <= START).every(id => !misfit(q, id, hp(id)));
/** Las limitaciones de un escalón que se pueden correr. `ok`: (limitación) => si hay coches de sobra; `hp`: (id) => CV de serie. */
const pools = {}; export const pool = (k, ok, hp) => pools[k + realOn()] ||= RULES[k].filter(q => ok(q) && (k !== 'P' || forStarters(q, hp)));
