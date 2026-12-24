/**
 * Conducción arcade. No es la simulación con más ayudas: el rumbo y el giro los manda un controlador y las gomas solo ponen el
 * agarre que hay (firme, lluvia, compuesto, daños), el empuje, el humo y el sonido. Suspensión, motor, cambio y choques son los de siempre.
 *
 *  - Agarre: el coche sigue la curva que pide el volante, hasta el límite, sin subvirar ni trompear.
 *  - Derrape: se entra con un toque de freno de mano o girando mientras se frena; el volante abre o cierra la curva y el ángulo se sostiene solo.
 */
import { GRAVITY, approach, clamp, lerp, smoothstep } from '../math/scalar.ts';
import type { ArcadeParams, VehicleParams } from '../types.ts';

const FROM = 2.5, FULL = 6; // m/s: por debajo manda la simulación (maniobras, marcha atrás) y por encima el controlador
const MIN_DRIFT = 11; // m/s
const MAX_YAW = 24; // rad/s²
const MAX_SWING = 2.9; // rad/s con los que se cruza o se endereza
const TURN = 1.75; // rad/s, giro máximo del rumbo a poca velocidad
const DRIFT_GRIP = 1.2; // el derrape gira algo más que ir agarrado: por eso compensa en las curvas cerradas

export interface ArcadeInput { stick: number; angle: number | null; throttle: number; brake: number; handbrake: number }

/** Ángulo de rueda con el que se aprovecha todo el agarre a esa velocidad. `accel`: m/s² laterales disponibles. */
export function arcadeLimit(p: VehicleParams, speed: number, accel: number): number {
  const v = Math.max(3, Math.abs(speed));
  return Math.min(p.steering.lock, Math.atan(p.wheelbase * Math.min(accel / (v * v), TURN / v)));
}

export class Arcade {
  /** 0 agarrado .. 1 cruzado, y hacia qué lado va el morro (+ derecha). */
  drift = 0; side = 0;
  /** Cuánto manda el controlador ahora: velocidad, ruedas en el suelo y golpes recientes. */
  hold = 0;
  /** m/s² laterales que dan las gomas en este firme (filtrado). */
  accel = 12;
  loose = 0; // 0 asfalto .. 1 tierra
  footing = 1; // parte del peso apoyado, suavizada: un bache no quita el control, un salto sí
  press = 0; // g que lo devuelven al suelo cuando las ruedas se quedan en el aire
  through = 0.5; // parte de la fuerza que entra por las gomas
  delta = 0; // rad pedidos en la rueda
  // salidas del subpaso
  lateral = 0; yaw = 0; scrub = 0; // m/s² hacia la derecha del rumbo, rad/s² hacia la derecha, m/s² en contra de la marcha
  private wheel = 0; private rest = 0; private flick = 0; private thrown = 0; private spun = 0;

  constructor(readonly p: ArcadeParams) {}

  reset(): void { this.drift = this.side = this.delta = this.wheel = this.rest = this.flick = this.thrown = this.spun = this.lateral = this.yaw = this.scrub = 0; this.press = 0; this.footing = 1; }
  get active(): boolean { return this.side !== 0; }
  /** Un choque: por un momento el coche se mueve por el golpe y no por el volante. */
  jolt(speed: number): void { this.spun = Math.max(this.spun, clamp((speed - 1.5) / 7, 0, 1)); if (this.spun > 0.4) this.side = 0; }

  /** Una vez por tick: volante y entrada o salida del derrape. */
  steer(dt: number, car: VehicleParams, i: ArcadeInput, vx: number, vy: number): void {
    const a = this.p, limit = arcadeLimit(car, vx, this.accel), slide = -Math.atan2(vy, Math.max(1, vx));
    if (i.angle !== null) { this.delta = approach(this.delta, clamp(i.angle, -limit, limit), 4 * dt); this.wheel = limit > 0 ? this.delta / limit : 0; }
    else {
      const u = clamp(i.stick, -1, 1), back = Math.abs(u) < Math.abs(this.wheel) || u * this.wheel < 0;
      this.wheel = approach(this.wheel, u, (back ? 9 : 5.5) * a.steer * dt); this.delta = this.wheel * limit;
    }
    this.spun = Math.max(0, this.spun - dt * 1.8);
    const u = this.wheel, brakeTurn = 1.15 - 0.4 * a.ease, dir = Math.sign(u);
    const throwing = i.brake > 0.45 && Math.abs(u) > brakeTurn; // frenar girando solo cruza el coche si se mantiene: no vale un toque para corregir
    this.thrown = throwing ? this.thrown + dt : 0;
    if (vx < MIN_DRIFT * 0.7 || this.hold < 0.3) this.side = 0;
    else if (!this.side) {
      if (vx > MIN_DRIFT && i.angle === null && (i.handbrake > 0.3 && Math.abs(u) > 0.25 || this.thrown > 0.2)) { this.side = dir; this.rest = this.flick = 0; }
    } else {
      // contravolante sostenido: enlaza con el derrape contrario; volante recto: se endereza
      const along = u * this.side;
      const counter = along < -0.75 && i.throttle > 0.3, straight = slide * this.side < 0.2;
      this.flick = counter && straight ? this.flick + dt : 0; // cuenta desde que ya va recto: así corregir no es lo mismo que enlazar
      if (this.flick > 0.22) { this.side = dir; this.rest = this.flick = 0; }
      this.rest = along < 0.12 && !counter || straight && along < 0.5 && !this.flick && this.drift > 0.99 ? this.rest + dt * (along < -0.4 ? 1.6 : 1) : Math.max(0, this.rest - dt * 1.5);
      if (this.rest > 0.2 / a.recover || i.throttle < 0.05 && i.handbrake < 0.1 && this.rest > 0.1) this.side = 0;
    }
    this.drift = approach(this.drift, this.side ? 1 : 0, dt * (this.side ? 5 : 2.4 * a.recover));
  }

  /** Cada subpaso. `grip`: m/s² laterales de las gomas; `ground`: parte del peso apoyado, 1 = todo. */
  solve(dt: number, car: VehicleParams, vx: number, vy: number, yawRight: number, grip: number, ground: number, loose: number, throttle: number): void {
    const a = this.p, v = Math.sqrt(vx * vx + vy * vy);
    this.footing += (clamp(ground, 0, 1.6) - this.footing) * Math.min(1, dt * (ground > this.footing ? 12 : 3.5));
    this.press = vx > FULL ? 1.3 * clamp(1 - ground / 0.6, 0, 1) : 0;
    this.accel += (Math.max(3, grip * clamp(this.footing, 0.7, 1.15)) - this.accel) * Math.min(1, dt * 6); this.loose += (loose - this.loose) * Math.min(1, dt * 5);
    this.hold = smoothstep(FROM, FULL, vx) * (0.3 + 0.7 * smoothstep(0.1, 0.5, this.footing)) * (1 - 0.5 * this.spun);
    if (this.hold <= 0) { this.lateral = this.yaw = this.scrub = 0; return; }
    const most = Math.min(this.accel, TURN * v), slide = -Math.atan2(vy, Math.max(0.5, vx)), u = this.wheel, D = this.drift;
    // agarrado: el rumbo que pide el volante; el morro entra unos grados hacia la curva, más en tierra
    const lead = u * (0.035 + 0.13 * this.loose) * Math.min(1, v / 20);
    let turn = clamp(v * v * Math.tan(this.delta) / car.wheelbase, -most, most), nose = lead;
    if (D > 0) {
      const s = this.side || Math.sign(slide) || 1, w = clamp(u * s, -1, 1);
      turn = lerp(turn, s * most * DRIFT_GRIP * clamp(0.34 + 0.74 * w, -0.45, 1), this.side ? D : 0);
      nose = lerp(lead, s * a.angle * clamp(0.5 + 0.5 * w, 0.1, 1) * (0.78 + 0.22 * throttle), this.side ? D : 0);
    }
    // al enderezar, el rumbo va hacia donde mira el morro: se sale de la curva por donde apunta el coche
    turn += (slide - nose) * v * 2.2 * (this.side ? 0 : 1);
    this.lateral = clamp(turn, -most * DRIFT_GRIP, most * DRIFT_GRIP) * this.hold;
    const swing = clamp((nose - slide) * lerp(7, 4.6, this.side ? D : 0) * a.steer, -MAX_SWING, MAX_SWING);
    this.yaw = clamp((this.lateral / Math.max(v, 3) + swing - yawRight) * 15, -MAX_YAW, MAX_YAW) * this.hold;
    this.scrub = this.hold * Math.min(1, D) * 2.4 * Math.abs(Math.sin(slide)) * (1.35 - 0.35 * throttle);
  }

  /** Parte de g que se pide de lado, para el balanceo y las pruebas. */
  get load(): number { return this.lateral / GRAVITY; }
}
