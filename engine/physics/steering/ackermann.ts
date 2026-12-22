/** Geometría de Ackermann: la rueda interior gira más. `angle` es el ángulo medio (rad, + derecha). */
export function wheelAngles(angle: number, wheelbase: number, track: number, ackermann: number, out: Float64Array): void {
  const t = Math.tan(angle);
  if (Math.abs(t) < 1e-5) { out[0] = out[1] = angle; return; }
  const radius = wheelbase / t; // radio con signo, + a la derecha
  const left = Math.atan(wheelbase / (radius + track / 2)), right = Math.atan(wheelbase / (radius - track / 2));
  out[0] = angle + (left - angle) * ackermann;
  out[1] = angle + (right - angle) * ackermann;
}
