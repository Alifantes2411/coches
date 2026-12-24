// Los coches de medidas libres se guardan a medias: solo el lado derecho (z > 0). Aquí se separa esa mitad al hornear y se rehace la otra al cargar.
import * as THREE from 'three';
/** Copia reflejada de una malla, con las caras vueltas del derecho. Las normales pueden ir en enteros. */
export function flip(g) {
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k]; if (k === 'position' || k === 'normal') { const b = a.clone(), A = b.array; for (let i = 2; i < A.length; i += 3) A[i] = -A[i]; o.setAttribute(k, b); } else o.setAttribute(k, a.clone()); }
  if (g.index) { const I = g.index.array.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } o.setIndex(new THREE.BufferAttribute(I, 1)); }
  else for (const k in o.attributes) { const a = o.attributes[k], A = a.array, n = a.itemSize; for (let i = 0; i < A.length; i += 3 * n) for (let q = 0; q < n; q++) { const t = A[i + q]; A[i + q] = A[i + n + q]; A[i + n + q] = t; } }
  return o;
}
/** Une dos mallas con los mismos datos. */
function join(a, b) {
  const o = new THREE.BufferGeometry(), n = a.attributes.position.count; for (const k in a.attributes) { const x = a.attributes[k], y = b.attributes[k], A = new x.array.constructor(x.array.length + y.array.length); A.set(x.array); A.set(y.array, x.array.length); o.setAttribute(k, new THREE.BufferAttribute(A, x.itemSize, x.normalized)); }
  if (a.index) { const x = a.index.array, y = b.index.array, I = n * 2 > 65535 ? new Uint32Array(x.length + y.length) : new Uint16Array(x.length + y.length); I.set(x); for (let i = 0; i < y.length; i++) I[x.length + i] = y[i] + n; o.setIndex(new THREE.BufferAttribute(I, 1)); } return o;
}
/** El coche entero a partir de su lado derecho. */
export const both = g => join(g, flip(g));
/** Une trozos de mallas de piezas ordenados por pieza. `L`: [malla, {pieza: [inicio, cuántos]}, reflejada]. Las piezas 4 y 5 son los espejos: al reflejar se cambian. */
export function merge(L) {
  const K = [...new Set(L.flatMap(([, r]) => Object.keys(r)))].map(Number), P = []; for (const [g, r, m] of L) for (const k in r) P.push([m ? { 4: 5, 5: 4 }[k] || +k : +k, g, r[k]]); P.sort((a, b) => a[0] - b[0]); let n = 0; for (const [, , r] of P) n += r[1];
  const o = new THREE.BufferGeometry(), range = {}; for (const k in L[0][0].attributes) { const a = L[0][0].attributes[k], A = new a.array.constructor(n * a.itemSize); let at = 0; for (const [, g, [s, c]] of P) { A.set(g.attributes[k].array.subarray(s * a.itemSize, (s + c) * a.itemSize), at); at += c * a.itemSize; } o.setAttribute(k, new THREE.BufferAttribute(A, a.itemSize, a.normalized)); }
  let at = 0; for (const [k, , r] of P) { (range[k] ||= [at, 0])[1] += r[1]; at += r[1]; } return { geo: o, range, K };
}
/** Separa las piezas `[malla, {part…}]` en las que van solas y las que tienen su gemela al otro lado (de esas queda la derecha). */
export function pairs(list) {
  const D = list.map(([g, f]) => { const a = g.attributes.position, A = a.array, c = [0, 0, 0], lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < A.length; i++) { const k = i % 3; c[k] += A[i]; lo[k] = Math.min(lo[k], A[i]); hi[k] = Math.max(hi[k], A[i]); } return { g, f, n: a.count, c: c.map(v => v / a.count), lo, hi }; }), one = [], two = [], gone = new Set(), near = (a, b) => Math.abs(a - b) < 6e-4, P = f => JSON.stringify([f.color, f.rough, f.metal, f.paint, { 4: 5 }[f.part] || f.part]);
  D.forEach((d, i) => { if (gone.has(i)) return; if (Math.abs(d.c[2]) > .004) { const j = D.findIndex((e, j) => j !== i && !gone.has(j) && e.n === d.n && near(e.c[2], -d.c[2]) && near(e.c[0], d.c[0]) && near(e.c[1], d.c[1]) && near(e.lo[2], -d.hi[2]) && near(e.lo[0], d.lo[0]) && near(e.hi[1], d.hi[1]) && P(e.f) === P(d.f)); if (j >= 0) { gone.add(i); gone.add(j); const r = d.c[2] > 0 ? d : D[j]; two.push([r.g, r.f]); return; } } one.push([d.g, d.f]); });
  return { one, two };
}
