// Carrocería: superficie implícita (siluetas lateral, en planta y frontal fundidas) -> malla lisa
// + un atlas de detalles (cristales, faros, juntas, molduras) proyectado desde 4 vistas.
import * as THREE from 'three';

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
export function makeField(spec) {
  const sdf = sdfGrid(curve(spec.profile, true, 18), -2.4, -0.1, 400, 145, 0.012, 2);
  const Wb = spec.halfWidth;
  // relieves: zonas dibujadas en una vista que salen (d>0) o se hunden (d<0)
  const F = (spec.feat || []).map(o => { const p = o.raw ? o.pts : curve(o.pts, true, 6); let a = 9, b = 9, c = -9, d = -9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } const m = (o.soft || .012) + .03, g = o.cell || .008; return { ...o, a: a - m, b: b - m, c: c + m, e: d + m, sd: sdfGrid(p, a - m - 3 * g, b - m - 3 * g, Math.ceil((c - a + 2 * m) / g) + 7, Math.ceil((d - b + 2 * m) / g) + 7, g), s: o.soft || .012 }; });
  return (x, y, z) => {
    const az = Math.abs(z), t = az / Wb;
    const near = y < .70 ? smooth(.34, .02, archD(spec, x, y)) * smooth(.70, .52, y) : 0; // junto a la rueda la esquina del paragolpes no se mete
    const s = sdf(x + spec.warp(x, y, t) * (1 - .55 * near), y + spec.crown(x, y, t) * t * t * (0.6 + 0.4 * t));
    let v = smax(s, (az - spec.width(x, y)) * 0.97, spec.round(x, y));
    if (v < .06 && v > -.06) for (const o of F) {
      let p, q; if (o.view === 'side') { if (az < .4) continue; p = x; q = y; } else if (o.view === 'front') { if (x < 1.25) continue; p = az; q = y; } else if (o.view === 'rear') { if (x > -.95) continue; p = az; q = y; } else { if (y < .6) continue; p = x; q = az; }
      if (p < o.a || p > o.c || q < o.b || q > o.e) continue; const d = o.sd(p, q); if (d < o.s) v -= o.d * smooth(o.s, -o.s, d);
    }
    return v;
  };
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

// refina la malla donde la curvatura es alta: parte las aristas cuyas normales difieren y proyecta el punto medio
function refine(m, f, cos, minL) {
  const P = m.P, N = m.N, mid = new Map(), key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
  const cut = (a, b) => {
    const k = key(a, b); let r = mid.get(k); if (r !== undefined) return r; const A = a * 3, B = b * 3;
    if (N[A] * N[B] + N[A + 1] * N[B + 1] + N[A + 2] * N[B + 2] > cos || Math.hypot(P[A] - P[B], P[A + 1] - P[B + 1], P[A + 2] - P[B + 2]) < minL) { mid.set(k, -1); return -1; }
    let x = (P[A] + P[B]) / 2, y = (P[A + 1] + P[B + 1]) / 2, z = (P[A + 2] + P[B + 2]) / 2, g; for (let i = 0; i < 2; i++) { g = m.grad(x, y, z); const d = f(x, y, z) / Math.max(.3, g[3]); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = m.grad(x, y, z);
    r = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]); mid.set(k, r); return r;
  };
  const T = []; for (let t = 0; t < m.T.length; t += 3) {
    let v = [m.T[t], m.T[t + 1], m.T[t + 2]], e = [cut(v[0], v[1]), cut(v[1], v[2]), cut(v[2], v[0])]; const n = (e[0] >= 0) + (e[1] >= 0) + (e[2] >= 0);
    if (!n) T.push(...v); else if (n === 3) T.push(v[0], e[0], e[2], e[0], v[1], e[1], e[2], e[1], v[2], e[0], e[1], e[2]);
    else { while (n === 1 ? e[0] < 0 : e[2] >= 0) { v = [v[1], v[2], v[0]]; e = [e[1], e[2], e[0]]; } if (n === 1) T.push(v[0], e[0], v[2], e[0], v[1], v[2]); else T.push(e[0], v[1], e[1], v[0], e[0], e[1], v[0], e[1], v[2]); }
  } m.T = T;
}
// distancia con signo a un polígono (negativa dentro)
function polyD(p, x, y) { let best = 1e9, ins = false; for (let a = 0, b = p.length - 1; a < p.length; b = a++) { const ax = p[a][0], ay = p[a][1], ex = p[b][0] - ax, ey = p[b][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-9))); best = Math.min(best, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if ((ay > y) !== (p[b][1] > y) && x < ex * (y - ay) / ey + ax) ins = !ins; } return ins ? -best : best; }

// ---------- atlas de detalles ----------
const S = 640, VW = 4.1, OX = 2.05, HV = 1.6, HZ = 0.9;
const AW = Math.round(VW * S), AH = Math.round((HV * 2 + HZ) * S);
const VIEWS = {
  side: { r: [0, 0, VW, HV], p: q => [q[0] + OX, HV - q[1]], d: [0, 0, 1] },
  top: { r: [0, HV, VW, HZ], p: q => [q[0] + OX, HV + q[2]], d: [0, 1, 0] },
  front: { r: [0, HV + HZ, HZ, HV], p: q => [q[2], HV * 2 + HZ - q[1]], d: [1, 0, 0] },
  rear: { r: [1, HV + HZ, HZ, HV], p: q => [1 + q[2], HV * 2 + HZ - q[1]], d: [-1, 0, 0] },
};

/** Punto del atlas que toca a una posición vista desde el lado `w`: costado, arriba, frente o zaga (4: fuera del atlas). */
export function atlasUV(w, x, y, z, o) { z = Math.abs(z); const [u, v] = w === 0 ? [x + OX, HV - y] : w === 1 ? [x + OX, HV + z] : w === 2 ? [z, HV * 2 + HZ - y] : w === 3 ? [1 + z, HV * 2 + HZ - y] : [0, 0]; o[0] = u * S / AW; o[1] = v * S / AH; }
/** Texturas del atlas: color y pintura, corte y rugosidad, y relieve. Una vez en la tarjeta, se sueltan los 60 MB de la memoria del juego. */
export function atlasMaps({ t1, t2, t3 }) {
  const tex = (d, f, aniso) => { const t = new THREE.DataTexture(d, AW, AH, f); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.onUpdate = () => { t.onUpdate = null; t.source.data = { data: null, width: AW, height: AH }; }; t.needsUpdate = true; return t; };
  const detail = tex(t1, THREE.RGBAFormat, 8), aux = tex(t2, THREE.RGBAFormat, 8), height = tex(t3, THREE.RedFormat, 4); detail.colorSpace = THREE.SRGBColorSpace; height.unpackAlignment = 1; return { detail, aux, height };
}
export function buildBody(spec) {
  const f = makeField(spec);
  const cell = spec.cell || 0.0195, zn = c => (Math.ceil(.955 / c)) * c; const m = meshField(f, [-2.12, 0.08, -zn(cell), 2.18, 1.62, zn(cell)], cell, true), mLow = meshField(f, [-2.12, 0.08, -zn(.046), 2.18, 1.62, zn(.046)], .046, true); refine(m, f, Math.cos(.045), .009); refine(m, f, Math.cos(.045), .009);
  const hit = (view, a, b) => {
    const P = { side: t => [a, b, 1 - t], top: t => [a, 1.75 - t, b], front: t => [2.25 - t, b, a], rear: t => [-2.2 + t, b, a], fan: t => [1.0 + Math.cos(a) * (1.4 - t), b, Math.sin(a) * (1.4 - t)], fanR: t => [-.95 - Math.cos(a) * (1.4 - t), b, Math.sin(a) * (1.4 - t)] }[view];
    const max = { side: 1, top: 1.6, front: 2.2, rear: 2.2, fan: 1.35, fanR: 1.35 }[view]; let pt = 0;
    for (let t = 0; t <= max; t += 0.012) {
      const q = P(t); if (f(q[0], q[1], q[2]) < 0) { let lo = pt, hi = t; for (let i = 0; i < 14; i++) { const md = (lo + hi) / 2, r = P(md); f(r[0], r[1], r[2]) < 0 ? hi = md : lo = md; } return P(hi); }
      pt = t;
    } return null;
  };
  const mk = () => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; return c.getContext('2d', { willReadFrequently: true }); };
  const C = mk(), Pm = mk(), X = mk(), Hm = mk(); Hm.fillStyle = '#808080'; Hm.fillRect(0, 0, AW, AH); const h8 = v => { const q = Math.max(0, Math.min(255, Math.round(128 + v * 1000 * 21))); return `rgb(${q},${q},${q})`; }; // altura: ±6 mm
  C.fillStyle = '#000'; C.fillRect(0, 0, AW, AH); Pm.fillStyle = 'rgb(255,0,0)'; Pm.fillRect(0, 0, AW, AH); X.fillStyle = 'rgb(0,80,0)'; X.fillRect(0, 0, AW, AH);
  const b255 = v => Math.round(255 * v);
  const rgb = (a, b, c) => `rgb(${b255(a)},${b255(b)},${b255(c)})`;
  // estilo: {color, paint, metal, rough, cut, glow, a}
  const styles = s => [[C, s.color || '#000'], [Pm, rgb(s.paint || 0, s.metal || 0, 0)], [X, rgb(s.cut || 0, s.rough ?? 0.5, s.glow || 0)], ...(s.h !== undefined ? [[Hm, h8(s.h)]] : [])];
  const project = (view, pts) => {
    const out = []; let last = null;
    for (const p of pts) { const h = hit(view, p[0], p[1]); if (h) { last = h; out.push(h); } }
    return out;
  };
  const covered = p => { for (let y = p[1] + .04; y < 1.0; y += .04) if (f(p[0], y, p[2]) < 0) return true; return false; }; // tapado por algo que tiene encima
  const visible = pts => Object.keys(VIEWS).filter(k => {
    const d = VIEWS[k].d; let mx = -1; for (const p of pts) { if (k === 'top' && covered(p)) continue; const g = m.grad(p[0], p[1], p[2]); mx = Math.max(mx, g[0] * d[0] + g[1] * d[1] + g[2] * d[2]); } return mx > 0.3;
  });
  const each = (views, fn) => {
    for (const k of views) for (const ctx of [C, Pm, X, Hm]) {
      const V = VIEWS[k]; ctx.save(); ctx.beginPath(); ctx.rect(V.r[0] * S, V.r[1] * S, V.r[2] * S, V.r[3] * S); ctx.clip(); fn(ctx, V); ctx.restore();
    }
  };
  const path = (ctx, V, pts, closed) => { ctx.beginPath(); pts.forEach((q, i) => { const [u, v] = V.p(q); i ? ctx.lineTo(u * S, v * S) : ctx.moveTo(u * S, v * S); }); if (closed) ctx.closePath(); };
  const D = {
    hit, f,
    // relleno: contorno dado en una vista, pintado en todas las que lo ven
    fill(view, pts, st, o = {}) {
      const q = project(view, o.raw ? pts : curve(pts, true, o.n || 8)); if (q.length < 3) return q;
      const ss = styles(st);
      each(o.only || visible(q), (ctx, V) => { const st1 = ss.find(s => s[0] === ctx); if (!st1) return; path(ctx, V, q, true); ctx.fillStyle = st1[1]; ctx.globalAlpha = st.a ?? 1; ctx.fill(); if (o.grow) { ctx.lineJoin = 'round'; ctx.lineWidth = o.grow * 2 * S; ctx.strokeStyle = ctx.fillStyle; ctx.stroke(); } });
      return q;
    },
    line(view, pts, w, st, o = {}) {
      const q = project(view, o.raw ? pts : curve(pts, !!o.closed, o.n || 10)); if (q.length < 2) return q;
      const ss = styles(st);
      each(o.only || visible(q), (ctx, V) => { const st1 = ss.find(s => s[0] === ctx); if (!st1) return; path(ctx, V, q, o.closed); ctx.lineCap = o.cap || 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w * S; ctx.strokeStyle = st1[1]; ctx.globalAlpha = st.a ?? 1; ctx.stroke(); });
      return q;
    },
    // junta entre paneles: sombra suave + ranura
    gap(view, pts, o = {}) {
      const q = project(view, curve(pts, !!o.closed, 12)); if (q.length < 2) return;
      each(o.only || visible(q), (ctx, V) => {
        path(ctx, V, q, o.closed); ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
        if (ctx === Pm) { for (const [w, a] of [[0.022, 0.10], [0.015, 0.20], [0.010, 0.38]]) { ctx.lineWidth = w * S; ctx.strokeStyle = `rgba(0,0,0,${a})`; ctx.stroke(); } }
        if (ctx === Hm) { for (const [w, h] of [[.0125, -.0009], [.0095, -.002], [.007, -.0036], [.005, -.0055]]) { ctx.lineWidth = w * S; ctx.strokeStyle = h8(h); ctx.stroke(); } return; }
        ctx.lineWidth = (o.w || 0.0044) * S; ctx.strokeStyle = ctx === C ? '#020202' : ctx === Pm ? 'rgb(8,0,0)' : 'rgb(0,230,0)'; ctx.stroke();
      });
    },
    // nervio o hendidura suave, solo relieve
    crease(view, pts, w, h, o = {}) { const q = project(view, curve(pts, !!o.closed, 12)); if (q.length < 2) return; each(o.only || visible(q), (ctx, V) => { if (ctx !== Hm) return; path(ctx, V, q, o.closed); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; for (let i = 1; i <= 8; i++) { ctx.lineWidth = w * (1.05 - i / 8) * S; ctx.strokeStyle = h8(h * Math.sin(i / 8 * Math.PI / 2)); ctx.stroke(); } }); },
    // dibujo libre en una vista (coordenadas en metros de esa vista)
    raw(view, fn) { each([view], (ctx, V) => { const o = V.p([0, 0, 0]); ctx.translate(o[0] * S, o[1] * S); if (view === 'top') ctx.scale(S, S); else ctx.scale(S, -S); fn(ctx === C ? 'c' : ctx === Pm ? 'p' : ctx === X ? 'x' : 'h', ctx); }); },
  };
  spec.draw(D);
  for (const A of spec.arch) { const q = [[A.x + A.rx, .05]]; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI; q.push([A.x + A.rx * Math.cos(a), A.y + A.ry * Math.sin(a)]); } q.push([A.x - A.rx, .05]); const V = VIEWS.side; for (const [ctx, col] of [[C, '#000'], [X, 'rgb(255,80,0)'], [Pm, '#000']]) { ctx.beginPath(); q.forEach((e, i) => { const [u, v] = V.p([e[0], e[1], 0]); i ? ctx.lineTo(u * S, v * S) : ctx.moveTo(u * S, v * S); }); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); } }

  const cd = C.getImageData(0, 0, AW, AH).data, pd = Pm.getImageData(0, 0, AW, AH).data, xd = X.getImageData(0, 0, AW, AH).data, hd = Hm.getImageData(0, 0, AW, AH).data;
  const t1 = new Uint8Array(AW * AH * 4), t2 = new Uint8Array(AW * AH * 4);
  for (let i = 0; i < t1.length; i += 4) { t1[i] = cd[i]; t1[i + 1] = cd[i + 1]; t1[i + 2] = cd[i + 2]; t1[i + 3] = pd[i]; t2[i] = xd[i]; t2[i + 1] = xd[i + 1]; t2[i + 2] = xd[i + 2]; t2[i + 3] = pd[i + 1]; }
  const t3 = new Uint8Array(AW * AH); for (let y = 1; y < AH - 1; y++) for (let x = 1; x < AW - 1; x++) { const i = y * AW + x, g = k => hd[k * 4]; t3[i] = (g(i) * 4 + (g(i - 1) + g(i + 1) + g(i - AW) + g(i + AW)) * 2 + g(i - AW - 1) + g(i - AW + 1) + g(i + AW - 1) + g(i + AW + 1)) / 16; }
  for (let y = 0; y < AH; y++) { t3[y * AW] = t3[y * AW + 1]; t3[y * AW + AW - 1] = 128; } t3.fill(128, 0, AW); t3.fill(128, (AH - 1) * AW);
  const maps = { t1, t2, t3 };
  const cutAt = (u, v) => { const x = Math.max(0, Math.min(AW - 1, Math.round(u * S))), y = Math.max(0, Math.min(AH - 1, Math.round(v * S))); return xd[(y * AW + x) * 4]; };

  // zonas que se pintan siempre desde una misma vista (rehundidos, faros, luneta) para que el dibujo no salte
  const zones = [...(spec.feat || []).filter(o => o.view !== 'top' && !o.nz).map(o => ({ view: o.view, pts: o.pts, to: o.view, g: (o.soft || .012) + .018, raw: o.raw })), ...(spec.zones || [])].map(o => { const pts = o.raw ? o.pts : curve(o.pts, true, 5), g = o.g ?? .02; return { ...o, pts, g, a: Math.min(...pts.map(p => p[0])) - g, c: Math.max(...pts.map(p => p[0])) + g, b: Math.min(...pts.map(p => p[1])) - g, e: Math.max(...pts.map(p => p[1])) + g }; });
  const zone = (x, y, az) => { for (const o of zones) { let p; if (o.view === 'side') { if (az < .45) continue; p = x; } else if (o.view === 'front') { if (x < 1.2) continue; p = az; } else if (o.view === 'rear') { if (x > -.95) continue; p = az; } else if (o.view === 'fan') { if (x < 1.2) continue; p = Math.atan2(az, x - 1); } else { if (x > -1.2) continue; p = Math.atan2(az, -.95 - x); } if (p < o.a || p > o.c || y < o.b || y > o.e) continue; if (polyD(o.pts, p, y) < o.g) return o.to; } return null; };
  // asignar vista a cada triángulo
  const names = ['side', 'top', 'front', 'rear'];
  const split = m => {
  const body = { p: [], n: [], u: [], i: [], map: new Map() }, glass = { ...body, p: [], n: [], u: [], i: [], map: new Map() }, lamp = { p: [], n: [], u: [], i: [], map: new Map() }, floor = { p: [], n: [], u: [], i: [], map: new Map() }, bucket = { p: [], n: [], u: [], i: [], map: new Map() };
  const add = (o, vi, vw) => {
    const key = vi * 5 + vw; let r = o.map.get(key); if (r !== undefined) return r;
    r = o.p.length / 3; o.map.set(key, r); const q = [m.P[vi * 3], m.P[vi * 3 + 1], m.P[vi * 3 + 2]]; o.p.push(...q); o.n.push(m.N[vi * 3], m.N[vi * 3 + 1], m.N[vi * 3 + 2]);
    if (vw < 4) { const V = VIEWS[names[vw]]; const [a, b] = V.p([q[0], q[1], Math.abs(q[2])]); o.u.push(a * S / AW, b * S / AH); } else o.u.push(0, 0); return r;
  };
  for (let t = 0; t < m.T.length; t += 3) {
    const v = [m.T[t], m.T[t + 1], m.T[t + 2]]; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (const a of v) { nx += m.N[a * 3]; ny += m.N[a * 3 + 1]; nz += m.N[a * 3 + 2]; cx += m.P[a * 3] / 3; cy += m.P[a * 3 + 1] / 3; cz += m.P[a * 3 + 2] / 3; }
    nx /= 3; ny /= 3; nz /= 3;
    if (ny < -0.72 && cy < 0.32) { if (archD(spec, cx, .3) < 0.02 && Math.abs(cz) > 0.45) continue; for (const a of v) floor.i.push(add(floor, a, 4)); continue; }
    const sc = [Math.abs(nz) * 1.1, ny, nx, -nx]; let vw = 0; for (let k = 1; k < 4; k++) if (sc[k] > sc[vw]) vw = k; const zt = ny < .93 && (Math.abs(cx) > .8 || cy < 1) ? zone(cx, cy, Math.abs(cz)) : null; if (zt === 'noTop') { sc[1] = -1; vw = 0; for (let k = 2; k < 4; k++) if (sc[k] > sc[vw]) vw = k; } else if (zt) vw = names.indexOf(zt);
    const V = VIEWS[names[vw]]; let mn = 255, mx = 0; const c0 = V.p([cx, cy, Math.abs(cz)]);
    for (const a of v) { const q = V.p([m.P[a * 3], m.P[a * 3 + 1], Math.abs(m.P[a * 3 + 2])]); for (const e of [1, 1.7]) { const k = cutAt(c0[0] + (q[0] - c0[0]) * e, c0[1] + (q[1] - c0[1]) * e); mn = Math.min(mn, k); mx = Math.max(mx, k); } } const k = cutAt(c0[0], c0[1]); mn = Math.min(mn, k); mx = Math.max(mx, k);
    if (cx > spec.lampX && cy > spec.lampY && cy < spec.lampTop && Math.abs(cz) > 0.16 && archD(spec, cx, cy) > 0.07) for (const a of v) bucket.i.push(add(bucket, a, vw));
    if (mx > 0 && archD(spec, cx, cy) > .02) { const o = cx > spec.lampX && cy < spec.lampTop ? lamp : cy > spec.beltY - .06 ? glass : null; if (o) for (const a of v) o.i.push(add(o, a, vw)); }
    if (mn < 250) for (const a of v) body.i.push(add(body, a, vw));
  }
  return { body, glass, lamp, floor, bucket }; };
  const HI = split(m), LO = split(mLow); if (globalThis.STATS) console.log(spec.id, 'carrocería', m.T.length / 3, 'lejos', mLow.T.length / 3);
  const geo = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; };
  return { body: geo(HI.body), glass: geo(HI.glass), lamp: geo(HI.lamp), floor: geo(HI.floor), bucket: geo(HI.bucket), low: { body: geo(LO.body), glass: geo(LO.glass) }, maps, hit, f, grad: m.grad };
}
