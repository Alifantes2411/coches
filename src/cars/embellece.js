// Embellecedores del paso de rueda: rematan los faldones con una moldura que sube por el paso de rueda, y hacen que las aletas y las molduras del taller bajen hasta el faldón y se unan a él.
import * as THREE from 'three';
import { tiraDe } from './piezas.js';
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

/** Borde de cada paso de rueda, de delante a atrás por arriba: [{ x, y, n, z, k }], con `n` hacia fuera de la rueda, `z` la chapa y `k` lo que se estrecha si el capó va a ras. Se mide una vez por modelo. */
export function pasos(M) {
  return M.pasos ||= M.T.spec.arch.map(A => {
    const e2 = 2 / (A.n || 2), pw = v => Math.sign(v) * Math.abs(v) ** e2, at = a => [A.x + A.rx * pw(Math.cos(a)), A.y + A.ry * pw(Math.sin(a))], Q = []; for (let i = 0; i <= 60; i++) { const a = -.36 + (PI + .72) * i / 60, [x, y] = at(a), q = v => Math.sign(v) * Math.abs(v) ** (2 - e2), nx = q(Math.cos(a)) / A.rx, ny = q(Math.sin(a)) / A.ry, l = Math.hypot(nx, ny), n = [nx / l, ny / l], lip = r => M.side.at(x + n[0] * r, y + n[1] * r), near = [.012, .022, .034].map(lip).filter(v => v !== null); let z = lip(.055); if (near.length) z = Math.max(z ?? -9, Math.max(...near) - .012); if (y < M.yS - .03 || z === null) continue;
      // con el capó a ras del paso de rueda, la aleta se estrecha para no doblarse sobre él
      let k = .098; while (k > .040 && (lip(k) ?? -9) < z - .045) k -= .004; Q.push({ x, y, n, z, a, k: k / .098 }); }
    for (let r = 0; r < 5; r++) for (let i = 1; i < Q.length - 1; i++) Q[i].z = (Q[i - 1].z + Q[i].z * 2 + Q[i + 1].z) / 4; for (let r = 0; r < 6; r++) { const K = Q.map(q => q.k); for (let i = 0; i < Q.length; i++) Q[i].k = Math.min(K[i], (K[Math.max(0, i - 1)] + K[i] + K[Math.min(K.length - 1, i + 1)]) / 3); }
    return Q; });
}

/** Los dos extremos de un faldón ya hecho, de lo que ocupa junto a cada rueda: { y0, y1, z } de abajo, arriba y lo más saliente. `g`: su malla principal, sin las aletas que lleve sueltas. */
function extremos(M, g) {
  const [b, a] = M.sill, E = [a, b].map(() => ({ y0: 9, y1: -9, z: 0 })); // [detrás, delante]
  if (g) { const P = g.attributes.position.array; for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2]; if (z < 0) continue; const e = Math.abs(x - a) < .045 ? E[0] : Math.abs(x - b) < .045 ? E[1] : null; if (!e) continue; e.y0 = Math.min(e.y0, P[i + 1]); e.y1 = Math.max(e.y1, P[i + 1]); e.z = Math.max(e.z, z); } }
  return [E[1], E[0]].map(e => e.y1 > 0 ? { ...e, y1: Math.min(e.y1, M.yS + .10) } : null); // [paso de delante, paso de atrás]
}

/** Camino del embellecedor `i` (0 el de delante, 1 el de atrás) desde la punta del faldón, subiendo por el paso de rueda. `f`: 1 a la altura del faldón, 0 ya en la chapa. */
function camino(M, i, U) {
  const s = i ? 1 : -1, Q = pasos(M)[i], L = i ? [...Q] : [...Q].reverse(), alto = Math.max(M.yS + .035, Math.min(U.y1, M.yS + .11)); while (L.length > 12 && L[0].y < alto - .01) L.shift(); const q = L[0], y0 = U.y0 - .003, n = Math.max(3, Math.ceil((q.y - y0) / .024)), P = [];
  for (let j = 0; j < n; j++) { const t = j / n, y = lerp(y0, q.y, t), w = smooth(0, 1, t), a = lerp(s, q.n[0], w), b = lerp(0, q.n[1], w), l = Math.hypot(a, b); P.push({ x: q.x, y, n: [a / l, b / l], z: q.z, k: 1 }); } const R = [...P, ...L.map(v => ({ ...v }))];
  let d = 0; R.forEach((v, j) => { if (j) d += Math.hypot(v.x - R[j - 1].x, v.y - R[j - 1].y); v.d = d; v.f = 1 - smooth(U.y1 - .015, U.y1 + .085, v.y); }); return R;
}
const marco = q => ({ p: [q.x, q.y, q.z], o: [0, 0, 1], u: [q.n[0], q.n[1], 0] });
/** Lo que sale la chapa, contando desde `z`, a las distancias `D` del borde del paso de rueda y en cada punto del camino; suavizado, para que lo que se apoye en ella no haga olas. */
export function chapa(M, R, D) {
  const u = R.map(() => 0); /* lo último medido más cerca de la rueda, para donde ya no hay chapa */ return D.map(r => { let C = R.map((q, j) => { const v = M.side.at(q.x + q.n[0] * Math.max(r, .014), q.y + q.n[1] * Math.max(r, .014)); return v === null ? u[j] : u[j] = clamp(v - q.z, -.08, .045); }); for (let k = 0; k < 3; k++) C = C.map((_, j) => Math.max(...C.slice(Math.max(0, j - 1), j + 2))); for (let k = 0; k < 5; k++) C = C.map((v, j) => (C[Math.max(0, j - 1)] + 2 * v + C[Math.min(C.length - 1, j + 1)]) / 4); return C; });
}

/** Remate de un faldón: moldura que lo abraza por la punta, sube pegada al paso de rueda y se va afinando hasta fundirse con la chapa. */
export function remata(M, H, L, add) {
  const { Soup, sweep } = H, U = extremos(M, L[0]), LARGO = .30, D = [.002, .014, .026, .038, .050, .062]; M.union = U; if (M.aletas) return; const S = new Soup();
  U.forEach((u, i) => { if (!u) return; const R = camino(M, i, u), top = R.findIndex(q => q.f < .02), d1 = R[Math.max(0, top)].d + LARGO, P = R.filter(q => q.d <= d1); if (P.length < 6) return; const C = chapa(M, P, D), z = u.z + .003, base = (j, r) => { const k = clamp((r - D[0]) / .012, 0, D.length - 1.001), a = Math.floor(k); return lerp(C[a][j], C[a + 1][j], k - a); }, sube = j => Math.max(...C.slice(1, 4).map(c => c[j]));
    sweep(S, P.map(marco), (_, j) => { const q = P[j], v = smooth(d1, d1 - LARGO, q.d), a = .70 + .30 * smooth(0, .030, q.d), g = .016 * v, w = lerp(.010 + .040 * v, .062, q.f), l = (z - q.z) * a, en = (r, s, dz) => lerp(base(j, r) + g * s - .0015, Math.max(l, sube(j) + .004) - dz, q.f); return [[en(w, 0, .016) - .003, w], [en(w * .93, .45, .005), w * .93], [en(w * .70, 1, 0), w * .70], [en(w * .30, 1, 0), w * .30], [en(.003, .75, .002), .003], [en(0, .35, .008), -.001], [lerp(base(j, 0) - .006 - .045 * v, -.055, q.f), 0]]; }); });
  if (S.p.length) add(S.mirror(), 'kit', 0);
}

/** Paso de rueda para una aleta o una moldura: si hay faldón, baja hasta él y no se afina por ese lado. Cada punto trae `e`, el grueso que le toca, y `mas`, lo que sale de más para tapar la punta del faldón. */
export function borde(M, i) {
  const u = M.union?.[i], Q = pasos(M)[i], ends = (t, a) => smooth(0, a, t); if (!u) return Q.map((q, j) => { const t = j / (Q.length - 1); return { ...q, f: 0, e: .62 + .38 * Math.min(1, ends(t, .10), ends(1 - t, .10)), mas: 0 }; });
  const R = camino(M, i, u), D = R.at(-1).d; return R.map(q => ({ ...q, e: lerp(.62, 1, Math.min(1, ends((D - q.d) / D, .10))) * (.80 + .20 * smooth(0, .03, q.d)), mas: q.f * Math.max(0, u.z + .003 - q.z) }));
}

/** La punta libre de un embellecedor sigue el borde de verdad de la chapa, que por debajo del eje no se cierra tanto como el círculo; donde ya no hay chapa, se acaba. `L` acaba en esa punta. */
function puntaLibre(M, i, L) {
  const A = M.T.spec.arch[i], s = i ? -1 : 1, j0 = L.findLastIndex(q => q.y >= A.y + .01), R = L.slice(0, j0 + 1); for (const q of L.slice(j0 + 1)) { const z0 = M.side.at(A.x + s * (A.rx + .060), q.y); if (z0 === null || z0 < q.z - .07) break; let d = A.rx + .055; for (; d > A.rx * .84; d -= .005) { const v = M.side.at(A.x + s * d, q.y); if (v === null || v < z0 - .035) break; } const x = A.x + s * Math.min(d + .004, A.rx + .030), z = Math.max(...[.014, .026, .038].map(r => M.side.at(x + s * r, q.y) ?? -9)); if (z < 0) break; R.push({ ...q, x, z: Math.min(q.z, z), n: [s, 0] }); }
  for (let r = 0; r < 12; r++) for (let j = Math.max(1, j0 - 5); j < R.length; j++) { const a = R[j - 1], b = R[Math.min(R.length - 1, j + 1)], q = R[j]; for (const k of ['x', 'z']) q[k] = (a[k] + 2 * q[k] + b[k]) / 4; q.n = [(a.n[0] + 2 * q.n[0] + b.n[0]) / 4, (a.n[1] + 2 * q.n[1] + b.n[1]) / 4]; } return R;
}

/** Embellecedor modelado en Blender (tools/blender/tuning.py) alrededor de los cuatro pasos de rueda: empieza en el faldón, si lo hay, y sigue la chapa. */
export function fitPaso(M, add, id) {
  const q = tiraDe(id); if (!q) return; const D = [.002, .014, .026, .038, .050, .062, .074, .086, .098], T = Math.max(...Object.values(q.mallas).map(g => { const A = g.attributes.position.array; let m = 0; for (let i = 2; i < A.length; i += 3) m = Math.max(m, A[i]); return m; })), ancho = Math.max(...Object.values(q.mallas).map(g => { const A = g.attributes.position.array; let m = 0; for (let i = 0; i < A.length; i += 3) if (A[i] < .15) m = Math.max(m, A[i + 1]); return m; })), abre = Math.max(1, .066 / ancho);
  const R = pasos(M).map((_, i) => { let L = borde(M, i); if (!M.union?.[i] && !i) L.reverse(); L = puntaLibre(M, i, L); let d = 0; L.forEach((v, j) => { if (j) d += Math.hypot(v.x - L[j - 1].x, v.y - L[j - 1].y); v.d = d; v.sube = (v.f || 0) * Math.max(0, v.mas - T * .55); }); return { L, d, C: chapa(M, L, D) }; }); // todos empiezan por el lado del faldón
  for (const [m, g] of Object.entries(q.mallas)) add({ geo: () => {
    const A = g.attributes.position.array, N = g.attributes.normal.array, I = g.index?.array, nv = A.length / 3, c = I ? I.length : nv, V = new Float32Array(nv * 6), p = new Float32Array(c * 12), v = new Float32Array(c * 12);
    R.forEach(({ L, d, C }, w) => { const n = L.length - 1;
      for (let i = 0; i < nv; i++) { const s = clamp(A[i * 3] / q.largo, 0, 1) * d; let h = 0, z = n; while (z - h > 1) { const k = h + z >> 1; if (L[k].d > s) z = k; else h = k; } const a = L[h], b = L[h + 1], t = clamp((s - a.d) / (b.d - a.d || 1), 0, 1), fa = lerp(a.f || 0, b.f || 0, t), r0 = A[i * 3 + 1], r = r0 > 0 ? r0 * lerp(1, abre, fa) : r0, o = A[i * 3 + 2], f = clamp((r - D[0]) / .012, 0, D.length - 1.001), k = Math.floor(f), c0 = lerp(C[k][h], C[k][h + 1], t), c1 = lerp(C[k + 1][h], C[k + 1][h + 1], t), F = 1 - fa, base = lerp(c0, c1, f - k) * F, cae = r > D[0] ? (c1 - c0) / .012 * F : 0;
        let nx = lerp(a.n[0], b.n[0], t), ny = lerp(a.n[1], b.n[1], t); const l = Math.hypot(nx, ny); nx /= l; ny /= l; const dx = w ? -ny : ny, dy = w ? nx : -nx, x0 = N[i * 3], z0 = N[i * 3 + 2], y0 = N[i * 3 + 1] - z0 * cae, e = i * 6, m = Math.hypot(x0, y0, z0) || 1; // el sentido del recorrido: hacia delante en la rueda de delante y hacia atrás en la de atrás
        V[e] = lerp(a.x, b.x, t) + nx * r; V[e + 1] = lerp(a.y, b.y, t) + ny * r; V[e + 2] = lerp(a.z, b.z, t) + base + o + (o > -.02 ? lerp(a.sube, b.sube, t) : 0); V[e + 3] = (dx * x0 + nx * y0) / m; V[e + 4] = (dy * x0 + ny * y0) / m; V[e + 5] = z0 / m; }
      for (let i = 0; i < c; i++) for (let s = 0; s < 2; s++) { const j = i % 3, to = (i - j + (!w === !s || !j ? j : 3 - j) + c * (s + 2 * w)) * 3, e = (I ? I[i] : i) * 6, k = s ? -1 : 1; p[to] = V[e]; p[to + 1] = V[e + 1]; p[to + 2] = V[e + 2] * k; v[to] = V[e + 3]; v[to + 1] = V[e + 4]; v[to + 2] = V[e + 5] * k; } });
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(v, 3)); return G; } }, m, 0);
}
