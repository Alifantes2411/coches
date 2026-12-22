// Circuitos: datos del motor de física. `HALF` es la media anchura del asfalto, común a todos.
import { Corridor, TRACKS } from '../engine/index.ts';
export { blur, speedProfile } from '../engine/index.ts';
export const HALF = 6.2;
const made = {};
export const TRACK_IDS = Object.keys(TRACKS);
export const trackInfo = id => TRACKS[id];
export const makeTrack = (id = 'autodromo') => made[id] ||= new Corridor(TRACKS[id]);
