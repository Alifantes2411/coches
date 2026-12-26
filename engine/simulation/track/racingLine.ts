/** Trazada ideal (mínima curvatura dentro del asfalto) y perfil de velocidad para un agarre dado. */
import { GRAVITY } from '../../physics/math/scalar.ts';
import { blur, wrap } from './centreline.ts';

export interface RacingLine { off: Float64Array; k: Float64Array } // m desde el eje (+ derecha), curvatura 1/m
interface Axis { N: number; ds: number; x: Float64Array; z: Float64Array; tx: Float64Array; tz: Float64Array }

export function racingLine(T: Axis, limit: number | ArrayLike<number>): RacingLine {
  const { N, x, z, tx, tz } = T, W = (i: number): number => wrap(i, N);
  const lim = typeof limit === 'number' ? new Float64Array(N).fill(limit) : limit;
  let o = new Float64Array(N);
  const px = (i: number): number => x[i] - tz[i] * o[i], pz = (i: number): number => z[i] + tx[i] * o[i];
  for (const step of [16, 8, 4, 2, 1]) for (let it = 0; it < 260; it++) for (let i = 0; i < N; i++) {
    const a = W(i - step), b = W(i + step), a2 = W(i - 2 * step), b2 = W(i + 2 * step);
    const gx = (4 * (px(a) + px(b)) - px(a2) - px(b2)) / 6, gz = (4 * (pz(a) + pz(b)) - pz(a2) - pz(b2)) / 6;
    const t = -tz[i] * (gx - x[i]) + tx[i] * (gz - z[i]);
    o[i] += (Math.max(-lim[i], Math.min(lim[i], t)) - o[i]) * 0.55;
  }
  o = blur(o, 3) as Float64Array<ArrayBuffer>;
  const k = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = W(i - 3), b = W(i + 3), ax = px(i) - px(a), az = pz(i) - pz(a), bx = px(b) - px(i), bz = pz(b) - pz(i);
    k[i] = 2 * (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) * Math.hypot(ax + bx, az + bz));
  }
  return { off: o, k: blur(k, 4) };
}

/** Velocidad máxima (m/s) en cada muestra: límite lateral y, hacia atrás, límite de frenada. `mu` y `brake` en g; `grip`: parte de ese agarre que hay en cada muestra (tierra, agua). */
export function speedProfile(T: { N: number; ds: number; grade: Float64Array; racing: RacingLine }, mu: number, brake: number, vmax = 60, grip?: ArrayLike<number>): Float64Array {
  const { N, ds, grade } = T, k = T.racing.k, v = new Float64Array(N);
  for (let i = 0; i < N; i++) v[i] = Math.min(vmax, Math.sqrt(mu * (grip ? grip[i] : 1) * GRAVITY / Math.max(1e-5, Math.abs(k[i]))));
  for (let round = 0; round < 2; round++) for (let i = N - 1; i >= 0; i--) {
    const n = (i + 1) % N, g = grip ? Math.min(grip[i], grip[n]) : 1, lat = v[n] ** 2 * Math.abs(k[n]) / (mu * g * GRAVITY);
    const a = brake * g * GRAVITY * Math.sqrt(Math.max(0.05, 1 - lat * lat)) + GRAVITY * grade[i];
    v[i] = Math.min(v[i], Math.sqrt(v[n] ** 2 + 2 * a * ds));
  }
  return v;
}
