/**
 * Eje de suspensión: dos esquinas independientes con muelle, amortiguador distinto en compresión y extensión,
 * tope progresivo y barra estabilizadora que las une. Convención: compresión positiva = rueda sube.
 */
import type { AxleParams } from '../types.ts';

export class CornerState {
  travel = 0; // m respecto a la posición estática (+ comprimida)
  velocity = 0; // m/s
  force = 0; // N, muelle + amortiguador + tope + barra sobre el chasis (hacia arriba)
  damper = 0; springForce = 0; barForce = 0; // N, desglose para telemetría
  linkForce = 0; // N, transferencia geométrica directa (centro de balanceo y anti)
  tyreDeflection = 0; load = 0; // m, N
  damperScale = 1; // 1 = amortiguador sano
}

/** Calcula las fuerzas del par de esquinas. `staticLoad` es la carga suspendida en reposo de cada una. */
export function solveAxle(a: AxleParams, left: CornerState, right: CornerState, staticLoad: number): void {
  const bar = a.antiRollBar * (left.travel - right.travel);
  corner(a, left, staticLoad, bar);
  corner(a, right, staticLoad, -bar);
}

function corner(a: AxleParams, c: CornerState, staticLoad: number, bar: number): void {
  c.springForce = Math.max(0, staticLoad + a.springRate * c.travel);
  c.damper = c.velocity * (c.velocity > 0 ? a.bump : a.rebound) * c.damperScale;
  c.barForce = bar;
  const into = c.travel - a.bumpTravel * 0.7; // el tope de goma empieza a trabajar al 70 % del recorrido
  const stop = into > 0 ? a.bumpStopRate * into * (1 + into / (a.bumpTravel * 0.3)) : 0;
  c.force = c.springForce + c.damper + bar + stop;
}

/** Transferencia que pasa por los brazos sin mover los muelles. `fy` y `fx` son fuerzas de la huella en ejes del coche. */
export function solveLinks(a: AxleParams, left: CornerState, right: CornerState, fxL: number, fxR: number, fyAxle: number, isFront: boolean): void {
  const jack = fyAxle * a.rollCentre / a.track, k = isFront ? -a.anti : a.anti;
  left.linkForce = jack + fxL * k;
  right.linkForce = -jack + fxR * k;
}

/** Integra el recorrido (Euler semiimplícito). `accel` es la aceleración vertical de la rueda relativa al chasis. */
export function integrateCorner(a: AxleParams, c: CornerState, accel: number, dt: number): void {
  c.velocity += accel * dt;
  c.travel += c.velocity * dt;
  if (c.travel < -a.droopTravel) { c.travel = -a.droopTravel; if (c.velocity < 0) c.velocity = 0; }
  const hard = a.bumpTravel * 1.25;
  if (c.travel > hard) { c.travel = hard; if (c.velocity > 0) c.velocity = 0; }
}
