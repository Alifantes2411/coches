// Circuitos y clima: datos del motor de física. `HALF` es la media anchura del asfalto en los de velocidad; cada circuito lleva la suya en `half`.
import { Corridor, SOAKED, TRACKS, WEATHER, Weather, materials } from '../engine/index.ts';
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
export const makeTrack = (id = 'autodromo') => made[id] ||= new Corridor(TRACKS[id]);
