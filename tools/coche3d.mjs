// Convierte un coche hecho por un artista 3D (GLB de Sketchfab) en la carrocería de un coche del juego y la guarda en src/assets/modelos3d.
//   node tools/run.mjs coche3d delta <carpeta con los GLB>      y después:  node tools/hornear.mjs delta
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
};
const [, , id, dir] = process.argv, C = CARS[id]; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const file = fs.readFileSync(path.join(dir, C.file + '.glb')), n = file.readUInt32LE(12), j = JSON.parse(file.subarray(20, 20 + n)), bin = file.subarray(28 + n);
const read = i => { const a = j.accessors[i], w = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2], 5121: ['readUInt8', 1] }[a.componentType], s = w.byteStride || k * T[1], o = (w.byteOffset || 0) + (a.byteOffset || 0), r = new Float64Array(a.count * k); for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) r[q * k + c] = bin[T[0]](o + q * s + c * T[1]); return r; };
/** Corta un triángulo por el plano `eje k = v`. */
function split(t, k, v) { const up = t.filter(q => q[k] > v).length; if (!up || up === 3) return [t]; let i = t.findIndex(q => (q[k] > v) === (up === 1)); const [a, b, c] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]], mid = (p, q) => { const s = (v - p[k]) / (q[k] - p[k]); return p.map((w, n) => w + (q[n] - w) * s); }, d = mid(a, b), e = mid(a, c); return [[a, d, e], [d, b, c], [d, c, e]]; }
const where = {}; { const walk = (i, m) => { const d = j.nodes[i], l = d.matrix ? new THREE.Matrix4().fromArray(d.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(d.translation || [0, 0, 0])), new THREE.Quaternion(...(d.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(d.scale || [1, 1, 1]))), w = m.clone().multiply(l); if (d.mesh !== undefined) where[d.mesh] = w; (d.children || []).forEach(c => walk(c, w)); }; j.scenes[j.scene || 0].nodes.forEach(i => walk(i, new THREE.Matrix4())); }
// ejes del juego: el morro del original mira a +z
const toGame = new THREE.Matrix4().makeTranslation(...C.move).multiply(new THREE.Matrix4().makeScale(...C.scale)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)), out = {}, v = new THREE.Vector3();
for (const [k, W] of Object.entries(where)) {
  const m = +k, p = j.meshes[m].primitives[0], M = toGame.clone().multiply(W), NM = new THREE.Matrix3().getNormalMatrix(M), flip = M.determinant() < 0, P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), I = read(p.indices);
  for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(M).toArray(P, i); v.set(N[i], N[i + 1], N[i + 2]).applyMatrix3(NM).normalize().toArray(N, i); }
  // trozos sueltos: triángulos unidos por la posición de sus vértices
  const key = new Map(), par = [], vid = new Uint32Array(P.length / 3), F = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; for (let i = 0; i < vid.length; i++) { const q = [0, 1, 2].map(k => Math.round(P[i * 3 + k] * 20000)).join(); if (!key.has(q)) { key.set(q, par.length); par.push(par.length); } vid[i] = key.get(q); } for (let i = 0; i < I.length; i += 3) for (const q of [1, 2]) par[F(vid[I[i]])] = F(vid[I[i + q]]);
  const L = new Map(); for (let i = 0; i < I.length; i += 3) { const r = F(vid[I[i]]); if (!L.has(r)) L.set(r, { t: 0, lo: [9, 9, 9], hi: [-9, -9, -9], I: [] }); const c = L.get(r); c.t++; for (const q of flip ? [0, 2, 1] : [0, 1, 2]) { const e = I[i + q]; c.I.push(e); for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], P[e * 3 + a]); c.hi[a] = Math.max(c.hi[a], P[e * 3 + a]); } } }
  for (const c of L.values()) { const r = C.sort(m, c); if (!r) continue; const [to, fin, part = 0] = r; for (let i = 0; i < c.I.length; i += 3) { const tri = [0, 1, 2].map(a => { const e = c.I[i + a] * 3; return [P[e], P[e + 1], P[e + 2], N[e], N[e + 1], N[e + 2]]; }); for (const t of fin === 'tulipa' ? C.cuts.reduce((L, [k, v]) => L.flatMap(t => split(t, k, v)), [tri]) : [tri]) { const f = fin === 'tulipa' ? C.tint(...[0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3)) : fin; const g = (out[to] ||= new Map()), q = JSON.stringify([f, part]); if (!g.has(q)) g.set(q, { f: f || {}, part, P: [], N: [] }); const o = g.get(q); for (const q of t) { o.P.push(...q.slice(0, 3)); o.N.push(...q.slice(3)); } } } }
}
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
