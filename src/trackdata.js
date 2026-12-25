// Circuitos y clima: datos del motor de física. `HALF` es la media anchura del asfalto en los de velocidad; cada circuito lleva la suya en `half`.
import { Corridor, buildCentreline, SOAKED, TRACKS, WEATHER, Weather, materials } from '../engine/index.ts';
export { blur, gripMap, speedProfile } from '../engine/index.ts';
export const HALF = 6.2;
const made = {};
export const TRACK_IDS = Object.keys(TRACKS);
export const trackInfo = id => TRACKS[id];
/** Climas: id, nombre y nota. */
export const WEATHERS = Object.entries(WEATHER).map(([id, w]) => [id, w.name, w.note]);
export const makeWeather = (id = 'despejado') => new Weather(WEATHER[id] || WEATHER.despejado, materials, SOAKED);
/** Parte de tierra de un circuito, 0..1. */
export const dirtShare = id => (TRACKS[id].dirt || []).reduce((n, [a, b]) => n + b - a, 0);
/** Silueta y longitud de un circuito, sin construirlo entero: las galerías enseñan dieciocho de golpe y cada circuito tarda un cuarto de segundo. */
const shapes = {}; export const shapeOf = id => shapes[id] ||= (() => { const { points: P, length } = buildCentreline(TRACKS[id]), X = P.map(p => p[0]), Z = P.map(p => p[1]), x0 = Math.min(...X) - 20, z0 = Math.min(...Z) - 20, w = Math.max(...X) + 20 - x0, h = Math.max(...Z) + 20 - z0; return { len: length, box: `${x0 | 0} ${z0 | 0} ${w | 0} ${h | 0}`, d: 'M' + X.map((x, i) => i % 6 ? '' : `${x | 0} ${Z[i] | 0}`).filter(Boolean).join('L') + 'Z' }; })();
export const makeTrack = (id = 'autodromo') => made[id] ||= new Corridor(TRACKS[id]);
