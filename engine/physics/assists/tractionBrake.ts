/** ABS y control de tracción: solo modulan mando y freno a partir del deslizamiento medido. */
import { approach, clamp } from '../math/scalar.ts';
import type { Tyre } from '../tyres/tyre.ts';

/** Devuelve el factor (0..1) con el que el ABS deja pasar el freno en una rueda. */
export function absFactor(prev: number, tyre: Tyre, speed: number, dt: number): number {
  if (speed < 2) return 1;
  const p = tyre.p, lateral = Math.min(1, Math.abs(Math.tan(tyre.slipAngle)) / Math.tan(p.peakSlipAngle));
  // en apoyo permite menos deslizamiento longitudinal para que quede goma con la que girar
  const limit = p.peakSlipRatio * 1.05 * Math.max(0.42, Math.sqrt(1 - 0.85 * lateral * lateral));
  const target = -tyre.slipRatio > limit ? 0.12 : 1;
  return approach(prev, target, dt * (target < prev ? 26 : 9));
}

/** Factor de gas (0..1) según la rueda motriz que más patina. */
export function tractionFactor(prev: number, slip: number, speed: number, dt: number): number {
  const target = clamp(1 - (slip - 1.12) * 1.1, 0.1, 1);
  return approach(prev, target, dt * (target < prev ? 14 : 4) * clamp(0.4 + speed / 10, 0.4, 1));
}
