// Trazos: contornos y líneas dibujados en una vista del coche, y su distancia a un punto de la chapa.
import { curve } from './body.js';
export const FR = .85; // radio medio para pasar los ángulos de las vistas en abanico a metros
export const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const VIEW = {
  side: { uv: (x, y, z) => [x, y], ok: (x, y, z, n) => z > .35 && n[2] > .12 },
  top: { uv: (x, y, z) => [x, z], ok: (x, y, z, n) => y > .55 && n[1] > .12 },
  front: { uv: (x, y, z) => [z, y], ok: (x, y, z, n) => x > 1 && n[0] > .10 },
  rear: { uv: (x, y, z) => [z, y], ok: (x, y, z, n) => x < -.8 && n[0] < -.10 },
  fan: { uv: (x, y, z) => [Math.atan2(z, x - 1) * FR, y], ok: (x, y, z, n) => x > 1.1 && n[1] < .97 && n[1] > -.97 },
  fanR: { uv: (x, y, z) => [Math.atan2(z, -.95 - x) * FR, y], ok: (x, y, z, n) => x < -1.02 && n[1] < .97 && n[1] > -.97 },
};
export const isFan = v => v === 'fan' || v === 'fanR';

// ---------- contornos ----------
// [x, y] = punto por el que pasa la curva; [x, y, r] = esquina con radio r (0 = viva)
function spline(p) { if (p.length < 3) { const [a, b] = p, n = 6; return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }
  const N = p.length, q = [[2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], ...p, [2 * p[N - 1][0] - p[N - 2][0], 2 * p[N - 1][1] - p[N - 2][1]]], n = 12; const c = curve(q, false, n); return c.slice(n, c.length - n); }
export function outline(pts, closed = true) {
  const N = pts.length, C = []; pts.forEach((p, i) => { if (p.length > 2) C.push(i); }); const s2 = p => [p[0], p[1]];
  if (closed && !C.length) return curve(pts, true, 12);
  const segs = []; if (closed) for (let k = 0; k < C.length; k++) { const a = C[k], b = C[(k + 1) % C.length]; const L = [s2(pts[a])]; for (let i = (a + 1) % N; i !== b; i = (i + 1) % N) L.push(s2(pts[i])); L.push(s2(pts[b])); segs.push(spline(L)); }
  else { const K = [0, ...C.filter(i => i > 0 && i < N - 1), N - 1]; for (let k = 0; k < K.length - 1; k++) segs.push(spline(pts.slice(K[k], K[k + 1] + 1).map(s2))); }
  const joint = k => closed ? pts[C[k]] : null; const out = [], n = segs.length;
  const cut = (S, L, rev) => { const P = rev ? S.slice().reverse() : S; let d = 0; for (let i = 1; i < P.length; i++) { const e = hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d + e >= L) { const t = (L - d) / e, q = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; const R = [q, ...P.slice(i)]; return rev ? R.reverse() : R; } d += e; } return S; };
  const len = S => { let d = 0; for (let i = 1; i < S.length; i++) d += hyp(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]); return d; };
  const LL = segs.map(len), S2 = segs.map(s => s), arcs = [];
  for (let k = 0; k < n; k++) { // esquina entre el tramo k-1 y el k
    if (!closed && k === 0) { arcs.push([]); continue; } const a = segs[(k + n - 1) % n], b = segs[k], P = b[0], r = closed ? joint(k)[2] : pts[[0, ...C.filter(i => i > 0 && i < N - 1)][k]][2]; if (!r) { arcs.push([]); continue; }
    const far = (S, rev) => { const q = cut(S, Math.min(r * 1.2, len(S) * .4), rev); return rev ? q.at(-1) : q[0]; }; const A = far(a, true), B = far(b, false); const u = [A[0] - P[0], A[1] - P[1]], v = [B[0] - P[0], B[1] - P[1]], cs = (u[0] * v[0] + u[1] * v[1]) / (hyp(...u) * hyp(...v) || 1), th = Math.acos(clamp(cs, -1, 1));
    if (th > 3.1) { arcs.push([]); continue; } const L = Math.min(r / Math.tan(th / 2), LL[(k + n - 1) % n] * .46, LL[k] * .46), w = Math.sin(th / 2);
    S2[(k + n - 1) % n] = cut(S2[(k + n - 1) % n], L, true); S2[k] = cut(S2[k], L, false); const p0 = S2[(k + n - 1) % n].at(-1), p2 = S2[k][0], arc = []; for (let i = 1; i < 9; i++) { const t = i / 9, m = 1 - t, W = m * m + 2 * m * t * w + t * t; arc.push([0, 1].map(j => (m * m * p0[j] + 2 * m * t * w * P[j] + t * t * p2[j]) / W)); } arcs.push(arc);
  }
  for (let k = 0; k < n; k++) out.push(...arcs[k], ...(closed || k < n - 1 ? S2[k].slice(0, arcs[(k + 1) % n].length || k === n - 1 ? undefined : -1) : S2[k]));
  // quita puntos repetidos
  const R = []; for (const p of out) if (!R.length || hyp(p[0] - R.at(-1)[0], p[1] - R.at(-1)[1]) > 2e-5) R.push(p); if (closed && hyp(R[0][0] - R.at(-1)[0], R[0][1] - R.at(-1)[1]) < 2e-5) R.pop(); return R;
}
export const bbox = P => { let a = 9, b = 9, c = -9, d = -9; for (const q of P) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
/** Distancia a una línea: { d, s (0..1 a lo largo), side (+1 a la izquierda del sentido de avance), end } */
export function toLine(P, x, y) {
  let best = 1e9, bi = 0, bt = 0; for (let i = 0; i < P.length - 1; i++) { const ax = P[i][0], ay = P[i][1], ex = P[i + 1][0] - ax, ey = P[i + 1][1] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-12), 0, 1), dx = x - ax - ex * t, dy = y - ay - ey * t, d = dx * dx + dy * dy; if (d < best) { best = d; bi = i; bt = t; } }
  const a = P[bi], b = P[bi + 1], cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return { d: Math.sqrt(best), i: bi, t: bt, side: cr >= 0 ? 1 : -1, end: (bi === 0 && bt === 0) || (bi === P.length - 2 && bt === 1) };
}
export const toPoly = (P, x, y) => { let best = 1e9, ins = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const ax = P[a][0], ay = P[a][1], ex = P[b][0] - ax, ey = P[b][1] - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-12), 0, 1), dx = x - ax - ex * t, dy = y - ay - ey * t; best = Math.min(best, dx * dx + dy * dy); if ((ay > y) !== (P[b][1] > y) && x < ex * (y - ay) / ey + ax) ins = !ins; } return ins ? -Math.sqrt(best) : Math.sqrt(best); };
export const scaleFan = (view, pts) => isFan(view) ? pts.map(p => p.length > 2 ? [p[0] * FR, p[1], p[2]] : [p[0] * FR, p[1]]) : pts;


/** Igual que toLine/toPoly pero con una rejilla que recuerda qué tramos pueden ser los más cercanos a cada celda. */
export function indexed(P, closed) {
  const n = P.length, m = closed ? n : n - 1, C = .02, diag = C * 1.4143, cells = new Map(); const seg = i => { const a = P[i], b = P[(i + 1) % n]; return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; }, S = Array.from({ length: m }, (_, i) => seg(i)), L2 = S.map(q => q[2] * q[2] + q[3] * q[3] || 1e-12);
  const d2 = (i, x, y) => { const q = S[i], ax = x - q[0], ay = y - q[1]; let t = (ax * q[2] + ay * q[3]) / L2[i]; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = ax - q[2] * t, dy = ay - q[3] * t; return dx * dx + dy * dy; };
  const inside = (x, y) => { let r = false; for (let i = 0; i < m; i++) { const q = S[i], y2 = q[1] + q[3]; if ((q[1] > y) !== (y2 > y) && x < q[2] * (y - q[1]) / q[3] + q[0]) r = !r; } return r; };
  const cell = (x, y) => { const i = Math.floor(x / C), j = Math.floor(y / C), k = i * 65536 + j; let c = cells.get(k); if (c) return c; const cx = (i + .5) * C, cy = (j + .5) * C, D = S.map((_, q) => Math.sqrt(d2(q, cx, cy))), mn = Math.min(...D); c = { l: [], mn: mn - diag / 2, ins: closed && mn > diag / 2 ? inside(cx, cy) : null }; for (let q = 0; q < m; q++) if (D[q] <= mn + diag) c.l.push(q); cells.set(k, c); return c; };
  return { min: (x, y) => cell(x, y).mn,
    poly(x, y) { const c = cell(x, y); let b = 1e9; for (const i of c.l) { const d = d2(i, x, y); if (d < b) b = d; } b = Math.sqrt(b); return (c.ins ?? inside(x, y)) ? -b : b; },
    line(x, y) { const c = cell(x, y); let b = 1e9, bi = 0; for (const i of c.l) { const d = d2(i, x, y); if (d < b) { b = d; bi = i; } } const q = S[bi], t = clamp(((x - q[0]) * q[2] + (y - q[1]) * q[3]) / L2[bi], 0, 1); return { d: Math.sqrt(b), i: bi, t, side: q[2] * (y - q[1]) - q[3] * (x - q[0]) >= 0 ? 1 : -1, end: (bi === 0 && t === 0) || (bi === m - 1 && t === 1) }; } };
}
