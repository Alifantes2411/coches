// Superficie base de la carrocería: siluetas lateral, en planta y frontal fundidas en un campo implícito.
// Sobre ella, forge.js corta las piezas y exterior.js añade retrovisores, tiradores, escape y llantas.
import { VIEW, outline, bbox, indexed, scaleFan } from './trazo.js';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;

export function curve(pts, closed = false, n = 10) {
  const out = []; const N = pts.length; const segs = closed ? N : N - 1;
  const g = i => closed ? pts[(i + N) % N] : pts[Math.min(N - 1, Math.max(0, i))];
  for (let i = 0; i < segs; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const c1 = p1[2] === 1, c2 = p2[2] === 1; // [x,y,1] = esquina viva
    const d = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1])) || 1e-4;
    const d1 = d(p0, p1), d2 = d(p1, p2), d3 = d(p2, p3);
    const m1 = [0, 1].map(k => c1 ? (p2[k] - p1[k]) : d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2));
    const m2 = [0, 1].map(k => c2 ? (p2[k] - p1[k]) : d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3));
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1[k] + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2[k]));
    }
  }
  if (!closed) out.push([pts[N - 1][0], pts[N - 1][1]]);
  return out;
}

// interpolación monótona de tablas [x, valor]
export function table(pts) {
  const n = pts.length, dx = [], s = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; s[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  m[0] = s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]);
  return x => {
    if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (x > pts[i + 1][0]) i++;
    const h = dx[i], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

function sdfGrid(poly, x0, y0, nx, ny, c, blur = 0) {
  const g = new Float32Array(nx * ny), N = poly.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = x0 + i * c, py = y0 + j * c; let best = 1e9, inside = false;
    for (let a = 0, b = N - 1; a < N; b = a++) {
      const ax = poly[a][0], ay = poly[a][1], bx = poly[b][0], by = poly[b][1];
      const ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9)));
      const qx = wx - ex * t, qy = wy - ey * t, d = qx * qx + qy * qy; if (d < best) best = d;
      if ((ay > py) !== (by > py) && px < (bx - ax) * (py - ay) / (by - ay) + ax) inside = !inside;
    }
    g[j * nx + i] = (inside ? -1 : 1) * Math.sqrt(best);
  }
  for (let q = 0; q < blur; q++) for (const st of [1, nx]) { const o = g.slice(); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; g[k] = (o[k - st] + 2 * o[k] + o[k + st]) / 4; } }
  const w = new Float32Array(4), v = new Float32Array(4);
  const bs = (t, o) => { const s = 1 - t; o[0] = s * s * s / 6; o[1] = (3 * t * t * t - 6 * t * t + 4) / 6; o[2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6; o[3] = t * t * t / 6; };
  return (x, y) => {
    let fx = (x - x0) / c, fy = (y - y0) / c;
    fx = Math.max(1, Math.min(nx - 3.001, fx)); fy = Math.max(1, Math.min(ny - 3.001, fy));
    const ix = fx | 0, iy = fy | 0; bs(fx - ix, w); bs(fy - iy, v);
    let r = 0; for (let b = 0; b < 4; b++) { const k = (iy - 1 + b) * nx + ix - 1; r += v[b] * (w[0] * g[k] + w[1] * g[k + 1] + w[2] * g[k + 2] + w[3] * g[k + 3]); }
    return r;
  };
}

const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * h * k / 6; };

// arcos de rueda: elipse propia para cada eje. >0 fuera, en metros aproximados
export const archD = (spec, x, y) => { let d = 9; for (const A of spec.arch) { const k = Math.hypot((x - A.x) / A.rx, (Math.max(y, A.y) - A.y) / A.ry); d = Math.min(d, (k - 1) * A.rx); } return d; };
// aristas: líneas dibujadas en una vista donde la chapa cambia de plano. `ridge`: lomo; `step`: escalón con el pie vivo; `brow`: escalón con el borde vivo.
// h: altura en metros; w: [ancho a la izquierda, a la derecha]; hold y fall: hasta dónde dura el escalón; fade: metros de principio y final en que se desvanece
const GATE = { side: (x, y, z) => z > .4, top: (x, y) => y > .6, front: x => x > 1.05, rear: x => x < -.9, fan: x => x > 1.12, fanR: x => x < -1.05 };
export function buildFold(o) {
  const P = outline(scaleFan(o.view, o.pts), !!o.closed), w = Array.isArray(o.w) ? o.w : [o.w, o.w], B = bbox(P), X = indexed(P, !!o.closed), k = o.kind || 'ridge', hold = o.hold ?? .3, fall = o.fall ?? .2, m = k === 'ridge' ? Math.max(...w) : Math.max(w[1] || 0, hold + fall), fade = o.fade || [.05, .05];
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const LEN = cum.at(-1), sq = v => v * v;
  const fl = o.flip ? -1 : 1, at = (u, v) => { if (o.closed) { const d = -X.poly(u, v); return [d, 1, false]; } const q = X.line(u, v), s = cum[q.i] + q.t * (cum[q.i + 1] - cum[q.i]); return [q.d * q.side * fl, Math.min(1, fade[0] ? s / fade[0] : 1, fade[1] ? (LEN - s) / fade[1] : 1), q.end]; };
  const lift = (u, v) => { if (u < B[0] - m || u > B[2] + m || v < B[1] - m || v > B[3] + m || (!o.closed && X.min(u, v) > m)) return 0; const [d, f0] = at(u, v); if (f0 <= 0) return 0; const f = f0 * f0 * (3 - 2 * f0); const tail = d > hold ? 1 - smooth(hold, hold + fall, d) : 1;
    if (k === 'ridge') { const t = Math.min(1, Math.abs(d) / (d >= 0 ? w[0] : w[1])); return o.h * f * sq(o.noCut ? 1 - t * t : 1 - t); } if (k === 'step') return d <= 0 ? 0 : o.h * f * (1 - sq(1 - Math.min(1, d / w[0]))) * tail; return d >= 0 ? o.h * f * tail : o.h * f * sq(1 - Math.min(1, -d / w[1])); };
  return { ...o, view: o.view, P, uv: VIEW[o.view].uv, gate: GATE[o.view], lift, sd: (u, v) => at(u, v)[0], inside: (u, v) => { if (u < B[0] - .05 || u > B[2] + .05 || v < B[1] - .05 || v > B[3] + .05) return false; const q = at(u, v); return !q[2] && q[1] > .02; } };
}
export function makeField(spec) {
  const sdf = sdfGrid(curve(spec.profile, true, 18), -2.4, -0.1, 400, 145, 0.012, 2);
  const Wb = spec.halfWidth;
  // relieves: zonas dibujadas en una vista que salen (d>0) o se hunden (d<0)
  const F = (spec.feat || []).map(o => { const p = o.raw ? o.pts : curve(o.pts, true, 6); let a = 9, b = 9, c = -9, d = -9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } const m = (o.soft || .012) + .03, g = o.cell || .008; return { ...o, a: a - m, b: b - m, c: c + m, e: d + m, sd: sdfGrid(p, a - m - 3 * g, b - m - 3 * g, Math.ceil((c - a + 2 * m) / g) + 7, Math.ceil((d - b + 2 * m) / g) + 7, g), s: o.soft || .012 }; });
  const folds = (spec.folds || []).map(buildFold);
  const field = (x, y, z) => {
    const az = Math.abs(z), t = az / Wb;
    const near = y < .70 ? smooth(.34, .02, archD(spec, x, y)) * smooth(.70, .52, y) : 0; // junto a la rueda la esquina del paragolpes no se mete
    const s = sdf(x + spec.warp(x, y, t) * (1 - .55 * near), y + spec.crown(x, y, t) * t * t * (0.6 + 0.4 * t));
    let v = smax(s, (az - spec.width(x, y)) * 0.97, spec.round(x, y));
    if (v < .06 && v > -.06) for (const o of F) {
      let p, q; if (o.view === 'side') { if (az < .4) continue; p = x; q = y; } else if (o.view === 'front') { if (x < 1.25) continue; p = az; q = y; } else if (o.view === 'rear') { if (x > -.95) continue; p = az; q = y; } else { if (y < .6) continue; p = x; q = az; }
      if (p < o.a || p > o.c || q < o.b || q > o.e) continue; const d = o.sd(p, q); if (d < o.s) v -= o.d * smooth(o.s, -o.s, d);
    }
    if (v < .09 && v > -.09) for (const o of folds) if (o.gate(x, y, az)) { const q = o.uv(x, y, az); v -= o.lift(q[0], q[1]); }
    return v;
  };
  field.folds = folds; return field;
}

// ---------- mallado (surface nets + proyección exacta a la superficie) ----------
export function meshField(f, b, c, sym = false, ge = .004) {
  const nx = Math.ceil((b[3] - b[0]) / c) + 1, ny = Math.ceil((b[4] - b[1]) / c) + 1, nz = Math.ceil((b[5] - b[2]) / c) + 1;
  const v = new Float32Array(nx * ny * nz), I = (i, j, k) => (k * ny + j) * nx + i;
  if (!sym) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[I(i, j, k)] = f(b[0] + i * c, b[1] + j * c, b[2] + k * c);
  else { // evalúa solo los bloques cercanos a la superficie y refleja la otra mitad
    const Q = 4, h = Math.ceil(nz / 2); if (Math.abs(b[2] + (nz - 1) * c / 2) > 1e-6) throw new Error('rejilla no simétrica');
    for (let K = 0; K < h; K += Q) for (let J = 0; J < ny; J += Q) for (let II = 0; II < nx; II += Q) {
      const m = f(b[0] + (II + 1.5) * c, b[1] + (J + 1.5) * c, b[2] + (K + 1.5) * c), far = Math.abs(m) > c * 6;
      for (let k = K; k < Math.min(h, K + Q); k++) for (let j = J; j < Math.min(ny, J + Q); j++) for (let i = II; i < Math.min(nx, II + Q); i++) { const r = far ? m : f(b[0] + i * c, b[1] + j * c, b[2] + k * c); v[I(i, j, k)] = r; v[I(i, j, nz - 1 - k)] = r; }
    }
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], Nn = [];
  const g = (x, y, z, e = ge) => { const a = f(x + e, y, z) - f(x - e, y, z), d = f(x, y + e, z) - f(x, y - e, z), h = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, d, h) || 1; return [a / l, d / l, h / l, l / (2 * e)]; };
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { cv[q] = v[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (cv[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    if (sym && k > (nz - 2) / 2) { const o = id[I(i, j, nz - 2 - k)]; if (o >= 0) { id[I(i, j, k)] = P.length / 3; P.push(P[o * 3], P[o * 3 + 1], -P[o * 3 + 2]); Nn.push(Nn[o * 3], Nn[o * 3 + 1], -Nn[o * 3 + 2]); continue; } }
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, d] of E) if ((m >> a & 1) !== (m >> d & 1)) {
      const t = cv[a] / (cv[a] - cv[d]);
      sx += (a & 1) + t * ((d & 1) - (a & 1)); sy += (a >> 1 & 1) + t * ((d >> 1 & 1) - (a >> 1 & 1)); sz += (a >> 2) + t * ((d >> 2) - (a >> 2)); n++;
    }
    let x = b[0] + (i + sx / n) * c, y = b[1] + (j + sy / n) * c, z = b[2] + (k + sz / n) * c, gr;
    for (let it = 0; it < 4; it++) { gr = g(x, y, z); const d = f(x, y, z) / Math.max(0.3, gr[3]); x -= gr[0] * d; y -= gr[1] * d; z -= gr[2] * d; }
    gr = g(x, y, z); id[I(i, j, k)] = P.length / 3; P.push(x, y, z); Nn.push(gr[0], gr[1], gr[2]);
  }
  const T = [];
  const quad = (a, d, e, h, fl) => { if (a < 0 || d < 0 || e < 0 || h < 0) return; fl ? T.push(a, d, e, a, e, h) : T.push(a, e, d, a, h, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[I(i, j, k)] < 0;
    if (s !== v[I(i + 1, j, k)] < 0) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], s);
    if (s !== v[I(i, j + 1, k)] < 0) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], s);
    if (s !== v[I(i, j, k + 1)] < 0) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], s);
  }
  return { P, N: Nn, T, grad: g };
}

/** Rayos contra la carrocería desde cada vista, y su normal. */
export function makeHit(f) {
  const grad = (x, y, z, e = .003) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
  const hit = (view, a, b) => {
    const P = { side: t => [a, b, 1 - t], top: t => [a, 1.75 - t, b], front: t => [2.25 - t, b, a], rear: t => [-2.2 + t, b, a], fan: t => [1.0 + Math.cos(a) * (1.4 - t), b, Math.sin(a) * (1.4 - t)], fanR: t => [-.95 - Math.cos(a) * (1.4 - t), b, Math.sin(a) * (1.4 - t)] }[view];
    const max = { side: 1, top: 1.6, front: 2.2, rear: 2.2, fan: 1.35, fanR: 1.35 }[view]; let pt = 0;
    for (let t = 0; t <= max; t += .012) { const q = P(t); if (f(q[0], q[1], q[2]) < 0) { let lo = pt, hi = t; for (let i = 0; i < 14; i++) { const md = (lo + hi) / 2, r = P(md); f(r[0], r[1], r[2]) < 0 ? hi = md : lo = md; } return P(hi); } pt = t; } return null;
  };
  return { f, hit, grad };
}
