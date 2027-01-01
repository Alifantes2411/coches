// Llantas, alerones, colas de escape y muestras de mecánica de otros autores (créditos en el README). Los prepara tools/piezas.mjs; aquí se ajustan a la medida de cada coche.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { read } from './horno.js';
import { mat } from './mats.js';
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** El archivo trae dos bloques seguidos con el formato de horno.js: el de tools/piezas.mjs y, detrás, el de tools/blender/tuning.mjs. */
async function abre() {
  const tag = document.getElementById('coche-piezas'); if (!tag) throw new Error('faltan las piezas'); const b = atob(tag.textContent.trim()), src = Uint8Array.from(b, c => c.charCodeAt(0)); tag.remove();
  const [buf] = await Promise.all([new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), MeshoptDecoder.ready]), n = new Uint32Array(buf, 0, 1)[0], { bufs } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), fin = 4 + n + (-n & 3) + bufs.reduce((m, [o, l]) => Math.max(m, o + l + (-l & 3)), 0);
  const A = read(buf), B = buf.byteLength > fin ? read(buf.slice(fin)) : {}; return { ...A, ...B, rims: { ...A.rims, ...B.rims } };
}
let P = null, wait; export const loadPieces = () => wait ||= abre().then(T => { P = T; });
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

/** Alerón modelado en Blender (tools/blender/tuning.py) sobre el borde del techo o del maletero: todo va a escala, y lo que queda por debajo del ala se estira hasta tocar la chapa. Si la chapa es corta, como en los que tienen la luneta hasta atrás, los pies se estrechan para caber. */
export function fitAla(M, add, id) {
  const q = P?.alas?.[id]; if (!q) return; const E = M.edge, half = M.T.spec.halfWidth * .80, w = q.apoyo ? Math.min(half, (E.at(-1)[2] - .010) / q.apoyo) : half, [px, pz, pf] = q.pie, e = E[Math.min(E.length - 1, Math.round(pz * w / .02))], x0 = e[0] + .030 - px * w, top = E[0][1] + q.under * w + (M.deck && !q.baja ? .075 : 0), R = .03; // R: los pies no se deforman
  const largo = (pf - px) * w; let hay = 0; while (hay < .40 && [0, .03, .06].every(d => M.top.at(e[0] + .012 + hay, pz * w - d) !== null)) hay += .005; const cabe = hay + .008 >= largo + .030, a = cabe ? .030 : .012, s = cabe ? 1 : (hay + .008 - a) / largo; if (s < (q.baja ? .45 : .28)) M.mal = 'apoyo';
  const roof = (x, z) => M.top.at(clamp(x, e[0] + .012, M.deck ? e[0] + .40 : M.cx + .2), z) ?? e[1], pega = !!q.apoyo, pie = x => e[0] + a + (x - px) * w * s;
  const at = (x, y, z) => { const Z = z * w; let X = q.baja ? pie(x) : x0 + x * w; if (y >= q.under || !pega && Math.abs(z) > .80) return [X, top + (y - q.under) * w, Z]; const t = y < R ? 0 : (y - R) / (q.under - R); X = pie(x) + (X - pie(x)) * t; const r = roof(X, Math.abs(Z)) - .002; return [X, y < R ? r + y * w : r + R * w + (top - r - R * w) * t, Z]; };
  for (const [m, g] of Object.entries(q.mallas)) add({ geo: () => moved(g, at) }, m, 0);
}
/** Faldón o labio modelado en Blender a lo largo de un camino de la carrocería (`camino`: [{p, o}], de una punta a otra), y su reflejo. `baja`: metros que puede bajar, en los hondos. */
export function fitTira(M, add, id, camino, baja = 0, afina = 0) { // `afina`: metros en los que se estrecha hacia cada punta, para no acabar en un corte
  const q = P?.tiras?.[id]; if (!q) return; const n = camino.length - 1, k = q.hondo ? baja / q.hondo : 1, unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, C = Array.from({ length: n + 1 }, (_, i) => unit(camino[Math.min(n, i + 1)].p.map((v, j) => v - camino[Math.max(0, i - 1)].p[j])));
  const medida = camino.reduce((s, c, i) => i ? s + Math.hypot(...c.p.map((v, j) => v - camino[i - 1].p[j])) : 0, 0), m0 = camino[n >> 1].o, d0 = C[n >> 1], gira = -d0[2] * m0[0] + d0[0] * m0[2] < 0; // el costado se recorre al revés que el dibujo: hay que dar la vuelta a los triángulos
  for (const [m, g] of Object.entries(q.mallas)) add({ geo: () => {
    const A = g.attributes.position.array, N = g.attributes.normal.array, I = g.index?.array, nv = A.length / 3, c = I ? I.length : nv, V = new Float32Array(nv * 6), p = new Float32Array(c * 6), v = new Float32Array(c * 6);
    for (let i = 0; i < nv; i++) { const f = clamp(A[i * 3] / q.largo, 0, 1) * n, h = Math.min(n - 1, Math.floor(f)), t = f - h, a = camino[h], b = camino[h + 1], ox = a.o[0] + (b.o[0] - a.o[0]) * t, oz = a.o[2] + (b.o[2] - a.o[2]) * t, dx = C[h][0] + (C[h + 1][0] - C[h][0]) * t, dz = C[h][2] + (C[h + 1][2] - C[h][2]) * t, y = A[i * 3 + 1], z = A[i * 3 + 2], ny = N[i * 3 + 1]; let nx = N[i * 3], nz = N[i * 3 + 2], e = 1; if (afina && z > 0) { const u = A[i * 3] / q.largo * medida, s = Math.min(u, medida - u), v = clamp(s / afina, 0, 1), de = v < 1 ? .62 * 6 * v * (1 - v) / afina * (u < medida - u ? 1 : -1) : 0; e = .38 + .62 * v * v * (3 - 2 * v); nx -= nz * z * de / e; nz /= e; } const zz = z > 0 ? z * e : z, ex = dx * nx + ox * nz, ez = dz * nx + oz * nz, l = Math.hypot(ex, ny, ez) || 1, w = i * 6;
      V[w] = a.p[0] + (b.p[0] - a.p[0]) * t + ox * zz; V[w + 1] = a.p[1] + (b.p[1] - a.p[1]) * t + (y < 0 ? y * k : y); V[w + 2] = a.p[2] + (b.p[2] - a.p[2]) * t + oz * zz; V[w + 3] = ex / l; V[w + 4] = ny / l; V[w + 5] = ez / l; }
    for (let i = 0; i < c; i++) for (let s = 0; s < 2; s++) { const j = i % 3, w = (i - j + (gira === !s && j ? 3 - j : j) + c * s) * 3, e = (I ? I[i] : i) * 6, z = s ? -1 : 1; p[w] = V[e]; p[w + 1] = V[e + 1]; p[w + 2] = V[e + 2] * z; v[w] = V[e + 3]; v[w + 1] = V[e + 4]; v[w + 2] = V[e + 5] * z; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(v, 3)); return G; } }, m, 0);
}

/** Capó o techo modelado en Blender: sigue la curva de la chapa entre `a` y `b` (metros a lo largo del coche). Con `libre`, lo que pasa de esa altura va recto, por encima de lo más alto que tiene debajo, y las patas se estiran hasta la chapa. */
export function fitTapa(M, add, id, a, b, part = 0) {
  const q = P?.tapas?.[id]; if (!q) return; const hay = b - a, s = Math.min(1, hay / q.largo); if (s < .66) { M.mal = part ? 'capó' : 'techo'; return; } const x0 = a + (hay - q.largo * s) * q.sitio, kz = Math.min(1, M.T.spec.halfWidth / .86), E = .012;
  const cruda = (x, z) => { for (let w = Math.min(z, .8); w >= 0; w -= .02) { const y = M.top.at(x, w); if (y !== null) return y; } return null; }, C = new Map(), f = (x, z) => { z = Math.abs(z); const k = Math.round(x * 500) * 4096 + Math.round(z * 500); let v = C.get(k); if (v === undefined) { const c = cruda(x, z) ?? M.top.at(clamp(x, M.roof[0], M.roof[1]), 0) ?? 1, t = (x1, z1) => { const y = cruda(x1, Math.abs(z1)); return y === null || Math.abs(y - c) > .03 ? c : y; }; C.set(k, v = (c * 2 + t(x + E, z) + t(x - E, z) + t(x, z + E) + t(x, z - E)) / 6); } return v; };
  let alto = 0; if (q.libre) for (const g of Object.values(q.mallas)) { const A = g.attributes.position; for (let i = 0; i < A.count; i++) if (A.getY(i) < .01) alto = Math.max(alto, f(x0 + A.getX(i) * s, A.getZ(i) * kz)); }
  for (const [m, g] of Object.entries(q.mallas)) add({ geo: () => {
    const A = g.attributes.position.array, N = g.attributes.normal.array, I = g.index?.array, c = I ? I.length : A.length / 3, D = q.espejo ? 2 : 1, p = new Float32Array(c * 3 * D), v = new Float32Array(c * 3 * D), nv = A.length / 3, V = new Float32Array(nv * 6);
    for (let i = 0; i < nv; i++) { const x = x0 + A[i * 3] * s, y = A[i * 3 + 1], z = A[i * 3 + 2] * kz, t = q.libre ? clamp((y - .01) / (q.libre - .01), 0, 1) : 0, w = f(x, z), k = 1 - t, dx = (f(x + .016, z) - f(x - .016, z)) / .032 * k, dz = (f(x, z + .016) - f(x, z - .016)) / .032 * k, ny = N[i * 3 + 1], nx = N[i * 3] / s - dx * ny, nz = N[i * 3 + 2] / kz - dz * ny, l = Math.hypot(nx, ny, nz) || 1; V.set([x, y + w * k + alto * t, z, nx / l, ny / l, nz / l], i * 6); }
    for (let i = 0; i < c; i++) for (let d = 0; d < D; d++) { const j = i % 3, to = (i - j + (d && j ? 3 - j : j) + c * d) * 3, e = (I ? I[i] : i) * 6, r = d ? -1 : 1; p[to] = V[e]; p[to + 1] = V[e + 1]; p[to + 2] = V[e + 2] * r; v[to] = V[e + 3]; v[to + 1] = V[e + 4]; v[to + 2] = V[e + 5] * r; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(v, 3)); return G; } }, m, part);
}
/** Mallas de una tira de Blender; las de los pasos de rueda las coloca src/cars/embellece.js. */
export const tiraDe = id => P?.tiras?.[id];
/** Dónde sale cada tubo, de lado a lado, con la cola de escape elegida o con la de serie. */
export const pipesOf = (s, tips) => TIPS[tips] ? TIPS[tips][1](s).flatMap(z => tips === 'bote' ? [z] : [z - .045, z + .045]) : s.bocas ? s.bocas : (s.twin ? [-s.twin, s.twin] : [0]).map(d => s.exhaust[2] + d);
/** El centro de la salida de serie: el de sus dos tubos si van juntos y, si hay a los dos lados, la de la derecha. */
const salida = s => { const B = s.bocas; if (!B?.length) return s.exhaust[2]; const m = Math.max(...B), L = B.filter(z => m - z < .2); return L.reduce((a, b) => a + b, 0) / L.length; };
const TIPS = { bote: ['bote', s => { const z = salida(s), t = s.track - (s.tyreW || .2) / 2 - .105; return [Math.sign(z) * Math.min(Math.abs(z), t)]; /* gordo: que no roce la rueda */ }], doble: ['doble', s => [salida(s)]], central: ['doble', () => [0]], cuatro: ['doble', () => [-.41, .41]] };
/** Centros de los grupos de tubos de la cola `id`: de ahí salen los fogonazos. */
export const salidas = (s, id) => TIPS[id]?.[1](s) || null;
/** Altura a la que queda la cola `id` y hueco que pide a cada lado del centro de un tubo. */
export const sitioCola = (M, id) => { const s = M.T.spec, name = TIPS[id]?.[0]; if (!name) return { y: s.exhaust[1], w: .064 }; const h = name === 'bote' ? .080 : .038; return { y: Math.max(.125 + h, Math.min(s.exhaust[1], M.yR - h * .35)), w: name === 'bote' ? .096 : .064 }; };
/** Cuánto más hueco pide la cola puesta que un tubo de serie. */
export const anchoCola = M => sitioCola(M, M.tips).w - .064;
/** Cola de escape bajo el paragolpes: asoma lo justo y no toca el suelo. */
export function fitTips(M, id) {
  const [name, at] = TIPS[id] || [], q = P?.tips[name]; if (!q) return null; const s = M.T.spec, { y } = sitioCola(M, id);
  return mergeGeometries(at(s).map(z => { let x = 9; for (const d of [-.06, 0, .06]) for (const e of [.02, .06]) x = Math.min(x, M.rear.at(Math.abs(z + d), M.yR + e) ?? 9); if (x > 0) x = s.exhaust[0]; return moved(q, (a, b, c) => [x - .030 + a, y + b, z + c]); }));
}
/** Muestra suelta de una pieza de mecánica, centrada y de radio 1. */
export const samplePart = id => P?.parts[id] || null;
/** Llanta y cola de escape sueltas. */
export const sampleRim = id => P?.rims[id]?.near || null, sampleTip = id => { const [n] = TIPS[id] || [], q = P?.tips[n]; return !q ? null : id === 'cuatro' ? mergeGeometries([-.10, .10].map(z => q.clone().translate(0, 0, z))) : q; };
