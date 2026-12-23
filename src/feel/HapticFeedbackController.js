// Vibración del mando. Motor izquierdo (grave, pesado): lo que hace el coche contra el suelo. Motor derecho (agudo, ligero): lo que hacen los neumáticos.
// Así, sin mirar, se distingue un piano de un bloqueo. En mandos con gatillos que vibran, el freno avisa del bloqueo y el acelerador, del patinazo.
import { clamp, noise, smooth } from './motion.js';

/** Suma sin pasarse de 1: dos vibraciones flojas no hacen una fuerte. */
const mix = (a, b) => 1 - (1 - a) * (1 - clamp(b, 0, 1));

export class HapticFeedbackController {
  /** `out`: quien habla con el mando, con `rumble(grave, agudo, ahora, freno, gas)`. */
  constructor(out, t) { this.out = out; this.t = t; this.time = 0; this.low = this.high = this.left = this.right = 0; this.thud = 0; this.tick = 0; }
  attach(hub) {
    this.hub = hub; this.thud = this.tick = 0; const thud = g => k => { this.thud = Math.max(this.thud, k * g); };
    hub.on('kerb', thud(.55)).on('bump', thud(.75)).on('surface', thud(.6)).on('bottom', thud(.95)).on('land', thud(1)).on('hit', thud(1.5)).on('shift', rev => { this.thud = Math.max(this.thud, .22 + .20 * rev); this.tick = Math.max(this.tick, .30); }).on('backfire', k => { this.tick = Math.max(this.tick, .35 * k); }).on('boost', () => { this.tick = Math.max(this.tick, .22); }); return this;
  }
  update(dt, now) {
    const h = this.hub, t = this.t, go = clamp(h.speed / 12, 0, 1); this.time += dt; const T = this.time;
    let low = 0, high = 0;
    // grave: motor (a tirones al ralentí, firme cerca del corte), piano con su paso, tierra a tumbos y golpes
    low = mix(low, h.idle * (.07 + .05 * noise(T * 4, 1))); low = mix(low, h.load * h.rev * h.rev * .09); low = mix(low, h.nearCut * .12 + h.cutting * .22);
    low = mix(low, h.kerb * go * (.62 + .30 * Math.sin(T * 2 * Math.PI * 6.5))); low = mix(low, (h.gravel * .62 + h.grass * .50) * go * (.75 + .5 * noise(T * 7, 2))); low = mix(low, clamp((h.rough - .06) * 1.2, 0, .25) * go); low = mix(low, this.thud);
    // agudo: se acerca el límite (cosquilleo), patina, bloquea o se va de lado; el ABS llega a pulsos
    const pulse = (T * 11) % 1 < .5 ? 1 : .25; high = mix(high, smooth(.05, 1, h.limit) * .26 * go); high = mix(high, h.spin * .55); high = mix(high, h.lock * .65 * go); high = mix(high, h.abs * pulse * .55 * go); high = mix(high, h.slide * .35); high = mix(high, h.kerb * go * .30); high = mix(high, h.gravel * go * .28); high = mix(high, h.cutting * .20); high = mix(high, this.tick);
    this.low = clamp(low * t.hapticLow, 0, 1); this.high = clamp(high * t.hapticHigh, 0, 1); this.left = clamp((h.lock * .7 + h.abs * pulse * .5) * go * t.hapticHigh, 0, 1); this.right = clamp((h.spin * .7 + h.cutting * .35) * t.hapticHigh, 0, 1);
    this.thud *= Math.exp(-dt * 7.5); this.tick *= Math.exp(-dt * 12); this.out.rumble(this.low, this.high, now, this.left, this.right);
  }
  stop(now) { this.thud = this.tick = 0; this.out.rumble(0, 0, now, 0, 0); }
}
