/** Utilidades escalares puras. Sin estado ni asignaciones de memoria. */
export const GRAVITY = 9.81; // m/s²
export const AIR_DENSITY = 1.2; // kg/m³
export const RAD_TO_RPM = 30 / Math.PI;
export const RPM_TO_RAD = Math.PI / 30;
export const DEG = Math.PI / 180;

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Factor de un filtro de primer orden independiente del paso: 1 - e^(-dt/τ). */
export const lowPass = (dt: number, tau: number): number => 1 - Math.exp(-dt / tau);
/** Acerca `v` a `target` como mucho `step`. */
export const approach = (v: number, target: number, step: number): number => v + clamp(target - v, -step, step);
