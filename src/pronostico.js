// El tiempo de una carrera: el guion del cielo cambiante, cómo va a estar el suelo en lo que queda y lo que dice el parte, que se equivoca más cuanto más lejos mira. Vale igual para ti y para los rivales. Sin dependencias gráficas.
import { SOAKED, WEATHER, Weather, materials } from '../engine/index.ts';
import { YEAR } from './calendario.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
/** Número de 0 a 1 que sale siempre igual para la misma semilla y la misma tirada. */
export const roll = (seed, n) => { let t = (Math.imul(seed | 0, 0x9E3779B1) + Math.imul(n + 1, 0x85EBCA6B)) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
/** Las cuatro formas que tiene un día cambiante y lo que salen: rompe a llover, escampa, cae un chubasco o se queda en cuatro gotas. */
export const DAYS = [['rompe', .34], ['escampa', .28], ['chubasco', .26], ['amenaza', .12]];
/** Guion de un día cambiante para una carrera de `dur` segundos: el clima de siempre con la lluvia a su hora. */
export function script(seed, dur) {
  const r = n => roll(seed, n), base = WEATHER.cambiante; let x = r(0), day = DAYS[0][0]; for (const [k, p] of DAYS) { if (x < p) { day = k; break; } x -= p; }
  const hard = mix(.45, .95, r(1)), ramp = mix(25, 60, r(2)), D = Math.max(200, dur), at = k => k * D;
  if (day === 'rompe') { const a = at(mix(.18, .55, r(3))); return { ...base, day, wet: 0, rain: [[0, 0], [a, 0], [a + ramp, hard], [a + ramp + D * 3, hard]] }; }
  if (day === 'escampa') { const a = at(mix(.04, .3, r(3))); return { ...base, day, wet: mix(.55, .8, hard), rain: [[0, hard * .8], [a, hard * .7], [a + ramp, 0], [a + ramp + D * 3, 0]] }; }
  if (day === 'chubasco') { const a = at(mix(.12, .4, r(3))), b = a + ramp + Math.max(50, at(mix(.12, .25, r(4)))); return { ...base, day, wet: 0, rain: [[0, 0], [a, 0], [a + ramp, hard], [b, hard], [b + ramp, 0], [b + ramp + D * 3, 0]] }; }
  const a = at(mix(.15, .5, r(3))), b = a + at(mix(.1, .3, r(4))), few = mix(.06, .14, r(1)); return { ...base, day, wet: 0, rain: [[0, 0], [a, 0], [a + 20, few], [b, few], [b + 30, 0], [b + D * 3, 0]] };
}
/** El tiempo de una carrera: el del menú o, si es cambiante y hay semilla, uno distinto cada vez. */
export function skyFor(id, seed, dur) { const S = id === 'cambiante' && seed ? script(seed, dur) : WEATHER[id] || WEATHER.despejado; return new Weather(S, materials, SOAKED); }

/** Semilla del cielo de un circuito una semana: en el modo carrera es siempre la misma, así que el equipo puede contar antes lo que espera. */
export const seedOf = (week, track) => { let h = 2166136261 ^ ((week % YEAR + YEAR) % YEAR) * 7919; for (const c of track) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 1) | 1; };
/** m/s de media en una vuelta, para echar cuentas antes de que nadie haya dado ninguna. */
export const PACE = 36;
export const durOf = (laps, len) => laps * len / PACE;
/** Climas en los que puede haber agua en el suelo. */
export const damp = w => ['lluvia', 'tormenta', 'cambiante', 'niebla'].includes(w);
/** Lo que dice el equipo del cielo antes de una carrera de `dur` segundos, en una frase. `err`: lo que se equivoca con la hora, de -1 a 1. */
export function outlook(id, seed, dur, err = 0) {
  if (id === 'lluvia') return 'Agua de principio a fin'; if (id === 'tormenta') return 'Aguacero de principio a fin'; if (id === 'niebla') return 'Suelo húmedo, sin llegar a llover'; if (id !== 'cambiante') return '';
  const D = script(seed, dur), min = t => { const m = Math.max(.5, t * (1 + .3 * err) / 60); return `hacia el minuto ${m < 10 ? (Math.round(m * 2) / 2).toString().replace('.', ',') : Math.round(m)}`; }, a = D.rain[1][0];
  return { rompe: `Sale en seco y rompe a llover ${min(a)}`, escampa: `Sale con lluvia y escampa ${min(a)}`, chubasco: `Sale en seco, con un chubasco ${min(a)}`, amenaza: 'Sale en seco. Puede caer algo de agua, pero no es seguro' }[D.day];
}

/** Lo próximo que va a hacer el cielo, en corto, para el marcador. `q`: lo que da `Parte.next`. */
export function short(q) { if (!q) return 'Sin cambios'; const m = q.in / 60, when = q.in < 50 ? 'ya' : m < 1.5 ? 'en 1 min' : `en ${Math.round(m)} min`; return `${{ agua: 'Lluvia', gotas: 'Cuatro gotas', para: 'Escampa', seca: 'Pista seca' }[q.k]} ${when}${q.sure < .75 && q.in > 50 ? ', quizá' : ''}`; }

const STEP = 2;
export class Parte {
  /** `spec`: el guion del cielo; `dur`: segundos que se miran por delante; `seed`: de dónde sale lo que se equivoca. */
  constructor(spec, dur, seed = 1) {
    this.seed = seed; const W = new Weather(spec, materials, SOAKED), n = Math.ceil(Math.min(4000, dur) / STEP) + 1; this.wet = new Float32Array(n); this.rain = new Float32Array(n); for (let i = 0; i < n; i++) { this.wet[i] = W.wet; this.rain[i] = W.rain; W.update(STEP); }
    this.events = []; const E = this.events, say = (k, i) => E.push({ k, at: i * STEP, n: E.length }); let dry = this.wet[0] < .3;
    for (let i = 1; i < n; i++) { const a = this.rain[i - 1], b = this.rain[i], w = this.wet[i]; if (a < .03 && b >= .03) say(this.peak(i) < .2 ? 'gotas' : 'agua', i); if (a >= .03 && b < .03) say('para', i); if (!dry && w < .3) { dry = true; say('seca', i); } else if (dry && w > .36) dry = false; }
    this.steady = !E.length; this.any = this.wet.some(w => w > .12);
  }
  peak(i) { let m = 0; for (let j = i; j < this.rain.length && this.rain[j] >= .03; j++) m = Math.max(m, this.rain[j]); return m; }
  /** Lo mojado que estará el suelo en el segundo `t` de carrera. */
  at(t) { const x = clamp(t / STEP, 0, this.wet.length - 1), i = Math.floor(x), j = Math.min(this.wet.length - 1, i + 1); return this.wet[i] + (this.wet[j] - this.wet[i]) * (x - i); }
  /** Lo que cree alguien que se equivoca `err` (-1..1) en el momento `t` mirando `ahead` segundos por delante: acierta con lo de ahora y falla la hora de lo que viene. */
  guess(t, ahead, err = 0) { return this.at(t + ahead * (1 + .5 * err)); }
  /** Lo próximo que va a pasar, tal como lo ve el equipo en el segundo `t`: {k: 'agua' | 'gotas' | 'para' | 'seca', in: segundos, sure: 0..1}. Las cuatro gotas también se anuncian como agua hasta que están encima. */
  next(t) {
    const e = this.events.find(q => q.at > t); if (!e) return null; const d = e.at - t, far = clamp(d / 420, 0, 1), miss = (roll(this.seed, 50 + e.n) * 2 - 1) * .45 * far;
    return { k: e.k === 'gotas' && d > 25 ? 'agua' : e.k, in: Math.max(5, d * (1 + miss)), sure: mix(.95, .55, far) - (e.k === 'gotas' ? .2 : 0), n: e.n, at: e.at };
  }
}
