// Piezas que cuelgan o se caen tras un golpe, en los coches de Blender: el retrovisor plegado sigue pegado a su puerta, el paragolpes colgado a su sitio, y lo que se suelta se queda en la pista en vez de volar junto al coche.
// node tools/run.mjs retrovisores [coche,coche…]
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { Coche3D, CocheLigero, abreCoche, abreComun } from '../src/cars/coche3d.js';
import { Destruccion } from '../src/cars/destruccion.js';

const DE = 'modelos/coches/', lista = process.argv[2]?.split(',') ?? readdirSync(DE).filter(f => f.endsWith('.glb.gz') && f !== 'comun.glb.gz').map(f => f.slice(0, -7)), comun = await abreComun(readFileSync(DE + 'comun.glb.gz'));
let mal = 0, n = 0; const ok = (q, si, d = '') => { n++; if (!si) { mal++; console.log('FALLO', q, d); } };
const pinturas = () => new Proxy({}, { get: (o, k) => typeof k === 'string' && k !== 'ruedas' ? o[k] ??= Object.assign(new THREE.MeshBasicMaterial(), { name: k }) : o[k] ??= new Proxy({}, { get: (p, q) => p[q] ??= Object.assign(new THREE.MeshBasicMaterial(), { name: String(q) }) }) });
/** Centro y caja, en ejes del coche, de las mallas de una pieza. */
const B = new THREE.Box3(), V = new THREE.Vector3(), M = new THREE.Matrix4();
const caja = (raiz, o) => { raiz.updateWorldMatrix(true, true); const inv = M.copy(raiz.matrixWorld).invert().clone(); B.makeEmpty(); o.traverse(q => { if (!q.isMesh) return; const P = q.geometry.attributes.position, I = q.geometry.index, T = inv.clone().multiply(q.matrixWorld); for (let i = 0; i < I.count; i += 3) B.expandByPoint(V.fromBufferAttribute(P, I.getX(i)).applyMatrix4(T)); }); return B.clone(); };
const lejos = (a, b) => a.getCenter(new THREE.Vector3()).distanceTo(b.getCenter(new THREE.Vector3())), hueco = (a, b) => { const d = [0, 1, 2].map(i => Math.max(0, a.min.getComponent(i) - b.max.getComponent(i), b.min.getComponent(i) - a.max.getComponent(i))); return Math.hypot(...d); };
let peor = { espejo: 0, para: 0, suelto: 1e9 };

for (const id of lista) {
  const a = await abreCoche(readFileSync(DE + id + '.glb.gz'), comun), mundo = new THREE.Group();
  const nuevo = nivel => { const c = nivel ? new CocheLigero(a, nivel, {}, pinturas()) : new Coche3D(a, {}, pinturas()); mundo.add(c.raiz); return c; };
  const c = nuevo(0), piezas = ['SideMirror_L', 'SideMirror_R'].filter(p => c.pivotes[p]); ok(`${id}: tiene los dos retrovisores`, piezas.length === 2, piezas.join());
  const d = new Destruccion(c, { mundo, ruedas: false, lunas: false, velocidad: () => V.set(0, 0, 40).applyQuaternion(c.raiz.quaternion).clone(), plano: () => ({ p: c.raiz.position.clone(), n: new THREE.Vector3(0, 1, 0) }) });
  // plegado: se mueve, pero no se va de la puerta en ningún momento del balanceo
  for (const p of piezas) {
    const o = c.pivotes[p], antes = caja(c.raiz, o); d.pliega(p); let d1 = 0, h1 = 0; for (let i = 0; i < 180; i++) { d.paso(1 / 60); const q = caja(c.raiz, o); d1 = Math.max(d1, lejos(antes, q)); h1 = Math.max(h1, hueco(antes, q)); }
    peor.espejo = Math.max(peor.espejo, d1); ok(`${id}: ${p} plegado sigue pegado a la puerta`, d1 > .02 && d1 < .30 && h1 < .05, `se aparta ${d1.toFixed(2)} m, hueco ${h1.toFixed(2)}`);
  }
  // paragolpes colgado de un lado
  for (const [p, s] of [['Bumper_Front', 1], ['Bumper_Rear', -1]]) { const o = c.pivotes[p]; if (!o) continue; const antes = caja(c.raiz, o); d.cuelga(p, 1, s, .26); for (let i = 0; i < 240; i++) d.paso(1 / 60); const q = lejos(antes, caja(c.raiz, o)); peor.para = Math.max(peor.para, q); ok(`${id}: ${p} colgado sigue en su sitio`, q < .45, q.toFixed(2)); }
  // arrancado en marcha: cae al suelo y el coche lo deja atrás
  for (const nivel of [0, 1]) {
    const e = nivel ? nuevo(1) : c, q = nivel ? new Destruccion(e, { mundo, ruedas: false, lunas: false, velocidad: () => V.set(0, 0, 40).clone(), plano: () => ({ p: e.raiz.position.clone(), n: new THREE.Vector3(0, 1, 0) }) }) : d; e.raiz.position.set(0, 0, 0);
    for (const p of piezas) q.suelta(p, { n: [p.endsWith('L') ? -1 : 1, 0, 0], dv: 7 }); q.vacia(); ok(`${id}: nivel ${nivel}, se sueltan los dos`, q.volando.length === 2, String(q.volando.length));
    for (let i = 0; i < 180; i++) { e.raiz.position.z += 40 / 60; q.paso(1 / 60); } for (const s of q.volando) { s.o.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(s.o), atras = e.raiz.position.z - b.getCenter(V).z; peor.suelto = Math.min(peor.suelto, atras); ok(`${id}: nivel ${nivel}, ${s.p} se queda en la pista`, s.o.parent === mundo && atras > 20 && b.min.y > -.05 && b.min.y < .06, `atrás ${atras.toFixed(0)} m, altura ${b.min.y.toFixed(2)}`); }
    q.suelta_todo();
  }
  ok(`${id}: reparado, todo vuelve a su sitio`, piezas.every(p => c.pivotes[p].position.distanceTo(c.pivotes[p].userData.reposo.p) < 1e-6 && c.pivotes[p].parent !== mundo));
}
console.log(`retrovisor plegado, lo que más se aparta: ${peor.espejo.toFixed(2)} m · paragolpes colgado: ${peor.para.toFixed(2)} m · pieza suelta, lo que menos se queda atrás: ${peor.suelto.toFixed(0)} m`);
console.log(mal ? `${mal} FALLOS de ${n}` : `TODO OK, ${n} comprobaciones en ${lista.length} coches`); process.exitCode = mal ? 1 : 0;
