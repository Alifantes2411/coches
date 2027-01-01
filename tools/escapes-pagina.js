// La página de tools/escapes.mjs: carga un coche como el juego y prueba en él cada cola de escape con cada trasera.
import './blender/juego.js';
import { loadModel, dropModel, modelOf } from '../src/cars/car.js';
import { encajaCola, restosDeSerie } from '../src/cars/encaja.js';
window.prueba = async (id, traseras, colas) => { await loadModel(id); const T = modelOf(id), mal = []; if (!T) throw new Error('sin modelo'); let n = 0; if (!T.spec.ev) { const r = restosDeSerie(T); if (r) mal.push(`restos del escape de serie: ${r} triángulos`); for (const t of traseras) for (const c of colas) { n++; const w = encajaCola(T, t, c); if (w) mal.push(`${t} + ${c}: ${w}`); } } dropModel(id); return { n, mal }; };
