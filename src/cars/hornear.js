// Guarda la plantilla de un coche en el formato que lee horno.js. Solo lo usa tools/hornear.mjs.
import * as THREE from 'three';
import { MeshoptEncoder } from 'meshoptimizer';
import { sculpt } from './plantilla.js';
import { MODELS } from './modelos.js';
import { atlasUV } from './body.js';
export { supply } from './externo.js';
export const IDS = Object.keys(MODELS);
import { CARS, byId } from './inventados/datos.js';
import { makeSpec } from './inventados/fabrica.js';
import { CABINS } from './inventados/cabinas.js';
import { bakeCabin, bakeCommon } from './inventados/comun.js';
/** Todo lo que se guarda: los coches de siempre, los inventados y lo que estos comparten. */
export const ALL = { real: IDS, inv: CARS.map(c => c.id), cab: Object.keys(CABINS).map(k => 'cab-' + k), com: ['inv-comun'] };

const FINE = 2047; // normales: 12 bits por eje (0,03 grados)
/** Devuelve los datos sin comprimir de un modelo. */
export async function bake(id) { await MeshoptEncoder.ready; return write(byId[id] ? sculpt(id, makeSpec(byId[id])) : id.startsWith('cab-') ? bakeCabin(id.slice(4)) : id === 'inv-comun' ? bakeCommon(bakeCabin('n5u')) : sculpt(id)); }
export function write(T) {
  const chunks = [], bufs = [], sets = [], geos = [], mats = [], objs = []; let at = 0;
  const buf = (u8, ...more) => { chunks.push([at, u8]); bufs.push([at, u8.byteLength, ...more]); at += u8.byteLength + (-u8.byteLength & 3); return bufs.length - 1; };
  const ids = (list, make) => { const m = new Map(); return v => { if (!m.has(v)) { const i = list.length; m.set(v, i); list.push(null); list[i] = make(v); } return m.get(v); }; };
  // cada atributo pasa a enteros en filas de 4 u 8 octetos
  const whole = (name, a, n, pos) => {
    const A = a.array, k = a.itemSize; if (a.isInterleavedBufferAttribute) throw new Error('atributo entrelazado');
    if (A instanceof Uint8Array || A instanceof Int8Array) { const o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) o[i * 4 + q] = A[i * k + q]; return { o, size: 4, info: { t: 'b', n: k, ...(A instanceof Int8Array && { s: 1 }), ...(a.normalized && { f: 1 }) } }; }
    if (!(A instanceof Float32Array)) throw new Error('tipo sin formato: ' + name);
    if (name === 'uv' && n > 4) { // carrocería: el atlas sale de la posición y de la vista (0..3) desde la que se pinta
      const o = new Uint8Array(n * 4), P = pos.array, e = [0, 0]; let ok = true; for (let i = 0; i < n && ok; i++) { let w = 0; for (; w < 5; w++) { atlasUV(w, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], e, ...(T.atlas || [])); if (Math.abs(e[0] - A[i * 2]) < 1e-5 && Math.abs(e[1] - A[i * 2 + 1]) < 1e-5) break; } o[i * 4] = w; ok = w < 5; } if (ok) return { o, size: 4, info: { t: 'w', ...(T.atlas && { v: T.atlas }) } }; }
    if (name === 'normal') { const o = new Int16Array(n * 2); for (let i = 0; i < n; i++) { let x = A[i * 3], y = A[i * 3 + 1], z = A[i * 3 + 2]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const u = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), v = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = u; y = v; } o[i * 2] = Math.round(x * FINE); o[i * 2 + 1] = Math.round(y * FINE); } return { o: new Uint8Array(o.buffer), size: 4, info: { t: 'o', m: FINE } }; }
    const min = Array(k).fill(Infinity), max = Array(k).fill(-Infinity); for (let i = 0; i < n * k; i++) { if (!Number.isFinite(A[i])) throw new Error('número roto en ' + name); min[i % k] = Math.min(min[i % k], A[i]); max[i % k] = Math.max(max[i % k], A[i]); }
    const step = Math.max((Math.max(...max.map((v, q) => v - min[q])) || 1) / 65535, name === 'position' ? 1e-4 : name === 'color' ? 1 / 4095 : 0), w = k + (k & 1), o = new Uint16Array(n * w); for (let i = 0; i < n; i++) for (let q = 0; q < k; q++) o[i * w + q] = Math.round((A[i * k + q] - min[q]) / step); return { o: new Uint8Array(o.buffer), size: w * 2, info: { t: 'q', n: k, min, step } };
  };
  // triángulos ordenados para la tarjeta, sin mover ninguno de su tramo; los cristales no se tocan, que el orden cuenta al transparentarse
  const still = new Set([T.B?.glass, T.B?.lamp, T.B?.low.glass]), cuts = new Map([[T.kit?.geo.attributes.position, Object.values(T.kit?.range || {})], [T.driver?.geo.attributes.position, [[T.driver?.inside.drawRange.start, T.driver?.inside.drawRange.count]]]]);
  const order = (g, r) => {
    const src = g.index || 0, n = src ? src.count : r.map.length, I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = r.map[src ? src.array[i] : i]; if (still.has(g)) return [src, I];
    const at = [...new Set([0, n, ...(src ? [] : cuts.get(g.attributes.position) || []).flatMap(([a, c]) => [a, a + c])])].sort((a, b) => a - b); for (let k = 1; k < at.length; k++) { const part = I.slice(at[k - 1], at[k]), [remap] = MeshoptEncoder.reorderMesh(part, true, true), back = new Uint32Array(r.count); remap.forEach((v, i) => { if (v !== 0xffffffff) back[v] = i; }); I.set(part.map(v => back[v]), at[k - 1]); } return [src, I];
  };
  const store = (I, count) => { const n = I.length, big = count > 65535; if (!n || n % 3) throw new Error('malla sin triángulos enteros'); return buf(MeshoptEncoder.encodeIndexBuffer(new Uint8Array((big ? I : Uint16Array.from(I)).buffer), n, big ? 4 : 2), n, big ? 4 : 2); };
  // mallas que comparten vértices: se funden los repetidos una sola vez y todas estrenan índice
  const setOf = new Map(), set = g => {
    const key = g.attributes.position; if (setOf.has(key)) return setOf.get(key);
    const n = key.count, L = Object.entries(g.attributes).map(([k, a]) => [k, whole(k, a, n, key)]), size = L.reduce((s, [, w]) => s + w.size, 0), row = new Uint8Array(size), seen = new Map(), map = new Uint32Array(n), keep = [], dec = new TextDecoder('latin1');
    for (let i = 0; i < n; i++) { let o = 0; for (const [, w] of L) { row.set(w.o.subarray(i * w.size, (i + 1) * w.size), o); o += w.size; } const s = dec.decode(row); let r = seen.get(s); if (r === undefined) { seen.set(s, r = keep.length); keep.push(i); } map[i] = r; }
    const count = keep.length, r = { i: sets.push(null) - 1, map, count, names: Object.keys(g.attributes), index: new Map() }; setOf.set(key, r);
    // los vértices se guardan en el orden en que los pide la malla principal
    const [main, I] = order(g, r), rank = new Int32Array(count).fill(-1), list = []; for (const v of I) if (rank[v] < 0) { rank[v] = list.length; list.push(v); } for (let v = 0; v < count; v++) if (rank[v] < 0) { rank[v] = list.length; list.push(v); } for (let i = 0; i < n; i++) map[i] = rank[map[i]]; r.index.set(main, store(I.map(v => rank[v]), count));
    const info = {}; for (const [k, w] of L) { const o = new Uint8Array(count * w.size); list.forEach((v, j) => { const i = keep[v]; o.set(w.o.subarray(i * w.size, (i + 1) * w.size), j * w.size); }); info[k] = { ...w.info, b: buf(MeshoptEncoder.encodeVertexBuffer(o, count, w.size)) }; }
    sets[r.i] = { count, at: info }; return r;
  };
  const geo = ids(geos, g => {
    const s = set(g), src = g.index || 0; if (!s.index.has(src)) s.index.set(src, store(order(g, s)[1], s.count)); const ix = s.index.get(src);
    const no = s.names.filter(k => !g.attributes[k]), extra = Object.keys(g.attributes).filter(k => !s.names.includes(k)); if (extra.length) throw new Error('atributos de más: ' + extra); const d = g.drawRange, b = g.boundingSphere;
    return { set: s.i, index: ix, ...(no.length && { no }), ...(Number.isFinite(d.count) && { range: [d.start, d.count] }), ...(b && { ball: [...b.center.toArray(), b.radius] }) };
  });
  const material = ids(mats, m => { if (!m.userData.src) throw new Error('material sin nombre'); return m.userData.src; });
  const obj = ids(objs, o => ({ ...(o.isMesh && { geo: geo(o.geometry), mat: material(o.material) }), ...(o.name && { name: o.name }), p: o.position.toArray(), q: o.quaternion.toArray(), o: o.rotation.order, s: o.scale.toArray(), ...(o.castShadow && { cast: 1 }), ...(o.receiveShadow && { rec: 1 }), ...(!o.visible && { off: 1 }), sub: o.children.map(k => obj(k)) }));
  const val = v => {
    if (Array.isArray(v)) return v.map(val); if (v === undefined || v === null || typeof v === 'boolean' || typeof v === 'string') return v; if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('número roto'); return v; }
    if (v.isBufferGeometry) return { $g: geo(v) }; if (v.isMaterial) return { $m: material(v) }; if (v.isObject3D) return { $o: obj(v) }; if (v.isMatrix4) return { $M: v.elements }; if (v.isVector3) return { $V: v.toArray() }; if (v instanceof Uint8Array) return { $b: buf(v) };
    if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error('dato sin formato: ' + (v.constructor?.name || typeof v)); return Object.fromEntries(Object.entries(v).map(([k, e]) => [k, val(e)]));
  };
  const root = val(T), json = new TextEncoder().encode(JSON.stringify({ root, bufs, sets, geos, mats, objs })), base = 4 + json.length + (-json.length & 3), out = new Uint8Array(base + at); new Uint32Array(out.buffer, 0, 1)[0] = json.length; out.set(json, 4); for (const [o, u] of chunks) out.set(u, base + o); return out;
}
export { THREE };
