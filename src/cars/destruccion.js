// Destrucción de los coches 3D: mueve los vértices de verdad a partir de cada golpe (punto, dirección, fuerza y forma de lo golpeado) y los va acumulando.
//  · El campo de deformación es continuo en el espacio del coche: chapa, cantos y forros se mueven juntos y no se abren huecos por dentro.
//  · La chapa no se estira: lo que se acorta sale en pliegues y en bultos hacia fuera; el capó se dobla por su línea; el morro y la zaga absorben y el habitáculo aguanta.
//  · Faros, ruedas, motor y retrovisores no se arrugan: se mueven enteros, se tuercen, se rompen o se caen. Paragolpes, puertas, capó y portón se descuadran, cuelgan o se abren.
// Solo se trabaja al recibir el golpe (y por trozos, con un tope de milisegundos por fotograma). Vale para el coche completo (Coche3D) y para los ligeros (CocheLigero).
import * as THREE from 'three';

const { abs, min, max, sqrt, exp, floor, sin, cos, hypot, sign, PI } = Math;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// ruido de caras planas: rejilla girada, sin suavizar, como la chapa arrugada
const AZAR = new Float32Array(4096); { let s = 1234567; for (let i = 0; i < 4096; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; s ^= s >>> 13; AZAR[i] = (s >>> 0) / 4294967296; } }
const az = (x, y, z) => AZAR[(x * 73 + y * 1361 + z * 2473) & 4095];
function caras(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), u = x - i, v = y - j, w = z - k, a = az(i, j, k), b = az(i + 1, j, k), c = az(i, j + 1, k), d = az(i + 1, j + 1, k), e = az(i, j, k + 1), f = az(i + 1, j, k + 1), g = az(i, j + 1, k + 1), h = az(i + 1, j + 1, k + 1), p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v; return m + (r + (s - r) * v - m) * w; }
const onda = t => { t -= floor(t); return t < .5 ? t * 4 - 1 : 3 - t * 4; };

/** Formas de lo golpeado: medio ancho y medio alto de la cara que empuja (m) y cuánto se hunde por la misma fuerza. */
export const FORMAS = { muro: { a: 9, b: 9, k: 1 }, coche: { a: .85, b: .34, k: .95 }, poste: { a: .13, b: 9, k: 1.35 }, esquina: { a: .10, b: .40, k: 1.18, cuña: .85 }, bordillo: { a: .6, b: .08, k: .5 } };
const RIGIDAS = /^(Headlight|Taillight|SideMirror|Engine|Steering_Wheel|Tire|Rim|Brake_Disc|Wheel)/, LUNA = /^Glass_/;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), ID = new THREE.Quaternion(), OUT = new Float64Array(5), OU2 = new Float64Array(5);

const plano = a => { if (!a.isInterleavedBufferAttribute && !a.normalized) return a.array; const s = a.itemSize, q = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) { q[i * s] = a.getX(i); if (s > 1) q[i * s + 1] = a.getY(i); if (s > 2) q[i * s + 2] = a.getZ(i); if (s > 3) q[i * s + 3] = a.getW(i); } return q; };

/** Parte las aristas largas para que la chapa tenga con qué arrugarse. Decide por arista, así que las juntas no se abren. */
function refina(A, I, largo, pasos = 3) {   // A: { P, N, UV, C } en Float32Array
  for (let paso = 0; paso < pasos; paso++) {
    const P = A.P, L2 = largo * largo, n = P.length / 3, medio = new Map(), T = [], nuevos = [];
    const parte = (a, b) => { const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2]; if (dx * dx + dy * dy + dz * dz < L2) return -1; const k = a < b ? a * 1048576 + b : b * 1048576 + a; let m = medio.get(k); if (m === undefined) { m = n + nuevos.length / 2; nuevos.push(a, b); medio.set(k, m); } return m; };
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], x = parte(a, b), y = parte(b, c), z = parte(c, a), k = (x >= 0) + (y >= 0) * 2 + (z >= 0) * 4;
      if (!k) T.push(a, b, c); else if (k === 7) T.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (k === 1) T.push(a, x, c, x, b, c); else if (k === 2) T.push(a, b, y, a, y, c); else if (k === 4) T.push(a, b, z, z, b, c); else if (k === 3) T.push(x, b, y, a, x, y, a, y, c); else if (k === 6) T.push(y, c, z, a, b, y, a, y, z); else T.push(a, x, z, x, b, c, x, c, z);
    }
    if (!nuevos.length) break;
    const m = nuevos.length / 2;
    for (const [k, s] of [['P', 3], ['N', 3], ['UV', 2], ['C', 4]]) { const v = A[k]; if (!v) continue; const q = new Float32Array((n + m) * s); q.set(v); for (let i = 0; i < m; i++) { const a = nuevos[i * 2] * s, b = nuevos[i * 2 + 1] * s; for (let c = 0; c < s; c++) q[(n + i) * s + c] = (v[a + c] + v[b + c]) / 2; } A[k] = q; }
    I = T;
  }
  return I;
}

/** Une los vértices que solo se separan por la textura: comparten la normal al recalcularla. */
function grupos(P, N) {
  const n = P.length / 3; let t = 1; while (t < n * 2) t <<= 1; const H = new Int32Array(t).fill(-1), G = new Int32Array(n), q = v => Math.round(v * 4000);
  for (let i = 0; i < n; i++) {
    const x = q(P[i * 3]), y = q(P[i * 3 + 1]), z = q(P[i * 3 + 2]); let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & t - 1;
    for (;;) { const j = H[h]; if (j < 0) { H[h] = i; G[i] = i; break; } if (q(P[j * 3]) === x && q(P[j * 3 + 1]) === y && q(P[j * 3 + 2]) === z && N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2] > .8) { G[i] = j; break; } h = h + 1 & t - 1; }
  }
  return G;
}
function normales(P, I, G, i0, i1, out) {
  for (let i = i0; i < i1; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const g = G[I[i + k]] * 3; out[g] += x; out[g + 1] += y; out[g + 2] += z; } }
  for (let g = 0; g < out.length; g += 3) { const l = hypot(out[g], out[g + 1], out[g + 2]); if (l > 1e-20) { out[g] /= l; out[g + 1] /= l; out[g + 2] /= l; } }
  return out;
}

export class Destruccion {
  /** @param coche Coche3D o CocheLigero. @param o ficha, mundo (grupo donde caen las piezas), alRomper(tipo, pieza, punto), suelo(x, z) */
  constructor(coche, o = {}) {
    this.coche = coche; this.ligero = !!coche.cuerpo; const F = this.f = o.ficha ?? coche.ficha, m = F.medidas; this.o = o; this.golpes = []; this.usado = {}; this.sueltas = new Set(); this.volando = []; this.colgando = []; this.cola = []; this.marcos = {}; this.rotas = {}; this.torcida = {};
    const H = F.piezas?.Hood, piv = coche.pivotes?.Hood; const zh = H?.pivote[2] ?? piv?.position.z ?? m.batalla / 2 - .5;
    this.m = { F: m.morro, B: m.zaga, W: m.ancho / 2, eje: m.batalla / 2, R: m.radio_rueda, alto: m.alto, zCab: zh + .02, cintura: H?.pivote[1] ?? piv?.position.y ?? m.alto * .66 };
    this.Lf = max(.62, this.m.F - this.m.zCab + .12); this.Lr = max(.62, (-this.m.eje + .22) - this.m.B); this.trozos = [];
    if (this.ligero) for (const me of coche.cuerpo) for (const t of me.userData.tramos) this.trozos.push({ ...t, malla: me, off: [0, 0, 0] });
    else for (const p of Object.values(coche.piezas)) for (const me of p.mallas) if (!/^(Tire|Rim)/.test(p.nombre)) this.trozos.push({ pieza: p.nombre, malla: me, v: 0, nv: -1, i: 0, ni: -1, off: p.centro.toArray() });
    this.caja = {}; for (const t of this.trozos) { const g = t.malla.geometry, a = g.attributes.position, c = this.caja[t.pieza] ??= [9, 9, 9, -9, -9, -9], n = t.nv < 0 ? a.count : t.nv; for (let i = t.v; i < t.v + n; i++) { const x = a.getX(i) + t.off[0], y = a.getY(i) + t.off[1], z = a.getZ(i) + t.off[2]; c[0] = min(c[0], x); c[1] = min(c[1], y); c[2] = min(c[2], z); c[3] = max(c[3], x); c[4] = max(c[4], y); c[5] = max(c[5], z); } }
    const h = this.caja.Hood ?? [-.7, .8, .8, .7, 1, 1.8]; this.capo = { z0: h[2], z1: h[5] };
  }
  /** Prepara las mallas propias por adelantado (en la parrilla, por ejemplo) para que el primer golpe no cueste más. Devuelve true al acabar. */
  calienta(ms = 4) { const t = performance.now(); for (const q of this.trozos) { if (q.malla.userData.viva) continue; this.viva(q.malla); if (performance.now() - t > ms) return false; } return true; }

  viva(m) {
    let v = m.userData.viva; if (v) return v; const g0 = m.geometry, a = g0.attributes, A = { P: plano(a.position), N: plano(a.normal), UV: a.uv && plano(a.uv), C: a.color && plano(a.color) }; let I = g0.index.array;
    const propia = !this.ligero && /^Paint/.test(m.material.name); if (propia) I = refina(A, I, .042);
    const n = A.P.length / 3, ix = n < 65536 ? new Uint16Array(I) : new Uint32Array(I), P = new Float32Array(A.P), N = new Float32Array(A.N), D = new Uint8Array(n * 4), metal = !/^Bumper|^SideMirror/.test(this.ligero ? '' : this.trozos.find(t => t.malla === m).pieza) ? 255 : 0, g = new THREE.BufferGeometry(), at = (x, s, nz) => new THREE.BufferAttribute(x, s, nz);
    g.setAttribute('position', at(P, 3)); g.setAttribute('normal', at(N, 3)); g.setAttribute('dano', at(D, 4, true));
    if (n === a.position.count) { if (a.uv) g.setAttribute('uv', a.uv); if (a.color) g.setAttribute('color', a.color); } else { if (A.UV) g.setAttribute('uv', at(A.UV, 2)); if (A.C) { const c = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) c[i] = Math.round(A.C[i] * 255); g.setAttribute('color', at(c, 4, true)); } }
    g.setIndex(at(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...(this.ligero ? [0, .7, 0] : [0, 0, 0])), 9); g.boundingBox = null;
    for (let i = 3; i < n * 4; i += 4) D[i] = metal; if (this.ligero) for (const t of this.trozos) if (t.malla === m && /^Bumper|^SideMirror/.test(t.pieza)) for (let i = t.v; i < t.v + t.nv; i++) D[i * 4 + 3] = 0; // en plástico no asoma chapa
    const G = grupos(A.P, A.N); v = m.userData.viva = { g0, g, P, N, P0: A.P, N0: A.N, D, I: ix, G, B0: normales(A.P, ix, G, 0, ix.length, new Float32Array(n * 3)), B1: new Float32Array(n * 3) }; return v;
  }

  // ------------------------------------------------------------------ campo de deformación
  /** Prepara un golpe. Todo en ejes del coche (x izquierda, y arriba, z delante). */
  campo({ punto, direccion, dv, forma = 'muro' }) {
    const S = typeof forma === 'string' ? { ...FORMAS[forma] } : { ...FORMAS[forma.tipo ?? 'muro'], ...forma }, d = V.fromArray(direccion).normalize(), n = d.toArray(), m = this.m; let [ux, uz] = [n[2], -n[0]]; const l = hypot(ux, uz) || 1; ux /= l; uz /= l; if (hypot(n[0], n[2]) < .2) { ux = 1; uz = 0; }
    const u = [ux, 0, uz], v = [n[1] * uz, n[2] * ux - n[0] * uz, -n[1] * ux], fr = abs(n[2]), la = abs(n[0]), ve = abs(n[1]);
    const zona = `${fr > la ? (n[2] < 0 ? 'F' : 'T') : (n[0] < 0 ? 'I' : 'D')}${fr > la ? Math.round(cl(punto[0] / m.W, -1, 1) * 1.4) : Math.round(punto[2] / m.eje)}`;
    const Lz = n[2] < 0 ? this.Lf : this.Lr, L0 = 1 / sqrt((fr / Lz) ** 2 + (la / .62) ** 2 + (ve / .50) ** 2 + 1e-9);
    const base = max(0, dv - 1.1) * (fr * .036 * (n[2] < 0 ? 1 : .92) + la * .0225 + ve * .020) * S.k, prev = this.usado[zona] ?? 0, tot = min(L0 * .74, hypot(prev, base)), D = max(0, tot - prev);
    return { n, u, v, c: [...punto], D, L: max(.30, L0 - prev * .55), S, zona, tot, dv, fr, la, ve, front: n[2] < 0, s0: 0, a0: S.a0 ?? 0, lu: .20 + D * .42, lv: S.b < 2 ? .22 + D * .30 : 9, prev, fase: (this.golpes.length * 2.399) % 6.28 };
  }
  /** Primer punto de la chapa que toca lo golpeado: se mira en la malla tal como está ahora. */
  contacto(C) {
    let s0 = 1e9; const [nx, ny, nz] = C.n, [ux, , uz] = C.u, [cx, cy, cz] = C.c, S = C.S;
    for (const t of this.trozos) {
      if (LUNA.test(t.pieza) || /^(Interior|Engine|Steering|Brake|SideMirror)/.test(t.pieza) || this.sueltas.has(t.pieza)) continue; const vv = t.malla.userData.viva, a = t.malla.geometry.attributes.position, P = vv ? vv.P : a.array, st = vv || !a.isInterleavedBufferAttribute ? 3 : 0; if (!st) continue; const n = t.nv < 0 ? P.length / 3 : t.nv;
      for (let i = t.v; i < t.v + n; i += 3) { const x = P[i * 3] + t.off[0] - cx, y = P[i * 3 + 1] + t.off[1] - cy, z = P[i * 3 + 2] + t.off[2] - cz, e = abs(x * ux + z * uz); if (e > S.a + .06 || abs(y) > S.b + .06) continue; const s = x * nx + y * ny + z * nz + (S.cuña ? max(0, e - S.a) * S.cuña : 0); if (s < s0) s0 = s; }
    }
    C.s0 = s0 < 1e8 ? s0 : 0; return C;
  }
  /** Rigidez del coche en cada punto para un golpe de lado o de arriba: larguero, pilares y techo ceden mucho menos que la puerta. */
  cede(C, x, y, z) {
    const m = this.m; let k = 1;
    if (C.la > .35) { const yb = this.caja.Door_FL?.[1] ?? .3, cab = sm(-m.eje - .1, -m.eje + .3, z) * (1 - sm(m.zCab - .1, m.zCab + .35, z)); k *= 1 - C.la * (.62 * (1 - sm(yb - .06, yb + .14, y)) + .72 * sm(m.cintura - .02, m.alto - .10, y)) * (.4 + .6 * cab); k *= 1 - C.la * .38 * (exp(-(((z - m.zCab + .10) / .12) ** 2)) + exp(-(((z - (this.caja.Door_FL?.[2] ?? -.2)) / .11) ** 2))) * cab; }
    if (C.fr > .35 && y > m.cintura) { k *= 1 - .75 * C.fr * sm(m.cintura + .05, m.cintura + .30, y) * (C.front ? 1 : .55); }
    return k;
  }
  /** Desplazamiento en (x, y, z), punto actual, con (x0, y0, z0) el de fábrica (para que los pliegues vayan pegados a la chapa). OUT = [dx, dy, dz, arruga, golpe directo]. */
  en(C, x, y, z, x0, y0, z0, liso, out) {
    const [nx, ny, nz] = C.n, S = C.S, qx = x - C.c[0], qy = y - C.c[1], qz = z - C.c[2], s = qx * nx + qy * ny + qz * nz - C.s0; out[0] = out[1] = out[2] = out[3] = out[4] = 0; if (s > C.L * 1.02 || C.D < 1e-4) return false;
    const a = qx * C.u[0] + qz * C.u[2] - C.a0, b = qy, ea = max(0, abs(a) - S.a), eb = max(0, abs(b) - S.b); let D = C.D; if (S.cuña) D = max(0, D - min(abs(a), .5) * S.cuña * .55);
    let w = exp(-((ea / C.lu) ** 2)) * (C.lv > 8 ? 1 : exp(-((eb / C.lv) ** 2))); if (w < .004) return false; D *= w * this.cede(C, x, y, z); if (D < 2e-4) return false;
    const t = max(0, s) / C.L, r = 1 - min(1, t), g = r ** 1.32, av = D * g; let dx = nx * av, dy = ny * av, dz = nz * av;
    const eps = D / C.L * 1.32 * r ** .32, camp = 4 * r * (1 - r);      // acortamiento de la chapa en este punto
    // hacia fuera del coche, sin saltos: lados → x, arriba → y, morro y zaga → z
    const m = this.m; let ox = (x0 / m.W) ** 5, oy = y0 > .45 ? ((y0 - .45) / (m.cintura - .42)) ** 4 : -.25 * (1 - y0 / .45), oz = ((z0 - (m.F + m.B) / 2) / ((m.F - m.B) / 2)) ** 9; const ol = hypot(ox, oy, oz) + .02; ox /= ol; oy /= ol; oz /= ol;
    let cresta = .5; const frontal = 1 - abs(ox * nx + oy * ny + oz * nz); let bu = .30 * D * camp * frontal; bu += (1 - w) * w * 4 * C.D * .10 * frontal;
    if (!liso) {
      const px = .77 * x0 + .42 * y0 - .48 * z0, py = -.60 * x0 + .70 * y0 - .38 * z0, pz = .18 * x0 + .58 * y0 + .79 * z0, ax = px + .045 * sin(py * 9 + C.fase), ay = py + .045 * sin(pz * 8 + 1.7), azz = pz + .045 * sin(px * 10);
      const amp = (this.ligero ? .62 : 1) * min(.058, .20 * sqrt(max(0, eps)) * sm(.004, .05, D) * (.35 + .65 * min(1, D / .16))) * sm(0, .10, w), f = caras(ax * 6.4 + 40, ay * 6.4 + 40, azz * 6.4 + 40) - .5, h = this.ligero ? 0 : caras(ax * 15 + 9, ay * 15 + 9, azz * 15 + 9) - .5;
      const mat = x0 * nx + y0 * ny + z0 * nz, tr = onda(mat * 5.6 + f * 1.1 + C.fase) * (.30 + .70 * frontal), pl = amp * (tr * .40 + f * 1.25 + h * .42); bu += pl; const e2 = amp * (h * .9 + f * .5) * .6; dx += nx * e2; dy += ny * e2; dz += nz * e2; cresta = min(1, abs(f * 1.5 + h * .6) + tr * tr * tr * tr * .45);
    }
    out[0] = dx + ox * bu; out[1] = dy + oy * bu - (C.fr > .5 ? av * .07 : 0); out[2] = dz + oz * bu; out[3] = min(1, (.25 + eps * 1.3) * sm(.02, .20, eps) * (.45 + cresta) * sm(.006, .06, D)); out[4] = s < .16 + D ? w * sm(.01, .10, D) * exp(-((max(0, s) / (.05 + D * .4)) ** 2)) : 0; return true;
  }

  // ------------------------------------------------------------------ golpes
  /** Un choque. { punto, direccion, dv (cambio de velocidad en m/s), forma: 'muro' | 'coche' | 'poste' | 'esquina' | { tipo, a, b, a0 } } */
  golpe(q, ya = true) {
    const C = this.contacto(this.campo(q)); if (C.D < .002) { if (q.dv > .6) this.roce({ ...q, largo: .3, fuerza: q.dv * .05 }); return C; }
    this.golpes.push({ punto: [...q.punto], direccion: [...q.direccion], dv: q.dv, forma: q.forma ?? 'muro' }); this.usado[C.zona] = C.tot;
    const G = new Map(); for (const t of this.trozos) { if (this.sueltas.has(t.pieza) || !this.toca(C, this.caja[t.pieza])) continue; if (!G.has(t.pieza)) G.set(t.pieza, []); G.get(t.pieza).push(t); }
    for (const [p, L] of G) if (this.ligero || RIGIDAS.test(p)) this.cola.push(() => this.pieza(C, p, L)); else for (const t of L) this.cola.push(() => this.pieza(C, p, [t])); this.cola.push(() => this.piezas(C)); if (ya) this.vacia(); return C;
  }
  vacia(ms = 1e9) { const t = performance.now(); while (this.cola.length) { this.cola.shift()(); if (performance.now() - t > ms) return false; } return true; }
  toca(C, b) { let s = 1e9; for (let i = 0; i < 8; i++) { const x = b[i & 1 ? 3 : 0] - C.c[0], y = b[i & 2 ? 4 : 1] - C.c[1], z = b[i & 4 ? 5 : 2] - C.c[2]; s = min(s, x * C.n[0] + y * C.n[1] + z * C.n[2] - C.s0); } return s < C.L; }

  pieza(C, p, L) {
    if (RIGIDAS.test(p)) return this.rigida(C, p, L); const capo = p === 'Hood' && C.fr > .5 && C.front, luna = LUNA.test(p);
    let dob = null; if (capo) { const c = this.capo, Lh = c.z1 - c.z0; dob = { z0: c.z0, z1: c.z1, L: Lh }; }
    for (const t of L) {
      const v = this.viva(t.malla), { P, P0, D } = v, liso = luna || p === 'Interior' || t.malla.material.name === 'Glass', n = t.nv < 0 ? P.length / 3 : t.nv, [ox, oy, oz] = t.off; let toc = false;
      for (let i = t.v; i < t.v + n; i++) {
        const j = i * 3, x = P[j] + ox, y = P[j + 1] + oy, z = P[j + 2] + oz, x0 = P0[j] + ox, y0 = P0[j + 1] + oy, z0 = P0[j + 2] + oz;
        if (dob) {     // capó: dos mitades casi rígidas que se levantan por la línea de doblez
          if (!this.en(C, x, y, dob.z1 - .02, x0, y0, z0, true, OUT)) continue; const ad = -OUT[2], tt = cl((z0 - dob.z0) / dob.L), l2 = dob.L / 2, h = min(.40, sqrt(max(0, l2 * l2 - ((dob.L - ad) / 2) ** 2)) * .80), tc = .50 + .07 * (caras(x0 * 2.1 + 7, 3.3, C.fase) - .5) * 2, te = tt < tc ? tt / tc : (1 - tt) / (1 - tc), pi = te > .93 ? .93 + (te - .93) * .55 : te;
          P[j + 2] -= ad * tt; P[j + 1] += h * pi + ad * .05 * tt; const f = caras(x0 * 5 + 20, y0 * 5, z0 * 5 + 20) - .5; P[j + 1] += f * min(.03, ad * .16) * sm(0, .2, tt) * (1 - .4 * pi); const k = i * 4, ar = min(1, ad * 1.6 * exp(-(((tt - tc) / .10) ** 2)) + ad * .5 * sm(.75, 1, tt)); D[k + 1] = max(D[k + 1], ar * 255); D[k + 2] = max(D[k + 2], sm(.80, 1, tt) * min(1, ad * 2) * 200); toc = true; continue;
        }
        if (!this.en(C, x, y, z, x0, y0, z0, liso, OUT)) continue; P[j] += OUT[0]; P[j + 1] += OUT[1]; P[j + 2] += OUT[2]; toc = true;
        if (!liso) { const k = i * 4, a = OUT[3] * 255, b = OUT[4] * 255; if (a > D[k + 1]) D[k + 1] = a; if (b > D[k + 2]) D[k + 2] = b; if (b * .35 > D[k]) D[k] = b * .35; }
      }
      if (toc) this.sube(t, v);
      if (toc && luna) { // cuánto se ha torcido de verdad el hueco de la luna: es lo que la rompe
        const a = [9, 9, 9], q = [-9, -9, -9]; for (let i = t.v; i < t.v + n; i++) for (let c = 0; c < 3; c++) { const e = P[i * 3 + c] - P0[i * 3 + c]; if (e < a[c]) a[c] = e; if (e > q[c]) q[c] = e; } this.marcos[p] = hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      }
    }
  }
  /** Recalcula las normales y manda la malla a la tarjeta. */
  sube(t, v) {
    const { P, N, N0, I, G, B0, B1, g } = v; if (this.ligero && t) { v.sucia = true; this.sucias ??= new Set(); this.sucias.add(t.malla); return; }
    this.aluz(v); if (t.malla.geometry !== g) t.malla.geometry = g;
  }
  aluz(v) {
    const { P, N, N0, I, G, B0, B1, g } = v; B1.fill(0); normales(P, I, G, 0, I.length, B1);
    for (let i = 0; i < G.length; i++) { const k = G[i] * 3, j = i * 3; let x = N0[j] + B1[k] - B0[k], y = N0[j + 1] + B1[k + 1] - B0[k + 1], z = N0[j + 2] + B1[k + 2] - B0[k + 2]; const l = hypot(x, y, z) || 1; N[j] = x / l; N[j + 1] = y / l; N[j + 2] = z / l; }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.dano.needsUpdate = true;
  }
  /** Movimiento entero de una pieza que no se arruga: lo que se desplaza su centro y lo que gira el campo a su alrededor. */
  giro(C, c, k = 1, tope = .45) {
    const e = .07; this.en(C, c[0], c[1], c[2], ...c, true, OUT); const T = [OUT[0] * k, OUT[1] * k, OUT[2] * k], J = [];
    for (let a = 0; a < 3; a++) { const p = [...c], q = [...c]; p[a] += e; q[a] -= e; this.en(C, ...p, ...p, true, OUT); this.en(C, ...q, ...q, true, OU2); J.push([(OUT[0] - OU2[0]) / (2 * e), (OUT[1] - OU2[1]) / (2 * e), (OUT[2] - OU2[2]) / (2 * e)]); }
    const w = V2.set(J[1][2] - J[2][1], J[2][0] - J[0][2], J[0][1] - J[1][0]).multiplyScalar(.5 * k), l = w.length(); return { T, q: l > 1e-5 ? new THREE.Quaternion().setFromAxisAngle(w.divideScalar(l), min(tope, l)) : ID.clone(), d: hypot(...T) };
  }
  rigida(C, p, L) {
    const b = this.caja[p], c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; if (/^(Tire|Rim|Brake|Wheel)/.test(p)) return;
    const G = this.giro(C, p === 'Engine' ? [0, .5, (this.m.F + this.m.zCab) / 2] : p === 'Steering_Wheel' ? [c[0], c[1], min(c[2], this.m.zCab - .1)] : c, p === 'Engine' ? .55 : 1, p === 'Engine' ? .05 : .5); if (G.d < 1e-4) return;
    const optica = /light_/.test(p); if (p === 'Engine') { G.T[1] = 0; }
    this.mueve(L, c, G); if (optica && G.d > .035) this.rompe(p, sm(.03, .16, G.d) * .52 + .30, L);
  }
  mueve(L, c, G) {
    for (const t of L) { const v = this.viva(t.malla), P = v.P, N = v.N, n = t.nv < 0 ? P.length / 3 : t.nv, [ox, oy, oz] = t.off; for (let i = t.v; i < t.v + n; i++) { const j = i * 3; V.set(P[j] + ox - c[0], P[j + 1] + oy - c[1], P[j + 2] + oz - c[2]).applyQuaternion(G.q); P[j] = V.x + c[0] + G.T[0] - ox; P[j + 1] = V.y + c[1] + G.T[1] - oy; P[j + 2] = V.z + c[2] + G.T[2] - oz; } this.sube(t, v); }
  }

  /** Rompe una óptica o una luna. `g` 0..1. En el parabrisas `punto` es el centro de la telaraña. */
  rompe(p, g, L = this.trozos.filter(t => t.pieza === p)) {
    if (!L.length || (this.rotas[p] ?? 0) >= g) return; const antes = this.rotas[p] ?? 0; this.rotas[p] = g; const luna = LUNA.test(p), lam = p === 'Glass_Windshield';
    for (const t of L) { const v = this.viva(t.malla), n = t.nv < 0 ? v.P.length / 3 : t.nv, k = luna && !lam ? 0 : 2; for (let i = t.v; i < t.v + n; i++) v.D[i * 4 + k] = max(v.D[i * 4 + k], g * 255); this.sube(t, v); }
    if (antes < .5 && g >= .5) { const b = this.caja[p]; this.o.alRomper?.(luna ? 'cristal' : 'optica', p, [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], b); }
  }
  /** Consecuencias del golpe en cada pieza: cierres que saltan, paragolpes que cuelgan, ruedas torcidas, cristales. */
  piezas(C) {
    const m = this.m, en = (x, y, z) => { this.en(C, x, y, z, x, y, z, true, OUT); return hypot(OUT[0], OUT[1], OUT[2]); }, cen = p => { const b = this.caja[p]; return b && [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; }, az_ = i => AZAR[(this.golpes.length * 31 + i * 7) & 4095], D = C.D;
    // paragolpes
    for (const [p, z, s] of [['Bumper_Front', m.F, 1], ['Bumper_Rear', m.B, -1]]) { if (!this.caja[p]) continue; const h = [en(m.W * .7, .45, z - s * .12), en(-m.W * .7, .45, z - s * .12), en(0, .45, z - s * .05)], mx = max(...h); if (mx > .34 || (this.torcida[p] && mx > .14)) this.suelta(p, C); else if (mx > .11) this.cuelga(p, h[0] > h[1] ? 1 : -1, s, .10 + .16 * sm(.1, .34, mx)); }
    // capó y portón: salta el cierre
    if (this.caja.Hood) { const h = en(0, m.cintura - .1, this.capo.z1 - .02); if (C.front && h > .12) this.entreabre('Hood', cl(.05 + h * .32 + az_(1) * .06, 0, .38)); }
    if (this.caja.Trunk_Lid) { const b = this.caja.Trunk_Lid, h = en(0, b[1] + .1, b[2] + .03); if (!C.front && C.fr > .5 && h > .12) this.entreabre('Trunk_Lid', cl(.10 + h * .7 + az_(2) * .10, 0, .7)); }
    // puertas
    for (const p of ['Door_FL', 'Door_FR', 'Door_RL', 'Door_RR']) { const b = this.caja[p]; if (!b) continue; const lx = p.endsWith('L') ? b[3] : b[0], h = max(en(lx, .55, b[2] + .1), en(lx, .6, (b[2] + b[5]) / 2), en(lx, .55, b[5] - .1)); const del = C.fr > .5 ? h * .9 : h; if (h > .42 && C.la > .6) this.suelta(p, C); else if (del > .15) this.entreabre(p, cl(.03 + del * .42 * az_(p.charCodeAt(5)) + .04, 0, .5)); else if (del > .035) this.descuadra(p, del); if (C.la > .35 && h > .16) this.rompe('Glass_' + p.slice(5), min(1, .55 + h * 1.6)); }
    // retrovisores
    for (const p of ['SideMirror_L', 'SideMirror_R']) { const c = cen(p); if (c && (en(...c) > .045 || (C.la > .5 && sign(C.n[0]) === -sign(c[0]) && abs(c[2] - C.c[2]) < C.S.a + .2 && C.dv > 3))) this.suelta(p, C); }
    // cristales: parabrisas por deformación de su marco, luneta y custodias al estallar la zaga
    const M = this.marcos, w = (M.Glass_Windshield ?? 0) * 6.5 + (C.front && C.fr > .5 ? sm(.24, .60, C.tot) * .95 : 0); if (w > .28) { const G = this.coche.mat.Glass?.userData.golpe; if (G && !this.rotas.Glass_Windshield) { const o = this.trozos.find(t => t.pieza === 'Glass_Windshield')?.off ?? [0, 0, 0]; G.value.set(cl(C.c[0], -.45, .45) * .8 + .08 * (az_(5) - .5) - o[0], m.cintura + (m.alto - m.cintura) * (.32 + .3 * az_(6)) - o[1]); } this.rompe('Glass_Windshield', min(1, w)); }
    for (const p in M) if (p !== 'Glass_Windshield' && M[p] > (p === 'Glass_Rear' ? .055 : .04)) this.rompe(p, min(1, .55 + M[p] * 2.5));
    // ruedas: se tuercen y, en golpes muy fuertes de esquina, se arrancan
    for (const w of ['FL', 'FR', 'RL', 'RR']) { const sx = w[1] === 'L' ? 1 : -1, sz = w[0] === 'F' ? 1 : -1, h = [sx * m.W * .92, m.R, sz * m.eje + (C.fr > .5 ? sz * m.R * .7 : 0)], G = this.giro(C, h, .62, .35); if (G.d < .012) continue; const T = this.torcida['Wheel_' + w] ??= { x: 0, y: 0, z: 0, conv: 0, caida: 0 }; T.x += G.T[0]; T.z += G.T[2]; T.y += min(.05, G.d * .15); T.conv = cl(T.conv + sx * sz * G.d * (C.fr > .5 ? -1.0 : 1.2) * (.7 + .6 * az_(8)), -.42, .42); T.caida = cl(T.caida + sx * G.d * .9, -.30, .30); if (G.d > .30 && C.dv > 17) this.suelta('Wheel_' + w, C); else this.rueda(w); }
    if (this.ligero && this.sucias) { for (const me of this.sucias) this.cola.push(() => { const v = me.userData.viva; this.aluz(v); if (me.geometry !== v.g) me.geometry = v.g; }); this.sucias.clear(); }
  }
  rueda(w) {
    const T = this.torcida['Wheel_' + w]; if (!T) return; const o = this.ligero ? this.coche.ruedas[w]?.parent : this.coche.pivotes['Wheel_' + w]; if (!o) return; o.userData.reposo ??= { p: o.position.clone(), q: o.quaternion.clone() }; const R = o.userData.reposo;
    o.position.set(R.p.x + T.x, R.p.y + T.y * 0, R.p.z + T.z); o.userData.torcida = T; o.rotation.set(0, T.conv, T.caida); // convergencia y caída: quien dirija la rueda debe sumarlas
  }
  /** Descuadra una puerta en su hueco sin llegar a abrirla. */
  descuadra(p, d) { const o = this.coche.pivotes?.[p]; if (!o || this.sueltas.has(p)) return; const s = p.endsWith('L') ? 1 : -1, r = o.userData.reposo, a = min(.05, d * .22); o.position.set(r.p.x + s * min(.014, d * .10), r.p.y - min(.012, d * .08), r.p.z); this.torcida[p] = a; this.pose(p, this.coche.abiertas[p] ?? 0, a); }
  pose(p, t, caida = 0) { const o = this.coche.pivotes[p], u = o.userData; o.quaternion.copy(u.reposo.q).multiply(Q.setFromAxisAngle(V.fromArray(u.eje), t * u.tope * PI / 180)); if (caida) o.quaternion.multiply(Q.setFromAxisAngle(V.set(1, 0, 0), -caida * .5)); }
  /** Salta el cierre: la pieza queda abierta `t` y se balancea. */
  entreabre(p, t) {
    if (this.sueltas.has(p)) return; if (this.ligero) { if (this.torcida[p]) return; this.torcida[p] = t; const b = this.caja[p], L = this.trozos.filter(q => q.pieza === p), F = this.f.piezas?.[p]; if (!F?.eje || !L.length) return; this.mueve(L, F.pivote, { T: [0, 0, 0], q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...F.eje), t * F.tope * PI / 180) }); return; }
    const o = this.coche.pivotes[p]; if (!o) return; if (p.startsWith('Door')) this.descuadra(p, .12); const c = this.colgando.find(q => q.p === p); if (c) c.meta = max(c.meta, t); else this.colgando.push({ p, a: this.coche.abiertas[p] ?? 0, v: 2.2, meta: t, k: p === 'Hood' ? 60 : 30, c: 3.2, bis: true });
  }
  /** Cuelga de un lado: gira alrededor del anclaje que aguanta. */
  cuelga(p, lado, s, ang) {
    if (this.sueltas.has(p)) return; if (this.torcida[p]) { this.torcida[p].meta = max(this.torcida[p].meta, ang); return; } const m = this.m, b = this.caja[p], an = [-lado * m.W * .80, (b[1] + b[4]) / 2 + .08, s > 0 ? m.F - .45 : m.B + .45];
    if (this.ligero) { this.torcida[p] = { meta: ang }; this.mueve(this.trozos.filter(q => q.pieza === p), an, { T: [0, 0, 0], q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -lado * ang).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), lado * s * ang * .5)) }); return; }
    const o = this.coche.pivotes[p]; if (!o) return; const c = { p, a: 0, v: 1.5, meta: ang, k: 70, c: 4, ancla: an, eje: [0, 0, -lado], eje2: [0, lado * s, 0] }; this.torcida[p] = c; this.colgando.push(c);
  }
  /** Arranca una pieza: sale despedida y rueda por el suelo. Los cristales y el retrovisor de una puerta se van con ella. */
  suelta(p, C = { n: [0, 0, 0], dv: 3 }) {
    if (this.sueltas.has(p) || !(this.caja[p] || p.startsWith('Wheel'))) return; this.sueltas.add(p); this.colgando = this.colgando.filter(q => q.p !== p); const raiz = this.coche.raiz, mundo = this.o.mundo ?? raiz.parent; let o, c;
    if (this.ligero) {
      if (p.startsWith('Wheel')) { o = this.coche.ruedas[p.slice(6)]; if (!o) return; o.userData.padre = o.parent; c = [0, 0, 0]; }
      else { const L = this.trozos.filter(t => t.pieza === p), b = this.caja[p]; c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]; o = new THREE.Group(); o.position.fromArray(c); raiz.add(o); o.userData.nueva = true;
        for (const t of L) { const v = this.viva(t.malla), i0 = t.i, g = new THREE.BufferGeometry(); for (const k in v.g.attributes) { const q = v.g.attributes[k]; let f; if (q.isInterleavedBufferAttribute) { f = new Float32Array(t.nv * q.itemSize); for (let i = 0; i < t.nv; i++) for (let c = 0; c < q.itemSize; c++) f[i * q.itemSize + c] = q.getComponent(t.v + i, c); g.setAttribute(k, new THREE.BufferAttribute(f, q.itemSize)); } else g.setAttribute(k, new THREE.BufferAttribute(q.array.slice(t.v * q.itemSize, (t.v + t.nv) * q.itemSize), q.itemSize, q.normalized)); }
          const J = new Uint32Array(t.ni); for (let i = 0; i < t.ni; i++) J[i] = v.I[i0 + i] - t.v; g.setIndex(new THREE.BufferAttribute(J, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c), 2); const q = new THREE.Mesh(g, t.malla.material); q.position.set(-c[0], -c[1], -c[2]); q.castShadow = true; o.add(q); v.I.fill(0, i0, i0 + t.ni); v.g.index.needsUpdate = true; if (t.malla.geometry !== v.g) t.malla.geometry = v.g; } }
    } else { o = this.coche.pivotes[p]; if (!o) return; o.userData.padre = o.parent; }
    o.userData.local ??= { p: o.position.clone(), q: o.quaternion.clone() }; raiz.updateWorldMatrix(true, true); (mundo ?? raiz).attach(o);
    const R = raiz.getWorldQuaternion(new THREE.Quaternion()), a = (i, k) => (AZAR[(this.golpes.length * 53 + p.length * 17 + i) & 4095] - .5) * k, b = this.caja[p] ?? [-.2, 0, -.2, .2, .5, .2], out = V.set((b[0] + b[3]) / 2 * .8, 0, sign(b[2] + b[5]) * .4), vel = new THREE.Vector3(out.x * 1.4 - C.n[0] * C.dv * .16 + a(1, 1), 1.3 + a(2, 1.2) + C.dv * .06, out.z * 1.6 - C.n[2] * C.dv * .16 + a(3, 1)).applyQuaternion(R);
    const bo = new THREE.Box3().setFromObject(o), me = bo.getSize(new THREE.Vector3()).multiplyScalar(.5), ce = bo.getCenter(new THREE.Vector3()).sub(o.position); if (this.o.velocidad) vel.add(this.o.velocidad); this.volando.push({ p, o, v: vel, w: new THREE.Vector3(a(4, 9), a(5, 5), a(6, 9)), medio: me, centro: ce.applyQuaternion(o.quaternion.clone().invert()), local: this.esquinas(o), t: 0 }); this.o.alSoltar?.(p, o);
  }
  esquinas(o) { const L = [], inv = M4.copy(o.matrixWorld).invert().clone(), b = new THREE.Box3(); o.traverse(q => { if (!q.isMesh) return; const P = q.geometry.attributes.position, n = P.count, I = q.geometry.index, k = max(1, floor(I.count / 260)), T = inv.clone().multiply(q.matrixWorld); for (let i = 0; i < I.count; i += k) { V.fromBufferAttribute(P, I.getX(i)).applyMatrix4(T); b.expandByPoint(V); } }); for (let i = 0; i < 8; i++) L.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)); return L; }

  /** Roce: rasca la pintura a lo largo de la dirección de marcha y deja una hendidura larga y poco honda. { punto, direccion (hacia dentro del coche), largo, alto, fuerza 0..1 } */
  roce({ punto, direccion, largo = 1.2, alto = .10, fuerza = .6 }) {
    const n = V.fromArray(direccion).normalize().toArray(), D = .022 * fuerza, m = this.m; this.golpes.push({ roce: 1, punto: [...punto], direccion: [...direccion], largo, alto, fuerza });
    for (const t of this.trozos) {
      if (/^(Interior|Engine|Steering|Brake|Chassis)/.test(t.pieza) && t.pieza !== 'Chassis_Core' || this.sueltas.has(t.pieza)) continue; const b = this.caja[t.pieza]; if (n[0] * (punto[0] - (n[0] < 0 ? b[3] : b[0])) < -.35 && abs(n[0]) > .7) continue; if (LUNA.test(t.pieza)) continue;
      const v = this.viva(t.malla), { P, P0, N0, D: A } = v, c = t.nv < 0 ? P.length / 3 : t.nv, [ox, oy, oz] = t.off; let toc = false;
      for (let i = t.v; i < t.v + c; i++) { const j = i * 3, x = P[j] + ox - punto[0], y = P[j + 1] + oy - punto[1], z = P[j + 2] + oz - punto[2], lat = abs(n[0]) > .6, l = abs(lat ? z : x) - largo / 2, h = abs(y) - alto; if (l > .16 || h > .10) continue; if (N0[j] * n[0] + N0[j + 1] * n[1] + N0[j + 2] * n[2] > .15) continue; const hondo = (P[j] + ox) * n[0] + (P[j + 2] + oz) * n[2], piel = lat ? -m.W : -(n[2] < 0 ? m.F : -m.B); if (hondo - piel > .20) continue;
        const w = (1 - sm(-.10, .16, l)) * (1 - sm(-.03, .10, h)), q = w * fuerza, f = .75 + .5 * (caras(P0[j] * 7 + 9, P0[j + 1] * 26 + 9, P0[j + 2] * 3 + 9) - .5) * 2; if (q < .01) continue; A[i * 4] = max(A[i * 4], cl(q * f * 1.15) * 255); P[j] += n[0] * D * w * f; P[j + 2] += n[2] * D * w * f; toc = true; }
      if (toc) this.sube(t, v);
    }
    for (const p of ['SideMirror_L', 'SideMirror_R']) { const b = this.caja[p]; if (b && fuerza > .45 && abs(n[0]) > .6 && (b[0] + b[3]) * n[0] < 0 && abs((b[2] + b[5]) / 2 - punto[2]) < largo / 2 + .3) this.suelta(p, { n, dv: 4 }); }
    if (this.ligero && this.sucias) { for (const me of this.sucias) { const v = me.userData.viva; this.aluz(v); if (me.geometry !== v.g) me.geometry = v.g; } this.sucias.clear(); }
  }

  /** Cada fotograma: reparte el trabajo pendiente y mueve lo que cuelga o rueda por el suelo. No reserva memoria. */
  paso(dt, ms = 4) {
    if (this.cola.length) this.vacia(ms); dt = min(dt, .05);
    for (const c of this.colgando) { if (c.quieta) continue; c.v += (c.k * (c.meta - c.a) - c.c * c.v) * dt; c.a += c.v * dt; if (abs(c.v) < .004 && abs(c.meta - c.a) < .002) { c.a = c.meta; c.quieta = true; } const o = this.coche.pivotes[c.p];
      if (c.bis) { if (c.a < 0) { c.a = 0; c.v = abs(c.v) * .3; } this.coche.abiertas[c.p] = c.a; this.pose(c.p, c.a, typeof this.torcida[c.p] === 'number' ? this.torcida[c.p] : 0); }
      else { const r = o.userData.reposo; Q.setFromAxisAngle(V.fromArray(c.eje), c.a); o.quaternion.copy(Q).multiply(Q.setFromAxisAngle(V.fromArray(c.eje2), c.a * .5)).multiply(r.q); V.copy(r.p).sub(V2.fromArray(c.ancla)).applyQuaternion(o.quaternion).add(V2); o.position.copy(V); } }
    for (const s of this.volando) {
      if (s.quieto) continue; s.t += dt; s.v.y -= 9.8 * dt; s.o.position.addScaledVector(s.v, dt); const w = s.w.length(); if (w > 1e-4) s.o.quaternion.premultiply(Q.setFromAxisAngle(V.copy(s.w).divideScalar(w), w * dt));
      let y = 1e9; for (const e of s.local) { V.copy(e).applyQuaternion(s.o.quaternion); if (V.y < y) { y = V.y; V2.copy(V); } } const suelo = this.o.suelo?.(s.o.position.x, s.o.position.z) ?? this.coche.raiz.position.y, h = s.o.position.y + y - suelo;
      if (h < 0) { s.o.position.y -= h; if (s.v.y < 0) s.v.y *= -.22; const r = exp(-dt * 7); s.v.x *= r; s.v.z *= r; s.w.multiplyScalar(exp(-dt * 6)); s.w.x += V2.z * -14 * dt; s.w.z += V2.x * 14 * dt; if (s.t > 1.2 && s.v.lengthSq() < .02 && s.w.lengthSq() < .25) s.quieto = true; if (s.t > 5) s.quieto = true; }
    }
  }
  /** Todo como de fábrica. */
  repara() {
    this.cola.length = 0; for (const s of this.volando) { const o = s.o; if (o.userData.nueva) { o.removeFromParent(); o.traverse(q => q.isMesh && q.geometry.dispose()); } else { o.userData.padre.add(o); o.position.copy(o.userData.local.p); o.quaternion.copy(o.userData.local.q); delete o.userData.local; } }
    for (const t of this.trozos) { const v = t.malla.userData.viva; if (!v) continue; v.P.set(v.P0); v.N.set(v.N0); for (let i = 0; i < v.D.length; i++) if ((i & 3) !== 3) v.D[i] = 0; if (this.ligero) { v.I.set(v.g0.index.array); v.g.index.needsUpdate = true; } for (const k of ['position', 'normal', 'dano']) v.g.attributes[k].needsUpdate = true; t.malla.geometry = v.g0; }
    const piv = this.ligero ? Object.values(this.coche.ruedas).map(o => o?.parent) : Object.values(this.coche.pivotes); for (const o of piv) if (o?.userData.reposo) { o.position.copy(o.userData.reposo.p); o.quaternion.copy(o.userData.reposo.q); delete o.userData.torcida; }
    this.volando = []; this.colgando = []; this.sueltas.clear(); this.usado = {}; this.marcos = {}; this.rotas = {}; this.torcida = {}; this.golpes = []; if (this.coche.abiertas) for (const k in this.coche.abiertas) this.coche.pon(k, 0);
  }
  /** Lista de golpes para guardar la partida o para repetirlos en otro nivel de detalle. */
  estado() { return this.golpes.map(g => ({ ...g })); }
  carga(L) { this.repara(); for (const g of L) g.roce ? this.roce(g) : this.golpe(g); }
}

/** Golpe equivalente a las diez zonas de la física (0 del. izq., 1 delante … 9 lateral izq.), para partidas guardadas que solo tienen los números. `r[i]` 0..1. */
export function desdeZonas(r, m) {
  const W = m.ancho / 2, E = m.batalla / 2, L = []; const P = [[-.6, 0], [0, 0], [.6, 0], 0, 0, [.6, 1], [0, 1], [-.6, 1]];
  r.forEach((v, i) => { if (v < .04) return; if (i < 3 || (i > 4 && i < 8)) { const [x, t] = P[i]; L.push({ punto: [-x * W, .5, t ? m.zaga : m.morro], direccion: [0, 0, t ? 1 : -1], dv: 1.1 + v * 14, forma: { tipo: 'coche', a: i === 1 || i === 6 ? .5 : .3 } }); } else { const s = i < 5 ? -1 : 1; L.push({ punto: [s * W, .55, (i === 3 || i === 9 ? .55 : -.55) * E], direccion: [-s, 0, 0], dv: 1.1 + v * 13, forma: { tipo: 'coche', a: .45 } }); } }); return L;
}
