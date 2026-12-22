// Trazado del autódromo: eje, desnivel, anchuras, trazada ideal y velocidades. Sin dependencias gráficas.
export const HALF = 6.2; // media anchura del asfalto (m)
const V = [ // [x, z, radio] vértices; el sentido de marcha es el del listado
  [520, 0, 62], [470, 250, 85], [610, 400, 52], [420, 560, 95], [215, 330, 46], [60, 400, 44], [20, 640, 78], [-300, 610, 120], [-400, 330, 60], [-230, 210, 40], [-560, 150, 48], [-600, 0, 70],
];
const E = [[0, 0], [0.13, 0], [0.20, 4], [0.29, 13], [0.36, 17], [0.44, 11], [0.52, 4], [0.60, 6.5], [0.68, 14], [0.75, 12.5], [0.82, 5], [0.90, 0.6], [0.95, 0], [1, 0]];
const ss = t => t * t * (3 - 2 * t);
export const DS = 2; // separación nominal de muestras

function build() {
  // rectas + arcos
  const raw = [], n = V.length;
  for (let i = 0; i < n; i++) {
    const a = V[(i + n - 1) % n], b = V[i], c = V[(i + 1) % n];
    let ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(ux * vx + uz * vz), T = Math.min(b[2] / Math.tan(ang / 2), lu * 0.48, lv * 0.48), R = T * Math.tan(ang / 2);
    const mx = ux + vx, mz = uz + vz, ml = Math.hypot(mx, mz), D = R / Math.sin(ang / 2), cx = b[0] + mx / ml * D, cz = b[1] + mz / ml * D;
    const p0 = [b[0] + ux * T, b[1] + uz * T], p1 = [b[0] + vx * T, b[1] + vz * T]; const a0 = Math.atan2(p0[1] - cz, p0[0] - cx); let da = Math.atan2(p1[1] - cz, p1[0] - cx) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const m = Math.max(4, Math.ceil(Math.abs(da) * R / 1)); for (let k = 0; k <= m; k++) raw.push([cx + R * Math.cos(a0 + da * k / m), cz + R * Math.sin(a0 + da * k / m)]);
  }
  const resample = (P, N) => { const L = [0]; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length]; L.push(L[i] + Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); } const tot = L[P.length], out = []; let j = 0; for (let i = 0; i < N; i++) { const s = tot * i / N; while (L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j] || 1), a = P[j], b = P[(j + 1) % P.length]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return [out, tot]; };
  let [P, len] = resample(raw, 1800); const N = Math.round(len / DS); [P, len] = resample(raw, N);
  // transiciones suaves (tipo clotoide)
  for (let it = 0; it < 90; it++) P = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; });
  [P, len] = resample(P, N);
  // origen en la recta principal (x = 120)
  let s0 = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.hypot(p[0] - 60, p[1]); if (d < bd) { bd = d; s0 = i; } }); P = P.map((_, i) => P[(i + s0) % N]);
  return { P, N, len };
}
export function makeTrack() {
  const { P, N, len } = build(), ds = len / N, W = i => (i % N + N) % N;
  const x = new Float64Array(N), y = new Float64Array(N), z = new Float64Array(N), tx = new Float64Array(N), tz = new Float64Array(N), k = new Float64Array(N), grade = new Float64Array(N);
  for (let i = 0; i < N; i++) { x[i] = P[i][0]; z[i] = P[i][1]; }
  for (let i = 0; i < N; i++) { const a = W(i - 1), b = W(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = W(i - 2), b = W(i + 2); k[i] = (tx[a] * tz[b] - tz[a] * tx[b]) / (4 * ds); } // + = giro a la derecha (hacia +z yendo a +x)
  let e = new Float64Array(N); for (let i = 0; i < N; i++) { const u = i / N; let j = 0; while (E[j + 1][0] < u) j++; const t = (u - E[j][0]) / (E[j + 1][0] - E[j][0]); e[i] = E[j][1] + (E[j + 1][1] - E[j][1]) * ss(t); }
  for (let it = 0; it < 600; it++) { const f = new Float64Array(N); for (let i = 0; i < N; i++) f[i] = e[i] * .5 + (e[W(i - 1)] + e[W(i + 1)]) * .25; e = f; } y.set(e);
  for (let i = 0; i < N; i++) grade[i] = (y[W(i + 1)] - y[W(i - 1)]) / (2 * ds);
  // anchura hasta las barreras: más escapatoria por fuera de las curvas
  const kS = blur(k, 25), kM = new Float64Array(N); for (let i = 0; i < N; i++) { let m = 0; for (let j = -10; j <= 40; j += 5) { const q = kS[W(i - j)]; if (Math.abs(q) > Math.abs(m)) m = q; } kM[i] = m; }
  const bL = new Float64Array(N), bR = new Float64Array(N);
  for (let i = 0; i < N; i++) { const q = kM[i], out = Math.min(1, Math.abs(q) / 0.012); bL[i] = 13 + (q > 0 ? out * 15 : out * 2); bR[i] = 13 + (q < 0 ? out * 15 : out * 2); if (Math.abs(q) > 0.03) { } }
  // junto a los boxes la barrera está más cerca
  const L1 = blur(bL, 30), R1 = blur(bR, 30); bL.set(L1); bR.set(R1);
  // separación con otros tramos: evita que los pasillos se pisen
  for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const B = s < 0 ? bL : bR; for (let j = 0; j < N; j += 4) { const di = Math.min(W(i - j), W(j - i)); if (di * ds < 120) continue; const dx = x[j] - x[i], dz = z[j] - z[i], lat = (-tz[i] * dx + tx[i] * dz) * s, d = Math.hypot(dx, dz); if (lat > 0 && d < 80) B[i] = Math.min(B[i], Math.max(9.5, d / 2 - 3)); } }
  bL.set(blur(bL, 8)); bR.set(blur(bR, 8));

  const T = { N, len, ds, x, y, z, tx, tz, k: blur(k, 3), grade, bL, bR, half: HALF };
  // índice espacial
  const cell = 20, H = new Map(); for (let i = 0; i < N; i++) { const c = Math.floor(x[i] / cell) + ',' + Math.floor(z[i] / cell); (H.get(c) || H.set(c, []).get(c)).push(i); }
  // proyecta un punto sobre el eje. hint = índice anterior
  T.project = (px, pz, hint = -1) => {
    let bi = -1, bd = 1e18; const test = i => { const d = (x[i] - px) ** 2 + (z[i] - pz) ** 2; if (d < bd) { bd = d; bi = i; } };
    if (hint >= 0) for (let j = -14; j <= 14; j++) test(W(hint + j));
    else { const cx = Math.floor(px / cell), cz = Math.floor(pz / cell); for (let r = 0; r < 60 && bi < 0; r++) for (let a = -r - 1; a <= r + 1; a++) for (let b = -r - 1; b <= r + 1; b++) { const q = H.get((cx + a) + ',' + (cz + b)); if (q) q.forEach(test); } }
    const dx = px - x[bi], dz = pz - z[bi], al = dx * tx[bi] + dz * tz[bi]; const f = Math.max(-1, Math.min(1, al / ds)), o = W(bi + (f >= 0 ? 1 : -1)), t = Math.abs(f);
    let nx = tx[bi] + (tx[o] - tx[bi]) * t, nz = tz[bi] + (tz[o] - tz[bi]) * t; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
    const cx = x[bi] + (x[o] - x[bi]) * t, cz = z[bi] + (z[o] - z[bi]) * t;
    return { i: bi, s: (bi + f + N) % N * ds, lat: -nz * (px - cx) + nx * (pz - cz), tx: nx, tz: nz, y: y[bi] + (y[o] - y[bi]) * t, grade: grade[bi] + (grade[o] - grade[bi]) * t, bL: bL[bi] + (bL[o] - bL[bi]) * t, bR: bR[bi] + (bR[o] - bR[bi]) * t };
  };
  T.at = (s, lat = 0) => { const f = ((s / ds) % N + N) % N, i = f | 0, o = W(i + 1), t = f - i, X = a => a[i] + (a[o] - a[i]) * t; const nx = X(tx), nz = X(tz); return { x: X(x) - nz * lat, y: X(y), z: X(z) + nx * lat, tx: nx, tz: nz, i }; };
  T.racing = racingLine(T);
  // zonas: pianos y grava
  T.kerb = new Uint8Array(N); T.gravel = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const q = T.k[i]; if (Math.abs(q) > 0.005) T.kerb[i] |= q > 0 ? 2 : 1; let o = 0; for (let j = -4; j <= 34; j += 2) { const g = T.k[W(i - j)]; if (Math.abs(g) > 0.0095) o = g; } if (o) T.gravel[i] = o > 0 ? 1 : 2; for (const j of [-12, -8, 0, 14, 20]) { const g = T.k[W(i - j)]; if (Math.abs(g) > 0.008) T.kerb[i] |= g > 0 ? 1 : 2; } }
  T.surface = p => { const a = Math.abs(p.lat), side = p.lat < 0 ? 1 : 2; if (a <= HALF) return 0; if (a <= HALF + 1.25 && T.kerb[p.i] & side) return 1; const B = side === 1 ? p.bL : p.bR; if (T.gravel[p.i] === side && a > HALF + 4 && a < B - 1.5) return 3; return 2; };
  return T;
}
export function blur(a, r) { const N = a.length, o = new Float64Array(N); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = 1 - Math.abs(j) / (r + 1); s += a[((i + j) % N + N) % N] * q; w += q; } o[i] = s / w; } return o; }

function racingLine(T) {
  const { N, x, z, tx, tz, ds } = T, W = i => (i % N + N) % N, lim = HALF - 1.15; let o = new Float64Array(N);
  // minimiza curvatura moviendo cada punto lateralmente
  const px = i => x[i] - tz[i] * o[i], pz = i => z[i] + tx[i] * o[i];
  for (const step of [16, 8, 4, 2, 1]) for (let it = 0; it < 260; it++) for (let i = 0; i < N; i += 1) {
    const a = W(i - step), b = W(i + step), a2 = W(i - 2 * step), b2 = W(i + 2 * step);
    // objetivo cúbico: (4(a+b) - (a2+b2)) / 6
    const gx = (4 * (px(a) + px(b)) - px(a2) - px(b2)) / 6, gz = (4 * (pz(a) + pz(b)) - pz(a2) - pz(b2)) / 6;
    const t = -tz[i] * (gx - x[i]) + tx[i] * (gz - z[i]); o[i] += (Math.max(-lim, Math.min(lim, t)) - o[i]) * 0.55;
  }
  o = blur(o, 3);
  const k = new Float64Array(N); for (let i = 0; i < N; i++) { const a = W(i - 3), b = W(i + 3), ax = px(i) - px(a), az = pz(i) - pz(a), bx = px(b) - px(i), bz = pz(b) - pz(i); k[i] = 2 * (ax * bz - az * bx) / (Math.hypot(ax, az) * Math.hypot(bx, bz) * Math.hypot(ax + bx, az + bz)); }
  return { off: o, k: blur(k, 4) };
}
// perfil de velocidad para un agarre dado
export function speedProfile(T, mu, brake, vmax = 60, accel = null) {
  const { N, ds } = T, k = T.racing.k, v = new Float64Array(N); for (let i = 0; i < N; i++) v[i] = Math.min(vmax, Math.sqrt(mu * 9.81 / Math.max(1e-5, Math.abs(k[i]))));
  for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { const n = (i + 1) % N, lat = v[n] ** 2 * Math.abs(k[n]) / (mu * 9.81), a = brake * 9.81 * Math.sqrt(Math.max(0.05, 1 - lat * lat)) + 9.81 * T.grade[i]; v[i] = Math.min(v[i], Math.sqrt(v[n] ** 2 + 2 * a * ds)); }
  return v;
}
