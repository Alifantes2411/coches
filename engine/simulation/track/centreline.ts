/** Eje del circuito: vértices con radio → rectas y arcos → muestreo uniforme con transiciones suaves. */
import type { TrackData } from '../../data/schema.ts';

export const SAMPLE_STEP = 2; // m entre muestras
type P2 = [number, number];
export const wrap = (i: number, n: number): number => ((i % n) + n) % n;

/** Media móvil triangular sobre un anillo. */
export function blur(a: ArrayLike<number>, r: number): Float64Array {
  const n = a.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0, w = 0;
    for (let j = -r; j <= r; j++) { const q = 1 - Math.abs(j) / (r + 1); s += a[wrap(i + j, n)] * q; w += q; }
    o[i] = s / w;
  }
  return o;
}

function arcs(corners: TrackData['corners']): P2[] {
  const out: P2[] = [], n = corners.length;
  for (let i = 0; i < n; i++) {
    const a = corners[wrap(i - 1, n)], b = corners[i], c = corners[(i + 1) % n];
    let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const angle = Math.acos(ux * vx + uz * vz), t = Math.min(b[2] / Math.tan(angle / 2), lu * 0.48, lv * 0.48), radius = t * Math.tan(angle / 2);
    const mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), d = radius / Math.sin(angle / 2), cx = b[0] + mx / ml * d, cz = b[1] + mz / ml * d;
    const a0 = Math.atan2(b[1] + uz * t - cz, b[0] + ux * t - cx);
    let da = Math.atan2(b[1] + vz * t - cz, b[0] + vx * t - cx) - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    const m = Math.max(4, Math.ceil(Math.abs(da) * radius));
    for (let k = 0; k <= m; k++) out.push([cx + radius * Math.cos(a0 + da * k / m), cz + radius * Math.sin(a0 + da * k / m)]);
  }
  return out;
}

function resample(p: P2[], n: number): { points: P2[]; length: number } {
  const acc = [0];
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; acc.push(acc[i] + Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); }
  const length = acc[p.length], points: P2[] = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = length * i / n;
    while (acc[j + 1] < s) j++;
    const t = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = p[j], b = p[(j + 1) % p.length];
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { points, length };
}

/** Curva suave que pasa por todos los puntos (Catmull-Rom), para los trazados calcados. */
function through(p: P2[]): P2[] {
  const n = p.length, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(j => p[wrap(i + j, n)]);
    for (let s = 0; s < 8; s++) {
      const t = s / 8, q = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      out.push([q(0), q(1)]);
    }
  }
  return out;
}

export function buildCentreline(t: TrackData): { points: P2[]; length: number } {
  const raw = t.path ? through(t.path) : arcs(t.corners), n = Math.round(resample(raw, 1800).length / SAMPLE_STEP);
  let p = resample(raw, n).points;
  for (let it = 0; it < (t.path ? 12 : 90); it++) p = p.map((q, i) => { const a = p[wrap(i - 1, n)], b = p[(i + 1) % n]; return [q[0] * 0.5 + (a[0] + b[0]) * 0.25, q[1] * 0.5 + (a[1] + b[1]) * 0.25]; });
  const r = resample(p, n);
  let first = 0, best = Infinity;
  r.points.forEach((q, i) => { const d = Math.hypot(q[0] - t.start[0], q[1] - t.start[1]); if (d < best) { best = d; first = i; } });
  return { points: r.points.map((_, i) => r.points[(i + first) % n]), length: r.length };
}

export function buildElevation(profile: TrackData['elevation'], n: number): Float64Array {
  let e = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    let j = 0;
    while (profile[j + 1][0] < u) j++;
    const [a, b] = [profile[j], profile[j + 1]], t = (u - a[0]) / (b[0] - a[0]);
    e[i] = a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
  }
  for (let it = 0; it < 600; it++) {
    const f = new Float64Array(n);
    for (let i = 0; i < n; i++) f[i] = e[i] * 0.5 + (e[wrap(i - 1, n)] + e[(i + 1) % n]) * 0.25;
    e = f;
  }
  return e;
}
