// Personalidad de cada piloto: junta su carácter (TEMPERS, en mundo.js) con su habilidad, su experiencia y sus manías, y dice en qué circuitos se crece. Sin dependencias gráficas.
import { TRACKS } from '../engine/index.ts';
import HARD from './assets/dificultad.json';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Azar propio de cada piloto, de 0 a 1: siempre el mismo, así también lo tienen los de las partidas viejas. */
export const own = (i, n) => { let h = Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(n + 7, 0x85EBCA6B); h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
/** Clases de circuito, con cómo se dice en la ficha. */
export const PLACES = { rapido: 'los circuitos rápidos', revirado: 'los circuitos revirados', urbano: 'las calles', tierra: 'la tierra' };
export const placeKind = id => TRACKS[id]?.rally ? 'tierra' : TRACKS[id]?.street ? 'urbano' : (HARD[id] ?? 40) >= 42 ? 'revirado' : 'rapido';
/** Dónde se crece y dónde sufre: casi siempre lo que pide su carácter, y a veces una manía suya. */
export function tasteOf(T, p) { const K = Object.keys(PLACES), good = own(p.i, 1) < .6 ? T.like : K[Math.floor(own(p.i, 2) * 4)], rest = K.filter(k => k !== good), bad = own(p.i, 3) < .6 && T.dislike !== good ? T.dislike : rest[Math.floor(own(p.i, 4) * 3)]; return { good, bad }; }
/** Lo que eso le cambia las manos en un circuito. Con experiencia, sus sitios malos le pesan menos. */
export function fitOf(T, p, track, xp) { if (!p.i || !track) return 1; const { good, bad } = tasteOf(T, p), k = placeKind(track); return k === good ? 1.014 : k === bad ? 1 - .018 * (1.2 - .5 * xp) : 1; }
/** Sus manos en mojado: lo que da su carácter, lo que tiene de suyo y algo que se aprende con los años. 1 es ir con agua tan cerca del límite como en seco. */
export const wetHands = (T, p, xp) => clamp(T.wet + (p.i ? .045 * (own(p.i, 11) * 2 - 1) : 0) + .03 * (xp - .5), .87, 1.08);
/** Eso mismo de 0 a 100, para su ficha, y cómo se dice. */
export const wetMark = (T, p, xp) => Math.round(clamp((wetHands(T, p, xp) - .87) / .21 * 100, 4, 99)), wetWord = m => m >= 80 ? 'Un maestro' : m >= 62 ? 'Bien' : m >= 42 ? 'Normal' : m >= 24 ? 'Sufre' : 'Lo pasa mal';
/**
 * Cómo corre este piloto, no otro con su mismo carácter. `xp`: experiencia, de 0 a 1. Un novato falla más, se arruga con alguien detrás y calcula mal el rebufo; un veterano perdona poco.
 * Un piloto medio (50 de habilidad y tres años de carreras) se queda con los números de su carácter tal cual.
 */
export function moodOf(T, p, xp) {
  const s = clamp((p.s ?? 50) / 100, 0, 1), v = n => p.i ? own(p.i, n) * 2 - 1 : 0, read = clamp(.12 + .48 * xp + .42 * s + .06 * v(5), .05, 1);
  return { ...T, read, skill: s, wet: wetHands(T, p, xp), tow: clamp(T.tow * (.35 + read), 0, 1), err: T.err * clamp(1.9 - .9 * xp - .7 * s, .35, 1.7), fold: T.fold * clamp(1.43 - .7 * xp, .7, 1.4), nerve: T.nerve * clamp(1.3 - .5 * xp, .8, 1.3), block: clamp(T.block * (.7 + .5 * xp) + .08 * v(6), 0, 1), near: T.near * (1 + .06 * v(7)), late: T.late * (1 + .012 * v(8)), rage: clamp(T.rage + .15 * v(9), 0, 1) };
}
/** Una nota de 0 a 100 de lo bien que usa el rebufo, para la ficha. */
export const towMark = (T, p, xp) => Math.round(clamp(moodOf(T, p, xp).tow * 100, 5, 99));
