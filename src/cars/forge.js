// Forja de carrocerías (solo se ejecuta al preparar los coches, con tools/forja.mjs; el juego carga el resultado).
// Parte la superficie del coche en piezas de verdad: cada panel, luna, faro o moldura es una malla aparte con el canto
// redondeado y pared hacia dentro, así que las ranuras, los marcos y las rejillas tienen hueco, sombra y brillo propios.
import { makeField, meshField, archD } from './body.js';
import { VIEW, hyp, clamp, outline, bbox, indexed, scaleFan } from './trazo.js';

/** Recoge las piezas que declara cada coche en `panels(F)`. */
export function collect(spec) {
  const L = [], add = o => (L.push({ r: .002, lift: 0, depth: .012, ...o }), L.at(-1));
  const shape = (view, pts) => { const P = outline(scaleFan(view, pts)), B = bbox(P), X = indexed(P, true); return { view, P, B, d: (u, v) => { const m = .06; if (u < B[0] - m || u > B[2] + m || v < B[1] - m || v > B[3] + m) return .06; return X.poly(u, v); } }; };
  const line = (view, pts, w) => { const P = outline(scaleFan(view, pts), false), B = bbox(P), X = indexed(P, false); return { view, P, B, open: true, d: (u, v) => { const m = .06 + w; if (u < B[0] - m || u > B[2] + m || v < B[1] - m || v > B[3] + m) return .06; return X.line(u, v).d - w; } }; };
  const F = {
    L, spec,
    /** pieza de contorno cerrado */
    part: (mat, view, pts, o = {}) => add({ mat, shape: shape(view, pts), ...o }),
    /** ranura entre paneles */
    gap: (view, pts, o = {}) => add({ mat: 'dark', shape: line(view, pts, (o.w ?? .0042) / 2), gap: true, lift: -.011, r: 0, depth: 0, rn: o.rn ?? .0023, ...o }),
    /** luna: junta de goma y cristal algo hundido. `band`: franja negra serigrafiada */
    window(view, pts, o = {}) { const s = shape(view, pts); add({ mat: o.seal || 'rubber', shape: s, r: .003, lift: o.lift ?? -.0012, ...o.sealOpt }); if (o.band) add({ mat: 'gloss', shape: { ...s, d: (u, v) => s.d(u, v) + (o.rim ?? .009) }, r: .0008, lift: o.glassLift ?? -.004, depth: .003 }); add({ mat: 'glass', shape: { ...s, d: (u, v) => s.d(u, v) + (o.band ? o.band + (o.rim ?? .009) : o.rim ?? .012) }, r: o.band ? 0 : .001, rn: o.band ? 0 : .001, lift: o.glassLift ?? -.004, depth: 0 }); },
    /** hueco (rejilla, toma): canto redondeado del vecino y fondo negro */
    hole: (view, pts, o = {}) => add({ mat: 'dark', shape: shape(view, pts), lift: -(o.deep ?? .055), r: 0, rn: o.edge ?? .005, wall: o.wall ?? (o.deep ?? .055), depth: 0, hole: true, ...o }),
    /** piloto trasero: junta oscura alrededor y tulipa */
    tail(view, pts, o = {}) { const s = shape(view, pts); add({ mat: 'rubber', shape: { ...s, d: (u, v) => s.d(u, v) - .0026 }, r: .001, rn: .0022, lift: -.0045, depth: 0 }); return add({ mat: 'lensR', shape: s, r: .003, rn: .0008, lift: .0008, depth: .008, res: .012, ...o }); },
    /** faro: cristal, carcasa y reflectores */
    lamp: (view, pts, o) => add({ mat: 'lens', shape: shape(view, pts), r: .0018, lift: .0005, depth: .004, lampO: o, cells: (o.cells || []).map(c => ({ ...c, shape: shape(c.view || 'front', c.pts || Array.from({ length: 24 }, (_, i) => [c.c[0] + c.R * Math.cos(i / 24 * 2 * Math.PI), c.c[1] + (c.Ry || c.R) * Math.sin(i / 24 * 2 * Math.PI)])) })), ...o.opt }),
  };
  spec.panels(F); return L;
}

// ---------- corte de mallas ----------
export function forge(spec, far = false) {
  const f = makeField(spec), layers = collect(spec), folds = (f.folds || []).filter(q => !q.noCut);
  const P = [], N = [], tags = []; const E = .0015;
  const grad = (x, y, z, e = E) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hyp(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  const snap = (p, k = 3) => { for (let i = 0; i < k; i++) { const g = grad(p[0], p[1], p[2], .003), d = f(p[0], p[1], p[2]) / Math.max(.35, g[3]); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d; } return p; };
  const vert = (p, tg) => { const g = grad(p[0], p[1], p[2]); P.push(p); N.push(g); tags.push(tg); return P.length - 1; };
  const cell = far ? .05 : .026, zn = Math.ceil(.955 / cell) * cell; let T;
  { const m = meshField(f, [-2.12, .08, -zn, 2.18, 1.62, zn], cell, true); for (let i = 0; i < m.P.length; i += 3) vert([m.P[i], m.P[i + 1], m.P[i + 2]], []); T = m.T; }
  // --- distancia de un vértice a una pieza, medida sobre la chapa
  const raw = (S, p, n) => { const V = VIEW[S.view]; if (!V.ok(p[0], p[1], p[2], n)) return .06; const q = V.uv(p[0], p[1], p[2]); return S.d(q[0], q[1]); };
  const basis = n => { const a = Math.abs(n[2]) < .8 ? [0, 0, 1] : [1, 0, 0], u = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]], l = hyp(...u); u[0] /= l; u[1] /= l; u[2] /= l; return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]]; };
  const gradS = (d, p, n) => { const [u, v] = basis(n), e = .0006, a = (d([p[0] + u[0] * e, p[1] + u[1] * e, p[2] + u[2] * e], n) - d([p[0] - u[0] * e, p[1] - u[1] * e, p[2] - u[2] * e], n)) / (2 * e), b = (d([p[0] + v[0] * e, p[1] + v[1] * e, p[2] + v[2] * e], n) - d([p[0] - v[0] * e, p[1] - v[1] * e, p[2] - v[2] * e], n)) / (2 * e); return [u[0] * a + v[0] * b, u[1] * a + v[1] * b, u[2] * a + v[2] * b]; };
  const dist = d => (p, n) => { const v = d(p, n); if (Math.abs(v) > .045) return v; const g = gradS(d, p, n); return v / clamp(hyp(...g), .3, 1.6); };
  const cutters = []; const cutter = (d, o) => { cutters.push({ d, D: dist(d), cache: new Float32Array(1 << 19).fill(NaN), ...o }); return cutters.length - 1; };
  const val = (c, i) => { const C = cutters[c]; if (i >= C.cache.length) { const n = new Float32Array(C.cache.length * 2).fill(NaN); n.set(C.cache); C.cache = n; } let v = C.cache[i]; if (v !== v) { v = C.D(P[i], N[i]); C.cache[i] = v; } return v; };
  // refino: las aristas largas que pasan cerca de un corte o donde la chapa se curva
  const refine = (T, want) => { const mid = new Map(), key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a;
    const cut = (a, b) => { const k = key(a, b); let r = mid.get(k); if (r !== undefined) return r; if (!want(a, b)) { mid.set(k, -1); return -1; } const A = P[a], B = P[b]; r = vert(snap([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]), []); mid.set(k, r); return r; };
    const O = []; for (let t = 0; t < T.length; t += 3) { let v = [T[t], T[t + 1], T[t + 2]], e = [cut(v[0], v[1]), cut(v[1], v[2]), cut(v[2], v[0])]; const n = (e[0] >= 0) + (e[1] >= 0) + (e[2] >= 0);
      if (!n) O.push(...v); else if (n === 3) O.push(v[0], e[0], e[2], e[0], v[1], e[1], e[2], e[1], v[2], e[0], e[1], e[2]); else { while (n === 1 ? e[0] < 0 : e[2] >= 0) { v = [v[1], v[2], v[0]]; e = [e[1], e[2], e[0]]; } if (n === 1) O.push(v[0], e[0], v[2], e[0], v[1], v[2]); else O.push(e[0], v[1], e[1], v[0], e[0], e[1], v[0], e[1], v[2]); } } return O; };
  const elen = (a, b) => hyp(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]);
  const cosA = Math.cos(far ? .22 : .06); const bend = (a, b) => N[a][0] * N[b][0] + N[a][1] * N[b][1] + N[a][2] * N[b][2] < cosA && elen(a, b) > (far ? .03 : .009);
  T = refine(T, bend); if (!far) { T = refine(T, bend); }
  // corta (o solo parte) la malla por la línea de nivel `off` de un corte; devuelve los triángulos de dentro (sg<0) y/o fuera
  const slice = (T, c, off, keep) => {
    const C = cutters[c], mid = new Map(), key = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a, vv = i => { const v = val(c, i) - off; return Math.abs(v) < 4e-7 ? 0 : v; };
    const cross = (a, b) => { const k = key(a, b); let r = mid.get(k); if (r !== undefined) return r; let va = vv(a), vb = vv(b), A = P[a], B = P[b], lo = 0, hi = 1, t = va / (va - vb), p, n; const sA = va < 0;
      for (let it = 0; it < 5; it++) { p = snap([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], 2); if (C.sym) p[2] = 0; n = grad(...p); const v = C.D(p, n) - off; if (Math.abs(v) < 4e-6) break; if ((v < 0) === sA) { lo = t; va = v; } else { hi = t; vb = v; } t = va === vb ? (lo + hi) / 2 : clamp(lo + (hi - lo) * va / (va - vb), lo + (hi - lo) * .04, hi - (hi - lo) * .04); }
      r = vert(p, [c, ...tags[a].filter(q => tags[b].includes(q))]); val(c, r); C.cache[r] = off; mid.set(k, r); return r; };
    const I = [], O = []; const lim = C.lim; for (let t = 0; t < T.length; t += 3) { { const a = val(c, T[t]) - off, b = val(c, T[t + 1]) - off, d = val(c, T[t + 2]) - off; if (a > 4e-7 && b > 4e-7 && d > 4e-7) { if (keep !== 'in') O.push(T[t], T[t + 1], T[t + 2]); continue; } if (a < -4e-7 && b < -4e-7 && d < -4e-7) { if (keep !== 'out') I.push(T[t], T[t + 1], T[t + 2]); continue; } } const v = [T[t], T[t + 1], T[t + 2]], s = v.map(vv); if (lim && !lim(v)) { (s[0] + s[1] + s[2] < 0 ? I : O).push(...v); continue; }
      const neg = s.filter(q => q < 0).length, zero = s.filter(q => q === 0).length; if (neg === 0) { O.push(...v); continue; } if (neg + zero === 3) { I.push(...v); continue; }
      // un vértice a un lado y dos al otro (o uno justo encima)
      let r = 0; if (zero === 1) { while (s[r] !== 0) r++; } else { const lone = neg === 1; while ((s[r] < 0) !== lone) r++; }
      const [a, b, d] = [v[r], v[(r + 1) % 3], v[(r + 2) % 3]], sb = s[(r + 1) % 3]; if (zero === 1) { const m = cross(b, d); (sb < 0 ? I : O).push(a, b, m); (sb < 0 ? O : I).push(a, m, d); continue; }
      const m = cross(a, b), n = cross(a, d), one = s[r] < 0 ? I : O, two = s[r] < 0 ? O : I; one.push(a, m, n); if (elen(m, d) < elen(n, b)) two.push(m, b, d, m, d, n); else two.push(m, b, n, b, d, n); }
    return keep === 'in' ? I : keep === 'out' ? O : [...I, ...O]; };
  // mitad derecha (z >= 0): la otra es su reflejo
  T = slice(T, cutter(p => p[2], { sym: true, plain: true }), 0, 'out'); for (let i = 0; i < P.length; i++) if (P[i][2] === 0) { N[i][2] = 0; const l = hyp(N[i][0], N[i][1]) || 1; N[i][0] /= l; N[i][1] /= l; }
  // piezas -> cortes
  const arch = cutter(p => p[1] < .95 ? archD(spec, p[0], p[1]) : .06, { arch: true });
  const floor = cutter((p, n) => p[1] < .36 ? (n[1] + .80) * .10 + Math.max(0, p[1] - .26) : .06, { plain: true });
  for (const L of layers) { L.c = cutter((p, n) => raw(L.shape, p, n), { L }); for (const q of L.cells || []) q.cut = cutter((p, n) => raw(q.shape, p, n), { L, cell: q }); }
  const act = far ? layers.filter(L => !L.gap && !L.fine) : layers; // de lejos no hacen falta ni ranuras ni detalles finos
  const near = far ? .030 : .0115, all = [arch, ...act.map(L => L.c)];
  const step = (a, b, lim) => { const l = elen(a, b); if (l < lim) return false; for (const c of all) { const x = val(c, a), y = val(c, b), rr = cutters[c].L ? (cutters[c].L.rn ?? cutters[c].L.r) : .004; if ((x - rr) * (y - rr) <= 0 || (x + rr) * (y + rr) <= 0 || Math.min(Math.abs(x), Math.abs(y)) < l * .3) return true; } return false; };
  if (!far) T = refine(T, (a, b) => step(a, b, near * 1.7)); T = refine(T, (a, b) => step(a, b, near));
  // ninguna arista puede saltar por encima de una pieza estrecha (una ranura, una lama): si la cruza entera, se parte
  const thin = act.filter(L => !far || L.lampO).map(L => L.c), hop = (a, b) => { const l = elen(a, b); if (l < .0022) return false; for (const c of thin) { const C = cutters[c], rr = C.L.rn ?? C.L.r, x = val(c, a) - rr, y = val(c, b) - rr; if (x > 0 && y > 0 && x + y < l * 1.25) for (const t of [.5, .28, .72]) { const p = [0, 1, 2].map(k => P[a][k] + (P[b][k] - P[a][k]) * t), n = [0, 1, 2].map(k => N[a][k] + (N[b][k] - N[a][k]) * t); if (C.D(p, n) - rr < 0) return true; } } return false; };
  for (let k = 0; k < (far ? 1 : 3); k++) T = refine(T, hop);
  for (const L of act) if (L.res) for (let k = 0; k < 2; k++) T = refine(T, (a, b) => elen(a, b) > L.res && (val(L.c, a) < .01 || val(L.c, b) < .01));
  // aristas vivas: se parte la malla justo por la línea
  if (!far) for (const q of folds) { const c = cutter((p, n) => { if (!VIEW[q.view].ok(p[0], p[1], p[2], n)) return .06; const u = VIEW[q.view].uv(...p); return q.sd(u[0], u[1]); }, { fold: q, plain: true }); cutters[c].D = cutters[c].d; cutters[c].lim = v => v.every(i => { if (!VIEW[q.view].ok(P[i][0], P[i][1], P[i][2], N[i])) return false; const u = VIEW[q.view].uv(...P[i]); return q.inside(u[0], u[1]); }); T = slice(T, c, 0, 'both'); }

  // ---------- salida ----------
  const G = {}; const grp = m => G[m] ||= { p: [], n: [], o: [], i: [] };
  const occ = (p, n) => { let s = 0; for (const [h, w] of [[.03, .28], [.08, .32], [.18, .30]]) s += w * clamp(1 - f(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h) / h, 0, 1); const g = clamp((.55 - p[1]) / .45, 0, 1) * clamp(.35 - n[1], 0, 1); return clamp(1 - s * .9 - g * .45, .1, 1); };
  const sideOf = (i, ctr) => { let k = ''; for (const c of tags[i]) if (cutters[c].fold) { const u = VIEW[cutters[c].fold.view].uv(...ctr); k += cutters[c].fold.sd(u[0], u[1]) < 0 ? 'a' : 'b'; } return k; };
  const emit = (T, L, o = {}) => {
    const g = grp(o.mat || L.mat), map = new Map(), lift = o.lift ?? L.lift, F = typeof lift === 'function' ? lift : () => lift; const pos = i => { const h = F(P[i], N[i]); return h.length ? h : [P[i][0] + N[i][0] * h, P[i][1] + N[i][1] * h, P[i][2] + N[i][2] * h]; };
    const push = (p, n, a) => { g.p.push(p[0], p[1], Math.abs(p[2]) < 2e-5 ? 0 : p[2]); g.n.push(n[0], n[1], n[2]); g.o.push(a); return g.p.length / 3 - 1; };
    const get = (i, ctr) => { const k = i + sideOf(i, ctr); let r = map.get(k); if (r !== undefined) return r; let n = N[i]; if (k !== '' + i) { const d = [ctr[0] - P[i][0], ctr[1] - P[i][1], ctr[2] - P[i][2]], l = hyp(...d) || 1, q = snap([P[i][0] + d[0] / l * .0022, P[i][1] + d[1] / l * .0022, P[i][2] + d[2] / l * .0022], 1); n = grad(q[0], q[1], q[2], .0009); if (P[i][2] === 0) { n[2] = 0; } }
      if (o.nrm) n = o.nrm(P[i], N[i]); r = push(pos(i), n, o.ao ?? (far ? 1 : occ(P[i], N[i]))); map.set(k, r); return r; };
    const E = new Map(); for (let t = 0; t < T.length; t += 3) { const v = [T[t], T[t + 1], T[t + 2]]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; const c = [0, 1, 2].map(k => (P[v[0]][k] + P[v[1]][k] + P[v[2]][k]) / 3); g.i.push(get(v[0], c), get(v[1], c), get(v[2], c)); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], q = b * 4194304 + a; if (E.has(q)) E.delete(q); else E.set(a * 4194304 + b, [a, b]); } }
    if (far || o.flat) return; // canto y pared en los bordes
    const rows = new Map(), row = (i, c) => { const k = i + ':' + c; let r = rows.get(k); if (r) return r; const C = cutters[c], own = C.L === L && !C.cell, rad = o.r ?? (C.arch ? .004 : own ? L.r : C.L.rn ?? C.L.r), dep = C.arch ? .028 : own ? L.depth : C.L.wall ?? Math.max(L.depth, .012 - Math.min(0, C.L.lift)); const gr = gradS(C.d, P[i], N[i]), l = hyp(...gr) || 1, s = own ? 1 : -1, t = gr.map(q => q / l * s), n = N[i], p = pos(i), A = o.ao ?? occ(P[i], N[i]); if (P[i][2] === 0) t[2] = 0;
      r = []; const K = rad > .004 ? 5 : rad > .0012 ? 3 : 1; if (rad > 0) for (let k = 0; k <= K; k++) { const a = k / K * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); r.push(push([0, 1, 2].map(j => p[j] + t[j] * rad * sa - n[j] * rad * (1 - ca)), [0, 1, 2].map(j => n[j] * ca + t[j] * sa), A * (1 - .25 * k / K))); }
      if (dep > 0) { const b = [0, 1, 2].map(j => p[j] + t[j] * rad - n[j] * rad); r.push(push(b, t, A * (C.arch || own && L.lift > .004 ? .7 : .45))); r.push(push([0, 1, 2].map(j => b[j] - n[j] * dep), t, C.arch ? .3 : .02)); } r.K = rad > 0 ? K : -1; rows.set(k, r); return r; };
    for (const [a, b] of E.values()) { const c = tags[a].find(q => tags[b].includes(q) && !cutters[q].plain && !cutters[q].fold); if (c === undefined) continue; const A = row(a, c), B = row(b, c); for (let k = 0; k < A.length - 1; k++) { if (k === A.K) continue; g.i.push(A[k], B[k + 1], B[k], A[k], A[k + 1], B[k + 1]); } }
  };
  const overlap = (a, b) => { if (a.shape.view !== b.shape.view) return true; const m = .03, A = a.shape.B, B = b.shape.B; return A[0] - m < B[2] && B[0] - m < A[2] && A[1] - m < B[3] && B[1] - m < A[3]; };
  const lampSet = far ? [] : act.filter(L => L.lampO);
  // chapa: lo que no se lleva ninguna pieza
  let body = slice(T, floor, 0, 'out'); body = slice(body, arch, .004, 'out'); emit(slice(slice(T, floor, 0, 'in'), arch, .004, 'out'), { mat: 'dark', lift: 0, r: 0, depth: 0 }, { flat: true, ao: .5 });
  const clip0 = T => slice(slice(T, floor, 0, 'out'), arch, .004, 'out'); const base = { mat: 'paint', lift: 0, r: .002, depth: .012 };
  for (const L of act) body = slice(body, L.c, far ? 0 : L.rn ?? L.r, 'out'); emit(body, base);
  act.forEach((L, k) => {
    let m = []; for (let t = 0; t < T.length; t += 3) if (Math.min(val(L.c, T[t]), val(L.c, T[t + 1]), val(L.c, T[t + 2])) < 0) m.push(T[t], T[t + 1], T[t + 2]);
    m = slice(m, L.c, far ? 0 : -L.r, 'in'); if (!L.hole) m = clip0(m); for (let j = k + 1; j < act.length; j++) if (overlap(L, act[j])) m = slice(m, act[j].c, far ? 0 : act[j].rn ?? act[j].r, 'out'); if (!m.length) { console.warn(spec.id, 'pieza vacía', L.mat, L.shape.view, JSON.stringify(L.shape.B.map(q => +q.toFixed(3)))); return; }
    if (far && L.lampO) { emit(m, L, { mat: 'reflector', lift: 0 }); return; } emit(m, L, L.gap || L.hole ? { flat: true, ao: L.hole ? .5 : .15 } : {});
  });
  if (far) { let s = slice(T, arch, .004, 'out'); for (const L of act) if (L.mat === 'glass') s = slice(s, L.c, 0, 'out'); emit(s, { mat: 'shadow', lift: 0 }, { ao: 1 }); } // malla cerrada para la sombra
  // tapizado de montantes y techo: tapa por dentro los cantos de las piezas y remata cada ventana con su marco
  if (!far) { const W = spec.wipers.base, bx = z => { let i = 1; while (i < W.length - 1 && W[i][0] < z) i++; const [z0, x0] = W[i - 1], [z1, x1] = W[i]; return x0 + (x1 - x0) * clamp((z - z0) / (z1 - z0), 0, 1); };
    const IN = .031, zone = cutter(p => Math.max(spec.beltY - .06 - p[1], p[0] - bx(p[2]) - .02 - .5 * clamp(p[2] - .42, 0, .16)), { plain: true }), lunas = act.filter(L => L.mat === 'glass').map(L => L.c); let s = slice(T, zone, 0, 'in'); for (const c of lunas) s = slice(s, c, .006, 'out');
    emit(s, { mat: 'forro', lift: -IN, r: 0, depth: 0 }, { flat: true, ao: .9, nrm: (p, n) => n.map(q => -q) });
    const g = grp('forro'), E = new Map(); for (let t = 0; t < s.length; t += 3) for (let k = 0; k < 3; k++) { const a = s[t + k], b = s[t + (k + 1) % 3], q = b * 4194304 + a; E.has(q) ? E.delete(q) : E.set(a * 4194304 + b, [a, b]); }
    const rows = new Map(), row = (i, c) => { const k = i + ':' + c; let r = rows.get(k); if (r) return r; const t = gradS(cutters[c].d, P[i], N[i]), l = -hyp(...t) || 1, n = N[i]; for (let j = 0; j < 3; j++) t[j] /= l; if (P[i][2] === 0) t[2] = 0;
      r = [[0, IN, 0], [.0025, IN - .001, .7], [.004, IN - .004, 1.5], [.004, .006, 1.5]].map(([a, h, w]) => { const c = Math.cos(w), d = Math.sin(w); g.p.push(...[0, 1, 2].map(j => P[i][j] - n[j] * h + t[j] * a)); g.n.push(...[0, 1, 2].map(j => t[j] * d - n[j] * c)); g.o.push(h < .01 ? .45 : .85); return g.p.length / 3 - 1; }); rows.set(k, r); return r; };
    for (const [a, b] of E.values()) { const c = tags[a].find(q => tags[b].includes(q) && lunas.includes(q)); if (c === undefined) continue; const A = row(a, c), B = row(b, c); for (let k = 0; k < 3; k++) g.i.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]); } }
  // interior de los faros
  const bulbs = [];
  for (const L of lampSet) { const o = L.lampO; let m = []; for (let t = 0; t < T.length; t += 3) if (Math.min(val(L.c, T[t]), val(L.c, T[t + 1]), val(L.c, T[t + 2])) < 0) m.push(T[t], T[t + 1], T[t + 2]); m = slice(m, L.c, -.0025, 'in'); m = clip0(m); const back = o.back ?? .022;
    let car = m; for (const q of L.cells) car = slice(car, q.cut, 0, 'out'); emit(car, { mat: o.mat || 'housing', lift: -back, r: 0, depth: 0 }, { r: 0, ao: 1, flat: true });
    { // faldón entre el borde del cristal y la carcasa
      const g = grp(o.skirt || 'housing'), E = new Map(); for (let t = 0; t < m.length; t += 3) for (let k = 0; k < 3; k++) { const a = m[t + k], b = m[t + (k + 1) % 3], q = b * 4194304 + a; E.has(q) ? E.delete(q) : E.set(a * 4194304 + b, [a, b]); }
      for (const [a, b] of E.values()) { if (!tags[a].includes(L.c) || !tags[b].includes(L.c)) continue; const R = [a, b].map(i => { const t = gradS(cutters[L.c].d, P[i], N[i]), l = -hyp(...t) || 1, n = t.map(q => q / l), r = []; for (const h of [-.001, -back]) { g.p.push(...[0, 1, 2].map(j => P[i][j] + N[i][j] * h)); g.n.push(...n); g.o.push(h < -.01 ? .5 : 1); r.push(g.p.length / 3 - 1); } return r; }); g.i.push(R[0][0], R[1][0], R[1][1], R[0][0], R[1][1], R[0][1]); } }
    for (const q of L.cells) { const c = slice(m, q.cut, 0, 'in'); if (!c.length) { console.warn(spec.id, 'reflector vacío', JSON.stringify(q.c)); continue; } if (q.skin) { emit(c, { mat: q.mat || 'refO', r: 0, depth: 0, lift: -q.skin }, { flat: true, ao: 1 }); continue; } let x0 = 9; for (const i of c) x0 = Math.min(x0, P[i][0]); x0 -= q.in ?? .012; const Rz = q.R || .06, Ry = q.Ry || Rz, d = q.d ?? Rz * .7, k = Math.min(1, q.fit ?? 1);
      const X = (y, z) => { const r2 = ((z - q.c[0]) / Rz) ** 2 + ((y - q.c[1]) / Ry) ** 2; return x0 - d * (1 - Math.min(1.6, r2)) * k; };
      emit(c, { mat: q.mat || 'reflector', r: 0, depth: 0, lift: 0 }, { flat: true, ao: 1, lift: p => [X(p[1], p[2]), p[1], p[2]], nrm: p => { const a = 2 * d * k * (p[2] - q.c[0]) / Rz ** 2, b = 2 * d * k * (p[1] - q.c[1]) / Ry ** 2, l = hyp(1, a, b); return [1 / l, -b / l, -a / l]; } });
      { // pared del túnel desde la carcasa hasta el reflector
        const g = grp(q.tube || o.skirt || 'housing'), E = new Map(); for (let t = 0; t < c.length; t += 3) for (let e = 0; e < 3; e++) { const a = c[t + e], b = c[t + (e + 1) % 3], w = b * 4194304 + a; E.has(w) ? E.delete(w) : E.set(a * 4194304 + b, [a, b]); }
        for (const [a, b] of E.values()) { if (!tags[a].includes(q.cut) || !tags[b].includes(q.cut)) continue; const R = [a, b].map(i => { const dz = P[i][2] - q.c[0], dy = P[i][1] - q.c[1], l = -hyp(dz, dy) || 1, r = []; for (const h of [0, 1]) { const w = h ? [X(P[i][1], P[i][2]), P[i][1], P[i][2]] : [0, 1, 2].map(j => P[i][j] - N[i][j] * back); g.p.push(...w); g.n.push(0, dy / l, dz / l); g.o.push(h ? .55 : 1); r.push(g.p.length / 3 - 1); } return r; }); g.i.push(R[0][0], R[1][0], R[1][1], R[0][0], R[1][1], R[0][1]); } }
      if (q.bulb !== false) bulbs.push({ x: x0 - d * k, y: q.c[1], z: q.c[0], r: Math.min(Rz, Ry), d, kind: q.bulb || 'main' }); } }
  // el sentido de giro debe coincidir con la normal
  let tri = 0; for (const k in G) { const g = G[k]; for (let t = 0; t < g.i.length; t += 3) { const [a, b, c] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; const s = (uy * vz - uz * vy) * (g.n[a] + g.n[b] + g.n[c]) + (uz * vx - ux * vz) * (g.n[a + 1] + g.n[b + 1] + g.n[c + 1]) + (ux * vy - uy * vx) * (g.n[a + 2] + g.n[b + 2] + g.n[c + 2]); if (s < 0) { const q = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = q; } } tri += g.i.length / 3; }
  return { G, bulbs, tri };
}
