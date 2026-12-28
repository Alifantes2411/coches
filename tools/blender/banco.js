// Banco de pruebas de los coches 3D en Three.js: lo usan `banco.mjs` (comprobaciones y fotos) y la demostración.
import * as THREE from 'three';
import { entorno } from './luz.js';
import { cargaTexturas, TEXTURAS } from '../../src/cars/materiales3d.js';
import { cargaCoche, cargaNiveles, abreCoche, abreComun } from '../../src/cars/coche3d.js';
import * as D from '../../src/cars/destruccion.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); r.setSize(innerWidth, innerHeight); document.body.style.margin = 0; document.body.appendChild(r.domElement);
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.info.autoReset = false;
const esc = new THREE.Scene(); esc.background = new THREE.Color('#7d8791'); esc.environment = entorno(r); esc.environmentIntensity = 1;
const sol = new THREE.DirectionalLight('#fff2df', 2.8); sol.position.set(3.5, 7, 5); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 18 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; esc.add(sol);
const suelo = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#55595e', roughness: .85 })); suelo.receiveShadow = true; esc.add(suelo);
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, .05, 300);
let T; const coches = {}, baja = async u => (await fetch(u)).arrayBuffer();
const V = { f34: [[2.9, 1.45, 4.9], [0, .62, .15], 32], f34d: [[-2.9, 1.45, 4.9], [0, .62, .15], 32], r34: [[3.1, 1.55, -4.9], [0, .66, -.1], 32], costado: [[4.6, 1.75, 2.6], [0, .6, 0], 32], lado: [[8, .9, 0], [0, .68, 0], 30], frente: [[0, 1.0, 8], [0, .66, 0], 24], zaga: [[0, 1.0, -8], [0, .66, 0], 24], arriba: [[.01, 9, 0], [0, 0, 0], 32], cara: [[1.7, 1.05, 3.6], [.15, .62, 1.3], 34], cola: [[1.9, 1.15, -3.6], [.1, .68, -1.3], 34], puesto: [[.37, 1.13, -.25], [.25, .86, .9], 70], cabina: [[2.7, 1.45, .9], [0, .72, -.15], 42], picado: [[3.2, 3.6, 4.2], [0, .5, 0], 32], rueda: [[1.75, .55, 1.75], [.78, .32, 1.26], 30], faro: [[1.25, .85, 2.75], [.55, .60, 1.9], 30], motor: [[.95, 2.05, 3.4], [0, .72, 1.40], 40] };
const cuenta = () => ({ triangulos: r.info.render.triangles, llamadas: r.info.render.calls });
Object.assign(window, {
  THREE, r, esc, cam, coches, V, D, CARGA: { cargaCoche, cargaNiveles, abreCoche },
  async prepara() { T = await cargaTexturas(n => `../texturas/${n}.webp`); window.T = T; window.comun = await abreComun(await baja('../coches/comun.glb.gz')); return Object.keys(T).length; },
  async trae(id, lod) { const b = await baja(`../coches/${id}.glb.gz`), t = performance.now(), a = await abreCoche(b, comun), M = {}; if (lod) coches[id + '_lod'] = await cargaNiveles(a, comun, T, M); else coches[id] = await cargaCoche(a, comun, T, M); return Math.round(performance.now() - t); },
  solo(o) { for (const k of [...esc.children]) if (k !== sol && k !== suelo && k !== sol.target) esc.remove(k); if (o) esc.add(o); },
  foto(v, z = 1) { const n = v[0] === '@' && v.slice(1).split('/').map(Number), q = n ? [n.slice(0, 3), n.slice(3, 6), n[6]] : typeof v === 'string' ? V[v] : v; cam.position.fromArray(q[0]); const t = new THREE.Vector3().fromArray(q[1]); cam.position.sub(t).multiplyScalar(z).add(t); cam.fov = q[2]; cam.updateProjectionMatrix(); cam.lookAt(t); r.info.reset(); const a = performance.now(); r.render(esc, cam); return { ...cuenta(), ms: Math.round(performance.now() - a) }; },
});
window.listo = true;
