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
