// Todo lo que se ve por fuera además de la chapa: tiradores, retrovisores, rejillas, limpiaparabrisas, pasos de rueda y llantas.
// Solo se ejecuta al preparar los coches (tools/forja.mjs); el resultado se guarda y el juego lo carga ya hecho.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { curve, makeField, makeHit, meshField, smooth, table } from './body.js';
import { archPath } from './common.js';
import { outline, toPoly, hyp, clamp } from './trazo.js';
import { forge } from './forge.js';
const PI = Math.PI;

/** Mallas por material, para acumular geometría. */
export function bag() {
  const G = {}; const put = (g, mat, ao = 1) => { const o = G[mat] ||= { p: [], n: [], o: [], i: [] }, b = o.p.length / 3, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { o.p.push(P.getX(i), P.getY(i), P.getZ(i)); o.n.push(N.getX(i), N.getY(i), N.getZ(i)); o.o.push(typeof ao === 'function' ? ao(P.getX(i), P.getY(i), P.getZ(i)) : ao); } if (g.index) for (const k of g.index.array) o.i.push(b + k); else for (let i = 0; i < P.count; i++) o.i.push(b + i); };
  return { G, put };
}
const geo = (p, i, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); if (n) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); else g.computeVertexNormals(); return g; };
const flipZ = g => { const c = g.clone(); c.scale(1, 1, -1); const ix = c.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } return c; };
const sdf = (f, b, c, e = .001) => { const m = meshField(f, b, c, false, e); return geo(m.P, m.T, m.N); };

export function buildExterior(spec, far = false) {
  const shell = forge(spec, far), H = makeHit(makeField(spec)), smoothSpec = { ...spec, feat: [], folds: [] }, H0 = makeHit(makeField(smoothSpec)), { G, put } = bag(), meta = { bulbs: shell.bulbs };
  const at = H.hit, norm = q => H.grad(q[0], q[1], q[2]);
  if (!far) {
    // pasos de rueda: cuévano y fondo
    for (const A of spec.arch) for (const sz of [1, -1]) {
      const W = archPath(A, .006, .19, 48).map(([x, y]) => [x, y, H0.hit('side', x, y)]).filter(q => q[2]), wp = [], wi = [], zi = spec.halfWidth - .375; let last = spec.halfWidth - .05; W.forEach(([x, y, h], i) => { last = h ? h[2] : last; wp.push(x, y, sz * zi, x, y, sz * (last - .024)); if (i) { const q = i * 2; wi.push(q - 2, q - 1, q, q - 1, q + 1, q); } });
      put(geo(wp, wi), 'dark', (x, y, z) => .35 + .4 * smooth(zi, spec.halfWidth, Math.abs(z))); const sh = new THREE.Shape(); W.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); const cap = new THREE.ShapeGeometry(sh); cap.translate(0, 0, sz * zi); put(cap, 'dark', .3);
    }
    { const pan = new THREE.BoxGeometry(2.8, .08, .86); pan.translate(.06, .245, 0); put(pan, 'dark', .3); }
  }
  const T = {
    H, H0, put, spec,
    // tira pegada a la chapa: camino en una vista, semiancho w (número o función de 0..1), grosor h; `sink`: hundida
    ribbon(view, path, w, h, mat, o = {}) {
      if (far) return; const P = curve(path, false, 14), N = o.n || Math.max(12, Math.min(110, P.length)), K = 8, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const LEN = cum.at(-1), wf = typeof w === 'function' ? w : () => w, hit = o.smooth ? H0.hit : at;
      const S = t => { const d = t * LEN; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; };
      for (const mz of o.one ? [o.one] : o.single ? [1] : [1, -1]) {
        const pos = [], idx = [], cap = o.square ? .0001 : (o.cap ?? wf(0) * .9) / LEN; let ok = true;
        for (let i = 0; i <= N && ok; i++) {
          const t = (1 - Math.cos(i / N * PI)) / 2 * .5 + i / N * .5, c = S(t), e = S(Math.min(1, t + .01)), f = S(Math.max(0, t - .01)); let tx = e[0] - f[0], ty = e[1] - f[1]; const l = hyp(tx, ty) || 1; tx /= l; ty /= l;
          const q = Math.min(1, t / cap, (1 - t) / cap), end = o.square ? (i === 0 || i === N ? 0 : 1) : Math.sqrt(Math.max(0, 1 - (1 - q) ** 2)), W = wf(t) * (o.square ? 1 : .15 + .85 * end);
          for (let k = 0; k <= K; k++) { const s = Math.sin((k / K - .5) * PI), a = c[0] - ty * W * s, b = c[1] + tx * W * s, h0 = hit(view, a, b); if (!h0) { ok = false; break; } const n = norm(h0), z = (k === 0 || k === K ? -.003 : h * (1 - Math.abs(s) ** (o.flat || 5)) ** .5) * (o.square ? end : Math.min(1, .15 + end)) - (end ? 0 : .003) - (o.sink || 0); pos.push(h0[0] + n[0] * z, h0[1] + n[1] * z, mz * (h0[2] + n[2] * z)); }
          if (i) for (let k = 0; k < K; k++) { const q = i * (K + 1) + k, r = q - K - 1; idx.push(r, r + 1, q, r + 1, q + 1, q); }
        }
        if (!ok) { console.warn('tira fuera de la carrocería', spec.id, view, JSON.stringify(path)); return; }
        let g = geo(pos, idx); const c = (N >> 1) * (K + 1) + K / 2, Q = norm([pos[c * 3], pos[c * 3 + 1], Math.abs(pos[c * 3 + 2]) * mz]), nn = g.attributes.normal; if (nn.getX(c) * Q[0] + nn.getY(c) * Q[1] + nn.getZ(c) * Q[2] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g = geo(pos, idx); } put(g, mat);
      }
    },
    // placa de contorno libre pegada a la superficie (o a un plano tangente, `plane`)
    slab(view, pts, h, mat, o = {}) {
      if (far) return; const sh = new THREE.Shape(), Q = o.raw ? pts : outline(pts); Q.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); for (const hh of o.holes || []) { const c = new THREE.Path(); (o.raw ? hh : outline(hh)).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); sh.holes.push(c); }
      const bv = o.bevel ?? Math.min(h * .45, .003), g0 = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.0005, h - bv) + .004, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelOffset: -bv, bevelSegments: 3, curveSegments: 6 }), p0 = g0.attributes.position;
      for (const mz of o.single || o.one ? [1] : [1, -1]) { const p = [], c0 = o.plane && at(view, ...o.plane), n0 = c0 && norm(c0); for (let i = 0; i < p0.count; i++) { let q, n; if (c0) { n = n0; const da = p0.getX(i) - o.plane[0], db = p0.getY(i) - o.plane[1]; q = view === 'side' ? [c0[0] + da, c0[1] + db, c0[2] - (n0[0] * da + n0[1] * db) / n0[2]] : [c0[0] - (n0[1] * db + n0[2] * da) / n0[0], c0[1] + db, c0[2] + da]; } else { q = at(view, p0.getX(i), p0.getY(i)) || [0, 0, 0]; n = norm(q); } const z = p0.getZ(i) - .004 - (o.sink || 0); p.push(q[0] + n[0] * z, q[1] + n[1] * z, mz * (q[2] + n[2] * z)); }
        // caras planas con aristas marcadas: normales por triángulo salvo entre vecinos casi paralelos
        let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const flip = (view === 'side' || view === 'top' ? view === 'top' : view === 'front') !== (mz < 0); if (flip) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const t = a[i + k]; a[i + k] = a[i + 3 + k]; a[i + 3 + k] = t; } } g = mergeVertices(g, 1e-5); g = g.toNonIndexed(); g.computeVertexNormals(); put(crease(g, .6), mat); }
    },
    // tirador: barra redondeada que cruza el hueco de la mano
    handle(view, path, w, out, mat, o = {}) {
      if (far) return; const P = curve(path, false, 12), N = 26, K = 14; const L = P.length - 1, S = t => { const f = t * L, i = Math.min(L - 1, f | 0), k = f - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k]; }; const len = hyp(P[L][0] - P[0][0], P[L][1] - P[0][1]);
      for (const mz of [1, -1]) { const pos = [], idx = []; for (let i = 0; i <= N; i++) { const t = (1 - Math.cos(i / N * PI)) / 2, c = S(t), h = H0.hit(view, c[0], c[1]), n = H0.grad(...h), e = Math.min(t, 1 - t) * len, cap = Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, e / w)) ** 2)), W = w * Math.max(.06, cap) * (o.taper ? 1 - o.taper * t : 1), D = (o.th ?? .009) * Math.max(.06, cap), z = out * (.42 + .58 * smooth(0, .05, e)) - D; let tx = S(Math.min(1, t + .02)), ty = S(Math.max(0, t - .02)); const dx = tx[0] - ty[0], dy = tx[1] - ty[1], l = hyp(dx, dy) || 1, b = [-dy / l, dx / l, 0], bn = b[0] * n[0] + b[1] * n[1], B = [b[0] - bn * n[0], b[1] - bn * n[1], -bn * n[2]];
          for (let k = 0; k < K; k++) { const a = k / K * 2 * PI, ca = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .7, sa = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .7; pos.push(h[0] + B[0] * W * ca + n[0] * (z + D * sa), h[1] + B[1] * W * ca + n[1] * (z + D * sa), mz * (h[2] + B[2] * W * ca + n[2] * (z + D * sa))); if (i) { const q = i * K + k, r = i * K + (k + 1) % K; idx.push(q - K, r - K, q, r - K, r, q); } } }
        for (const [i0, s] of [[0, 1], [N, -1]]) for (let k = 1; k < K - 1; k++) { const a = i0 * K; s > 0 ? idx.push(a, a + k + 1, a + k) : idx.push(a, a + k, a + k + 1); } if (mz < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
        let g = geo(pos, idx); const nn = g.attributes.normal, m = (N >> 1) * K; let s = 0; for (let k = 0; k < K; k++) s += Math.sign(Math.sin(k / K * 2 * PI)) * nn.getZ(m + k) * mz; if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g = geo(pos, idx); } put(g, mat); }
    },
    ball(p, r, mat, sc = [1, 1, 1]) { if (far) return; for (const s of [1, -1]) { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(...sc); g.translate(p[0], p[1], s * p[2]); put(g, mat); if (!p[2]) break; } },
  };
  if (spec.trim) spec.trim(T);
  mirrors(T, meta, far);
  if (!far) details(T, meta);
  return { half: shell.G, full: G, meta };
}
/** Normales suavizadas solo entre caras que forman poco ángulo. */
export function crease(g, ang) {
  const P = g.attributes.position, n = P.count, F = [], key = i => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`, M = new Map(), c = Math.cos(ang);
  for (let t = 0; t < n; t += 3) { const u = [P.getX(t + 1) - P.getX(t), P.getY(t + 1) - P.getY(t), P.getZ(t + 1) - P.getZ(t)], v = [P.getX(t + 2) - P.getX(t), P.getY(t + 2) - P.getY(t), P.getZ(t + 2) - P.getZ(t)], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hyp(...q) || 1e-9; F.push([q[0] / l, q[1] / l, q[2] / l, l]); for (let k = 0; k < 3; k++) { const s = key(t + k); (M.get(s) || M.set(s, []).get(s)).push(t / 3); } }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const f = F[i / 3 | 0], s = [0, 0, 0]; for (const j of M.get(key(i))) { const q = F[j]; if (q[0] * f[0] + q[1] * f[1] + q[2] * f[2] > c) for (let k = 0; k < 3; k++) s[k] += q[k] * q[3]; } const l = hyp(...s) || 1; N.set([s[0] / l, s[1] / l, s[2] / l], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return mergeVertices(g, 1e-5);
}

// ---------- retrovisores ----------
function mirrors(T, meta, far) {
  const { spec, H0, put } = T, q = { w: .105, h: .068, d: .085, sq: 3, taper: .18, tilt: .10, out: .150, up: .040, arm: [.030, .016], ...(spec.mir || {}) }, [mx, my] = spec.mirror, baseY = my + .03, s0 = H0.hit('side', mx, baseY), zS = s0 ? s0[2] : spec.halfWidth;
  // carcasa: por delante, redondeada como un huevo; por detrás, plana con el borde del espejo
  const shape = (y, z) => { const t = z / q.w, hh = q.h * (1 - q.taper * (t + 1) / 2 + (q.belly || 0) * (1 - t * t)); return (Math.abs((y - q.tilt * z) / hh) ** q.sq + Math.abs(t) ** q.sq) ** (1 / q.sq); };
  const f = (x, y, z) => { const r = shape(y, z), u = clamp((x + .012) / q.d, -1, 1), k = u <= 0 ? r : (r * r + Math.max(0, (x + .012) / q.d) ** 2.2) ** (1 / 2.1); const a = (k - 1) * q.h * .8, b = -(x + .034); return Math.max(a, b) + .004 * Math.max(0, 1 - Math.abs(a - b) / .012) ** 2; };
  const cup = (x, y, z) => { const a = f(x, y, z), b = -Math.max((shape(y, z) - .87) * q.h, x + .018, -.05 - x); return Math.max(a, b) + .0015 * Math.max(0, 1 - Math.abs(a - b) / .006) ** 2; };
  const c = far ? .020 : Math.min(.0048, q.h * .078), g = sdf(cup, [-.06, -q.h * 1.35 - .02, -q.w - .02, q.d + .02, q.h * 1.35 + .02, q.w + .02], c), y0 = baseY + q.up, z0 = zS + q.out;
  for (const s of [1, -1]) {
    const m = s < 0 ? flipZ(g) : g.clone(); m.rotateY(-s * .06); m.translate(mx + .01, y0, s * z0); put(m, spec.mirrorPaint ? 'paint' : 'plastic');
    if (!far) { const L = Math.max(.06, q.out - q.w + .052), arm = sdf((x, y, z) => { const t = clamp((z + .015) / L, 0, 1), w = q.arm[0] * (1.35 - .5 * t), h = q.arm[1] * (1.25 - .3 * t), yy = y - q.up * .8 * smooth(.15, 1, t), xx = x - .020 * t; return Math.max((Math.sqrt((xx / w) ** 2 + (yy / h) ** 2) - 1) * h, -z - .015, z - L + .03); }, [-.07, -.05, -.05, .07, .10, L], .0075); const a = s < 0 ? flipZ(arm) : arm; a.translate(mx + .012, baseY - .006, s * zS); put(a, 'black'); }
    const ms = new THREE.Shape(); for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI, cs = Math.cos(a), sn = Math.sin(a), e = v => Math.sign(v) * Math.abs(v) ** (2 / q.sq), t = e(cs) * .865, hh = q.h * (1 - q.taper * (t + 1) / 2 + (q.belly || 0) * (1 - t * t)), z = t * q.w, y = e(sn) * hh * .865 + q.tilt * z; i ? ms.lineTo(z, y) : ms.moveTo(z, y); }
    (meta.mirrors ||= []).push({ side: s < 0 ? 'L' : 'R', pts: ms.getPoints(1).map(p => [p.x, p.y]), at: [mx + .01 - .022, y0, s * z0], w: q.w, h: q.h, pos: [mx - .05, y0, s * (z0 + .02)] });
  }
}

// ---------- limpiaparabrisas, escape, antena, matrículas ----------
function details(T, meta) {
  const { spec, H0, put } = T, hit = H0.hit;
  const sweep = (pts, w, h, mat) => { // perfil rectangular a lo largo de puntos {p, n}
    const pos = [], idx = []; pts.forEach(({ p, n, k = 1 }, i) => { const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(pts.length - 1, i + 1)].p, t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hyp(...t), s = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]].map(q => q / l); for (const [u, v] of [[-1, 0], [-.6, 1], [.6, 1], [1, 0]]) pos.push(...[0, 1, 2].map(j => p[j] + s[j] * u * w * k + n[j] * v * h)); if (i) for (let q = 0; q < 3; q++) { const c = i * 4 + q; idx.push(c - 4, c, c - 3, c - 3, c, c + 1); } });
    const g = geo(pos, idx).toNonIndexed(); g.computeVertexNormals(); put(crease(g, .5), mat); };
  const along = (view, A, B, N, up, bow = 0) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = A[0] + (B[0] - A[0]) * t, b = A[1] + (B[1] - A[1]) * t, h = hit(view, a, b) || [a, 1, b], n = H0.grad(...h), o = (typeof up === 'function' ? up(t) : up) + bow * Math.sin(t * PI); return { p: h.map((q, j) => q + n[j] * o), n }; });
  // delanteros: escobilla apoyada en la base de la luna (curva `base`: [z, x]) y brazo desde el torpedo
  const base = spec.wipers.base, BX = z => { const a = Math.abs(z); let i = 1; while (i < base.length - 1 && base[i][0] < a) i++; const [z0, x0] = base[i - 1], [z1, x1] = base[i], t = clamp((a - z0) / (z1 - z0), 0, 1); return x0 + (x1 - x0) * t; };
  for (const { from, to, pivot, gap = [.02, .05] } of spec.wipers.arms) { const M = 22, bl = Array.from({ length: M + 1 }, (_, i) => { const t = i / M, z = from + (to - from) * t, x = BX(z) - gap[0] - (gap[1] - gap[0]) * t, h = hit('top', x, z), n = H0.grad(...h); return { p: h.map((q, j) => q + n[j] * .004), n }; }); sweep(bl, .0045, .010, 'black');
    const h0 = hit('top', ...pivot), n0 = H0.grad(...h0), end = bl[M >> 1], N = 12, arm = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, x = h0[0] + (end.p[0] - h0[0]) * t, z = h0[2] + (end.p[2] - h0[2]) * t, h = hit('top', x, z), n = H0.grad(...h); return { p: h.map((q, j) => q + n[j] * (.012 + .008 * Math.sin(t * PI))), n, k: 1.5 - .9 * t }; }); sweep(arm, .0085, .007, 'black'); const g = new THREE.CylinderGeometry(.012, .015, .022, 18); g.rotateZ(-Math.atan2(n0[0], n0[1])); g.translate(h0[0], h0[1] + .008, h0[2]); put(g, 'black'); }
  { const [z0, z1, y0, y1] = spec.rwiper, A = [z0, y0], B = [z1, y1], n = [-1, 0, 0]; const L = (a, b, up, N = 14) => Array.from({ length: N + 1 }, (_, i) => { const t = i / N, z = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, h = hit('rear', Math.abs(z), y), g = H0.grad(...h); return { p: [h[0] + g[0] * up, h[1] + g[1] * up, z], n: g }; }); sweep(L([z0 + (z1 - z0) * .12, y0 + (y1 - y0) * .12 + .012], [z1, y1 + .012], .004), .0045, .009, 'black'); sweep(L(A, [z0 + (z1 - z0) * .62, y0 + (y1 - y0) * .62 + .010], .014).map((q, i) => ({ ...q, k: 1.6 - i / 14 * .9 })), .009, .008, 'black'); const h = hit('rear', Math.abs(z0), y0), g = new THREE.SphereGeometry(.024, 20, 12); g.scale(.75, 1, 1); g.translate(h[0] - .004, h[1], z0); put(g, 'black'); }
  if (spec.exhaust) { const g = new THREE.CylinderGeometry(.026, .026, .18, 24, 1, true); g.rotateZ(PI / 2 - .06); g.translate(...spec.exhaust); put(g, 'exhaust'); const d = new THREE.CircleGeometry(.0255, 20); d.rotateY(-PI / 2); d.translate(spec.exhaust[0] - .02, spec.exhaust[1], spec.exhaust[2]); put(d, 'dark', .3); }
  { const [ax, len, rot] = spec.antenna, h = hit('top', ax, 0)[1], g = new THREE.CylinderGeometry(.0014, .0034, len ?? .42, 8); g.translate(0, (len ?? .42) / 2, 0); g.rotateZ(rot ?? .95); g.translate(ax, h, 0); put(g, 'black'); const b = new THREE.SphereGeometry(.020, 16, 10); b.scale(1.7, .75, 1); b.translate(ax - .004, h, 0); put(b, 'black'); }
  meta.plates = [[spec.plateF, 1], [spec.plateR, -1]].map(([p, s]) => { const h = hit(s > 0 ? 'front' : 'rear', 0, p[1]), g = H0.grad(...h); return { s, x: h[0] + s * (spec[s > 0 ? 'plateFo' : 'plateRo'] ?? .012), y: p[1], tilt: s > 0 ? -.05 : -spec.plateRtilt }; });
  for (const p of meta.plates) { const g = new THREE.BoxGeometry(.532, .124, .010); g.rotateX(p.tilt); g.rotateY(p.s * PI / 2); g.translate(p.x - p.s * .003, p.y, 0); put(g, 'black'); }
  meta.badges = spec.badges.map(([t, view, a, b, w, h, off, font]) => { const q = H0.hit(view, Math.abs(a), b), n = H0.grad(...q); if (a < 0) { q[2] *= -1; n[2] *= -1; } return { t, q, n, w, h, off: off ?? .003, font }; });
  { const y = spec.third, q = hit('rear', 0, y); meta.third = [q[0] - (spec.thirdOut ?? .001), y]; }
}

// ---------- llanta: disco con relieve y huecos recortados ----------
/** rim: { prof: [[radio, z]...], holes: [{ pts, n, a0 }], n } ; `pts` en metros, x = radio, y = hacia los lados */
export function buildRim(spec, far) {
  const r = spec.rimR, q = spec.rim, z0 = spec.tyreW / 2 * .80, h1 = table(q.prof), relief = q.relief, holes = (q.holes || []).flatMap(o => { const P = outline(o.pts); return Array.from({ length: o.n }, (_, i) => { const a = (o.a0 || 0) + i / o.n * 2 * PI + (o.pair ? (i % 2 ? -1 : 1) * o.pair : 0), c = Math.cos(a), s = Math.sin(a), Q = P.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]); const cx = Q.reduce((t, p) => t + p[0], 0) / Q.length, cy = Q.reduce((t, p) => t + p[1], 0) / Q.length, R = Math.max(...Q.map(p => hyp(p[0] - cx, p[1] - cy))); return { P: Q, cx, cy, R, r: o.r ?? .003, depth: o.depth ?? .022 }; }); });
  const Z = (x, y) => { const d = hyp(x, y); return z0 + h1(d) + (relief ? relief(d, Math.atan2(y, x)) : 0); }, nrm = (x, y) => { const e = .0006, a = (Z(x + e, y) - Z(x - e, y)) / (2 * e), b = (Z(x, y + e) - Z(x, y - e)) / (2 * e), l = hyp(a, b, 1); return [-a / l, -b / l, 1 / l]; };
  const V = [], tg = []; const D = (h, x, y) => { const l = hyp(x - h.cx, y - h.cy) - h.R; return l > .02 ? l : toPoly(h.P, x, y); }; const R1 = r + .002, NR = far ? 9 : 44, NA = far ? 40 : 168; let T = [];
  V.push([0, 0]); tg.push([]); for (let i = 1; i <= NR; i++) for (let k = 0; k < NA; k++) { const d = R1 * i / NR, a = (k + (i % 2) / 2) / NA * 2 * PI; V.push([d * Math.cos(a), d * Math.sin(a)]); tg.push([]); }
  const id = (i, k) => i === 0 ? 0 : 1 + (i - 1) * NA + (k + NA) % NA; for (let k = 0; k < NA; k++) T.push(0, id(1, k), id(1, k + 1)); for (let i = 1; i < NR; i++) for (let k = 0; k < NA; k++) { const o = i % 2; const a = id(i, k), b = id(i, k + 1), c = id(i + 1, k), d = id(i + 1, k + 1); if (o) T.push(a, d, b, a, c, d); else T.push(a, c, b, b, c, d); }
  holes.forEach((h, hi) => { const O = [], off = far ? 0 : h.r, val = new Map(), v = i => { let x = val.get(i); if (x === undefined) { x = D(h, ...V[i]) - off; val.set(i, x); } return x; }, mid = new Map();
    const cross = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mid.get(k); if (m !== undefined) return m; let lo = 0, hi2 = 1; const A = V[a], B = V[b], sA = v(a) < 0; for (let i = 0; i < 16; i++) { const t = (lo + hi2) / 2; (D(h, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t) - off < 0) === sA ? lo = t : hi2 = t; } V.push([A[0] + (B[0] - A[0]) * lo, A[1] + (B[1] - A[1]) * lo]); m = V.length - 1; tg.push([hi, ...tg[a].filter(q => tg[b].includes(q))]); val.set(m, 0); mid.set(k, m); return m; };
    for (let t = 0; t < T.length; t += 3) { const w = [T[t], T[t + 1], T[t + 2]]; if (Math.min(...w.map(i => hyp(V[i][0] - h.cx, V[i][1] - h.cy))) > h.R + .03) { O.push(...w); continue; } const s = w.map(v), n = s.filter(x => x < 0).length; if (!n) { O.push(...w); continue; } if (n === 3) continue; let k = 0; while ((s[k] < 0) !== (n === 1)) k++; const [a, b, c] = [w[k], w[(k + 1) % 3], w[(k + 2) % 3]], m = cross(a, b), p = cross(a, c); if (n === 1) O.push(m, b, c, m, c, p); else O.push(a, m, p); } T = O; });
  const g = { p: [], n: [], i: [], o: [] }, map = new Map(), push = (p, n, a) => { g.p.push(...p); g.n.push(...n); g.o.push(a); return g.p.length / 3 - 1; }, get = i => { let k = map.get(i); if (k === undefined) { const [x, y] = V[i], d = hyp(x, y); k = push([x, y, Z(x, y)], nrm(x, y), 1 - .35 * smooth(r * .94, r, d)); map.set(i, k); } return k; };
  const E = new Map(); for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { g.i.push(get(T[t + k])); const a = T[t + k], b = T[t + (k + 1) % 3], q = b * 1e6 + a; E.has(q) ? E.delete(q) : E.set(a * 1e6 + b, [a, b]); }
  if (!far) { const rows = new Map(), row = (i, hi) => { const key = i + ':' + hi; let R = rows.get(key); if (R) return R; const h = holes[hi], [x, y] = V[i], e = .0004, gx = D(h, x + e, y) - D(h, x - e, y), gy = D(h, x, y + e) - D(h, x, y - e), l = -hyp(gx, gy) || 1, t = [gx / l, gy / l, 0], n = nrm(x, y), p = [x, y, Z(x, y)]; R = []; for (let k = 0; k <= 3; k++) { const a = k / 3 * PI / 2, c = Math.cos(a), s = Math.sin(a); R.push(push([0, 1, 2].map(j => p[j] + t[j] * h.r * s - n[j] * h.r * (1 - c)), [0, 1, 2].map(j => n[j] * c + t[j] * s), 1 - .1 * k)); } const b = [0, 1, 2].map(j => p[j] + t[j] * h.r - n[j] * h.r); R.push(push(b, t, .75), push([b[0], b[1], b[2] - h.depth], t, .3)); rows.set(key, R); return R; };
    for (const [a, b] of E.values()) { const c = tg[a].find(q => tg[b].includes(q)); if (c === undefined) continue; const A = row(a, c), B = row(b, c); for (let k = 0; k < 5; k++) if (k !== 3) g.i.push(A[k], B[k], B[k + 1], A[k], B[k + 1], A[k + 1]); } }
  // orientación hacia fuera
  for (let t = 0; t < g.i.length; t += 3) { const [a, b, c] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], w = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]; if ((u[1] * w[2] - u[2] * w[1]) * g.n[a] + (u[2] * w[0] - u[0] * w[2]) * g.n[a + 1] + (u[0] * w[1] - u[1] * w[0]) * g.n[a + 2] < 0) { const k = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = k; } }
  const cover = []; for (let i = 0; i <= 48; i++) { const d = r * i / 48; let n = 0; for (let k = 0; k < 180; k++) { const a = k / 180 * 2 * PI, x = d * Math.cos(a), y = d * Math.sin(a); if (!holes.some(h => D(h, x, y) < 0)) n++; } cover.push(+(n / 180).toFixed(3)); }
  return { g, cover, dish: Array.from({ length: 15 }, (_, i) => +(z0 + h1((r - .004) * i / 14)).toFixed(4)) };
}
