// Cálculo de la deformación de los coches 3D. `nucleo` es una función cerrada, sin nada de fuera, para poder ejecutarla en un Worker (se le pasa su propio texto): el hilo del juego
// solo manda el golpe y recibe las mallas ya calculadas. Si no hay Worker, la misma función trabaja en el hilo principal.
export function nucleo(responde) {
  const { abs, min, max, sqrt, exp, floor, sin, cos, hypot, imul, round } = Math, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  // ruido de caras planas: rejilla girada, sin suavizar, como la chapa arrugada
  const AZAR = new Float32Array(4096); { let s = 1234567; for (let i = 0; i < 4096; i++) { s = imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; s ^= s >>> 13; AZAR[i] = (s >>> 0) / 4294967296; } }
  const az = (x, y, z) => AZAR[(x * 73 + y * 1361 + z * 2473) & 4095];
  function caras(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), u = x - i, v = y - j, w = z - k, a = az(i, j, k), b = az(i + 1, j, k), c = az(i, j + 1, k), d = az(i + 1, j + 1, k), e = az(i, j, k + 1), f = az(i + 1, j, k + 1), g = az(i, j + 1, k + 1), h = az(i + 1, j + 1, k + 1), p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v; return m + (r + (s - r) * v - m) * w; }
  const onda = t => { t -= floor(t); return t < .5 ? t * 4 - 1 : 3 - t * 4; };
  const RIGIDAS = /^(Headlight|Taillight|SideMirror|Engine|Steering_Wheel|Tire|Rim|Brake_Disc|Wheel)/, LUNA = /^Glass_/, OUT = new Float64Array(5), OU2 = new Float64Array(5), coches = {};

  /** Parte las aristas largas para que la chapa tenga con qué arrugarse. Decide por arista, así que las juntas no se abren. */
  function refina(A, I, largo, pasos = 3) {
    for (let paso = 0; paso < pasos; paso++) {
      const P = A.P, L2 = largo * largo, n = P.length / 3, medio = new Map(), T = [], nuevos = [];
      const parte = (a, b) => { const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2]; if (dx * dx + dy * dy + dz * dz < L2) return -1; const k = a < b ? a * 1048576 + b : b * 1048576 + a; let m = medio.get(k); if (m === undefined) { m = n + nuevos.length / 2; nuevos.push(a, b); medio.set(k, m); } return m; };
      for (let i = 0; i < I.length; i += 3) {
        const a = I[i], b = I[i + 1], c = I[i + 2], x = parte(a, b), y = parte(b, c), z = parte(c, a), k = (x >= 0) + (y >= 0) * 2 + (z >= 0) * 4;
        if (!k) T.push(a, b, c); else if (k === 7) T.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (k === 1) T.push(a, x, c, x, b, c); else if (k === 2) T.push(a, b, y, a, y, c); else if (k === 4) T.push(a, b, z, z, b, c); else if (k === 3) T.push(x, b, y, a, x, y, a, y, c); else if (k === 6) T.push(y, c, z, a, b, y, a, y, z); else T.push(a, x, z, x, b, c, x, c, z);
      }
      if (!nuevos.length) break;
      const m = nuevos.length / 2;
      for (const [k, s] of [['P', 3], ['N', 3], ['U', 2], ['C', 4]]) { const v = A[k], q = new Float32Array((n + m) * s); q.set(v); for (let i = 0; i < m; i++) { const a = nuevos[i * 2] * s, b = nuevos[i * 2 + 1] * s; for (let c = 0; c < s; c++) q[(n + i) * s + c] = (v[a + c] + v[b + c]) / 2; } A[k] = q; }
      if (A.F) { const v = A.F, q = new Int16Array((n + m) * 4); q.set(v); for (let i = 0; i < m; i++) { const a = nuevos[i * 2] * 4, b = nuevos[i * 2 + 1] * 4, o = (n + i) * 4; q[o] = (v[a] + v[b]) / 2; q[o + 1] = (v[a + 1] + v[b + 1]) / 2; q[o + 2] = (v[a + 2] + v[b + 2]) / 2; q[o + 3] = v[a + 3]; } A.F = q; }     // sitio de fábrica: la clase y la normal cifrada no se promedian
      I = T;
    }
    return I;
  }
  /** Une los vértices que solo se separan por la textura: comparten la normal al recalcularla. */
  function grupos(P, N) {
    const n = P.length / 3; let t = 1; while (t < n * 2) t <<= 1; const H = new Int32Array(t).fill(-1), G = new Int32Array(n), q = v => round(v * 4000);
    for (let i = 0; i < n; i++) {
      const x = q(P[i * 3]), y = q(P[i * 3 + 1]), z = q(P[i * 3 + 2]); let h = (imul(x, 73856093) ^ imul(y, 19349663) ^ imul(z, 83492791)) & t - 1;
      for (;;) { const j = H[h]; if (j < 0) { H[h] = i; G[i] = i; break; } if (q(P[j * 3]) === x && q(P[j * 3 + 1]) === y && q(P[j * 3 + 2]) === z && N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > .8) { G[i] = j; break; } h = h + 1 & t - 1; }
    }
    return G;
  }
  function normales(P, I, G, out) {
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const g = G[I[i + k]] * 3; out[g] += x; out[g + 1] += y; out[g + 2] += z; } }
    for (let g = 0; g < out.length; g += 3) { const l = hypot(out[g], out[g + 1], out[g + 2]); if (l > 1e-20) { out[g] /= l; out[g + 1] /= l; out[g + 2] /= l; } } return out;
  }
  /** Prepara una malla: copia de trabajo, chapa afinada y normales de partida. */
  function viva(q) {
    if (q.P) return q; const n0 = q.P0.length / 3, N = new Float32Array(n0 * 3); for (let i = 0; i < n0; i++) for (let k = 0; k < 3; k++) N[i * 3 + k] = q.Nq[i * 4 + k] / q.esc; q.tipo = q.Nq.constructor;
    if (q.refina) { const A = { P: q.P0, N, U: q.U, C: q.C, F: q.F }, I = refina(A, q.I, .042), n = A.P.length / 3; q.I = n < 65536 ? new Uint16Array(I) : new Uint32Array(I); q.P0 = A.P; q.N0 = A.N; if (n > n0) { const c = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) c[i] = round(A.C[i]); q.base = { I: q.I.slice(), U: A.U, C: c, F: A.F }; } } else q.N0 = N;
    const n = q.n = q.P0.length / 3; delete q.Nq; delete q.U; delete q.C; delete q.F; q.P = q.P0.slice(); q.N = new q.tipo(n * 4); q.D = new Uint8Array(n * 4); for (const t of q.trozos) { if (t.nv < 0) t.nv = n; if (t.metal) for (let i = t.v; i < t.v + t.nv; i++) q.D[i * 4 + 3] = 255; }
    q.G = grupos(q.P0, q.N0); q.B0 = normales(q.P0, q.I, q.G, new Float32Array(n * 3)); q.B1 = new Float32Array(n * 3); return q;
  }
  /** Recalcula las normales y manda la malla. */
  function sube(K, q) {
    const { P, N, N0, I, G, B0, B1, esc } = q; q.sucia = false; B1.fill(0); normales(P, I, G, B1);
    for (let i = 0; i < G.length; i++) { const k = G[i] * 3, j = i * 3, o = i * 4, x = N0[j] + B1[k] - B0[k], y = N0[j + 1] + B1[k + 1] - B0[k + 1], z = N0[j + 2] + B1[k + 2] - B0[k + 2], l = esc / (hypot(x, y, z) || 1); N[o] = x * l; N[o + 1] = y * l; N[o + 2] = z * l; }
    const r = { t: 'malla', c: K.c, e: K.e, k: q.k, P: P.slice(), N: N.slice(), D: q.D.slice() }, tr = [r.P.buffer, r.N.buffer, r.D.buffer]; if (q.base) { r.base = q.base; tr.push(q.base.I.buffer, q.base.U.buffer, q.base.C.buffer); if (q.base.F) tr.push(q.base.F.buffer); q.base = null; } responde(r, tr);
  }
  const limpia = K => { for (const q of K.mallas) if (q?.sucia) sube(K, q); };

  // ------------------------------------------------------------------ campo de deformación
  /** Rigidez del coche en cada punto para un golpe de lado o de arriba: larguero, pilares y techo ceden mucho menos que la puerta. */
  function cede(K, C, x, y, z) {
    const m = K.m, D = K.caja.Door_FL; let k = 1;
    if (C.la > .35) { const yb = D?.[1] ?? .3, cab = sm(-m.eje - .1, -m.eje + .3, z) * (1 - sm(m.zCab - .1, m.zCab + .35, z)); k *= 1 - C.la * (.62 * (1 - sm(yb - .06, yb + .14, y)) + .72 * sm(m.cintura - .02, m.alto - .10, y)) * (.4 + .6 * cab); k *= 1 - C.la * .38 * (exp(-(((z - m.zCab + .10) / .12) ** 2)) + exp(-(((z - (D?.[2] ?? -.2)) / .11) ** 2))) * cab; }
    if (C.fr > .35 && y > m.cintura) k *= 1 - .75 * C.fr * sm(m.cintura + .05, m.cintura + .30, y) * (C.front ? 1 : .55); return k;
  }
  /** Desplazamiento en (x, y, z), punto actual, con (x0, y0, z0) el de fábrica (para que los pliegues vayan pegados a la chapa). out = [dx, dy, dz, arruga, golpe directo]. */
  function en(K, C, x, y, z, x0, y0, z0, liso, out) {
    const nx = C.n[0], ny = C.n[1], nz = C.n[2], S = C.S, qx = x - C.c[0], qy = y - C.c[1], qz = z - C.c[2], s = qx * nx + qy * ny + qz * nz - C.s0; out[0] = out[1] = out[2] = out[3] = out[4] = 0; if (s > C.L * 1.02 || C.D < 1e-4) return false;
    const a = qx * C.u[0] + qz * C.u[2] - C.a0, b = qy, ea = max(0, abs(a) - S.a), eb = max(0, abs(b) - S.b); let D = C.D; if (S.cuña) D = max(0, D - min(abs(a), .5) * S.cuña * .55);
    const w = exp(-((ea / C.lu) ** 2)) * (C.lv > 8 ? 1 : exp(-((eb / C.lv) ** 2))); if (w < .004) return false; D *= w * cede(K, C, x, y, z); if (D < 2e-4) return false;
    const t = max(0, s) / C.L, r = 1 - min(1, t), g = r ** 1.32, av = D * g; let dx = nx * av, dy = ny * av, dz = nz * av;
    const eps = D / C.L * 1.32 * r ** .32, camp = 4 * r * (1 - r);      // acortamiento de la chapa en este punto
    // hacia fuera del coche, sin saltos: lados → x, arriba → y, morro y zaga → z
    const m = K.m; let ox = (x0 / m.W) ** 5, oy = y0 > .45 ? ((y0 - .45) / (m.cintura - .42)) ** 4 : -.25 * (1 - y0 / .45), oz = ((z0 - (m.F + m.B) / 2) / ((m.F - m.B) / 2)) ** 9; const ol = hypot(ox, oy, oz) + .02; ox /= ol; oy /= ol; oz /= ol;
    let cresta = .5; const frontal = 1 - abs(ox * nx + oy * ny + oz * nz); let bu = .30 * D * camp * frontal; bu += (1 - w) * w * 4 * C.D * .10 * frontal;
    if (!liso) {
      const px = .77 * x0 + .42 * y0 - .48 * z0, py = -.60 * x0 + .70 * y0 - .38 * z0, pz = .18 * x0 + .58 * y0 + .79 * z0, ax = px + .045 * sin(py * 9 + C.fase), ay = py + .045 * sin(pz * 8 + 1.7), azz = pz + .045 * sin(px * 10);
      const amp = (K.ligero ? .62 : 1) * min(.058, .20 * sqrt(max(0, eps)) * sm(.004, .05, D) * (.35 + .65 * min(1, D / .16))) * sm(0, .10, w), f = caras(ax * 6.4 + 40, ay * 6.4 + 40, azz * 6.4 + 40) - .5, h = K.ligero ? 0 : caras(ax * 15 + 9, ay * 15 + 9, azz * 15 + 9) - .5;
      const mat = x0 * nx + y0 * ny + z0 * nz, tr = onda(mat * 5.6 + f * 1.1 + C.fase) * (.30 + .70 * frontal), pl = amp * (tr * .40 + f * 1.25 + h * .42); bu += pl; const e2 = amp * (h * .9 + f * .5) * .6; dx += nx * e2; dy += ny * e2; dz += nz * e2; cresta = min(1, abs(f * 1.5 + h * .6) + tr * tr * tr * tr * .45);
    }
    out[0] = dx + ox * bu; out[1] = dy + oy * bu - (C.fr > .5 ? av * .07 : 0); out[2] = dz + oz * bu; out[3] = min(1, (.25 + eps * 1.3) * sm(.02, .20, eps) * (.45 + cresta) * sm(.006, .06, D)); out[4] = s < .16 + D ? w * sm(.01, .10, D) * exp(-((max(0, s) / (.05 + D * .4)) ** 2)) : 0; return true;
  }
  /** Primer punto de la chapa que toca lo golpeado: se mira en la malla tal como está ahora. */
  function contacto(K, C, fuera) {
    let s0 = 1e9; const [nx, ny, nz] = C.n, ux = C.u[0], uz = C.u[2], [cx, cy, cz] = C.c, S = C.S;
    for (const q of K.mallas) for (const t of q?.trozos ?? []) {
      if (LUNA.test(t.pieza) || /^(Interior|Engine|Steering|Brake|SideMirror)/.test(t.pieza) || fuera.has(t.pieza)) continue; const P = q.P, [ox, oy, oz] = t.off;
      for (let i = t.v; i < t.v + t.nv; i += 3) { const x = P[i * 3] + ox - cx, y = P[i * 3 + 1] + oy - cy, z = P[i * 3 + 2] + oz - cz, e = abs(x * ux + z * uz); if (e > S.a + .06 || abs(y) > S.b + .06) continue; const s = x * nx + y * ny + z * nz + (S.cuña ? max(0, e - S.a) * S.cuña : 0); if (s < s0) s0 = s; }
    }
    C.s0 = s0 < 1e8 ? s0 : 0;
  }
  const lejos = (C, b) => { let s = 1e9; for (let i = 0; i < 8; i++) s = min(s, (b[i & 1 ? 3 : 0] - C.c[0]) * C.n[0] + (b[i & 2 ? 4 : 1] - C.c[1]) * C.n[1] + (b[i & 4 ? 5 : 2] - C.c[2]) * C.n[2] - C.s0); return s; };

  const gira = (q, x, y, z, o) => { const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x); o[0] = x + q[3] * tx + q[1] * tz - q[2] * ty; o[1] = y + q[3] * ty + q[2] * tx - q[0] * tz; o[2] = z + q[3] * tz + q[0] * ty - q[1] * tx; };
  /** Movimiento entero de una pieza que no se arruga: lo que se desplaza su centro y lo que gira el campo a su alrededor. */
  function giro(K, C, c, k = 1, tope = .45) {
    const e = .07; en(K, C, c[0], c[1], c[2], ...c, true, OUT); const T = [OUT[0] * k, OUT[1] * k, OUT[2] * k], J = [];
    for (let a = 0; a < 3; a++) { const p = [...c], q = [...c]; p[a] += e; q[a] -= e; en(K, C, ...p, ...p, true, OUT); en(K, C, ...q, ...q, true, OU2); J.push([(OUT[0] - OU2[0]) / (2 * e), (OUT[1] - OU2[1]) / (2 * e), (OUT[2] - OU2[2]) / (2 * e)]); }
    const w = [(J[1][2] - J[2][1]) * .5 * k, (J[2][0] - J[0][2]) * .5 * k, (J[0][1] - J[1][0]) * .5 * k], l = hypot(...w), h = min(tope, l) / 2, s = l > 1e-5 ? sin(h) / l : 0; return { T, q: [w[0] * s, w[1] * s, w[2] * s, l > 1e-5 ? cos(h) : 1], d: hypot(...T) };
  }
  const W = [0, 0, 0], de = (K, p) => K.porPieza[p] ?? [];
  function mueve(K, p, c, T, g) { for (const [q, t] of de(K, p)) { const P = q.P, [ox, oy, oz] = t.off; for (let i = t.v; i < t.v + t.nv; i++) { const j = i * 3; gira(g, P[j] + ox - c[0], P[j + 1] + oy - c[1], P[j + 2] + oz - c[2], W); P[j] = W[0] + c[0] + T[0] - ox; P[j + 1] = W[1] + c[1] + T[1] - oy; P[j + 2] = W[2] + c[2] + T[2] - oz; } q.sucia = true; } }
  /** Marca de rotura en una óptica o una luna. */
  function rompe(K, p, g, l = 0) { const id = l ? p + l : p; if ((K.rotas[id] ?? 0) >= g) return false; K.rotas[id] = g; const k = LUNA.test(p) && p !== 'Glass_Windshield' ? 0 : 2; for (const [q, t] of de(K, p)) { for (let i = t.v; i < t.v + t.nv; i++) if (!l || (q.P0[i * 3] + t.off[0]) * l > 0) q.D[i * 4 + k] = max(q.D[i * 4 + k], g * 255); q.sucia = true; } return true; }

  function pieza(K, C, p, rotas) {
    if (RIGIDAS.test(p)) {
      if (/^(Tire|Rim|Brake|Wheel)/.test(p)) return; const b = K.caja[p], c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], mot = p === 'Engine', G = giro(K, C, mot ? [0, .5, (K.m.F + K.m.zCab) / 2] : p === 'Steering_Wheel' ? [c[0], c[1], min(c[2], K.m.zCab - .1)] : c, mot ? .55 : 1, mot ? .05 : .5); if (G.d < 1e-4) return;
      if (mot) G.T[1] = 0; mueve(K, p, c, G.T, G.q); if (/light_/.test(p) && G.d > .035) { const g = sm(.03, .16, G.d) * .52 + .30; if (rompe(K, p, g)) rotas.push([p, g]); } return;
    }
    const luna = LUNA.test(p), h0 = K.capo, dob = p === 'Hood' && C.fr > .5 && C.front ? { ...h0, L: h0.z1 - h0.z0 } : null, x9 = K.marcos;
    for (const [q, t] of de(K, p)) {
      const { P, P0, D } = q, liso = luna || p === 'Interior' || q.vidrio, [ox, oy, oz] = t.off; let toc = false;
      for (let i = t.v; i < t.v + t.nv; i++) {
        const j = i * 3, x = P[j] + ox, y = P[j + 1] + oy, z = P[j + 2] + oz, x0 = P0[j] + ox, y0 = P0[j + 1] + oy, z0 = P0[j + 2] + oz;
        if (dob) {     // capó: dos mitades casi rígidas que se levantan por la línea de doblez
          if (!en(K, C, x, y, dob.z1 - .02, x0, y0, z0, true, OUT)) continue; const ad = -OUT[2], tt = cl((z0 - dob.z0) / dob.L), l2 = dob.L / 2, h = min(.40, sqrt(max(0, l2 * l2 - ((dob.L - ad) / 2) ** 2)) * .80) * sm(.01, .19, ad), tc = .50 + .07 * (caras(x0 * 2.1 + 7, 3.3, C.fase) - .5) * 2, te = tt < tc ? tt / tc : (1 - tt) / (1 - tc), pi = te > .93 ? .93 + (te - .93) * .55 : te;
          P[j + 2] -= ad * tt; P[j + 1] += h * pi + ad * .05 * tt; const f = caras(x0 * 5 + 20, y0 * 5, z0 * 5 + 20) - .5; P[j + 1] += f * min(.03, ad * .16) * sm(0, .2, tt) * (1 - .4 * pi); const k = i * 4, ar = min(1, ad * 1.6 * exp(-(((tt - tc) / .10) ** 2)) + ad * .5 * sm(.75, 1, tt)); D[k + 1] = max(D[k + 1], ar * 255); D[k + 2] = max(D[k + 2], sm(.80, 1, tt) * min(1, ad * 2) * 200); toc = true; continue;
        }
        if (!en(K, C, x, y, z, x0, y0, z0, liso, OUT)) continue; P[j] += OUT[0]; P[j + 1] += OUT[1]; P[j + 2] += OUT[2]; toc = true;
        if (!liso) { const k = i * 4, a = OUT[3] * 255, b = OUT[4] * 255; if (a > D[k + 1]) D[k + 1] = a; if (b > D[k + 2]) D[k + 2] = b; const e = b * .35 * sm(.05, .16, C.D); if (e > D[k]) D[k] = e; }
      }
      if (toc) q.sucia = true;
      if (toc && luna) { const a = [9, 9, 9], b = [-9, -9, -9]; for (let i = t.v; i < t.v + t.nv; i++) for (let c = 0; c < 3; c++) { const e = P[i * 3 + c] - P0[i * 3 + c]; if (e < a[c]) a[c] = e; if (e > b[c]) b[c] = e; } x9[p] = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }  // cuánto se ha torcido el hueco de la luna: es lo que la rompe
    }
  }
  function golpe(K, C, fuera) {
    contacto(K, C, fuera); const rotas = [], L = Object.keys(K.porPieza).filter(p => !fuera.has(p) && K.caja[p]).map(p => [lejos(C, K.caja[p]), p]).filter(q => q[0] < C.L).sort((a, b) => a[0] - b[0]);
    for (const [, p] of L) { pieza(K, C, p, rotas); if (!K.ligero) limpia(K); } limpia(K); responde({ t: 'fin', c: K.c, e: K.e, s0: C.s0, marcos: { ...K.marcos }, rotas });
  }
  function roce(K, { punto, direccion: n, largo, alto, fuerza }, fuera) {
    const D = .022 * fuerza, m = K.m;
    for (const q of K.mallas) for (const t of q?.trozos ?? []) {
      if (/^(Interior|Engine|Steering|Brake)/.test(t.pieza) || fuera.has(t.pieza) || LUNA.test(t.pieza)) continue; const b = K.caja[t.pieza]; if (n[0] * (punto[0] - (n[0] < 0 ? b[3] : b[0])) < -.35 && abs(n[0]) > .7) continue;
      const { P, P0, N0, D: A } = q, [ox, oy, oz] = t.off;
      for (let i = t.v; i < t.v + t.nv; i++) { const j = i * 3, x = P[j] + ox - punto[0], y = P[j + 1] + oy - punto[1], z = P[j + 2] + oz - punto[2], lat = abs(n[0]) > .6, l = abs(lat ? z : x) - largo / 2, h = abs(y) - alto; if (l > .16 || h > .10) continue; if (N0[j] * n[0] + N0[j + 1] * n[1] + N0[j + 2] * n[2] > .15) continue; const hondo = (P[j] + ox) * n[0] + (P[j + 2] + oz) * n[2], piel = lat ? -m.W : -(n[2] < 0 ? m.F : -m.B); if (hondo - piel > .20) continue;
        const w = (1 - sm(-.10, .16, l)) * (1 - sm(-.03, .10, h)), v = w * fuerza, f = .75 + .5 * (caras(P0[j] * 7 + 9, P0[j + 1] * 26 + 9, P0[j + 2] * 3 + 9) - .5) * 2; if (v < .01) continue; A[i * 4] = max(A[i * 4], cl(v * f * 1.15) * 255); P[j] += n[0] * D * w * f; P[j + 2] += n[2] * D * w * f; q.sucia = true; }
    }
    limpia(K); responde({ t: 'fin', c: K.c, e: K.e, roce: 1 });
  }
  /** Trozos de una pieza de un coche ligero que se desprende. */
  const saca = (K, p) => { const L = de(K, p).map(([q, t]) => ({ k: q.k, P: q.P.slice(t.v * 3, (t.v + t.nv) * 3), N: q.N.slice(t.v * 4, (t.v + t.nv) * 4), D: q.D.slice(t.v * 4, (t.v + t.nv) * 4), nuevo: q.sinSubir })); responde({ t: 'sale', c: K.c, e: K.e, p, L }, L.flatMap(o => [o.P.buffer, o.N.buffer, o.D.buffer])); };

  function recibe(o) {
    const K = coches[o.c];
    switch (o.t) {
      case 'hola': responde({ t: 'hola' }); break;
      case 'coche': coches[o.c] = { ...o, e: 0, mallas: [], porPieza: {}, marcos: {}, rotas: {} }; break;
      case 'malla': { const q = viva({ ...o.q }); K.mallas[q.k] = q; for (const t of q.trozos) (K.porPieza[t.pieza] ??= []).push([q, t]); break; }
      case 'golpe': golpe(K, o.C, new Set(o.fuera)); break;
      case 'roce': roce(K, o.q, new Set(o.fuera)); break;
      case 'ops': for (const [a, ...x] of o.L) if (a === 'rompe') rompe(K, ...x); else if (a === 'mueve') mueve(K, ...x); limpia(K); for (const [a, p] of o.L) if (a === 'saca') saca(K, p); responde({ t: 'fin', c: K.c, e: K.e, ops: 1 }); break;
      case 'repara': K.e = o.e; K.marcos = {}; K.rotas = {}; for (const q of K.mallas) if (q) { q.P.set(q.P0); q.sucia = false; for (let i = 0; i < q.D.length; i++) if ((i & 3) !== 3) q.D[i] = 0; } break;
      case 'borra': delete coches[o.c]; break;
    }
  }
  return { recibe, coches, en, giro, caras, AZAR, cl, sm };
}

/** Puerto en el propio hilo: calcula al momento. */
export function puertoAqui() { const P = { oyentes: {}, directo: true }, N = P.nucleo = nucleo(r => P.oyentes[r.c]?.(r)); P.envia = m => N.recibe(m); return P; }
let hilo = null;
/** Arranca el Worker (una vez, en la pantalla de carga). Devuelve su puerto o, si el navegador no lo permite, uno en el propio hilo. */
export function preparaHilo(espera = 2500) {
  return hilo ??= new Promise(si => {
    let w; const mal = () => { w?.terminate(); si(puertoAqui()); }, t = setTimeout(mal, espera);
    try {
      const u = URL.createObjectURL(new Blob([`const n=(${nucleo.toString()})((r,t)=>postMessage(r,t??[]));onmessage=e=>n.recibe(e.data);`], { type: 'text/javascript' })); w = new Worker(u); const P = { oyentes: {}, envia: (m, tr) => w.postMessage(m, tr ?? []) };
      w.onmessage = e => { const r = e.data; if (r.t === 'hola') { clearTimeout(t); URL.revokeObjectURL(u); si(P); } else P.oyentes[r.c]?.(r); }; w.onerror = e => { clearTimeout(t); console.error('deformación:', e.message); mal(); }; w.postMessage({ t: 'hola' });
    } catch { clearTimeout(t); mal(); }
  });
}
