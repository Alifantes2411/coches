// Lee los coches horneados: mallas, atlas y árbol de piezas que tools/hornear.mjs dejó en src/assets/coches.
// Cada coche va comprimido en su propia etiqueta del HTML, y los últimos, en coches2.js; build.mjs los coloca. El formato lo escribe hornear.js.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { atlasUV } from './body.js';
import { mat } from './mats.js';

const bytes = s => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const b = atob(s), n = b.length, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = b.charCodeAt(i); return o; };
/** Descomprime la plantilla de un modelo; el trabajo pesado va fuera del hilo del juego. */
export async function unpack(id, keep = false) {
  const tag = document.getElementById('coche-' + id), far = window.GARAJE?.[id]; if (!tag && !far) throw new Error('falta el coche ' + id); const src = bytes(far || tag.textContent.trim()); if (!keep) far ? delete window.GARAJE[id] : tag.remove(); // los que se cargan y se sueltan a ratos se quedan en su etiqueta
  const [buf] = await Promise.all([new Response(new Blob([src]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(), MeshoptDecoder.ready]); return read(buf);
}
/** Reconstruye la plantilla a partir de los datos ya descomprimidos: [largo del índice, índice, trozos…]. */
export function read(buf) {
  const n = new Uint32Array(buf, 0, 1)[0], { root, bufs, sets, geos, mats, objs } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n + (-n & 3);
  const raw = i => new Uint8Array(buf, base + bufs[i][0], bufs[i][1]);
  const vertex = (i, count, size) => { const o = new Uint8Array(count * size); MeshoptDecoder.decodeVertexBuffer(o, count, size, raw(i)); return o; };
  const index = memo(i => { const [, , count, size] = bufs[i], o = new Uint8Array(count * size); MeshoptDecoder.decodeIndexBuffer(o, count, size, raw(i)); return new THREE.BufferAttribute(size === 2 ? new Uint16Array(o.buffer) : new Uint32Array(o.buffer), 1); });
  const READ = {
    // decimales en 16 bits, repartidos entre el mínimo y el máximo de la malla
    q(a, count) { const w = a.n + (a.n & 1), v = new Uint16Array(vertex(a.b, count, w * 2).buffer), o = new Float32Array(count * a.n); for (let k = 0; k < a.n; k++) for (let i = 0, q = k, p = k, m = a.min[k], s = a.step; i < count; i++, q += w, p += a.n) o[p] = m + v[q] * s; return new THREE.BufferAttribute(o, a.n); },
    // normales: octaedro de 12 bits por eje
    o(a, count) { const v = new Int16Array(vertex(a.b, count, 4).buffer), o = new Float32Array(count * 3); for (let i = 0, q = 0, p = 0; i < count; i++, q += 2, p += 3) { let x = v[q] / a.m, y = v[q + 1] / a.m; const z = 1 - Math.abs(x) - Math.abs(y), t = Math.max(-z, 0); x += x >= 0 ? -t : t; y += y >= 0 ? -t : t; const l = 1 / Math.sqrt(x * x + y * y + z * z); o[p] = x * l; o[p + 1] = y * l; o[p + 2] = z * l; } return new THREE.BufferAttribute(o, 3); },
    // atlas de la carrocería: cada vértice dice desde qué vista se pinta
    w(a, count, at) { const v = vertex(a.b, count, 4), P = at.position.array, o = new Float32Array(count * 2), e = [0, 0], V = a.v || []; for (let i = 0; i < count; i++) { atlasUV(v[i * 4], P[i * 3], P[i * 3 + 1], P[i * 3 + 2], e, ...V); o[i * 2] = e[0]; o[i * 2 + 1] = e[1]; } return new THREE.BufferAttribute(o, 2); },
    // octetos tal cual, a cuatro por vértice
    b(a, count) { const v = vertex(a.b, count, 4), o = a.n === 4 ? v : new (a.s ? Int8Array : Uint8Array)(count * a.n); if (a.n < 4) for (let i = 0; i < count; i++) for (let k = 0; k < a.n; k++) o[i * a.n + k] = v[i * 4 + k]; return new THREE.BufferAttribute(a.s && a.n === 4 ? new Int8Array(o.buffer) : o, a.n, !!a.f); },
  };
  const set = memo(i => { const at = {}; for (const [k, a] of Object.entries(sets[i].at)) at[k] = READ[a.t](a, sets[i].count, at); return Object.entries(at); });
  const geo = memo(i => { const d = geos[i], g = new THREE.BufferGeometry(); for (const [k, a] of set(d.set)) if (!d.no?.includes(k)) g.setAttribute(k, a); if (d.index !== undefined) g.setIndex(index(d.index)); if (d.range) g.setDrawRange(...d.range); if (d.ball) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...d.ball), d.ball[3]); return g; });
  const material = memo(i => mat(...mats[i]));
  const obj = memo(i => { const d = objs[i], o = d.geo === undefined ? new THREE.Group() : new THREE.Mesh(geo(d.geo), material(d.mat)); o.name = d.name || ''; o.position.fromArray(d.p); o.rotation.order = d.o; o.quaternion.fromArray(d.q); o.scale.fromArray(d.s); o.castShadow = !!d.cast; o.receiveShadow = !!d.rec; o.visible = !d.off; for (const k of d.sub) o.add(obj(k)); return o; });
  const val = v => { if (Array.isArray(v)) return v.map(val); if (!v || typeof v !== 'object') return v; const [k] = Object.keys(v); switch (k) { case '$g': return geo(v.$g); case '$m': return material(v.$m); case '$o': return obj(v.$o); case '$b': return raw(v.$b); case '$M': return new THREE.Matrix4().fromArray(v.$M); case '$V': return new THREE.Vector3(...v.$V); } return Object.fromEntries(Object.entries(v).map(([k, e]) => [k, val(e)])); };
  return val(root);
}
const memo = f => { const m = new Map(); return i => { if (!m.has(i)) m.set(i, f(i)); return m.get(i); }; };
