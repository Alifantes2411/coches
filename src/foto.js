// Modo foto: con la carrera parada, una cámara libre alrededor de cualquier coche, con zoom, desenfoque, luz y color, que guarda la foto como imagen.
import * as THREE from 'three';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, _t = new THREE.Vector3(), _q = new THREE.Quaternion();
/** Los tonos: lo que cambian de la imagen del juego. */
export const TONOS = [['Natural', {}], ['Cálido', { gain: [1.09, 1, .88], sat: 1.04 }], ['Frío', { gain: [.90, .99, 1.12], sat: .96 }], ['Película', { con: 1.10, sat: .82, lift: [.010, .007, .016] }], ['Blanco y negro', { con: 1.12, sat: 0 }]];
export class Foto {
  /** `R`: la carrera; `me`: el coche del que se parte; `suelo(x, z)`: altura del terreno; `foco`: si la calidad da para desenfocar el fondo. */
  constructor({ cam, comp, R, me, suelo, foco = true }) {
    Object.assign(this, { cam, comp, R, suelo }); this.i = R.cars.indexOf(me); this.yaw = me.th + 2.55; this.pitch = .10; this.d = 6.2; this.fov = 34; this.alto = .62; this.lado = 0; this.giro = 0; this.foco = foco; this.tono = 0; this.luz = 0; this.clic = false; this.antes = { ...comp.look }; this.pinta();
  }
  get coche() { return this.R.cars[this.i]; }
  /** Pasa al coche anterior o al siguiente de la clasificación que siga en la pista. */
  otro(n) { const L = this.R.order.filter(c => c.car.root.visible), k = L.indexOf(this.coche); this.i = L[((k < 0 ? 0 : k + n) % L.length + L.length) % L.length].idx; this.lado = 0; this.alto = .62; this.comp.cut(); }
  color(n = 1) { this.tono = (this.tono + n + TONOS.length) % TONOS.length; this.pinta(); }
  brillo(n) { this.luz = clamp(this.luz + n, -4, 4); this.pinta(); }
  pinta() { const L = this.comp.look, A = this.antes, T = TONOS[this.tono][1]; Object.assign(L, A, T, { sat: (A.sat ?? 1) * (T.sat ?? 1), con: (A.con ?? 1) * (T.con ?? 1), exposure: A.exposure * 1.13 ** this.luz }); if (T.gain && A.gain) L.gain = A.gain.map((v, i) => v * T.gain[i]); }
  /** Mueve la cámara. `m`: giro, altura, acercar, y mover el punto al que se mira, cada uno de −1 a 1; `rueda` y `raton`: lo que se ha movido el ratón. */
  tick(dt, m, raton) {
    const lento = this.fov / 40; this.yaw += (m.x * 1.5 * dt + (raton?.x || 0) * .005) * Math.min(1.2, lento); this.pitch = clamp(this.pitch + (m.y * .9 * dt + (raton?.y || 0) * .004) * Math.min(1.2, lento), -.12, 1.35); this.lado = clamp(this.lado + m.px * dt * 1.6, -3.5, 3.5); this.alto = clamp(this.alto - m.py * dt * 1.2, .1, 2.6);
    const z = m.z * dt * 1.1 - (raton?.w || 0) * .0011; if (z) { if (this.d > 2.6 || z < 0) this.d = clamp(this.d * Math.exp(-z), 2.4, 26); this.fov = clamp(this.fov * Math.exp(-z * .35), 12, 62); }
    const { cam } = this, P = this.coche.car.root.position, c = Math.cos(this.yaw), s = Math.sin(this.yaw), h = Math.cos(this.pitch) * this.d; _t.set(P.x - s * this.lado, P.y + this.alto, P.z + c * this.lado);
    cam.position.set(_t.x + c * h, Math.max(_t.y + Math.sin(this.pitch) * this.d, P.y + .12), _t.z + s * h); const g = this.suelo(cam.position.x, cam.position.z); if (g < P.y + 6) cam.position.y = Math.max(cam.position.y, g + .16); /* en un túnel, `suelo` es el monte de encima */ cam.up.set(0, 1, 0); cam.lookAt(_t); if (this.giro) cam.quaternion.multiply(_q.setFromAxisAngle(_t.set(0, 0, 1), this.giro)); cam.near = .08; cam.fov = this.fov; cam.updateProjectionMatrix();
    this.comp.focus = this.foco ? { d: cam.position.distanceTo(P) - .4, range: 1.1 + cam.position.distanceTo(P) * .20, k: 1.05 } : null;
  }
  fin() { Object.assign(this.comp.look, this.antes); this.comp.focus = null; }
}
