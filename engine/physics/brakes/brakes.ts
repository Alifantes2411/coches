/** Frenos: reparte el par pedido entre ejes. El límite de adherencia lo pone el neumático, no este módulo. */
import type { VehicleParams } from '../types.ts';

export function brakeTorques(p: VehicleParams['brakes'], pedal: number, handbrake: number, out: Float64Array): void {
  const f = pedal * p.torque * p.frontBias / 2, r = pedal * p.torque * (1 - p.frontBias) / 2 + handbrake * p.handbrake / 2;
  out[0] = out[1] = f;
  out[2] = out[3] = r;
}
