// El tiempo que hace en cada carrera y cómo te lo cuentan: el guion de esa carrera, la previsión de antes de salir y lo que avisa tu equipo por la radio mientras cambia. Sin dependencias gráficas.
import { WEATHER } from '../engine/index.ts';
import { cambios, cielo, duracion, prevision, semilla, suelo } from './cielo.js';
import { makeTrack } from './trackdata.js';
const hechos = new Map();
/** El tiempo de una carrera: con la misma semilla, siempre el mismo. */
export function tiempoDe(id, weather, laps, seed) { const k = [id, weather, laps, seed].join('|'); let q = hechos.get(k); if (!q) { hechos.set(k, q = cielo(weather, { seed, secs: duracion(makeTrack(id), laps) })); if (hechos.size > 60) hechos.delete(hechos.keys().next().value); } return q; }
/** La semilla de una carrera del modo carrera: el circuito y la semana, así la previsión que ves antes es la de la carrera que corres. */
export const semillaDe = (q, abs) => semilla(q.track, abs, q.weather.length);
/** ¿Puede cambiar el tiempo durante la carrera con ese cielo? */
export const cambia = w => ['cambiante', 'lluvia', 'tormenta', 'nieve'].includes(w);
/** La previsión de una carrera, contada por alguien de ese nivel. */
export const previsionDe = (id, weather, laps, seed, lv) => prevision(weather, tiempoDe(id, weather, laps, seed), seed, lv);

const VIENE = { llueve: 'Va a empezar a llover', para: 'Va a dejar de llover', aprieta: 'Viene un chaparrón fuerte', afloja: 'Va a aflojar la lluvia', nieva: 'Va a empezar a nevar', despeja: 'Va a dejar de nevar' };
const YA = { llueve: 'Empieza a llover. Frena antes y no pises los pianos.', para: 'Ha dejado de llover. La trazada se secará primero.', aprieta: 'Llueve muy fuerte. Cuidado con los charcos.', afloja: 'Llueve menos.', nieva: 'Empieza a nevar. Suave con todo.', despeja: 'Ha dejado de nevar. Por la trazada se irá limpiando.' };
const FIRME = { seco: 'La trazada ya está casi seca. Fuera sigue resbalando.', mojado: 'La pista ya está mojada.', nieve: 'Ya hay nieve en la trazada.' };
/** Los nombres de las gomas, dichos por la radio. */
export const GOMAS = { Tire_Eco_Hard: 'las económicas', Tire_AllSeason: 'las de cuatro estaciones', Tire_Comfort_Standard: 'las de calle', Tire_Sport_Street: 'las deportivas', Tire_SemiSlick_Track: 'las semi-slick', Tire_Slick_Race: 'las slick', Tire_Rally_Gravel: 'las de tacos', Tire_Rain: 'las de lluvia', Tire_Snow_Chains: 'las de cadenas' };
/** Lo que avisa el equipo sobre el cielo, la pista y las gomas. Lo usa avisos.js. */
export class Parte {
  /** `lv`: nivel de quien habla, de 0 a 5: cuanto más sabe, antes avisa y más acierta. `juegos()`: las gomas que puedes montar, [{t, w}]. */
  constructor(R, me, lv, juegos) {
    const n = (R.weather.spec.secs || 0) % 7 / 7 - .5; Object.assign(this, { R, me, lv, juegos, look: 1, firme: suelo(R.weather), dice: -99, L: cambios(R.weather.spec).map((q, i) => ({ ...q, avisa: q.t - (14 + lv * 5) + n * (i % 2 ? -1 : 1) * (12 - lv * 2) })) });
  }
  /** Lo que conviene montar ahora: {t, gana, compensa}, o nada si no hay otras. */
  consejo() { const G = this.R.gomas, L = this.juegos().filter(q => q.t !== this.R.gomas?.puestasDe(this.me)); if (!G || !L.length) return null; const q = G.compara(this.me, L, .35 + .13 * this.lv)[0], n = q.gana - G.parada(); return { ...q, neto: n, compensa: n > 3 }; }
  /** Una vez por segundo. `di(texto, urgente)`. */
  mira(di) {
    const { R, me } = this, W = R.weather; if (!W.live || R.t < this.look || R.state !== 'race') return; this.look = R.t + 1; if (me.pit) return;
    for (const q of this.L) { if (!q.a && R.t > q.avisa && q.t - R.t > 4) { q.a = 1; di(`${VIENE[q.k]} en unos ${Math.max(5, Math.round((q.t - R.t) / 5) * 5)} segundos.`); } if (!q.b && R.t > q.t + 3) { q.a = q.b = 1; di(YA[q.k], true); } }
    const s = suelo(W); if (s !== this.firme) { this.viene = this.firme; this.firme = s; this.nuevo = R.t + 1.5; } const cambio = !!this.nuevo && R.t >= this.nuevo; if (this.nuevo && !cambio) return; this.nuevo = 0; const firme = s === 'mojado' && this.viene === 'nieve' ? 'La nieve de la trazada ya es agua.' : FIRME[s], G = R.gomas; if (!G || !G.abre && !R.pits?.long) { if (cambio) di(firme); return; }
    if (cambio || R.t - this.dice > 40) { const c = this.consejo(), abre = G.abre && !this.abierto; if (abre) this.abierto = true; if (!c) { if (cambio) di(`${firme} No llevas otras gomas: cuida las que tienes.`); this.dice = R.t; return; }
      if (cambio || abre || c.compensa && c.t !== this.ultimo) { this.dice = R.t; this.ultimo = c.compensa ? c.t : null; di(`${cambio ? firme + ' ' : ''}${c.compensa ? `${G.abre && !R.pits.long && abre ? 'Boxes abiertos. ' : ''}Con ${GOMAS[c.t]} ganas unos ${Math.max(5, Math.round(c.neto / 5) * 5)} segundos: entra a cambiarlas.` : cambio ? 'Parar no compensa: sigue con las que llevas.' : 'Boxes abiertos para cambiar gomas, pero ahora no compensa.'}`, true); } }
  }
}
export { WEATHER };
