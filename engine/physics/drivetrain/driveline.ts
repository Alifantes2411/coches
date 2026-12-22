/**
 * Resuelve en un solo paso el giro del motor y de las cuatro ruedas a través de embrague, cambio y diferenciales.
 *
 * El embrague y los bloqueos se tratan como restricciones de Coulomb: se calcula el par que igualaría las dos
 * velocidades al final del paso y se limita a lo que el disco puede transmitir. No hay muelles rígidos, así que
 * es estable a cualquier frecuencia y conserva la energía salvo la que se pierde por fricción real.
 */
import { clamp } from '../math/scalar.ts';
import type { DiffParams, VehicleParams } from '../types.ts';
import type { Engine } from './engine.ts';
import type { Gearbox } from './gearbox.ts';

const OPEN_FRICTION = 6; // N·m, rozamiento propio de un diferencial abierto

export class Driveline {
  clutchTorque = 0; // N·m en el eje de entrada
  readonly driveTorque = new Float64Array(4); // N·m en cada rueda
  private readonly inv = new Float64Array(4); // 1/I efectiva
  private readonly acc = new Float64Array(4); // aceleración libre, rad/s²
  private readonly s: number; // parte del par que va delante

  constructor(private readonly p: VehicleParams) { this.s = p.drive === 'FWD' ? 1 : p.drive === 'RWD' ? 0 : p.frontSplit; }

  /** Velocidad del eje de entrada del cambio con la relación dada (rad/s). */
  inputSpeed(omega: Float64Array, ratio: number): number {
    return ratio * (this.s * (omega[0] + omega[1]) + (1 - this.s) * (omega[2] + omega[3])) / 2;
  }

  /**
   * @param omega   giro de las ruedas; se actualiza (rad/s)
   * @param road    par que el suelo opone a cada rueda, R·Fx (N·m)
   * @param inertia inercia efectiva de cada rueda, con el término implícito del neumático (kg·m²)
   * @param brake   par de freno disponible por rueda (N·m, ≥ 0)
   * @param clutchCapacity par máximo del embrague en este instante (N·m)
   */
  step(dt: number, engine: Engine, gearbox: Gearbox, omega: Float64Array, road: Float64Array, inertia: Float64Array, brake: Float64Array, clutchCapacity: number): void {
    const { p, s, inv, acc, driveTorque: T } = this, ratio = gearbox.ratio, Ie = p.engine.inertia;
    for (let i = 0; i < 4; i++) {
      inv[i] = 1 / inertia[i];
      // el freno puede como mucho parar la rueda, nunca invertirla
      const stop = Math.min(brake[i], Math.abs(omega[i]) * inertia[i] / dt);
      acc[i] = (-road[i] - Math.sign(omega[i]) * stop) * inv[i];
      T[i] = 0;
    }
    let tc = 0;
    if (ratio !== 0 && clutchCapacity > 0) {
      const invF = (inv[0] + inv[1]) / 4, invR = (inv[2] + inv[3]) / 4;
      const invIn = ratio * ratio * p.gearbox.efficiency * (s * s * invF + (1 - s) * (1 - s) * invR);
      const accIn = ratio * (s * (acc[0] + acc[1]) + (1 - s) * (acc[2] + acc[3])) / 2;
      const gap = engine.speed - this.inputSpeed(omega, ratio);
      tc = clamp((gap / dt + engine.torque / Ie - accIn) / (1 / Ie + invIn), -clutchCapacity, clutchCapacity);
      this.distribute(dt, tc * ratio * p.gearbox.efficiency, omega);
    }
    this.clutchTorque = tc;
    engine.speed = Math.max(0, engine.speed + dt * (engine.torque - tc) / Ie);
    for (let i = 0; i < 4; i++) {
      const free = omega[i] + dt * (T[i] - road[i]) * inv[i], b = dt * brake[i] * inv[i];
      omega[i] = Math.abs(free) <= b ? 0 : free - Math.sign(free) * b;
    }
  }

  private distribute(dt: number, torque: number, omega: Float64Array): void {
    const { p, s, inv, acc } = this;
    let front = torque * s, rear = torque - front;
    if (p.drive === 'AWD') {
      const invF = (inv[0] + inv[1]) / 4, invR = (inv[2] + inv[3]) / 4;
      const gap = (omega[0] + omega[1] - omega[2] - omega[3]) / 2;
      const da = (acc[0] + acc[1] - acc[2] - acc[3]) / 2 + front * invF - rear * invR;
      const cap = capacity(p.centreDiff, torque), lock = clamp((gap / dt + da) / (invF + invR), -cap, cap);
      front -= lock; rear += lock;
    }
    if (s > 0) this.axle(dt, 0, front, p.frontDiff, omega);
    if (s < 1) this.axle(dt, 2, rear, p.rearDiff, omega);
  }

  /** Reparte el par de un eje. El bloqueo pasa par de la rueda rápida a la lenta. */
  private axle(dt: number, i: number, torque: number, d: DiffParams, omega: Float64Array): void {
    const { inv, acc, driveTorque: T } = this, half = torque / 2;
    const gap = (omega[i] - omega[i + 1]) / dt + acc[i] - acc[i + 1] + half * (inv[i] - inv[i + 1]);
    const cap = capacity(d, torque), lock = clamp(gap / (inv[i] + inv[i + 1]), -cap, cap);
    T[i] = half - lock; T[i + 1] = half + lock;
  }
}

function capacity(d: DiffParams, torque: number): number {
  if (d.type === 'open') return OPEN_FRICTION;
  if (d.type === 'locked') return 1e6;
  return d.preload + Math.abs(torque) * (torque > 0 ? d.powerLock : d.coastLock);
}
