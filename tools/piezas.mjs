// Prepara las llantas y los alerones hechos por otros autores (Sketchfab, CC BY 4.0) y los guarda en src/assets/piezas.bin.
//   node tools/run.mjs piezas <carpeta con los GLB>     (sin carpeta, los descarga de Objaverse)
// Solo hay que repetirlo para añadir o cambiar un modelo. Los originales no van en el repositorio: pesan 70 MB.
import * as THREE from 'three'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { MeshoptSimplifier } from 'meshoptimizer';
import { write } from '../src/cars/hornear.js'; import { pack } from '../src/cars/paint.js';
const PACK = 'rims_imagigoo', SILVER = { color: '#a9adb2', rough: .27, metal: .62 }, CHROME = { color: '#d9dcdf', rough: .16, metal: .85 }, GOLD = { color: '#b88a2c', rough: .30, metal: .75 }, DARK = { color: '#16171a', rough: .45, metal: .5 };
export const FILES = { rims_imagigoo: '5e04d32fcb174e3b882857168ddb2059', bbs_lm_lexyc: '93fbcf56ebab4be99f00b8b1246b6010', work_vsxx: 'cd28ccf9dc7f4241806ec33525e3cf7e', spoiler1: '5e118ed64b6b4cdb9b5a2931c06a0bc4', spoiler2: 'd5ba2afc8faa496d95b64cb985b94a69', spoiler_poxzer: 'c3a59e6c64674a7e98c13e06ab025d3c', wing_bcl: 'a0e040a6c7aa40babe210e9e7637a846' };
// `m`: mallas del archivo y su acabado; `axis`: eje de la rueda en el original (la cara mira a +); `n`: radios que se repiten
const RIMS = {
  estrella: { file: PACK, axis: 'y', n: 5, m: { 22: SILVER, 23: SILVER } }, ocho: { file: PACK, axis: 'y', n: 8, m: { 15: SILVER } }, doble: { file: PACK, axis: 'y', n: 6, tris: 24000, m: { 24: SILVER, 25: SILVER, 26: SILVER } }, turbina: { file: PACK, axis: 'y', n: 14, m: { 10: SILVER, 11: SILVER } }, cruzada: { file: PACK, axis: 'y', n: 12, tris: 30000, m: { 6: SILVER, 7: SILVER, 8: SILVER, 9: SILVER } },
  malla: { file: 'bbs_lm_lexyc', axis: 'x', n: 10, m: { 0: CHROME, 1: GOLD, 2: DARK, 3: CHROME, 5: DARK } }, multi: { file: 'work_vsxx', axis: 'z', n: 10, m: { 0: GOLD, 1: GOLD, 2: CHROME, 3: DARK, 5: DARK, 7: DARK } },
};
// `turn`: gira el original para que el morro mire a +x; `feet`: mallas de los soportes, que se estiran hasta tocar el techo
const WINGS = { curvo: { file: 'spoiler1', feet: [1] }, calado: { file: 'spoiler2', feet: [1] }, cuello: { file: 'wing_bcl', only: [0, 1, 2, 3, 6, 8], feet: [2, 3, 6, 8] }, cisne: { file: 'spoiler_poxzer', turn: true, feet: [], under: .30 } };

const dir = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'piezas-'));
async function fetchAll() { const paths = JSON.parse(zlib.gunzipSync(Buffer.from(await (await fetch('https://huggingface.co/datasets/allenai/objaverse/resolve/main/object-paths.json.gz')).arrayBuffer()))); for (const [n, uid] of Object.entries(FILES)) { const f = path.join(dir, n + '.glb'); if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch('https://huggingface.co/datasets/allenai/objaverse/resolve/main/' + paths[uid])).arrayBuffer())); } }
/** Triángulos de cada malla de un GLB, ya colocados en la escena: {número de malla: [x, y, z…]}. */
const files = {}; function load(name) {
  if (files[name]) return files[name]; const b = fs.readFileSync(path.join(dir, name + '.glb')), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n), out = {}, v = new THREE.Vector3();
  const read = i => { const a = j.accessors[i], w = j.bufferViews[a.bufferView], k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: ['readFloatLE', 4], 5125: ['readUInt32LE', 4], 5123: ['readUInt16LE', 2], 5121: ['readUInt8', 1] }[a.componentType], s = w.byteStride || k * T[1], o = (w.byteOffset || 0) + (a.byteOffset || 0), r = new Array(a.count * k); for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) r[q * k + c] = bin[T[0]](o + q * s + c * T[1]); return r; };
  const walk = (i, m) => { const d = j.nodes[i], l = d.matrix ? new THREE.Matrix4().fromArray(d.matrix) : new THREE.Matrix4().compose(new THREE.Vector3(...(d.translation || [0, 0, 0])), new THREE.Quaternion(...(d.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(d.scale || [1, 1, 1]))), w = m.clone().multiply(l), flip = w.determinant() < 0; if (d.mesh !== undefined) { const L = out[d.mesh] ||= []; for (const p of j.meshes[d.mesh].primitives) { const P = read(p.attributes.POSITION), I = read(p.indices); for (let q = 0; q < I.length; q += 3) for (const c of flip ? [0, 2, 1] : [0, 1, 2]) { const e = I[q + c] * 3; v.set(P[e], P[e + 1], P[e + 2]).applyMatrix4(w); L.push(v.x, v.y, v.z); } } } (d.children || []).forEach(c => walk(c, w)); };
  j.scenes[j.scene || 0].nodes.forEach(i => walk(i, new THREE.Matrix4())); return files[name] = out;
}
/** Malla con `tris` triángulos como mucho y las aristas vivas. */
function light(P, tris, crease = .62) {
  tris = Math.floor(tris);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P), 3)); g = mergeVertices(g, 2e-4); let I = Uint32Array.from(g.index.array);
  if (I.length / 3 > tris) [I] = MeshoptSimplifier.simplify(I, g.attributes.position.array, 3, tris * 3, tris < 2000 ? .12 : .02); if (tris < 2000 && I.length / 3 > tris * 1.5) [I] = MeshoptSimplifier.simplifySloppy(I, g.attributes.position.array, 3, null, tris * 3, .2); g.setIndex(new THREE.BufferAttribute(I, 1)); return toCreasedNormals(g, crease);
}
const each = (P, f) => { for (let i = 0; i < P.length; i += 3) { const r = f(P[i], P[i + 1], P[i + 2]); P[i] = r[0]; P[i + 1] = r[1]; P[i + 2] = r[2]; } return P; };
/** Mapa de fondo visto de frente: la z más cercana en cada punto de un cuadrado de -1 a 1. */
const N = 400, u = v => (v + 1) / 2 * (N - 1); function depth(list) {
  const Z = new Float32Array(N * N).fill(-9); for (const P of list) for (let i = 0; i < P.length; i += 9) { const [ax, ay, az, bx, by, bz, ex, ey, ez] = P.slice(i, i + 9), A = [u(ax), u(ay)], B = [u(bx), u(by)], C = [u(ex), u(ey)], T = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(T) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(A[1], B[1], C[1]))); y <= Math.min(N - 1, Math.max(A[1], B[1], C[1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(A[0], B[0], C[0]))); x <= Math.min(N - 1, Math.max(A[0], B[0], C[0])); x++) { const k = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / T, l = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / T; if (k < 0 || l < 0 || k + l > 1) continue; const z = az + (bz - az) * k + (ez - az) * l; if (z > Z[y * N + x]) Z[y * N + x] = z; } }
  return Z;
}
const REACH = .152; // lo que puede entrar la llanta sin tocar la pinza, en radios
function rim(id, R) {
  const src = load(R.file), parts = Object.entries(R.m).map(([k, f]) => [src[k].slice(), f]); for (const [P] of parts) each(P, { x: (x, y, z) => [-z, y, x], y: (x, y, z) => [x, -z, y], z: (x, y, z) => [x, y, z] }[R.axis]);
  // centro, radio y borde de fuera
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const [P] of parts) for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, rad = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2;
  let lip = -9e9; for (const [P] of parts) for (let i = 0; i < P.length; i += 3) if (Math.hypot(P[i] - cx, P[i + 1] - cy) > rad * .86) lip = Math.max(lip, P[i + 2]); for (const [P] of parts) each(P, (x, y, z) => [(x - cx) / rad, (y - cy) / rad, (z - lip) / rad]);
  // hasta dónde llegan los radios por detrás: si no caben delante del freno, se aplasta el fondo
  const Z0 = depth(parts.map(q => q[0])), D = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x / (N - 1) * 2 - 1, y / (N - 1) * 2 - 1), z = Z0[y * N + x]; if (d > .22 && d < .78 && z > -.6) D.push(-z); } D.sort((a, b) => a - b); const deep = D[Math.floor(D.length * .96)], s = Math.min(1, REACH * .80 / deep), cut = -REACH * 1.05;
  // tapa del buje: los originales traen un agujero
  { const hole = []; for (const [P] of parts) for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i], P[i + 1]); if (d < .16) hole.push(P[i + 2]); } const zc = (hole.length ? hole.reduce((a, b) => Math.max(a, b), -9) : -.1) - .012, L = [], c = .125; for (let i = 0; i < 24; i++) { const a = i / 12 * Math.PI, b = (i + 1) / 12 * Math.PI; L.push(0, 0, zc, c * Math.cos(a), c * Math.sin(a), zc - .012, c * Math.cos(b), c * Math.sin(b), zc - .012); } parts.push([L, DARK]); }
  const total = parts.reduce((t, [P]) => t + P.length / 9, 0), pieces = q => pack(parts.map(([P, f]) => { const L = []; for (let i = 0; i < P.length; i += 9) if (Math.max(P[i + 2], P[i + 5], P[i + 8]) * s > cut) for (let k = 0; k < 9; k++) L.push(k % 3 === 2 ? Math.max(P[i + k] * s, cut * 1.02) : P[i + k]); return [L, f]; }).filter(([L]) => L.length).map(([L, f], _, A) => { const n = A.reduce((t, [M]) => t + M.length / 9, 0); return [light(L, Math.max(60, q * L.length / 9 / n)), f]; })).geo, near = pieces(R.tris || 9000), far = pieces(1300);
  // del mapa de fondo salen el polvo de los rincones y el velo de la llanta girando
  const Z = depth([near.attributes.position.array]);
  const ring = (d, f) => { let t = 0; for (let k = 0; k < 180; k++) t += f(Z[Math.round(u(d * Math.sin(k * PI / 90))) * N + Math.round(u(d * Math.cos(k * PI / 90)))]); return t / 180; }, cover = Array.from({ length: 49 }, (_, i) => +ring(Math.min(.985, i / 48), z => z > cut * .97 ? 1 : 0).toFixed(3)), dish = Array.from({ length: 15 }, (_, i) => { const d = Math.min(.985, Math.max(.03, i / 14)), c = ring(d, z => z > cut * .97 ? 1 : 0); return c ? ring(d, z => z > cut * .97 ? z : 0) / c : null; }); for (let i = 0; i < 15; i++) dish[i] ??= dish[i - 1] ?? dish.find(v => v !== null);
  for (const g of [near, far]) { const Q = g.attributes.position, M = g.attributes.aM; for (let i = 0; i < Q.count; i++) { const d = Math.hypot(Q.getX(i), Q.getY(i)), at = dish[Math.min(14, Math.round(d * 14))]; M.setW(i, Math.min(.33, Math.max(0, .30 * Math.min(1, (at - Q.getZ(i) - .02) / .09)) + .04 * Math.max(0, 1 - d / .4))); } }
  console.log(id.padEnd(9), Math.round(total), '->', near.attributes.position.count / 3, 'y', far.attributes.position.count / 3, 'triángulos; fondo', deep.toFixed(3), 'escala', s.toFixed(2)); return { near, far, cover, dish: dish.map(v => +v.toFixed(4)), n: R.n };
}
const PI = Math.PI;
function wing(id, W) {
  const src = load(W.file), keep = (W.only || Object.keys(src).map(Number)).map(k => [src[k].slice(), W.feet.includes(k)]); let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; const box = () => { lo = [9e9, 9e9, 9e9]; hi = [-9e9, -9e9, -9e9]; for (const [P] of keep) for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } }; box();
  const w = (hi[0] - lo[0]) / 2, cx = (hi[0] + lo[0]) / 2, s = W.turn ? -1 : 1; for (const [P] of keep) each(P, (x, y, z) => [s * z / w, y / w, -s * (x - cx) / w]); box(); const base = lo[1], back = lo[0]; for (const [P] of keep) each(P, (x, y, z) => [x - back, y - base, z]); box();
  const join = f => keep.filter(k => k[1] === f).flatMap(k => k[0]), feet = join(true), kit = join(false), n = Math.round(kit.length / 9 + feet.length / 9), half = P => { const g = light(P, 5000); return { p: g.attributes.position.array, n: g.attributes.normal.array }; }, geo = P => { const h = half(P), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(h.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(h.n, 3)); return g; };
  console.log(id.padEnd(9), n, 'triángulos; cuerda', hi[0].toFixed(3), 'alto', hi[1].toFixed(3), 'soportes', feet.length / 9); // `foot`: borde trasero y separación de los soportes; `under`: altura a la que empieza el ala
  const low = [...feet, ...kit].reduce((a, _, i, A) => { if (i % 3 || A[i + 1] > .04) return a; return [Math.min(a[0], A[i]), Math.max(a[1], Math.abs(A[i + 2]))]; }, [9, 0]); let under = W.under ?? 9; if (!W.under) for (let i = 0; i < kit.length; i += 3) if (Math.abs(kit[i + 2]) < .6) under = Math.min(under, kit[i + 1]); console.log('  apoyo', low.map(v => v.toFixed(3)).join(), 'ala desde', under.toFixed(3));
  return { kit: geo(kit), feet: feet.length ? geo(feet) : null, foot: low, under };
}
if (!process.argv[2]) await fetchAll(); await MeshoptSimplifier.ready; const { MeshoptEncoder } = await import('meshoptimizer'); await MeshoptEncoder.ready;
const T = { rims: {}, wings: {} }; for (const [k, R] of Object.entries(RIMS)) T.rims[k] = rim(k, R); for (const [k, W] of Object.entries(WINGS)) T.wings[k] = wing(k, W);
const raw = write(T), z = zlib.deflateRawSync(raw, { level: 9 }); fs.writeFileSync('src/assets/piezas.bin', z); console.log('src/assets/piezas.bin', (raw.length / 1024).toFixed(0), 'KB ->', (z.length / 1024).toFixed(0), 'KB');
