// Llantas, alerones, colas de escape y muestras de mecánica de otros autores (créditos en el README). Los prepara tools/piezas.mjs; aquí se ajustan a la medida de cada coche.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { unpack } from './horno.js';
import { mat } from './mats.js';
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let P = null, wait; export const loadPieces = () => wait ||= unpack('piezas').then(T => { P = T; });
/** Copia que comparte todo con la original menos la posición. */
function moved(g, f) { const o = new THREE.BufferGeometry(), A = g.attributes.position, p = new Float32Array(A.count * 3); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); for (let i = 0; i < A.count; i++) { const q = f(A.getX(i), A.getY(i), A.getZ(i)); p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; } o.setAttribute('position', new THREE.BufferAttribute(p, 3)); return o; }

/** Llanta `id` a la medida de un modelo: {near, far, inner, veil, map, pitch}, o null si no hay tal llanta. */
export function fitRim(T, id) {
  const q = P?.rims[id]; if (!q) return null; const C = T.rims ||= {}; if (C[id]) return C[id]; const s = T.spec, r = s.rimR || .196, h = s.tyreW / 2, z0 = h * .90, k = r + .003, put = g => moved(g, (x, y, z) => [x * k, y * k, z * k + z0]);
  // el borde de serie taparía el de la llanta nueva: se quita y se deja el resto del freno y del tambor
  const g = T.wheel.group.children[1].geometry, A = g.attributes.position, I = g.index?.array || Uint32Array.from({ length: A.count }, (_, i) => i), L = [], lip = i => Math.hypot(A.getX(i), A.getY(i)) > r - .036 && A.getZ(i) > h * .40; for (let i = 0; i < I.length; i += 3) if (!(lip(I[i]) && lip(I[i + 1]) && lip(I[i + 2]))) L.push(I[i], I[i + 1], I[i + 2]); const inner = new THREE.BufferGeometry(); for (const n in g.attributes) inner.setAttribute(n, g.attributes[n]); inner.setIndex(L);
  const veil = new THREE.LatheGeometry(q.dish.map((z, i) => new THREE.Vector2(Math.max(.0005, (r - .004) * i / 14), z * k + z0 + .002)), 40); veil.rotateX(PI / 2); { const V = veil.attributes.position, U = veil.attributes.uv; for (let i = 0; i < V.count; i++) U.setXY(i, .5 + V.getX(i) / r / 2, .5 + V.getY(i) / r / 2); }
  return C[id] = { near: put(q.near), far: put(q.far), inner, veil, map: mat('blur', 198, q.cover).map, pitch: 2 * PI / q.n };
}

/** Alerón `id` sobre el borde del techo. `M`: medidas de la carrocería (tuning.js); los soportes se estiran hasta tocar la chapa. */
export function fitWing(M, add, id) {
  const q = P?.wings[id]; if (!q) return; const E = M.edge, w = q.flat ? Math.min(M.T.spec.halfWidth * .80, E.at(-1)[2] + .015) : M.T.spec.halfWidth * .80, [fx, fz] = q.foot, e = E[Math.min(E.length - 1, Math.round(fz * w / .02))], x0 = e[0] + .030 - fx * w, top = E[0][1] + (M.deck ? clamp(q.under * w, .16, .24) : clamp(q.under * w, .10, .15));
  { let n = 0, k = 0; for (const g of [q.kit, q.feet]) if (g) { const A = g.attributes.position; for (let i = 0; i < A.count; i += 3) if (A.getY(i) < (q.flat ? .02 : .04)) { n++; if (M.top.at(clamp(x0 + A.getX(i) * w, e[0] + .012, 9), Math.abs(A.getZ(i) * w)) === null) k++; } } if (n && k > n * .25) M.mal = 'apoyo'; }
  const roof = (x, z) => M.top.at(clamp(x, e[0] + .012, M.deck ? e[0] + .40 : M.cx + .2), z) ?? e[1]; // por detrás del borde ya no hay chapa: manda el borde
  const at = q.flat ? (x, y, z) => { const X = x0 + x * w, Z = z * w, r = roof(X, Math.max(.09, Math.abs(Z))); return [X, r - .006 + y * w, Z]; } : (x, y, z) => { const X = x0 + x * w, Z = z * w, free = top + (y - q.under) * w; if (y >= q.under || Math.abs(z) > .80) return [X, free, Z]; const t = y / q.under; return [X, roof(X, Math.abs(Z)) * (1 - t) + top * t - .003 * (1 - t), Z]; };
  for (const [g, m] of [[q.kit, 'kit'], [q.feet, 'metal']]) if (g) add({ geo: () => { const o = moved(g, at); return o; } }, m, 0);
}

/** Dónde sale cada tubo, de lado a lado, con la cola de escape elegida o con la de serie. */
export const pipesOf = (s, tips) => tips === 'central' ? [-.045, .045] : tips === 'cuatro' ? [-.455, -.365, .365, .455] : tips === 'doble' ? [s.exhaust[2] - .045, s.exhaust[2] + .045] : s.bocas ? s.bocas : (s.twin ? [-s.twin, s.twin] : [0]).map(d => s.exhaust[2] + d);
const TIPS = { bote: ['bote', s => [s.exhaust[2]]], doble: ['doble', s => [s.exhaust[2]]], central: ['doble', () => [0]], cuatro: ['doble', () => [-.41, .41]] };
/** Cola de escape bajo el paragolpes: asoma lo justo y no toca el suelo. */
export function fitTips(M, id) {
  const [name, at] = TIPS[id] || [], q = P?.tips[name]; if (!q) return null; const s = M.T.spec, h = name === 'bote' ? .080 : .038, y = Math.max(.125 + h, Math.min(s.exhaust[1], M.yR - h * .35));
  return mergeGeometries(at(s).map(z => { let x = 9; for (const d of [-.06, 0, .06]) for (const e of [.02, .06]) x = Math.min(x, M.rear.at(Math.abs(z + d), M.yR + e) ?? 9); if (x > 0) x = s.exhaust[0]; return moved(q, (a, b, c) => [x - .030 + a, y + b, z + c]); }));
}
/** Muestra suelta de una pieza de mecánica, centrada y de radio 1. */
export const samplePart = id => P?.parts[id] || null;
/** Llanta y cola de escape sueltas. */
export const sampleRim = id => P?.rims[id]?.near || null, sampleTip = id => { const [n] = TIPS[id] || [], q = P?.tips[n]; return !q ? null : id === 'cuatro' ? mergeGeometries([-.10, .10].map(z => q.clone().translate(0, 0, z))) : q; };
