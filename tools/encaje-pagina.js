// La página de tools/encaje.mjs: carga un coche como el juego y prueba en él cada pieza.
import './blender/juego.js';
import { loadModel, dropModel, modelOf } from '../src/cars/car.js';
import { encaja } from '../src/cars/encaja.js';
window.prueba = async (id, P) => { await loadModel(id); const T = modelOf(id), r = {}; if (!T) throw new Error('sin modelo'); for (const [s, k] of P) { const w = encaja(T, s, k); if (w) r[s + ':' + k] = w; } dropModel(id); return r; };
