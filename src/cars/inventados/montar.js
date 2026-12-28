// Arma un coche inventado al cargarlo: refleja la mitad guardada y le pone cabina, piloto, ruedas y mecánica de las que comparten todos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { both, flip, merge } from '../espejo.js';
import { coarse } from '../paint.js';
import { mat } from '../mats.js';
import { regionOf } from '../damage.js';
import { buildWheel, REF } from '../wheel.js';
import { makeSpec } from './fabrica.js';
import { byId } from './datos.js';
import { TRIM, cabinOf } from './cabinas.js';
import { silhouette } from './cuerpos.js';
const specs = {};
/** Ficha de un coche inventado, o nada si no lo es. */
export const specFor = id => byId[id] && (specs[id] ||= Object.assign(makeSpec(byId[id]), { look: null }));
export const cabinFor = id => cabinOf(byId[id], specFor(id).warpK);
const share = (g, set) => { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, set[k] || g.attributes[k]); o.setIndex(g.index); if (g.drawRange.count !== Infinity) o.setDrawRange(g.drawRange.start, g.drawRange.count); o.boundingSphere = g.boundingSphere; return o; };
const bytes = c => { const q = new THREE.Color(c); return [q.r, q.g, q.b].map(v => Math.round(Math.sqrt(v) * 255)); };
/** El horno guarda el piloto con índice, y `dressSeat` (src/piloto.js) cuenta los vértices por triángulos: hay que deshacerlo o el cuerpo sale en pedazos. */
export const sinIndice = D => { if (!D?.geo.index) return D; const geo = D.geo.toNonIndexed(), inside = new THREE.BufferGeometry(); for (const k in geo.attributes) inside.setAttribute(k, geo.attributes[k]); inside.setDrawRange(D.inside.drawRange.start, D.inside.drawRange.count); geo.boundingSphere = inside.boundingSphere = D.geo.boundingSphere; return { ...D, geo, inside }; };
const suits = {}; /** Piloto con el mono de la marca. */
export function pilot(D, brand) {
  if (suits[brand]) return suits[brand]; D = sinIndice(D); const [, suit, trim] = TRIM[brand], a = D.geo.attributes.aC, C = a.array.slice(), S = bytes(suit), R = bytes(trim); for (let i = 0; i < C.length; i += 3) { const q = C[i] === 255 && C[i + 1] === 0 && C[i + 2] === 255 ? S : C[i] === 0 && C[i + 1] === 255 && C[i + 2] === 255 ? R : null; if (q) C.set(q, i); }
  const set = { aC: new THREE.BufferAttribute(C, 3, true) }; return suits[brand] = { ...D, geo: share(D.geo, set), inside: share(D.inside, set) };
}
const cloths = {}; /** Cabina en su sitio, a lo ancho del coche y con la tapicería de la marca. */
function cabin(K, s, car) {
  const q = s.warpK, g = new THREE.Group(), zs = s.zs, src = [], out = []; g.position.set(s.cx, s.cy, 0); let steer = null; const inner = K.group.clone(true); K.group.traverse(o => src.push(o)); inner.traverse(o => out.push(o)); src.forEach((o, i) => { if (o === K.steer) steer = out[i]; });
  const bare = q.tail === 'mid' || q.tail === 'pickup' && q.doors !== 5 || q.tail !== 'pickup' && silhouette(q).top(s.cx - 1.30) < 1.27 + s.cy, brand = car.brand;
  for (const o of [...inner.children]) { const n = o.material?.userData.src?.[0]; if (o.name === 'banco' && bare) continue; if (!o.isMesh || n === 'cluster' || o.name === 'mirrorC') o.position.z *= zs; else { o.scale.z *= zs; } g.add(o); }
  const cloth = cloths[brand] ||= (() => { let m; K.group.traverse(o => { if (o.material?.userData.src?.[1] === 'cloth') m = o.material; }); const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.color.set(TRIM[brand][0]).multiplyScalar(1.5); return c; })();
  g.traverse(o => { const n = o.material?.userData.src; if (n?.[1] === 'cloth') o.material = cloth; else if (n?.[0] === 'emblem') o.material = mat('emblem', brand); });
  if (bare) { const w = new THREE.Mesh(new THREE.BoxGeometry(.03, q.tail === 'mid' ? .66 : .62, 1.30 * zs), new THREE.MeshStandardMaterial({ color: '#141518', roughness: .95 })); w.position.set(-.70, q.tail === 'mid' || q.tail === 'pickup' ? .64 : .56, 0); g.add(w); }
  return { group: g, steer, lever: K.lever, mirror: K.mirror, roof: K.roof, trim: K.trim };
}
/** Mecánica de muestra estirada hasta el morro y la zaga de este coche. */
function guts(G, s, [nose, back, lid]) {
  const { geo, range, ref: [n0, b0, a0, y0] } = G, A = geo.attributes.position.array, P = A.slice(), up = s.lift, [f0, fn] = range[0], x0 = a0 - .25, x1 = s.axle - .25, k = (nose - x1) / (n0 - x0), ky = Math.max(.7, (lid - .2 - up) / (y0 - .2));
  for (let i = 0; i < P.length / 3; i++) { const j = i * 3; if (i >= f0 && i < f0 + fn) { P[j] = x1 + (A[j] - x0) * k; P[j + 1] = .2 + up + (A[j + 1] - .2) * ky; } else { P[j] = A[j] + back - b0; P[j + 1] = A[j + 1] + up; } P[j + 2] = A[j + 2] * s.zs; }
  const o = new THREE.BufferGeometry(); for (const n in geo.attributes) o.setAttribute(n, geo.attributes[n]); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); return o;
}
const whole = H => { const two = H.two && (H.two.index ? H.two.toNonIndexed() : H.two); if (!two && !H.one) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), 3)); return g; } /* faros de diodos: sin cuencos ni bombillas */ return mergeGeometries([...(H.one ? [H.one.index ? H.one.toNonIndexed() : H.one] : []), ...(two ? [two, flip(two)] : [])]); };
/** `T`: mitad horneada; `C`: lo común; `K`: su cabina. Devuelve la plantilla completa, como las de los coches de siempre. */
export function assemble(id, T, C, K) {
  const car = byId[id], s = specFor(id), H = T.B, body = both(H.body), glass = both(H.glass), low = { body: both(H.low.body), glass: both(H.low.glass) }, loose = g => g.index ? g.toNonIndexed() : g, one = loose(T.one.geo), two = loose(T.two.geo), kit = merge([[one, T.one.range], [two, T.two.range], [flip(two), T.two.range, 1]]);
  const reg = regionOf(T.P), I = body.index.array, A = body.attributes.position.array, shells = {}; for (const k of [1, 2, 3]) { const v = new Uint8Array(A.length / 3), L = []; for (let i = 0; i < v.length; i++) v[i] = reg(A[i * 3], A[i * 3 + 1], A[i * 3 + 2], k) > -.03 ? 1 : 0; for (let i = 0; i < I.length; i += 3) if (v[I[i]] || v[I[i + 1]] || v[I[i + 2]]) L.push(I[i], I[i + 1], I[i + 2]); const g = new THREE.BufferGeometry(); for (const n in body.attributes) g.setAttribute(n, body.attributes[n]); g.setIndex(L); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4); shells[k] = g; }
  const tail = T.tail ? s.pair ? both(T.tail) : T.tail : new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
  return { P: T.P, trace: T.trace, B: { body, glass, lamp: both(H.lamp), low }, hoodY: T.hoodY, kit: { geo: kit.geo, range: kit.range }, kitLow: coarse(kit.geo, .032), guts: guts(C.guts, s, T.ends), driver: pilot(C.driver, car.brand), seat: [s.cx, s.cy, -.35 * (s.zs - 1)], shells, rest: T.rest, bulbs: whole(T.bulbs), bowls: whole(T.bowls), third: T.third, inter: cabin(K, s, car), wheel: buildWheel(s, C.rims[s.rimId] || Object.values(C.rims)[0]), mirrors: T.mirrors, bucketGeo: both(T.bucketGeo), tail };
}
