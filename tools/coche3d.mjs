// Convierte un coche hecho por un artista 3D (GLB de Sketchfab) en la carrocería de un coche del juego y la guarda en src/assets/modelos3d.
//   node tools/run.mjs coche3d delta|c3|p206|ibiza <carpeta con los GLB>      y después:  node tools/hornear.mjs delta
// El original no va en el repositorio. Autores y licencias, en el README.
import * as THREE from 'three'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { write } from '../src/cars/hornear.js'; import { PART } from '../src/cars/damage.js';
const PAINT = { paint: 1 }, BLACK = { color: '#0d0e0f', rough: .50 }, GLOSS = { color: '#0a0b0c', rough: .20 }, DARK = { color: '#050506', rough: .92 }, RUBBER = { color: '#0c0c0d', rough: .78 }, CHROME = { color: '#d5d8db', rough: .16, metal: 1 }, ORANGE = { color: '#c8500a', rough: .07 }, CLEAR = { color: '#cfd3d6', rough: .07, metal: .2 }, RED = { color: '#8e090c', rough: .07, lens: 1 };
const inside = (c, a, b) => [0, 1, 2].every(k => c.lo[k] >= a[k] && c.hi[k] <= b[k]);
/* Cada coche: archivo, escala, desplazamiento y `sort(malla, trozo)`, que dice qué es cada trozo suelto del original (medidas en metros, ya en ejes del juego:
   x adelante, y arriba, z a la derecha). Devuelve [destino, acabado, pieza] o nada para dejarlo fuera. */
const CARS = {
  delta: {
    file: 'delta_evo2', scale: [1.0012, 1, 1.05], move: [.0075, .0015, 0],
    sort(m, c) {
      const mid = c.lo.map((v, k) => (v + c.hi[k]) / 2), az = Math.abs(mid[2]), at = mid[0] > 1.45 && mid[1] < .56 ? PART.front : mid[0] < -1.45 && mid[1] < .565 && !(az > .66 && c.lo[1] < .2) ? PART.rear : mid[0] > 1 && mid[0] < 1.75 && c.lo[1] > .78 && az < .62 ? PART.hood : 0, side = mid[2] < 0 ? PART.left : PART.right;
      const mirror = az > .72 && mid[1] > .84 && mid[0] > .55 && mid[0] < .80 && c.hi[0] - c.lo[0] < .2;
      switch (m) {
        case 0: return [512, 306, 72, 28, 12, 10, 4, 2].includes(c.t) && !(mid[0] > .2 && mid[1] > 1.1) ? ['body', DARK, at] : null; // los bajos y el negro de las juntas; el habitáculo es el del juego
        case 1: return mirror ? ['mirror', PAINT, side] : c.t === 4000 ? ['body', PAINT, PART.front] : c.t === 2076 ? ['body', PAINT, PART.rear] : c.t === 2168 ? ['body', PAINT, PART.hood] : c.t === 1360 || c.t === 224 ? ['body', PAINT, PART.wing] : ['body', PAINT, at];
        case 2: return ['glass'];
        case 4: return mirror ? ['mirror', BLACK, side] : c.hi[1] < .58 && c.lo[1] < .12 ? ['body', RUBBER, 0] : ['body', c.t === 573 || c.t === 896 || c.t === 704 ? GLOSS : BLACK, mid[0] < -1.1 && mid[1] > 1.2 && az > .46 && c.hi[0] - c.lo[0] < .12 ? PART.wing : at];
        case 6: return c.t === 984 ? ['tail', { color: '#8a7466', rough: .34, metal: 1 }] : ['body', CHROME, at];
        case 7: return c.t === 46 ? ['glassMirror', null, side] : mid[0] < 1 ? ['body', CHROME, 0] : mid[1] < .42 ? null : [360, 304, 328, 40].includes(c.t) ? ['bulbs'] : ['bowls'];
        case 8: return ['body', CHROME, 0];
        case 11: return mid[0] > 1 && mid[1] < .42 ? ['body', CLEAR, PART.front] : mid[0] > 1 ? ['lamp'] : ['body', CLEAR, 0];
        case 18: return ['body', 'tulipa', 0];
        case 20: return ['body', ORANGE, at];
      }
    },
    // pilotos: intermitente arriba, freno en medio y abajo marcha atrás y antiniebla, con la junta negra entre medias
    cuts: [[1, .749], [1, .742], [1, .659], [1, .652]], tint: (x, y, z) => y > .749 ? ORANGE : y > .742 ? GLOSS : y > .659 ? RED : y > .652 ? GLOSS : Math.abs(z) < .672 ? CLEAR : RED,
  },
  c3: {
    // la puerta del conductor viene abierta: se quita y se pone en su sitio la otra, en espejo
    file: 'c3k', scale: [.853, .853, .790], move: [.024, .810, .008], fit: m => m === 38 || m === 39 ? .001 : m === 19 ? .0001 : .0004,
    // el paragolpes trae un faldón añadido por el dueño: se recoge hasta quedar a ras, como de serie
    warp(m, p) { if (m === 28) { const k = Math.min(1, Math.max(0, (.375 - p[1]) / .05)); p[0] -= .034 * k; p[2] *= 1 - .045 * k; } },
    // fondo negro de las rejillas y suelo del coche
    boxes: [[1.70, 1.822, .225, .515, -.41, .41, PART.front], [1.55, 1.68, .60, .735, -.36, .36, PART.front], [-1.46, 1.55, .205, .215, -.58, .58, 0], [-.84, .83, .205, .215, -.775, .775, 0]],
    twin: [68, 69, 74, 75, 76, 77, 78, 79, 80], twinZ: -.0001, flip: [46, 85, 89, 90],
    sort(m, c, n) {
      const z = (c.lo[2] + c.hi[2]) / 2, side = z < 0 ? PART.left : PART.right, at = [2, 3].includes(m) ? PART.rear : [28, 35, 36, 85, 96, 97].includes(m) ? PART.front : [22, 23].includes(m) ? PART.hood : 0;
      if (m >= 145 || m >= 98 && m <= 100 || [21, 29, 37, 48, 49, 50, 51, 54, 81, 82, 95].includes(m) || m >= 4 && m <= 17 || m >= 55 && m <= 66 || m >= 70 && m <= 73 || m >= 86 && m <= 88 || m >= 101 && m <= 116 || m >= 124) return null; // ruedas, matrículas, motor y habitáculo, los del juego; la tela metálica de la rejilla (72 000 triángulos) no se distingue del fondo
      if (m === 74 || m === 75) return ['mirror', RUBBER, side]; if (m === 76) return ['glassMirror', null, side];
      if (m === 30) return ['lamp']; if (m === 83 || m === 84) return ['bulbs', null]; if (m === 19) return ['body', { color: '#8d9296', rough: .28, metal: .9 }, 0]; if (m === 94) return ['tail', { color: '#8a7466', rough: .34, metal: 1 }];
      if (m === 89 || m === 90) return ['body', CHROME, PART.front]; if (m === 91) return ['body', ORANGE, 0]; if (m === 120) return ['body', CLEAR, 0]; if (m === 44) return ['body', CHROME, 0];
      return n === 'Glas' ? ['glass', null, m] : n === 'Metallic' ? ['body', PAINT, at] : n === 'RoodGlas' ? ['body', { ...RED, color: '#a30a0d', rough: .16 }, 0] : n === 'GlansZwart' ? ['body', GLOSS, at] : n === 'MetallicGland' ? ['body', CHROME, at] : n === 'ZwartDof' ? ['body', RUBBER, at] : null;
    },
  },
  p206: {
    file: 'p206', scale: [.9729, 1, .99], move: [.0876, .004, 0], fit: .0003,
    sort(m, c, n) {
      const mid = c.lo.map((v, k) => (v + c.hi[k]) / 2), z = mid[2], az = Math.abs(z), side = z < 0 ? PART.left : PART.right, at = m >= 101 && m <= 105 ? PART.rear : m >= 208 && m <= 222 ? PART.hood : m === 87 || m === 88 || m >= 223 && m <= 228 || m === 242 || m === 186 || m === 187 ? PART.front : 0, K = n.slice(6);
      if (m >= 1 && m <= 56 || K === 'Interno' || [60, 93, 137, 182, 183, 184, 185, 242].includes(m)) return null; // ruedas y habitáculo, los del juego
      if (m === 92 || m === 136) return c.hi[2] > .80 || c.lo[2] < -.80 ? ['mirror', RUBBER, side] : ['body', RUBBER, 0]; if (m === 98 || m === 142) return ['glassMirror', null, side];
      if (m === 106 || m === 116) return ['lamp']; if (n === 'FrontColor' && mid[0] > 1) return ['bulbs']; if (/Metal_Farol|Refletor_Farol/.test(n)) return m === 225 ? ['body', CHROME, PART.front] : ['bowls'];
      if (m === 115 || m === 125) return ['body', ORANGE, 0]; if (m === 132 || m === 241) return ['body', 'tulipa', 0]; if (mid[0] < -1.3 && /Lanterna|Laranja|Vidro_R_/.test(n)) return null; if (m === 72 || m === 73) return ['body', ORANGE, 0]; if (m === 103) return null;
      if (m === 104 || m === 200) return ['body', { ...RED, lens: m === 200 ? 1 : 0 }, at]; if (m === 147 || m === 156) return ['tail', { color: '#9a9c9e', rough: .24, metal: 1 }]; if (m === 148) return ['body', DARK, 0]; if (m === 227 || m === 228) return ['lamp'];
      return n === 'Carro_Vidros' ? ['glass', null, m] : K === 'Pintura' ? ['body', PAINT, at] : K === 'Cromado' ? ['body', CHROME, at] : K === 'Plastico' ? ['body', m === 190 && c.hi[1] < .4 ? DARK : RUBBER, at] : null;
    },
    // piloto rojo con lo que se ve dentro: la óptica redonda, la marcha atrás y el intermitente
    fine: .008, cuts: [], tint(x, y, z) { const d = (a, b) => Math.hypot(Math.abs(z) - a, y - b), i = d(.672, .864), w = d(.640, .795), g = d(.578, .826); return i < .021 ? ORANGE : i < .026 ? { ...RED, color: '#54060a' } : w < .017 ? CLEAR : w < .021 ? { ...RED, color: '#54060a' } : g < .050 ? { ...RED, color: '#b3171b' } : g < .067 ? { ...RED, color: '#8f0d11' } : g < .072 ? { ...RED, color: '#4c0508' } : { ...RED, color: '#740a0e' }; },
  },
  ibiza: {
    file: 'ibiza', scale: [.010138, .01, .010150], move: [.1148, 0, 0], near: .07, fit: m => m === 97 || m === 99 || m === 8 ? .0004 : .0003,
    sort(m, c, n) {
      const mid = c.lo.map((v, k) => (v + c.hi[k]) / 2), side = mid[2] < 0 ? PART.left : PART.right, at = [97, 98].includes(m) ? PART.rear : [1, 2, 3, 4, 22, 23, 24, 39, 99, 100, 101, 102].includes(m) ? PART.front : m === 107 ? PART.hood : m === 30 ? mid[0] > 1.4 ? PART.front : mid[0] < -1.4 ? PART.rear : 0 : 0;
      if (m >= 40 && m <= 71 || m >= 110 || [6, 7, 25, 26, 31, 38, 72, 74, 75, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 88, 89].includes(m)) return null; // ruedas, habitáculo, matrículas y lo que el piloto tapa
      if (m === 93 || m === 94) return Math.max(-c.lo[2], c.hi[2]) > .80 ? ['mirror', m === 94 ? PAINT : RUBBER, side] : ['body', RUBBER, 0]; if (m === 95) return ['glassMirror', null, side];
      if (m === 37) return ['lamp']; if (m === 32 || m === 33) return ['bowls']; if (m === 34 || m === 35) return ['bulbs']; if (m === 36) return ['body', ORANGE, 0]; if (m === 22) return ['lamp']; if (m === 23 || m === 24) return ['body', CHROME, PART.front];
      if (m === 21) return ['tail', { color: '#7d7a76', rough: .38, metal: 1 }]; if (m === 73 || m === 91) return ['body', CLEAR, 0]; if (m === 0) return ['body', DARK, 0];
      return n === 'windowglass' ? ['glass', null, m] : n === 'carpaint' ? ['body', PAINT, at] : n === 'redglass' ? ['body', { ...RED, color: '#a00a0e' }, at] : n === 'chrome' || n === 'rim' ? ['body', CHROME, at] : n === 'black' ? ['body', [8, 10, 13, 16].includes(m) ? BLACK : RUBBER, at] : null;
    },
  },
};
const [, , id, dir] = process.argv, C = CARS[id]; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const file = fs.readFileSync(path.join(dir, C.file + '.glb')), n = file.readUInt32LE(12), j = JSON.parse(file.subarray(20, 20 + n)), bin = file.subarray(28 + n);
const read = i => { const a = j.accessors[i], w = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2], 5121: ['readUInt8', 1] }[a.componentType], s = w.byteStride || k * T[1], o = (w.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * k); for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) r[q * k + c] = bin[T[0]](o + q * s + c * T[1]); return r; };
/** Corta un triángulo por el plano `eje k = v`. */
function split(t, k, v) { const up = t.filter(q => q[k] > v).length; if (!up || up === 3) return [t]; let i = t.findIndex(q => (q[k] > v) === (up === 1)); const [a, b, c] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]], mid = (p, q) => { const s = (v - p[k]) / (q[k] - p[k]); return p.map((w, n) => w + (q[n] - w) * s); }, d = mid(a, b), e = mid(a, c); return [[a, d, e], [d, b, c], [d, c, e]]; }
/** Parte un triángulo por su lado más largo hasta que ninguno pase de `d`. */
function small(t, d) { const l = [0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(k => t[i][k] - t[(i + 1) % 3][k]))), i = l.indexOf(Math.max(...l)); if (l[i] <= d) return [t]; const [a, b, c] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]], m = a.map((v, k) => (v + b[k]) / 2); return [...small([a, m, c], d), ...small([m, b, c], d)]; }
const where = {}; { const walk = (i, m) => { const d = j.nodes[i], l = d.matrix ? new THREE.Matrix4().fromArray(d.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(d.translation || [0, 0, 0])), new THREE.Quaternion(...(d.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(d.scale || [1, 1, 1]))), w = m.clone().multiply(l); if (d.mesh !== undefined) where[d.mesh] = w; (d.children || []).forEach(c => walk(c, w)); }; j.scenes[j.scene || 0].nodes.forEach(i => walk(i, new THREE.Matrix4())); }
// ejes del juego: el morro del original mira a +z
const toGame = new THREE.Matrix4().makeTranslation(...C.move).multiply(new THREE.Matrix4().makeScale(...C.scale)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), out = {}, v = new THREE.Vector3();
const twins = (C.twin || []).map(m => [m, new THREE.Matrix4().makeTranslation(0, 0, 2 * C.twinZ).multiply(new THREE.Matrix4().makeScale(1, 1, -1)).multiply(toGame).multiply(where[m])]);
for (const [k, M] of [...Object.entries(where).map(([k, W]) => [k, toGame.clone().multiply(W)]), ...twins]) {
  const m = +k, p = j.meshes[m].primitives[0], NM = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0 !== !!C.flip?.includes(m), name = j.materials[p.material]?.name; let P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), I = read(p.indices);
  for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M).toArray(P, i); v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(NM).normalize().toArray(N, i); if (C.warp) { const q = [P[i], P[i + 1], P[i + 2]]; C.warp(m, q); P.set(q, i); } }
  // mallas demasiado densas: menos triángulos sin apartarse más de `fit` metros de la forma original
  if (C.fit) { const g = new Map(), id = new Uint32Array(P.length / 3), A = [], B = []; for (let i = 0; i < id.length; i++) { const q = [0, 1, 2].map(k => Math.round(P[i * 3 + k] * 2e4)).join() + '|' + [0, 1, 2].map(k => Math.round(N[i * 3 + k] * 40)).join(); if (!g.has(q)) { g.set(q, A.length / 3); A.push(...P.subarray(i * 3, i * 3 + 3)); B.push(...N.subarray(i * 3, i * 3 + 3)); } id[i] = g.get(q); } P = Float64Array.from(A); N = Float64Array.from(B);
    [I] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(I, i => id[i]), Float32Array.from(P), 3, Float32Array.from(N), 3, [.004, .004, .004], null, 0, typeof C.fit === 'function' ? C.fit(m) : C.fit, ['ErrorAbsolute']); }
  // trozos sueltos: triángulos unidos por la posición de sus vértices
  const key = new Map(), par = [], vid = new Uint32Array(P.length / 3), F = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let i = 0; i < vid.length; i++) { const q = [0, 1, 2].map(k => Math.round(P[i * 3 + k] * 20000)).join(); if (!key.has(q)) { key.set(q, par.length); par.push(par.length); } vid[i] = key.get(q); } for (let i = 0; i < I.length; i += 3) for (const q of [1, 2]) par[F(vid[I[i]])] = F(vid[I[i + q]]);
  const L = new Map(); for (let i = 0; i < I.length; i += 3) { const r = F(vid[I[i]]); if (!L.has(r)) L.set(r, { t: 0, lo: [9, 9, 9], hi: [-9, -9, -9], I: [] }); const c = L.get(r); c.t++; for (const q of flip ? [0, 2, 1] : [0, 1, 2]) { const e = I[i + q]; c.I.push(e); for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], P[e * 3 + a]); c.hi[a] = Math.max(c.hi[a], P[e * 3 + a]); } } }
  if (process.env.CUENTA) console.log('malla', m, name, [...L.values()].reduce((s, c) => s + c.t, 0));
  for (const c of L.values()) { const r = C.sort(m, c, name); if (!r) continue; const [to, fin, part = 0] = r; for (let i = 0; i < c.I.length; i += 3) { const tri = [0, 1, 2].map(a => { const e = c.I[i + a] * 3; return [P[e], P[e + 1], P[e + 2], N[e], N[e + 1], N[e + 2]]; }); for (const t of fin === 'tulipa' ? C.fine ? small(tri, C.fine) : C.cuts.reduce((L, [k, v]) => L.flatMap(t => split(t, k, v)), [tri]) : [tri]) { const f = fin === 'tulipa' ? C.tint(...[0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3)) : fin; const g = (out[to] ||= new Map()), q = JSON.stringify([f, part]); if (!g.has(q)) g.set(q, { f: f || {}, part, P: [], N: [] }); const o = g.get(q); for (const q of t) { o.P.push(...q.slice(0, 3)); o.N.push(...q.slice(3)); } } } }
}
if (C.boxes) for (const [a, b, c, d, e, f, part] of C.boxes) { const g = new THREE.BoxGeometry(b - a, d - c, f - e).translate((a + b) / 2, (c + d) / 2, (e + f) / 2).toNonIndexed(), k = 'caja' + part; if (!out.body.has(k)) out.body.set(k, { f: DARK, part, P: [], N: [] }); const o = out.body.get(k); o.P.push(...g.attributes.position.array); o.N.push(...g.attributes.normal.array); }
if (C.fit) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), O = new THREE.Vector3(), G = new THREE.Vector3(), tri = (P, i) => { A.fromArray(P, i); B.fromArray(P, i + 3); D.fromArray(P, i + 6); O.copy(A).add(B).add(D).divideScalar(3); return G.copy(B).sub(A).cross(D.clone().sub(A)).normalize(); };
  // normales del mismo lado que la cara
  for (const L of Object.values(out)) for (const { P, N } of L.values()) for (let i = 0; i < P.length; i += 9) { tri(P, i); for (let q = 0; q < 9; q += 3) if (N[i + q] * G.x + N[i + q + 1] * G.y + N[i + q + 2] * G.z < 0) for (let a = 0; a < 3; a++) N[i + q + a] *= -1; }
  // lunas con grosor: solo la cara de fuera
  for (const g of out.glass.values()) {
    const S = [{ P: [] }, { P: [] }]; for (let i = 0; i < g.P.length; i += 9) { tri(g.P, i); const up = G.x * O.x * .5 + G.y * (O.y - .7) + G.z * O.z > 0; S[+up].P.push(...g.P.slice(i, i + 9)); }
    const total = S.map(q => { let w = 0; for (let i = 0; i < q.P.length; i += 9) { tri(q.P, i); w += B.clone().sub(A).cross(D.clone().sub(A)).length(); } return w; }), turn = total[1] < total[0] * .4; let P = S[+!turn].P; // una sola hoja puesta del revés: se le da la vuelta
    if (turn) P = P.map((v, i) => { const t = i - i % 9, q = (i % 9) / 3 | 0; return S[0].P[t + [0, 2, 1][q] * 3 + i % 3]; });
    let h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h = mergeVertices(h, 2e-4); h.computeVertexNormals(); h = h.toNonIndexed(); g.P = [...h.attributes.position.array]; g.N = [...h.attributes.normal.array];
  }
  // chapa que mira al habitáculo o queda detrás del cristal de un faro: en negro, no del color del coche
  const lens = [...out.lamp.values()].flatMap(g => g.P).filter((_, i, A) => A[i - i % 9 + 1] > .5), ray = new THREE.Ray(), hit = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const behind = () => { if (O.x < 1.3) return false; ray.origin.copy(O); ray.direction.copy(G); for (let i = 0; i < lens.length; i += 9) if (ray.intersectTriangle(a.fromArray(lens, i), b.fromArray(lens, i + 3), c.fromArray(lens, i + 6), false, hit) && hit.distanceTo(O) < (C.near || .3)) return true; return false; };
  for (const [k, g] of [...out.body]) if (g.f.paint) { const keep = { P: [], N: [] }, dark = { f: BLACK, part: g.part, P: [], N: [] }; for (let i = 0; i < g.P.length; i += 9) { tri(g.P, i); const s = Math.sign(O.z) * G.z, t = !g.part && Math.abs(O.x) < 1.35 && (s < -.3 || O.y > 1 && G.y < -.4 || O.y < .5 && Math.abs(O.z) < .70 && Math.abs(O.x) < .8) || behind() ? dark : keep; t.P.push(...g.P.slice(i, i + 9)); t.N.push(...g.N.slice(i, i + 9)); } g.P = keep.P; g.N = keep.N; if (dark.P.length) out.body.set(k + 'negro', dark); }
}
for (const k of ['bulbs', 'bowls', 'tail', 'mirror', 'glassMirror']) out[k] ||= new Map([['nada', { f: {}, part: 0, P: Array(9).fill(0), N: [0, 1, 0, 0, 1, 0, 0, 1, 0] }]]); // piezas que un modelo puede no traer
/** Junta los grupos en una malla con color, acabado y pieza en cada vértice. */
function join(groups, plain) {
  const L = [...groups.values()], n = L.reduce((s, g) => s + g.P.length / 3, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), g = new THREE.BufferGeometry(); let i = 0; for (const q of L) { P.set(q.P, i * 3); N.set(q.N, i * 3); i += q.P.length / 3; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (plain) return g;
  const A = new Uint8Array(n * 3), M = new Uint8Array(n * 4), K = new Uint8Array(n), c = new THREE.Color(); i = 0; for (const { f, part, P } of L) { c.set(f.color || '#000'); const a = [c.r, c.g, c.b].map(v => Math.round(Math.sqrt(v) * 255)), b = [f.rough ?? .4, f.metal || 0, f.paint ? 1 : 0, f.lens || 0].map(v => Math.round(v * 255)); for (let k = P.length / 3; k--; i++) { A.set(a, i * 3); M.set(b, i * 4); K[i] = part; } }
  g.setAttribute('aC', new THREE.BufferAttribute(A, 3, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4, true)); g.setAttribute('aP', new THREE.BufferAttribute(K, 1)); return g;
}
/** Versión de lejos: cada grupo por separado, para que los colores no se mezclen. */
function light(groups, keep, error) { const o = new Map(); for (const [k, q] of groups) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(q.P), 3)); g = mergeVertices(g, 1e-4); let I = Uint32Array.from(g.index.array); const t = Math.max(12, Math.floor(I.length / 3 * keep)) * 3; if (I.length > t) [I] = MeshoptSimplifier.simplify(I, g.attributes.position.array, 3, t, error); if (!I.length) continue; g.setIndex(new THREE.BufferAttribute(I, 1)); g = toCreasedNormals(g, .6); o.set(k, { ...q, P: g.attributes.position.array, N: g.attributes.normal.array }); } return o; }
const T = { body: join(out.body), far: join(light(out.body, .16, .02)), glass: join(out.glass, true), lamp: join(out.lamp, true), bulbs: join(out.bulbs, true), bowls: join(out.bowls, true), tail: join(out.tail), mirror: join(out.mirror), mirrors: [...out.glassMirror.values()].map(g => ({ part: g.part, geo: join(new Map([[0, g]]), true) })) };
const tip = [0, 0, 0, 0], X = T.tail.attributes.position; let back = 9; for (let i = 0; i < X.count; i++) back = Math.min(back, X.getX(i)); for (let i = 0; i < X.count; i++) if (X.getX(i) < back + .015) { tip[0] += X.getX(i); tip[1] += X.getY(i); tip[2] += X.getZ(i); tip[3]++; } T.tip = tip.slice(0, 3).map(q => +(q / tip[3]).toFixed(4));
for (const [k, g] of Object.entries(T)) if (g.isBufferGeometry) console.log(k.padEnd(7), g.attributes.position.count / 3); console.log('boca del escape', T.tip); for (const [k, g] of out.body) console.log('  ', k.slice(0, 80), g.P.length / 9);
const raw = write(T), z = zlib.deflateRawSync(raw, { level: 9 }); fs.mkdirSync('src/assets/modelos3d', { recursive: true }); fs.writeFileSync(`src/assets/modelos3d/${id}.bin`, z); console.log(`src/assets/modelos3d/${id}.bin`, (z.length / 1024).toFixed(0), 'KB');
