// Dónde crece el césped de briznas: entre el borde de la pista y la barrera, nunca en el asfalto, los pianos, la grava, la calle de boxes ni los túneles. Sin dependencias gráficas.
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
/** `(i, k, q)`: la mata k del tramo i de la pista `T`. Rellena q = [x, y, z, tamaño, giro, tono], siempre igual, o devuelve false si ahí no crece nada. `suelto`: arena, donde la hierba solo sale en macollas. */
export function siembraDe(T, suelto = false) {
  const N = T.N, HALF = T.half, lado = T.pit.side, tab = Float32Array.from({ length: 4096 }, (_, i) => hash(i * .731 + 3, i * .0173 + 7)); let h = 0; const r = () => tab[h = (h + 1) & 4095];
  return (i, k, q) => {
    h = (i * 733 + k * 7) & 4095; const s = r() < .5 ? -1 : 1, bit = s < 0 ? 1 : 2, o = i + 1 === N ? 0 : i + 1; if (T.feature[i] || T.feature[o]) return false;
    const A = s < 0 ? T.bL : T.bR, f = r(), B = A[i] + (A[o] - A[i]) * f, on = (T.kerb[i] | T.kerb[o]) & bit, a = i ? i - 1 : N - 1, M = Math.max(A[a], A[i], A[o]), g = (T.gravel[i] === bit || T.gravel[o] === bit || T.gravel[a] === bit || T.gravel[(i + 2) % N] === bit) && M > HALF + 7, W = Math.max(HALF, T.w[i], T.w[o]), l = W + (on ? 1.48 : .30) + Math.pow(r(), 1.75) * Math.max(0, B - W - (on ? 1.6 : .45)); // más junto a la pista, que es lo que se ve de cerca
    if (l > B - .1 || g && l > HALF + 3.6 && l < M - 1 || s === lado && [i, o].some(j => T.lane[j] && T.lane[j] !== 2 && l < T.apron(j) + .6)) return false;
    const nx = -(T.tz[i] + (T.tz[o] - T.tz[i]) * f), nz = T.tx[i] + (T.tx[o] - T.tx[i]) * f, x = T.x[i] + (T.x[o] - T.x[i]) * f + nx * s * l, z = T.z[i] + (T.z[o] - T.z[i]) * f + nz * s * l, v = vn(x * .55 + 9, z * .55), w = vn(x * .16, z * .16 + 40); if (suelto ? v < .70 : v < .24 && r() < .8) return false; // algún claro
    q[0] = x; q[1] = T.y[i] + (T.y[o] - T.y[i]) * f - .03; q[2] = z; q[3] = (suelto ? 1.25 : 1) * (.50 + .55 * v + .40 * w) * (.8 + .4 * r()) * (l - W < .9 ? .72 : 1) * (B - l < .5 ? 1.5 : 1); q[4] = r() * 6.283; q[5] = r() * 2 - 1; return true;
  };
}
