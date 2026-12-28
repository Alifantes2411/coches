// Pilotos vistos de lejos: el mismo cuerpo con la décima parte de triángulos. De cerca se usa siempre el completo.
import * as THREE from 'three';
const made = new WeakMap(), CELL = .022; // m: a quince metros, poco más de un píxel
/** Junta los vértices que caen en la misma casilla, sin mezclar huesos ni colores, y tira los triángulos que se quedan en nada. */
export function ligera(geo, cell = CELL) {
  const A = geo.attributes, P = A.position, C = A.aC, I = A.skinIndex, n = P.count, ix = geo.index, ids = new Map(), rep = [], at = new Uint32Array(n), sum = [], nor = [], N = A.normal;
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(P.getX(i) / cell)},${Math.round(P.getY(i) / cell)},${Math.round(P.getZ(i) / cell)},${I ? I.getX(i) : 0},${C ? C.array[i * C.itemSize] + ',' + C.array[i * C.itemSize + 1] + ',' + C.array[i * C.itemSize + 2] : ''}`;
    let q = ids.get(k); if (q === undefined) { ids.set(k, q = rep.length); rep.push(i); sum.push([0, 0, 0, 0]); nor.push([0, 0, 0]); } at[i] = q; const s = sum[q], m = nor[q]; s[0] += P.getX(i); s[1] += P.getY(i); s[2] += P.getZ(i); s[3]++; m[0] += N.getX(i); m[1] += N.getY(i); m[2] += N.getZ(i);
  }
  const T = [], seen = new Set(), t = ix ? ix.count : n; for (let i = 0; i + 2 < t; i += 3) { const [a, b, c] = [0, 1, 2].map(e => at[ix ? ix.getX(i + e) : i + e]); if (a === b || b === c || a === c) continue; const k = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`; if (seen.has(k)) continue; seen.add(k); T.push(a, b, c); }
  const o = new THREE.BufferGeometry(); for (const k in A) { const a = A[k], z = a.itemSize, v = new a.array.constructor(rep.length * z); rep.forEach((i, q) => { for (let e = 0; e < z; e++) v[q * z + e] = a.array[i * z + e]; }); o.setAttribute(k, new THREE.BufferAttribute(v, z, a.normalized)); }
  sum.forEach((s, q) => { o.attributes.position.setXYZ(q, s[0] / s[3], s[1] / s[3], s[2] / s[3]); const m = nor[q], l = Math.hypot(...m); if (l > 1e-4) o.attributes.normal.setXYZ(q, m[0] / l, m[1] / l, m[2] / l); });
  o.setIndex(T); o.boundingSphere = geo.boundingSphere; return o;
}
/** Pone al piloto de un coche el cuerpo ligero o el completo. */
export function pilotoLejos(car, far) {
  const d = car.driver, m = d?.mesh; if (!m || m.geometry === d.T.inside) return; const full = d.T.geo; let g = made.get(full); if (!far) { if (m.geometry !== full) m.geometry = full; return; }
  if (!g) made.set(full, g = ligera(full)); if (m.geometry !== g) m.geometry = g;
}
/** Los deja hechos en la pantalla de carga, para que no se note un tirón en la salida. */
export function preparaLejos(cars) { for (const c of cars) if (c.driver && !made.has(c.driver.T.geo)) made.set(c.driver.T.geo, ligera(c.driver.T.geo)); }
