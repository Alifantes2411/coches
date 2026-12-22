/** Contrato con el mando, teclado o volante. Rellena `out` con valores ya normalizados. */
import type { DriverInput } from '../physics/types.ts';
export interface InputAdapter { read(dt: number, out: DriverInput): void }
export const nullInput: InputAdapter = { read(_dt, out) { out.throttle = out.brake = out.steer = out.handbrake = out.clutch = 0; } };
