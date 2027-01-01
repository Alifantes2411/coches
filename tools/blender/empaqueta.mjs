// Escribe el .glb de un coche (o el de las piezas comunes) a partir de lo que deja comun.py. glTF 2.0 con EXT_meshopt_compression y todo el archivo en gzip.
//  · Un solo juego de vértices por coche: los niveles 1 y 2 son otras listas de triángulos sobre los mismos vértices (`extras.n`), no otras mallas.
//  · `_D` por vértice: oclusión (0..63), eje por el que se proyecta el dibujo (0 x, 1 y, 2 z, 3 lleva coordenadas propias) y color de la paleta.
//  · `extras.m`: cuántos vértices y triángulos del principio son media pieza que se refleja. Las piezas comunes van en `extras.inst` de la escena.
// uso: node empaqueta.mjs crudo salida
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(path.resolve(import.meta.dirname, '../../package.json'));
const { MeshoptEncoder: E, MeshoptSimplifier: S } = await import(pathToFileURL(req.resolve('meshoptimizer')).href); await E.ready; await S.ready; const { cuentaNeumatico } = await import('../../src/cars/formato3d.js');
const [crudo, salida] = process.argv.slice(2), J = JSON.parse(fs.readFileSync(crudo + '.json', 'utf8')), B = fs.readFileSync(crudo + '.bin');
// por grupo (cara, piel, dentro, óptica, detalle, rueda, interior, motor, frontal, herraje): cuánto queda y cuánto puede apartarse, en metros
const NIVEL = [null, [[.16, .004], [.107, .005], [.034, .02], [.18, .005], [.23, .005], [.125, .005], [.09, .014], [.07, .02], [.07, .02], [.14, .012]], [[.040, .015], [.031, .016], [0, 0], [.08, .013], [.07, .016], [.04, .013], [.018, .04], [0, 0], [0, 0], [0, 0]]];

/** Ordena los triángulos de una lista para que comprima bien (y la tarjeta reutilice vértices) sin tocar los números de vértice. */
function ordena(T) { const u = new Map(), inv = [], Q = new Uint32Array(T.length); for (let i = 0; i < T.length; i++) { let k = u.get(T[i]); if (k === undefined) { k = inv.push(T[i]) - 1; u.set(T[i], k); } Q[i] = k; } const [map, n] = E.reorderMesh(Q, true, true), at = new Uint32Array(n); for (let i = 0; i < map.length; i++) if (map[i] !== 0xffffffff) at[map[i]] = inv[i]; for (let i = 0; i < Q.length; i++) Q[i] = at[Q[i]]; return Q; }
/** ¿Se ve una malla con ese código en el nivel q? 0, 1, 2: del completo hasta ese · 3, 4: solo en el 1, o en el 1 y el 2 · 5: solo en el escaparate. */
const se = (c, q) => c < 3 ? q <= c : c < 5 ? q > 0 && q <= c - 2 : q === 0;
const sin = (tr, T) => { const t = new Uint32Array(tr.reduce((s, x) => s + x[3], 0)); let w = 0; for (const [, , a, l] of tr) { t.set(T.subarray(a, a + l), w); w += l; } return t; };
/** Un trozo crudo, con los vértices en el orden en que se usan y las listas de los tres niveles. */
function lee(p) {
  const V0 = new Float32Array(B.buffer.slice(B.byteOffset + p.o, B.byteOffset + p.o + p.v * 48)), T4 = new Uint32Array(B.buffer.slice(B.byteOffset + p.o + p.v * 48, B.byteOffset + p.o + p.v * 48 + p.t * 16)), por = new Map();
  for (let i = 0; i < p.t; i++) { const g = T4[i * 4 + 3]; if (!por.has(g)) por.set(g, []); por.get(g).push(T4[i * 4], T4[i * 4 + 1], T4[i * 4 + 2]); }
  const T = new Uint32Array(p.t * 3), tr = []; let o = 0; for (const [g, L] of por) { T.set(ordena(L), o); tr.push([g & 15, g >> 4, o, L.length]); o += L.length; }
  const [map, n] = E.reorderMesh(T, false, true), V = new Float32Array(n * 12); for (let i = 0; i < p.v; i++) if (map[i] !== 0xffffffff) V.set(V0.subarray(i * 12, i * 12 + 12), map[i] * 12);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = V[i * 12 + k]; N[i * 3 + k] = V[i * 12 + 3 + k]; }
  const niv = [sin(tr.filter(x => x[1] !== 3 && x[1] !== 4), T)];
  for (const q of [1, 2]) { const out = []; for (const [g, max, a, l] of tr) { let [r, e] = NIVEL[q][g]; if (!r || !se(max, q)) continue; if (max > 2) r = q === 1 ? .6 : .3; const I = T.slice(a, a + l), meta = Math.max(1, Math.round(l / 3 * r)) * 3; out.push(S.simplifyWithAttributes(I, P, 3, N, 3, [.02, .02, .02], null, meta, e, ['ErrorAbsolute', 'Prune', 'Permissive', 'Sparse'])[0]); } const t = new Uint32Array(out.reduce((s, x) => s + x.length, 0)); let w = 0; for (const x of out) { t.set(x, w); w += x.length; } niv.push(t.length ? ordena(t) : t); }
  return { V, n, niv };
}
class Glb {
  constructor() { this.j = { asset: { version: '2.0', generator: 'The Last Tenth · tools/blender' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }; this.P = []; this.N = []; this.D = []; this.U = []; this.I = []; this.F = []; this.nf = 0; this.nn = 0; this.np = 0; this.nu = 0; this.ni = 0; this.mat = {}; this.crudo = []; }
  acc(o) { return this.j.accessors.push(o) - 1; }
  indices(T, n) { const a = this.acc({ bufferView: 4, byteOffset: this.ni * 4, componentType: 5125, count: T.length, type: 'SCALAR' }); this.I.push(T); this.ni += T.length; return a; }
  /** Une los trozos de una malla (el primero puede ser la mitad que se refleja). */
  prim(L, uv, mat, fino) {
    const Q = L.map(p => ({ ...lee(p), mitad: p.mitad })), n = Q.reduce((s, q) => s + q.n, 0), at = {}; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const g = fino ? 13 : 12, e = 2 ** g;
    const p = new Int32Array(n * 3), N = new Float32Array(n * 4), D = new Uint8Array(n * 4), U = new Float32Array(n * 2); let o = 0;
    for (const q of Q) for (let i = 0; i < q.n; i++, o++) { const v = q.V, j = i * 12; for (let k = 0; k < 3; k++) { const m = Math.round(v[j + k] * e); p[o * 3 + k] = (m & 0xffffff) | (-g << 24); if (m / e < lo[k]) lo[k] = m / e; if (m / e > hi[k]) hi[k] = m / e; N[o * 4 + k] = v[j + 3 + k]; } U[o * 2] = v[j + 6]; U[o * 2 + 1] = v[j + 7]; for (let k = 0; k < 4; k++) D[o * 4 + k] = v[j + 8 + k]; }
    at.POSITION = this.acc({ bufferView: 0, byteOffset: this.np * 12, componentType: 5126, count: n, type: 'VEC3', min: lo, max: hi }); at.NORMAL = this.acc(fino ? { bufferView: 5, byteOffset: this.nf * 8, componentType: 5122, normalized: true, count: n, type: 'VEC3' } : { bufferView: 1, byteOffset: this.nn * 4, componentType: 5120, normalized: true, count: n, type: 'VEC3' }); at._D = this.acc({ bufferView: 2, byteOffset: this.np * 4, componentType: 5121, count: n, type: 'VEC4' });
    this.P.push(p); if (fino) { this.F.push(N); this.nf += n; } else { this.N.push(N); this.nn += n; } this.D.push(D); this.np += n; if (uv) { at.TEXCOORD_0 = this.acc({ bufferView: 3, byteOffset: this.nu * 8, componentType: 5126, count: n, type: 'VEC2' }); this.U.push(U); this.nu += n; }
    const ix = [0, 1, 2].map(k => { const T = new Uint32Array(Q.reduce((s, q) => s + q.niv[k].length, 0)); let a = 0, b = 0; for (const q of Q) { for (const t of q.niv[k]) T[a++] = t + b; b += q.n; } return T; });
    const m = Q[0].mitad ? [Q[0].n, ...Q[0].niv.map(t => t.length)] : undefined;
    this.cuenta = ix.map((T, k) => (T.length + (m ? m[k + 1] : 0)) / 3); this.vert = n + (m ? m[0] : 0);
    return { attributes: at, indices: this.indices(ix[0]), ...(mat === undefined ? {} : { material: mat }), extras: { n: [ix[1].length ? this.indices(ix[1]) : -1, ix[2].length ? this.indices(ix[2]) : -1], ...(m ? { m } : {}) } };
  }
  material(n) {
    if (n in this.mat) return this.mat[n]; const p = J.materiales[n], m = { name: n, pbrMetallicRoughness: { metallicFactor: p.metal ?? 0, roughnessFactor: p.rough ?? 1 } }, r = m.pbrMetallicRoughness;
    if (p.color) r.baseColorFactor = [...p.color, 1]; if (p.fnormal) (m.extras ??= {}).normal = p.fnormal; if (p.alfa) { m.alphaMode = 'BLEND'; m.doubleSided = n === 'Glass'; }
    if (p.barniz) { m.extensions = { KHR_materials_clearcoat: { clearcoatFactor: p.barniz, clearcoatRoughnessFactor: p.rbarniz } }; this.barniz = true; } if (p.emite) { m.emissiveFactor = [0, 0, 0]; (m.extras ??= {}).emite = p.emite; }
    return this.mat[n] = this.j.materials.push(m) - 1;
  }
  guarda(f) {
    const une = (L, C, n) => { const q = new C(n); let o = 0; for (const a of L) { q.set(a, o); o += a.length; } return q; }, j = this.j, V = [], bufs = []; let off = 0, falso = 0; const u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    const pon = (d, count, stride, mode, filter) => { const c = E.encodeGltfBuffer(d, count, stride, mode), len = count * stride; j.bufferViews.push({ buffer: 1, byteOffset: falso, byteLength: len, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: c.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } }); falso += len; bufs.push(c); off += c.length; const r = (4 - off % 4) % 4; if (r) { bufs.push(new Uint8Array(r)); off += r; } };
    pon(u8(une(this.P, Int32Array, this.np * 3)), this.np, 12, 'ATTRIBUTES', 'EXPONENTIAL'); pon(E.encodeFilterOct(une(this.N, Float32Array, this.nn * 4), this.nn, 4, 8), this.nn, 4, 'ATTRIBUTES', 'OCTAHEDRAL'); pon(une(this.D, Uint8Array, this.np * 4), this.np, 4, 'ATTRIBUTES');
    const U = this.nu ? une(this.U, Float32Array, this.nu * 2) : new Float32Array(2); pon(E.encodeFilterExp(U, U.length / 2, 8, 12, 'SharedVector'), U.length / 2, 8, 'ATTRIBUTES', 'EXPONENTIAL'); pon(u8(une(this.I, Uint32Array, this.ni)), this.ni, 4, 'TRIANGLES'); if (this.nf) pon(E.encodeFilterOct(une(this.F, Float32Array, this.nf * 4), this.nf, 8, +(process.env.BITS ?? 11)), this.nf, 8, 'ATTRIBUTES', 'OCTAHEDRAL');
    for (const c of this.crudo) { j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: c.byteLength }); bufs.push(u8(c)); off += c.byteLength; const r = (4 - off % 4) % 4; if (r) { bufs.push(new Uint8Array(r)); off += r; } }
    j.extensionsUsed = ['EXT_meshopt_compression', 'KHR_mesh_quantization', ...(this.barniz ? ['KHR_materials_clearcoat'] : [])]; j.extensionsRequired = j.extensionsUsed.slice(0, 2); j.buffers = [{ byteLength: off }, { byteLength: falso, extensions: { EXT_meshopt_compression: { fallback: true } } }]; if (!j.materials.length) delete j.materials;
    let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + off, 8); h.writeUInt32LE(s.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004e4942, 4);
    const z = zlib.gzipSync(Buffer.concat([h, s, h2, ...bufs]), { level: 9 }); z[9] = 255; fs.writeFileSync(f, z); this.partes = Object.fromEntries(['posicion', 'normal', 'datos', 'uv', 'indices', 'normalFina'].map((k, i) => { const v = j.bufferViews[i]?.extensions?.EXT_meshopt_compression; if (!v) return [k, 0]; let o = 0; for (const b of bufs) { if (o === v.byteOffset) return [k, zlib.gzipSync(b, { level: 9 }).length]; o += b.length; } })); return z.length;
  }
}
const g = new Glb(), PRE = path.join(salida, J.comun ? 'comun' : J.ficha.id);
if (J.comun) {
  const T = [0, 0, 0]; let v = 0; for (const p of J.piezas) { const q = g.prim(p.trozos, p.uv, undefined, false); q.extras.g = p.g; g.j.meshes.push({ primitives: [q] }); g.cuenta.forEach((c, i) => T[i] += c); v += g.vert; }
  g.j.nodes.push({ name: 'Comun' }); g.j.scenes[0].nodes.push(0); const cu = J.piezas.map((p, i) => [0, 1, 2].map(k => { const q = g.j.meshes[i].primitives[0], a = k ? q.extras.n[k - 1] : q.indices; return a < 0 ? 0 : g.j.accessors[a].count / 3; })); g.j.extras = { tris: cu };
  const bytes = g.guarda(PRE + '.glb.gz'); console.log(JSON.stringify({ id: 'comun', piezas: J.piezas.length, triangulos: T, vertices: v, bytes, partes: g.partes }));
} else {
  const cz = zlib.gunzipSync(fs.readFileSync(path.join(salida, 'comun.glb.gz'))), C = JSON.parse(cz.subarray(20, 20 + cz.readUInt32LE(12))).extras?.tris ?? [], id = {}, pos = {}, tri = {}, dc = new Set(), suma = [0, 0, 0]; let guardados = 0, vert = 0;
  const cop = {}; for (const n of J.nodos) if (n.extras?.copia) cop[n.extras.copia] = (cop[n.extras.copia] ?? 0) + 1; const veces = p => 1 + (cop[`${J.raiz}_${p}`] ?? 0);
  for (const n of J.nodos) {
    const p = n.padre ? pos[n.padre] : [0, 0, 0], t = n.pos.map((v, k) => v - p[k]); pos[n.nombre] = n.pos; const o = { name: n.nombre }; if (t.some(v => Math.abs(v) > 1e-7)) o.translation = t; if (n.extras) o.extras = n.extras;
    if (!n.padre) { const { piezas, ...f } = J.ficha; o.extras = f; }
    if (n.prims) { const pz = n.extras.pieza, ps = n.prims.map(q => { const r = g.prim(q.trozos, q.uv, g.material(q.mat), /Paint|Glass|Lens/.test(q.mat)); g.cuenta.forEach((c, i) => suma[i] += c * veces(pz)); guardados += g.cuenta[0]; vert += g.vert * veces(pz); dc.add(pz + q.mat); return r; }); o.mesh = g.j.meshes.push({ name: n.nombre, primitives: ps }) - 1; }
    if (n.extras?.neumatico) [0, 1, 2].forEach(k => suma[k] += 4 * cuentaNeumatico(n.extras.neumatico, k));
    id[n.nombre] = g.nodo?.(o) ?? g.j.nodes.push(o) - 1; if (n.padre) (g.j.nodes[id[n.padre]].children ??= []).push(id[n.nombre]); else g.j.scenes[0].nodes.push(id[n.nombre]);
  }
  for (const m of Object.keys(J.materiales)) if (J.paleta.some(q => J.mats[q[0]] === m)) g.material(m);
  // piezas comunes: [pieza común u16, pieza del coche u8, color u8, nivel u8, luz u8] y matriz 3 × 4
  const n = J.inst.length, a = new Uint8Array(n * 6), M = new Float32Array(n * 12); J.inst.forEach(([c, p, q, nv, luz, m], i) => { a.set([c & 255, c >> 8, p, q, nv, luz], i * 6); M.set(m, i * 12); const w = veces(J.piezas[p]); for (let k = 0; k < 3; k++) if (se(nv, k)) suma[k] += (C[c]?.[k] ?? 0) * w; dc.add(J.piezas[p] + J.mats[J.paleta[q][0]]); });
  g.crudo.push(M, a); g.j.scenes[0].extras = { formato: 2, raiz: J.raiz, piezas: J.piezas, mats: J.mats, paleta: J.paleta, escala: J.escala, inst: [6, 7, n] };
  const bytes = g.guarda(PRE + '.glb.gz'), info = { lod0: { triangulos: Math.round(suma[0]), guardados, vertices: vert, comunes: n }, lod1: { triangulos: Math.round(suma[1]) }, lod2: { triangulos: Math.round(suma[2]) }, bytes };
  J.ficha.exportado = info; fs.writeFileSync(PRE + '.json', JSON.stringify(J.ficha)); console.log(JSON.stringify({ id: J.ficha.id, ...info, partes: g.partes }));
}
