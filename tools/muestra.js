// Banco de coches ya horneados (solo desarrollo): los carga como el juego y los retrata con el aspecto que se pida.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import '../src/emblemas.js';
import { createCar, dropModel, drawCluster, loadModel } from '../src/cars/car.js';
import { cleanLook, stockLook } from '../src/aspecto.js';
import { CARS } from '../src/cars/inventados/datos.js';
import { MODELS } from '../src/cars/modelos.js';
export { CARS, MODELS };
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.toneMapping = THREE.ACESFilmicToneMapping; document.body.append(R.domElement);
const S = new THREE.Scene(); S.background = new THREE.Color('#8d959c'); S.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .02).texture; S.environmentIntensity = .9; const sun = new THREE.DirectionalLight('#fff', 2.2); sun.position.set(4, 7, 5); S.add(sun); const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#565b60', roughness: .9 })); floor.rotation.x = -Math.PI / 2; S.add(floor);
let car = null; export const night = v => { S.environmentIntensity = v ? .12 : .9; sun.intensity = v ? .1 : 2.2; S.background.set(v ? '#0a0c10' : '#8d959c'); };
export async function load(id) { if (car) { S.remove(car.root); car.dispose(); dropModel(car.id); car = null; } const t0 = performance.now(); await loadModel(id); const t1 = performance.now(), c = CARS.find(q => q.id === id); car = createCar(id, c?.color || MODELS[id].color || '#b3121b'); S.add(car.root); car.setDriver(false); let tri = 0; car.root.traverse(o => { if (o.isMesh && o.visible) tri += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; }); return { carga: Math.round(t1 - t0), crear: Math.round(performance.now() - t1), tri: Math.round(tri), mem: R.info.memory.geometries + 'g ' + R.info.memory.textures + 't' }; }
export function look(L, color) { car.setLook(L ? { ...stockLook(), ...L } : null, 1024); if (color) car.setColor(color); }
export const driver = v => car.setDriver(v), wreck = k => { const n = 10; car.setDamage(k ? { version: 1, level: k, toe: [0, 0, 0, 0], camber: [0, 0, 0, 0], scrape: Array(n).fill(k * .5), partLevel: () => 0, ratio: i => i === 3 || i === 4 ? 0 : k } : null); };
const V = { f34: [5.2, 1.7, 4.2, 19.5], r34: [-5.2, 1.9, 4.2, 19.5], lado: [0, 1.0, 9.5, 23], frente: [9, 1.0, 0, 12.5], zaga: [-9, 1.1, 0, 12.5], cara: [3.4, 1.0, 1.9, 24], arriba: [.4, 9, 2, 26], cola: [-3.6, 1.2, 1.9, 24], bajo: [5, .5, 3.6, 20], buje: [2.6, .55, 3.4, 9, 1.25, .31, .75], placa: [-5.4, 1.0, .01, 13], volante: [-.45, 1.25, -.32, 40, .45, .82, -.33], techo: [-3.4, 3.4, 2.6, 24] };
export function shot(v, w, h) {
  R.setSize(w, h, false); const s = car.spec, L = s.length || 4.05, cockpit = v === 'dentro' || v === 'detras', c = new THREE.PerspectiveCamera(20, w / h, .03, 60); car.setCockpit(v === 'dentro');
  if (V[v]?.length === 7 && v !== 'placa') { const [x, y, z, f, a, b, d] = V[v]; c.fov = f; c.position.set(v === 'buje' ? s.axle + x - 1.25 : s.eye[0] + x + .1, y, z); c.lookAt(v === 'buje' ? s.axle : s.eye[0] + .55, v === 'buje' ? s.wheelR : b, d); } else if (cockpit) { drawCluster(car.cluster, 87, 3900, '3'); c.fov = 74; const [x, y, z] = s.eye; if (v === 'dentro') { c.position.set(x, y, z); c.lookAt(x + 3, y - .55, z * .4); } else { c.fov = 60; c.position.set(x + .8, y + .1, z + .9); c.lookAt(x - .8, y - .5, .1); } } else { const [x, y, z, f] = V[v], near = v === 'cara' || v === 'cola' || v === 'placa', k = L / 4.05, am = s.am || 0; c.fov = f; c.position.set(near ? x + Math.sign(x) * (L / 2 - 2) + am : x * k + am, y * (near ? 1 : k), z * (near ? 1 : k)); c.lookAt(near ? Math.sign(x) * (L / 2 - .5) + am : am, (s.height || 1.45) * .44, near ? .25 : 0); }
  c.updateProjectionMatrix(); R.render(S, c);
}
