// Piezas del taller de tuning. No hay una por coche: se mide la carrocería de cada modelo y se generan encima, así encajan en todos.
import * as THREE from 'three';
import { pack } from './paint.js';
import { PART } from './damage.js';
import { fitTips, fitWing, pipesOf } from './piezas.js';
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, STEP = .011;

// ---------- medir la carrocería: cuatro mapas de profundidad (costado, techo, frente y zaga) ----------
class Grid {
  constructor(a0, a1, b0, b1, far) { this.a0 = a0; this.b0 = b0; this.w = Math.ceil((a1 - a0) / STEP) + 1; this.h = Math.ceil((b1 - b0) / STEP) + 1; this.far = far; this.d = new Float32Array(this.w * this.h).fill(far ? -9 : 9); }
  tri(a, b, c, u, v, w, p, q, r) {
    const s = 1 / STEP; a = (a - this.a0) * s; b = (b - this.a0) * s; c = (c - this.a0) * s; u = (u - this.b0) * s; v = (v - this.b0) * s; w = (w - this.b0) * s; const D = (b - a) * (w - u) - (c - a) * (v - u); if (Math.abs(D) < 1e-9) return;
    const i0 = Math.max(0, Math.ceil(Math.min(a, b, c) - .02)), i1 = Math.min(this.w - 1, Math.floor(Math.max(a, b, c) + .02)), j0 = Math.max(0, Math.ceil(Math.min(u, v, w) - .02)), j1 = Math.min(this.h - 1, Math.floor(Math.max(u, v, w) + .02));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = ((i - a) * (w - u) - (c - a) * (j - u)) / D, l = ((b - a) * (j - u) - (i - a) * (v - u)) / D; if (k < -.02 || l < -.02 || k + l > 1.02) continue; const z = p + (q - p) * k + (r - p) * l, n = j * this.w + i; if (this.far ? z > this.d[n] : z < this.d[n]) this.d[n] = z; }
  }
  /** Profundidad en (a, b), o null si ahí no hay carrocería. */
  at(a, b) { const x = (a - this.a0) / STEP, y = (b - this.b0) / STEP, i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return null; const n = j * this.w + i, fx = x - i, fy = y - j; let s = 0, t = 0; for (const [m, k] of [[n, (1 - fx) * (1 - fy)], [n + 1, fx * (1 - fy)], [n + this.w, (1 - fx) * fy], [n + this.w + 1, fx * fy]]) if (Math.abs(this.d[m]) < 8) { s += this.d[m] * k; t += k; } return t > .2 ? s / t : null; }
}
function measure(T) {
  const g = T.B.skin || T.B.body, P = g.attributes.position.array, I = g.index.array, side = new Grid(-2.2, 2.2, 0, 1.7, true), top = new Grid(-2.2, 2.2, 0, 1, true), front = new Grid(0, 1, 0, 1.7, true), rear = new Grid(0, 1, 0, 1.7, false);
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, za = P[a + 2], zb = P[b + 2], zc = P[c + 2]; if (za < 0 && zb < 0 && zc < 0) continue; const xa = P[a], xb = P[b], xc = P[c], ya = P[a + 1], yb = P[b + 1], yc = P[c + 1];
    side.tri(xa, xb, xc, ya, yb, yc, za, zb, zc); if (Math.min(ya, yb, yc) > .6) top.tri(xa, xb, xc, za, zb, zc, ya, yb, yc); if (Math.max(xa, xb, xc) > 1) front.tri(za, zb, zc, ya, yb, yc, xa, xb, xc); if (Math.min(xa, xb, xc) < -1) rear.tri(za, zb, zc, ya, yb, yc, xa, xb, xc); }
  const M = { side, top, front, rear, T }, S = T.spec;
  // borde de abajo que se ve en cada extremo y en la talonera: por debajo la chapa ya se mete hacia dentro
  const low = (at, list, sign, tol) => { for (let y = .13; y < .5; y += .006) { let n = 0; for (const q of list) { let m = -9; for (let k = .2; k < .62; k += .03) { const v = at(q, k); if (v !== null) m = Math.max(m, v * sign); } const v = at(q, y); if (v !== null && v * sign > m - tol) n++; } if (n >= list.length * .62) return y; } return .22; }, L = Array.from({ length: 11 }, (_, i) => .06 + i * .05);
  M.yF = low((z, y) => front.at(z, y), L, 1, .095); M.yR = low((z, y) => rear.at(z, y), L, -1, .05); const [A, B] = S.arch, x0 = A.x - A.rx - .03, x1 = B.x + B.rx + .03; M.yS = low((x, y) => side.at(x, y), Array.from({ length: 11 }, (_, i) => x1 + (x0 - x1) * (i + .5) / 11), 1, .045); M.sill = [x0, x1];
  // borde trasero del techo: donde la chapa empieza a caer. Si el modelo ya trae visera, cuenta desde ella
  M.edge = []; let kit = null; for (let z = 0; z <= .62; z += .02) { let x = -.7, e = null; for (; x > -2; x -= STEP) { const a = top.at(x + STEP, z), b = top.at(x - STEP, z); if (a === null || b === null || (a - b) / (2 * STEP) > .85) { e = [x + STEP, top.at(x + STEP, z) ?? a, z]; break; } } if (e && e[1] !== null) M.edge.push(e); }
  const y0 = M.edge[0][1]; M.edge = M.edge.filter(e => e[1] > y0 - .085); { const K = T.kit.geo.attributes.position.array; for (let i = 0; i < K.length; i += 3) { const z = Math.abs(K[i + 2]); if (z < .04 || z > .62 || K[i] > -.9 || Math.abs(K[i + 1] - y0) > .055) continue; const j = Math.round(z / .02); (kit ||= [])[j] = Math.min(kit[j] ?? 9, K[i]); } }
  for (const [i, e] of M.edge.entries()) { const k = kit?.[i]; if (k !== undefined && k < e[0] - .015 && e[0] - k < .30) { e[0] = k; } } for (let r = 0; r < 3; r++) M.edge = M.edge.map((e, i, A) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(A.length - 1, i + 1)]; return i ? [(a[0] + e[0] + b[0]) / 3, (a[1] + e[1] + b[1]) / 3, e[2]] : [(e[0] + 2 * b[0]) / 3, (e[1] + 2 * b[1]) / 3, 0]; });
  return M;
}

// ---------- sopa de triángulos con normales propias; cada pieza se hace a la derecha y se refleja ----------
class Soup {
  constructor() { this.p = []; this.n = []; }
  tri(a, b, c, na, nb = na, nc = na) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...g); if (l < 1e-10) return; if (!na) na = nb = nc = g.map(q => q / l); const s = na.map((q, i) => q + nb[i] + nc[i]), ok = s[0] * g[0] + s[1] * g[1] + s[2] * g[2] >= 0; for (const [q, m] of ok ? [[a, na], [b, nb], [c, nc]] : [[a, na], [c, nc], [b, nb]]) { this.p.push(...q); this.n.push(...m); } }
  quad(a, b, c, d, na, nb = na, nc = na, nd = na) { this.tri(a, b, c, na, nb, nc); this.tri(a, c, d, na, nc, nd); }
  mirror() { const m = new Soup(); for (let i = 0; i < this.p.length; i += 9) { const v = k => [this.p[i + k], this.p[i + k + 1], -this.p[i + k + 2]], w = k => [this.n[i + k], this.n[i + k + 1], -this.n[i + k + 2]]; m.tri(v(0), v(3), v(6), w(0), w(3), w(6)); } this.p.push(...m.p); this.n.push(...m.n); return this; }
  geo() { const g = new THREE.BufferGeometry(), N = new Float32Array(this.n); for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; }
}
/** Normales de una sección abierta o cerrada [[a, b]…]: suaves entre tramos parecidos, vivas en las aristas. */
function secNormals(S) { const seg = S.slice(1).map((q, i) => { const a = q[0] - S[i][0], b = q[1] - S[i][1], l = Math.hypot(a, b) || 1; return [b / l, -a / l]; }); return seg.map((n, i) => { const j = (k, d) => { const m = seg[k]; return m && m[0] * n[0] + m[1] * n[1] > .72 ? [n[0] + m[0], n[1] + m[1]] : n; }; return [j(i - 1), j(i + 1)]; }); }
/** Extruye una sección a lo largo de un camino. `path`: [{p, o, u}] punto, eje hacia fuera y eje hacia arriba; `sec(t, i)`: sección en ese punto (siempre con los mismos vértices, en sentido horario). */
function sweep(S, path, sec, caps = true) {
  const R = path.map((q, i) => { const s = sec(i / (path.length - 1), i), N = secNormals(s), P = s.map(([a, b]) => [0, 1, 2].map(k => q.p[k] + q.o[k] * a + q.u[k] * b)); return { P, N: N.map(m => m.map(([a, b]) => [0, 1, 2].map(k => q.o[k] * a + q.u[k] * b))), s }; });
  for (let i = 1; i < R.length; i++) for (let k = 0; k < R[i].N.length; k++) S.quad(R[i - 1].P[k], R[i].P[k], R[i].P[k + 1], R[i - 1].P[k + 1], R[i - 1].N[k][0], R[i].N[k][0], R[i].N[k][1], R[i - 1].N[k][1]);
  if (caps) for (const [r, q, d] of [[R[0], path[0], -1], [R.at(-1), path.at(-1), 1]]) { const o = q.o, u = q.u, n = [u[1] * o[2] - u[2] * o[1], u[2] * o[0] - u[0] * o[2], u[0] * o[1] - u[1] * o[0]], a = path[Math.min(1, path.length - 1)].p, b = path[0].p, w = d * Math.sign((n[0] * (a[0] - b[0]) + n[1] * (a[1] - b[1]) + n[2] * (a[2] - b[2])) || 1), m = n.map(v => v * w), T = THREE.ShapeUtils.triangulateShape(r.s.map(v => new THREE.Vector2(...v)), []); for (const [i, j, k] of T) S.tri(r.P[i], r.P[j], r.P[k], m); }
}
/** Chapa de contorno libre (lista de [a, b]) y grosor `t`, colocada con `at(a, b, lado)`. */
function plate(S, pts, at) { const V = pts.map(p => new THREE.Vector2(...p)), T = THREE.ShapeUtils.triangulateShape(V, []); for (const s of [0, 1]) for (const [i, j, k] of T) { const a = at(...pts[i], s), o = at(...pts[i], 1 - s), n = a.map((v, q) => v - o[q]), l = Math.hypot(...n); S.tri(a, at(...pts[j], s), at(...pts[k], s), n.map(v => v / l)); } for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], cx = pts.reduce((s, v) => s + v[0], 0) / pts.length, cy = pts.reduce((s, v) => s + v[1], 0) / pts.length, a = at(...p, 0), b = at(...q, 0), c = at(...q, 1), d = at(...p, 1), m = at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .5), e = at((p[0] + q[0]) / 2 + (q[1] - p[1]), (p[1] + q[1]) / 2 - (q[0] - p[0]), .5), f = at(cx, cy, .5); let n = e.map((v, k) => v - m[k]); const l = Math.hypot(...n) || 1; n = n.map(v => v / l); if (n.reduce((s, v, k) => s + v * (m[k] - f[k]), 0) < 0) n = n.map(v => -v); S.quad(a, b, c, d, n); } }
const round = (x0, y0, x1, y1, r, n = 4) => { const P = []; for (const [cx, cy, a] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2], [x1 - r, y0 + r, 3]]) for (let i = 0; i <= n; i++) { const t = (a + i / n) * PI / 2; P.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return P; };

// ---------- caminos sobre la carrocería ----------
/** Contorno en planta de un extremo a la altura `y`: del centro hasta la rueda. `s`: 1 delante, -1 detrás. */
function bumper(M, s, y) {
  const g = s > 0 ? M.front : M.rear, A = M.T.spec.arch[s > 0 ? 0 : 1], end = A.x + s * (A.rx + .012), Q = []; let z = 0, last = null;
  for (; z < .9; z += .02) { const x = g.at(z, y); if (x === null) break; if (last !== null && (last - x) * s > .024) break; Q.push([x, z]); last = x; } let x = Q.length ? Q.at(-1)[0] - s * .012 : A.x + s * .6; for (; (x - end) * s > 0; x -= s * .02) { const w = M.side.at(x, y); if (w !== null && w > z - .03) Q.push([x, w]); }
  // mismo paso en todo el recorrido y sin escalones
  const C = [0]; for (let i = 1; i < Q.length; i++) C.push(C[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const n = Math.round(C.at(-1) / .028), P = []; for (let i = 0, k = 1; i <= n; i++) { const d = C.at(-1) * i / n; while (k < C.length - 1 && C[k] < d) k++; const t = (d - C[k - 1]) / (C[k] - C[k - 1] || 1); P.push([Q[k - 1][0] + (Q[k][0] - Q[k - 1][0]) * t, Q[k - 1][1] + (Q[k][1] - Q[k - 1][1]) * t]); }
  for (let r = 0; r < 6; r++) { const O = P.map(p => [...p]); for (let i = 1; i < P.length - 1; i++) P[i] = [(O[i - 1][0] + O[i][0] * 2 + O[i + 1][0]) / 4, (O[i - 1][1] + O[i][1] * 2 + O[i + 1][1]) / 4]; P[0][0] = O[1][0]; }
  return P.map(([a, b], i) => { const p = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), o = i ? [s * dz / l, 0, -s * dx / l] : [s, 0, 0]; return { p: [a, y, b], o, u: [0, 1, 0] }; });
}
function sill(M, y) { const [a, b] = M.sill, n = 34, Z = []; for (let i = 0; i <= n; i++) Z.push(M.side.at(a + (b - a) * i / n, y) ?? null); for (let i = 0; i <= n; i++) if (Z[i] === null) Z[i] = Z[i - 1] ?? Z.find(v => v !== null) ?? M.T.spec.halfWidth; for (let r = 0; r < 4; r++) for (let i = 1; i < n; i++) Z[i] = (Z[i - 1] + Z[i] * 2 + Z[i + 1]) / 4; return Z.map((z, i) => ({ p: [a + (b - a) * i / n, y, z], o: [0, 0, 1], u: [0, 1, 0] })); }
const ends = (t, a, b) => Math.min(1, smooth(0, a, t), smooth(0, b, 1 - t));

// ---------- las piezas ----------
/** Perfil de ala: borde de ataque hacia fuera negativo. Cuerda `c`, grosor relativo `h`, curvatura `m` (hacia abajo: empuja contra el suelo). */
function foil(c, h, m, n = 12) { const P = [], y = x => 5 * h * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4) * c, k = x => -m * 4 * x * (1 - x) * c; for (let i = 0; i <= n; i++) { const x = (1 - Math.cos(i / n * PI)) / 2; P.push([x * c, k(x) + y(x)]); } for (let i = n; i >= 0; i--) { const x = (1 - Math.cos(i / n * PI)) / 2; P.push([x * c, k(x) - y(x)]); } return P; }
const tilt = (P, a, x = 0, y = 0) => P.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]);
const MAKE = {
  front: {
    labio(M, add) { const S = new Soup(), P = bumper(M, 1, M.yF + .012); sweep(S, P, t => { const k = .35 + .65 * smooth(1, .72, t); return [[-.05, .030], [.002, .030], [.014 * k, .018], [.030 * k, -.012], [.034 * k, -.028], [.028 * k, -.036], [-.05, -.038]]; }); add(S.mirror(), 'kit', PART.front); },
    splitter(M, add) {
      const y = M.yF + .008, P = bumper(M, 1, y), S = new Soup(); sweep(S, P, t => { const k = .55 + .45 * smooth(1, .75, t), w = .078 * (.40 + .60 * smooth(1, .55, t)); return [[-.05, .040], [.003, .040], [.012 * k, .026], [.014 * k, -.026], [w, -.029], [w + .005, -.034], [w, -.040], [-.08, -.041]]; }); add(S.mirror(), 'kit', PART.front);
      const R = new Soup(), z = .30, a = M.front.at(z, y) + .062, b = M.front.at(z, y + .17); if (b !== null) { rod(R, [a, y - .030, z], [b + .004, y + .17, z], .0042); disc(R, [a, y - .028, z], .011, .006); } add(R.mirror(), 'metal', PART.front);
      const E = new Soup(), i = Math.round(P.length * .80), q = P[i], e = P[Math.min(P.length - 1, i + 7)]; plate(E, [[0, -.03], [1, -.03], [1, .035], [.55, .060], [.1, .020]], (u, v, s) => { const p = [0, 1, 2].map(k => q.p[k] + (e.p[k] - q.p[k]) * u + q.o[k] * (.034 + (s - .5) * .005)); p[1] = y + v; return p; }); add(E.mirror(), 'kit', PART.front); },
  },
  skirts: {
    calle(M, add) { const S = new Soup(), P = sill(M, M.yS + .015); sweep(S, P, t => { const k = .30 + .70 * ends(t, .10, .10); return [[-.03, .060], [.001, .060], [.010 * k, .048], [.024 * k, .010], [.030 * k, -.018], [.024 * k, -.034], [-.10, -.036]]; }); add(S.mirror(), 'kit', 0); },
    circuito(M, add) {
      const y = M.yS + .010, S = new Soup(), P = sill(M, y); sweep(S, P, t => { const w = .046 + .042 * smooth(.05, .85, t); return [[-.03, .075], [.001, .075], [.012, .062], [.014, -.022], [w, -.025], [w + .005, -.030], [w, -.036], [-.12, -.037]]; });
      const q = P[Math.round(P.length * .86)], e = P.at(-1); plate(S, [[0, -.034], [1, -.034], [1, .100], [.86, .110], [.55, .040]], (u, v, s) => [q.p[0] + (e.p[0] - q.p[0]) * u, y + v, q.p[2] + (e.p[2] - q.p[2]) * u + .074 + (s - .5) * .006]); add(S.mirror(), 'kit', 0);
      const R = new Soup(); for (const t of [.18, .42, .66]) { const p = P[Math.round((P.length - 1) * t)].p; rod(R, [p[0], y + .050, p[2] + .008], [p[0] - .010, y - .026, p[2] + .044], .0035); } add(R.mirror(), 'metal', 0); },
  },
  rear: {
    faldon(M, add) { rearSkirt(M, add, 0); },
    difusor(M, add) {
      rearSkirt(M, add, .47); const s = M.T.spec, y = M.yR, x = M.rear.at(.2, y + .02) + .012, S = new Soup(), n = 10; const at = u => [x + .50 * u, y + .028 - (y + .028 - .150) * u ** .8];
      for (let i = 0; i < n; i++) { const [xa, ya] = at(i / n), [xb, yb] = at((i + 1) / n); S.quad([xa, ya, -.48], [xb, yb, -.48], [xb, yb, .48], [xa, ya, .48], [-.6, -.8, 0]); } S.quad([x, y + .028, -.48], [x, y + .028, .48], [x + .03, y + .055, .48], [x + .03, y + .055, -.48], [-1, .2, 0]); add(S, 'dark', PART.rear);
      const F = new Soup(), pipes = pipesOf(s, M.tips); for (const z of [-.47, -.31, -.155, 0, .155, .31, .47]) { if (pipes.some(e => Math.abs(e - z) < .055)) continue; plate(F, [[-.014, y + .030], [-.026, y - .040], [.02, y - .058], [.36, .148], [.42, .165], [.20, y - .02]], (a, b, k) => [x + a, b, z + (k - .5) * .007]); } add(F, 'kit', PART.rear); },
  },
  spoiler: {
    labio(M, add) { const S = new Soup(), P = roof(M); sweep(S, P, t => { const k = 1 - .55 * smooth(.72, 1, t); return [[-.075, .003], [-.02, .013], [.045 * k, .015], [.092 * k, .030 * k], [.098 * k, .024 * k], [.060 * k, .000], [.0, -.012], [-.05, -.008]]; }); add(S.mirror(), 'kit', 0); },
    techo(M, add) {
      const E = M.edge, e = E[0], z1 = E.at(-1)[2] + .035, y = e[1] + .085, x = e[0] + .075, S = new Soup(), F = tilt(foil(.29, .13, .05), .17); const flap = [...F]; // ala curvada, algo caída hacia los lados
      const n = 24, W = Array.from({ length: n + 1 }, (_, i) => { const z = z1 * i / n; return { p: [x + (E[Math.min(E.length - 1, Math.round(z / .02))][0] - e[0]) * .55, y - .035 * (z / z1) ** 3, z], o: [-1, 0, 0], u: [0, 1, 0] }; }); sweep(S, W, () => flap, false); const q = W.at(-1).p, base = E.at(-1);
      plate(S, [[.035, base[1] - q[1] - .010], [-.02, .030], [-.12, .062], [-.315, .098], [-.325, .040], [-.20, -.045], [base[0] - .02 - q[0], base[1] - q[1] - .075]], (a, b, k) => [q[0] + a, q[1] + b, q[2] - .004 + k * .011 - Math.max(0, -b) * .10]);
      for (const z of [.20]) { const h = M.top.at(e[0] + .05, z) ?? e[1]; plate(S, [[.030, h - y - .012], [.012, .006], [-.13, .020], [-.055, h - y - .015]], (a, b, k) => [x + a, y + b, z + (k - .5) * .010]); } add(S.mirror(), 'kit', 0); },
    curvo(M, add) { fitWing(M, add, 'curvo'); }, calado(M, add) { fitWing(M, add, 'calado'); }, cuello(M, add) { fitWing(M, add, 'cuello'); }, cisne(M, add) { fitWing(M, add, 'cisne'); },
    evo(M, add) { fitWing(M, add, 'evo'); }, tramo(M, add) { fitWing(M, add, 'tramo'); }, marco(M, add) { fitWing(M, add, 'marco'); }, cola(M, add) { fitWing(M, add, 'cola'); },
    gt(M, add) {
      const s = M.T.spec, e = M.edge[0], z1 = s.halfWidth * .84, y = e[1] + .135, x = e[0] + .06, S = new Soup(), F = tilt([...foil(.27, .12, .07)], .13), n = 16, W = Array.from({ length: n + 1 }, (_, i) => ({ p: [x, y + .012 * Math.cos(i / n * PI), z1 * i / n], o: [-1, 0, 0], u: [0, 1, 0] })); sweep(S, W, () => F, false);
      sweep(S, W.map(q => ({ ...q, p: [q.p[0] - .262, q.p[1] + .030, q.p[2]] })), () => [[-.002, 0], [-.002, .022], [.004, .022], [.004, 0]]); plate(S, round(-.315, -.075, .025, .062, .020), (a, b, k) => [x + a, y + b, z1 + k * .007]); add(S.mirror(), 'kit', 0);
      const R = new Soup(), z = .29, ha = M.top.at(e[0] + .16, z) ?? e[1], hb = M.top.at(e[0] + .035, z) ?? e[1]; plate(R, [[.175, ha - y - .006], [.030, hb - y - .008], [-.055, -.012], [-.165, .012], [-.150, -.030], [-.02, -.060], [.05, -.10]].map(([a, b]) => [a, b]), (a, b, k) => [x + a, y + b, z + (k - .5) * .009]); plate(R, round(.02, 0, .19, .034, .008), (a, b, k) => { const h = M.top.at(x + a, z + b - .017) ?? e[1]; return [x + a, h + (k ? .007 : -.004), z + b - .017]; }); add(R.mirror(), 'metal', 0); },
  },
  hood: {
    nervio(M, add) { const [c, f] = hoodSpan(M), S = new Soup(); patch(S, M, c + .08, f - .02, 0, .30, (x, z, u) => { const w = .19 + .06 * u, e = smooth(0, .22, u) * smooth(0, .10, 1 - u); return .021 * e * smooth(w + .018, w - .018, z) - .004 * smooth(w + .012, w + .030, z) - .0004; }, 40, 34); patch(S, M, c + .12, f - .10, .32, .44, (x, z, u) => { const m = .385 - .05 * (1 - u); return .012 * smooth(.030, 0, Math.abs(z - m)) * smooth(0, .2, u) * smooth(0, .2, 1 - u) - .004 * smooth(.020, .034, Math.abs(z - m)); }, 34, 20); add(S.mirror(), 'paint', PART.hood); },
    rejillas(M, add) {
      const [c, f] = hoodSpan(M), x0 = c + (f - c) * .28, x1 = Math.min(x0 + .27, f - .06), D = new Soup(), S = new Soup(), z0 = .20, z1 = .37; patch(D, M, x0, x1, z0, z1, () => .0025, 10, 8); add(D.mirror(), 'dark', PART.hood);
      const rim = (x, z) => Math.max(smooth(.016, .010, x - x0), smooth(.016, .010, x1 - x), smooth(.014, .009, z - z0), smooth(.014, .009, z1 - z)); patch(S, M, x0, x1, z0, z1, (x, z) => { const u = (x - x0 - .016) / ((x1 - x0 - .032) / 6), k = u - Math.floor(u); return Math.max(rim(x, z) * .010, k < .62 ? .003 + .016 * k : -.002) - .0004; }, 90, 18); add(S.mirror(), 'kit', PART.hood); },
    toma(M, add) {
      const [c, f] = hoodSpan(M), x1 = Math.min(c + .66, f - .05), x0 = c + .10, S = new Soup(), D = new Soup(), H = .068, h = (x, z, u) => { const w = .150 + .030 * u, e = smooth(0, .75, u); return H * e * (1 - smooth(w - .040, w + .012, z)) - .0025 * smooth(w, w + .020, z) - .0004; };
      patch(S, M, x0, x1, 0, .21, h, 36, 34); add(S.mirror(), 'kit', PART.hood); // boca: fondo oscuro metido hacia dentro y labio grueso
      const n = 24, y = z => M.top.at(x1, z) ?? 1; for (let i = 0; i < n; i++) { const a = .186 * i / n, b = .186 * (i + 1) / n, ha = h(x1, a, 1), hb = h(x1, b, 1); D.quad([x1 - .022, y(a) - .002, a], [x1 - .022, y(b) - .002, b], [x1 - .022, y(b) + hb, b], [x1 - .022, y(a) + ha, a], [1, 0, 0]); } add(D.mirror(), 'dark', PART.hood);
      const L = new Soup(), P = Array.from({ length: 27 }, (_, i) => { const z = .186 * i / 26; return { p: [x1, y(z) + h(x1, z, 1), z], o: [1, 0, 0], u: [0, 1, 0] }; }); sweep(L, P, () => [[-.04, .001], [-.004, .002], [.007, -.004], [.005, -.012], [-.04, -.012]], false); add(L.mirror(), 'kit', PART.hood); },
  },
  arches: {
    anchas(M, add) {
      const S = new Soup(), B = new Soup(); for (const A of M.T.spec.arch) {
        const at = a => { const x = A.x + A.rx * Math.cos(a), y = A.y + A.ry * Math.sin(a); return [x, y]; }, Q = []; for (let i = 0; i <= 60; i++) { const a = -.36 + (PI + .72) * i / 60, [x, y] = at(a), nx = Math.cos(a) / A.rx, ny = Math.sin(a) / A.ry, l = Math.hypot(nx, ny), n = [nx / l, ny / l], z = M.side.at(x + n[0] * .055, y + n[1] * .055); if (y < M.yS - .03 || z === null) continue; Q.push({ x, y, n, z, a }); }
        for (let r = 0; r < 5; r++) for (let i = 1; i < Q.length - 1; i++) Q[i].z = (Q[i - 1].z + Q[i].z * 2 + Q[i + 1].z) / 4; const out = (q, r) => (M.side.at(q.x + q.n[0] * r, q.y + q.n[1] * r) ?? q.z) - q.z;
        sweep(S, Q.map(q => ({ p: [q.x, q.y, q.z], o: [0, 0, 1], u: [q.n[0], q.n[1], 0] })), (t, i) => { const e = .62 + .38 * ends(t, .10, .10); return [[Math.min(-.002, out(Q[i], .098)) - .004, .098], [out(Q[i], .090) + .003, .090], [.020 * e, .066], [.036 * e, .036], [.043 * e, .012], [.043 * e, .001], [.034 * e, -.004], [-.09, -.003]]; });
        for (let i = 6; i < Q.length - 5; i += 7) { const q = Q[i], e = .62 + .38 * ends(i / (Q.length - 1), .10, .10), g = [q.x + q.n[0] * .055, q.y + q.n[1] * .055, q.z + .026 * e]; disc(B, g, .0085, .005, true); }
      } add(S.mirror(), 'kit', 0); add(B.mirror(), 'metal', 0); },
  },
};
function rearSkirt(M, add, from) { const s = M.T.spec, y = M.yR + .012, pipes = pipesOf(s, M.tips), P = bumper(M, -1, y); for (const side of [1, -1]) { const S = new Soup(), Q = P.filter(q => q.p[2] >= from - .01); if (Q.length < 4) return; sweep(S, Q, (t, i) => { const z = Q[i].p[2] * side, k = (.35 + .65 * smooth(1, .75, t)) * (from ? smooth(-.2, .12, t) : 1), h = Math.min(1, ...pipes.map(e => smooth(.040, .075, Math.abs(e - z)))), d = Math.abs(Q[i].p[0]) > 1.6 ? .012 + (.044 - .012) * h : .044; return [[-.05, .030], [.002, .030], [.014 * k, .016], [.026 * k, -.4 * d], [.028 * k, -.8 * d], [.020 * k, -d], [-.06, -d - .002]]; }); if (side < 0) { const G = new Soup(); S.mirror(); G.p = S.p.slice(S.p.length / 2); G.n = S.n.slice(S.n.length / 2); add(G, 'kit', PART.rear); } else add(S, 'kit', PART.rear); } }
const roof = M => { const n = 26, E = M.edge, L = E.at(-1)[2]; return Array.from({ length: n + 1 }, (_, i) => { const z = L * i / n, k = z / .02, j = Math.min(E.length - 2, Math.floor(k)), t = k - j, p = [0, 1].map(q => E[j][q] + (E[j + 1][q] - E[j][q]) * t), dx = (E[j + 1][0] - E[j][0]) / .02 * smooth(0, .1, z), l = Math.hypot(1, dx); return { p: [p[0], p[1], z], o: [-1 / l, 0, dx / l], u: [0, 1, 0] }; }); };
const hoodSpan = M => { const c = M.T.P.hoodX[0], h = M.T.P.hood[3]; let f = c + .3; while (f < 1.75) { const y = M.top.at(f, .2); if (y === null || y < h + .03) break; f += .01; } return [c, f]; };
/** Trozo de superficie levantado `h(x, z, u)` metros sobre el capó; `u` va de 0 (parabrisas) a 1 (morro). */
function patch(S, M, x0, x1, z0, z1, h, nx, nz) {
  const f = (x, z) => (M.top.at(x, Math.min(z, .8)) ?? 1), Y = []; for (let i = -1; i <= nx + 1; i++) { const r = []; for (let j = -1; j <= nz + 1; j++) { const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz, e = .012; r.push([x, (f(x, Math.abs(z)) * 2 + f(x + e, Math.abs(z)) + f(x - e, Math.abs(z)) + f(x, Math.abs(z + e)) + f(x, Math.abs(z - e))) / 6 + h(clamp(x, x0, x1), Math.abs(z), clamp(i / nx, 0, 1)), z]); } Y.push(r); }
  const N = (i, j) => { const a = Y[i + 1][j], b = Y[i - 1][j], c = Y[i][j + 1], d = Y[i][j - 1]; return [-(a[1] - b[1]) / (a[0] - b[0]), 1, -(c[1] - d[1]) / (c[2] - d[2])]; }; for (let i = 1; i <= nx; i++) for (let j = 1; j <= nz; j++) S.quad(Y[i][j], Y[i + 1][j], Y[i + 1][j + 1], Y[i][j + 1], N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1));
}
function rod(S, a, b, r) { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), t = d.map(v => v / l), s = Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]]; const m = Math.hypot(...u); u = u.map(v => v / m); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], c = i => { const q = i / 8 * 2 * PI; return u.map((v, k) => v * Math.cos(q) + w[k] * Math.sin(q)); }; for (let i = 0; i < 8; i++) { const p = c(i), q = c(i + 1); S.quad(a.map((v, k) => v + p[k] * r), a.map((v, k) => v + q[k] * r), b.map((v, k) => v + q[k] * r), b.map((v, k) => v + p[k] * r), p, q, q, p); } }
function disc(S, [x, y, z], r, h, side = false) { const n = 10, at = (q, k, e) => side ? [x + Math.cos(q) * k, y + Math.sin(q) * k, z + e] : [x + Math.cos(q) * k, y + e, z + Math.sin(q) * k]; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI, o = side ? [0, 0, 1] : [0, 1, 0], m = q => side ? [Math.cos(q), Math.sin(q), .4] : [Math.cos(q), .4, Math.sin(q)]; S.tri(at(0, 0, h), at(a, r * .7, h), at(b, r * .7, h), o); S.quad(at(a, r * .7, h), at(b, r * .7, h), at(b, r, 0), at(a, r, 0), m(a), m(b), m(b), m(a)); } }

const FIN = { negro: { color: '#0d0e10', rough: .40 }, color: { paint: 1 }, carbono: { color: '#15171a', rough: .30, carbon: 1 } }, DARK = { color: '#060607', rough: .92 }, METAL = { color: '#c4c8cc', rough: .28, metal: 1 };
/** Cola de escape `id` a la medida de un modelo, en el sitio del tubo de serie. */
export const tipsOf = (T, id) => id && id !== 'serie' ? (T.tipGeo ||= {})[id] ||= fitTips(T.measure ||= measure(T), id) : null;
/** Malla con todas las piezas montadas en un modelo: {geo, range}, o null si va de serie. */
export function buildKit(T, L) {
  const K = ['front', 'skirts', 'rear', 'spoiler', 'hood', 'arches'], list = K.filter(k => MAKE[k][L[k]]); if (!list.length) return null; const key = K.map(k => L[k]) + L.kit + L.tips, C = T.kits ||= new Map(); if (C.has(key)) return C.get(key);
  const M = T.measure ||= measure(T); M.tips = L.tips; const out = [], add = (S, m, part) => out.push([S.geo(), { ...(m === 'kit' ? FIN[L.kit] : m === 'paint' ? FIN.color : m === 'dark' ? DARK : METAL), part }]); for (const k of list) MAKE[k][L[k]](M, add); const g = pack(out); g.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .7, 0), 3); if (C.size > 40) C.delete(C.keys().next().value); C.set(key, g); return g;
}
