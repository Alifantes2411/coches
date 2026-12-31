// Centro de sensaciones: el ÚNICO módulo que mira dentro de la física. Lee el coche en cada tick, limpia las señales y avisa de lo que pasa.
// Cámara, audio, efectos, vibración y carrocería solo conocen este objeto, así que ninguno depende de otro ni del motor de física.
// No reserva memoria mientras se conduce: todo son números sueltos y arrays de tamaño fijo, y los avisos viajan como números.
import { clamp, ease, smooth } from './motion.js';

/** Avisos y su valor (0..1 salvo que se diga otra cosa). `wheel`: 0 DI, 1 DD, 2 TI, 3 TD, o -1. */
export const EVENTS = [
  'shift', // empieza un cambio; valor = régimen respecto al corte; segundo dato: +1 sube, -1 baja
  'limiter', // salta el corte de inyección
  'lift', // se suelta el gas de golpe; valor = régimen
  'boost', // el turbo entra en carga
  'blowoff', // descarga del turbo al soltar; valor = presión que había
  'backfire', // un petardeo del escape: suena, se ve y se nota a la vez
  'kerb', // una rueda sube a un piano
  'surface', // una rueda pasa de asfalto a tierra o vuelve; valor = brusquedad
  'bump', // golpe seco de suspensión
  'bottom', // la suspensión hace tope y los bajos rozan
  'land', // el coche cae después de volar
  'hit', // choque
];
const EMPTY = Object.freeze({ turbo: 0, blower: 0, exhaust: 0, pops: 0, gearWhine: .25 });
const AIR = 22; // °C
const near = (dt, now, to, tau) => now + (to - now) * ease(dt, tau); // se acerca a su destino con constante de tiempo `tau`

export class VehicleFeedbackHub {
  /** `v`: puente con la física (src/vehicle.js). `traits`: qué lleva montado (src/feel/traits.js). `weather`: clima de la carrera. */
  constructor(v, traits = EMPTY, weather = null) {
    this.weather = weather; this.v = v; this.sim = v.sim; this.traits = traits; this.listeners = {}; for (const e of EVENTS) this.listeners[e] = [];
    // marcha
    this.speed = 0; this.kmh = 0; this.reverse = false; this.held = false;
    // fuerzas sobre el conductor, m/s²: + acelera, + empuja a la derecha, vertical sin la gravedad
    this.gLong = 0; this.gLat = 0; this.gVert = 0; this.yaw = 0; this.steer = 0;
    // motor y transmisión
    this.rpm = 0; this.rev = 0; /* 0 parado .. 1 corte */ this.load = 0; /* gas de verdad, con el corte del cambio */ this.idle = 0; this.nearCut = 0; this.cutting = 0; this.boost = 0; this.gear = 1; this.shifting = false; this.whine = 0; /* giro de la salida de la caja, vueltas/s */
    // agarre: 1 = máximo del neumático
    this.slipFront = 0; this.slipRear = 0; this.limit = 0; this.under = 0; this.over = 0; this.spin = 0; this.lock = 0; this.abs = 0; this.slide = 0; this.light = 0; /* lo ligera que va la trasera tras soltar el gas o frenar de golpe, 0..1 */
    this.slip = new Float32Array(4); this.lock4 = new Float32Array(4); this.spin4 = new Float32Array(4); this.weight = new Float32Array(4); this.heat = new Float32Array(4); // deslizamiento, bloqueo, patinazo, carga (1 = reposo) y calor de la goma
    // firme y suspensión
    this.surface = new Uint8Array(4); this.kerb = 0; this.grass = 0; this.gravel = 0; this.dirt = 0; this.rough = 0; this.squash = new Float32Array(4); this.airborne = 0;
    // frenos, °C en la piel del disco
    this.brake = 0; this.disc = new Float32Array(4).fill(AIR);
    this.impact = 0; this.draft = 0; this.rub = 0; /* de qué lado pisa piano o tierra: -1 izquierda, +1 derecha */ this.broken = 0; this.sick = 0; /* chapa suelta y motor tocado, 0..1 */
    // aire y agua: lluvia y suelo mojado 0..1, agua bajo cada rueda (mm), ruedas flotando 0..1, estela del de delante 0..1 y viento de costado en m/s (+ empuja a la derecha)
    this.rain = 0; this.wet = 0; this.water = new Float32Array(4); this.puddle = 0; this.floating = 0; this.wake = 0; this.turb = 0; this.windSide = 0; this.windHead = 0;
    this._load = new Float32Array(4); this._vel = new Float32Array(4); this._cool = new Float32Array(4); this._bottom = 0; this._armed = 0; this._thr = 0; this._shifting = false; this._cut = false; this._spool = 0; this._rich = false; this._air = 0; this._pops = 0; this._popT = 0; this._hit = 0; this._kerbT = 0; this._surfT = 0;
    const p = this.sim.params, w = p.mass * 9.81, r = p.cgToFront / p.wheelbase; this._load.set([w * (1 - r) / 2, w * (1 - r) / 2, w * r / 2, w * r / 2]);
    for (let i = 0; i < 4; i++) this.surface[i] = this.sim.contacts[i].surface;
  }
  /** Se apunta a un aviso: `fn(valor, dato)`. Hay que hacerlo al preparar la carrera, no en marcha. */
  on(event, fn) { if (!this.listeners[event]) throw new Error('Aviso desconocido: ' + event); this.listeners[event].push(fn); return this; }
  emit(event, value, data = -1) { const L = this.listeners[event]; for (let i = 0; i < L.length; i++) L[i](value, data); }

  /** Tras cada tick de física (240 Hz): lo que dura milésimas y se perdería mirando una vez por imagen. */
  tick(dt) {
    const s = this.sim, p = s.params, speed = s.speed, g = clamp(speed / 14, 0, 1); let load = 0, rough = 0; this._kerbT -= dt; this._surfT -= dt; this._bottom -= dt;
    for (let i = 0; i < 4; i++) {
      const c = s.corners[i], a = i < 2 ? p.front : p.rear, sf = s.contacts[i].surface, was = this.surface[i], vel = c.velocity; load += c.load; rough += Math.abs(vel); this._cool[i] -= dt;
      if (sf !== was) { this.surface[i] = sf; if (sf === 1 && was < 2) { if (this._kerbT <= 0) { this._kerbT = .06; this.emit('kerb', g, i); } } else if ((sf > 1) !== (was > 1) && this._surfT <= 0) { this._surfT = .10; this.emit('surface', g * (sf > 1 ? 1 : .7) * (sf === 4 || was === 4 ? .55 : 1), i); } }
      if (vel < this._vel[i] && this._vel[i] > .34 && this._cool[i] <= 0) { this._cool[i] = .10; this.emit('bump', clamp((this._vel[i] - .24) / .9, .1, 1), i); } // el pico de compresión acaba de pasar
      this._vel[i] = vel; const q = c.travel / a.bumpTravel; if (q > .88 && this._bottom <= 0 && speed > 6) { this._bottom = .16; this.emit('bottom', clamp((q - .80) * 2 + vel * .4, .2, 1), i); }
      // disco: una piel fina que se calienta con lo que frena esa rueda y suelta el calor a la masa del disco y al aire
      const front = i < 2, bias = front ? p.brakes.frontBias : 1 - p.brakes.frontBias, power = s.brake * p.brakes.torque * bias / 2 * s.absLevel[i] * Math.abs(s.wheelSpin[i]), T = this.disc[i], core = s.brakes.temp[front ? 0 : 1], K = (T + 273) / 1000;
      this.disc[i] = Math.max(AIR, T + dt * (power * .5 - 62 * (T - core * 1.15) * .5 - (4 + speed * .55) * (T - AIR) * .5 - 5.67e4 * .05 * K * K * K * K) / 240);
    }
    this.rough += (rough / 4 - this.rough) * Math.min(1, dt * 14);
    if (load < 200 && speed > 4) this._air += dt; else { if (this._air > .10) this.emit('land', clamp(this._air * 1.6, .2, 1)); this._air = 0; } this.airborne = this._air;
    // motor, gas y turbo
    const e = s.engine, rev = e.speed / p.engine.limiter, thr = s.throttle, box = s.gearbox;
    if (e.cutting && !this._cut) this.emit('limiter', rev); this._cut = e.cutting;
    if (box.shifting && !this._shifting && box.gear > 0 && box.nextGear > 0) { const up = box.nextGear > box.gear ? 1 : -1; this.emit('shift', rev, up); if (up > 0 && rev > .82 && this.traits.pops > .3) this.pop(1); } this._shifting = box.shifting;
    if (thr > .55) this._armed = .25; else if (this._armed > 0) { this._armed -= dt; if (thr < .12 && !box.shifting) { this._armed = 0; this.emit('lift', rev); if (this._spool > .3) this.emit('blowoff', this._spool * this.traits.turbo); if (rev > .5 && this.traits.pops > 0) this.pop(1 + Math.round(Math.random() * 4 * this.traits.pops * rev)); } }
    if (this.traits.turbo) { // presión: el llenado del motor visto desde el conducto, con la inercia de la turbina
      const want = e.fill * smooth(.22, .60, rev) * (thr > .15 ? 1 : 0); this._spool += (want - this._spool) * Math.min(1, dt / (want > this._spool ? p.engine.response * .7 : .10)); if (this._spool > .62 && !this._rich) { this._rich = true; this.emit('boost', this._spool); } else if (this._spool < .3) this._rich = false; }
    if (this._pops > 0) { this._popT -= dt; if (this._popT <= 0) { this._pops--; this._popT = .05 + Math.random() * .13; this.emit('backfire', (.35 + Math.random() * .65) * this.traits.pops); } }
    if (this.v.hit > this._hit + .04) { this.impact = Math.max(this.impact, this.v.hit); this.emit('hit', this.v.hit); } this._hit = this.v.hit;
  }
  pop(n) { this._pops = Math.max(this._pops, n); this._popT = 0; }

  /** Una vez por imagen, antes que nadie lo use: suaviza lo continuo. */
  update(dt) {
    const v = this.v, s = this.sim, p = s.params, B = s.body;
    this.speed = s.speed; this.kmh = v.kmh; this.reverse = v.rev || s.gearbox.gear < 0; this.held = v.hold; const go = clamp(this.speed / 6, 0, 1);
    this.gLong = clamp(v.ax, -13, 13); this.gLat = clamp(v.ay, -14, 14); this.gVert = near(dt, this.gVert, clamp(B.accel.y - 9.6, -25, 25), .03); this.yaw = s.yawRight; this.steer = s.steer.angle;
    const e = s.engine, E = p.engine, box = s.gearbox; this.rpm = v.rpm; this.rev = e.speed / E.limiter; this.shifting = box.shifting; this.gear = box.gear; this.load = near(dt, this.load, box.shifting || e.cutting ? 0 : s.throttle, s.throttle > this.load ? .035 : .06);
    this.idle = E.idle > 1 ? near(dt, this.idle, (1 - smooth(E.idle * 1.08, E.idle * 2.1, e.speed)) * (1 - s.throttle), .10) : 0; /* un eléctrico parado no tiembla */ this.nearCut = smooth(.90, 1, this.rev) * (box.shifting ? 0 : 1); this.cutting = near(dt, this.cutting, e.cutting ? 1 : 0, e.cutting ? .02 : .09); this.boost = this._spool * this.traits.turbo; if (dt > .2) this._spool = 0;
    const d = p.drive === 'RWD' ? 2 : 0; this.whine = (Math.abs(s.wheelSpin[d]) + Math.abs(s.wheelSpin[d + 1])) / 4 / Math.PI * p.gearbox.final;
    // agarre
    let rub = 0, kerb = 0, grass = 0, gravel = 0, dirt = 0, pool = 0, float = 0, lock = 0, spin = 0, abs = 1; for (let i = 0; i < 4; i++) {
      const t = s.tyres[i], c = s.corners[i], a = i < 2 ? p.front : p.rear, sf = this.surface[i], w = c.load / this._load[i]; this.weight[i] = w; this.squash[i] = c.travel / a.bumpTravel; this.heat[i] = clamp((t.surfaceTemp - a.tyre.thermal.optimal) / 45 + .5, 0, 1.6);
      this.slip[i] = w < .06 ? 0 : t.slip; this.lock4[i] = w < .06 ? 0 : smooth(.25, .8, -t.slipRatio) * go; this.spin4[i] = w < .06 ? 0 : smooth(.12, .7, t.slipRatio); lock = Math.max(lock, this.lock4[i]); spin = Math.max(spin, this.spin4[i]); abs = Math.min(abs, s.absLevel[i]);
      if (sf === 1) kerb += .25; else if (sf === 2) grass += .25; else if (sf === 3) gravel += .25; else if (sf === 4) dirt += .25;
      if (sf > 0) rub += i % 2 ? .5 : -.5; const mm = s.contacts[i].water; this.water[i] = mm; pool += mm / 12; float = Math.max(float, w < .06 ? 0 : t.floating);
    }
    this.kerb = near(dt, this.kerb, kerb, .03); this.grass = near(dt, this.grass, grass, .05); this.gravel = near(dt, this.gravel, gravel, .05); this.dirt = near(dt, this.dirt, dirt, .05); this.puddle = near(dt, this.puddle, pool * go, .04); this.floating = near(dt, this.floating, float, .04);
    if (this.weather) { this.rain = this.weather.rain; this.wet = this.weather.wet; const W = s.wind, F = B.fwd; this.windHead = near(dt, this.windHead, -(W.x * F.x + W.z * F.z), .2); this.windSide = near(dt, this.windSide, W.z * F.x - W.x * F.z, .15); } this.wake = near(dt, this.wake, v.wake || 0, .15); this.turb = near(dt, this.turb, v.turb || 0, .12);
    this.rub = near(dt, this.rub, clamp(rub, -1, 1), .06); const D = s.damage; this.broken = D ? D.level : 0; this.sick = D ? D.partLevel('engine') : 0;
    this.lock = near(dt, this.lock, lock, .04); this.spin = near(dt, this.spin, spin, .04);
    this.slipFront = near(dt, this.slipFront, Math.max(this.slip[0], this.slip[1]), .035); this.slipRear = near(dt, this.slipRear, Math.max(this.slip[2], this.slip[3]), .035);
    const f = this.slipFront, r = this.slipRear; this.limit = smooth(.62, 1.35, Math.max(f, r)) * go; this.under = smooth(.85, 1.35, f) * smooth(-.05, .25, f - r) * go; this.over = smooth(.85, 1.35, r) * smooth(-.05, .25, r - f) * go;
    this.slide = smooth(.04, .30, Math.abs(Math.atan2(s.vy, Math.max(4, Math.abs(s.vx))))) * go;
    this.light = near(dt, this.light, s.light || 0, .03); this.brake = v.brk; this.abs = near(dt, this.abs, v.brk > .25 && !v.hold && this.speed > 2.5 && abs < .8 ? 1 : 0, .05); this.impact = Math.max(0, this.impact - dt * 4); this.draft = 1 - clamp(v.drag, 0, 1);
  }
}
