/** Aerodinámica: resistencia y carga por eje, proporcionales a v². */
import { AIR_DENSITY } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

export interface AeroForces { drag: number; downFront: number; downRear: number } // N

/** @param airspeed m/s  @param draft 1 = aire limpio, <1 = a rebufo */
export function aeroForces(p: VehicleParams['aero'], airspeed: number, draft: number, out: AeroForces): AeroForces {
  const q = 0.5 * AIR_DENSITY * airspeed * airspeed;
  out.drag = q * p.cdA * draft;
  out.downFront = q * p.clAFront;
  out.downRear = q * p.clARear;
  return out;
}
