/**
 * Vehículo completo. Encadena los módulos en el orden fijo del tick:
 *   entrada → superficie → suspensión → neumáticos → transferencia → tren motriz y aero → integración
 * No conoce pista, render ni colisiones: solo un `GroundQuery` y la entrada del conductor.
 */
import { type AeroForces, aeroForces } from './aero/aero.ts';
import { Arcade, type ArcadeInput } from './assists/arcade.ts';
import { AutoShift } from './assists/autoShift.ts';
import { Hull } from './chassis/hull.ts';
import { type SteerState, assistSteering, slideCut, slideMoment, stabilityMoment } from './assists/steeringAssist.ts';
import { absFactor, tractionFactor } from './assists/tractionBrake.ts';
import { Brakes } from './brakes/brakes.ts';
import { RigidBody } from './chassis/rigidBody.ts';
import { Damage } from './damage/damage.ts';
import { Driveline } from './drivetrain/driveline.ts';
import { Engine } from './drivetrain/engine.ts';
import { Gearbox } from './drivetrain/gearbox.ts';
import { quatFromAxes } from './math/quat.ts';
import { AIR_DENSITY, GRAVITY, approach, clamp, lerp, smoothstep } from './math/scalar.ts';
import { type Vec3, addScaled, copy, cross, dot, normalize, set, vec3 } from './math/vec3.ts';
import { wheelAngles } from './steering/ackermann.ts';
import { CornerState, integrateCorner, solveAxle, solveLinks } from './suspension/axle.ts';
import { Tyre } from './tyres/tyre.ts';
import type { ArcadeParams, AssistParams, AxleParams, CrashParams, DriverInput, GroundQuery, GroundSample, VehicleParams } from './types.ts';

const SIDE_AREA = 3.4, SIDE_AHEAD = 0.28, SIDE_ABOVE = 0.12; // m² de costado por su coeficiente, y m del empuje delante y encima del CdG
const MAX_TILT = Math.cos(35 * Math.PI / 180); // guarda antivuelco: un bache no tumba el coche; un golpe fuerte o clavarse de lado, sí
/** Realista: los golpes mandan. Arcade: giran menos y hace falta uno más fuerte para volcar. */
const CRASH: { real: CrashParams; arcade: CrashParams } = { real: { lift: 1, spin: [1, 1], dig: 1 }, arcade: { lift: 0.8, spin: [0.25, 0.7], dig: 0.6 } };
const DIG = [0, 0.15, 0.55, 1.05, 0]; // fuerza de costado de más, en veces el peso, al clavarse: asfalto, piano, hierba, grava, tierra

const OIL_LOSS = 0.62, FLAT_LOSS = 0.4, FLAT_DRAG = 9; // parte del agarre que se lleva el aceite en la goma y la que pierde una rueda reventada, y cuánto más cuesta hacerla rodar
const LOOSE = 2, HANDS = 0.3; // desde la hierba, suelo suelto; y lo que se ayuda a quien no lleva ESP

/** Reparto del peso: lo que pierde de costado la goma de atrás cuando la trasera se aligera de golpe, cuánto alivio hace falta para casi todo, s que tarda el coche en asentarse, s que se filtran los baches y parte que perdona el freno, que ya reparte el peso él solo. */
const LIFT = { loss: 0.17, full: 0.055, settle: 0.9, bump: 0.05, brake: 0.75 };

/** Salida: s que dura el tirón, m/s a los que se acaba, m/s² de empuje de más con la salida clavada (realista y arcade), régimen al que patina el embrague, en partes del rojo, y parte del agarre que se usa. */
const GO = { time: 2.6, speed: 24, push: [2.2, 3], revs: 0.55, grip: 0.98 };

export class Vehicle {
  /** Fuera de la carrera: sigue en su sitio, pero nadie choca con él. */
  absent = false;
  /** Por rueda, 0..1: aceite pegado a la goma, que se va limpiando al rodar, y aire perdido por un reventón. */
  /** Agarre que el piloto deja de usar por ir cansado, de 0 a 1. Lo pone la carrera, igual para todos (src/fisico.js). */
  weary = 0;
  readonly oily = [0, 0, 0, 0]; readonly flat = [0, 0, 0, 0];
  readonly body: RigidBody;
  readonly tyres: Tyre[]; readonly corners: CornerState[]; readonly contacts: GroundSample[];
  readonly engine: Engine; readonly gearbox: Gearbox; readonly driveline: Driveline; readonly brakes: Brakes;
  readonly damage = new Damage();
  readonly wheelSpin = new Float64Array(4); // rad/s
  readonly wheelAngle = new Float64Array(4); // rad acumulados, para el render
  readonly steer: SteerState = { angle: 0 };
  readonly steerAngles = new Float64Array(2); // rad, izquierda y derecha, con lo que tuerza un golpe
  readonly aero: AeroForces = { drag: 0, downFront: 0, downRear: 0 };
  readonly absLevel = new Float64Array([1, 1, 1, 1]);
  /** Multiplicadores externos: rebufo (aire) y potencia. */
  draft = 1; fuel = 1; /* × potencia: sin gasolina, el motor da tirones */ powerScale = 1; brakeScale = 1;
  /** Aire sucio, 0..1: va pegado a otro coche, el morro se aligera y los frenos respiran peor. */
  wake = 0;
  /** Aire revuelto, 0..1, y el que llega de costado ahora mismo dentro de la estela (m/s, + derecha). */
  turbulence = 0; eddy = 0;
  /** Lo ligera que se ha quedado la trasera ahora mismo, 0..1: al soltar el gas o frenar de golpe el peso se va hacia delante y las de atrás agarran menos de costado hasta que el coche se asienta. */
  light = 0; private unload = 0; private rested = 0;
  /** 1 mientras lo lleva el equipo por la calle de boxes, tuyo o de un rival: conduce tan suave que el peso nunca lo descoloca. */
  calm = 0;
  /** Viento en ejes mundo (m/s). Lo comparte todo el mundo y lo cambia el clima. */
  wind: Readonly<Vec3> = vec3();
  throttle = 0; brake = 0; handbrake = 0; tcLevel = 1; hold = 0; // valores aplicados tras las ayudas
  // velocidades en ejes del coche
  vx = 0; vy = 0; yawRight = 0; // m/s, m/s (+ derecha), rad/s (+ derecha)

  /** Dando vueltas de campana: mandan los golpes contra el suelo y no hay ayudas. Acaba al quedar asentado sobre las ruedas. */
  tumbling = false;
  private go = 0; private goTime = 0; // la salida: lo buena que fue y lo que lleva
  /** Aturdido por un golpe, 1 .. 0: las ayudas no lo sujetan. */
  stun = 0;
  /** m/s del último golpe de la chapa contra el suelo; quien lo usa lo pone a cero. */
  thump = 0;
  readonly crash: CrashParams;
  private readonly hull: Hull; private tripped = 0; private settled = 0;

  /** Conducción arcade; `null` en la realista, que no pasa por ella. */
  readonly arcade: Arcade | null;
  private readonly ask: ArcadeInput = { stick: 0, angle: null, throttle: 0, brake: 0, handbrake: 0 };
  private readonly course = vec3(); // hacia la derecha del rumbo, en el plano del coche

  private readonly autoShift = new AutoShift();
  private readonly axles: [AxleParams, AxleParams];
  private readonly armX: number[]; private readonly armY: number[]; private readonly armZ: number[]; // m, cubo desde el CdG
  private readonly sprungLoad: [number, number]; // N por esquina
  private readonly brakeDemand = new Float64Array(4); private readonly brakeApplied = new Float64Array(4);
  private readonly roadTorque = new Float64Array(4); private readonly effInertia = new Float64Array(4);
  private readonly hub: Vec3[]; private readonly force: Vec3[]; // m desde el CdG, N
  private readonly t0 = vec3(); private readonly t1 = vec3(); private readonly dir = vec3(); private readonly side = vec3();
  private readonly plane = vec3(); private readonly moment = vec3();

  /** Cambia las cuatro gomas por las de otra ficha del mismo coche. */
  refit(q: VehicleParams, worn = 0): void {
    (this.params.front as { tyre: typeof q.front.tyre }).tyre = q.front.tyre; (this.params.rear as { tyre: typeof q.rear.tyre }).tyre = q.rear.tyre;
    this.tyres.forEach((t, i) => t.swap(this.axle(i).tyre, worn));
  }

  constructor(readonly params: VehicleParams, readonly assists: AssistParams, arcade: ArcadeParams | null = null) {
    this.arcade = arcade && new Arcade(arcade); this.crash = arcade ? CRASH.arcade : CRASH.real; this.hull = new Hull(params);
    const p = params, b = p.wheelbase - p.cgToFront, unsprung = 2 * (p.front.unsprungMass + p.rear.unsprungMass);
    const sprung = p.mass - unsprung;
    this.body = new RigidBody(p.mass, sprung, p.inertia);
    this.axles = [p.front, p.rear];
    this.sprungLoad = [sprung * GRAVITY * b / p.wheelbase / 2, sprung * GRAVITY * p.cgToFront / p.wheelbase / 2];
    this.tyres = [0, 1, 2, 3].map(i => new Tyre(this.axle(i).tyre));
    this.corners = [0, 1, 2, 3].map(() => new CornerState());
    this.contacts = [0, 1, 2, 3].map(() => ({ height: 0, normal: vec3(0, 1, 0), surface: 0, water: 0, oil: 0, hint: -1 }));
    this.engine = new Engine(p.engine); this.gearbox = new Gearbox(p.gearbox); this.driveline = new Driveline(p); this.brakes = new Brakes(p.brakes);
    this.hub = [0, 1, 2, 3].map(() => vec3()); this.force = [0, 1, 2, 3].map(() => vec3());
    this.armX = [p.cgToFront, p.cgToFront, -b, -b];
    this.armY = [0, 1, 2, 3].map(i => {
      const a = this.axle(i), load = this.sprungLoad[i >> 1] + a.unsprungMass * GRAVITY;
      return a.wheelRadius - load / a.tyre.verticalStiffness - p.cgHeight;
    });
    this.armZ = [-p.front.track / 2, p.front.track / 2, -p.rear.track / 2, p.rear.track / 2];
  }

  private axle(i: number): AxleParams { return i < 2 ? this.params.front : this.params.rear; }
  get speed(): number { const v = this.body.velocity; return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); }

  /** Coloca el coche en reposo sobre el suelo. `heading`: rad, 0 = +X, positivo hacia +Z. */
  place(x: number, z: number, heading: number, ground: GroundQuery, speed = 0): void {
    const g = this.contacts[0], { body } = this;
    g.hint = -1; ground.sample(x, z, -1, g);
    for (const c of this.contacts) { c.hint = g.hint; c.height = g.height; copy(c.normal, g.normal); }
    const f = set(this.t0, Math.cos(heading), 0, Math.sin(heading)), n = g.normal;
    addScaled(f, n, -dot(f, n)); normalize(f);
    quatFromAxes(body.orientation, f, n, cross(this.t1, f, n)); body.refreshAxes();
    set(body.position, x, g.height, z); addScaled(body.position, n, this.params.cgHeight);
    set(body.velocity, 0, 0, 0); addScaled(body.velocity, f, speed); set(body.angular, 0, 0, 0);
    for (let i = 0; i < 4; i++) {
      Object.assign(this.corners[i], new CornerState()); this.tyres[i].reset();
      this.wheelSpin[i] = speed / this.axle(i).wheelRadius; this.absLevel[i] = 1;
    }
    // en marcha: la relación más corta que no pasa de vueltas, con el motor ya acoplado
    let gear = 1;
    const at = (g: number): number => Math.abs(this.driveline.inputSpeed(this.wheelSpin, this.gearbox.ratioOf(g)));
    while (gear < this.gearbox.count && at(gear) > this.params.engine.redline * 0.8) gear++;
    this.gearbox.force(gear); this.engine.speed = Math.max(this.params.engine.idle, at(gear)); this.engine.cutting = false; this.engine.fill = 0; this.brakes.reset();
    this.go = 0; this.light = this.unload = this.rested = 0; this.tumbling = false; this.stun = this.tripped = this.settled = 0; this.oily.fill(0); this.autoShift.reset(); this.arcade?.reset(); this.steer.angle = 0; this.tcLevel = 1;
    this.updateLocalVelocity();
  }

  /** Se apaga el semáforo. `quality`: 1, salida clavada: el embrague no cae de vueltas, las ruedas no patinan de más y el coche sale del tirón; 0, sin ayuda ninguna. */
  launch(quality: number): void { this.go = clamp(quality, 0, 1); this.goTime = 0; }

  /** Un tick del simulador, dividido en `substeps` pasos de integración. */
  tick(dt: number, input: DriverInput, ground: GroundQuery, substeps: number): void {
    this.applyDamage(); this.stun = Math.max(0, this.stun - dt / 1.1); this.tripped = Math.max(0, this.tripped - dt);
    this.applyInput(dt, input);
    const h = dt / substeps;
    for (let i = 0; i < substeps; i++) this.substep(h, input.clutch, ground);
    if (this.tumbling) this.settle(dt);
    if (!(Math.abs(this.body.position.x) < 1e7)) throw new Error(`Física inestable en ${this.params.id}`);
  }

  private applyDamage(): void {
    const d = this.damage;
    d.flush();
    const grip = (this.arcade ? this.arcade.p.grip : 1) * (1 - this.weary);
    for (let i = 0; i < 4; i++) { this.corners[i].damperScale = d.damper[i]; this.tyres[i].patch = d.grip[i] * grip * (1 - OIL_LOSS * this.oily[i]) * (1 - FLAT_LOSS * this.flat[i]); }
  }

  /** Impulso de un choque (N·s) en el punto `r` relativo al CdG: mueve el coche y apunta el daño. */
  takeHit(j: Vec3, r: Vec3, angularScale = 1): void {
    const { body, params: p } = this, { fwd, right } = body, middle = p.cgToFront - p.wheelbase / 2;
    const soft = this.arcade ? this.arcade.p.damage : 1;
    const dv = Math.sqrt(dot(j, j)) / p.mass, S = this.crash.spin;
    body.applyImpulse(j, r, angularScale * (S[0] + (S[1] - S[0]) * smoothstep(2, 7, dv)));
    this.stun = Math.max(this.stun, clamp((dv - 1.5) / 5, 0, 1)); if (dv > 2.5) this.tripped = Math.max(this.tripped, 1.2);
    if (j.y > 0) this.tumbling = true;
    this.damage.collect(clamp((dot(r, fwd) - middle) / p.halfLength, -1, 1), clamp(dot(r, right) / p.halfWidth, -1, 1), dot(j, fwd) / p.mass * soft, dot(j, right) / p.mass * soft);
    this.updateLocalVelocity(); this.arcade?.jolt(dv);
  }

  /** Vuelve a mandar el conductor cuando el coche lleva un momento asentado sobre sus ruedas. */
  private settle(dt: number): void {
    const { body } = this, w = body.angular; let load = 0; for (const c of this.corners) if (c.load > 0) load++;
    // plano y sin balancearse ya va sobre las ruedas, aunque frenando o acelerando se descargue un eje; inclinado, hacen falta tres
    const flat = dot(body.up, this.contacts[0].normal);
    this.settled = (load > 2 && flat > 0.93 || load > 1 && flat > 0.985) && dot(w, w) - dot(w, body.up) ** 2 < 0.5 ? this.settled + dt : 0;
    if (this.settled > (flat > 0.985 ? 0.12 : 0.25)) { this.tumbling = false; this.settled = 0; }
  }
  /** Volcado: ni sobre las ruedas ni a punto de caer sobre ellas. */
  get overturned(): boolean { return this.tumbling && dot(this.body.up, this.contacts[0].normal) < 0.55; }

  // ---------------------------------------------------------------- 1. entrada y ayudas
  private applyInput(dt: number, input: DriverInput): void {
    const { params: p, assists: a, gearbox: box } = this;
    if (this.arcade) this.steerArcade(dt, input, this.arcade);
    else if (input.steerAngle !== null) this.steer.angle = approach(this.steer.angle, clamp(input.steerAngle, -p.steering.lock, p.steering.lock), 5 * dt);
    else if (a.steeringAssist > 0) assistSteering(p, this.steer, input.steer, this.vx, this.vy, this.yawRight, dt, (1 - 0.8 * this.stun) * (a.catch ?? 1), 1 - (a.catch ?? 1));
    else this.steer.angle = approach(this.steer.angle, clamp(input.steer, -1, 1) * p.steering.lock, 3 * dt);
    wheelAngles(this.steer.angle, p.wheelbase, p.front.track, p.steering.ackermann, this.steerAngles);
    this.steerAngles[0] += this.damage.toe[0]; this.steerAngles[1] += this.damage.toe[1];

    this.throttle = clamp(input.throttle, 0, 1); this.brake = clamp(input.brake, 0, 1); this.handbrake = clamp(input.handbrake, 0, 1);
    const driven = p.drive === 'RWD' ? 2 : 0, last = p.drive === 'FWD' ? 2 : 4;
    let worst = 0;
    for (let i = driven; i < last; i++) if (this.tyres[i].slipRatio > 0.02) worst = Math.max(worst, this.tyres[i].slip);
    if (a.tractionControl && box.gear !== 0 && !this.arcade) {
      this.tcLevel = tractionFactor(this.tcLevel, worst, this.speed, dt);
      this.throttle *= this.tcLevel;
    } else this.tcLevel = 1;
    if (this.go > 0) { this.goTime += dt; if (this.goTime > GO.time || this.vx > GO.speed || this.goTime > 0.4 && this.throttle < 0.2 || this.brake > 0.2 || this.tumbling) this.go = 0; }
    // en asfalto, el control de estabilidad evita el trompo; sin él, a quien lleva mando o teclado se le ayuda un poco, porque no nota la trasera en el cuerpo. En tierra se deja derrapar
    const loose = this.contacts[2].surface >= LOOSE || this.contacts[3].surface >= LOOSE ? 0.3 : 1; this.hold = this.arcade || this.tumbling || this.handbrake > 0.1 ? 0 : (a.stability > 0 ? a.stability : input.steerAngle === null && a.steeringAssist > 0 ? a.hands ?? HANDS : 0) * loose * (1 - this.stun);
    if (this.hold > 0.6 && a.stability > 0) this.throttle *= slideCut(this.vx, this.vy);
    for (let i = 0; i < 4; i++) this.absLevel[i] = a.abs && this.brake > 0 ? absFactor(this.absLevel[i], this.tyres[i], this.speed, dt, a.pulse) : 1;

    if (input.gear === null) {
      if (box.gear < 1 && !box.shifting) box.request(1);
      this.autoShift.update(dt, p.engine, box, input.throttle, this.brake, Math.abs(this.vx) / this.axle(driven).wheelRadius, worst > 1.6 && !this.arcade);
    } else box.request(input.gear);
    box.update(dt);
  }

  /** Volante en arcade: lo que pide el conductor lo resuelve el controlador; las ruedas solo lo enseñan, con contravolante al cruzarse. */
  private steerArcade(dt: number, input: DriverInput, arc: Arcade): void {
    const q = this.ask, p = this.params;
    q.stick = input.steer; q.angle = input.steerAngle; q.throttle = input.throttle; q.brake = input.brake; q.handbrake = input.handbrake;
    arc.steer(dt, p, q, this.vx, this.vy);
    const slide = this.vx > 4 ? -Math.atan2(this.vy, this.vx) : 0, shown = arc.delta - slide * 0.85 * arc.drift;
    this.steer.angle = approach(this.steer.angle, clamp(shown, -p.steering.lock, p.steering.lock), (arc.drift > 0 ? 7 : 5) * dt);
  }

  // ---------------------------------------------------------------- pasos 2 a 6
  private substep(dt: number, clutchPedal: number, ground: GroundQuery): void {
    this.sampleGround(dt, ground);
    this.solveSuspension();
    this.shiftWeight(dt);
    this.solveTyres(dt, ground);
    if (this.arcade) this.steerCourse(dt, ground, this.arcade);
    this.solveTransfer();
    this.solveDriveline(dt, clutchPedal);
    this.integrate(dt);
  }

  /** 2. Superficie: altura, normal y firme bajo cada rueda; de ahí sale la carga vertical. */
  private sampleGround(dt: number, ground: GroundQuery): void {
    const { body } = this;
    for (let i = 0; i < 4; i++) {
      const c = this.corners[i], g = this.contacts[i], a = this.axle(i), h = this.hub[i];
      set(h, 0, 0, 0);
      addScaled(h, body.fwd, this.armX[i]); addScaled(h, body.up, this.armY[i] + c.travel); addScaled(h, body.right, this.armZ[i]);
      ground.sample(body.position.x + h.x, body.position.z + h.z, g.hint, g);
      if (g.oil > this.oily[i]) this.oily[i] = g.oil; else if (this.oily[i] > 0) this.oily[i] = Math.max(0, this.oily[i] - dt * (0.12 + this.speed * 0.022)); // cuanto más rueda, antes se limpia
      const deflection = a.wheelRadius - (body.position.y + h.y - g.height) * g.normal.y;
      const rate = clamp((deflection - c.tyreDeflection) / dt, -8, 8);
      const stands = this.tumbling ? smoothstep(0.2, 0.5, dot(body.up, g.normal)) : 1; // de lado o boca arriba apoya la chapa, no las ruedas
      c.load = deflection > 0 && stands > 0 ? stands * Math.max(0, a.tyre.verticalStiffness * deflection + a.tyre.verticalDamping * rate) : 0;
      c.tyreDeflection = Math.max(-0.2, deflection);
    }
  }

  /** 3. Suspensión: muelle, amortiguador, tope y barra de cada eje. */
  private solveSuspension(): void {
    solveAxle(this.axles[0], this.corners[0], this.corners[1], this.sprungLoad[0]);
    solveAxle(this.axles[1], this.corners[2], this.corners[3], this.sprungLoad[1]);
  }

  /** 3b. Peso: qué parte se ha ido de repente del eje de atrás al de delante. Solo cuenta lo brusco: al asentarse el coche, la trasera vuelve a agarrar. */
  private shiftWeight(dt: number): void {
    const C = this.corners, back = C[2].load + C[3].load, all = back + C[0].load + C[1].load, k = (this.assists.weight ?? 1) * (1 - this.calm);
    if (this.arcade || this.tumbling || all < 1 || k <= 0) { this.light = 0; this.tyres[2].side = this.tyres[3].side = 1; return; }
    this.unload += (1 - back / all * this.params.wheelbase / this.params.cgToFront - this.unload) * Math.min(1, dt / LIFT.bump);
    this.rested += (this.unload - this.rested) * Math.min(1, dt / LIFT.settle);
    this.light = 1 - Math.exp(-Math.max(0, this.unload - this.rested) / LIFT.full);
    this.tyres[2].side = this.tyres[3].side = 1 - LIFT.loss * k * this.light * (1 - LIFT.brake * this.brake);
  }

  /** 4. Neumáticos: velocidades de la huella → fuerzas en el mundo. */
  private solveTyres(dt: number, ground: GroundQuery): void {
    const { body, dir, side, t0: r, t1: v } = this;
    for (let i = 0; i < 4; i++) {
      const g = this.contacts[i], c = this.corners[i], a = this.axle(i), n = g.normal, surf = ground.materials[g.surface], F = this.force[i];
      const angle = i < 2 ? this.steerAngles[i] : this.damage.toe[i], radius = a.wheelRadius - Math.max(0, c.tyreDeflection);
      set(dir, 0, 0, 0); addScaled(dir, body.fwd, Math.cos(angle)); addScaled(dir, body.right, Math.sin(angle));
      addScaled(dir, n, -dot(dir, n)); normalize(dir); cross(side, dir, n);
      copy(r, this.hub[i]); addScaled(r, n, -radius);
      body.velocityAt(r, v);
      const vLong = dot(v, dir), vLat = dot(v, side), sign = i % 2 ? 1 : -1;
      const lean = dot(body.up, side) + sign * (a.camber - this.damage.camber[i] + a.camberGain * c.travel), tyre = this.tyres[i];
      const rolling = a.wheelRadius - Math.max(0, c.tyreDeflection) / 3; // radio efectivo de rodadura
      const arc = this.arcade, held = arc ? arc.hold : 0;
      tyre.update(dt, vLong, held ? vLat * (1 - 0.94 * held) : vLat, this.wheelSpin[i], rolling, c.load, lean, surf, g.water);
      const speed = Math.sqrt(vLong * vLong + vLat * vLat);
      const resist = speed > 1e-3 ? c.load * (a.tyre.rollingResistance * (1 + FLAT_DRAG * this.flat[i]) * surf.rolling * Math.tanh(speed / 0.6) + (surf.drag + g.water * 0.0011) * speed) / speed : 0; // un charco frena, y si solo lo pisa un lado, tira de él
      set(F, 0, 0, 0);
      addScaled(F, dir, tyre.fx - resist * vLong); addScaled(F, side, (held ? tyre.fy * (1 - held) : tyre.fy) - resist * vLat); addScaled(F, n, c.load);
      if (held) { // lo que oyen, ven y vibran los efectos es el deslizamiento de verdad
        const sy = Math.abs(vLat) / Math.max(1, Math.abs(vLong)) / Math.tan(a.tyre.peakSlipAngle) * held, sx = tyre.slip;
        tyre.slip = Math.sqrt(sx * sx + sy * sy); tyre.slipAngle = Math.atan2(vLat, Math.max(1, Math.abs(vLong))); tyre.slipPower += tyre.mu * c.load * Math.abs(vLat) * held * Math.min(1, sy); tyre.wear = tyre.worn;
        tyre.surfaceTemp = Math.min(tyre.surfaceTemp, a.tyre.thermal.optimal + a.tyre.thermal.range * 0.3);
      }
      const dig = DIG[g.surface] * this.crash.dig * smoothstep(8, 15, Math.abs(vLat)); // de costado y deprisa, la rueda hace zanja y frena de golpe: así vuelcan los coches
      if (dig > 0) { addScaled(F, side, -Math.sign(vLat) * dig * c.load); if (dig > 0.2) this.tripped = Math.max(this.tripped, 0.3); }
      this.roadTorque[i] = tyre.fx * rolling;
      this.effInertia[i] = a.wheelInertia + dt * rolling * tyre.stiffness;
    }
  }

  /** 4b. Arcade: fuerza que lleva el coche por la curva. Hasta la mitad entra por las gomas, para que la carrocería se incline, y la otra por el centro, para que no vuelque. */
  private steerCourse(dt: number, ground: GroundQuery, arc: Arcade): void {
    const { body, params: p, force, course } = this, weight = p.mass * GRAVITY;
    let grip = 0, load = 0, loose = 0;
    for (let i = 0; i < 4; i++) {
      const L = this.corners[i].load, t = this.tyres[i]; load += L; grip += t.mu / t.condition() / 4;
      loose += clamp((ground.materials[this.contacts[i].surface].slipScale - 1) * 1.6, 0, 1) / 4;
    }
    if (this.tumbling) { arc.hold = arc.lateral = arc.yaw = arc.scrub = arc.press = 0; return; }
    arc.solve(dt, p, this.vx, this.vy, this.yawRight, grip * GRAVITY, load / weight, loose, this.throttle);
    if (arc.hold <= 0) return;
    const v = Math.max(0.5, Math.sqrt(this.vx * this.vx + this.vy * this.vy)), cos = this.vx / v, sin = this.vy / v;
    set(course, 0, 0, 0); addScaled(course, body.right, cos); addScaled(course, body.fwd, -sin);
    const by = 0.5 * Math.min(1, load / weight); arc.through = by; // en el aire de un bache todo pasa por el centro
    for (let i = 0; i < 4; i++) {
      const share = by * p.mass * this.corners[i].load / Math.max(load, 1);
      addScaled(force[i], course, arc.lateral * share); addScaled(force[i], body.fwd, -arc.scrub * cos * share); addScaled(force[i], body.right, -arc.scrub * sin * share);
    }
  }

  /** 5a. Transferencia: la parte geométrica que pasa por los brazos (centro de balanceo y anti-hundimiento). */
  private solveTransfer(): void {
    const { fwd, right } = this.body, F = this.force, C = this.corners;
    solveLinks(this.axles[0], C[0], C[1], dot(F[0], fwd), dot(F[1], fwd), dot(F[0], right) + dot(F[1], right), true);
    solveLinks(this.axles[1], C[2], C[3], dot(F[2], fwd), dot(F[3], fwd), dot(F[2], right) + dot(F[3], right), false);
  }

  /** Salida clavada: el embrague pasa solo lo que las gomas aguantan y el gas sujeta el motor en su sitio. */
  private launchClutch(usual: number, clutchPedal: number): number {
    const { params: p, engine, driveline } = this, box = this.gearbox, from = p.drive === 'RWD' ? 2 : 0, to = p.drive === 'FWD' ? 2 : 4, input = Math.abs(driveline.inputSpeed(this.wheelSpin, box.ratio)), fine = smoothstep(0, 0.75, this.go), bite = GO.revs * p.engine.redline; let hold = 0;
    for (let i = from; i < to; i++) hold += this.corners[i].load * this.tyres[i].mu * this.axle(i).wheelRadius;
    if (engine.torque > 0) engine.torque *= lerp(1, clamp(1 - (engine.speed / Math.max(bite, input) - 1.15) * 6, 0, 1), fine);
    const full = p.gearbox.direct || box.shifting ? usual : p.clutchCapacity * box.engagement * (1 - clutchPedal) * Math.max(smoothstep(bite * 0.75, bite * 1.05, engine.speed), smoothstep(bite * 0.8, bite, input));
    return lerp(usual, Math.min(full, GO.grip * hold / Math.abs(box.ratio * p.gearbox.efficiency)), fine);
  }

  /** 5b. Tren motriz, frenos y aerodinámica. */
  private solveDriveline(dt: number, clutchPedal: number): void {
    const { params: p, engine, gearbox: box, driveline } = this;
    let throttle = this.throttle;
    if (box.shifting) { // durante el cambio: corta gas al subir y da un toque al reducir
      const wanted = Math.abs(driveline.inputSpeed(this.wheelSpin, box.ratioOf(box.nextGear)));
      throttle = this.assists.autoBlip && engine.speed < Math.min(wanted, p.engine.redline) * 0.98 ? 0.85 : 0;
    }
    engine.update(throttle, true, dt);
    engine.torque = engine.torque > 0 ? engine.torque * this.powerScale * this.fuel * this.damage.power * (this.arcade ? this.arcade.p.power : 1) : engine.torque;
    let engage = box.engagement * (1 - clutchPedal);
    if (this.assists.autoClutch && !p.gearbox.direct) {
      const idle = p.engine.idle, input = Math.abs(driveline.inputSpeed(this.wheelSpin, box.ratio));
      const hold = box.gear === 1 ? idle + (p.engine.launch - idle) * smoothstep(0.5, 0.95, throttle) : idle; // salida a fondo: patina a ese régimen hasta que las ruedas lo alcanzan
      engage *= Math.max(smoothstep(hold * 1.06, hold + 290, engine.speed), smoothstep(hold * 0.9, hold * 0.9 + idle * 0.7, input));
    }
    const clutch = this.go > 0 && box.ratio !== 0 ? this.launchClutch(p.clutchCapacity * engage, clutchPedal) : p.clutchCapacity * engage;
    const arc = this.arcade; // en arcade el freno de mano solo cruza el coche: no lo clava
    if (arc) this.brakes.demand(this.brake * (arc.side ? 0.45 : 1), this.handbrake * (1 - 0.9 * arc.hold), this.brakeDemand); else this.brakes.demand(this.brake, this.handbrake, this.brakeDemand);
    if (arc) for (let i = 0; i < 4; i++) this.brakeDemand[i] *= arc.p.brake;
    for (let i = 0; i < 4; i++) this.brakeApplied[i] = this.brakeDemand[i] * this.brakeScale * (i > 1 && this.handbrake > 0.1 ? 1 : this.absLevel[i]);
    driveline.step(dt, engine, box, this.wheelSpin, this.roadTorque, this.effInertia, this.brakeApplied, clutch);
    this.brakes.heat(dt, this.brakeApplied, this.wheelSpin, this.speed * (1 - 0.3 * this.wake));
    for (let i = 0; i < 4; i++) this.wheelAngle[i] += this.wheelSpin[i] * dt;
    const w = this.wind, v = this.body.velocity, air = w.x || w.z ? Math.sqrt((v.x - w.x) ** 2 + v.y * v.y + (v.z - w.z) ** 2) : this.speed; // velocidad respecto al aire
    aeroForces(p.aero, air, this.draft * this.damage.drag, this.aero);
    this.aero.downFront -= 0.5 * AIR_DENSITY * air * air * (this.damage.lift + 0.14 * this.wake);
  }

  /** 6. Suma de fuerzas, ecuaciones de Newton-Euler y masas no suspendidas. */
  private integrate(dt: number): void {
    const { body, params: p, plane, moment, t0: r, t1: t } = this, { up, fwd, right } = body, a = this.aero;
    set(plane, 0, 0, 0); set(moment, 0, 0, 0);
    let lift = -(a.downFront + a.downRear), pitch = -a.downFront * this.armX[0] - a.downRear * this.armX[2];
    for (let i = 0; i < 4; i++) {
      const c = this.corners[i], F = this.force[i], vertical = dot(F, up);
      // contacto: lo que va en el plano del coche mueve el chasis; lo vertical pasa por la suspensión
      copy(r, this.hub[i]); addScaled(r, this.contacts[i].normal, -(this.axle(i).wheelRadius - Math.max(0, c.tyreDeflection)));
      addScaled(F, up, -vertical);
      addScaled(plane, F, 1); addScaled(moment, cross(t, r, F), 1);
      const s = c.force + c.linkForce;
      lift += s; pitch += s * this.armX[i];
      addScaled(moment, fwd, -s * this.armZ[i]);
      F.x = vertical - s; // se reutiliza para la rueda más abajo
    }
    const v = body.velocity, w0 = this.wind, ax0 = v.x - w0.x, az0 = v.z - w0.z, air = Math.sqrt(ax0 * ax0 + v.y * v.y + az0 * az0);
    if (air > 0.01) {
      const k = -a.drag / air;
      set(t, ax0 * k, v.y * k, az0 * k); addScaled(plane, t, 1);
      set(r, 0, 0, 0); addScaled(r, up, p.aero.dragHeight - p.cgHeight);
      addScaled(moment, cross(this.dir, r, t), 1);
      // el costado hace de vela: el viento cruzado empuja algo por delante del centro de gravedad, y el aire revuelto de otro coche zarandea
      const cross0 = w0.x * right.x + w0.z * right.z + this.eddy;
      if (cross0 !== 0) { const push = 0.5 * AIR_DENSITY * air * cross0 * SIDE_AREA; addScaled(plane, right, push); addScaled(moment, up, -push * SIDE_AHEAD); addScaled(moment, fwd, push * SIDE_ABOVE); }
    }
    const arc = this.arcade;
    if (arc && arc.hold > 0) { addScaled(plane, this.course, arc.lateral * (1 - arc.through) * p.mass); const v1 = Math.max(0.5, Math.sqrt(this.vx * this.vx + this.vy * this.vy)), k = -arc.scrub * (1 - arc.through) * p.mass / v1; addScaled(plane, fwd, this.vx * k); addScaled(plane, right, this.vy * k); }
    if (this.go > 0 && this.corners[2].load + this.corners[3].load > 0) addScaled(plane, fwd, this.go * GO.push[arc ? 1 : 0] * this.throttle * (1 - smoothstep(0.5, 1, this.goTime / GO.time)) * (1 - smoothstep(0.6, 1, this.vx / GO.speed)) * p.mass);
    if (arc) lift -= arc.press * p.mass * GRAVITY;
    const lateral = dot(plane, right) / p.mass;
    const yawAid = arc ? -arc.yaw * p.inertia.y - (arc.hold > 0 ? dot(moment, up) * arc.hold : 0) : -stabilityMoment(p, this.vx, this.vy, this.yawRight, lateral, this.tumbling ? 0 : this.assists.stability * (1 - this.stun), this.handbrake > 0.1) - slideMoment(p, this.vx, this.vy, this.yawRight, this.hold);
    body.computeAccel(plane, lift, dot(moment, fwd), dot(moment, up) + yawAid, dot(moment, right) + pitch, GRAVITY);
    const al = body.linearAccel, w = body.angularAccel;
    for (let i = 0; i < 4; i++) {
      const h = this.hub[i], net = this.force[i].x, ax = this.axle(i);
      const chassis = (al.x + w.y * h.z - w.z * h.y) * up.x + (al.y + w.z * h.x - w.x * h.z) * up.y + (al.z + w.x * h.y - w.y * h.x) * up.z;
      integrateCorner(ax, this.corners[i], net / ax.unsprungMass - GRAVITY * up.y - chassis, dt);
    }
    body.integrate(dt);
    if (this.tumbling) this.hull.solve(this, dt); else this.guardTilt();
    this.updateLocalVelocity();
  }

  private guardTilt(): void {
    const { body } = this, n = this.contacts[0].normal, tilt = dot(body.up, n);
    if (this.tripped > 0 && tilt < 0.94) { this.tumbling = true; return; }
    if (tilt >= MAX_TILT) return;
    // frena el vuelco sin tocar la guiñada
    const w = body.angular, spin = dot(w, n);
    set(w, n.x * spin, n.y * spin, n.z * spin);
    const u = this.t0; copy(u, body.up); addScaled(u, n, 0.02); normalize(u);
    const f = this.t1; copy(f, body.fwd); addScaled(f, u, -dot(f, u)); normalize(f);
    quatFromAxes(body.orientation, f, u, cross(this.dir, f, u)); body.refreshAxes();
  }

  private updateLocalVelocity(): void {
    const { velocity: v, fwd, up, right, angular } = this.body;
    this.vx = dot(v, fwd); this.vy = dot(v, right); this.yawRight = -dot(angular, up);
  }

}
