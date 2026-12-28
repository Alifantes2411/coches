// Coches modelados en Blender: monta en Three.js lo que lee `formato3d.js` y da funciones sencillas para abrir puertas, capó y portón, girar ruedas y
// encender luces. Ejes: delante +Z, arriba +Y, izquierda del coche +X, metros.
import * as THREE from 'three';
import { material } from './materiales3d.js';
import { abreCoche, abreComun } from './formato3d.js';
export { abreCoche, abreComun };

/** Geometría de Three.js a partir de { P, N, U, C, I }. */
export function geometria(q) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(q.U, 2)); g.setAttribute('color', new THREE.BufferAttribute(q.C, 4, true)); g.setIndex(new THREE.BufferAttribute(q.I, 1)); return g;
}
/** Copia reflejada en x (la derecha a partir de la izquierda). Comparte lo que no cambia. */
export function refleja(g) {
  const r = new THREE.BufferGeometry(); for (const k of ['uv', 'color']) r.setAttribute(k, g.attributes[k]); const P = g.attributes.position.array.slice(), N = g.attributes.normal.array.slice(); for (let i = 0; i < P.length; i += 3) P[i] = -P[i]; for (let i = 0; i < N.length; i += 4) N[i] = -N[i];
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); const J = g.index.array.slice(); for (let i = 0; i < J.length; i += 3) { const t = J[i + 1]; J[i + 1] = J[i + 2]; J[i + 2] = t; } r.setIndex(new THREE.BufferAttribute(J, 1)); return r;
}
/** Copia con media vuelta alrededor de la vertical: la rueda derecha a partir de la izquierda, sin poner del revés las letras del neumático ni el emblema de la llanta. */
export function mediaVuelta(g) {
  const r = new THREE.BufferGeometry(); for (const k of ['uv', 'color']) r.setAttribute(k, g.attributes[k]); r.setIndex(g.index); for (const [k, n, norm] of [['position', 3, false], ['normal', 4, true]]) { const A = g.attributes[k].array.slice(); for (let i = 0; i < A.length; i += n) { A[i] = -A[i]; A[i + 2] = -A[i + 2]; } r.setAttribute(k, new THREE.BufferAttribute(A, n, norm)); } return r;
}
const cercania = { Glass: 2, Lens: 1 }, EJE = new THREE.Vector3(), GIRO = new THREE.Quaternion(), V1 = new THREE.Vector3();
const malla = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = mat.name !== 'Glass' && mat.name !== 'Lens'; m.receiveShadow = true; m.renderOrder = cercania[mat.name] ?? 0; return m; };
const deColor = (a, T, mat) => n => mat[n] ??= material(a.materiales[n] ?? { name: n }, T);

export class Coche3D {
  /** `a`: coche leído con `abreCoche`; `T`: texturas comunes; `mat`: materiales que se quieran compartir. */
  constructor(a, T, mat = {}) {
    this.archivo = a; this.ficha = a.nodos[0].extras; this.piezas = {}; this.pivotes = {}; this.abiertas = {}; this.meta = {}; this.mat = mat; this.luces = { Head: 0, Tail: 0, Turn: 0 };
    const M = deColor(a, T, mat), G = a.completo(), geo = {}, O = a.nodos.map(n => { const o = new THREE.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); o.userData = { ...n.extras }; return o; }); a.nodos.forEach((n, i) => n.children?.forEach(c => O[i].add(O[c]))); this.raiz = O[0];
    for (const p in a.piezas) {
      const z = a.piezas[p], de = z.copia ?? p, L = []; for (const m in G[de] ?? {}) { const k = de + m, g = geo[k] ??= geometria(G[de][m]), q = malla(z.refleja ? geo[k + 'r'] ??= refleja(g) : z.vuelta ? geo[k + 'v'] ??= mediaVuelta(g) : g, M(m)); O[z.i].add(q); L.push(q); }
      this.piezas[p] = { nombre: p, nodo: O[z.i], centro: new THREE.Vector3(...z.centro), mallas: L };
    }
    for (const o of O) if (o.userData.pivote_de) { const k = o.userData.pivote_de; this.pivotes[k] = o; o.userData.reposo = { p: o.position.clone(), q: o.quaternion.clone() }; if (this.piezas[k]) this.piezas[k].pivote = o; }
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

/** Versión ligera (nivel 1 o 2): un cuerpo por material, con el tramo de índices de cada pieza en `userData.tramos`, y cuatro ruedas. */
export class CocheLigero {
  constructor(a, nivel, T, mat = {}) {
    this.archivo = a; this.nivel = nivel; this.ficha = a.nodos[0].extras; this.mat = mat; this.cuerpo = []; this.ruedas = {}; const M = deColor(a, T, mat), { cuerpo, rueda } = a.ligero(nivel), R = `${a.ex.raiz}_LOD${nivel}`; this.raiz = new THREE.Object3D(); this.raiz.name = R;
    const c = new THREE.Object3D(); c.name = R + '_Body'; this.raiz.add(c); for (const m in cuerpo) { const q = malla(geometria(cuerpo[m]), M(m)); q.userData.tramos = cuerpo[m].tramos; c.add(q); this.cuerpo.push(q); }
    const G = Object.entries(rueda).map(([m, q]) => [geometria(q), M(m)]), E = G.map(([g, m]) => [refleja(g), m]);
    for (const w of ['FL', 'FR', 'RL', 'RR']) { const p = new THREE.Object3D(), o = new THREE.Object3D(); p.name = `${R}_Wheel_${w}_Pivot`; o.name = `${R}_Wheel_${w}`; p.position.fromArray(a.piezas['Wheel_' + w].centro); p.add(o); this.raiz.add(p); for (const [g, m] of w[1] === 'R' ? E : G) o.add(malla(g, m)); this.ruedas[w] = o; }
  }
  cuenta() { let t = 0, d = 0; this.raiz.traverse(o => { if (o.isMesh && o.visible) { t += o.geometry.index.count / 3; d++; } }); return { triangulos: t, llamadas: d }; }
}

/** Lee el coche completo. `datos`: bytes del .glb.gz (o el archivo ya abierto con `abreCoche`). `comun`: lo que da `abreComun`. */
export async function cargaCoche(datos, comun, T, mat) { return new Coche3D(datos.nodos ? datos : await abreCoche(datos, comun), T, mat); }
/** Los dos niveles ligeros: [nivel 1, nivel 2]. Comparten materiales. */
export async function cargaNiveles(datos, comun, T, mat = {}) { const a = datos.nodos ? datos : await abreCoche(datos, comun); return [new CocheLigero(a, 1, T, mat), new CocheLigero(a, 2, T, mat)]; }
