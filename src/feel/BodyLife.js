// El coche está vivo: la carrocería cabecea y se balancea sobre las ruedas, las luces responden al pedal, los discos se encienden y el escape tiembla y escupe fuego.
// Es solo imagen: ni la física ni las colisiones se enteran.
import * as THREE from 'three';
import { Spring, clamp, ease, noise, smooth } from './motion.js';
const _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class BodyLife {
  /** `car`: modelo de src/cars/car.js; `hub`: centro de sensaciones de ese coche; `t`: ajustes. */
  constructor(car, hub, t) {
    this.car = car; this.hub = hub; this.t = t; this.pitch = new Spring(1.75, .34); this.roll = new Spring(1.55, .38); this.brake = 0; this.back = 0; this.fire = 0; this.time = Math.random() * 50;
    hub.on('backfire', k => { this.fire = Math.max(this.fire, .45 + .55 * k); }).on('bump', (k, w) => { this.pitch.kick((w < 2 ? 1 : -1) * .0035 * k * t.bodyPitch); this.roll.kick((w % 2 ? -1 : 1) * .0040 * k * t.bodyRoll); });
  }
  /** Después de colocar carrocería y ruedas con la física: añade el movimiento propio de la carrocería sin tocar las ruedas. */
  update(dt) {
    const { car, hub: h, t } = this; this.time += dt;
    const pitch = clamp(this.pitch.step(dt, clamp(h.gLong, -10, 7) * .0019 * t.bodyPitch), -.045, .045), roll = clamp(this.roll.step(dt, -clamp(h.gLat, -11, 11) * .0021 * t.bodyRoll), -.045, .045), buzz = h.idle * .00055 * Math.sin(this.time * 61) * t.exhaustShake;
    car.chassis.quaternion.multiply(_q.setFromEuler(_e.set(roll + buzz, 0, pitch)));
    // luz de freno: enciende como un filamento y brilla más cuanto más se pisa
    this.brake += ((h.brake > .05 ? .72 + .38 * h.brake : 0) - this.brake) * ease(dt, h.brake > .05 ? .035 : .06); car.setBrake(this.brake < .01 ? 0 : this.brake); this.back += ((h.reverse ? 1 : 0) - this.back) * ease(dt, .05); car.setReverse(this.back < .01 ? 0 : this.back);
    for (let i = 0; i < 4; i++) car.setDiscHeat(i, smooth(290, 660, h.disc[i]) * t.brakeGlow);
    // escape: tiembla al ralentí y se calma al coger vueltas; el fogonazo dura unas centésimas
    const s = t.exhaustShake * (h.idle * (.75 + .25 * noise(this.time * 4, 7)) + h.load * h.rev * .22 + h.cutting * .5); car.shakeExhaust(s * Math.sin(this.time * 88) * .0021, s * (Math.sin(this.time * 71 + 1) * .0024), s * Math.sin(this.time * 57 + 2) * .012);
    this.fire = this.fire > .02 ? this.fire * Math.exp(-dt * 24) : 0; car.setFlame(this.fire * Math.min(1.6, t.flames));
  }
}
