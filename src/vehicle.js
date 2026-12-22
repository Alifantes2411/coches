// Puente entre el juego y el motor de física (engine/): traduce mandos a DriverInput y el estado SI a lo que usan IA, HUD, sonido y render.
import { CARS, SIMULATION, SURFACE, TrackGround, Vehicle as Sim, materials, steerLimit, vehicleAssists, vehicleParams } from '../engine/index.ts';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, RPM = 30 / Math.PI, G = 9.81;
const params = {}, paramsOf = id => params[id] ||= vehicleParams(id);
export const SPECS = Object.fromEntries(Object.entries(CARS).map(([id, c]) => {
  const hp = Math.round(Math.max(...c.engine.torque.map(([r, t]) => r * t)) / 7023.5); // CV = rpm·Nm / 7023,5
  return [id, { id, hp, nm: Math.max(...c.engine.torque.map(p => p[1])), kg: c.mass, version: c.version, year: c.year, idle: c.engine.idleRpm, red: c.engine.redlineRpm, cut: c.engine.limiterRpm, drive: c.drive, aids: c.aids, max: Math.ceil(c.engine.limiterRpm / 1000 + .3) * 1000, real: c.real }];
}));
export const neutral = () => ({ throttle: 0, brake: 0, steer: 0, steerAngle: null, handbrake: 0, clutch: 0, gear: null });

export class Vehicle {
  constructor(id, track, ground) {
    this.id = id; this.T = track; this.ground = ground || new TrackGround(track, materials); this.sim = new Sim(paramsOf(id), vehicleAssists(id)); this.in = neutral(); this.info = SPECS[id];
    const q = this.sim.params; this.p = { a: q.cgToFront, L: q.wheelbase, tw: q.front.track, twR: q.rear.track, R: q.front.wheelRadius, m: q.mass, h: q.cgHeight, grip: 1 };
    this.pr = null; this.prog = 0; this.hold = false; this.mul = 1; this.hit = 0; this.hitSide = 0; this.ax = this.ay = 0; this.thr = this.brk = 0; this.shifted = 0; this.abs = 0; this.off = false; this.rev = false; this.surf = [0, 0, 0, 0]; this.onPlace = null;
  }
  get x() { return this.sim.body.position.x; } get z() { return this.sim.body.position.z; }
  get th() { const f = this.sim.body.fwd; return Math.atan2(f.z, f.x); }
  get vx() { return this.sim.vx; } get vy() { return this.sim.vy; } get r() { return this.sim.yawRight; }
  get rpm() { return this.sim.engine.speed * RPM; } get gear() { return this.sim.gearbox.gear; } get shiftT() { return this.sim.gearbox.timer; }
  get delta() { return this.sim.steer.angle; } get w() { return this.sim.wheelSpin; } get rot() { return this.sim.wheelAngle; }
  get slip() { return this.sim.tyres.map(t => t.slip); } get sr() { return this.sim.tyres.map(t => t.slipRatio); } get sa() { return this.sim.tyres.map(t => Math.tan(t.slipAngle)); }
  get speed() { return this.sim.speed; } get kmh() { return Math.abs(this.sim.vx) * 3.6; }
  get drag() { return this.sim.draft; } set drag(v) { this.sim.draft = v; } set power(v) { this.sim.powerScale = v; }
  steerLimit() { return steerLimit(this.sim.params, this.vx); }
  world() { const v = this.sim.body.velocity; return [v.x, v.z]; }
  place(s, lat, speed = 0) { const q = this.T.at(s, lat); this.sim.place(q.x, q.z, Math.atan2(q.tz, q.tx), this.ground, speed); this.pr = this.T.project(q.x, q.z); this.ax = this.ay = this.hit = 0; this.rev = false; this.onPlace?.(); }
  // c: {throttle, brake, steer(-1..1) | delta, hand} → entrada del motor
  control(c, out = this.in) {
    let thr = clamp(c.throttle || 0, 0, 1), brk = clamp(c.brake || 0, 0, 1); out.gear = null; out.clutch = 0;
    if (this.hold) { // parrilla: pie en el embrague y el gas gobierna las vueltas
      const want = this.info.idle + thr * (this.info.red * .72 - this.info.idle); thr = clamp((want - this.rpm) / 900 + .1, 0, 1); brk = 1; out.clutch = 1;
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
    const s = this.sim, k = Math.min(1, dt * 14), g = s.gearbox.gear; this.pr = this.T.project(this.x, this.z, this.pr ? this.pr.i : -1); this.ax += (s.body.accel.x - this.ax) * k; this.ay += (s.body.accel.z - this.ay) * k;
    this.off = true; for (let i = 0; i < 4; i++) { const f = this.surf[i] = s.contacts[i].surface; if (f < SURFACE.grass) this.off = false; }
    if (g !== this.lg) { if (this.lg > 0 && g > 0) this.shifted = .25; this.lg = g; } else this.shifted = Math.max(0, this.shifted - dt);
    const abs = this.brk > .3 && !this.hold && this.speed > 2.5 && Math.min(...s.absLevel) < .75 ? 1 : 0; this.abs += (abs - this.abs) * Math.min(1, dt * 20); this.hit *= Math.exp(-dt * 7);
  }
  step(dt, c) { s1(this, dt, c); } // suelto, sin mundo: pruebas
}
function s1(v, dt, c) { v.sim.tick(dt, v.control(c), v.ground, SIMULATION.substeps); v.sync(dt); }
