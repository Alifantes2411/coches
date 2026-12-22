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

function sdfGrid(poly, x0, y0, nx, ny, c) {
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

export function makeField(spec) {
  const sdf = sdfGrid(curve(spec.profile, true, 10), -2.5, -0.2, 340, 135, 0.015);
  const Wb = spec.halfWidth;
  return (x, y, z) => {
    const az = Math.abs(z), t = az / Wb;
    const s = sdf(x + spec.warp(x, y, t), y + spec.crown(x, y) * t * t * (0.6 + 0.4 * t));
    return smax(s, (az - spec.width(x, y)) * 0.97, spec.round(x, y));
  };
}

// ---------- mallado (surface nets + proyección exacta a la superficie) ----------
export function meshField(f, b, c) {
  const nx = Math.ceil((b[3] - b[0]) / c) + 1, ny = Math.ceil((b[4] - b[1]) / c) + 1, nz = Math.ceil((b[5] - b[2]) / c) + 1;
  const v = new Float32Array(nx * ny * nz), I = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[I(i, j, k)] = f(b[0] + i * c, b[1] + j * c, b[2] + k * c);
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], Nn = [];
  const g = (x, y, z, e = 0.004) => { const a = f(x + e, y, z) - f(x - e, y, z), d = f(x, y + e, z) - f(x, y - e, z), h = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, d, h) || 1; return [a / l, d / l, h / l, l / (2 * e)]; };
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { cv[q] = v[I(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (cv[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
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

// ---------- atlas de detalles ----------
const S = 640, VW = 4.1, OX = 2.05, HV = 1.6, HZ = 0.9;
const AW = Math.round(VW * S), AH = Math.round((HV * 2 + HZ) * S);
const VIEWS = {
  side: { r: [0, 0, VW, HV], p: q => [q[0] + OX, HV - q[1]], d: [0, 0, 1] },
  top: { r: [0, HV, VW, HZ], p: q => [q[0] + OX, HV + q[2]], d: [0, 1, 0] },
  front: { r: [0, HV + HZ, HZ, HV], p: q => [q[2], HV * 2 + HZ - q[1]], d: [1, 0, 0] },
  rear: { r: [1, HV + HZ, HZ, HV], p: q => [1 + q[2], HV * 2 + HZ - q[1]], d: [-1, 0, 0] },
};

export function buildBody(spec) {
  const f = makeField(spec);
  const m = meshField(f, [-2.12, 0.08, -0.96, 2.18, 1.62, 0.96], spec.cell || 0.022);
  const hit = (view, a, b) => {
    const P = { side: t => [a, b, 1 - t], top: t => [a, 1.75 - t, b], front: t => [2.25 - t, b, a], rear: t => [-2.2 + t, b, a] }[view];
    const max = { side: 1, top: 1.6, front: 2.2, rear: 2.2 }[view]; let pt = 0;
    for (let t = 0; t <= max; t += 0.012) {
      const q = P(t); if (f(q[0], q[1], q[2]) < 0) { let lo = pt, hi = t; for (let i = 0; i < 14; i++) { const md = (lo + hi) / 2, r = P(md); f(r[0], r[1], r[2]) < 0 ? hi = md : lo = md; } return P(hi); }
      pt = t;
    } return null;
  };
  const mk = () => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; return c.getContext('2d', { willReadFrequently: true }); };
  const C = mk(), Pm = mk(), X = mk();
  C.fillStyle = '#000'; C.fillRect(0, 0, AW, AH); Pm.fillStyle = 'rgb(255,0,0)'; Pm.fillRect(0, 0, AW, AH); X.fillStyle = 'rgb(0,80,0)'; X.fillRect(0, 0, AW, AH);
  const b255 = v => Math.round(255 * v);
  const rgb = (a, b, c) => `rgb(${b255(a)},${b255(b)},${b255(c)})`;
  // estilo: {color, paint, metal, rough, cut, glow, a}
  const styles = s => [[C, s.color || '#000'], [Pm, rgb(s.paint || 0, s.metal || 0, 0)], [X, rgb(s.cut || 0, s.rough ?? 0.5, s.glow || 0)]];
  const project = (view, pts) => {
    const out = []; let last = null;
    for (const p of pts) { const h = hit(view, p[0], p[1]); if (h) { last = h; out.push(h); } }
    return out;
  };
  const visible = pts => Object.keys(VIEWS).filter(k => {
    const d = VIEWS[k].d; let mx = -1; for (const p of pts) { const g = m.grad(p[0], p[1], p[2]); mx = Math.max(mx, g[0] * d[0] + g[1] * d[1] + g[2] * d[2]); } return mx > 0.3;
  });
  const each = (views, fn) => {
    for (const k of views) for (const ctx of [C, Pm, X]) {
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
      each(o.only || visible(q), (ctx, V) => { path(ctx, V, q, true); ctx.fillStyle = ss.find(s => s[0] === ctx)[1]; ctx.globalAlpha = st.a ?? 1; ctx.fill(); if (o.grow) { ctx.lineJoin = 'round'; ctx.lineWidth = o.grow * 2 * S; ctx.strokeStyle = ctx.fillStyle; ctx.stroke(); } });
      return q;
    },
    line(view, pts, w, st, o = {}) {
      const q = project(view, o.raw ? pts : curve(pts, !!o.closed, o.n || 10)); if (q.length < 2) return q;
      const ss = styles(st);
      each(o.only || visible(q), (ctx, V) => { path(ctx, V, q, o.closed); ctx.lineCap = o.cap || 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = w * S; ctx.strokeStyle = ss.find(s => s[0] === ctx)[1]; ctx.globalAlpha = st.a ?? 1; ctx.stroke(); });
      return q;
    },
    // junta entre paneles: sombra suave + ranura
    gap(view, pts, o = {}) {
      const q = project(view, curve(pts, !!o.closed, 12)); if (q.length < 2) return;
      each(o.only || visible(q), (ctx, V) => {
        path(ctx, V, q, o.closed); ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
        if (ctx === Pm) { for (const [w, a] of [[0.016, 0.10], [0.010, 0.18]]) { ctx.lineWidth = w * S; ctx.strokeStyle = `rgba(0,0,0,${a})`; ctx.stroke(); } }
        ctx.lineWidth = (o.w || 0.0052) * S; ctx.strokeStyle = ctx === C ? '#020202' : ctx === Pm ? 'rgb(8,0,0)' : 'rgb(0,230,0)'; ctx.stroke();
      });
    },
    // dibujo libre en una vista (coordenadas en metros de esa vista)
    raw(view, fn) { each([view], (ctx, V) => { const o = V.p([0, 0, 0]); ctx.translate(o[0] * S, o[1] * S); if (view === 'top') ctx.scale(S, S); else ctx.scale(S, -S); fn(ctx === C ? 'c' : ctx === Pm ? 'p' : 'x', ctx); }); },
  };
  spec.draw(D);

  const cd = C.getImageData(0, 0, AW, AH).data, pd = Pm.getImageData(0, 0, AW, AH).data, xd = X.getImageData(0, 0, AW, AH).data;
  const t1 = new Uint8Array(AW * AH * 4), t2 = new Uint8Array(AW * AH * 4);
  for (let i = 0; i < t1.length; i += 4) { t1[i] = cd[i]; t1[i + 1] = cd[i + 1]; t1[i + 2] = cd[i + 2]; t1[i + 3] = pd[i]; t2[i] = xd[i]; t2[i + 1] = xd[i + 1]; t2[i + 2] = xd[i + 2]; t2[i + 3] = pd[i + 1]; }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, AW, AH, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  const maps = { detail: tex(t1, true), aux: tex(t2, false) };
  const cutAt = (u, v) => { const x = Math.max(0, Math.min(AW - 1, Math.round(u * S))), y = Math.max(0, Math.min(AH - 1, Math.round(v * S))); return xd[(y * AW + x) * 4]; };

  // asignar vista a cada triángulo
  const body = { p: [], n: [], u: [], i: [], map: new Map() }, glass = { ...body, p: [], n: [], u: [], i: [], map: new Map() }, lamp = { p: [], n: [], u: [], i: [], map: new Map() }, floor = { p: [], n: [], u: [], i: [], map: new Map() }, bucket = { p: [], n: [], u: [], i: [], map: new Map() };
  const add = (o, vi, vw) => {
    const key = vi * 5 + vw; let r = o.map.get(key); if (r !== undefined) return r;
    r = o.p.length / 3; o.map.set(key, r); const q = [m.P[vi * 3], m.P[vi * 3 + 1], m.P[vi * 3 + 2]]; o.p.push(...q); o.n.push(m.N[vi * 3], m.N[vi * 3 + 1], m.N[vi * 3 + 2]);
    if (vw < 4) { const V = VIEWS[names[vw]]; const [a, b] = V.p([q[0], q[1], Math.abs(q[2])]); o.u.push(a * S / AW, b * S / AH); } else o.u.push(0, 0); return r;
  };
  const names = ['side', 'top', 'front', 'rear'];
  for (let t = 0; t < m.T.length; t += 3) {
    const v = [m.T[t], m.T[t + 1], m.T[t + 2]]; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0;
    for (const a of v) { nx += m.N[a * 3]; ny += m.N[a * 3 + 1]; nz += m.N[a * 3 + 2]; cx += m.P[a * 3] / 3; cy += m.P[a * 3 + 1] / 3; cz += m.P[a * 3 + 2] / 3; }
    nx /= 3; ny /= 3; nz /= 3;
    if (ny < -0.72 && cy < 0.32) { const wh = Math.min(Math.abs(cx - spec.axle), Math.abs(cx + spec.axle)); if (wh < spec.archR + 0.02 && Math.abs(cz) > 0.45) continue; for (const a of v) floor.i.push(add(floor, a, 4)); continue; }
    const sc = [Math.abs(nz) * 1.1, ny, nx, -nx]; let vw = 0; for (let k = 1; k < 4; k++) if (sc[k] > sc[vw]) vw = k;
    const V = VIEWS[names[vw]]; let mn = 255, mx = 0; const c0 = V.p([cx, cy, Math.abs(cz)]);
    for (const a of v) { const q = V.p([m.P[a * 3], m.P[a * 3 + 1], Math.abs(m.P[a * 3 + 2])]); for (const e of [1, 1.7]) { const k = cutAt(c0[0] + (q[0] - c0[0]) * e, c0[1] + (q[1] - c0[1]) * e); mn = Math.min(mn, k); mx = Math.max(mx, k); } } const k = cutAt(c0[0], c0[1]); mn = Math.min(mn, k); mx = Math.max(mx, k);
    if (cx > spec.axle - 0.15 && cy > 0.5 && cy < spec.beltY + 0.12 && Math.abs(cz) > 0.22 && Math.hypot(cx - spec.axle, cy - spec.archY) > spec.archR + 0.09) for (const a of v) bucket.i.push(add(bucket, a, vw));
    if (mx > 0) { const o = cx > spec.axle + 0.02 && cy > 0.5 ? lamp : cy > spec.beltY ? glass : null; if (o) for (const a of v) o.i.push(add(o, a, vw)); }
    if (mn < 250) for (const a of v) body.i.push(add(body, a, vw));
  }
  const geo = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); return g; };
  return { body: geo(body), glass: geo(glass), lamp: geo(lamp), floor: geo(floor), bucket: geo(bucket), maps, hit, f, grad: m.grad };
}
