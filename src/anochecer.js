// De día a noche en las carreras de resistencia: el sol baja de fuerza y se pone naranja, el cielo y la bruma se apagan, refresca, y se encienden los faros y las ventanas. Solo mueve luces y colores que ya están en la escena, así que en carrera no se prepara nada nuevo.
import * as THREE from 'three';
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
export class Anochecer {
  constructor({ scene, world, sun, comp, fx, rain, city }) {
    Object.assign(this, { scene, world, sun, comp, fx, rain, city, k: -1 }); const th = world.theme; this.dia = { sun: [...th.sunE], haze: [...world.haze], env: scene.environmentIntensity, exp: comp.look.exposure, flare: comp.flare, heat: comp.heat, bloom: comp.look.bloom, vent: city.uNight.value };
  }
  /** `k`: 0, de día; 1, de noche. */
  set(k) {
    if (Math.abs(k - this.k) < .004 && k && k !== 1) return; if (k === this.k) return; this.k = k; const D = this.dia, tarde = Math.sin(Math.PI * Math.min(1, k * 1.35)) * (k < .74 ? 1 : 0), sol = (1 - smooth(.05, .80, k)) ** 1.3, luna = .085 * smooth(.55, 1, k), cielo = mix(1, .060, smooth(0, .95, k) ** .8), ocaso = Math.max(0, tarde);
    const c = D.sun.map((v, i) => v * sol * [1 + .10 * ocaso, 1 - .24 * ocaso, 1 - .55 * ocaso][i] + Math.max(...D.sun) * luna * [.62, .80, 1.15][i]); this.sun.light(c); const h = D.haze.map((v, i) => v * cielo * mix(1, [1.35, .92, .66][i], ocaso * .8) * mix(1, [.62, .82, 1.25][i], smooth(.6, 1, k))); this.haze = h;
    const { scene, comp } = this; scene.backgroundIntensity = cielo; scene.environmentIntensity = D.env * mix(1, .17, smooth(0, .95, k) ** .75); scene.fog.color.setRGB(...h, THREE.LinearSRGBColorSpace); comp.sky.setRGB(...h, THREE.LinearSRGBColorSpace); comp.flare = D.flare * (1 - smooth(.35, .7, k)); comp.heat = D.heat * (1 - smooth(.1, .5, k)); comp.look.exposure = D.exp * mix(1, 1.45, smooth(.45, 1, k)); comp.look.bloom = mix(D.bloom ?? .055, .12, smooth(.4, 1, k)); this.fx.light(comp.sun, c, h); this.rain.light?.(h); this.city.uAmb.value.setRGB(...h, THREE.LinearSRGBColorSpace); this.city.uNight.value = Math.max(D.vent, smooth(.35, .75, k));
  }
  /** Lo encendidos que van los faros. */
  get faros() { return smooth(.22, .5, this.k); }
  fin() { if (this.k > 0) this.set(0); this.k = -1; const { scene, comp, dia: D } = this; scene.backgroundIntensity = 1; scene.environmentIntensity = D.env; comp.flare = D.flare; comp.heat = D.heat; comp.look.exposure = D.exp; comp.look.bloom = D.bloom; this.city.uNight.value = D.vent; }
}
