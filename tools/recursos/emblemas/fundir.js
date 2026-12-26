// Funde un emblema: calcula alturas a partir de la distancia al borde de cada capa y lo ilumina como metal pulido y esmalte.
import { LOGOS } from './dibujos.js';
const INF = 1e12;
function edt1(f, n, d, v, z) { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; } }
function dist(m, S) { const g = new Float64Array(S * S), f = new Float64Array(S), d = new Float64Array(S), v = new Int32Array(S), z = new Float64Array(S + 1); for (let i = 0; i < S * S; i++) g[i] = m[i] ? INF : 0; for (let x = 0; x < S; x++) { for (let y = 0; y < S; y++) f[y] = g[y * S + x]; edt1(f, S, d, v, z); for (let y = 0; y < S; y++) g[y * S + x] = d[y]; } const o = new Float32Array(S * S); for (let y = 0; y < S; y++) { for (let x = 0; x < S; x++) f[x] = g[y * S + x]; edt1(f, S, d, v, z); for (let x = 0; x < S; x++) o[y * S + x] = Math.sqrt(d[x]); } return o; }
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), mix = (a, b, t) => a + (b - a) * t, sat = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
function blur(a, S, r) { const b = new Float32Array(S * S); for (let k = 0; k < 2; k++) { for (const [st, ln] of [[1, S], [S, 1]]) { for (let l = 0; l < S; l++) { let s = 0; const o = l * ln; for (let i = -r; i <= r; i++) s += a[o + Math.min(S - 1, Math.max(0, i)) * st]; for (let i = 0; i < S; i++) { b[o + i * st] = s / (2 * r + 1); s += a[o + Math.min(S - 1, i + r + 1) * st] - a[o + Math.max(0, i - r) * st]; } } a.set(b); } } return a; }
// estudio de fotografía: cielo claro arriba, horizonte oscuro, suelo templado y dos ventanas de luz
function studio(x, y, z) { let v = y > 0 ? mix(.16, .78, ss(.02, .8, y)) : mix(.035, .20, ss(-.05, -.95, y)); v *= 1 - .6 * Math.exp(-(((y + .03) / .10) ** 2)); v += 1.25 * ss(.42, .56, y) * ss(.93, .80, y) * ss(.62, .40, Math.abs(x + .12)); v += .75 * ss(.60, .72, x) * ss(.96, .86, x) * ss(.55, .35, Math.abs(y - .05)); v += .35 * ss(-.60, -.78, x) * ss(.6, .3, Math.abs(y + .1)); return v; }
const METAL = { cromo: [.95, .965, 1], oro: [1, .64, .20], hueco: [.05, .05, .055] };
export function cast(id, S = 1024) {
  const u = S / 128, cv = new OffscreenCanvas(S, S), c = cv.getContext('2d', { willReadFrequently: true }), n = S * S, H = new Float32Array(n), M = new Uint8Array(n), A = new Uint8Array(n), E = [], layers = LOGOS[id]();
  const raster = (d, o) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.setTransform(u * .97, 0, 0, u * .97, S * .015, S * .015); if (o.edge) { c.lineWidth = o.edge; c.lineJoin = 'miter'; c.stroke(d); } else c.fill(d, o.even ? 'evenodd' : 'nonzero'); const p = c.getImageData(0, 0, S, S).data, m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = p[i * 4 + 3] > 127; return m; };
  for (const L of layers) {
    let m = raster(L.d, L), D = dist(m, S); if (L.inset) { const k = L.inset * u, w = L.line ? L.line * u : INF; for (let i = 0; i < n; i++) m[i] = D[i] > k && D[i] < k + w; D = dist(m, S); }
    const e = L.mat === 'esmalte' ? E.push(L) + 9 : { cromo: 1, oro: 2, hueco: 3 }[L.mat], bev = (L.bev || 1) * u; let top = 0; if (L.prof === 'talla') { for (let i = 0; i < n; i++) if (D[i] > top) top = D[i]; top = Math.min(top, bev); }
    for (let i = 0; i < n; i++) { if (!m[i]) continue; A[i] = 1; M[i] = e; if (L.mat === 'esmalte') { H[i] = -L.set * u * (1 - .0) * ss(0, 1.2 * u, D[i]) + L.set * u + (L.set > 4 ? 3 * u : 0) - 0; H[i] = Math.max(.6 * u, (L.set > 4 ? 5 : 3) * u - L.set * .4 * u * ss(0, 1.5 * u, D[i])); }
      else if (L.h < 0) H[i] += L.h * u * ss(0, 1.2 * u, D[i]); else { const t = Math.min(1, D[i] / bev); H[i] = (H[i] || 0) * .0 + (H[i] > 0 ? Math.min(H[i], 4 * u) : 0) + L.h * u * (L.prof === 'talla' ? .22 * ss(0, .5 * u, D[i]) + .78 * Math.min(1, D[i] / top) : Math.sqrt(1 - (1 - t) ** 2)); } }
  }
  // sombra suave de cada pieza sobre lo que tiene debajo
  const soft = blur(H.slice(), S, Math.round(1.6 * u)), wide = blur(H.slice(), S, Math.round(4.5 * u)), sm = blur(H.slice(), S, Math.max(1, Math.round(.27 * u)));
  const out = new ImageData(S, S), nor = new ImageData(S, S), orm = new ImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, o = i * 4; if (!A[i]) continue; const l = x ? i - 1 : i, r = x < S - 1 ? i + 1 : i, a = y ? i - S : i, b = y < S - 1 ? i + S : i, enamel = M[i] > 9; let gx = (sm[l] - sm[r]) / 2, gy = (sm[a] - sm[b]) / 2; const gm = Math.hypot(gx, gy), lim = 1.9; if (gm > lim) { gx *= lim / gm; gy *= lim / gm; } if (enamel) { gx *= .25; gy *= .25; }
    const px = (x / S - .5) * 2, py = (.5 - y / S) * 2, q = 1 / Math.hypot(gx, gy, 1), N = [gx * q, -gy * q, q]; { const no = nor.data; no[o] = N[0] * 127 + 128; no[o + 1] = N[1] * 127 + 128; no[o + 2] = N[2] * 127 + 128; no[o + 3] = 255; }
    const V = [px * -.30, py * -.30 - .10, 1], vl = Math.hypot(...V), v = V.map(k => k / vl), nv = N[0] * v[0] + N[1] * v[1] + N[2] * v[2], R = [2 * nv * N[0] - v[0], 2 * nv * N[1] - v[1], 2 * nv * N[2] - v[2]];
    const ao = 1 - .62 * sat((soft[i] - H[i]) / (4.2 * u)) - .32 * sat((wide[i] - H[i]) / (4 * u)), sh = (() => { let s = 0; for (let k = 1; k <= 10; k++) { const X = x - k * .32 * u | 0, Y = y - k * .62 * u | 0; if (X < 0 || Y < 0) break; s = Math.max(s, sm[Y * S + X] - H[i] - k * .55 * u); } return 1 - .55 * sat(s / (1.6 * u)); })(), env = studio(R[0], R[1], R[2]); let col;
    if (enamel) {
      const L = E[M[i] - 10], p = hex(L.col), k = hex(L.col2), d = Math.hypot(px, py - .25), t = ss(.05, 1.15, d), an = Math.atan2(py, px), rr = Math.hypot(px, py); let g = 0;
      if (L.pat === 'rayos') g = .5 + .5 * Math.cos(an * 72); else if (L.pat === 'ondas') g = .5 + .5 * Math.cos(rr * 95 + 1.6 * Math.cos(an * 12)); else if (L.pat === 'giro') g = .5 + .5 * Math.cos(an * 40 + rr * 16); else if (L.pat === 'aurora') g = .5 + .5 * Math.cos(py * 34 + 3 * Math.sin(px * 3.2)); else if (L.pat === 'cuero') g = .5 + .5 * Math.cos((px + py) * 70) * Math.cos((px - py) * 70);
      const f = 1 + (g - .5) * .5; col = p.map((c, j) => mix(c, k[j], t) * f * ao * sh * 1.25); const fr = .02 + .5 * (1 - nv) ** 3, gl = ss(.02, .10, py - .10 + px * px * .55 + .06) * ss(1.15, .35, py) * .018; col = col.map(c => c + env * fr * ao * .8 + gl * sh);
      orm.data[o + 1] = 60; orm.data[o + 2] = 40;
    } else { const m = METAL[M[i] === 1 ? 'cromo' : M[i] === 2 ? 'oro' : 'hueco'], sp = env ** 1.12; col = m.map((c, j) => { const f = c + (1 - c) * sat(sp - .95) * .45; return (sp * f + .03 * c) * mix(1, ao, .8) * mix(1, sh, .75); }); orm.data[o + 1] = M[i] === 3 ? 180 : 34; orm.data[o + 2] = M[i] === 3 ? 0 : 255; }
    for (let j = 0; j < 3; j++) { const v = Math.max(0, col[j]); out.data[o + j] = 255 * sat((v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14)) ** (1 / 2.2); } out.data[o + 3] = 255; orm.data[o] = 255 * ao; orm.data[o + 3] = 255;
  }
  return { out, nor, orm, H };
}
export function toCanvas(img, s) { const a = new OffscreenCanvas(img.width, img.height); a.getContext('2d').putImageData(img, 0, 0); let w = img.width, q = a; while (w > s) { w /= 2; const b = new OffscreenCanvas(w, w), c = b.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(q, 0, 0, w, w); q = b; } return q; }
