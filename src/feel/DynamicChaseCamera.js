// Cámara con masa. Persecución: el coche tira de ella con un muelle, así que se queda atrás al acelerar, apenas se acerca al frenar (para no perder de vista la curva) y se inclina con el apoyo.
// Capó e interior: lo que se mueve es la cabeza del piloto. Encima van el campo de visión por velocidad y las vibraciones, por capas.
import * as THREE from 'three';
import { Spring, clamp, noise, smooth } from './motion.js';

export const VIEW = { near: 0, bonnet: 1, cockpit: 2, far: 3 };
/** Medidas de cada vista (m, grados). `fov`: base y lo que llega a abrirse a tope de velocidad. */
const RIG = {
  0: { back: 5.10, up: 2.45, low: 2.05, aim: 1.16, fov: 55, open: 25, lineUp: .30 },
  3: { back: 6.40, up: 3.05, low: 2.55, aim: 1.14, fov: 54, open: 21, lineUp: .35 },
  1: { fov: 58, open: 16 }, 2: { fov: 61, open: 12 },
};
const _o = new THREE.Vector3(), _t = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class DynamicChaseCamera {
  /** `cam`: PerspectiveCamera; `t`: ajustes (tuning.v); `groundY(x, z)`: altura del suelo, para no meterse debajo. */
  constructor(cam, t, groundY) {
    this.cam = cam; this.t = t; this.groundY = groundY; this.time = 0; this.heading = null;
    this.back = new Spring(1.25, .75); this.dive = new Spring(1.9, .6); this.sway = new Spring(1.1, .8); this.roll = new Spring(1.0, .85); this.turn = new Spring(4.5, 1); // inercia
    this.jolt = new Spring(7.5, .20); this.twist = new Spring(6, .22); this.nod = new Spring(5, .25); // golpes secos: arriba-abajo, de lado y cabeceo
    this.zoom = new Spring(1.9, .55); this.fov = 60; // golpe de visión
    this.head = new Spring(2.2, .55); this.lean = new Spring(1.8, .65); this.bob = new Spring(3.2, .40); // cabeza del piloto
  }
  /** Se engancha al coche del jugador: los avisos secos empujan los muelles en el mismo tick en que pasan. */
  attach(hub) {
    this.hub = hub; const t = this.t, side = w => w < 0 ? 0 : w % 2 ? 1 : -1, jolt = (up, tw, nod) => (k, w) => { const s = t.shakeRoad * k; this.jolt.kick(up * s); this.twist.kick(tw * s * side(w)); this.nod.kick(nod * s * (w < 2 ? 1 : -1)); };
    hub.on('kerb', jolt(.030, .010, .004)).on('bump', jolt(.034, .008, .006)).on('surface', jolt(-.040, .009, .008)).on('bottom', jolt(-.060, .006, .014)).on('land', jolt(-.10, 0, .024)).on('hit', jolt(.075, .030, .018));
    hub.on('shift', (rev, up) => { if (up > 0) { this.zoom.kick(t.fovKick * 2.1 * smooth(.70, .97, rev)); this.nod.kick(-.0035 * t.camInertia * rev); } }).on('boost', () => this.zoom.kick(t.fovKick * 2.8)).on('backfire', k => this.jolt.kick(.004 * k * t.shakeEngine));
    this.reset(); return this;
  }
  /** Corte limpio: cambio de vista, salida o recolocación. */
  reset() { this.heading = null; this.fresh = true; for (const s of [this.back, this.dive, this.sway, this.roll, this.turn, this.jolt, this.twist, this.nod, this.zoom, this.head, this.lean, this.bob]) s.reset(); }

  /** `view`: una de VIEW; `car`: modelo (root, chassis, spec) ya colocado; `heading`: rumbo del coche; `lifted`: sube un poco para ver la línea de ayuda; `back`: mira hacia atrás. */
  update(dt, view, car, heading, lifted, back = false) {
    const { cam, hub: h, t } = this, rig = RIG[view], fast = clamp(h.speed / 44, 0, 1), chase = view === VIEW.near || view === VIEW.far, z = t.camDamping, P = car.root.position; this.time += dt;
    this.back.damping = this.dive.damping = this.sway.damping = z; this.roll.damping = Math.min(1, z * 1.1); this.head.damping = z * .75; this.lean.damping = z * .85;
    const G = t.camInertia, W = t.camBrake, push = clamp(h.gLong, -11, 7), side = clamp(h.gLat, -11, 11);
    // rumbo: la cámara tarda en seguir el giro, mirando un poco hacia donde va el coche y no solo hacia donde apunta
    if (chase) {
      const slip = h.speed > 4 && h.sim.vx > 0 ? clamp(Math.atan2(h.sim.vy, Math.max(4, h.sim.vx)), h.sim.arcade ? -.9 : -.5, h.sim.arcade ? .9 : .5) * (h.sim.arcade ? .62 : .22) : 0, /* en arcade el coche va cruzado mucho rato: la cámara se queda mirando la curva */ tum = h.sim.tumbling && this.heading !== null, bv = h.sim.body.velocity, want = tum ? h.speed > 4 ? Math.atan2(bv.z, bv.x) : this.heading : heading + slip; /* dando vueltas de campana, la cámara mira hacia donde va el coche y no gira con él */ if (this.heading === null) this.heading = want;
      let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turn.hz = 4.5 / t.camLag; this.turn.x = -d; this.turn.step(dt, 0); this.heading = want + this.turn.x;
    }
    const pull = this.back.step(dt, push > 0 ? push * .165 * G : push * .010 * W), dive = this.dive.step(dt, push > 0 ? push * .009 * G : push * .004 * W), sway = this.sway.step(dt, -side * .008 * t.camRoll), roll = this.roll.step(dt, side * .0021 * t.camRoll), head = this.head.step(dt, -push * .0088 * (push > 0 ? G : .5 * W)), lean = this.lean.step(dt, -side * .0032 * t.camRoll), bob = this.bob.step(dt, clamp(h.gVert, -9, 9) * -.0030);
    this.shake(dt, chase);
    if (chase) {
      const F = back ? -1 : 1, D = (rig.back + pull + fast * (view === VIEW.near ? .30 : .55)) * F, c = Math.cos(this.heading), s = Math.sin(this.heading), up = lifted ? rig.lineUp : 0, x = P.x - c * D - s * sway, y = P.z - s * D + c * sway;
      _o.set(x, Math.max(P.y + rig.up * t.camHeight + up - fast * .06 + dive, this.groundY(x, y) + rig.low * t.camHeight + up - .06), y); const look = this.heading + clamp(h.yaw, -1, 1) * .05; _t.set(P.x + Math.cos(look) * 3.2 * F, P.y + rig.aim + up * .25 + dive + push * (push > 0 ? .013 * G : .004 * W), P.z + Math.sin(look) * 3.2 * F); // mira hacia dentro de la curva y cabecea con el coche
      cam.position.copy(_o); cam.up.set(-s * roll * F, 1, c * roll * F); cam.lookAt(_t); cam.near = .12;
    } else {
      const inside = view === VIEW.cockpit, eye = inside ? car.spec.eye : car.spec.bonnetCam, k = inside ? 1 : .25; car.root.updateMatrixWorld(true);
      _o.set(eye[0] + head * k, eye[1] + bob * (inside ? 1 : .5) - Math.abs(head) * .12 * k, inside ? eye[2] + lean : 0); _t.set(eye[0] + 10, eye[1] - (inside ? 1.62 : 1.55) + head * k * -3.2, _o.z + h.steer * (inside ? 3.2 : .8) + clamp(h.yaw, -1, 1) * (inside ? 1.4 : .5));
      if (back) { const e = car.spec.eye; _o.set(-car.spec.axle - .95, e[1] - .06, 0); _t.set(_o.x - 10, _o.y - 1.1, 0); } // desde la luneta, sin nada del coche delante
      car.chassis.localToWorld(_o); car.chassis.localToWorld(_t); cam.position.copy(_o); _a.set(0, 1, 0).applyQuaternion(car.root.quaternion); _b.set(0, 1, 0).applyQuaternion(car.chassis.getWorldQuaternion(_q)); cam.up.copy(_a).lerp(_b, h.sim.tumbling ? 1 : .5); // el cuello compensa la mitad del balanceo
      cam.lookAt(_t); cam.near = .06;
      cam.rotateZ(roll * (inside ? .30 : .15)); // y aun así la cabeza se vence hacia fuera
    }
    // vibraciones: desplazamiento y giro en los ejes de la propia cámara
    cam.quaternion.multiply(_q.setFromEuler(_e.set(this.sp + this.nod.x, this.sy, this.sr + this.twist.x))); _a.set(this.sx, this.sv + this.jolt.x * (chase ? 1 : .32), 0).applyQuaternion(cam.quaternion); cam.position.add(_a);
    // campo de visión: quieto hasta `fovStart`, se abre deprisa al principio y se va frenando; los golpes van encima. Al frenar se cierra despacio: si no, la curva se echa encima
    const u = clamp((h.kmh - t.fovStart) / (205 - t.fovStart), 0, 1), want = rig.fov + rig.open * t.fovGain * (1 - (1 - u) ** 1.7) + (push > 0 ? Math.min(push, 5) * .16 * G : 0);  this.fov = this.fresh ? want : this.fov + (want - this.fov) * (1 - Math.exp(-dt * (want > this.fov ? 5 : push < -2 ? .35 : 1.6))); this.fresh = false; cam.fov = clamp(this.fov + this.zoom.step(dt), 30, 105); cam.updateProjectionMatrix();
  }

  /** Vibración por capas; cada una con su frecuencia y su causa. Deja el resultado en sx, sv (m) y sp, sy, sr (rad). */
  shake(dt, chase) {
    const { hub: h, t } = this, T = this.time, k = chase ? 1 : .62, fast = clamp(h.speed / 44, 0, 1);
    this.jolt.step(dt); this.twist.step(dt); this.nod.step(dt);
    // motor: rápida y corta. Al ralentí va a trompicones; cerca del corte, aprieta
    const lump = .55 + .45 * noise(T * 3.1, 11), eng = t.shakeEngine * (h.idle * lump * .75 + h.nearCut * 1.0 + h.cutting * .9 + h.load * h.rev * h.rev * .28), fe = 2 * Math.PI * (13 + 12 * h.rev), ex = Math.sin(T * fe) * .7 + Math.sin(T * fe * 1.37 + 1.3) * .3, ey = Math.sin(T * fe * 1.13 + 2.1) * .6 + Math.sin(T * fe * .71) * .4;
    // firme: piano a golpes con su paso, tierra a tumbos, asfalto un cosquilleo
    const go = clamp(h.speed / 12, 0, 1), road = t.shakeRoad, kerb = h.kerb * go * road, tooth = Math.sin(T * 2 * Math.PI * clamp(h.speed / .75, 6, 24)), loose = (h.grass * .85 + h.gravel + h.dirt * .34) * go * (.45 + .55 * fast) * road, tex = clamp((h.rough - .035) * 3, 0, .5) * go * road + fast * fast * .16 * road + ((h.turb || 0) * .13 + clamp(Math.abs(h.windSide) / 14, 0, 1) * .22) * fast * road; // el aire sucio de la estela y las rachas también sacuden
    // límite de agarre: crece de forma progresiva y cambia según quién se vaya, el morro (seca, arriba y abajo) o la zaga (ancha, de lado)
    const lim = t.shakeLimit * h.limit ** 1.6 * go, nose = lim * (.55 + .45 * h.under), tail = lim * h.over + h.lock * go * t.shakeLimit * .5;
    const n1 = noise(T * 9, 1), n2 = noise(T * 8.3, 2), n3 = noise(T * 21, 3), n4 = noise(T * 19, 4), n5 = noise(T * 6.5, 5);
    this.sx = k * (ex * eng * .0011 + n2 * loose * .018 + n4 * tail * .006);
    this.sv = k * (ey * eng * .0014 + tooth * kerb * .011 + n1 * loose * .026 + n3 * (nose * .0042 + tex * .008));
    this.sp = k * (ey * eng * .00045 + tooth * kerb * .0030 + n1 * loose * .0085 + n3 * (nose * .0016 + tex * .0030));
    this.sy = k * (ex * eng * .00030 + n2 * loose * .0050 + n4 * (tail * .0028 + tex * .0016));
    this.sr = k * (n5 * loose * .0090 + tooth * kerb * .0022 + n4 * (tail * .0035 + nose * .0009));
  }
}
