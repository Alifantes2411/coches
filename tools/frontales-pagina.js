// La parte de navegador de tools/frontales.mjs: cuánto de cada delantera queda metido en el paragolpes, mirando el coche de frente, de tres cuartos y casi de lado.
import './blender/juego.js';
import { dropModel, loadModel, modelOf } from '../src/cars/car.js';
import { mallasN } from '../src/cars/coche3d.js';
import { TALLER } from '../src/cars/tuning.js';

const P = .004, W = 640, H = 240, CERCA = .07, GIROS = [0, .7, 1.25].map(a => ({ c: Math.cos(a), s: Math.sin(a) }));

/** Pinta mallas en una rejilla de 4 mm y guarda lo más cercano de cada casilla. `T`: [posiciones, índice, primero, cuántos, ejes del coche]. */
function pinta(T, { c, s }) {
  const Z = new Float32Array(W * H).fill(-99);
  for (const [A, ix, i0, n, coche] of T) for (let i = i0; i < i0 + n; i += 3) {
    const [a, b, d] = [0, 1, 2].map(k => { const j = (ix ? ix[i + k] : i + k) * 3, [x, y, z] = coche ? [A[j + 2], A[j + 1], -A[j]] : [A[j], A[j + 1], A[j + 2]]; return [(z * c - (x - 2) * s) / P + W / 2, y / P, x * c + z * s]; });
    const D = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (Math.abs(D) < 1e-9) continue;
    const u1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], d[0]))), v1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], d[1])));
    for (let v = Math.max(0, Math.ceil(Math.min(a[1], b[1], d[1]))); v <= v1; v++) for (let u = Math.max(0, Math.ceil(Math.min(a[0], b[0], d[0]))); u <= u1; u++) { const l = ((b[1] - d[1]) * (u - d[0]) + (d[0] - b[0]) * (v - d[1])) / D, m = ((d[1] - a[1]) * (u - d[0]) + (a[0] - d[0]) * (v - d[1])) / D; if (l < 0 || m < 0 || l + m > 1) continue; const z = l * a[2] + m * b[2] + (1 - l - m) * d[2], k = v * W + u; if (z > Z[k]) Z[k] = z; }
  }
  return Z;
}
/** Quita los bordes: una raya de menos de 2 cm no cuenta como pieza tapada. */
const sinBordes = M => { for (let r = 0; r < 2; r++) { const B = new Uint8Array(M.length); for (let i = W; i < M.length - W; i++) B[i] = M[i] & M[i - 1] & M[i + 1] & M[i - W] & M[i + W]; M = B; } return M; };

/** Centímetros cuadrados de cada delantera que quedan detrás del paragolpes, a menos de 7 cm. */
window.tapado = async (id, piezas) => {
  await loadModel(id); const T = modelOf(id), out = {}; if (!T.a) { dropModel(id); return null; }
  const M = TALLER.measure(T), cuerpo = mallasN(T.a, 1).cuerpo, coche = []; for (const m in cuerpo) for (const t of cuerpo[m].userData.tramos || []) if (!/Glass|Interior|Engine|Seat|Steering|^Wheel|^Tire/.test(t.pieza)) coche.push([cuerpo[m].attributes.position.array, cuerpo[m].index.array, t.i, t.ni, true]);
  const chapa = GIROS.map(g => pinta(coche, g));
  for (const f of piezas) { Object.assign(M, { mal: '', tips: 'serie', union: null, topes: null, aletas: false }); const K = []; TALLER.MAKE.front[f](M, s => { const g = s.geo(); K.push([g.attributes.position.array, null, 0, g.attributes.position.count, false]); }); if (M.mal) { out[f] = M.mal; continue; }
    let n = 0; GIROS.forEach((g, k) => { const Z = pinta(K, g), C = chapa[k], X = new Uint8Array(W * H); for (let i = 0; i < X.length; i++) { const e = C[i] - Z[i]; X[i] = Z[i] > -90 && e > 0 && e < CERCA; } n += sinBordes(X).reduce((a, b) => a + b, 0); }); out[f] = Math.round(n * P * P * 1e4); }
  dropModel(id); return out;
};
