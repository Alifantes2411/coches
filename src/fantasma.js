// Prueba contra tu fantasma: guarda por dónde pasó tu mejor vuelta de cada circuito y la vuelve a correr delante de ti. La parte de dibujo solo toca Three al crear el coche transparente.
import * as THREE from 'three';
const STEP = .2, KEY = 'juego-fantasmas', clamp = (v, a, b) => Math.max(a, Math.min(b, v)); // s entre muestras: entre una y otra se interpola sobre el circuito, así que sigue las curvas
/** Puntuación de una vuelta: 1000 es igualar la marca de referencia del circuito en esa categoría. */
export const score = (t, ref) => t > 0 ? Math.max(0, Math.round(1000 - (t / ref - 1) * 2500)) : 0;
export const MEDALS = [['oro', 'Oro', 975], ['plata', 'Plata', 910], ['bronce', 'Bronce', 800]];
export const medalOf = p => MEDALS.find(m => p >= m[2]) || null, timeFor = (pts, ref) => ref * (1 + (1000 - pts) / 2500);
export const ghostKey = (track, cls, arcade) => `${arcade ? 'a' : 'r'}${cls}-${track}`;
// ---------- grabar ----------
/** Va apuntando la vuelta en marcha: metros recorridos, distancia al eje y cuánto se cruza el coche. */
export class Tape {
  constructor() { this.L = []; }
  reset() { this.L.length = 0; }
  push(t, s, lat, yaw) { while (this.L.length / 3 * STEP <= t) this.L.push(s, lat, yaw); }
  /** La vuelta, en texto corto. */
  save(len) { const n = this.L.length / 3, A = new Int16Array(n * 3); for (let i = 0; i < n; i++) { A[i * 3] = clamp(Math.round(this.L[i * 3] / len * 32000), -32000, 32767); A[i * 3 + 1] = clamp(Math.round(this.L[i * 3 + 1] * 100), -32000, 32000); A[i * 3 + 2] = clamp(Math.round(this.L[i * 3 + 2] * 5000), -32000, 32000); } return btoa(String.fromCharCode(...new Uint8Array(A.buffer))); }
}
/** La vuelta guardada: dónde estaba en cada momento y cuándo pasó por cada sitio. */
export class Lap {
  constructor(d, len, t) { this.len = len; this.t = t; const b = atob(d), U = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) U[i] = b.charCodeAt(i); const A = new Int16Array(U.buffer, 0, U.length >> 1); this.n = Math.floor(A.length / 3); this.s = new Float32Array(this.n + 1); this.lat = new Float32Array(this.n + 1); this.yaw = new Float32Array(this.n + 1); for (let i = 0; i < this.n; i++) { this.s[i] = A[i * 3] / 32000 * len; this.lat[i] = A[i * 3 + 1] / 100; this.yaw[i] = A[i * 3 + 2] / 5000; } this.s[this.n] = len; this.lat[this.n] = this.lat[this.n - 1]; this.yaw[this.n] = this.yaw[this.n - 1]; this.k = 0; }
  time(i) { return i < this.n ? i * STEP : this.t; }
  at(t, out = {}) { const i = clamp(Math.floor(t / STEP), 0, this.n - 1), a = this.time(i), b = Math.max(a + .01, this.time(i + 1)), f = clamp((t - a) / (b - a), 0, 1), m = (A) => A[i] + (A[i + 1] - A[i]) * f; out.s = m(this.s); out.lat = m(this.lat); out.yaw = m(this.yaw); return out; }
  /** Segundos que llevaba el fantasma al pasar por el metro `s`. */
  when(s) { let k = this.k; if (this.s[k] > s) k = 0; while (k < this.n - 1 && this.s[k + 1] <= s) k++; this.k = k; const a = this.s[k], b = this.s[k + 1]; return this.time(k) + (this.time(k + 1) - this.time(k)) * clamp((s - a) / Math.max(.01, b - a), 0, 1); }
}
// ---------- guardar: aparte de la configuración, que se escribe a menudo ----------
let shelf = null; const read = () => { if (shelf) return shelf; shelf = {}; try { const q = JSON.parse(localStorage.getItem(KEY)); for (const k in q || {}) if (/^[ar][PTX]-\w+$/.test(k) && q[k]?.t > 5 && Number.isFinite(q[k].t) && typeof q[k].d === 'string' && q[k].d.length > 40 && /^[\w+/=]+$/.test(q[k].d) && typeof q[k].m === 'string') shelf[k] = { t: q[k].t, d: q[k].d, m: q[k].m, c: /^#[0-9a-f]{6}$/i.test(q[k].c) ? q[k].c : '#ffffff', n: Math.max(1, q[k].n | 0) }; } catch { } return shelf; };
export const ghosts = () => read(), ghostOf = k => read()[k] || null;
/** Guarda la vuelta si es la mejor. Dice si lo era. */
export function keep(k, q) { const G = read(), was = G[k]; if (was) was.n++; const best = !was || q.t < was.t; if (best) G[k] = { ...q, n: was ? was.n : 1 }; try { localStorage.setItem(KEY, JSON.stringify(G)); } catch { } return best; }
// ---------- dibujo ----------
/** Copia transparente de un coche: la misma forma con un solo material que se deja ver a través. */
export function shade(car) {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: .34, depthWrite: true, fog: true, toneMapped: false }), inv = new THREE.Matrix4(); car.root.updateMatrixWorld(true); inv.copy(car.root.matrixWorld).invert(); const add = o => { if (!o?.geometry || !o.geometry.attributes.position?.count) return; const q = new THREE.Mesh(o.geometry, m); q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(inv, o.matrixWorld); q.frustumCulled = false; q.renderOrder = 4; g.add(q); };
  add(car.body); for (const w of car.wheels) add(w.face); g.userData.m = m; return g;
}
