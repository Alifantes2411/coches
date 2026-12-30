// Lo que se ve de una zona cerrada: conos que caen uno a uno en su sitio y salen despedidos si les das, y la señal con la flecha y las luces que dice por dónde pasar. Las reglas están en cierres.js.
import * as THREE from 'three';
import { Pieza } from './circo.js'; import { cono } from './asistencia3d.js'; import { canvasTex } from './textures.js';
const N = 190, S = 8, LEJOS = -600, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), cae = u => u < .55 ? 1.1 * (1 - (u / .55) ** 2) : .09 * Math.sin((u - .55) / .45 * Math.PI);
/** Caballete de la señal: dos patas, el tablero y la caja de la batería. */
const caballete = P => { for (const z of [-.62, .62]) { P.bar([-.28, 0, z], [.02, 1.0, z], .022, '#3a3d42', { r: .5, m: .4 }); P.bar([.28, 0, z], [.02, 1.0, z], .022, '#3a3d42', { r: .5, m: .4 }); } P.box(.0, .05, .52, 1.62, -.86, .86, '#22252a', { r: .6 }); P.box(-.22, .2, 0, .2, -.2, .2, '#17181a', { r: .7 }); for (const z of [-.5, .5]) { P.box(-.03, .08, 1.62, 1.68, z - .1, z + .1, '#17181a', { r: .6 }); } };
export class Cierres3D {
  constructor(scene, mat) {
    const inst = (g, m, n, sombra = true) => { const o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = sombra; o.receiveShadow = sombra; scene.add(o); return o; }, pieza = (f, ...a) => { const P = new Pieza(0); f(P, ...a); return P.geo(); };
    this.conos = inst(pieza(cono, 0, 0), mat, N); this.patas = inst(pieza(caballete), mat, S);
    this.tabla = [-1, 1].map(d => { const tex = canvasTex(768, 512, g => { g.fillStyle = '#f7c60a'; g.fillRect(0, 0, 768, 512); g.strokeStyle = '#111214'; g.lineWidth = 16; g.strokeRect(14, 14, 740, 484); g.fillStyle = '#111214'; g.font = '900 92px "Arial Black",Arial'; g.textAlign = 'center'; g.fillText('CERRADO', 384, 118, 700); g.save(); g.translate(384, 312); g.scale(d, 1); for (const x of [-190, -20, 150]) { g.beginPath(); g.moveTo(x - 60, -140); g.lineTo(x + 30, -140); g.lineTo(x + 130, 0); g.lineTo(x + 30, 140); g.lineTo(x - 60, 140); g.lineTo(x + 40, 0); g.fill(); } g.restore(); }, { aniso: 8 }), g = new THREE.PlaneGeometry(1.64, 1.04); g.rotateY(-Math.PI / 2); g.translate(-.004, 1.07, 0); return inst(g, new THREE.MeshStandardMaterial({ map: tex, roughness: .35, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .16 }), S, false); });
    const l = new THREE.SphereGeometry(.105, 14, 10); this.luz = [-.5, .5].map(z => inst(l.clone().translate(0, 1.76, z), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 2.5, .12) }), S, false)); this.todo = [this.conos, this.patas, ...this.tabla, ...this.luz]; this.para();
  }
  /** Fuera de carrera, bajo el mapa pero a la vista, para que sus materiales se preparen con los demás. */
  para() { for (const o of this.todo) { o.visible = true; o.count = 1; o.setMatrixAt(0, _m.makeTranslation(0, LEJOS, 0)); o.instanceMatrix.needsUpdate = true; } }
  empieza() { for (const o of this.todo) { o.visible = false; o.count = 0; } }
  update(K, t) {
    let n = 0, s = 0; const d = [0, 0], T = K.T; for (const k of K.conos) { if (n >= N) break; const u = Math.min(1, (t - k.q.t - k.n * .07) / .5); if (u <= 0) continue; const a = k.cae * 1.36; _p.set(k.x, k.g + k.y + (k.still && !k.cae ? cae(u) : 0) + k.cae * .13, k.z); _e.set(0, -k.yaw, k.cae ? a + (k.still ? 0 : k.y * 3) : 0); this.conos.setMatrixAt(n++, _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(1.25))); }
    for (const q of K.L) { const k = q.senal; if (!k || s >= S || t - q.t < .8) continue; _p.set(k.x, k.g, k.z); _e.set(0, -k.yaw, k.cae * -1.45); _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(1)); this.patas.setMatrixAt(s, _m); this.luz[0].setMatrixAt(s, _m); this.luz[1].setMatrixAt(s, _m); const i = q.side > 0 ? 0 : 1; this.tabla[i].setMatrixAt(d[i]++, _m); s++; }
    const f = t * 1.7 % 1; this.pon(this.conos, n); this.pon(this.patas, s); this.tabla.forEach((o, i) => this.pon(o, d[i])); this.luz.forEach((o, i) => this.pon(o, (f < .5) === !i ? s : 0));
  }
  pon(o, n) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true; }
}
