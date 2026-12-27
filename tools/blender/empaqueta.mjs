// Escribe los .glb de un coche a partir de lo que deja exporta.py:
//   <id>.glb      nivel 0, con todas las piezas y sus pivotes
//   <id>_lod.glb  niveles 1 y 2: un cuerpo por material (con el tramo de cada pieza en extras) y las cuatro ruedas
// Compresión EXT_meshopt_compression; posiciones con filtro exponencial (los nodos quedan con escala 1), normales octaédricas, color de 8 bits.
// uso: node empaqueta.mjs crudo salida [--sin-comprimir]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(path.resolve(import.meta.dirname, '../../package.json'));
const { MeshoptEncoder: E } = await import(pathToFileURL(req.resolve('meshoptimizer')).href); await E.ready;
const [crudo, salida, ...ops] = process.argv.slice(2), COMPRIME = !ops.includes('--sin-comprimir');
const J = JSON.parse(fs.readFileSync(crudo + '.json', 'utf8')), B = fs.readFileSync(crudo + '.bin');
const TEX = '../texturas/';

function malla(p) {   // lee un trozo crudo y lo reordena para la caché de vértices
  const V = new Float32Array(B.buffer.slice(B.byteOffset + p.o, B.byteOffset + p.o + p.v * 48)), T = new Uint32Array(B.buffer.slice(B.byteOffset + p.o + p.v * 48, B.byteOffset + p.o + p.v * 48 + p.t * 12));
  const [map, n] = E.reorderMesh(T, true, true), W = new Float32Array(n * 12);
  for (let i = 0; i < p.v; i++) if (map[i] !== 0xffffffff) W.set(V.subarray(i * 12, i * 12 + 12), map[i] * 12);
  return { V: W, T, n };
}
function une(L) {
  const n = L.reduce((s, m) => s + m.n, 0), t = L.reduce((s, m) => s + m.T.length, 0), V = new Float32Array(n * 12), T = new Uint32Array(t); let a = 0, b = 0; const r = [];
  for (const m of L) { V.set(m.V, a * 12); for (let i = 0; i < m.T.length; i++) T[b + i] = m.T[i] + a; r.push([a, m.n, b, m.T.length]); a += m.n; b += m.T.length; }
  return { V, T, n, r };
}
class Glb {
  constructor() { this.j = { asset: { version: '2.0', generator: 'The Last Tenth · tools/blender' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }, { magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 33071 }], accessors: [], bufferViews: [], buffers: [] }; this.b = []; this.o = 0; this.falso = 0; this.mat = {}; this.tex = {}; this.ext = new Set(); }
  pon(u8) { const o = this.o; this.b.push(u8); this.o += u8.length; const r = (4 - this.o % 4) % 4; if (r) { this.b.push(new Uint8Array(r)); this.o += r; } return o; }
  vista(data, count, stride, mode, filter, target) {   // data: ya filtrada si toca
    const u8 = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (!COMPRIME) { this.j.bufferViews.push({ buffer: 0, byteOffset: this.pon(u8), byteLength: u8.length, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target }); return this.j.bufferViews.length - 1; }
    const c = E.encodeGltfBuffer(u8, count, stride, mode), off = this.pon(c), len = count * stride;
    this.j.bufferViews.push({ buffer: 1, byteOffset: this.falso, byteLength: len, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: off, byteLength: c.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
    this.falso += len + (4 - len % 4) % 4; this.ext.add('EXT_meshopt_compression'); return this.j.bufferViews.length - 1;
  }
  acc(o) { this.j.accessors.push(o); return this.j.accessors.length - 1; }
  textura(n, clamp) { const k = n + (clamp ? '|c' : ''); if (!(k in this.tex)) { let i = this.j.images.findIndex(q => q.uri === TEX + n + '.webp'); if (i < 0) i = this.j.images.push({ uri: TEX + n + '.webp', mimeType: 'image/webp', name: n }) - 1; this.tex[k] = this.j.textures.push({ sampler: clamp ? 1 : 0, extensions: { EXT_texture_webp: { source: i } } }) - 1; this.ext.add('EXT_texture_webp'); } return this.tex[k]; }
  material(n) {
    if (n in this.mat) return this.mat[n]; const p = J.materiales[n], m = { name: n, pbrMetallicRoughness: { metallicFactor: p.metal ?? 0, roughnessFactor: p.rough ?? 1 } }, r = m.pbrMetallicRoughness;
    if (p.color) r.baseColorFactor = [...p.color, 1];
    if (p.tex) r.baseColorTexture = { index: this.textura(p.tex, n === 'Glass') };
    if (p.orm) { r.metallicRoughnessTexture = { index: this.textura(p.orm) }; r.metallicFactor = r.roughnessFactor = 1; }
    if (p.normal) m.normalTexture = { index: this.textura(p.normal), scale: p.fnormal ?? 1 };
    if (p.alfa) { m.alphaMode = 'BLEND'; m.doubleSided = n === 'Glass'; }
    if (p.barniz) { m.extensions = { KHR_materials_clearcoat: { clearcoatFactor: p.barniz, clearcoatRoughnessFactor: p.rbarniz, ...(p.nbarniz ? { clearcoatNormalTexture: { index: this.textura(p.nbarniz) } } : {}) } }; this.ext.add('KHR_materials_clearcoat'); }
    if (p.emite) { m.emissiveFactor = [0, 0, 0]; m.extras = { emite: p.emite }; }     // apagadas: el juego sube la emisión al encender
    return this.mat[n] = this.j.materials.push(m) - 1;
  }
  prim(mat, { V, T, n }, extras, bits = 13, tex = 4096) {
    const P = new Float32Array(n * 3), N = new Float32Array(n * 4), U = new Float32Array(n * 2), C = new Uint8Array(n * 4); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], dentro = true;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = V[i * 12 + k]; N[i * 4 + k] = V[i * 12 + 3 + k]; } for (let k = 0; k < 2; k++) { const u = U[i * 2 + k] = V[i * 12 + 6 + k]; if (u < 0 || u > 1) dentro = false; } for (let k = 0; k < 4; k++) C[i * 4 + k] = Math.min(255, Math.round(Math.min(1, Math.max(0, V[i * 12 + 8 + k])) * 63.75) * 4); }
    const pf = COMPRIME ? new Float32Array(1) : null, at = {};
    let D = P, Nn, Un, ut;
    if (COMPRIME) { const f = E.encodeFilterExp(P, n, 12, bits, 'SharedVector'); at.POSITION = this.vista(f, n, 12, 'ATTRIBUTES', 'EXPONENTIAL', 34962); D = decodeExp(f); }
    else at.POSITION = this.vista(P, n, 12, 'ATTRIBUTES', null, 34962);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const q = D[i * 3 + k]; if (q < lo[k]) lo[k] = q; if (q > hi[k]) hi[k] = q; }
    at.POSITION = this.acc({ bufferView: at.POSITION, componentType: 5126, count: n, type: 'VEC3', min: lo, max: hi });
    if (COMPRIME) at.NORMAL = this.vista(E.encodeFilterOct(N, n, 4, 8), n, 4, 'ATTRIBUTES', 'OCTAHEDRAL', 34962);
    else { const q = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(N[i * 4 + k] * 127); at.NORMAL = this.vista(q, n, 4, 'ATTRIBUTES', null, 34962); }
    at.NORMAL = this.acc({ bufferView: at.NORMAL, componentType: 5120, normalized: true, count: n, type: 'VEC3' }); this.ext.add('KHR_mesh_quantization');
    if (dentro) { const q = new Uint16Array(n * 2); for (let i = 0; i < n * 2; i++) q[i] = Math.min(65535, Math.round(U[i] * tex) * (65536 / tex)); at.TEXCOORD_0 = this.acc({ bufferView: this.vista(q, n, 4, 'ATTRIBUTES', null, 34962), componentType: 5123, normalized: true, count: n, type: 'VEC2' }); }
    else at.TEXCOORD_0 = this.acc({ bufferView: COMPRIME ? this.vista(E.encodeFilterExp(U, n, 8, tex > 2000 ? 11 : 9, 'SharedVector'), n, 8, 'ATTRIBUTES', 'EXPONENTIAL', 34962) : this.vista(U, n, 8, 'ATTRIBUTES', null, 34962), componentType: 5126, count: n, type: 'VEC2' });
    at.COLOR_0 = this.acc({ bufferView: this.vista(C, n, 4, 'ATTRIBUTES', null, 34962), componentType: 5121, normalized: true, count: n, type: 'VEC4' });
    const corto = n < 65535, I = corto ? new Uint16Array(T) : T;
    const ix = this.acc({ bufferView: this.vista(I, T.length, corto ? 2 : 4, 'TRIANGLES', null, 34963), componentType: corto ? 5123 : 5125, count: T.length, type: 'SCALAR' });
    return { attributes: at, indices: ix, material: this.material(mat), ...(extras ? { extras } : {}) };
  }
  nodo(o) { return this.j.nodes.push(o) - 1; }
  guarda(f) {
    const j = this.j; j.extensionsUsed = [...this.ext]; j.extensionsRequired = [...this.ext].filter(e => e !== 'KHR_materials_clearcoat'); if (!j.textures.length) { delete j.textures; delete j.images; }
    j.buffers = [{ byteLength: this.o }]; if (this.falso) j.buffers.push({ byteLength: this.falso, extensions: { EXT_meshopt_compression: { fallback: true } } });
    let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]); const h = Buffer.alloc(20), h2 = Buffer.alloc(8);
    h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + s.length + this.o, 8); h.writeUInt32LE(s.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(this.o, 0); h2.writeUInt32LE(0x004e4942, 4);
    fs.writeFileSync(f, Buffer.concat([h, s, h2, ...this.b])); return fs.statSync(f).size;
  }
}
function decodeExp(u8) { const i = new Int32Array(u8.buffer, u8.byteOffset, u8.byteLength / 4), f = new Float32Array(i.length); for (let k = 0; k < i.length; k++) f[k] = (i[k] << 8 >> 8) * 2 ** (i[k] >> 24); return f; }

const base = path.join(salida, J.ficha.id), info = {}, RUEDAS = ['FL', 'FR', 'RL', 'RR'];
{ // nivel 0. Lo repetido no se guarda: `copia` (y `refleja`) dicen de qué nodo sale la malla; `mitad` = nº de índices que hay que reflejar en x
  const g = new Glb(), id = {}, pos = {}, cu = {}; let tri = 0, dc = 0, ver = 0, guardados = 0;
  for (const n of J.nodos) {
    const p = n.padre ? pos[n.padre] : [0, 0, 0], t = n.pos.map((v, k) => v - p[k]); pos[n.nombre] = n.pos;
    const o = { name: n.nombre }; if (t.some(v => Math.abs(v) > 1e-7)) o.translation = t; if (n.extras) o.extras = n.extras;
    if (!n.padre) { const { piezas, ...f } = J.ficha; o.extras = f; }
    if (n.prims) {
      const c = cu[n.nombre] = [0, 0, 0], ps = Object.entries(n.prims).map(([m, L]) => { const q = une(L.map(malla)), k = L[0].mitad ? q.r[0] : [0, 0, 0, 0]; c[0] += (q.T.length + k[3]) / 3; c[1] += q.n + k[1]; c[2]++; guardados += q.T.length / 3; return g.prim(m, q, k[3] ? { mitad: k[3], vertices: k[1] } : undefined, /Chassis_Core$/.test(n.nombre) ? 14 : 13); });
      o.mesh = g.j.meshes.push({ name: n.nombre, primitives: ps }) - 1;
    }
    const c = cu[n.extras?.copia ?? n.nombre]; if (c) { tri += c[0]; ver += c[1]; dc += c[2]; }
    id[n.nombre] = g.nodo(o); if (n.padre) (g.j.nodes[id[n.padre]].children ??= []).push(id[n.nombre]); else g.j.scenes[0].nodes.push(id[n.nombre]);
  }
  info.lod0 = { triangulos: tri, guardados, vertices: ver, llamadas: dc, bytes: g.guarda(base + '.glb') };
}
if (Object.keys(J.niveles).length) { // niveles 1 y 2: tramos = [pieza, vértice, nº, índice, nº, modo] con modo 0 tal cual, 1 mitad que se refleja, o el nombre de la pieza gemela
  const g = new Glb(), wh = J.nodos.filter(n => /_Wheel_.._Pivot$/.test(n.nombre));
  for (const [niv, Q] of Object.entries(J.niveles)) {
    let tri = 0, dc = 0, ver = 0; const R = `${J.raiz}_LOD${niv}`, raiz = g.nodo({ name: R, children: [], extras: { nivel: +niv, id: J.ficha.id } }); g.j.scenes[0].nodes.push(raiz);
    for (const [grupo, ms] of Object.entries(Q)) {
      const rueda = grupo === 'Wheel', ps = Object.entries(ms).map(([m, L]) => { const u = une(L.map(malla)); L.forEach((p, i) => { const k = rueda ? 4 : p.mitad || p.par ? 2 : 1; tri += u.r[i][3] / 3 * k; ver += u.r[i][1] * k; }); dc += rueda ? 4 : 1; return g.prim(m, u, rueda ? undefined : { tramos: L.map((p, i) => [p.pieza, ...u.r[i], p.par ?? (p.mitad ? 1 : 0)]) }, niv === '1' ? 13 : 11, niv === '1' ? 2048 : 1024); });
      const mesh = g.j.meshes.push({ name: `${R}_${grupo}`, primitives: ps }) - 1;
      if (!rueda) g.j.nodes[raiz].children.push(g.nodo({ name: `${R}_Body`, mesh }));
      else for (const w of wh) { const c = w.nombre.match(/Wheel_(..)_/)[1], o = c === 'FL' ? { name: `${R}_Wheel_FL`, mesh } : { name: `${R}_Wheel_${c}`, extras: { copia: `${R}_Wheel_FL`, refleja: c[1] === 'R' } }; g.j.nodes[raiz].children.push(g.nodo({ name: `${R}_Wheel_${c}_Pivot`, translation: w.pos, children: [g.nodo(o)] })); }
    }
    info['lod' + niv] = { triangulos: tri, vertices: ver, llamadas: dc };
  }
  info.bytes_lod = g.guarda(base + '_lod.glb');
}
J.ficha.exportado = info; fs.writeFileSync(base + '.json', JSON.stringify(J.ficha)); console.log(JSON.stringify({ id: J.ficha.id, ...info }));
