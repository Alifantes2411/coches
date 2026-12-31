/**
 * Dirección para mando o teclado: convierte -1..1 en ángulo de rueda.
 * Limita el giro a lo que el neumático aprovecha, da peso con la velocidad y contravolantea en los derrapes.
 */
import { GRAVITY, clamp } from '../math/scalar.ts';
import type { VehicleParams } from '../types.ts';

const WEIGHT = { fast: 0.36, slow: 4.2, speed: 10 }; // rad/s a fondo, rad/s que se suman en parado, m/s a los que se quedan en la mitad

export interface SteerState { angle: number }

export function steerLimit(p: VehicleParams, speed: number): number {
  const v = Math.max(3, Math.abs(speed));
  return Math.min(p.steering.lock, Math.atan(p.wheelbase * 1.05 * GRAVITY / (v * v)) + p.front.tyre.peakSlipAngle * 0.54);
}

/** @param help 1 .. 0: cuánto contravolantea solo; tras un golpe, casi nada.
 *  @param free1 0 .. 1: cuánto se deja pasar de lo que aguantan las gomas de delante, para quien quita esa ayuda.
 *  @param vx,vy velocidad en ejes del coche (vy + derecha)  @param yawRight guiñada hacia la derecha (rad/s) */
export function assistSteering(p: VehicleParams, s: SteerState, stick: number, vx: number, vy: number, yawRight: number, dt: number, help = 1, free1 = 0): void {
  const beta = Math.abs(vx) > 3 ? Math.atan2(vy, Math.abs(vx)) : 0, peak = p.front.tyre.peakSlipAngle;
  let target = clamp(stick, -1, 1) * steerLimit(p, vx);
  const drift = Math.abs(beta) - 0.05;
  if (drift > 0 && vx > 5) target += Math.sign(beta) * Math.min(drift, 0.35) * 0.40 * help;
  target = clamp(target, -p.steering.lock, p.steering.lock);
  if (vx > 6) { // nunca más ángulo del que da agarre, y afloja si el coche ya gira más deprisa de lo que las gomas van a sostener
    const spin = target * yawRight > 0 ? clamp(Math.abs(yawRight) * vx / (p.front.tyre.muY * GRAVITY) - 0.85, 0, 1) : 0;
    const free = Math.atan2(vy + p.cgToFront * yawRight, vx), m = peak * (0.98 - 0.45 * spin * (1 - free1)) * (1 + 1.5 * free1);
    target = clamp(target, free - m, free + m);
  }
  const back = Math.abs(target) < Math.abs(s.angle) || target * s.angle < 0, catching = Math.abs(beta) > 0.10;
  // el volante pesa más cuanto más deprisa se va: meterlo del todo cuesta unas décimas; soltarlo y contravolantear es más rápido
  const weight = WEIGHT.fast + WEIGHT.slow / (1 + (vx / WEIGHT.speed) ** 2), rate = (catching ? 3.4 : weight * (back ? 1.9 : 1)) * dt;
  s.angle += clamp((target - s.angle) * (1 - Math.exp(-dt * 26)), -rate, rate);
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

const SLIDE = { from: 0.055, stiff: 34, damp: 5.5, most: 7 }; // rad de deriva que se dejan, rad/s² por rad de más, rad/s² por rad/s de giro que sobra, y tope en rad/s²

/** Control de estabilidad de verdad: cuando la trasera se va, frena una rueda y devuelve el morro a la trayectoria (N·m, + derecha). Un trompo se evita al empezar: con el coche ya cruzado del todo no hace milagros.
 *  @param gain 1 con ESP; sin él, lo poco que ayuda un conductor que contravolantea por instinto */
export function slideMoment(p: VehicleParams, vx: number, vy: number, yawRight: number, gain: number): number {
  if (gain <= 0 || vx < 4) return 0;
  const beta = Math.atan2(vy, vx), over = Math.abs(beta) - SLIDE.from; if (over <= 0) return 0;
  const s = Math.sign(beta), away = Math.max(0, -s * yawRight), late = clamp(1 - (Math.abs(beta) - 0.6) / 0.4, 0, 1); // cruzarse a la derecha es girar a la izquierda
  return s * p.inertia.y * Math.min(SLIDE.most, over * SLIDE.stiff + away * SLIDE.damp * Math.min(1, over / 0.05)) * clamp((vx - 4) / 6, 0, 1) * late * gain;
}
/** Con ESP, el gas que deja la centralita con el coche cruzándose. */
export const slideCut = (vx: number, vy: number): number => vx < 5 ? 1 : 1 - 0.85 * clamp((Math.abs(Math.atan2(vy, vx)) - 0.08) / 0.12, 0, 1);
