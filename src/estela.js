// Rebufo a la vista: nada dibujado encima. El aire revuelto que deja el coche de delante hace temblar un poco lo que se ve a través de él, y arrastra el humo, el polvo y el agua (fx.js).
// La fuerza de cada estela la da la física (race.js), que ya llega suavizada; aquí solo se coloca en la imagen.
import * as THREE from 'three';
const P = new THREE.Vector3(), Q = new THREE.Vector3(), slot = () => ({ c: null, k: 0 });
export class Slipstream {
  constructor(post) { this.post = post; this.s = [slot(), slot()]; }
  /** `me`: tu coche; `cars`: todos; `cam`: la cámara. Las dos estelas más fuertes tienen sitio y ninguna aparece ni se va de golpe. */
  update(dt, me, cars, cam) {
    const S = this.s, pull = c => c ? me.pull[c.idx] : 0; for (const c of cars) { if (c === me || S[0].c === c || S[1].c === c || pull(c) < .03) continue; const f = S.find(q => q.k < .01); if (f) { f.c = c; f.k = 0; } }
    S.forEach((q, i) => { const U = this.post.wake[i], go = q.c ? Math.min(1, pull(q.c) * 1.5) : 0; q.k += (go - q.k) * (1 - Math.exp(-dt / .35)); if (q.k < .004) { q.k = 0; q.c = null; U.w = 0; return; }
      const R = q.c.car.root; R.updateMatrixWorld(); R.localToWorld(P.set(-2.3, .85, 0)); const z = -Q.copy(P).applyMatrix4(cam.matrixWorldInverse).z; if (z < 1.2) { U.w = 0; return; } P.project(cam); U.set(P.x * .5 + .5, P.y * .5 + .5, cam.projectionMatrix.elements[5] * .5 * 1.25 / z, q.k); this.post.wakeZ.setComponent(i, z); });
  }
  off() { this.s = [slot(), slot()]; for (const w of this.post.wake) w.w = 0; }
}
