// Vibración del mando. Motor izquierdo (grave, pesado): lo que hace el coche contra el suelo. Motor derecho (agudo, ligero): lo que hacen los neumáticos.
// Cuatro cosas tienen dibujo propio, para distinguirlas sin mirar: el bordillo es un traqueteo parejo que va con la velocidad; la grava, tumbos sin compás; el bloqueo, un zumbido agudo y seguido (a pulsos si salta el ABS), y el golpe, una sacudida seca de los dos motores con un hueco detrás.
// Mientras suena una, lo demás baja: dos dibujos a la vez no se distinguen. En mandos con gatillos que vibran, el freno avisa del bloqueo y el acelerador, del patinazo.
// Con un DualSense abierto por WebHID, además, los gatillos oponen fuerza: el freno se endurece como un pedal de verdad y el gas da un golpe en cada cambio.
import { clamp, noise, smooth } from './motion.js';
import { BRAKE, GAS } from './DualSense.js';

/** Suma sin pasarse de 1: dos vibraciones flojas no hacen una fuerte. */
const mix = (a, b) => 1 - (1 - a) * (1 - clamp(b, 0, 1));
/** Lo que se puede probar en Opciones, con su nombre. */
export const MUESTRAS = [['bordillo', 'Un bordillo'], ['grava', 'La grava'], ['bloqueo', 'Las ruedas bloqueadas'], ['abs', 'El antibloqueo'], ['golpe', 'Un golpe'], ['trasera', 'La trasera que se va']];
const DEMO = { bordillo: { kerb: 1 }, grava: { gravel: 1 }, bloqueo: { lock: 1 }, abs: { abs: 1 }, golpe: {}, trasera: { over: 1, slide: .6 } };
const NADA = { speed: 24, idle: 0, load: 0, rev: .5, nearCut: 0, cutting: 0, kerb: 0, gravel: 0, grass: 0, dirt: 0, rough: 0, puddle: 0, turb: 0, windSide: 0, limit: 0, spin: 0, lock: 0, abs: 0, slide: 0, over: 0, floating: 0, rain: 0, boost: 0, wet: 0 };

export class HapticFeedbackController {
  /** `out`: quien habla con el mando, con `rumble(grave, agudo, ahora, freno, gas, ya)`. `pad`: el DualSense, si se puede abrir. */
  constructor(out, t, pad = null) { this.pad = pad; this.jab = 0; this.out = out; this.t = t; this.time = 0; this.low = this.high = this.left = this.right = 0; this.thud = 0; this.tick = 0; this.blow = 0; this.blowT = 9; this.beat = 0; this.now = ''; this.room = 1; this.sumL = this.sumH = 0; this.show = null; this.urge = false; }
  attach(hub) {
    this.hub = hub; this.thud = this.tick = this.blow = 0; const thud = g => k => { this.thud = Math.max(this.thud, k * g); };
    hub.on('kerb', thud(.35)).on('bump', thud(.55)).on('surface', thud(.45)).on('bottom', thud(.8)).on('land', k => this.golpe(k * .8)).on('hit', k => this.golpe(k * 1.4)).on('shift', rev => { this.jab = .07; this.thud = Math.max(this.thud, .22 + .20 * rev); this.tick = Math.max(this.tick, .30); }).on('backfire', k => { this.tick = Math.max(this.tick, .35 * k); }).on('boost', () => { this.tick = Math.max(this.tick, .22); }); return this;
  }
  /** Empieza una sacudida, si no hay otra mayor en marcha. */
  golpe(k) { k = clamp(k, 0, 1); if (k > this.blow * Math.exp(-this.blowT * 6)) { this.blow = k; this.blowT = 0; this.urge = true; } }
  /** Suma una vibración, que se aparta si manda otra. */
  add(k, a, b) { const r = this.now && this.now !== k ? this.room : 1; this.sumL = mix(this.sumL, a * r); this.sumH = mix(this.sumH, b * r); }
  update(dt, now) {
    const h = this.show || this.hub, t = this.t, go = clamp(h.speed / 12, 0, 1); this.time += dt; this.blowT += dt; const T = this.time;
    // el traqueteo del bordillo lleva su propio compás, de 5 a 10 por segundo según lo deprisa que se pisa
    this.beat += dt * clamp(4 + h.speed * .14, 5, 10); const beat = this.beat % 1 < .5 ? 1 : .12, pulse = (T * 7) % 1 < .5 ? 1 : 0;
    const B = this.blowT, hit = this.blow * (t.vibHit ?? 1), kick = B < .1 ? 1 : B < .16 ? 0 : Math.exp(-(B - .16) * 7) * .55; // seco, un hueco y la cola
    const kerb = h.kerb * go * (t.vibKerb ?? 1), stones = (h.gravel + h.grass * .7 + h.dirt * .38) * go * (t.vibGravel ?? 1), lock = Math.max(h.lock, 0) * go * (t.vibLock ?? 1), abs = h.abs * go * (t.vibLock ?? 1), tail = Math.max(h.over || 0, 0) * go;
    // quién manda ahora mismo: lo demás se aparta. Sin crear nada: esto pasa en cada imagen
    const shake = clamp(hit * (B < .16 ? 1 : kick), 0, 1) * 1.2, jam = Math.max(lock, abs * .9), rattle = kerb * 1.1, rocks = stones * .9; let who = '', top = .2; if (shake > top) { top = shake; who = 'golpe'; } if (jam > top) { top = jam; who = 'bloqueo'; } if (rattle > top) { top = rattle; who = 'bordillo'; } if (rocks > top) { top = rocks; who = 'grava'; } this.now = who; this.room = who ? 1 - .75 * clamp(top, 0, 1) : 1; this.sumL = this.sumH = 0;
    // de fondo: motor (a tirones al ralentí, firme cerca del corte), firme, charcos y viento
    this.add('', mix(mix(h.idle * (.07 + .05 * noise(T * 4, 1)), h.load * h.rev * h.rev * .09), h.nearCut * .12 + h.cutting * .22), h.cutting * .20 + h.rain * .05); this.add('', clamp((h.rough - .06) * 1.2, 0, .25) * go, 0); this.add('', h.puddle * .55 * go, h.floating * .30 * go); this.add('', ((h.turb || 0) * .11 + clamp(Math.abs(h.windSide) / 14, 0, 1) * .14) * clamp(h.speed / 40, 0, 1) * (.6 + .4 * noise(T * 3, 4)), 0);
    this.add('', this.thud, this.tick);
    // agarre: se acerca el límite (cosquilleo), patina, se va de lado; y la trasera que se va, en oleadas lentas
    this.add('', 0, smooth(.05, 1, h.limit) * .22 * go); this.add('', 0, h.spin * .5); this.add('', 0, h.slide * .22); this.add('', tail * .12, tail * (.28 + .22 * Math.sin(T * 2 * Math.PI * 3)));
    this.add('bordillo', kerb * .85 * beat, kerb * .22 * beat);
    const a = noise(T * 14 + 3 * noise(T * 2.5, 9), 2), b = noise(T * 21, 7); this.add('grava', stones * clamp(.48 + .95 * a, .08, 1), stones * clamp(.15 + .55 * b, 0, .6));
    this.add('bloqueo', lock * .06, lock * (.72 + .10 * noise(T * 20, 5))); this.add('bloqueo', 0, abs * pulse * .75);
    this.add('golpe', hit * kick, hit * kick * .9);
    this.low = clamp(this.sumL * t.hapticLow, 0, 1); this.high = clamp(this.sumH * t.hapticHigh, 0, 1); this.left = clamp((lock * .7 + abs * pulse * .5) * t.hapticHigh, 0, 1); this.right = clamp((h.spin * .7 + h.cutting * .35) * t.hapticHigh, 0, 1);
    this.thud *= Math.exp(-dt * 7.5); this.tick *= Math.exp(-dt * 12); this.jab -= dt; const ya = this.urge; this.urge = false;
    if (this.pad && this.pad.on) { this.triggers(h, t, go); this.pad.motors(this.low, this.high); this.pad.send(now); } else this.out.rumble(this.low, this.high, now, this.left, this.right, ya);
  }
  /** Gatillos adaptativos. Freno: duro y cada vez más hacia el fondo, pulsos con el ABS, y blando de golpe si las ruedas se bloquean. Gas: un muelle más ligero que tiembla al patinar o en el corte. */
  triggers(h, t, go) {
    const p = this.pad, k = t.triggerBrake, g = t.triggerGas, v = t.triggerVib, abs = h.abs > .35 && v > 0, lock = h.lock * go, fast = clamp(h.speed / 28, 0, 1);
    if (abs) p.buzz(BRAKE, 2, 3 + 5 * Math.min(1, v), h.wet > .3 || h.dirt > .5 ? 17 : 23); else if (lock > .55) p.resist(BRAKE, 2, 1.5 * k, 1.5 * k); else p.resist(BRAKE, 1, (3.5 + fast) * k, (6.5 + 1.5 * fast) * k);
    if (this.jab > 0 && g > 0) p.resist(GAS, 0, 7 * Math.min(1, g), 8 * Math.min(1, g)); else if (h.cutting > .4 && v > 0) p.buzz(GAS, 3, 5 * v, 30); else if (h.spin > .35 && go + h.load > .3 && v > 0) p.buzz(GAS, 2, (2 + 5 * h.spin) * v, h.dirt > .5 ? 26 : 40); else p.resist(GAS, 1, 2 * g, (3.4 + 1.2 * h.boost) * g);
  }
  /** Hace notar una de las MUESTRAS en los menús, segundo y pico. */
  demo(k, clock = () => performance.now()) {
    if (!DEMO[k]) return; clearInterval(this.demoT); this.show = { ...NADA, ...DEMO[k] }; this.thud = this.tick = this.blow = 0; this.beat = 0; if (k === 'golpe') this.golpe(1); let last = clock(); const end = last + (k === 'golpe' ? 700 : 1300);
    this.demoT = setInterval(() => { const n = clock(); if (n > end) this.stop(n); else { this.update(Math.min(.1, (n - last) / 1000), n); last = n; } }, 25);
  }
  stop(now) { clearInterval(this.demoT); this.show = null; this.thud = this.tick = this.jab = this.blow = 0; if (this.pad?.on) this.pad.release(); this.out.rumble(0, 0, now, 0, 0, true); }
}
