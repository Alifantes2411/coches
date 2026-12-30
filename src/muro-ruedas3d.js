// Cómo se ven los muros de neumáticos: las pilas quietas por zonas, las que se hunden al empujarlas, las ruedas sueltas girando de verdad, y la goma y el polvo que saltan. La física está en muro-ruedas.js.
import * as THREE from 'three';
import { Muro, RUEDA } from './muro-ruedas.js'; import { PUFF } from './fx.js';
const PI = Math.PI, ZONA = 45, SUELTAS = 232, CERCA = 42, ROJA = '#b02020', CLARA = '#d8d8d4', _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NADA = new THREE.Matrix4().makeScale(0, 0, 0), rnd = a => (Math.random() - .5) * 2 * a;
/** Neumático tumbado, con el eje hacia arriba. `n`: gajos; `tacos`: dibujo en relieve y letras del flanco, para verlo de cerca. La pintura solo agarra por fuera: dentro y en los surcos es goma negra. */
function neumatico(n, tacos) {
  const R = RUEDA.r, A = RUEDA.a, perfil = [[.235, -.45, .10], [.232, -.80, .16], [.27, -.98, .32], [.335, -1, .42], [.378, -.80, .72], [R, -.52, 1], [R, .52, 1], [.378, .80, .72], [.335, 1, .42], [.27, .98, .32], [.232, .80, .16], [.235, .45, .10], [.30, .30, .02], [.30, -.30, .02]], P = [], C = [], I = [], m = perfil.length;
  for (let i = 0; i <= n; i++) { const surco = tacos && i % 2, t = (i + (surco ? .34 : 0)) / n * PI * 2; perfil.forEach(([r, h, k], j) => { const banda = j === 5 || j === 6, hombro = j === 4 || j === 7, q = banda && surco ? r - .006 : hombro && surco ? r - .004 : r, letra = tacos && (j === 3 || j === 8) && (i % n) / n < .30 ? 1.35 : 1, sucio = 1 - .22 * (.5 + .5 * Math.sin(i * 2.7 + j)); P.push(Math.cos(t) * q, h * A * 1.02, Math.sin(t) * q); const v = (banda && surco ? .45 : k) * letra * sucio; C.push(v, v, v); }); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; I.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); if (tacos) g = g.toNonIndexed(); g.computeVertexNormals(); if (!tacos) { const N = g.attributes.normal; for (let j = 0; j < m; j++) { const z = n * m + j; _v.set(N.getX(j) + N.getX(z), N.getY(j) + N.getY(z), N.getZ(j) + N.getZ(z)).normalize(); N.setXYZ(j, _v.x, _v.y, _v.z); N.setXYZ(z, _v.x, _v.y, _v.z); } } return g;
}

export class Muro3D {
  /** `pilas`: las de pilasDe y las que se añadan; `G`: grupo del escenario. */
  constructor(G, pilas, height) {
    this.pilas = pilas; this.height = height; this.cerca = neumatico(18, false); this.lejos = neumatico(8, false); this.detalle = neumatico(56, true); const mat = this.mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .9, vertexColors: true }); this.sitio = []; this.zonas = [];
    const by = new Map(); pilas.forEach((p, n) => { const k = Math.floor(p.x / ZONA) + ',' + Math.floor(p.z / ZONA); (by.get(k) || by.set(k, []).get(k)).push(n); });
    for (const L of by.values()) { const o = new THREE.InstancedMesh(this.lejos, mat, L.length * RUEDA.n); L.forEach((n, a) => { this.sitio[n] = [o, a * RUEDA.n]; this.pon(n, 0, 0); for (let h = 0; h < RUEDA.n; h++) o.setColorAt(a * RUEDA.n + h, this.tono(pilas[n], n, h)); }); o.receiveShadow = true; o.computeBoundingSphere(); o.boundingSphere.radius += .5; G.add(o); this.zonas.push(o); }
    const suelta = g => { const o = new THREE.InstancedMesh(g, mat, SUELTAS); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.setColorAt(0, _c.set('#ffffff')); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.count = 0; o.visible = false; G.add(o); return o; }; this.S = pilas.length ? [suelta(this.detalle), suelta(this.cerca)] : []; this.muro = null; this.v = -1; this.movidas = new Set();
  }
  /** Cada rueda, con la pintura un poco distinta. */
  tono(p, n, h) { const k = .82 + .18 * ((n * 7 + h * 13) % 11) / 10; return _c.set(p.roja ? ROJA : CLARA).multiplyScalar(k); }
  /** Coloca la pila `n` corrida `x, z` metros: arriba cede más que abajo. */
  pon(n, x, z, fuera) { const [o, a] = this.sitio[n], p = this.pilas[n]; for (let h = 0; h < RUEDA.n; h++) { const k = .55 + .15 * h; if (fuera) o.setMatrixAt(a + h, NADA); else o.setMatrixAt(a + h, _m.compose(_p.set(p.x + x * k + Math.sin(n * 5 + h * 3) * .012, p.y + .13 + h * RUEDA.sube, p.z + z * k + Math.cos(n * 3 + h * 7) * .012), _q.setFromAxisAngle(UP, (n * 2.4 + h * 1.7) % 6.28), _s)); } o.instanceMatrix.needsUpdate = true; }
  /** Al empezar una carrera, todas a su sitio. */
  empieza(R) { this.para(); if (this.pilas.length && R) this.muro = R.muro = new Muro(R, this.pilas, this.height, 7 + (R.cars.length * 131)); this.v = 0; this.leido = 0; }
  para() { for (const n of this.movidas) this.pon(n, 0, 0); this.movidas.clear(); for (const o of this.S) { o.count = 0; o.visible = false; } this.muro = null; }
  update(dt, cam, fx) {
    const c = cam.position; for (const o of this.zonas) { const near = o.boundingSphere.center.distanceTo(c) - o.boundingSphere.radius < 38, g = near ? this.cerca : this.lejos; if (o.geometry !== g) o.geometry = g; o.castShadow = near; } const M = this.muro; if (!M) return;
    if (this.v !== M.v) { this.v = M.v; for (const p of M.hundidas) { this.pon(p.n, p.viva ? p.ox : 0, p.viva ? p.oz : 0, !p.viva); this.movidas.add(p.n); } for (const n of [...this.movidas]) { const p = M.pilas[n]; if (p.viva && !M.hundidas.has(p)) { this.pon(n, 0, 0); this.movidas.delete(n); } } }
    if (M.log.length) { for (const e of M.log) if (e.k === 'revienta') this.golpe(e, fx); else fx.puff(e.x, e.y, e.z, 0, 0, PUFF.rubber, .22, .6); M.log.length = 0; for (const q of M.sueltas) if (!this.movidas.has(q.pila.n) || !q.vista) { q.vista = true; this.pon(q.pila.n, 0, 0, true); this.movidas.add(q.pila.n); } }
    let a = 0, b = 0; for (const q of M.sueltas) { const d = (q.x - c.x) ** 2 + (q.z - c.z) ** 2, near = d < CERCA * CERCA, o = this.S[near ? 0 : 1], i = near ? a++ : b++; if (i >= SUELTAS) continue; o.setMatrixAt(i, _m.compose(_p.set(q.x, q.y, q.z), _q.set(...q.q), _s)); o.setColorAt(i, this.tono(q, q.pila.n, q.h)); if (q.bote && d < 14400) { const k = Math.min(1, q.bote / 6); if (q.grava) for (let j = 0; j < 3; j++) fx.puff(q.x + rnd(.3), q.y - .1, q.z + rnd(.3), q.vx * .2, q.vz * .2, PUFF.gravel, .35 * k, .7); else fx.puff(q.x, q.y - .15, q.z, q.vx * .15, q.vz * .15, PUFF.rubber, .22 * k, .5); } q.bote = 0; }
    [a, b].forEach((n, i) => { const o = this.S[i]; o.count = Math.min(n, SUELTAS); o.visible = n > 0; if (n) { o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; } });
  }
  /** El momento en que revienta: polvo de goma, tierra y trocitos. */
  golpe(e, fx) { const k = Math.min(1, e.vn / 22); _v.set(e.vx * .6, 0, e.vz * .6); for (let i = 0; i < 10 + 22 * k; i++) fx.puff(e.x + rnd(1.1), e.y + .2 + Math.random() * .8, e.z + rnd(1.1), e.vx * .25 * Math.random() + rnd(2), e.vz * .25 * Math.random() + rnd(2), i % 3 ? PUFF.crash : PUFF.dirt, .22 + .25 * k, 1.1 + k); fx.chip(_p.set(e.x, e.y + .6, e.z), _v, 14 + 40 * k | 0, 'black', .035, null, e.y); }
}
