// Banco de pruebas de los coches inventados (solo desarrollo): esculpe, monta y retrata.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sculpt } from '../src/cars/plantilla.js';
import { makeSpec } from '../src/cars/inventados/fabrica.js';
import { both, flip, merge } from '../src/cars/espejo.js';
import { atlasMaps, paintAtlas } from '../src/cars/atlas.js';
import { paintMaterial, paintUniforms, glassMaterial, bucketMaterial, packMaterial, flakeOf } from '../src/cars/paint.js';
import { buildWheel } from '../src/cars/wheel.js';
import color from '../src/assets/marca/emblemas.webp';
import relief from '../src/assets/marca/emblemas_n.webp';
import { SHEET } from '../src/cars/mats.js';
import * as D from '../src/cars/inventados/datos.js';
import { write } from '../src/cars/hornear.js';
export { D };
const sheet = async (src, k) => { const i = new Image(); i.src = src; await i.decode(); const t = new THREE.Texture(i); if (k) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
export const ready = Promise.all([sheet(color, 1), sheet(relief)]).then(([a, b]) => { SHEET.map = a; SHEET.nor = b; });
const zip = async u => new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(b => Math.round(b.byteLength / 1024));
export async function size() { const T = now.T, o = {}; o.todo = await zip(write(T)); for (const k of ['trace', 'one', 'two', 'rest', 'bulbs', 'bowls', 'mirrors', 'bucketGeo', 'tail']) o[k] = await zip(write({ x: T[k], atlas: T.atlas })); for (const k of ['body', 'glass', 'lamp', 'low']) o['B.' + k] = await zip(write({ x: T.B[k], atlas: T.atlas })); return o; }
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(R.domElement);
const S = new THREE.Scene(); S.background = new THREE.Color('#8d959c'); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .02).texture; S.environmentIntensity = .9; { const l = new THREE.DirectionalLight('#fff', 2.2); l.position.set(4, 7, 5); S.add(l); const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#565b60', roughness: .9 })); f.rotation.x = -Math.PI / 2; S.add(f); }
let now = null;
export function build(car) {
  const spec = makeSpec(car), t0 = performance.now(), T = sculpt(car.id, spec), G = new THREE.Group(), maps = atlasMaps(paintAtlas(T.trace)), u = paintUniforms(maps); u.uFlake.value = flakeOf(car.color);
  const add = (g, m, p = G) => { const o = new THREE.Mesh(g, m); p.add(o); return o; }; add(both(T.B.body), paintMaterial(u, car.color)); add(both(T.bucketGeo), bucketMaterial(maps, spec.lampWall, spec.lampClear));
  const K = merge([[T.one.geo, T.one.range], [T.two.geo, T.two.range], [flip(T.two.geo), T.two.range, 1]]), km = packMaterial(u); km.color.set(car.color); add(K.geo, km); if (T.tail) add(T.tail, km); for (const r of T.rest) add(r.geo, r.mat);
  const bm = new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: .1, emissive: '#fff0d8', emissiveIntensity: .8 }), wm = new THREE.MeshStandardMaterial({ color: '#d6dbe0', roughness: .1, metalness: 1, side: 2 }); for (const [H, m] of [[T.bulbs, bm], [T.bowls, wm]]) { if (H.one) add(H.one, m); if (H.two) add(both(H.two), m); }
  add(T.third, new THREE.MeshStandardMaterial({ color: '#5a0406' })); for (const q of T.mirrors) add(q.geo, new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: .02, metalness: 1 })); add(both(T.B.lamp), glassMaterial(maps, .03, 1.5, 1)).renderOrder = 3; add(both(T.B.glass), glassMaterial(maps, .8, 1.9)).renderOrder = 4;
  const w = buildWheel(spec); for (const [x, s] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const o = w.group.clone(); if (s < 0) o.rotation.y = Math.PI; o.position.set(x * spec.axle, spec.wheelR, s * spec.track); G.add(o); }
  if (now) { S.remove(now.G); } S.add(G); now = { G, spec, T }; return { ms: Math.round(performance.now() - t0), tri: T.B.body.index.count / 3 };
}
const V = { f34: [5.2, 1.7, 4.2, 19.5], r34: [-5.2, 1.9, 4.2, 19.5], lado: [0, 1.0, 9.5, 23], frente: [9, 1.0, 0, 12.5], zaga: [-9, 1.1, 0, 12.5], cara: [3.4, 1.0, 1.9, 24], arriba: [.4, 9, 2, 26], cola: [-3.6, 1.2, 1.9, 24] };
export function shot(v, w, h) { R.setSize(w, h, false); const [x, y, z, f] = V[v], c = new THREE.PerspectiveCamera(f, w / h, .05, 60), k = now.spec.length / 4.05, near = v === 'cara' || v === 'cola'; c.position.set(x * (near ? 1 : k) + (near ? Math.sign(x) * (now.spec.length / 2 - 2) : 0), y * (near ? 1 : k), z * (near ? 1 : k)); c.lookAt(near ? Math.sign(x) * (now.spec.length / 2 - .5) : now.spec.am, now.spec.height * .44, near ? .25 : 0); R.render(S, c); }
