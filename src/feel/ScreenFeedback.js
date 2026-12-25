// Lo que la velocidad y los golpes le hacen a la lente: bordes que se arrastran hacia fuera y una pizca de aberración cromática. Nada en el centro, donde se mira.
import { ease, smooth } from './motion.js';
export class ScreenFeedback {
  /** `lens`: objeto con `rush` (arrastre en los bordes) y `ca` (aberración); lo lee el postprocesado. */
  constructor(lens, t) { this.lens = lens; this.t = t; this.base = lens.ca; this.shock = 0; this.rush = 0; }
  attach(hub) { this.hub = hub; this.shock = this.rush = 0; const jar = g => k => { this.shock = Math.max(this.shock, k * g); }; hub.on('hit', jar(1)).on('land', jar(.5)).on('bottom', jar(.35)); return this; }
  update(dt) { const h = this.hub, t = this.t; this.shock *= Math.exp(-dt * 5.5); this.rush += (smooth(85, 215, h.kmh) + (h.wake || 0) * .75 * smooth(50, 110, h.kmh) + h.boost * .12 * smooth(60, 120, h.kmh) - this.rush) * ease(dt, .25); this.lens.rush = this.rush * .040 * t.edgeBlur; this.lens.ca = this.base + t.aberration * (this.shock * .010 + smooth(150, 230, h.kmh) * .0030); }
  off() { this.shock = this.rush = 0; this.lens.rush = 0; this.lens.ca = this.base; }
}
