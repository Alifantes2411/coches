// Lectura de los coches modelados en Blender (modelos/coches/*.glb.gz, los escribe tools/blender/empaqueta.mjs). Aquí solo hay datos: nada de Three.js, así que vale también en un Worker o en Node.
// Cada coche guarda un juego de vértices y tres listas de triángulos (niveles 0, 1 y 2), media pieza cuando es simétrica, y una lista de piezas comunes que se colocan y estiran al leer.
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const PASO = .12;
const infla = async b => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); if (u[0] !== 31 || u[1] !== 139) return u; return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };

/** Abre un archivo: { json, pide(accesor) } con las vistas ya descomprimidas. */
export async function abre(bytes) {
  const b = await infla(bytes); await MeshoptDecoder.ready; const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('no es un .glb');
  const n = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n))), o = 28 + n, vista = json.bufferViews.map(v => { const x = v.extensions?.EXT_meshopt_compression; if (!x) return b.slice(o + v.byteOffset, o + v.byteOffset + v.byteLength); const t = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(t, x.count, x.byteStride, b.subarray(o + x.byteOffset, o + x.byteOffset + x.byteLength), x.mode, x.filter); return t; });
  const pide = i => { const a = json.accessors[i], v = vista[a.bufferView], p = v.byteOffset + (a.byteOffset ?? 0), k = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]; return a.componentType === 5126 ? new Float32Array(v.buffer, p, a.count * k) : a.componentType === 5125 ? new Uint32Array(v.buffer, p, a.count) : a.componentType === 5122 ? new Int16Array(v.buffer, p, a.count * 4) : a.componentType === 5120 ? new Int8Array(v.buffer, p, a.count * 4) : new Uint8Array(v.buffer, p, a.count * 4); };
  const malla = m => json.meshes[m].primitives.map(p => { const e = p.extras ?? {}, A = p.attributes; return { mat: p.material === undefined ? null : json.materials[p.material].name, P: pide(A.POSITION), N: pide(A.NORMAL), D: pide(A._D), U: A.TEXCOORD_0 === undefined ? null : pide(A.TEXCOORD_0), I: [pide(p.indices), ...(e.n ?? [-1, -1]).map(i => i < 0 ? null : pide(i))], m: e.m, g: e.g }; });
  return { json, vista, pide, malla };
}
/** Piezas comunes: { L: [malla…] }. */
export async function abreComun(bytes) { const a = await abre(bytes); return { L: a.json.meshes.map((_, i) => a.malla(i)[0]) }; }

/** Clase de cada pieza para el sombreador (en `fab`): 1 capó, 2 cuerpo (de aquí sale el techo), 3 parabrisas, 4 luneta, 7 lo de dentro. */
export const CLASE = { Hood: 1, Chassis_Core: 2, Glass_Windshield: 3, Glass_Rear: 4, Glass_Quarter: 4, Interior: 7, Engine: 7, Steering_Wheel: 7 };
/** Normal en 12 bits (octaedro de 6 + 6). */
export const cifra = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } return Math.round((x + 1) * 31) * 64 + Math.round((y + 1) * 31); };
/** La misma cifra con la normal reflejada en x. */
export const cifraEspejo = c => { const k = c & 4095, y = k & 63, x = k >> 6; return (c & ~4095) | (62 - x) << 6 | y; };
/** Montón de vértices y triángulos que crece. */
class Monton {
  constructor(m = '', v = 512, i = 1536) { const fino = /^(Paint|Glass|Lens)/.test(m); if (fino || m === 'Detail') this.F = new Int16Array(v * 4); this.cls = 0; this.esc = fino ? 32767 : 127; this.P = new Float32Array(v * 3); this.N = new (fino ? Int16Array : Int8Array)(v * 4); this.U = new Float32Array(v * 2); this.C = new Uint8Array(v * 4); this.I = new Uint32Array(i); this.n = 0; this.ni = 0; }
  cabe(v, i) { if ((this.n + v) * 3 > this.P.length) { const c = Math.max(this.n + v, this.n * 2); for (const [k, s] of [['P', 3], ['N', 4], ['U', 2], ['C', 4], ...(this.F ? [['F', 4]] : [])]) { const q = new this[k].constructor(c * s); q.set(this[k].subarray(0, this.n * s)); this[k] = q; } } if (this.ni + i > this.I.length) { const q = new Uint32Array(Math.max(this.ni + i, this.ni * 2)); q.set(this.I.subarray(0, this.ni)); this.I = q; } }
  cierra() { const n = this.n; return { P: this.P.slice(0, n * 3), N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), C: this.C.slice(0, n * 4), F: this.F?.slice(0, n * 4), I: n < 65536 ? new Uint16Array(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), n }; }
}
const REM = { a: new Int32Array(0) };
/** Copia una malla al montón. o: { nv nivel, M matriz 3 × 4 o nada, pal(d) color, gan luz, c centro de la pieza, base suma que se aplica a la posición, esp reflejar en x } */
function vuelca(S, q, o) {
  const I0 = q.I[o.nv]; if (!I0?.length) return; const n0 = q.P.length / 3, partes = q.m ? [[0, I0.length, false], [0, q.m[1 + o.nv], true]] : [[0, I0.length, false]]; if (REM.a.length < n0) REM.a = new Int32Array(n0 * 2);
  const M = o.M, det = M ? M[0] * (M[5] * M[10] - M[6] * M[9]) - M[1] * (M[4] * M[10] - M[6] * M[8]) + M[2] * (M[4] * M[9] - M[5] * M[8]) : 1, rem = REM.a, lq = q.N.BYTES_PER_ELEMENT === 1 ? 127 : 32767, ln = S.esc / lq; let K = null; if (M) { const [a, b, c, , d, e, f, , g, h, i] = M; K = [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d]; if (det < 0) for (let k = 0; k < 9; k++) K[k] = -K[k]; }
  for (const [i0, l, mitad] of partes) {
    if (!l) continue; rem.fill(-1, 0, n0); S.cabe(Math.min(n0, l), l); const esp = mitad !== !!o.esp, dado = (det < 0) !== esp, { P, N, U, C, F, I } = S; let w = S.ni; const [cx, cy, cz] = o.c, bx = o.base ? cx : 0, by = o.base ? cy : 0, bz = o.base ? cz : 0;
    const v = i => { let r = rem[i]; if (r >= 0) return r; r = rem[i] = S.n++; let x = q.P[i * 3], y = q.P[i * 3 + 1], z = q.P[i * 3 + 2], nx = q.N[i * 4], ny = q.N[i * 4 + 1], nz = q.N[i * 4 + 2];
      if (M) { const X = M[0] * x + M[1] * y + M[2] * z + M[3], Y = M[4] * x + M[5] * y + M[6] * z + M[7], Z = M[8] * x + M[9] * y + M[10] * z + M[11]; x = X; y = Y; z = Z; const a = K[0] * nx + K[1] * ny + K[2] * nz, b = K[3] * nx + K[4] * ny + K[5] * nz, c = K[6] * nx + K[7] * ny + K[8] * nz, l = S.esc / (Math.hypot(a, b, c) || 1); nx = a * l; ny = b * l; nz = c * l; } else if (ln !== 1) { nx *= ln; ny *= ln; nz *= ln; }
      const wx = x + cx, wy = y + cy, wz = z + cz, eje = q.D[i * 4 + 1], p = o.pal[o.pi ?? q.D[i * 4 + 2]], j = r * 3; let u, t;     // el dibujo se proyecta con la pieza en su sitio
      if (q.U && eje === 3) { u = q.U[i * 2]; t = q.U[i * 2 + 1]; if (p.lente) u -= 256; } else { if (eje === 0) { u = wx; t = wy; } else if (eje === 1) { u = wz; t = wy; } else if (eje === 2) { u = wz; t = wx; } else { u = Math.abs(wx) + (eje === 4 ? -wz : wz); t = wy; } u /= p.e; t /= p.e; if (p.lente) u += 256 * p.lk; }      // 4 y 5: ópticas, se desenrollan por la esquina del coche. Las tulipas llevan las coordenadas en repeticiones y el número de dibujo × 256: lo dobla la tarjeta (materiales3d.js)
      if (esp) { x = -x; nx = -nx; } if (F) { const f = r * 4; F[f] = Math.round((esp ? -wx : wx) * 8000); F[f + 1] = Math.round(wy * 8000); F[f + 2] = Math.round(wz * 8000); F[f + 3] = S.cls * 4096 + cifra(nx, ny, nz); } P[j] = x + (esp ? -bx : bx); P[j + 1] = y + by; P[j + 2] = z + bz; N[r * 4] = Math.round(nx); N[r * 4 + 1] = Math.round(ny); N[r * 4 + 2] = Math.round(nz); U[r * 2] = u; U[r * 2 + 1] = t;
      const l = p.luz ? Math.min(1, q.D[i * 4] / 63 * o.gan) : 1; C[r * 4] = Math.sqrt(p.c[0] * l) * 255 + .5; C[r * 4 + 1] = Math.sqrt(p.c[1] * l) * 255 + .5; C[r * 4 + 2] = Math.sqrt(p.c[2] * l) * 255 + .5; C[r * 4 + 3] = q.U && eje === 3 && p.det ? 255 : p.a; return r; };
    for (let k = i0; k < i0 + l; k += 3) { const a = v(I0[k]), b = v(I0[k + 1]), c = v(I0[k + 2]); I[w++] = a; I[w++] = dado ? c : b; I[w++] = dado ? b : c; } S.ni = w;
  }
}
/** Neumático torneado (niveles 1 y 2): perfil con talón, protector, flanco y banda. El dibujo da la vuelta en u y va del talón interior al exterior en v. Buje en el origen, eje en x, cara de fuera hacia +x. */
const FILAS = [null, [0, 3, 5, 7, 9, 10], [0, 5, 9, 10]], VUELTA = [160, 44, 22];
const perfil = (R, r) => [[r - .006, .76], [r + .006, .90], [r + .014, .945], [r + .022, .955], [r + .030, .995], [r + (R - r) * .45, 1.055], [r + (R - r) * .66, 1.045], [R - .024, 1.00], [R - .012, .955], [R - .0045, .88], [R - .0010, .76]];
const enGoma = (tipo, v) => ((tipo > 3 ? 0 : tipo) + .01 + v * .98) / 4;      // las cuatro gomas van en bandas en la misma textura
export function neumatico(S, R, r, w, nv, c, esp, tipo = 0) {
  if (!nv) return neumaticoFino(S, R, r, w, tipo, c, esp);
  const h = w / 2, T = perfil(R, r), F = FILAS[nv].map(i => T[i]), seg = VUELTA[nv];
  const p = [...F.map(([a, b]) => [a, -h * b]), [R, -h * .40], [R, 0], [R, h * .40], ...F.slice().reverse().map(([a, b]) => [a, h * b])], n = p.length, k = F.length - 2, L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const a = L[k], b = L[n - 1 - k], fin = L[n - 1];
  S.cabe(n * (seg + 1), (n - 1) * seg * 6); const o = S.n, sx = esp ? -1 : 1;
  for (let i = 0; i < n; i++) { const q = p[Math.max(0, i - 1)], s = p[Math.min(n - 1, i + 1)], dr = s[0] - q[0], dy = s[1] - q[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l, v = L[i] < a ? L[i] / a * .285 : L[i] > b ? .715 + (L[i] - b) / (fin - b) * .285 : .285 + (L[i] - a) / (b - a) * .43, luz = Math.sqrt(.62 + .38 * Math.min(1, Math.max(0, (p[i][1] / h + 1) / 1.2))) * 255;
    for (let j = 0; j <= seg; j++) { const t = j / seg * 2 * Math.PI, cs = Math.cos(t), sn = Math.sin(t), e = S.n++; S.P[e * 3] = sx * p[i][1] + c[0]; S.P[e * 3 + 1] = p[i][0] * sn + c[1]; S.P[e * 3 + 2] = p[i][0] * cs + c[2]; S.N[e * 4] = sx * ny * 127; S.N[e * 4 + 1] = nr * sn * 127; S.N[e * 4 + 2] = nr * cs * 127; S.U[e * 2] = j / seg; S.U[e * 2 + 1] = enGoma(tipo, v); S.C[e * 4] = S.C[e * 4 + 1] = S.C[e * 4 + 2] = luz; S.C[e * 4 + 3] = 255; } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const A = o + i * (seg + 1) + j, B = A + seg + 1; const q = esp ? [A, B + 1, B, A, A + 1, B + 1] : [A, B, B + 1, A, B + 1, A + 1]; for (const x of q) S.I[S.ni++] = x; }
}
/** Dibujos de la banda: [vueltas del dibujo, hondo del surco, tacos]. Taco: [borde de dentro, borde de fuera (0 centro … 1 hombro … 1,45 flanco), principio y fin en la vuelta (0..1), inclinación, filas a lo ancho, laminillas, lados]. */
const BANDAS = [
  [62, .0075, [[-.15, .15, .05, .95, .10, 1, 1, 1], [.22, .54, .06, .92, .30, 2, 1, 2], [.61, 1.36, .10, .90, .10, 6, 1, 2]]],                                                                      // calle
  [52, .0070, [[-.11, .11, .00, 1.0, .0, 1, 0, 1], [.17, .50, .10, .88, .75, 3, 0, 2], [.56, 1.36, .07, .93, .30, 6, 0, 2]]],                                                                       // deportivo
  [34, .0125, [[.03, .36, .08, .80, .18, 2, 2, 1], [-.36, -.03, .58, 1.30, .18, 2, 2, 1], [.44, 1.44, .08, .74, .04, 7, 1, 2], [.44, .84, .80, 1.02, .04, 2, 0, 2]]],                              // campo y tierra
  [70, .0065, [[-.10, .10, .04, .97, .55, 2, 0, 1], [.15, .36, .04, .97, -.55, 2, 0, 2], [.41, .66, .04, .97, .45, 2, 0, 2], [.71, 1.22, .12, .92, .0, 4, 0, 2]]],                                  // clásico
  [56, .0095, [[-.17, .17, .10, .90, .35, 2, 3, 1], [.24, .56, .10, .90, .55, 2, 3, 2], [.64, 1.40, .12, .88, .15, 6, 2, 2]]],                                                                     // invierno
];
/** Neumático del coche completo: carcasa torneada con el flanco escalonado y los tacos de la banda uno a uno, con sus cantos matados y sus laminillas. */
function neumaticoFino(S, R, r, w, tipo, c, esp) {
  const h = w / 2, [pasos, hondo, L] = BANDAS[tipo] ?? BANDAS[0], sx = esp ? -1 : 1, T = perfil(R, r), giro = 2 * Math.PI / pasos;
  // media banda, del centro al flanco: [ancho, radio] por longitud de arco, con 1 en el hombro
  const D = [[0, R], [h * .30, R - .0001], [h * .55, R - .0006], [h * .72, R - .0018], [h * .84, R - .0042], [h * .93, R - .0088], [h * .985, R - .0165], [h * 1.012, R - .0260], [h * 1.030, R - .0370], [h * 1.04, R - .050]], l = [0]; for (let i = 1; i < D.length; i++) l.push(l[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1])); const u = l[4];
  const en = (t, d) => { const s = t < 0 ? -1 : 1, x = Math.min(Math.abs(t) * u, l[l.length - 1] - 1e-6); let i = 0; while (l[i + 1] < x) i++; const f = (x - l[i]) / (l[i + 1] - l[i]), y = D[i][0] + (D[i + 1][0] - D[i][0]) * f, q = D[i][1] + (D[i + 1][1] - D[i][1]) * f, tg = k => { const a = D[Math.max(0, k - 1)], b = D[Math.min(D.length - 1, k + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / m, (b[1] - a[1]) / m]; }, A = tg(i), B = tg(i + 1); let ny = -(A[1] + (B[1] - A[1]) * f), nr = A[0] + (B[0] - A[0]) * f; const m = Math.hypot(ny, nr); ny /= m; nr /= m; return [s * (y - ny * d), q - nr * d, s * ny, nr]; };
  const pon = (y, q, a, ny, nr, nt, luz, U, V) => { const e = S.n++, cs = Math.cos(a), sn = Math.sin(a), m = 127 / (Math.hypot(ny, nr, nt) || 1); S.P[e * 3] = sx * y + c[0]; S.P[e * 3 + 1] = q * sn + c[1]; S.P[e * 3 + 2] = q * cs + c[2]; S.N[e * 4] = sx * ny * m; S.N[e * 4 + 1] = (nr * sn + nt * cs) * m; S.N[e * 4 + 2] = (nr * cs - nt * sn) * m; S.U[e * 2] = U; S.U[e * 2 + 1] = enGoma(tipo, V); S.C[e * 4] = S.C[e * 4 + 1] = S.C[e * 4 + 2] = Math.sqrt(luz) * 255; S.C[e * 4 + 3] = 255; return e; };
  const cuad = (a, b, d, e) => { const q = esp ? [a, d, b, b, d, e] : [a, b, d, b, e, d]; for (const x of q) S.I[S.ni++] = x; };
  // carcasa: talón, escalones del protector, flanco y fondo del surco
  const fl = [[r - .006, .76], [r + .004, .885], [r + .010, .930], [r + .0165, .950], [r + .0170, .962], [r + .024, .968], [r + .027, 1.000], [r + .033, 1.004], [r + .0345, .990], [r + (R - r) * .38, 1.028], [r + (R - r) * .47, 1.052], [r + (R - r) * .56, 1.056], [r + (R - r) * .66, 1.050], [r + (R - r) * .665, 1.058], [r + (R - r) * .69, 1.056], [r + (R - r) * .695, 1.044]].filter(q => q[0] < R - .040), seg = VUELTA[0], M = [...fl.map(([q, y]) => [y * h, q]), [h * 1.036, R - .043]];
  for (const t of [1.36, 1.18, 1.02, .92, .80, .5, .2]) { const e = en(t, t > 1.3 ? hondo * .15 : t > 1.1 ? hondo * .75 : hondo); M.push([e[0], e[1]]); } const P = [...M.map(([y, q]) => [-y, q]), ...M.reverse()], n = P.length, nf = fl.length; S.cabe(n * (seg + 1), (n - 1) * seg * 6); const o = S.n;
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[0] - a[0]) / m, ny = -(b[1] - a[1]) / m, k = Math.min(i, n - 1 - i), piso = k > nf + 1, luz = piso ? .30 : (i < n / 2 ? .60 : 1), v = Math.min(1, Math.max(0, (P[i][1] - r + .006) / (R - r))) * .262; for (let j = 0; j <= seg; j++) pon(P[i][0], P[i][1], j / seg * 2 * Math.PI, ny, nr, 0, luz, piso ? .005 : j / seg, piso ? .5 : i < n / 2 ? v : 1 - v); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const A = o + i * (seg + 1) + j; cuad(A, A + seg + 1, A + 1, A + seg + 2); }
  // tacos
  for (const [t0, t1, s0, s1, sesgo, nf2, lam, lados] of L) for (let lado = 1; lado >= (lados > 1 ? -1 : 1); lado -= 2) for (let p = 0; p < pasos; p++) for (let q = 0; q <= lam; q++) {
    const hueco = .0011 / R / giro, larg = (s1 - s0 - hueco * lam) / (lam + 1), a0 = s0 + q * (larg + hueco), a1 = a0 + larg, ch = Math.min(.0013 / R / giro, larg * .2), tal = .0011 / R / giro, corre = lado < 0 && lados > 1 ? .5 : 0; S.cabe((nf2 + 1) * 10 + 16, nf2 * 30 + 24);
    const F = [[a0 - tal, 1], [a0, .0013 / hondo], [a0 + ch, 0], [a1 - ch, 0], [a1, .0013 / hondo], [a1 + tal, 1]], nt = [[-1, .12], [-.7, .7], [0, 1], [.7, .7], [1, .12]], filas = [];
    for (let j = 0; j <= nf2; j++) { const f = j / nf2, t = t0 + (t1 - t0) * f, caida = t > 1.05 ? Math.min(1, (t - 1.05) / (t1 - 1.05 + 1e-6)) : 0, E = [], g = F.map(([s, d]) => { const e = en(t * lado, hondo * d * (1 - caida * .85)); e.push((p + s + corre + sesgo * (f - .5) * lado * .5) * giro); return e; });
      for (let k = 0; k < 5; k++) for (const m of [k, k + 1]) { const e = g[m]; E.push(pon(e[0], e[1], e[4], e[2] * nt[k][1], e[3] * nt[k][1], nt[k][0], F[m][1] === 1 ? .34 : k === 2 ? 1 : .8, .005, .5)); } filas.push([E, g]); }
    const izq = lado > 0; for (let j = 0; j < nf2; j++) for (let k = 0; k < 5; k++) { const A = filas[j][0], B = filas[j + 1][0]; if (izq) cuad(A[k * 2], B[k * 2], A[k * 2 + 1], B[k * 2 + 1]); else cuad(B[k * 2], A[k * 2], B[k * 2 + 1], A[k * 2 + 1]); }
    for (const [j, d] of [[0, -1], [nf2, 1]]) { const g = filas[j][1], e = g.map((a, k) => pon(a[0], a[1], a[4], d * lado * .96, .25, 0, F[k][1] === 1 ? .34 : .8, .005, .5)); if ((d > 0) === izq) { cuad(e[1], e[0], e[4], e[5]); cuad(e[2], e[1], e[3], e[4]); } else { cuad(e[0], e[1], e[5], e[4]); cuad(e[1], e[2], e[4], e[3]); } }
  }
}

export const cuentaNeumatico = ([R, r, w, tipo], nv) => { const S = new Monton(); neumatico(S, R, r, w, nv, [0, 0, 0], false, tipo); return S.ni / 3; };
/** Niveles en que se ve una pieza común: 0, 1, 2, del completo hasta ese; 3 y 4, solo en los ligeros (1, o 1 y 2); 5, solo en el completo de escaparate. */
const seVe = (c, q) => c < 3 ? q <= c : c < 5 ? q > 0 && q <= c - 2 : q === 0;
/** Un coche leído, listo para sacar cualquiera de sus niveles. `comun`: lo que da abreComun. */
export class Archivo {
  constructor(a, comun) {
    const E = a.json.scenes[0].extras; this.json = a.json; this.ex = E; this.nodos = a.json.nodes; this.comun = comun; this.mallas = a.json.meshes.map((_, i) => a.malla(i)); this.piezas = {}; this.materiales = Object.fromEntries(a.json.materials.map(m => [m.name, m]));
    this.pal = E.paleta.map(([m, t, r, g, b, al, marca = 0]) => { const mat = E.mats[m], det = mat === 'Detail', len = /^(Lens|Emissive)/.test(mat); return { mat, det, c: [r, g, b], a: det ? (t < 0 ? 255 : t + 64 * marca) : marca ? 255 - marca : Math.round(al * 255), e: det ? E.escala[t] ?? 1 : len ? .06 : PASO, lente: len, lk: Math.max(0, t), luz: !mat.startsWith('Emissive') }; });
    const [iM, iA, n] = E.inst, M = a.vista[iM], A = a.vista[iA], F = new Float32Array(M.buffer, M.byteOffset, n * 12); this.inst = {};
    for (let i = 0; i < n; i++) { const p = E.piezas[A[i * 6 + 2]]; (this.inst[p] ??= []).push({ q: comun.L[A[i * 6] | A[i * 6 + 1] << 8], pi: A[i * 6 + 3], nv: A[i * 6 + 4], gan: A[i * 6 + 5] / 128, M: F.subarray(i * 12, i * 12 + 12) }); }
    const pos = {}, padre = {}; this.nodos.forEach((o, i) => o.children?.forEach(c => padre[c] = i)); const donde = i => pos[i] ??= padre[i] === undefined ? [0, 0, 0] : donde(padre[i]).map((v, k) => v + (this.nodos[i].translation?.[k] ?? 0));
    this.padre = padre; this.nodos.forEach((o, i) => { const p = o.extras?.pieza; if (p) this.piezas[p] = { i, centro: donde(i), malla: o.mesh, copia: o.extras.copia?.slice(E.raiz.length + 1), refleja: o.extras.refleja, vuelta: o.extras.vuelta, neumatico: o.extras.neumatico }; });
  }
  /** Mete una pieza en los montones por material (`da(material)`). `base`: en ejes del coche en vez de los de la pieza. */
  mete(p, nv, dame, base = false) {
    const da = m => { const S = dame(m); S.cls = CLASE[p] ?? 0; return S; }; const z = this.piezas[p], f = z.copia ? this.piezas[z.copia] : z, k = z.copia ?? p, esp = !!z.refleja, c = f.centro;
    if (z.neumatico) { const [R, r, w, tipo] = z.neumatico; neumatico(da('Tire'), R, r, w, nv, base ? z.centro : [0, 0, 0], z.centro[0] < 0, tipo); }
    if (f.malla !== undefined) for (const q of this.mallas[f.malla]) if (q.I[nv]) vuelca(da(q.mat), q, { nv, pal: this.pal, gan: 1, c, base, esp });
    for (const t of this.inst[k] ?? []) if (seVe(t.nv, nv) && t.q.I[nv]) vuelca(da(this.pal[t.pi].mat), t.q, { nv, M: t.M, pal: this.pal, pi: t.pi, gan: t.gan, c, base, esp });
  }
  /** Nivel 0, pieza a pieza (solo las que no son copia de otra): va dando [pieza, { material: geometría }], para poder repartirlo entre varios fotogramas. */
  *porPiezas() { for (const p in this.piezas) { if (this.piezas[p].copia) continue; const S = {}; this.mete(p, 0, m => S[m] ??= new Monton(m)); const g = {}; for (const m in S) if (S[m].ni) g[m] = S[m].cierra(); if (Object.keys(g).length) yield [p, g]; } }
  /** Nivel 0 entero: { pieza: { material: geometría } }. */
  completo() { return Object.fromEntries(this.porPiezas()); }
  /** Niveles 1 y 2: { cuerpo: { material: geometría con tramos }, rueda, freno: { material: geometría } }, con la rueda delantera izquierda centrada en su buje. El freno no gira. */
  ligero(nv) {
    const S = {}, W = {}, B = {}, tr = {}; const orden = Object.keys(this.piezas).filter(p => !/^(Tire|Rim|Brake_Disc|Wheel)_/.test(p));
    for (const p of orden) { const antes = {}; this.mete(p, nv, m => { S[m] ??= new Monton(m, 4096, 12288); antes[m] ??= [S[m].n, S[m].ni]; return S[m]; }, true); for (const m in antes) { const [v, i] = antes[m]; if (S[m].ni > i) (tr[m] ??= []).push({ pieza: p, v, nv: S[m].n - v, i, ni: S[m].ni - i }); } }
    for (const a of ['Tire', 'Rim', 'Brake_Disc']) if (this.piezas[a + '_FL']) { const X = a[0] === 'B' ? B : W; this.mete(a + '_FL', nv, m => X[m] ??= new Monton(m)); }
    const cuerpo = {}, rueda = {}, freno = {}; for (const m in B) if (B[m].ni) freno[m] = B[m].cierra(); for (const m in S) if (S[m].ni) cuerpo[m] = { ...S[m].cierra(), tramos: tr[m] }; for (const m in W) if (W[m].ni) rueda[m] = W[m].cierra(); return { cuerpo, rueda, freno };
  }
}
/** Marca de un vértice (alerón 1, cola de escape 2, tercera luz o pinza 3) a partir del alfa de su color. */
export const marcaDe = (mat, a) => mat === 'Detail' ? a === 255 ? 0 : a >> 6 : a > 250 ? 255 - a : 0;
export async function abreCoche(bytes, comun) { return new Archivo(await abre(bytes), comun); }
