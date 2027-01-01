/** Lo que da de sí un coche a cada velocidad, sin rodarlo: lo que aguanta de lado y lo que frena, contando el peso que se va de un lado a otro o de atrás adelante y lo que el aire lo levanta o lo aplasta. */
import { AIR_DENSITY, GRAVITY, smoothstep } from '../physics/math/scalar.ts';
import type { AxleParams, VehicleParams } from '../physics/types.ts';
import { puddle } from './weather.ts';

const warm = (a: AxleParams): number => { const t = a.tyre.thermal; return 1 - (1 - t.coldGrip) * ((66 + 20 * (a.tyre.heatGain - 1) - t.optimal) / t.range) ** 2; };
/** Fuerza que da una rueda (N) con esa carga. */
const force = (a: AxleParams, mu: number, load: number): number => load <= 0 ? 0 : mu * load * (1 - a.tyre.loadSensitivity * Math.min(2.5, Math.max(-0.9, load / a.tyre.nominalLoad - 1)));

/** Carga de cada eje (N) a `v` m/s. `heavy`: 1 en llano, menos en un cambio de rasante. */
function axles(p: VehicleParams, v: number, heavy: number): [number, number] {
  const W = p.mass * GRAVITY * heavy, q = 0.5 * AIR_DENSITY * v * v;
  return [W * (1 - p.cgToFront / p.wheelbase) + q * p.aero.clAFront, W * p.cgToFront / p.wheelbase + q * p.aero.clARear];
}

/** Aceleración lateral sostenida (g) a `v` m/s con las gomas en su punto. */
export function cornerLimit(p: VehicleParams, v: number, heavy = 1): number {
  const [F, R] = axles(p, v, heavy), f = p.front, r = p.rear, share = 1 - p.cgToFront / p.wheelbase, mF = p.mass * share, mR = p.mass - mF, wF = warm(f), wR = warm(r);
  const roll = (a: AxleParams): number => (a.springRate + 2 * a.antiRollBar) * a.track * a.track / 2, kF = roll(f), kR = roll(r), arm = p.cgHeight - (f.rollCentre * share + r.rollCentre * (1 - share));
  const drag = 0.5 * AIR_DENSITY * v * v * p.aero.cdA; let a = 1;
  for (let n = 0; n < 12; n++) {
    const M = p.mass * a * GRAVITY * arm, dF = M * kF / (kF + kR) / f.track + mF * a * GRAVITY * f.rollCentre / f.track, dR = M * kR / (kF + kR) / r.track + mR * a * GRAVITY * r.rollCentre / r.track;
    const side = (ax: AxleParams, load: number, d: number, w: number): number => { const k = Math.min(d, load / 2); return w * (force(ax, ax.tyre.muY, load / 2 + k) + force(ax, ax.tyre.muY, load / 2 - k)); };
    const cF = side(f, F, dF, wF), cR = side(r, R, dR, wR), push = drag + 0.07 * p.mass * a * GRAVITY; // lo que gasta en no perder velocidad
    const left = (c: number, x: number): number => Math.sqrt(Math.max(0.1, c * c - x * x)), sF = p.drive === 'FWD' ? 1 : p.drive === 'RWD' ? 0 : p.frontSplit;
    a += (Math.min(left(cF, push * sF) / (mF * GRAVITY), left(cR, push * (1 - sF)) / (mR * GRAVITY)) - a) * 0.6;
  }
  return a;
}

/** Frenada (g) a `v` m/s con ABS o con un pie que no bloquea. */
export function brakeLimit(p: VehicleParams, v: number, heavy = 1): number {
  const [F, R] = axles(p, v, heavy), f = p.front, r = p.rear, wF = warm(f), wR = warm(r), drag = 0.5 * AIR_DENSITY * v * v * p.aero.cdA; let a = 1;
  for (let n = 0; n < 12; n++) {
    const move = (p.mass * a * GRAVITY * p.cgHeight) / p.wheelbase, cF = 2 * force(f, f.tyre.muX, (F + move) / 2) * wF, cR = 2 * force(r, r.tyre.muX, Math.max(0, R - move) / 2) * wR;
    a += ((Math.min(cF, p.brakes.torque * p.brakes.frontBias / f.wheelRadius) + Math.min(cR, p.brakes.torque * (1 - p.brakes.frontBias) / r.wheelRadius) + drag) / (p.mass * GRAVITY) - a) * 0.6;
  }
  return a;
}

/** Lo mismo con la conducción arcade, donde el agarre de lado no depende de cómo se reparte el peso ni de lo calientes que van las gomas. */
export function arcadeCorner(p: VehicleParams, v: number, heavy = 1): number {
  const [F, R] = axles(p, v, heavy), one = (a: AxleParams, load: number): number => a.tyre.muY * (1 - a.tyre.loadSensitivity * Math.min(2.5, Math.max(-0.9, load / a.tyre.nominalLoad - 1)));
  return (one(p.front, F / 2) + one(p.rear, R / 2)) / 2 * Math.min(1.15, Math.max(0.7, (F + R) / (p.mass * GRAVITY)));
}

/** Velocidad en cada punto de la trazada de quien sabe lo que aguanta su coche a cada velocidad. `side` y `stop`: g que da de lado y frenando, de 0 a 90 m/s cada 2; `blurOver`: metros en los que un pico de la curva se redondea al pasar; `part`: cuánto suelta el freno al girar. */
export function ownProfile(T: { N: number; ds: number; grade: Float64Array; racing: { k: Float64Array } }, side: ArrayLike<number>, stop: ArrayLike<number>, over: number, part: number, vmax = 75, heavyK = 1, fast = 0, map?: ArrayLike<number>, pool?: { at: ArrayLike<number>; water: number; tread: number }): Float64Array {
  const wet = (i: number, v: number): number => (map ? map[i] : 1) * (pool ? 1 - pool.at[i] * (1 - floatOn(pool.water, v, pool.tread)) : 1);
  const { N, ds, grade } = T, K = T.racing.k, V = new Float64Array(N), C = new Float64Array(N), n0 = Math.round(over / ds), at = (L: ArrayLike<number>, v: number): number => { const x = Math.min(44.99, v / 2), i = Math.floor(x); return L[i] + (L[i + 1] - L[i]) * (x - i); };
  for (let i = 0; i < N; i++) { let a = 0, b = 0; for (let j = -n0; j <= n0; j++) { const w = 1 - Math.abs(j) / (n0 + 1); a += w * K[(i + j + N) % N]; b += w; } C[i] = Math.abs(a / b); }
  const H = new Float64Array(N); { const m = Math.max(1, Math.round(6 / ds)); for (let i = 0; i < N; i++) H[i] = (grade[(i + m) % N] - grade[(i - m + N) % N]) / (2 * m * ds); }
  for (let i = 0; i < N; i++) { let v = 30; for (let n = 0; n < 14; n++) { const h = Math.min(1.1, Math.max(0.5, 1 + heavyK * v * v * H[i] / GRAVITY)); v += (Math.min(vmax, Math.sqrt(at(side, v) * wet(i, v) * h * GRAVITY / Math.max(1e-5, C[i]))) - v) * 0.7; } V[i] = v; }
  for (let round = 0; round < 2; round++) for (let i = N - 1; i >= 0; i--) {
    const n = (i + 1) % N, v = V[n], h = Math.min(1.1, Math.max(0.5, 1 + heavyK * v * v * H[n] / GRAVITY)) * Math.min(wet(i, v), wet(n, v)), lat = Math.min(1, v * v * C[n] / (at(side, v) * h * GRAVITY));
    const pt = part + (1 - part) * fast * Math.min(1, Math.max(0, (v - 33) / 15)), a = at(stop, v) * h * GRAVITY * (Math.sqrt(Math.max(0.03, 1 - lat * lat)) * (1 - pt) + pt * Math.max(0.1, 1 - lat)) + GRAVITY * grade[i];
    V[i] = Math.min(V[i], Math.sqrt(Math.max(1, v * v + 2 * a * ds)));
  }
  return V;
}

/** Cuánto charco pisa en cada punto quien va por la trazada, 0..1, repartido en los metros que tarda en notarse. */
export function puddlesOn(T: { N: number; ds: number; x: Float64Array; z: Float64Array; tx: Float64Array; tz: Float64Array; racing: { off: Float64Array } }, over = 9): Float64Array {
  const { N, ds, x, z, tx, tz, racing: { off } } = T, one = new Float64Array(N), out = new Float64Array(N), n = Math.max(1, Math.round(over / ds));
  for (let i = 0; i < N; i++) { let q = 0; for (const d of [-0.75, 0.75]) { const o = off[i] + d; q += puddle(x[i] - tz[i] * o, z[i] + tx[i] * o) / 2; } one[i] = q; }
  for (let i = 0; i < N; i++) { let a = 0; for (let j = -n; j <= n; j++) a += one[(i + j + N) % N]; out[i] = a / (2 * n + 1); }
  return out;
}
/** Agarre que queda pisando `water` mm a `v` m/s con ese dibujo: la misma cuenta que hace la goma. */
export const floatOn = (water: number, v: number, tread: number): number => water > 0.01 ? 1 - 0.72 * Math.min(1, water / 1.8) * smoothstep(0.75, 1.45, v / (15 + 13 * tread) * Math.sqrt(water / 2)) : 1;
