// Vibración del mando. Motor izquierdo (grave, pesado): lo que hace el coche contra el suelo. Motor derecho (agudo, ligero): lo que hacen los neumáticos.
// Cada cosa tiene su dibujo, para saber qué pasa sin mirar: el piano golpea a compás, la grava va a tumbos sin orden, un bloqueo es un zumbido fino y seguido
// con el grave callado, el ABS llega a pulsos, y un golpe lo tapa todo: sacudida a tope, silencio y rebote. En mandos con gatillos que vibran, el freno avisa del bloqueo y el acelerador, del patinazo.
// Con un DualSense abierto por WebHID, además, los gatillos oponen fuerza: el freno se endurece como un pedal de verdad y el gas da un golpe en cada cambio.
import { clamp, noise, smooth } from './motion.js';
import { BRAKE, GAS } from './DualSense.js';

/** Suma sin pasarse de 1: dos vibraciones flojas no hacen una fuerte. */
const mix = (a, b) => 1 - (1 - a) * (1 - clamp(b, 0, 1));
const HIT = [.16, .27, .45]; // s: hasta dónde llega la sacudida de un golpe, el silencio y el rebote

export class HapticFeedbackController {
  /** `out`: quien habla con el mando, con `rumble(grave, agudo, ahora, freno, gas)`. `pad`: el DualSense, si se puede abrir. */
  constructor(out, t, pad = null) { this.pad = pad; this.jab = 0; this.out = out; this.t = t; this.time = 0; this.low = this.high = this.left = this.right = 0; this.thud = 0; this.tick = 0; this.tooth = 0; this.quake = 0; this.quakeT = 9; }
  attach(hub) {
    this.hub = hub; this.thud = this.tick = 0; const thud = g => k => { this.thud = Math.max(this.thud, k * g); };
    hub.on('kerb', thud(.55)).on('bump', thud(.75)).on('surface', thud(.6)).on('bottom', thud(.95)).on('land', thud(1)).on('hit', k => { if (this.quakeT > HIT[0] || k > this.quake) { this.quake = clamp(.35 + k * .9, 0, 1); this.quakeT = 0; } }).on('shift', rev => { this.jab = .07; this.thud = Math.max(this.thud, .22 + .20 * rev); this.tick = Math.max(this.tick, .30); }).on('backfire', k => { this.tick = Math.max(this.tick, .35 * k); }).on('boost', () => { this.tick = Math.max(this.tick, .22); }); return this;
  }
  update(dt, now) {
    const h = this.hub, t = this.t, go = clamp(h.speed / 12, 0, 1); this.time += dt; const T = this.time;
    let low = 0, high = 0;
    // grave: motor (a tirones al ralentí, firme cerca del corte), piano con su paso, tierra a tumbos y golpes
    low = mix(low, h.idle * (.07 + .05 * noise(T * 4, 1))); low = mix(low, h.load * h.rev * h.rev * .09); low = mix(low, h.nearCut * .12 + h.cutting * .22);
    this.tooth += dt * clamp(2.6 + h.speed * .10, 3, 6.2); const beat = this.tooth % 1; // piano: un golpe seco por diente, más seguidos cuanto más deprisa, y entre golpe y golpe contesta el agudo
    low = mix(low, h.kerb * go * (beat < .46 ? 1.25 : .12)); high = mix(high, h.kerb * go * (beat > .5 && beat < .88 ? .6 : .06));
    const stone = noise(T * 9, 2), chip = noise(T * 13, 7); // grava: tumbos y piedras sueltas, sin compás ninguno
    low = mix(low, h.gravel * go * clamp(.52 + .75 * stone, .08, 1)); high = mix(high, h.gravel * go * clamp(.16 + .5 * chip, .02, .6)); low = mix(low, (h.grass * .46 + h.dirt * .26) * go * (.75 + .5 * noise(T * 7, 2)));
    low = mix(low, clamp((h.rough - .06) * 1.2, 0, .25) * go); low = mix(low, h.puddle * .55 * go); low = mix(low, ((h.turb || 0) * .11 + clamp(Math.abs(h.windSide) / 14, 0, 1) * .14) * clamp(h.speed / 40, 0, 1) * (.6 + .4 * noise(T * 3, 4)));
    low = mix(low, h.slide * go * .34 * (.5 + .5 * Math.sin(T * 2 * Math.PI * 2.4))); // la trasera que se va: un vaivén lento
    low = mix(low, this.thud);
    // agudo: se acerca el límite (cosquilleo), patina o se va de lado; el ABS llega a pulsos y un bloqueo, seguido y fuerte. `light`: la trasera se ha quedado ligera al soltar el gas o frenar de golpe
    const pulse = (T * 7.5) % 1 < .5 ? 1 : .12; high = mix(high, smooth(.05, 1, h.limit) * .22 * go); high = mix(high, h.spin * .55); high = mix(high, h.abs * (1 - h.lock) * pulse * .55 * go); high = mix(high, h.slide * .30); high = mix(high, (h.light || 0) * clamp(Math.abs(h.gLat) / 7, 0, 1) * .30 * go); high = mix(high, h.dirt * .12 * go); high = mix(high, h.floating * .30 * go); high = mix(high, h.rain * .05); high = mix(high, h.cutting * .20); high = mix(high, this.tick);
    if (h.lock > .02) { const k = h.lock * go; low *= 1 - .85 * k; high = mix(high * (1 - k), .92 * k); }
    if (this.quakeT < HIT[2]) { const q = this.quakeT, k = q < HIT[0] ? 1 : q < HIT[1] ? 0 : .5; low = k * this.quake; high = k * this.quake * (k < 1 ? .4 : .9); this.quakeT += dt; } // un golpe tapa todo lo demás
    this.low = clamp(low * t.hapticLow, 0, 1); this.high = clamp(high * t.hapticHigh, 0, 1); this.left = clamp((h.lock * .7 + h.abs * pulse * .5) * go * t.hapticHigh, 0, 1); this.right = clamp((h.spin * .7 + h.cutting * .35) * t.hapticHigh, 0, 1);
    this.thud *= Math.exp(-dt * 7.5); this.tick *= Math.exp(-dt * 12); this.jab -= dt;
    if (this.pad && this.pad.on) { this.triggers(h, t, go); this.pad.motors(this.low, this.high); this.pad.send(now); } else this.out.rumble(this.low, this.high, now, this.left, this.right);
  }
  /** Gatillos adaptativos. Freno: duro y cada vez más hacia el fondo, pulsos con el ABS, y blando de golpe si las ruedas se bloquean. Gas: un muelle más ligero que tiembla al patinar o en el corte. */
  triggers(h, t, go) {
    const p = this.pad, k = t.triggerBrake, g = t.triggerGas, v = t.triggerVib, abs = h.abs > .35 && v > 0, lock = h.lock * go, fast = clamp(h.speed / 28, 0, 1);
    if (abs) p.buzz(BRAKE, 2, 3 + 5 * Math.min(1, v), h.wet > .3 || h.dirt > .5 ? 17 : 23); else if (lock > .55) p.resist(BRAKE, 2, 1.5 * k, 1.5 * k); else p.resist(BRAKE, 1, (3.5 + fast) * k, (6.5 + 1.5 * fast) * k);
    if (this.jab > 0 && g > 0) p.resist(GAS, 0, 7 * Math.min(1, g), 8 * Math.min(1, g)); else if (h.cutting > .4 && v > 0) p.buzz(GAS, 3, 5 * v, 30); else if (h.spin > .35 && go + h.load > .3 && v > 0) p.buzz(GAS, 2, (2 + 5 * h.spin) * v, h.dirt > .5 ? 26 : 40); else p.resist(GAS, 1, 2 * g, (3.4 + 1.2 * h.boost) * g);
  }
  stop(now) { this.thud = this.tick = this.jab = 0; this.quakeT = 9; if (this.pad?.on) this.pad.release(); this.out.rumble(0, 0, now, 0, 0); }
}
