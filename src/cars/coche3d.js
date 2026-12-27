// Coches modelados en Blender: lee los .glb de modelos/coches, despliega lo que va guardado una sola vez (mitades y gemelas) y da funciones sencillas
// para abrir puertas, capó y portón, girar ruedas y encender luces. Ejes: delante +Z, arriba +Y, izquierda del coche +X, metros.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { material } from './materiales3d.js';

const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
cargador.register(p => ({ name: 'MATERIALES_COMUNES', loadMaterial: i => { const d = p.json.materials[i], m = new THREE.MeshBasicMaterial({ name: d.name }); m.userData.def = d; return Promise.resolve(m); } }));

/** Copia reflejada en x (la derecha a partir de la izquierda). */
export function refleja(g) {
  const r = new THREE.BufferGeometry(), sg = { position: 1, normal: 1 };
  for (const [k, a] of Object.entries(g.attributes)) {
    if (!sg[k]) { r.setAttribute(k, a); continue; }
    const s = a.itemSize, n = a.count, st = a.isInterleavedBufferAttribute ? a.data.stride : s, of = a.offset ?? 0, src = a.isInterleavedBufferAttribute ? a.data.array : a.array, q = new src.constructor(n * s);
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) q[i * s + c] = c ? src[i * st + of + c] : -src[i * st + of]; r.setAttribute(k, new THREE.BufferAttribute(q, s, a.normalized));
  }
  const I = g.index.array, J = new I.constructor(I.length); for (let i = 0; i < I.length; i += 3) { J[i] = I[i]; J[i + 1] = I[i + 2]; J[i + 2] = I[i + 1]; } r.setIndex(new THREE.BufferAttribute(J, 1)); r.userData = { ...g.userData }; return r;
}
const lee = a => { if (!a.isInterleavedBufferAttribute) return a.array; const s = a.itemSize, st = a.data.stride, q = new a.data.array.constructor(a.count * s); for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) q[i * s + c] = a.data.array[i * st + a.offset + c]; return q; };
/** Geometría entera a partir de una con trozos que se reflejan. `trozos` = [[vértice, nº, índice, nº]…]. */
function despliega(g, trozos) {
  const I = g.index.array, n = g.attributes.position.count, nv = trozos.reduce((s, t) => s + t[1], 0), ni = trozos.reduce((s, t) => s + t[3], 0), N = n + nv, r = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize, src = lee(a), q = new src.constructor(N * s); q.set(src); let o = n; for (const [v, c] of trozos) { q.set(src.subarray(v * s, (v + c) * s), o * s); if (k === 'position' || k === 'normal') for (let i = 0; i < c; i++) q[(o + i) * s] *= -1; o += c; } r.setAttribute(k, new THREE.BufferAttribute(q, s, a.normalized)); }
  const J = new (N < 65536 ? Uint16Array : Uint32Array)(I.length + ni); J.set(I); let o = n, w = I.length; const nuevos = [];
  for (const [v, c, i0, ic] of trozos) { nuevos.push([o, c, w, ic]); for (let i = 0; i < ic; i += 3) { J[w + i] = I[i0 + i] - v + o; J[w + i + 1] = I[i0 + i + 2] - v + o; J[w + i + 2] = I[i0 + i + 1] - v + o; } w += ic; o += c; }
  r.setIndex(new THREE.BufferAttribute(J, 1)); r.userData = { ...g.userData, nuevos }; return r;
}
const mallas = o => { const L = []; if (o.isMesh) L.push(o); for (const c of o.children) if (c.isMesh && !c.userData.pieza) L.push(c); return L; };
const cercania = { Glass: 2, Lens: 1 };

export class Coche3D {
  /** `gltf`: archivo leído; `T`: texturas comunes. */
  constructor(gltf, T, compartidos = {}) {
    this.raiz = gltf.scene.children[0]; this.raiz.removeFromParent(); this.ficha = this.raiz.userData; this.piezas = {}; this.pivotes = {}; this.abiertas = {}; this.meta = {}; this.mat = compartidos;
    const por = {}, geo = {}; this.raiz.traverse(o => por[o.name] = o);
    const pon = m => { const d = m.material.userData.def; m.material = this.mat[d.name] ??= material(d, T); m.castShadow = d.name !== 'Glass' && d.name !== 'Lens'; m.receiveShadow = true; m.renderOrder = cercania[d.name] ?? 0; };
    for (const o of Object.values(por)) if (o.userData.pieza && !o.userData.copia) for (const m of mallas(o)) { const u = m.geometry.userData; if (u.mitad) m.geometry = despliega(m.geometry, [[0, u.vertices, 0, u.mitad]]); m.geometry.userData = {}; pon(m); }
    for (const o of Object.values(por)) if (o.userData.copia) for (const m of mallas(por[o.userData.copia])) { const k = m.geometry.uuid + (o.userData.refleja ? 'r' : ''); geo[k] ??= o.userData.refleja ? refleja(m.geometry) : m.geometry; const q = new THREE.Mesh(geo[k], m.material); q.castShadow = m.castShadow; q.receiveShadow = true; q.renderOrder = m.renderOrder; o.add(q); }
    this.raiz.updateWorldMatrix(true, true); const inv = this.raiz.matrixWorld.clone().invert();
    for (const o of Object.values(por)) {
      const p = o.userData.pieza, v = o.userData.pivote_de; if (v) this.pivotes[v] = o;
      if (p) { const c = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv); this.piezas[p] = { nombre: p, nodo: o, centro: c, mallas: mallas(o) }; }
    }
    for (const [k, o] of Object.entries(this.pivotes)) { o.userData.reposo = { p: o.position.clone(), q: o.quaternion.clone() }; if (this.piezas[k]) this.piezas[k].pivote = o; }
    for (const m of Object.values(this.mat)) if (m.name === 'Glass' && !compartidos.Glass) this.mat.Glass = m;
    this.luces = { Head: 0, Tail: 0, Turn: 0 };
  }
  /** Piezas con bisagra: Door_FL, Door_FR, Door_RL, Door_RR, Hood, Trunk_Lid. */
  get bisagras() { return Object.keys(this.pivotes).filter(k => this.pivotes[k].userData.bisagra); }
  /** Deja una pieza abierta `t` (0 cerrada … 1 a tope) al momento. */
  pon(k, t) { const o = this.pivotes[k]; if (!o?.userData.bisagra) return; this.abiertas[k] = t; this.meta[k] = t; const e = EJE.fromArray(o.userData.eje); o.quaternion.copy(o.userData.reposo.q).multiply(GIRO.setFromAxisAngle(e, t * o.userData.tope * Math.PI / 180)); }
  /** Abre o cierra con suavidad: basta llamar a `paso(dt)` en cada fotograma. */
  abre(k, t = 1) { if (this.pivotes[k]?.userData.bisagra) this.meta[k] = Math.max(0, Math.min(1, t)); }
  abreTodo(t = 1) { for (const k of this.bisagras) this.abre(k, t); }
  paso(dt) { for (const k in this.meta) { const a = this.abiertas[k] ?? 0, m = this.meta[k]; if (a === m) continue; let n = a + (m - a) * (1 - Math.exp(-dt * 5.5)); if (Math.abs(m - n) < .002) n = m; this.pon(k, n); this.meta[k] = m; } }
  /** Separa las piezas para la vista explotada, `t` 0..1. */
  explota(t) {
    const { morro, zaga, ancho } = this.ficha.medidas, W = ancho / 2;
    for (const [k, o] of Object.entries(this.pivotes)) {
      if (o.parent !== this.raiz) { if (o.userData.reposo) { o.position.copy(o.userData.reposo.p); if (/^Glass_[FR][LR]$/.test(k)) o.position.x += Math.sign(this.piezas[k].centro.x) * .28 * t; if (/^SideMirror/.test(k)) o.position.x += Math.sign(this.piezas[k].centro.x) * .45 * t; if (k === 'Glass_Rear') { o.position.y += .30 * t; o.position.z -= .25 * t; } } continue; }
      const c = this.piezas[k]?.centro ?? V1.setFromMatrixPosition(o.matrix), s = Math.abs(c.x) > .2 ? Math.sign(c.x) : 0; let d;
      if (k === 'Hood') d = [0, .85, .35]; else if (k === 'Trunk_Lid') d = [0, .55, -.65]; else if (k === 'Bumper_Front') d = [0, -.02, .80]; else if (k === 'Bumper_Rear') d = [0, -.02, -.80]; else if (k === 'Grille_Insert') d = [0, .16, 1.15]; else if (k === 'Glass_Windshield') d = [0, 1.0, .35]; else if (k === 'Glass_Rear') d = [0, .9, -.35];
      else if (k === 'Glass_Quarter') d = [0, .55, -.2]; else if (k === 'Steering_Wheel') d = [0, 1.25, 0]; else if (k.startsWith('Headlight')) d = [s * .30, .22, .95]; else if (k.startsWith('Taillight')) d = [s * .30, .22, -.95]; else if (k.startsWith('Fender')) d = [s * .60, .10, Math.sign(c.z) * .28]; else if (k.startsWith('Door')) d = [s * .85, 0, 0]; else if (k.startsWith('Wheel')) d = [s * 1.10, 0, 0]; else d = [s * .5, 0, 0];
      o.position.copy(o.userData.reposo.p).addScaledVector(V1.fromArray(d), t);
    }
    const I = this.piezas.Interior?.nodo, En = this.piezas.Engine?.nodo; if (I) I.position.y = 1.2 * t; if (En) En.position.y = .5 * t; if (this.explotado = t) for (const w of ['FL', 'FR', 'RL', 'RR']) { const s = w[1] === 'L' ? 1 : -1; for (const [a, d] of [['Tire', .42], ['Rim', .18]]) if (this.piezas[`${a}_${w}`]) this.piezas[`${a}_${w}`].nodo.position.x = s * d * t; } else for (const w of ['FL', 'FR', 'RL', 'RR']) for (const a of ['Tire', 'Rim']) if (this.piezas[`${a}_${w}`]) this.piezas[`${a}_${w}`].nodo.position.x = 0;
  }
  gira(w, ang) { const r = this.piezas[`Wheel_${w}`]; if (r) r.nodo.rotation.x = ang; }
  dirige(ang) { for (const w of ['FL', 'FR']) { const p = this.pivotes['Wheel_' + w]; if (p) p.rotation.y = ang + (p.userData.torcida?.conv ?? 0); } if (this.pivotes.Steering_Wheel) this.pivotes.Steering_Wheel.quaternion.copy(this.pivotes.Steering_Wheel.userData.reposo.q).multiply(GIRO.setFromAxisAngle(EJE.fromArray(this.pivotes.Steering_Wheel.userData.eje ?? [0, 0, 1]), ang * 9)); }
  enciende({ faros = 0, freno = 0, inter = 0 } = {}) { const m = this.mat; if (m.Emissive_Head) m.Emissive_Head.emissiveIntensity = faros * 5; if (m.Emissive_Tail) m.Emissive_Tail.emissiveIntensity = Math.max(freno * 3.2, faros * .8); if (m.Emissive_Turn) m.Emissive_Turn.emissiveIntensity = inter * 3; }
  pinta(color, i = 1) { const m = this.mat[i === 2 ? 'Paint2' : 'Paint']; if (m) m.color.set(color); }
  cuenta() { let t = 0, d = 0; this.raiz.traverse(o => { if (o.isMesh && o.visible) { t += o.geometry.index.count / 3; d++; } }); return { triangulos: t, llamadas: d }; }
}
const EJE = new THREE.Vector3(), GIRO = new THREE.Quaternion(), V1 = new THREE.Vector3();

/** Versión ligera (nivel 1 o 2): un cuerpo por material, con el tramo de índices de cada pieza en `tramos`, y cuatro ruedas. */
export class CocheLigero {
  constructor(raiz, T, compartidos = {}) {
    this.raiz = raiz; this.mat = compartidos; this.cuerpo = []; this.ruedas = {}; const por = {}; raiz.traverse(o => por[o.name] = o); const geo = {};
    const pon = m => { const d = m.material.userData.def; m.material = this.mat[d.name] ??= material(d, T); m.castShadow = d.name !== 'Glass' && d.name !== 'Lens'; m.receiveShadow = true; m.renderOrder = cercania[d.name] ?? 0; };
    for (const o of Object.values(por)) if (/_Body$/.test(o.name)) for (const m of mallas(o)) {
      const L = m.geometry.userData.tramos, dobla = L.filter(t => t[5]), g = dobla.length ? despliega(m.geometry, dobla.map(t => t.slice(1, 5))) : m.geometry, tr = [];
      for (const t of L) { tr.push({ pieza: t[0], v: t[1], nv: t[2], i: t[3], ni: t[4] }); if (t[5]) { const n = g.userData.nuevos[dobla.indexOf(t)]; tr.push({ pieza: typeof t[5] === 'string' ? t[5] : t[0], v: n[0], nv: n[1], i: n[2], ni: n[3] }); } }
      g.userData = {}; m.geometry = g; pon(m); m.userData.tramos = tr; this.cuerpo.push(m);
    }
    for (const w of ['FL', 'FR', 'RL', 'RR']) { const o = Object.values(por).find(q => q.name.endsWith(`_Wheel_${w}`)); this.ruedas[w] = o; if (!o) continue; if (!o.userData.copia) for (const m of mallas(o)) pon(m); }
    for (const w of ['FR', 'RL', 'RR']) { const o = this.ruedas[w]; if (o?.userData.copia) for (const m of mallas(this.ruedas.FL)) { const k = m.geometry.uuid + o.userData.refleja; geo[k] ??= o.userData.refleja ? refleja(m.geometry) : m.geometry; const q = new THREE.Mesh(geo[k], m.material); q.castShadow = true; q.receiveShadow = true; o.add(q); } }
  }
  cuenta() { let t = 0, d = 0; this.raiz.traverse(o => { if (o.isMesh && o.visible) { t += o.geometry.index.count / 3; d++; } }); return { triangulos: t, llamadas: d }; }
}

const lee_ = async b => cargador.parseAsync(b instanceof Uint8Array ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b, '');
/** Lee el coche completo. `datos`: ArrayBuffer del .glb. */
export async function cargaCoche(datos, T, compartidos) { return new Coche3D(await lee_(datos), T, compartidos); }
/** Lee los dos niveles ligeros: devuelve [nivel 1, nivel 2]. */
export async function cargaNiveles(datos, T, compartidos = {}) { const g = await lee_(datos); return g.scene.children.slice().map(r => { r.removeFromParent(); return new CocheLigero(r, T, compartidos); }); }
