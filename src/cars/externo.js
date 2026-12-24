// Coches cuya carrocería es de un artista 3D (créditos en el README). tools/coche3d.mjs deja el modelo en src/assets/modelos3d;
// aquí ocupa el sitio de la carrocería esculpida y hereda del juego el interior, las ruedas, los bajos y el motor.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { read } from './horno.js';
import { mat } from './mats.js';
import { pack } from './paint.js';
import { PART } from './damage.js';
const PI = Math.PI, GOT = {};
/** Deja listo el modelo de un coche antes de `sculpt`. `buf`: datos ya descomprimidos. */
export async function supply(id, buf) { await MeshoptDecoder.ready; GOT[id] = read(buf); }
/** Solo los triángulos que cumplen `ok(pieza, pintado)`, compartiendo los vértices. */
function only(g, ok) { const K = g.attributes.aP.array, M = g.attributes.aM.array, I = g.index.array, L = [], o = new THREE.BufferGeometry(); for (let i = 0; i < I.length; i += 3) if (ok(K[I[i]], M[I[i] * 4 + 2] > 127)) L.push(I[i], I[i + 1], I[i + 2]); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(L); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3); return o; }
/** Pone la carrocería del artista en la plantilla `T`. `under`: piezas de los bajos que se conservan. */
export function dress(id, spec, T, under) {
  const E = GOT[id]; if (!E) { if (spec.externo) throw new Error('falta src/assets/modelos3d/' + id + '.bin'); return T; }
  const flat = g => { g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }, X = spec.externo, zero = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)), box = g => { g.computeBoundingBox(); return g.boundingBox; };
  T.B = { ext: 1, body: E.body, glass: flat(E.glass), lamp: flat(E.lamp), low: { body: E.far, glass: E.glass }, skin: only(E.body, (k, p) => p && k !== PART.wing) }; T.shells = Object.fromEntries([1, 2, 3].map(k => [k, only(E.body, p => p === k)]));
  // retrovisores: la caja va con las piezas sueltas; la luna, aparte, con el dibujo invertido como en un espejo
  const F = (g, part) => { const o = g.toNonIndexed(), M = o.attributes.aM.array, C = o.attributes.aC.array, K = o.attributes.aP.array, L = new Map(), P = o.attributes.position.array, N = o.attributes.normal.array; for (let i = 0; i < K.length; i += 3) { const k = [K[i], ...M.subarray(i * 4, i * 4 + 4), ...C.subarray(i * 3, i * 3 + 3)].join(); if (!L.has(k)) L.set(k, { i, P: [], N: [] }); const q = L.get(k); q.P.push(...P.subarray(i * 3, i * 3 + 9)); q.N.push(...N.subarray(i * 3, i * 3 + 9)); } return [...L.values()].map(({ i, P, N }) => { const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return [h, { color: new THREE.Color(...[0, 1, 2].map(q => (C[i * 3 + q] / 255) ** 2)), rough: M[i * 4] / 255, metal: M[i * 4 + 1] / 255, paint: M[i * 4 + 2] > 127, part: part ?? K[i] }]; }); };
  T.mirrors = E.mirrors.map(({ part, geo }) => { const g = flat(geo.index ? geo.toNonIndexed() : geo), b = box(g), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 - (P.getZ(i) - c.z) / s.z, .5 + (P.getY(i) - c.y) / s.y); const h = Math.sign(c.z); return { side: h < 0 ? 'L' : 'R', geo: g, pos: [c.x - .05, c.y, c.z + h * .02], root: [c.x + .06, c.y - .04, c.z - h * s.z / 2], part }; });
  const K = pack([...under, ...F(E.mirror)]); T.kit = { geo: K.geo, range: K.range }; T.kitLow = K.geo; T.tail = pack(F(E.tail, 0)).geo; T.bulbs = E.bulbs; T.bowls = E.bowls; T.bucketGeo = null;
  // tercera luz de freno, por dentro de la luneta; matrículas y letras
  T.third = new THREE.BoxGeometry(.012, .016, .24).translate(...X.third, 0); T.rest = [];
  const put = (g, m, x, y, z, tilt, part) => { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; o.position.set(x, y, z); o.rotation.y = Math.sign(x) * PI / 2; o.rotation.x = tilt; o.updateMatrix(); T.rest.push({ geo: g.applyMatrix4(o.matrix), mat: m, part }); };
  for (const [x, y, tilt, part] of [X.plateF, X.plateR]) put(new THREE.BoxGeometry(.52, .112, .004, 46, 10, 1), mat('plate', spec.plate), x, y, 0, tilt, part); for (const [t, w, h, x, y, z, tilt, part, font] of X.words) put(new THREE.PlaneGeometry(w, h, 12, 2), mat('decal', t, font), x, y, z, tilt, part);
  belowRoof(T); return T;
}
/** El interior se hizo a la medida de la carrocería esculpida: lo que asome por el techo nuevo se baja hasta quedar debajo. */
function belowRoof(T) {
  const g = T.B.skin, P = g.attributes.position.array, I = g.index.array, C = .02, H = new Map(), key = (i, k) => i * 1000 + k; // altura de la chapa en casillas de 2 cm
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], y = Math.max(P[a + 1], P[b + 1], P[c + 1]); if (y < 1.05) continue; const D = (P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]); if (Math.abs(D) < 1e-9) continue; const X = [P[a], P[b], P[c]], Z = [P[a + 2], P[b + 2], P[c + 2]];
    for (let i = Math.ceil(Math.min(...X) / C); i * C <= Math.max(...X); i++) for (let k = Math.ceil(Math.min(...Z) / C); k * C <= Math.max(...Z); k++) { const x = i * C - X[0], z = k * C - Z[0], u = (z * (X[2] - X[0]) - x * (Z[2] - Z[0])) / D, v = (x * (Z[1] - Z[0]) - z * (X[1] - X[0])) / D; if (u < 0 || v < 0 || u + v > 1) continue; const h = P[a + 1] + u * (P[b + 1] - P[a + 1]) + v * (P[c + 1] - P[a + 1]), q = key(i, k); if (h > 1.05) H.set(q, Math.min(H.get(q) ?? 9, h)); } }
  const v = new THREE.Vector3(), M = new THREE.Matrix4(); T.inter.group.updateMatrixWorld(true);
  T.inter.group.traverse(o => { if (!o.isMesh) return; const A = o.geometry.attributes.position; let low = 0; for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld); if (v.y < 1.1) continue; const h = H.get(key(Math.round(v.x / C), Math.round(v.z / C))); if (h !== undefined && v.y > h - .014) { v.y = h - .014; v.applyMatrix4(M.copy(o.matrixWorld).invert()); A.setXYZ(i, v.x, v.y, v.z); low++; } } if (low) A.needsUpdate = true; });
}
