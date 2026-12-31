// Puente entre el juego y el motor de física (engine/): traduce mandos a DriverInput y el estado SI a lo que usan IA, HUD, sonido y render.
import { assistsFor } from './ayudas.js';
import { CARS, SIMULATION, engineSpec, partIds, partSet, SURFACE, TrackGround, Vehicle as Sim, arcadeLimit, materials, steerLimit, vehicleAssists, vehicleParams } from '../engine/index.ts';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, RPM = 30 / Math.PI, G = 9.81;
/** Ficha de un coche con sus piezas: lo que enseñan el garaje y el cuentavueltas. */
export function specOf(id, build) {
  const c = CARS[id], set = partSet(partIds(c, build)), e = engineSpec(c, set), p = vehicleParams(id, build);
  return { id, hp: Math.round(e.hp), nm: Math.round(e.nm), kg: Math.round(p.mass), version: c.version, year: c.year, idle: e.idleRpm, red: e.redlineRpm, cut: e.limiterRpm, drive: c.drive, aids: c.aids, max: Math.ceil(e.limiterRpm / 1000 + .3) * 1000, real: c.real };
}
export const SPECS = Object.fromEntries(Object.keys(CARS).map(id => [id, specOf(id)]));
const TICK = 1 / SIMULATION.tickRate;
const REF = vehicleParams('c3').front.tyre, STOP = .7;
const warm = ({ thermal: t, heatGain }) => 1 - (1 - t.coldGrip) * ((66 + 20 * (heatGain - 1) - t.optimal) / t.range) ** 2; // agarre a la temperatura a la que se rueda en estos circuitos
/** Agarre y frenada de un coche con la goma ya caliente, respecto al de referencia: con esto calculan su ritmo la IA, la línea de ayuda y los consejos del ingeniero de pista. */
/** Los datos de un coche con algo más de agarre y de motor. Sin `edge`, tal cual. */
const sharper = (q, edge) => { if (!edge) return q; const tyre = t => ({ ...t, muX: t.muX * edge.grip, muY: t.muY * edge.grip }), T = q.engine.torque; return { ...q, front: { ...q.front, tyre: tyre(q.front.tyre) }, rear: { ...q.rear, tyre: tyre(q.rear.tyre) }, engine: { ...q.engine, torque: Object.assign(Object.create(Object.getPrototypeOf(T)), T, { ys: T.ys.map(v => v * edge.power), ms: T.ms.map(v => v * edge.power) }) } }; };
export const paceOf = q => ({ grip: warm(q.front.tyre) * q.front.tyre.muY / REF.muY, stop: 1 + STOP * (Math.min(warm(q.front.tyre) * q.front.tyre.muX, q.brakes.torque / (q.mass * G * q.front.wheelRadius)) / REF.muX - 1) });

export const neutral = () => ({ throttle: 0, brake: 0, steer: 0, steerAngle: null, handbrake: 0, clutch: 0, gear: null });

/** La salida: hay que tener el motor alto de vueltas sin llegar al rojo cuando se apaga el semáforo. Partes del régimen máximo: de `GREEN[0]` a `GREEN[1]` sale clavada; por debajo se queda corto y en el rojo se clavan las ruedas patinando. */
export const GREEN = [.60, .955]; const LOW = .36, HIGH = .985, REV = { up: .85, down: 1.1 }; // y lo que tarda en subir y bajar de vueltas en la parrilla (recorrido por segundo): con teclado se sujeta a toques
export const launchOf = r => r <= GREEN[0] ? clamp((r - LOW) / (GREEN[0] - LOW), 0, 1) : clamp((HIGH - r) / (HIGH - GREEN[1]), 0, 1);

export class Vehicle {
  constructor(id, track, ground, build, arcade = null, edge = null, aids = null) { // arcade: ajustes de esa conducción (conduccion.js), o nada en la realista; edge: lo que un coche de los rivales da de más en Élite, {grip, power}; aids: las ayudas que ha elegido el jugador (ayudas.js), o nada: las del coche
    this.edge = edge;
    this.id = id; this.T = track; this.ground = ground || new TrackGround(track, materials); this.sim = new Sim(sharper(vehicleParams(id, build), edge), arcade ? { ...vehicleAssists(id), abs: true, stability: 0 } : aids ? assistsFor(id, aids) : vehicleAssists(id), arcade); this.in = neutral(); this.build = build; this.info = build ? specOf(id, build) : SPECS[id];
    const q = this.sim.params; this.p = { a: q.cgToFront, L: q.wheelbase, tw: q.front.track, twR: q.rear.track, R: q.front.wheelRadius, m: q.mass, h: q.cgHeight, half: q.halfLength, drop: q.rideDrop, ...paceOf(q), surfaceGrip: q.front.tyre.surfaceGrip, wetGrip: q.front.tyre.wetGrip, tread: q.front.tyre.tread };
    if (arcade) { this.p.grip *= arcade.grip; this.p.stop *= arcade.brake; } this.arcade = this.sim.arcade;
    this.warm = warm(q.front.tyre); this.pr = null; this.prog = 0; this.hold = false; this.revs = 0; this.mul = 1; this.hit = 0; this.hitSide = 0; this.ax = this.ay = 0; this.thr = this.brk = 0; this.shifted = 0; this.abs = 0; this.off = false; this.rev = false; this.surf = [0, 0, 0, 0]; this.onPlace = null;
  }
  get x() { return this.sim.body.position.x; } get z() { return this.sim.body.position.z; }
  get th() { const f = this.sim.body.fwd; return Math.atan2(f.z, f.x); }
  get vx() { return this.sim.vx; } get vy() { return this.sim.vy; } get r() { return this.sim.yawRight; }
  get rpm() { return this.sim.engine.speed * RPM; } get gear() { return this.sim.gearbox.gear; } get shiftT() { return this.sim.gearbox.timer; }
  get delta() { return this.sim.steer.angle; } get w() { return this.sim.wheelSpin; } get rot() { return this.sim.wheelAngle; }
  get slip() { return this.sim.tyres.map(t => t.slip); } get sr() { return this.sim.tyres.map(t => t.slipRatio); } get sa() { return this.sim.tyres.map(t => Math.tan(t.slipAngle)); }
  get speed() { return this.sim.speed; } get kmh() { return (this.arcade ? this.sim.speed : Math.abs(this.sim.vx)) * 3.6; } // en un derrape arcade el marcador no baja
  get drag() { return this.sim.draft; } set drag(v) { this.sim.draft = v; } get wake() { return this.sim.wake; } get turb() { return this.sim.turbulence; } set power(v) { this.sim.powerScale = v; } set stopping(v) { this.sim.brakeScale = v; }
  /** Agarre de las gomas ahora mismo respecto al que dan en temperatura y nuevas. */
  get tyreState() { const t = this.sim.tyres; return (t[0].condition() + t[1].condition() + t[2].condition() + t[3].condition()) / 4 / this.warm; }
  /** Lo mismo del eje que peor está: es el que manda en una curva. */
  get axleState() { const t = this.sim.tyres; return Math.min(t[0].condition() + t[1].condition(), t[2].condition() + t[3].condition()) / 2 / this.warm; }
  /** Lo pasadas de temperatura que van las gomas del eje más caliente, 0 en su punto y 1 ardiendo. */
  get cooked() { const t = this.sim.tyres, k = (a, b) => ((a.surfaceTemp + b.surfaceTemp) / 2 - a.p.thermal.optimal) / a.p.thermal.range; return clamp((Math.max(k(t[0], t[1]), k(t[2], t[3])) - .25) / .75, 0, 1); }
  /** Otras gomas, puestas en boxes. `build`: las piezas con el tipo nuevo; sin ella, las mismas. */
  shoes(build = this.build, worn = 0) { const q = sharper(vehicleParams(this.id, build), this.edge), P = paceOf(q), a = this.arcade ? this.sim.arcade.p : null; this.sim.refit(q, worn); this.build = build; Object.assign(this.p, { grip: P.grip * (a ? a.grip : 1), stop: P.stop * (a ? a.brake : 1), surfaceGrip: q.front.tyre.surfaceGrip, wetGrip: q.front.tyre.wetGrip, tread: q.front.tyre.tread }); this.warm = warm(q.front.tyre); }
  steerLimit() { return this.arcade ? arcadeLimit(this.sim.params, this.vx, this.arcade.accel) : steerLimit(this.sim.params, this.vx); }
  world() { const v = this.sim.body.velocity; return [v.x, v.z]; }
  /** Cambia las ayudas en marcha, desde la pausa. */
  setAids(aids) { if (!this.arcade) Object.assign(this.sim.assists, assistsFor(this.id, aids)); }
  /** `keep`: vuelve a la pista con las gomas como las llevaba, no con unas nuevas. */
  place(s, lat, speed = 0, keep = false) { const q = this.T.at(s, lat), T = keep && this.sim.tyres.map(t => [t.surfaceTemp, t.coreTemp, t.wear]); this.sim.place(q.x, q.z, Math.atan2(q.tz, q.tx), this.ground, speed); if (T) this.sim.tyres.forEach((t, i) => { [t.surfaceTemp, t.coreTemp, t.wear] = T[i]; }); this.pr = this.T.project(q.x, q.z); this.ax = this.ay = this.hit = 0; this.rev = false; this.onPlace?.(); }
  /** Se apaga el semáforo: devuelve lo buena que ha sido la salida (0..1). `q`: la de un rival, que la trae decidida. */
  go(q = launchOf(this.rpm / this.info.red)) { this.hold = false; this.sim.launch(q); return q; }
  // c: {throttle, brake, steer(-1..1) | delta, hand} → entrada del motor
  control(c, out = this.in) {
    let thr = clamp(c.throttle || 0, 0, 1), brk = clamp(c.brake || 0, 0, 1); out.gear = null; out.clutch = 0;
    if (this.hold) { // parrilla: pie en el embrague y el gas gobierna las vueltas
      this.revs += clamp(thr - this.revs, -REV.down * TICK, REV.up * TICK); const want = this.info.idle + this.revs * (this.info.red * 1.07 - this.info.idle); thr = clamp((want - this.rpm) / 900 + .1, 0, 1); brk = 1; out.clutch = 1;
    } else { // marcha atrás automática: freno mantenido con el coche parado
      if (!this.rev && this.vx < .6 && brk > .3 && thr < .1) this.rev = true; else if (this.rev && thr > .1 && this.vx > -.8) this.rev = false;
      if (this.rev) { const t = thr; thr = brk; brk = t; out.gear = -1; }
    }
    if (thr < .02 && brk < .02 && this.speed < .5) brk = .15; // parado sin tocar nada: no se arrastra
    this.thr = thr; this.brk = brk; out.throttle = thr; out.brake = brk; out.handbrake = c.hand ? 1 : 0;
    if (c.delta !== undefined) { out.steerAngle = c.delta; out.steer = 0; } else { out.steerAngle = null; out.steer = clamp(c.steer || 0, -1, 1); }
    return out;
  }
  sync(dt) { // tras el tick: lo que usan el resto de módulos
    const s = this.sim, k = Math.min(1, dt * 14), g = s.gearbox.gear; this.pr = this.T.project(this.x, this.z, this.pr ? this.pr.i : -1, this.pr || undefined); this.ax += (s.body.accel.x - this.ax) * k; this.ay += (s.body.accel.z - this.ay) * k;
    this.off = true; for (let i = 0; i < 4; i++) { const f = this.surf[i] = s.contacts[i].surface; if (f < SURFACE.grass || f === SURFACE.dirt) this.off = false; }
    if (g !== this.lg) { if (this.lg > 0 && g > 0) this.shifted = .25; this.lg = g; } else this.shifted = Math.max(0, this.shifted - dt);
    if (s.thump > 0) { this.hit = Math.max(this.hit, Math.min(1, s.thump / 5)); this.hitSide = 0; s.thump = 0; } // el techo contra el suelo suena y sacude como cualquier golpe
    const abs = this.brk > .3 && !this.hold && this.speed > 2.5 && Math.min(...s.absLevel) < .75 ? 1 : 0; this.abs += (abs - this.abs) * Math.min(1, dt * 20); this.hit *= Math.exp(-dt * 7);
  }
  step(dt, c) { s1(this, dt, c); } // suelto, sin mundo: pruebas
}
function s1(v, dt, c) { v.sim.tick(dt, v.control(c), v.ground, SIMULATION.substeps); v.sync(dt); }
