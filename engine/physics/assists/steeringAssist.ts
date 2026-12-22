/**
 * Dirección para mando o teclado: convierte -1..1 en ángulo de rueda.
 * Limita el giro a lo que el neumático aprovecha, da peso con la velocidad y contravolantea en los derrapes.
 */
import { GRAVITY, clamp } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

export interface SteerState { angle: number }

export function steerLimit(p: VehicleParams, speed: number): number {
  const v = Math.max(3, Math.abs(speed));
  return Math.min(p.steering.lock, Math.atan(p.wheelbase * 1.05 * GRAVITY / (v * v)) + p.front.tyre.peakSlipAngle * 0.54);
}

/** @param vx,vy velocidad en ejes del coche (vy + derecha)  @param yawRight guiñada hacia la derecha (rad/s) */
export function assistSteering(p: VehicleParams, s: SteerState, stick: number, vx: number, vy: number, yawRight: number, dt: number): void {
  const beta = Math.abs(vx) > 3 ? Math.atan2(vy, Math.abs(vx)) : 0, peak = p.front.tyre.peakSlipAngle;
  let target = clamp(stick, -1, 1) * steerLimit(p, vx);
  const drift = Math.abs(beta) - 0.05;
  if (drift > 0 && vx > 5) target += Math.sign(beta) * Math.min(drift, 0.35) * 0.65;
  target = clamp(target, -p.steering.lock, p.steering.lock);
  if (vx > 6) { // nunca más ángulo del que da agarre
    const free = Math.atan2(vy + p.cgToFront * yawRight, vx), m = peak * 1.05;
    target = clamp(target, free - m, free + m);
  }
  const back = Math.abs(target) < Math.abs(s.angle) || target * s.angle < 0, catching = Math.abs(beta) > 0.10;
  const k = catching ? 37 : back ? 37 : 34, rate = (catching ? 3.4 : 1.8 + 2.6 / (1 + (vx / 12) ** 2)) * dt;
  s.angle += clamp((target - s.angle) * (1 - Math.exp(-dt * k)), -rate, rate);
}

/** Momento (N·m, + derecha) que frena solo el giro que sobra respecto a la trayectoria. En derrape largo deja hacer. */
export function stabilityMoment(p: VehicleParams, vx: number, vy: number, yawRight: number, lateralAccel: number, gain: number, handbrake: boolean): number {
  if (gain <= 0 || vx < 6) return 0;
  const beta = Math.atan2(vy, vx), blend = clamp((vx - 6) / 14, 0, 1);
  const calm = clamp(1 - (Math.abs(beta) - 0.12) / 0.12, 0, 1);
  // con el freno de mano no corrige: el conductor está buscando el derrape
  let m = -yawRight * (400 + 26 * vx) * (handbrake ? 0.3 : 1);
  if (!handbrake) m -= p.inertia.y * 6 * blend * calm * (yawRight - lateralAccel / vx);
  if (Math.abs(beta) > 0.5) m += Math.sign(beta) * 2600 * (Math.abs(beta) - 0.5);
  return m * gain;
}
