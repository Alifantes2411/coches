// Coches modelados en Blender: monta en Three.js lo que lee `formato3d.js` y da funciones sencillas para abrir puertas, capó y portón, girar ruedas y
// encender luces. Ejes: delante +Z, arriba +Y, izquierda del coche +X, metros.
import * as THREE from 'three';
import { material } from './materiales3d.js';
import { abreCoche, abreComun, cifraEspejo, marcaDe } from './formato3d.js';
export { abreCoche, abreComun };

/** Geometría de Three.js a partir de { P, N, U, C, F, I }. `suelta`: pieza que gira o va por su cuenta (ruedas); no guarda su sitio de fábrica. */
export function geometria(q, suelta) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q.N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(q.U, 2)); g.setAttribute('color', new THREE.BufferAttribute(q.C, 4, true)); if (q.F && !suelta) g.setAttribute('fab', new THREE.BufferAttribute(q.F, 4)); g.setIndex(new THREE.BufferAttribute(q.I, 1)); return g;
}
/** Copia reflejada en x (la derecha a partir de la izquierda). Comparte lo que no cambia. */
export function refleja(g) {
  const r = new THREE.BufferGeometry(); for (const k of ['uv', 'color']) r.setAttribute(k, g.attributes[k]); const P = g.attributes.position.array.slice(), N = g.attributes.normal.array.slice(); for (let i = 0; i < P.length; i += 3) P[i] = -P[i]; for (let i = 0; i < N.length; i += 4) N[i] = -N[i];
  if (g.attributes.fab) { const F = g.attributes.fab.array.slice(); for (let i = 0; i < F.length; i += 4) { F[i] = -F[i]; F[i + 3] = cifraEspejo(F[i + 3]); } r.setAttribute('fab', new THREE.BufferAttribute(F, 4)); }
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); const J = g.index.array.slice(); for (let i = 0; i < J.length; i += 3) { const t = J[i + 1]; J[i + 1] = J[i + 2]; J[i + 2] = t; } r.setIndex(new THREE.BufferAttribute(J, 1)); return r;
}
/** Copia con media vuelta alrededor de la vertical: la rueda derecha a partir de la izquierda, sin poner del revés las letras del neumático ni el emblema de la llanta. */
export function mediaVuelta(g) {
  const r = new THREE.BufferGeometry(); for (const k of ['uv', 'color']) r.setAttribute(k, g.attributes[k]); r.setIndex(g.index); for (const [k, n, norm] of [['position', 3, false], ['normal', 4, true]]) { const A = g.attributes[k].array.slice(); for (let i = 0; i < A.length; i += n) { A[i] = -A[i]; A[i + 2] = -A[i + 2]; } r.setAttribute(k, new THREE.BufferAttribute(A, n, norm)); } return r;
}
const cercania = { Glass: 2, Lens: 1 }, EJE = new THREE.Vector3(), GIRO = new THREE.Quaternion(), V1 = new THREE.Vector3();
const malla = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = mat.name !== 'Glass' && mat.name !== 'Lens'; m.receiveShadow = true; m.renderOrder = cercania[mat.name] ?? 0; return m; };
/** Materiales de un coche. Con `U` (sus uniformes) lleva los suyos; las ruedas usan siempre la goma y el plástico comunes, que no cambian de un coche a otro. */
const deColor = (a, T, mat, U) => n => mat[n] ??= material(a.materiales[n] ?? { name: n }, T, U), deRueda = (a, T, mat, U) => { const M = deColor(a, T, mat, U), R = mat.ruedas ??= {}; return n => n === 'Rim' ? M(n) : R[n] ??= material(a.materiales[n] ?? { name: n }, T); };
const DE_RUEDA = /^(Tire|Rim|Brake_Disc)/;

// ---------- mallas del archivo: se hacen una vez y las comparten todos los coches de ese modelo ----------
/** Separa de una geometría los triángulos que cumplen `si(vértice)`. Devuelve { resto, sale }: `resto` comparte los vértices y conserva el largo y los tramos (los triángulos quitados quedan vacíos); `sale` va compacta y con sus propios tramos. */
export function aparta(g, tramos, si) {
  const I = g.index.array, J = I.slice(), n = g.attributes.position.count, id = new Int32Array(n).fill(-1), V = [], L = [], T = [];
  for (const t of tramos) { const v0 = V.length, i0 = L.length, ni = t.ni < 0 ? I.length : t.ni; for (let i = t.i; i < t.i + ni; i += 3) { if (I[i] === I[i + 1] || !si(I[i], t.pieza)) continue; for (let k = 0; k < 3; k++) { const a = I[i + k]; if (id[a] < 0) { id[a] = V.length; V.push(a); } L.push(id[a]); J[i + k] = I[t.i]; } } if (L.length > i0) T.push({ pieza: t.pieza, v: v0, nv: V.length - v0, i: i0, ni: L.length - i0 }); }
  if (!L.length) return { resto: g, sale: null }; const resto = new THREE.BufferGeometry(), sale = new THREE.BufferGeometry();
  for (const k in g.attributes) { const A = g.attributes[k], s = A.itemSize, B = new A.array.constructor(V.length * s); resto.setAttribute(k, A); V.forEach((v, i) => { for (let c = 0; c < s; c++) B[i * s + c] = A.array[v * s + c]; }); sale.setAttribute(k, new THREE.BufferAttribute(B, s, A.normalized)); }
  resto.setIndex(new THREE.BufferAttribute(J, 1)); sale.setIndex(V.length < 65536 ? new THREE.Uint16BufferAttribute(L, 1) : new THREE.Uint32BufferAttribute(L, 1)); sale.userData.tramos = T; return { resto, sale };
}
const ENTERA = p => [{ pieza: p, v: 0, nv: -1, i: 0, ni: -1 }];
/** Geometrías del nivel 0 por pieza y material, reflejos y copias incluidos: { pieza: { material: geometría } }. Es un generador: cada vuelta hace una pieza. */
export function* mallas0(a) {
  const D = {}, R = a.g0 = {}; for (const [p, S] of a.porPiezas()) { const s = DE_RUEDA.test(p); D[p] = Object.fromEntries(Object.entries(S).map(([m, q]) => [m, geometria(q, s)])); if (!a.piezas[p].refleja) R[p] = D[p]; yield p; }
  for (const p in a.piezas) { const z = a.piezas[p]; if (!z.copia || !D[z.copia]) continue; R[p] = Object.fromEntries(Object.entries(D[z.copia]).map(([m, g]) => [m, z.refleja ? refleja(g) : z.vuelta ? mediaVuelta(g) : g])); yield p; }
  a.listo0 = true;
}
/** Nivel 1 o 2: { cuerpo: { material: geometría con userData.tramos }, L: rueda izquierda, R: rueda derecha, frenoL, frenoR }. */
export function mallasN(a, nv) {
  const G = a.gN ??= {}; if (G[nv]) return G[nv]; const { cuerpo, rueda, freno } = a.ligero(nv), R = {}, hace = (S, s) => Object.fromEntries(Object.entries(S).map(([m, q]) => { const g = geometria(q, s); if (q.tramos) g.userData.tramos = q.tramos; return [m, g]; })), otra = S => Object.fromEntries(Object.entries(S).map(([m, g]) => [m, refleja(g)]));
  R.cuerpo = hace(cuerpo); R.L = hace(rueda, true); R.R = otra(R.L); R.frenoL = hace(freno, true); R.frenoR = otra(R.frenoL); return G[nv] = R;
}
/** Vértices de las embocaduras que el paragolpes lleva alrededor de cada tubo de serie: trozos sueltos, enteros dentro del hueco del tubo. `c`: dónde está la pieza. */
export function embocaduras(g, E, c = [0, 0, 0]) {
  const P = g.attributes.position.array, C = g.attributes.color.array, I = g.index.array, n = P.length / 3, K = new Map(), U = Int32Array.from({ length: n }, (_, i) => i), f = i => { while (U[i] !== i) i = U[i] = U[U[i]]; return i; }, dentro = new Uint8Array(n), mal = new Set();
  for (let i = 0; i < n; i++) { const x = P[i * 3] + c[0], y = P[i * 3 + 1] + c[1], z = P[i * 3 + 2] + c[2]; if (marcaDe('Detail', C[i * 4 + 3]) !== 2 && E.some(e => Math.hypot(x - e[0], y - e[1]) < .056 && z > e[2] - .02 && z < e[2] + .11)) dentro[i] = 1; }
  for (let i = 0; i < n; i++) if (dentro[i]) { const k = `${Math.round(P[i * 3] * 4000)},${Math.round(P[i * 3 + 1] * 4000)},${Math.round(P[i * 3 + 2] * 4000)}`, j = K.get(k); if (j === undefined) K.set(k, i); else U[f(i)] = f(j); }
  for (let t = 0; t < I.length; t += 3) { const L = [I[t], I[t + 1], I[t + 2]], D = L.filter(i => dentro[i]); for (const i of D.slice(1)) U[f(i)] = f(D[0]); } for (let t = 0; t < I.length; t += 3) { const L = [I[t], I[t + 1], I[t + 2]]; if (L.some(i => !dentro[i])) for (const i of L) if (dentro[i]) mal.add(f(i)); }
  return v => dentro[v] === 1 && !mal.has(f(v));
}
/** Variantes de un nivel sin las partes marcadas (alerón de serie, cola de escape, espejos). `quita`: { ala, cola, espejo }; con la cola de escape se aparta también su embocadura. Devuelve { geo, ala?, cola?, boca?, espejo? } por geometría; lo separado se comparte. */
export function variante(a, clave, g, pieza, mat, quita) {
  if (mat !== 'Detail' && mat !== 'Paint') return { geo: g }; const K = a.var ??= new Map(), P = pieza ? ENTERA(pieza) : g.userData.tramos, C = g.attributes.color.array, sep = (h, que, si) => { const k = `${clave}|${que}`; let r = K.get(k); if (!r) K.set(k, r = aparta(h, P, si)); return r; }, R = { geo: g }; let k = clave;
  const paso = (que, si) => { const r = sep(R.geo, k.slice(clave.length) + que, si); R.geo = r.resto; if (r.sale) R[que] = r.sale; k += que; };
  if (quita.cola && mat === 'Detail') { paso('cola', v => marcaDe('Detail', C[v * 4 + 3]) === 2); const E = a.nodos[0].extras.anclas?.escapes; if (E?.length && (!pieza || pieza === 'Bumper_Rear')) paso('boca', embocaduras(g, E, pieza ? [...a.piezas[pieza].centro] : undefined)); } if (quita.espejo && mat === 'Detail') paso('espejo', v => C[v * 4 + 3] === ESPEJO); if (quita.ala) paso('ala', (v, p) => !DE_RUEDA.test(p) && marcaDe(mat, C[v * 4 + 3]) === 1); return R;
}
const ESPEJO = 38;      // dibujo del espejo en el atlas de detalle
/** Suelta de la tarjeta y de la memoria las mallas de un archivo. */
export function sueltaMallas(a, solo0) {
  const fuera = g => g?.dispose(); if (a.g0) for (const S of Object.values(a.g0)) Object.values(S).forEach(fuera); a.g0 = null; a.listo0 = false; for (const [k, r] of a.var ?? []) if (!solo0 || k[0] === '0') { fuera(r.resto); fuera(r.sale); a.var.delete(k); }
  if (!solo0) { for (const N of Object.values(a.gN ?? {})) for (const S of Object.values(N)) Object.values(S).forEach(fuera); a.gN = null; }
}

export class Coche3D {
  /** `a`: coche leído con `abreCoche`; `T`: texturas comunes; `mat`: materiales que se quieran compartir. */
  constructor(a, T, mat = {}, U = undefined, { quita = {} } = {}) {
    this.archivo = a; this.ficha = a.nodos[0].extras; this.extras = []; this.piezas = {}; this.pivotes = {}; this.abiertas = {}; this.meta = {}; this.mat = mat; this.luces = { Head: 0, Tail: 0, Turn: 0 };
    const M = deColor(a, T, mat, U), MR = deRueda(a, T, mat, U); if (!a.listo0) for (const _ of mallas0(a)); const G = a.g0, O = a.nodos.map(n => { const o = new THREE.Object3D(); o.name = n.name; if (n.translation) o.position.fromArray(n.translation); o.userData = { ...n.extras }; return o; }); a.nodos.forEach((n, i) => n.children?.forEach(c => O[i].add(O[c]))); this.raiz = O[0];
    for (const p in a.piezas) {
      const z = a.piezas[p], L = [], s = DE_RUEDA.test(p); for (const m in G[p] ?? {}) { const r = s ? { geo: G[p][m] } : variante(a, `0|${p}|${m}`, G[p][m], p, m, quita), q = malla(r.geo, (s ? MR : M)(m)); O[z.i].add(q); L.push(q); for (const que of ['cola', 'boca', 'espejo', 'ala']) if (r[que]) { const e = malla(r[que], M(m)); O[z.i].add(e); this.extras.push({ pieza: p, malla: e, que }); } }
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
  constructor(a, nivel, T, mat = {}, U = undefined, { quita = {} } = {}) {
    this.archivo = a; this.nivel = nivel; this.ficha = a.nodos[0].extras; this.mat = mat; this.cuerpo = []; this.ruedas = {}; this.extras = []; const M = deColor(a, T, mat, U), MR = deRueda(a, T, mat, U), G = mallasN(a, nivel), R = `${a.ex.raiz}_LOD${nivel}`; this.raiz = new THREE.Object3D(); this.raiz.name = R;
    const c = new THREE.Object3D(); c.name = R + '_Body'; this.raiz.add(c); for (const m in G.cuerpo) { const g = G.cuerpo[m], r = variante(a, `${nivel}|${m}`, g, null, m, quita), q = malla(r.geo, M(m)); q.userData.tramos = g.userData.tramos; c.add(q); this.cuerpo.push(q); for (const que of ['cola', 'boca', 'ala']) if (r[que]) { const e = malla(r[que], M(m)); e.userData.tramos = r[que].userData.tramos; c.add(e); this.extras.push({ malla: e, que }); } }
    for (const w of ['FL', 'FR', 'RL', 'RR']) { const p = new THREE.Object3D(), o = new THREE.Object3D(); p.name = `${R}_Wheel_${w}_Pivot`; o.name = `${R}_Wheel_${w}`; p.position.fromArray(a.piezas['Wheel_' + w].centro); p.add(o); this.raiz.add(p); for (const [m, g] of Object.entries(G[w[1]])) o.add(malla(g, MR(m))); for (const [m, g] of Object.entries(G['freno' + w[1]])) (nivel > 1 ? o : p).add(malla(g, MR(m))); this.ruedas[w] = o; }
  }
  cuenta() { let t = 0, d = 0; this.raiz.traverse(o => { if (o.isMesh && o.visible) { t += o.geometry.index.count / 3; d++; } }); return { triangulos: t, llamadas: d }; }
}

/** Lee el coche completo. `datos`: bytes del .glb.gz (o el archivo ya abierto con `abreCoche`). `comun`: lo que da `abreComun`. */
export async function cargaCoche(datos, comun, T, mat) { return new Coche3D(datos.nodos ? datos : await abreCoche(datos, comun), T, mat); }
/** Los dos niveles ligeros: [nivel 1, nivel 2]. Comparten materiales. */
export async function cargaNiveles(datos, comun, T, mat = {}) { const a = datos.nodos ? datos : await abreCoche(datos, comun); return [new CocheLigero(a, 1, T, mat), new CocheLigero(a, 2, T, mat)]; }
