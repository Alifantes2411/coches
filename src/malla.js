// Saca la malla de una forma dada por su distancia, deprisa: solo mira cerca de la superficie. La usan la ropa, los cascos y el cuerpo de los pilotos (los coches siguen con meshField, de cars/body.js).
const AR = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
/** `f`: distancia; `b`: caja [x0, y0, z0, x1, y1, z1]; `c`: tamaño de la celda; `e`: paso para medir la inclinación; `n`: cuántas veces se afina. Devuelve {P, N, T}: puntos, normales y triángulos. */
export function malla(f, b, c, e = .002, n = 2) {
  const nx = Math.ceil((b[3] - b[0]) / c) + 1, ny = Math.ceil((b[4] - b[1]) / c) + 1, nz = Math.ceil((b[5] - b[2]) / c) + 1, xy = nx * ny, v = new Float32Array(xy * nz), Q = 4;
  for (let K = 0; K < nz; K += Q) for (let J = 0; J < ny; J += Q) for (let I = 0; I < nx; I += Q) {
    const m = f(b[0] + (I + 1.5) * c, b[1] + (J + 1.5) * c, b[2] + (K + 1.5) * c), lejos = Math.abs(m) > c * 9, k1 = Math.min(nz, K + Q), j1 = Math.min(ny, J + Q), i1 = Math.min(nx, I + Q);
    for (let k = K; k < k1; k++) for (let j = J; j < j1; j++) for (let i = I, o = k * xy + j * nx + I; i < i1; i++, o++) v[o] = lejos ? m : f(b[0] + i * c, b[1] + j * c, b[2] + k * c);
  }
  const id = new Int32Array(xy * nz).fill(-1), P = [], N = [], T = [], w = new Float32Array(8), of = [0, 1, nx, nx + 1, xy, xy + 1, xy + nx, xy + nx + 1];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = k * xy + j * nx; i < nx - 1; i++, o++) {
    let m = 0; for (let q = 0; q < 8; q++) if ((w[q] = v[o + of[q]]) < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [a, d] of AR) if ((m >> a & 1) !== (m >> d & 1)) { const t = w[a] / (w[a] - w[d]); x += (a & 1) + t * ((d & 1) - (a & 1)); y += (a >> 1 & 1) + t * ((d >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t * ((d >> 2) - (a >> 2)); q++; }
    x = b[0] + (i + x / q) * c; y = b[1] + (j + y / q) * c; z = b[2] + (k + z / q) * c; let gx = 0, gy = 0, gz = 0;
    for (let it = 0; it <= n; it++) { // la inclinación, con cuatro medidas en tetraedro; la distancia es su media
      const A = f(x + e, y - e, z - e), B = f(x - e, y - e, z + e), C = f(x - e, y + e, z - e), D = f(x + e, y + e, z + e); gx = A - B - C + D; gy = -A - B + C + D; gz = -A + B - C + D; const l = Math.hypot(gx, gy, gz) || 1, pend = Math.max(.3, l / (4 * e)); gx /= l; gy /= l; gz /= l; if (it === n) break;
      let d = (A + B + C + D) / 4 / pend; d = Math.max(-c, Math.min(c, d)); x -= gx * d; y -= gy * d; z -= gz * d; }
    id[o] = P.length / 3; P.push(x, y, z); N.push(gx, gy, gz);
  }
  const quad = (a, b_, c_, d, s) => { if (a < 0 || b_ < 0 || c_ < 0 || d < 0) return; if (s) T.push(a, b_, c_, a, c_, d); else T.push(a, c_, b_, a, d, c_); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, o = k * xy + j * nx + 1; i < nx - 1; i++, o++) { const s = v[o] < 0; if (s !== v[o + 1] < 0) quad(id[o - nx - xy], id[o - xy], id[o], id[o - nx], s); if (s !== v[o + nx] < 0) quad(id[o - 1 - xy], id[o - 1], id[o], id[o - xy], s); if (s !== v[o + xy] < 0) quad(id[o - 1 - nx], id[o - nx], id[o], id[o - 1], s); }
  return { P, N, T };
}
/** Un trozo de tela pegado sobre una malla: la franja, el vivo o la cremallera de un mono. Se recorta la propia malla por donde `g` vale 0, así que el borde sale limpio por gruesa que sea la malla, y queda siempre `k` por encima. `b`: caja que lo limita; `fino`: lado más largo junto al borde. */
export function parche({ P, N, T }, g, k, b, fino = .006) {
  const p = [], n = [], v = [], medio = new Map(), nuevo = (x, y, z, a, c, d) => { const l = Math.hypot(a, c, d) || 1; p.push(x, y, z); n.push(a / l, c / l, d / l); const q = b ? Math.max(b[0] - x, x - b[3], b[1] - y, y - b[4], b[2] - z, z - b[5]) : -9; v.push(q > .03 ? q : Math.max(q, g(x, y, z))); return v.length - 1; }, de = new Int32Array(P.length / 3).fill(-1), trae = i => de[i] >= 0 ? de[i] : de[i] = nuevo(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
  const entre = (a, c, t) => { const q = i => p[a * 3 + i] + (p[c * 3 + i] - p[a * 3 + i]) * t, m = i => n[a * 3 + i] + (n[c * 3 + i] - n[a * 3 + i]) * t; return nuevo(q(0), q(1), q(2), m(0), m(1), m(2)); }, mitad = (a, c) => { const key = a < c ? a * 4194304 + c : c * 4194304 + a; let m = medio.get(key); if (m === undefined) medio.set(key, m = entre(a, c, .5)); return m; }, lado = (a, c) => Math.hypot(p[a * 3] - p[c * 3], p[a * 3 + 1] - p[c * 3 + 1], p[a * 3 + 2] - p[c * 3 + 2]);
  const oP = [], oN = [], oT = [], va = new Map(), cortes = new Map(), pon = i => { let j = va.get(i); if (j === undefined) { va.set(i, j = oP.length / 3); for (let e = 0; e < 3; e++) { oP.push(p[i * 3 + e] + n[i * 3 + e] * k); oN.push(n[i * 3 + e]); } } return j; };
  const corte = (a, c) => { const key = a < c ? a * 4194304 + c : c * 4194304 + a; let m = cortes.get(key); if (m === undefined) { let s = 0, e = 1, t = .5; for (let i = 0; i < 7; i++) { const f = g(...[0, 1, 2].map(q => p[a * 3 + q] + (p[c * 3 + q] - p[a * 3 + q]) * t)), h = b ? Math.max(f, ...[0, 1, 2].map(q => { const w = p[a * 3 + q] + (p[c * 3 + q] - p[a * 3 + q]) * t; return Math.max(b[q] - w, w - b[q + 3]); })) : f; if (h < 0 === v[a] < 0) s = t; else e = t; t = (s + e) / 2; } cortes.set(key, m = entre(a, c, t)); } return m; };
  // la caída del borde: el canto de la tela, con la luz redondeada
  const canto = (a, c) => { const A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]], C = [p[c * 3], p[c * 3 + 1], p[c * 3 + 2]], d = C.map((w, i) => w - A[i]), m = [n[a * 3], n[a * 3 + 1], n[a * 3 + 2]], o = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]], l = Math.hypot(...o) || 1, q = oP.length / 3; for (const [X, alto, u] of [[A, k, a], [C, k, c], [A, -.0008, a], [C, -.0008, c]]) for (let e = 0; e < 3; e++) { oP.push(X[e] + n[u * 3 + e] * alto + (alto < 0 ? o[e] / l * k * .9 : 0)); oN.push(o[e] / l * .7 + n[u * 3 + e] * .7); } oT.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); };
  const hojas = [], parte = (a, c, d, hondo) => { const L = Math.max(lado(a, c), lado(c, d), lado(d, a)), cerca = Math.min(Math.abs(v[a]), Math.abs(v[c]), Math.abs(v[d])); if (L <= fino || hondo > 3 || cerca >= L * 1.2) return void hojas.push(a, c, d); const x = mitad(a, c), y = mitad(c, d), z = mitad(d, a); parte(a, x, z, hondo + 1); parte(x, c, y, hondo + 1); parte(z, y, d, hondo + 1); parte(x, y, z, hondo + 1); };
  const tri = (a, c, d) => {
    const I = [a, c, d], m = I.filter(i => v[i] < 0).length; if (!m) return; if (m === 3) { oT.push(pon(a), pon(c), pon(d)); return; }
    const r = m === 1 ? I.findIndex(i => v[i] < 0) : I.findIndex(i => v[i] >= 0), A = I[r], B = I[(r + 1) % 3], D = I[(r + 2) % 3], x = corte(A, B), y = corte(A, D); if (m === 1) { oT.push(pon(A), pon(x), pon(y)); canto(x, y); } else { oT.push(pon(x), pon(B), pon(D), pon(x), pon(D), pon(y)); canto(y, x); }
  };
  for (let t = 0; t < T.length; t += 3) parte(trae(T[t]), trae(T[t + 1]), trae(T[t + 2]), 0);
  // si el vecino tiene un lado partido, este también: si no, quedan puntitos sin tapar
  const sigue = (a, c, L) => { const m = medio.get(a < c ? a * 4194304 + c : c * 4194304 + a); if (m === undefined) L.push(a); else { sigue(a, m, L); sigue(m, c, L); } };
  for (let t = 0; t < hojas.length; t += 3) { const [a, c, d] = [hojas[t], hojas[t + 1], hojas[t + 2]], L = []; if (v[a] > .05 && v[c] > .05 && v[d] > .05) continue; sigue(a, c, L); sigue(c, d, L); sigue(d, a, L); if (L.length === 3) { tri(a, c, d); continue; } const M = (i, q) => (q[a * 3 + i] + q[c * 3 + i] + q[d * 3 + i]) / 3, o = nuevo(M(0, p), M(1, p), M(2, p), M(0, n), M(1, n), M(2, n)); L.forEach((e, i) => tri(o, e, L[(i + 1) % L.length])); }
  return { P: oP, N: oN, T: oT };
}
