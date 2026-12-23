/** Frenos: reparto entre ejes, calentamiento y pérdida de fuerza por temperatura. El límite de adherencia lo pone el neumático. */
import { smoothstep } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

const AMBIENT = 22; // °C

export class Brakes {
  readonly temp = new Float64Array(2).fill(AMBIENT); // °C, delante y detrás
  readonly fade = new Float64Array(2).fill(1); // fuerza que queda, 0..1

  constructor(private readonly p: VehicleParams['brakes']) {}

  reset(): void { this.temp.fill(AMBIENT); this.fade.fill(1); }

  /** Par que piden el pedal y el freno de mano en cada rueda (N·m). */
  demand(pedal: number, handbrake: number, out: Float64Array): void {
    const { p, fade } = this;
    out[0] = out[1] = pedal * p.torque * p.frontBias / 2 * fade[0];
    out[2] = out[3] = pedal * p.torque * (1 - p.frontBias) / 2 * fade[1] + handbrake * p.handbrake / 2;
  }

  /** El trabajo del freno calienta cada eje; el aire lo enfría más cuanto más rápido vas. */
  heat(dt: number, applied: Float64Array, spin: Float64Array, speed: number): void {
    const f = this.p.fade;
    for (let a = 0; a < 2; a++) {
      const watts = applied[a * 2] * Math.abs(spin[a * 2]) + applied[a * 2 + 1] * Math.abs(spin[a * 2 + 1]);
      this.temp[a] += dt * (watts - f.cooling[a] * (7 + 1.15 * speed) * (this.temp[a] - AMBIENT)) / f.heat[a];
      this.fade[a] = 1 - f.loss[a] * smoothstep(f.start[a], f.full[a], this.temp[a]);
    }
  }
}
