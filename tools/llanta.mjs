// Acaba una llanta ya centrada, de radio 1 y con el borde de fuera en 0: la aplasta si no cabe delante del freno, tapa el buje, la aligera y saca el velo de la llanta girando. Lo usan tools/piezas.mjs, con las de otros autores, y tools/blender/tuning.mjs, con las de Blender.
import * as THREE from 'three'; import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { MeshoptSimplifier } from 'meshoptimizer'; import { pack } from '../src/cars/paint.js';
const PI = Math.PI, DARK = { color: '#16171a', rough: .45, metal: .5 };
/** Malla con `tris` triángulos como mucho y las aristas vivas. */
export function light(P, tris, crease = .62) {
  tris = Math.floor(tris);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g = mergeVertices(g, 2e-4); let I = Uint32Array.from(g.index.array);
  if (I.length / 3 > tris) [I] = MeshoptSimplifier.simplify(I, g.attributes.position.array, 3, tris * 3, tris < 2000 ? .12 : .02); if (tris < 2000 && I.length / 3 > tris * 1.5) [I] = MeshoptSimplifier.simplifySloppy(I, g.attributes.position.array, 3, null, tris * 3, .2); g.setIndex(new THREE.BufferAttribute(I, 1)); return toCreasedNormals(g, crease);
}
/** Mapa de fondo visto de frente: la z más cercana en cada punto de un cuadrado de -1 a 1. */
const N = 400, u = v => (v + 1) / 2 * (N - 1); function depth(list) {
  const Z = new Float32Array(N * N).fill(-9); for (const P of list) for (let i = 0; i < P.length; i += 9) { const [ax, ay, az, bx, by, bz, ex, ey, ez] = P.slice(i, i + 9), A = [u(ax), u(ay)], B = [u(bx), u(by)], C = [u(ex), u(ey)], T = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(T) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(N - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(N - 1, Math.max(A[0], B[0], C[0])); x++) { const k = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / T, l = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / T; if (k < 0 || l < 0 || k + l > 1) continue; const z = az + (bz - az) * k + (ez - az) * l; if (z > Z[y * N + x]) Z[y * N + x] = z; } }
  return Z;
}
const REACH = .152; // lo que puede entrar la llanta sin tocar la pinza, en radios
/** `parts`: [[triángulos, acabado]…]; `R`: n, radios que se repiten; tris, tope de triángulos; lip, fondo del labio en las de garganta honda. */
export function acabaLlanta(id, parts, R) {
  // hasta dónde llegan los radios por detrás: si no caben delante del freno, se aplasta el fondo
  const Z0 = depth(parts.map(q => q[0])), D = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x / (N - 1) * 2 - 1, y / (N - 1) * 2 - 1), z = Z0[y * N + x]; if (d > .22 && d < .78 && z > -.6 + (R.lip ? R.lip - .055 : 0)) D.push(-z); } D.sort((a, b) => a - b); const deep = D[Math.floor(D.length * .96)], s = Math.min(1, REACH * .80 / deep), cut = -REACH * 1.05;
  // tapa del buje: los originales traen un agujero
  { const hole = []; for (const [P] of parts) for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i], P[i + 1]); if (d < .16) hole.push(P[i + 2]); } const zc = (hole.length ? hole.reduce((a, b) => Math.max(a, b), -9) : -.1) - .012, L = [], c = .125; for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI; L.push(0, 0, zc, c * Math.cos(a), c * Math.sin(a), zc - .012, c * Math.cos(b), c * Math.sin(b), zc - .012); } parts.push([L, DARK]); }
  const total = parts.reduce((t, [P]) => t + P.length / 9, 0), pieces = q => pack(parts.map(([P, f]) => { const L = []; for (let i = 0; i < P.length; i += 9) if (Math.max(P[i + 2], P[i + 5], P[i + 8]) * s > cut) for (let k = 0; k < 9; k++) L.push(k % 3 === 2 ? Math.max(P[i + k] * s, cut * 1.02) : P[i + k]); return [L, f]; }).filter(([L]) => L.length).map(([L, f], _, A) => { const n = A.reduce((t, [M]) => t + M.length / 9, 0); return [light(L, Math.max(60, q * L.length / 9 / n)), f]; })).geo, near = pieces(R.tris || 9000), far = pieces(1300);
  // del mapa de fondo salen el polvo de los rincones y el velo de la llanta girando
  const Z = depth([near.attributes.position.array]);
  const ring = (d, f) => { let t = 0; for (let k = 0; k < 180; k++) t += f(Z[Math.round(u(d * Math.sin(k * PI / 90))) * N + Math.round(u(d * Math.cos(k * PI / 90)))]); return t / 180; }, cover = Array.from({ length: 49 }, (_, i) => +ring(Math.min(.985, i / 48), z => z > cut * .97 ? 1 : 0).toFixed(3)), dish = Array.from({ length: 15 }, (_, i) => { const d = Math.min(.985, Math.max(.03, i / 14)), c = ring(d, z => z > cut * .97 ? 1 : 0); return c ? ring(d, z => z > cut * .97 ? z : 0) / c : null; }); for (let i = 0; i < 15; i++) dish[i] ??= dish[i - 1] ?? dish.find(v => v !== null);
  for (const g of [near, far]) { const Q = g.attributes.position, M = g.attributes.aM; for (let i = 0; i < Q.count; i++) { const d = Math.hypot(Q.getX(i), Q.getY(i)), at = dish[Math.min(14, Math.round(d * 14))]; M.setW(i, Math.min(.33, Math.max(0, .30 * Math.min(1, (at - Q.getZ(i) - .02) / .09)) + .04 * Math.max(0, 1 - d / .4))); } }
  console.log(id.padEnd(9), Math.round(total), '->', near.attributes.position.count / 3, 'y', far.attributes.position.count / 3, 'triángulos; fondo', deep.toFixed(3), 'escala', s.toFixed(2)); return { near, far, cover, dish: dish.map(v => +v.toFixed(4)), n: R.n };
}
