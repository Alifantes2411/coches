// Los coches de Blender dentro del juego. Da lo mismo que `createCar` de car.js (color, taller, ruedas, luces, daños…) montado sobre Coche3D (nivel 0) y CocheLigero (1 y 2).
// Dos sistemas de ejes: los del coche nuevo (x izquierda, y arriba, z delante) y los del juego (x delante, y arriba, z derecha). Todo lo del coche nuevo cuelga de un grupo girado un cuarto de vuelta.
import * as THREE from 'three';
import { ZONES } from '../../engine/index.ts';
import { stockLook } from '../aspecto.js';
import { dressSeat } from '../piloto.js';
import { Coche3D, CocheLigero, mallas0, mallasN, sueltaMallas } from './coche3d.js';
import { Destruccion, desdeZonas } from './destruccion.js';
import { Driver } from './driver.js';
import { marcaDe } from './formato3d.js';
import { CAL, FINISH, GILT, RIM, SHADE, SKIN, WRAPS, flameGeo, flameMaterial, glowRing } from './comunes.js';
import { byId } from './inventados/datos.js';
import { BRANDS } from './inventados/marcas.js';
import { lookOf } from './inventados/cabinas.js';
import { cabinFor, pilot, specFor } from './inventados/montar.js';
import { comun, delTaller, espejoRoto, material, uniformes } from './materiales3d.js';
import { crestMat, mat as comunes } from './mats.js';
import { neonLight } from './neon.js';
import { flakeOf, lively, packMaterial } from './paint.js';
import { fitRim } from './piezas.js';
import { buildKit, neonPath, tipsOf } from './tuning.js';
import { wrapTexture } from './vinilos.js';
import { rimMaterial, rimPaint } from './wheel.js';

const PI = Math.PI, RUEDAS = ['FL', 'FR', 'RL', 'RR'], CLARO = { value: 0 }, NOPAINT = { uFlake: { value: 0 }, uDirt: { value: 0 } };
const aJuego = p => [p[2], p[1], -p[0]], aNuevo = p => [-p[2], p[1], p[0]], V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), BX = new THREE.Vector3(1, 0, 0), BY = new THREE.Vector3(0, 1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SOMBRA = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });      // no se ve: solo proyecta
const cerca = o => { o.traverse(q => { q.userData.near = true; }); return o; }, at = (A, s, z) => new THREE.BufferAttribute(A, s, z);

// ---------- por modelo ----------
/** Lo que comparten todos los coches de un modelo. `a`: archivo leído; `T`: texturas; `driver`: piloto de muestra (inv-comun). */
export function modelo3d(id, a, T, driver, hilo) {
  const f = { ...a.nodos[0].extras, piezas: bisagras(a) }, m = f.medidas, k = f.anclas, s0 = specFor(id), esc = (k.escapes || []).map(aJuego), uno = esc[0] || [m.zaga, .3, 0], M = { id, a, T, ficha: f, hilo, nuevo: true };
  M.spec = Object.assign({}, s0, { ...(k.arco && { arch: s0.arch.map(A => ({ ...A, y: k.arco[1], rx: k.arco[0], ry: k.arco[0], n: k.arco[2] })) }), height: m.alto, eye: aJuego(k.ojo), rimR: k.llanta, box: [m.zaga, m.alto, m.morro], exhaust: [Math.min(...esc.map(e => e[0]), uno[0]), uno[1], Math.max(0, ...esc.map(e => Math.abs(e[2])))], twin: 0, bocas: esc.length ? esc.map(e => e[2]) : null, ev: !esc.length });
  // bocas del escape, por parejas juntas: de ahí salen los fogonazos
  M.bocas = []; for (const e of esc) { const g = M.bocas.find(g => Math.abs(g.z - e[2]) < .2); if (g) { g.z = (g.z * g.n + e[2]) / ++g.n; } else M.bocas.push({ x: e[0], y: e[1], z: e[2], n: 1 }); }
  M.B = { maps: {}, get skin() { return this.s ||= piel(a); }, get bajos() { return this.b ||= bajos(a); } }; M.kit = { geo: new THREE.BufferGeometry().setAttribute('position', at(new Float32Array(0), 3)) };
  { const L = mallasN(a, 1).cuerpo.Paint, t = L?.userData.tramos.find(t => t.pieza === 'Hood'), w = [0, 0, 0]; let front = 9, z0 = 9, z1 = -9; // ancho del capó en tres sitios y altura de su borde: lo usan las tomas de aire
    if (t) { const P = L.attributes.position.array, e = (t.v + t.nv) * 3; for (let i = t.v * 3; i < e; i += 3) { if (Math.abs(P[i]) < .30) z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); } for (let i = t.v * 3; i < e; i += 3) { const u = (P[i + 2] - z0) / (z1 - z0), j = u < .2 ? 0 : u < .75 ? 1 : 2; w[j] = Math.max(w[j], Math.abs(P[i])); if (u > .9 && Math.abs(P[i]) < .25) front = Math.min(front, P[i + 1]); } }
    if (z0 > z1) { z0 = .8; z1 = m.morro - .1; } const mid = z0 + (z1 - z0) * .5; M.P = { hood: [w[0] || .7, w[1] || .7, w[2] || .6, (front < 9 ? front : m.alto * .6) - .05], hoodX: [z0 + .02, mid, s0.cy || 0] }; }
  M.wheel = { group: { children: [null, { geometry: new THREE.PlaneGeometry(.01, .01) }] }, get near() { return this.g ||= muestra(a); } };
  M.velo = velo(a, k); M.driver = pilot(driver, s0.brand); { const D = M.driver, [ex, ey, ez] = D.Q0?.e || [D.Q.ex, D.Q.ey, D.Q.ez], o = aJuego(k.ojo); M.asiento = [o[0] - ex, o[1] - ey + (k.cabeza || 0), o[2] - ez]; const col = columna(k.volante, true); for (const j of [12, 13, 14]) col.elements[j] -= M.asiento[j - 12]; M.driver = { ...D, Q: { ...D.Q, col, lever: aJuego(k.pomo).map((v, i) => v - M.asiento[i]) } }; }
  return M;
}
/** Bisagras del archivo: { pieza: { pivote, eje, tope } } en ejes del coche. */
const bisagras = a => Object.fromEntries(a.nodos.flatMap((n, i) => { const k = n.extras?.pivote_de; if (!k) return []; const p = [0, 0, 0]; for (let j = i; j !== undefined; j = a.padre[j]) (a.nodos[j].translation ?? []).forEach((v, c) => { p[c] += v; }); return [[k, { pivote: p, eje: n.extras.eje, tope: n.extras.tope }]]; }));
/** Ejes del volante: x a la derecha del coche, y hacia arriba por el plano del aro, z hacia el piloto. */
function columna({ p, eje }, juego) { const f = juego ? aJuego : v => v, z = V.fromArray(f(eje)).normalize().clone(), x = V.fromArray(f([-1, 0, 0])).clone(); x.addScaledVector(z, -x.dot(z)).normalize(); return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(...f(p)); }
const NEGRO = new Set([2]), MOLDURA = new Set([0, 1, 2, 4, 5]);      // techos y remates en negro brillo: van con los plásticos, pero son carrocería
/** Faldones y estribos de serie, que no son chapa: puntos [x, y, z] de los plásticos de los bajos, para que los del taller los tapen. */
function bajos(a) { const g = mallasN(a, 1).cuerpo.Detail, O = []; if (!g) return O; const A = g.attributes.position.array, J = g.index.array; for (const t of g.userData.tramos) if (/^Chassis_Core/.test(t.pieza)) for (let i = t.i; i < t.i + t.ni; i++) { const p = J[i] * 3, q = J[i % 3 === 2 ? i - 2 : i + 1] * 3; if (A[p + 1] > .5 || A[p] * A[q] < 0) continue; const n = Math.ceil(Math.abs(A[p + 2] - A[q + 2]) / .04) || 1; for (let k = 0; k < n; k++) { const u = k / n, v = c => A[p + c] + (A[q + c] - A[p + c]) * u; O.push(v(2), v(1), Math.abs(v(0))); } } return O; }
/** Carrocería por fuera en ejes del juego: de ella se miden el taller y el neón. */
function piel(a) {
  const C = mallasN(a, 1).cuerpo, P = [], I = []; for (const m of ['Paint', 'Paint2', 'Detail']) { const g = C[m]; if (!g) continue; const A = g.attributes.position.array, J = g.index.array; for (const t of g.userData.tramos) { const techo = m === 'Detail' && /^(Chassis_Core|Trunk_Lid|Fender|Door)/.test(t.pieza), lado = /^(Fender|Door)/.test(t.pieza); if (m === 'Detail' && !techo && !/^Bumper/.test(t.pieza) || /^SideMirror/.test(t.pieza)) continue; if (techo) { const o = P.length / 3, K = C[m].attributes.color.array, r = new Map(); for (let i = t.i; i < t.i + t.ni; i += 3) { if (!(lado ? MOLDURA : NEGRO).has(K[J[i] * 4 + 3])) continue; for (let c = 0; c < 3; c++) { const v = J[i + c]; if (!r.has(v)) { r.set(v, P.length / 3); P.push(A[v * 3 + 2], A[v * 3 + 1], -A[v * 3]); } I.push(r.get(v)); } } continue; } const o = P.length / 3 - t.v; for (let i = t.v * 3; i < (t.v + t.nv) * 3; i += 3) P.push(A[i + 2], A[i + 1], -A[i]); const K = C[m].attributes.color.array; for (let i = t.i; i < t.i + t.ni; i += 3) if (marcaDe(m, K[J[i] * 4 + 3]) !== 1) I.push(J[i] + o, J[i + 1] + o, J[i + 2] + o); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
/** Llanta de serie suelta, para enseñarla en la tienda: eje z hacia fuera y los colores en el formato de las piezas sueltas. */
function muestra(a) {
  const g = mallasN(a, 1).L.Rim, c = a.materiales.Rim.pbrMetallicRoughness, A = g.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 3), M = new Uint8Array(n * 4), k = A.normal.array.BYTES_PER_ELEMENT === 1 ? 1 : 1 / 258, col = c.baseColorFactor ?? [1, 1, 1];
  for (let i = 0; i < n; i++) { for (const [d, s, q] of [[P, A.position.array, 3], [N, A.normal.array, 4]]) { const e = q === 4 ? k : 1; d[i * 3] = -s[i * q + 2] * e; d[i * 3 + 1] = s[i * q + 1] * e; d[i * 3 + 2] = s[i * q] * e; } for (let j = 0; j < 3; j++) C[i * 3 + j] = Math.sqrt(col[j]) * A.color.array[i * 4 + j]; M[i * 4] = (c.roughnessFactor ?? .4) * 255; M[i * 4 + 1] = Math.max(.35, c.metallicFactor ?? 0) * 255; }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', at(P, 3)); o.setAttribute('normal', at(N, 3, true)); o.setAttribute('aC', at(C, 3, true)); o.setAttribute('aM', at(M, 4, true)); o.setIndex(g.index); return o;
}
/** Velo de la llanta de serie al girar deprisa: cuánto tapan los radios y hasta dónde salen a cada distancia del centro. */
function velo(a, k) {
  const g = mallasN(a, 1).L.Rim, r = k.llanta || .2, n = 72, D = new Float32Array(n * n).fill(-9); if (!g) return null; const P = g.attributes.position.array, I = g.index.array, px = v => (v / r + 1) * n / 2;
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ax = px(P[a + 2]), ay = px(P[a + 1]), bx = px(P[b + 2]), by = px(P[b + 1]), cx = px(P[c + 2]), cy = px(P[c + 1]), d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-6) continue; for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < Math.min(n, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x < Math.min(n, Math.max(ax, bx, cx)); x++) { const X = x + .5 - ax, Y = y + .5 - ay, u = (X * (cy - ay) - (cx - ax) * Y) / d, v = ((bx - ax) * Y - X * (by - ay)) / d; if (u < -.01 || v < -.01 || u + v > 1.01) continue; const h = P[a] + (P[b] - P[a]) * u + (P[c] - P[a]) * v; if (h > D[y * n + x]) D[y * n + x] = h; } }
  const T = Array.from({ length: 49 }, () => [0, 0, -9]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = Math.hypot(x + .5 - n / 2, y + .5 - n / 2) / n * 2; if (q >= 1) continue; const t = T[Math.round(q * 48)], h = D[y * n + x]; t[0]++; if (h > .012) t[1]++; if (h > t[2]) t[2] = h; }
  const cover = T.map(([c, s]) => c ? s / c : 0), z = T.map(t => t[2]); for (let i = 1; i < 49; i++) if (z[i] < 0) z[i] = z[i - 1]; const veil = new THREE.LatheGeometry(Array.from({ length: 15 }, (_, i) => new THREE.Vector2(Math.max(.0005, (r - .004) * i / 14), Math.max(z[Math.round(i / 14 * 47)], .01) + .002)), 40); veil.rotateX(PI / 2); { const A = veil.attributes.position, U = veil.attributes.uv; for (let i = 0; i < A.count; i++) U.setXY(i, .5 + A.getX(i) / r / 2, .5 + A.getY(i) / r / 2); }
  return { veil, map: comunes('blur', 198, cover).map, pitch: 2 * PI / (k.rayos || 5) };
}
/** Suelta lo que un modelo guarda en memoria y en la tarjeta. */
export function sueltaModelo(M) { sueltaMallas(M.a); COMPLETOS.delete(M.a); for (const g of [M.B.s, M.wheel.g, M.velo?.veil, ...(M.kits ? [...M.kits.values()].map(k => k.geo) : []), ...Object.values(M.tipGeo || {}), ...(M.escapes ? [...M.escapes.values()] : [])]) g?.dispose(); M.velo?.map?.dispose(); }

// ---------- el coche completo se hace a ratos, sin parar el juego ----------
const COMPLETOS = new Map(), CABEN = 3;      // archivos con el nivel 0 hecho → coches que lo llevan
const OBRAS = new Map(), BOMBAS = new Set(); let vuelta = 0;
const late = () => { vuelta = 0; const t0 = performance.now(); for (const [a, o] of OBRAS) { while (performance.now() - t0 < 7) if (o.gen.next().done) { OBRAS.delete(a); for (const f of o.fin) f(); break; } break; } for (const c of BOMBAS) if (!c()) BOMBAS.delete(c); if (OBRAS.size || BOMBAS.size) sigue(); }, sigue = () => { vuelta ||= requestAnimationFrame(late); };
/** Pide el nivel 0 de un archivo; `ya`: termina ahora. */
function pide0(a, f, ya) { if (a.listo0) return f(); let o = OBRAS.get(a); if (!o) OBRAS.set(a, o = { gen: mallas0(a), fin: new Set() }); o.fin.add(f); if (ya) { while (!o.gen.next().done); OBRAS.delete(a); for (const f of o.fin) f(); } else sigue(); }

// ---------- piezas del taller: del formato de las piezas sueltas (aC, aM) a los materiales del coche ----------
const PIEZA = ['Chassis_Core', 'Bumper_Front', 'Bumper_Rear', 'Hood', 'SideMirror_R', 'SideMirror_L'], TES = { brillo: 2, carbono: 18, cromo: 19, cepillado: 20, claro: 35, mate: 36, metal: 37 };
/** Pasa a los ejes del coche nuevo los trozos `[geo, inicio, cuántos, pieza]`. `off(pieza)`: centro de cada una (nivel 0). Devuelve { Paint, Detail } con tramos. */
function convierte(L, off) {
  const S = { Paint: null, Detail: null }, hace = () => ({ P: [], N: [], U: [], C: [], F: [], T: [] });
  for (const [g, i0, n, pieza] of L) {
    const A = g.attributes, P = A.position.array, N = A.normal.array, nk = N instanceof Float32Array ? 127 : 1, K = A.aC?.array, M = A.aM?.array, o = off?.(pieza) ?? [0, 0, 0], idx = g.index?.array;
    for (const cual of ['Paint', 'Detail']) { const q = S[cual] ??= hace(), v0 = q.P.length / 3;
      for (let t = i0; t < i0 + n; t += 3) { const j0 = idx ? idx[t] : t, pint = M && (M[j0 * 4 + 2] > 127 || M[j0 * 4 + 3] > 127); if ((cual === 'Paint') !== !!pint) continue;
        for (let k = 0; k < 3; k++) { const j = idx ? idx[t + k] : t + k, x = -P[j * 3 + 2], y = P[j * 3 + 1], z = P[j * 3], nx = -N[j * 3 + 2] * nk, ny = N[j * 3 + 1] * nk, nz = N[j * 3] * nk, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz); q.P.push(x - o[0], y - o[1], z - o[2]); q.N.push(nx, ny, nz, 0);
          const e = cual === 'Paint' ? .12 : .1; if (ax >= ay && ax >= az) q.U.push(z / e, y / e); else if (ay > az) q.U.push(z / e, x / e); else q.U.push(x / e, y / e); let c = [K[j * 3], K[j * 3 + 1], K[j * 3 + 2]], al;
          if (cual === 'Paint') { al = M[j * 4 + 2] > 127 ? M[j * 4 + 3] > 127 ? 250 : 255 : 249; if (al !== 250) c = [255, 255, 255]; } else { const r = M[j * 4] / 255, me = M[j * 4 + 1] > 127, os = Math.max(...c) < 60; al = me ? r < .13 ? TES.cromo : r < .32 ? TES.metal : TES.cepillado : r < .2 && os ? TES.brillo : r < .5 ? TES.claro : TES.mate; if (al === TES.brillo) c = [255, 255, 255]; }
          q.C.push(...c, al); q.F.push(Math.round(x * 8000), Math.round(y * 8000), Math.round(z * 8000), cifraN(nx, ny, nz)); } }
      const nv = q.P.length / 3 - v0; if (nv) { const u = q.T.at(-1); if (u?.pieza === pieza) { u.nv += nv; u.ni += nv; } else q.T.push({ pieza, v: v0, nv, i: v0, ni: nv }); } }
  }
  const R = {}; for (const m in S) { const q = S[m]; if (!q?.P.length) continue; const g = new THREE.BufferGeometry(), n = q.P.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(q.P, 3)); g.setAttribute('normal', at(Int8Array.from(q.N), 4, true)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.U, 2)); g.setAttribute('color', at(Uint8Array.from(q.C), 4, true)); g.setAttribute('fab', at(Int16Array.from(q.F), 4)); const I = n < 65536 ? new Uint16Array(n) : new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(at(I, 1)); g.userData.tramos = q.T; R[m] = g; } return R;
}
const cifraN = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } return Math.round((x + 1) * 31) * 64 + Math.round((y + 1) * 31); };
/** Aletines de serie de las esquinas del paragolpes delantero, uno a uno y a cada lado: [caja en los ejes del juego, triángulos]. Son trozos sueltos de `Detail`; `o` es el centro de la pieza (nivel 0). */
function aletinesDe(g, t, o, spec) {
  const P = g.attributes.position.array, I = g.index.array, W = new Map(), F = [], cabo = i => { while (F[i] !== i) i = F[i] = F[F[i]]; return i; }, id = v => { const k = [0, 1, 2].map(c => Math.round(P[v * 3 + c] * 5e3)).join(); let q = W.get(k); if (q === undefined) { W.set(k, q = F.length); F.push(q); } return q; }, fin = t.ni < 0 ? I.length : t.i + t.ni, D = new Map();
  for (let i = t.i; i < fin; i += 3) { const p = cabo(id(I[i])); F[cabo(id(I[i + 1]))] = p; F[cabo(id(I[i + 2]))] = cabo(p); }
  for (let i = t.i; i < fin; i += 3) { const k = cabo(id(I[i])); let c = D.get(k); if (!c) D.set(k, c = { b: [9, -9, 9, -9, 9, -9], L: [] }); c.L.push(i); for (let j = 0; j < 3; j++) { const v = I[i + j] * 3; [P[v + 2] + o[2], P[v + 1] + o[1], -P[v] - o[0]].forEach((x, e) => { c.b[e * 2] = Math.min(c.b[e * 2], x); c.b[e * 2 + 1] = Math.max(c.b[e * 2 + 1], x); }); } }
  const A = spec.arch[0]; return [...D.values()].filter(({ b }) => b[1] - b[0] > .14 && b[3] - b[2] < .085 && b[0] - A.x - A.rx < .35 && Math.max(Math.abs(b[4]), Math.abs(b[5])) > spec.halfWidth * .80);
}
/** ¿Alguna pieza del taller pasa por donde está ese aletín? Mira su mitad de delante, donde no llega la moldura de la rueda. */
function tapado(kit, b) {
  const x0 = b[0] + (b[1] - b[0]) * .5, x1 = b[1] + .02, za = Math.min(Math.abs(b[4]), Math.abs(b[5])) - .05, zb = Math.max(Math.abs(b[4]), Math.abs(b[5])) + .05; let y0 = 9, y1 = -9;
  for (const [g, i0, n, p] of kit ?? []) if (p === 'Bumper_Front') { const P = g.attributes.position.array, I = g.index?.array; for (let i = i0; i < i0 + n; i++) { const v = (I ? I[i] : i) * 3, z = Math.abs(P[v + 2]); if (P[v] > x0 && P[v] < x1 && z > za && z < zb) { y0 = Math.min(y0, P[v + 1]); y1 = Math.max(y1, P[v + 1]); } } } return y0 < b[2] + .01 && y1 > (b[2] + b[3]) / 2;
}
/** Cola de escape más gorda: cada boca crece alrededor de su centro. */
function engorda(M, g, k, off) { if (k < 1.02) return g; const C = M.escapes ??= new Map(), key = g.uuid + k.toFixed(2); let r = C.get(key); if (r) return r; const L = M.ficha.anclas.escapes, kk = L.some((a, i) => L.some((b, j) => i !== j && Math.hypot(a[0] - b[0], a[1] - b[1]) < .13)) ? 1 + (k - 1) * .5 : k, P = g.attributes.position.array.slice(); for (let i = 0; i < P.length; i += 3) { const x = P[i] + off[0], y = P[i + 1] + off[1]; let b = L[0], d = 9; for (const e of L) { const h = Math.hypot(e[0] - x, e[1] - y); if (h < d) { d = h; b = e; } } P[i] += (x - b[0]) * (kk - 1); P[i + 1] += (y - b[1]) * (kk - 1); } r = new THREE.BufferGeometry(); for (const n in g.attributes) r.setAttribute(n, g.attributes[n]); r.setAttribute('position', at(P, 3)); r.setIndex(g.index); r.userData = g.userData; C.set(key, r); return r; }
/** Pinza de otro color: la misma malla con los vértices de la pinza repintados. */
function pinza(M, g, col) { const C = M.escapes ??= new Map(), key = g.uuid + col.join(); let r = C.get(key); if (r) return r; const c = new THREE.Color(col[0]), q = [c.r, c.g, c.b].map(v => Math.sqrt(v) * 255), al = 64 * 3 + (col[2] > .5 ? TES.metal : TES.claro), A = g.attributes.color.array.slice(); for (let i = 0; i < A.length; i += 4) if (marcaDe('Detail', A[i + 3]) === 3) { A[i] = q[0]; A[i + 1] = q[1]; A[i + 2] = q[2]; A[i + 3] = al; } r = new THREE.BufferGeometry(); for (const n in g.attributes) r.setAttribute(n, g.attributes[n]); r.setAttribute('color', at(A, 4, true)); r.setIndex(g.index); C.set(key, r); return r; }
/** Espejo con las coordenadas de lo que enseña la cámara trasera: u = 1 a la izquierda del coche. */
function luneta(g) { if (g.userData.uv) return; g.userData.uv = 1; const P = g.attributes.position.array, b = [9, 9, -9, -9]; for (let i = 0; i < P.length; i += 3) { b[0] = Math.min(b[0], P[i]); b[2] = Math.max(b[2], P[i]); b[1] = Math.min(b[1], P[i + 1]); b[3] = Math.max(b[3], P[i + 1]); } const U = g.attributes.uv.array; for (let i = 0, j = 0; i < P.length; i += 3, j += 2) { U[j] = (P[i] - b[0]) / (b[2] - b[0]); U[j + 1] = (P[i + 1] - b[1]) / (b[3] - b[1]); } g.attributes.uv.needsUpdate = true; }

let BARRIL, BM; const barril = (r, w) => { const k = r.toFixed(3) + w.toFixed(3); BARRIL ??= new Map(); if (!BARRIL.has(k)) { const g = new THREE.LatheGeometry([[r + .004, -w * .47], [r - .010, -w * .44], [r - .022, -w * .2], [r - .024, w * .2], [r - .008, w * .43]].map(q => new THREE.Vector2(...q)), 48); g.rotateX(PI / 2); BARRIL.set(k, g); } return BARRIL.get(k); };
let CAP; const capGeo = () => CAP ||= new THREE.PlaneGeometry(.054, .054), capZ = g => g.userData.capZ ??= (() => { const P = g.attributes.position; let z = -9; for (let i = 0; i < P.count; i++) if (Math.hypot(P.getX(i), P.getY(i)) < .024) z = Math.max(z, P.getZ(i)); return z > -9 ? z + .0012 : .06; })();
let turno = 0;      // cuándo se preparó por última vez un coche para los golpes: de uno en uno

// ---------- un coche ----------
export function crearCoche(M, color) {
  const { id, a, T, spec, ficha } = M, { medidas: m, anclas: k } = ficha, root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const U = uniformes(), mine = { value: 0 }, mat = {}; for (const n in a.materiales) mat[n] = material(a.materiales[n], T, U); mat.Detail = comun(T, U).Detail; delete mat.Tire;
  for (const n of ['Paint', 'Paint2']) if (mat[n]) lively(mat[n], mine, false); for (const n of ['Glass', 'Lens', 'Rim', 'Detail']) if (mat[n]) lively(mat[n], mine);
  const taller = delTaller(mat.Paint, a.materiales.Paint, T, U); lively(taller.Paint, mine, false); lively(taller.Detail, mine);
  U.uFit.value.set(4.02 / spec.length, spec.am, 1.44 / spec.height, .83 / spec.halfWidth); const base = { r: mat.Paint.roughness, m: mat.Paint.metalness, cc: mat.Paint.clearcoat, cr: mat.Paint.clearcoatRoughness, c: mat.Paint.color.clone(), rim: mat.Rim && { c: mat.Rim.color.clone(), r: mat.Rim.roughness, m: mat.Rim.metalness } }, rayas = byId[id]?.stripe && mat.Paint2, deRaya = rayas && { c: rayas.color.clone(), r: rayas.roughness, m: rayas.metalness, cc: rayas.clearcoat, cr: rayas.clearcoatRoughness };
  const mats = [], keep = q => { mats.push(q); return q; }, lensM = keep(new THREE.MeshStandardMaterial({ color: '#e6ebef', roughness: .08, metalness: .25, emissive: '#fff0d8', emissiveIntensity: .12, envMapIntensity: 1.3 })), redM = keep(new THREE.MeshStandardMaterial({ color: '#4a0406', roughness: .25, emissive: '#ff1a10', emissiveIntensity: .5 }));
  const inter = new THREE.Group(); inter.rotation.y = PI / 2; chassis.add(inter); const cuerpo = new THREE.Mesh(M.B.skin, SOMBRA); cuerpo.visible = false; chassis.add(cuerpo);
  // volante: gira el que lleve el nivel completo
  const steer = new THREE.Group(), eje = new THREE.Quaternion().setFromRotationMatrix(columna(k.volante));
  // ruedas
  const wheels = RUEDAS.map((w, i) => {
    const sx = i < 2 ? 1 : -1, sz = i % 2 ? 1 : -1, pivot = new THREE.Group(), spin = new THREE.Group(), W = new THREE.Group(); if (sz < 0) W.rotation.y = PI; spin.add(W); pivot.add(spin); pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot);
    const blur = new THREE.Mesh(M.velo?.veil, keep(new THREE.MeshStandardMaterial({ map: M.velo?.map, metalness: .35, roughness: .42, transparent: true, opacity: 0, side: THREE.DoubleSide }))); blur.visible = false; W.add(blur); const face = new THREE.Mesh(M.wheel.near, rimMaterial()); face.visible = false; face.castShadow = face.receiveShadow = true; W.add(face); const inner = new THREE.Mesh(barril(spec.rimR, spec.tyreW), BM ||= new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: .5, metalness: .6, side: THREE.DoubleSide })); inner.visible = false; W.add(inner);
    const cap = BRANDS[spec.brand] ? new THREE.Mesh(capGeo(), crestMat(spec.brand)) : null; if (cap) { cap.visible = false; cap.renderOrder = 1; W.add(cap); }
    const heat = glowRing(k.disco?.[1] || spec.rimR * .8, W, mats, k.disco?.[0]); heat.position.z = (k.disco?.[2] ?? .0115) + .001; return { x: sx * spec.axle, z: sz * spec.track, pivot, spin, wheel: W, face, inner, blur, cap, cal: null, front: sx > 0, side: sz, heat, niveles: [], va: 0 };
  });
  // ---------- niveles ----------
  const N = [null, null, null]; let visto = -1, dentro = false, espejos = null, LK = null, kit = null, kitKey = '', llevan = '', llanta = null, freno = null, tuberia = 1, neon = null, driver = null, garb = null;
  const cuelga = (n, c) => { const g = new THREE.Group(); g.rotation.y = PI / 2; g.add(c.raiz); g.visible = false; chassis.add(g); const R = { n, c, g, ruedas: [], giran: [], d: null, k: 0, kit: [] };
    RUEDAS.forEach((w, i) => { const p = n ? c.ruedas[w].parent : c.pivotes['Wheel_' + w], h = new THREE.Group(); h.rotation.y = PI / 2; p.position.set(0, 0, 0); if (p.userData.reposo) p.userData.reposo.p.set(0, 0, 0); h.add(p); h.visible = false; wheels[i].pivot.add(h); R.ruedas.push(h); R.giran.push(n ? c.ruedas[w] : c.piezas['Wheel_' + w].nodo); R.giran[i].rotation.x = wheels[i].va; });
    R.mallas = []; for (const o of [g, ...R.ruedas]) o.traverse(q => { if (!q.isMesh) return; q.userData.m = q.material; q.userData.sol = q.castShadow; R.mallas.push(q); }); R.cola = c.extras.filter(e => e.que === 'cola'); R.ala = c.extras.filter(e => e.que === 'ala'); R.espejo = c.extras.filter(e => e.que === 'espejo'); for (const e of R.cola) e.malla.userData.g = e.malla.geometry; R.llantas = []; for (const h of R.ruedas) h.traverse(q => { if (q.isMesh && (n ? q.parent === c.ruedas[RUEDAS[R.ruedas.indexOf(h)]] && q.material.name !== 'Tire' : /_Rim_/.test(q.parent.name))) R.llantas.push(q); }); R.frenos = []; for (const h of R.ruedas) h.traverse(q => { if (q.isMesh && q.material.name === 'Detail' && !R.llantas.includes(q)) { q.userData.g = q.geometry; R.frenos.push(q); } });
    if (!n) { const o = c.pivotes.Steering_Wheel; if (o) { const q = new THREE.Group(), z = new THREE.Group(); q.quaternion.copy(eje); z.quaternion.copy(eje).invert(); o.add(q); q.add(steer); steer.clear(); steer.add(z); z.add(c.piezas.Steering_Wheel.nodo); } for (const e of R.espejo) { luneta(e.malla.geometry); e.k = e.pieza === 'SideMirror_L' ? 'L' : e.pieza === 'SideMirror_R' ? 'R' : 'C'; } }
    cerca(g); R.ruedas.forEach(cerca); N[n] = R; viste(R); return R; };
  const monta = n => N[n] ||= cuelga(n, n ? new CocheLigero(a, n, T, mat, U, { quita: { ...QUITA, espejo: false } /* de lejos el espejo va con el resto: solo el completo enseña lo que hay detrás */ }) : new Coche3D(a, T, mat, U, { quita: QUITA }));
  const desmonta = n => { const R = N[n]; if (!R) return; R.d?.suelta_todo(); if (!n) steer.removeFromParent(); R.g.removeFromParent(); R.ruedas.forEach(h => h.removeFromParent()); R.kit.forEach(e => e.malla.geometry.dispose()); N[n] = null; };
  /** Deja un nivel con lo que lleve puesto el coche: piezas del taller, escape, llantas, pinzas. */
  function viste(R) {
    for (const e of R.ala) e.malla.visible = !LK || LK.spoiler === 'serie'; const suya = LK && LK.tips !== 'serie' && !!tipsOf(M, LK.tips); for (const e of R.cola) { e.malla.visible = !suya; cambia(R, e.malla, engorda(M, e.malla.userData.g, tuberia, R.n ? [0, 0, 0] : R.c.piezas[e.pieza].centro.toArray())); }
    for (const q of R.llantas) q.visible = !llanta; for (const q of R.frenos) q.geometry = freno ? pinza(M, q.userData.g, freno) : q.userData.g; if (R.kitKey !== kitKey) { equipa(R); if (byId[id]?.ad?.canard) aletines(R); }
  }
  /** Quita los aletines de serie que quedarían atravesando la delantera del taller, y los devuelve al volver a la de serie. */
  function aletines(R) {
    const L = R.aletines ??= (R.n ? R.c.cuerpo : R.c.piezas.Bumper_Front.mallas).filter(q => q.material.name === 'Detail').map(q => { const g = q.geometry, t = R.n ? q.userData.tramos.find(t => t.pieza === 'Bumper_Front') : { i: 0, ni: -1 }; return { q, g, A: t ? aletinesDe(g, t, R.n ? [0, 0, 0] : R.c.piezas.Bumper_Front.centro.toArray(), spec) : [] }; });
    for (const { q, g, A } of L) { const fuera = A.map(e => tapado(kit, e.b)), k = `${R.n}|aletines|${g.uuid}|${fuera.map(Number).join('')}`; let h = g; if (fuera.some(Boolean)) { const V = a.var ??= new Map(); let r = V.get(k); if (!r) { h = new THREE.BufferGeometry(); for (const n in g.attributes) h.setAttribute(n, g.attributes[n]); const J = g.index.array.slice(); A.forEach((e, i) => { if (fuera[i]) for (const t of e.L) J[t + 1] = J[t + 2] = J[t]; }); h.setIndex(new THREE.BufferAttribute(J, 1)); Object.assign(h.userData, g.userData); V.set(k, r = { resto: h, sale: null }); } h = r.resto; } cambia(R, q, h); }
  }
  /** Cambia la malla de partida de una pieza, también para los golpes. */
  const cambia = (R, q, g) => { const o = R.d?.mallas.find(x => x.malla === q); if (o) { if (o.g0 === g) return; o.g0 = g; if (o.g) return; } q.geometry = g; };
  function equipa(R) {
    for (const e of R.kit) { e.malla.removeFromParent(); if (!R.d || !R.d.mallas.some(q => q.malla === e.malla)) e.malla.geometry.dispose(); R.mallas = R.mallas.filter(q => q !== e.malla); } R.kit = []; R.kitKey = kitKey; if (kit) {
      const pone = (g, p, mt, tr) => { const q = new THREE.Mesh(g, mt); q.castShadow = q.receiveShadow = true; q.userData = { m: mt, sol: true, near: true, tramos: tr, kit: true }; (R.n ? R.c.raiz.children[0] : R.c.piezas[p].nodo).add(q); R.kit.push({ pieza: p, malla: q, que: 'kit' }); R.mallas.push(q); }, hay = p => R.n ? R.c.cuerpo.some(q => q.userData.tramos.some(t => t.pieza === p)) ? p : 'Chassis_Core' : R.c.piezas[p] ? p : 'Chassis_Core';
      const L = kit.map(([g, i, n, p]) => [g, i, n, hay(p)]).sort((x, y) => x[3] < y[3] ? -1 : 1); if (R.n) { const S = convierte(L); for (const mt in S) pone(S[mt], null, taller[mt], S[mt].userData.tramos); } else for (const p of new Set(L.map(q => q[3]))) { const S = convierte(L.filter(q => q[3] === p), q => R.c.piezas[q].centro.toArray()); for (const mt in S) pone(S[mt], p, taller[mt]); }
      for (const [luz, L] of Object.entries(kit.glow)) for (const { geo, part } of L) { const p = hay(PIEZA[part]), o = R.n ? [0, 0, 0] : R.c.piezas[p].centro.toArray(), n = geo.attributes.position.count, g = new THREE.BufferGeometry(), A = geo.attributes, X = new Float32Array(n * 3), Y = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const P = A.position, B = A.normal; X.set([-P.getZ(i) - o[0], P.getY(i) - o[1], P.getX(i) - o[2]], i * 3); Y.set([-B.getZ(i) * 127, B.getY(i) * 127, B.getX(i) * 127], i * 4); } g.setAttribute('position', at(X, 3)); g.setAttribute('normal', at(Y, 4, true)); g.setIndex(geo.index ? geo.index : Array.from({ length: n }, (_, i) => i)); pone(g, p, luz === 'luz' ? lensM : redM, [{ pieza: p, v: 0, nv: n, i: 0, ni: g.index.count }]); } }
    R.c.extras = [...R.cola, ...R.ala, ...R.espejo, ...R.kit]; if (R.n === 1 || visto >= 0) luce(R);
  }
  /** Qué se dibuja y qué solo da sombra. Con el coche completo a la vista, la sombra la da el nivel 1, que tiene el mismo contorno. */
  function luce(R) { const solo = R.n === 1 && visto === 0 && !dentro, on = R.n === visto || solo; R.g.visible = on; R.ruedas.forEach(h => { h.visible = on; }); const sol = R.n ? true : dentro; for (const q of R.mallas) { if (solo) { q.material = SOMBRA; q.castShadow = q.userData.sol; q.layers.mask = q.userData.sol ? 1 : 0; } else { q.material = q.userData.m; q.castShadow = q.userData.sol && sol; q.layers.mask = 1; } } if (R.n === 0) reflejos(R); }
  const reflejos = R => { for (const e of R.espejo) e.malla.material = rajados.has(e.pieza) ? espejos ? espejos[e.k].roto : espejoRoto() : espejos ? espejos[e.k].mat : e.malla.userData.m; };
  function ve(n) {
    if (n === 0) { const C = COMPLETOS.get(a); if (!a.listo0 || !N[0]) { if (a.listo0) { monta(0); (C ?? COMPLETOS.set(a, new Set()).get(a)).add(car); } else pide0(a, llega0); if (!N[0]) n = 1; } if (N[0]) { COMPLETOS.delete(a); COMPLETOS.set(a, C ?? new Set([car])); COMPLETOS.get(a).add(car); poda(); } }
    if (!N[n]) monta(n); if (visto === n) return; visto = n; for (const R of N) if (R) luce(R); for (const w of wheels) { w.face.geometry = llanta ? llanta[n > 1 ? 'far' : 'near'] : w.face.geometry; } if (golpes.length || rotos.size || caidas.size) { ponAlDia(N[n]); if (!n) ponAlDia(N[1]); }
  }
  const llega0 = () => { if (car.far === 0 && !car.fuera) { const v = visto; visto = -1; ve(0); if (v !== visto) car.setCockpit(dentro); } };
  // ---------- golpes ----------
  let dmg = null, antes = null, nVisto = 0, golpes = [], rotos = new Map(), vel = 0, reloj = 0; const caidas = new Map(); /* piezas que se han soltado por una avería, y a quién hay que dársela */ const VEL = new THREE.Vector3();
  const plano = () => ({ p: root.getWorldPosition(new THREE.Vector3()), n: BY.clone().applyQuaternion(root.getWorldQuaternion(Q)) });
  const rompedor = R => R.d ||= new Destruccion(R.c, { puerto: M.hilo, ficha, ruedas: false, lunas: false, alRomper: (t, p) => { if (t === 'espejo' && !rajados.has(p)) { rajados.add(p); if (N[0]) reflejos(N[0]); } }, mundo: () => root.parent, velocidad: () => VEL.set(vel, 0, 0).applyQuaternion(root.quaternion), plano, alSoltar: (p, o) => { cerca(o); o.traverse(q => { if (q.isMesh) { q.material = q.userData.m ?? q.material; q.castShadow = true; q.layers.mask = 1; } }); const f = caidas.get(p); if (f && R.n === visto) { caidas.set(p, null); const s = R.d.volando.find(s => s.o === o); if (s) s.quieto = true; f(o); } } });
  /** Aplica a un nivel los golpes que le falten. `vivo`: están pasando ahora. */
  function ponAlDia(R, vivo) { if (!R || !golpes.length && !rotos.size && !caidas.size) return; const d = rompedor(R); while (R.k < golpes.length) { const g = golpes[R.k++], mudo = !vivo || R.n !== visto; g.roce ? d.roce({ ...g, mudo }) : d.golpe({ ...g, mudo }); } for (const [p, g] of rotos) d.rompe(p, g); for (const [p, f] of caidas) d.suelta(p, { n: [0, 0, 0], dv: 0, mudo: !f || R.n !== visto }); BOMBAS.add(bombea); sigue(); }
  const bombea = () => { let mas = false; for (const R of N) if (R?.d?.ocupado) { R.d.recoge(); mas = true; } return mas; };
  const deGolpe = h => { const W = m.ancho / 2, half = (m.morro - m.zaga) / 2, mid = (m.morro + m.zaga) / 2, dir = [-Math.sin(h.a), 0, Math.cos(h.a)], fr = Math.abs(dir[2]) > .6, p = [clamp(-h.z, -1, 1) * W, m.radio_rueda + .20, mid + clamp(h.x, -1, 1) * half]; if (h.dv <= 1.6) return { roce: 1, punto: p, direccion: dir, largo: fr ? .5 : 1.1, alto: .11, fuerza: clamp(.25 + h.dv * .3, 0, .8) }; return { punto: p, direccion: dir, dv: Math.min(24, h.dv), forma: { tipo: 'coche', a: fr ? .30 + .55 * (1 - Math.min(1, Math.abs(h.z) * 1.15)) : .45 } }; };
  // ---------- parabrisas: hasta tres golpes, cada uno con su centro. El de frente entra empujado por el capó y el de lado, por el montante; luego las grietas siguen corriendo solas a tirones
  const rajados = new Set(), GR = mat.Glass?.userData.golpe?.value, META = [0, 0, 0], azar = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  function agrieta(w, vivo) {
    if (!GR || w <= 0) return; const b = rompedor(N[visto]).caja.Glass_Windshield; if (!b) return;
    const L = dmg.hits.map(h => { const f = -Math.cos(h.a), l = Math.abs(Math.sin(h.a)); return { h, p: h.dv * (f > .5 ? 1 : l > .5 && h.x > -.45 && h.x < .8 ? .8 : 0), lado: f <= .5 }; }).filter(q => q.p > 0).sort((x, y) => y.p - x.p).slice(0, 3); if (!L.length) L.push({ h: { n: 1, z: 0 }, p: 1, lado: false });
    for (let i = 0; i < 3; i++) { const q = L[i]; if (!q) { GR[i].z = META[i] = 0; continue; } const { h } = q, a = azar(h.n + .3), c = azar(h.n + .7), W = (b[3] - b[0]) / 2, x = q.lado ? -Math.sign(h.z) * W * (.72 + .14 * a) : clamp(-h.z * W * .62 + (a - .5) * .34, -W * .8, W * .8), y = b[1] + (b[4] - b[1]) * (q.lado ? .30 + .45 * c : .40 + .38 * c), z = Math.min(1, w * (q.p / L[0].p) ** .7), otra = Math.abs(GR[i].x - x) + Math.abs(GR[i].y - y) > .01; META[i] = z; GR[i].set(x, y, vivo ? otra ? z * .4 : GR[i].z : z, 1 + a * 90); }
  }
  const corren = dt => { for (let i = 0; i < 3; i++) if (GR[i].z < META[i] - .002) { const t = azar(Math.floor(reloj * 2.5) + i * 7); if (t > .45) GR[i].z += (META[i] - GR[i].z) * Math.min(1, dt * 3 * t); } };
  const limpia = () => { if (GR) for (let i = 0; i < 3; i++) GR[i].set(0, 0, 0, 0), META[i] = 0; if (rajados.size) { rajados.clear(); if (N[0]) reflejos(N[0]); } for (const R of N) if (R) { if (R.d && (R.k || rotos.size || caidas.size)) R.d.repara(); R.k = 0; } golpes = []; rotos = new Map(); caidas.clear(); };
  const renueva = () => { for (const R of N) if (R?.d) { R.d.suelta_todo(); R.d = null; R.k = 0; } if (golpes.length || rotos.size || caidas.size) { ponAlDia(N[visto]); if (!visto) ponAlDia(N[1]); } };

  // ---------- luces y lunas ----------
  let faros = 0, haz = null, fuera = [-1, 0, -1, 0, 9, 1.9], por = [.04, 0, .04, 0, 9, .15];
  // fogonazo del escape
  const flameM = keep(flameMaterial()), flames = (M.bocas.length ? M.bocas : []).map(b => { const f = new THREE.Mesh(flameGeo(), flameM); f.position.set(b.x - .03, b.y, b.z); f.visible = false; f.frustumCulled = false; f.renderOrder = 7; f.userData.near = true; f.userData.z = b.z; chassis.add(f); return f; });
  let tips = null; const mirPos = Object.fromEntries(['C', 'L', 'R'].map(q => [q, aJuego(k.espejos[q])]));
  let key = '', gastada = [null, 2048];
  const car = { id, spec, modelo: M, root, chassis, body: cuerpo, size: new THREE.Vector3(m.morro, m.alto, m.ancho / 2), mirPos, wheels, steer, interior: inter, cluster: null, paint: mat.Paint, state: [0, 0, 0, 0, 0, 0], mine, dirt: 0, pipe: 1, far: 1, nuevo: true, niveles: N, U, mat,
    setColor(c) { mat.Paint.color.set(c); this.tinta = c; acabado(); },
    /** Aspecto del taller de tuning (src/aspecto.js), o nada para dejarlo de serie. `n`: lado del lienzo del vinilo. */
    setLook(L, n = 2048) {
      if (!this.peek) gastada = [L, n]; const q = L ? JSON.stringify(L) + n : ''; if (q === key) return; key = q; LK = L; acabado(); U.uSkin.value.set(SKIN[L?.hoodSkin] || 0, SKIN[L?.roofSkin] || 0, M.P.hoodX[0], M.P.hoodX[1]); if (L) { U.uTonoC.value.set(L.ch); U.uTonoT.value.set(L.cr); }
      const w = JSON.stringify(L && [...WRAPS.map(k => L[k]), n]); if (w !== this.wrapKey) { this.wrapKey = w; if (!this.peek) U.tWrap.value?.dispose(); U.tWrap.value = L ? wrapTexture(L, n) : null; U.uWrap.value = U.tWrap.value ? 1 : 0; }
      { const de = PARTES.map(k => L?.[k]), key = L && JSON.stringify([de, L.kit, L.ck, L.tips, PARTES.map(k => L['t' + k])]); if (!L || !PARTES.some(k => L[k] !== 'serie')) { kit = null; kitKey = ''; } else if (key !== kitKey) { kitKey = key; const S = stockLook(), cuerpoK = buildKit(M, { ...L, spoiler: 'serie' }), alaK = L.spoiler !== 'serie' ? buildKit(M, { ...S, kit: L.kit, ck: L.ck, tips: L.tips, spoiler: L.spoiler, tspoiler: L.tspoiler }) : null; kit = []; kit.glow = { luz: [], rojo: [] }; for (const [K, ala] of [[cuerpoK, 0], [alaK, 1]]) if (K) { for (const r in K.range) kit.push([K.geo, ...K.range[r], ala ? spec.warpK.tail === 'pickup' ? 'Chassis_Core' : 'Trunk_Lid' : PIEZA[r]]); for (const g in K.glow) kit.glow[g].push(...K.glow[g]); } } }
      { const wide = { anchas: .022, rally: .042 }[L?.arches] || 0, c = L?.rims === 'propio' ? [L.cw, .30, .25] : RIM[L?.rims], r = mat.Rim; llanta = L && fitRim(M, L.design); if (r) { if (c) { r.color.set(c[0]); r.roughness = c[1]; r.metalness = c[2]; } else { r.color.copy(base.rim.c); r.roughness = base.rim.r; r.metalness = base.rim.m; } } const V0 = llanta || M.velo, rm = c ? rimPaint(...c) : rimMaterial();
        for (const w of wheels) { w.face.visible = w.inner.visible = !!llanta; if (w.cap) { w.cap.visible = !!llanta; if (llanta) w.cap.position.z = capZ(llanta.near); } if (llanta) { w.face.geometry = llanta[visto > 1 ? 'far' : 'near']; w.face.material = rm; } else w.face.geometry = M.wheel.near; if (V0) { w.blur.geometry = V0.veil; w.blur.material.map = V0.map; w.pitch = V0.pitch; } w.blur.material.color.set(c?.[0] || (llanta && GILT[L.design]) || (llanta ? '#ffffff' : '#' + base.rim?.c.getHexString())); w.z = Math.sign(w.z) * (spec.track + wide); w.pivot.position.z = w.z; } }
      freno = L?.calipers === 'propio' ? [L.cc, .30, .05] : CAL[L?.calipers] || null; tips?.removeFromParent(); tips = null; { const g = L && tipsOf(M, L.tips); if (g) { const S = convierte([[g, 0, g.index ? g.index.count : g.attributes.position.count, 'Chassis_Core']]), t = new THREE.Group(); t.rotation.y = PI / 2; for (const mt in S) { const q = new THREE.Mesh(S[mt], taller[mt]); q.castShadow = q.receiveShadow = true; t.add(q); } cerca(t); chassis.add(t); tips = t; } } flames.forEach((f, i) => { f.userData.on = L?.tips === 'central' ? !i : true; f.position.z = L?.tips === 'central' ? 0 : f.userData.z; });
      for (const R of N) if (R) viste(R); if (!this.peek && llevan !== kitKey) { llevan = kitKey; if (N.some(R => R?.d)) renueva(); }
      { const c = L && L.neon !== 'serie'; if (c && !neon) { neon = neonLight(spec, root, chassis, wheels, q => neonPath(M, q)); } neon?.set(c ? L : null); if (dmg) neon?.hurt(lados()); }
      { const b = { blanco: '#cfe2ff', amarillo: '#ffc63a', propio: L?.cb }[L?.beam]; haz = b || null; this.beam = haz; mat.Emissive_Head?.emissive.copy(b ? V3.set(b) : luzDe); lensM.emissive.set(b || '#fff0d8'); if (b) U.uHaz.value.set(b).multiplyScalar(L.beam === 'blanco' ? .4 : .8); else U.uHaz.value.set(0, 0, 0); }
      { const t = L?.tint || 'serie', op = SHADE[t] ?? .46, dyed = op > .2 && t !== 'serie', w = L?.wind || 'serie', film = dyed ? 1 : 0, band = w === 'franja' ? m.alto - .20 : 9, ig = w === 'igual'; U.uCol.value.set(L ? L.ct : '#000'); fuera = [t === 'serie' ? -1 : op, film, ig ? op : t === 'claras' ? .10 : -1, ig ? film : 0, band, t === 'espejo' ? 4.2 : 1.9]; por = [dyed ? Math.min(.30, op * .26) : .04, film, .04, 0, band, .15]; lunas(); }
    },
    /** Viste el coche con otro aspecto y otro color solo mientras dura `draw`: para las fotos pequeñas de la tienda. */
    glimpse(L, c, draw) { const t = U.tWrap.value, on = U.uWrap.value, k = this.wrapKey, was = this.tinta, W = gastada, same = W[0] && L && WRAPS.every(q => W[0][q] === L[q]); this.peek = true; this.setColor(c); this.setLook(L, same ? W[1] : 512); draw(); if (U.tWrap.value !== t) U.tWrap.value?.dispose(); U.tWrap.value = t; U.uWrap.value = on; this.wrapKey = k; this.setLook(...W); this.setColor(was); this.peek = false; },
    // la pantalla solo enseña un giro si los radios avanzan menos de medio hueco por imagen: más deprisa se satura ahí y encima se funde un velo
    spin(i, angle, speed) { const w = wheels[i], p = w.pitch || 1.2, cap = p * .30, d = angle - (w.last ?? angle); w.last = angle; w.va += Math.abs(d) < 40 ? cap * Math.tanh(d / cap) : 0; const lim = p * 30, q = .84 * clamp((Math.abs(speed) - lim * .5) / 80, 0, 1); w.blur.visible = q > .01; w.blur.material.opacity = q; w.spin.rotation.z = -w.va; w.heat.rotation.z = 0; for (const R of N) if (R) R.giran[i].rotation.x = w.va; },
    /** d: daños del motor de física, o null para un coche nuevo. La chapa se dobla de verdad con cada golpe (destruccion.js) y las piezas que se sueltan caen solas: aquí nunca se devuelve ninguna. */
    setDamage(d) {
      this.dv = d ? d.version : -1; this.bent = d && d.toe.some(q => q) ? d : null; const r = d ? Array.from({ length: ZONES }, (_, i) => d.ratio(i)) : null, s = d ? [...d.scrape] : null; let vivo = false; if (!d) { limpia(); dmg = antes = null; nVisto = 0; neon?.hurt([0, 0, 0, 0]); return []; }
      if (d !== dmg || !antes || r.some((v, i) => v < antes.r[i] - 1e-4) || s.some((v, i) => v < antes.s[i] - 1e-3)) { limpia(); golpes = d.hits.length ? d.hits.map(deGolpe) : desdeZonas(r, m); s.forEach((v, i) => { if (v > .12 && r[i] < .04) golpes.push(rozadura(i, v)); }); nVisto = Math.max(0, ...d.recent.map(h => h.n), ...d.hits.map(h => h.n)); } else for (const h of d.recent) if (h.n > nVisto) { nVisto = h.n; const g = deGolpe(h); if (g.roce) { if (reloj - (car.roz ?? -9) < .22) continue; car.roz = reloj; } golpes.push(g); vivo = true; }
      dmg = d; antes = { r, s }; let luna = 0; const g = i => d.ratio(i, 'glass'), rompe = (p, v) => { if (v > (rotos.get(p) ?? 0) + .04) rotos.set(p, Math.min(1, v)); }; for (const [p, i] of [['Headlight_L', 0], ['Headlight_R', 2], ['Taillight_R', 5], ['Taillight_L', 7]]) if (g(i) > .16) rompe(p, .30 + g(i) * .75); { const w = Math.max(g(0), g(1), g(2), (g(3) - .55) * .8, (g(9) - .55) * .8); if (w > .36) { rompe('Glass_Windshield', (w - .2) * 1.18); luna = Math.min(1, (w - .2) * 1.18); } const l = Math.max(g(5), g(6), g(7)); if (l > .5) rompe('Glass_Rear', .5 + (l - .5)); } for (const [p, i] of [['Glass_FR', 3], ['Glass_RR', 4], ['Glass_RL', 8], ['Glass_FL', 9]]) if (g(i) > .5) rompe(p, .5 + (g(i) - .5)); for (const [l, i, p] of [['R', 4, 'Glass_RR'], ['L', 8, 'Glass_RL']]) if (g(i) > (ficha.piezas?.[p] ? .8 : .5)) rompe('Glass_Quarter:' + l, .5 + (g(i) - .5));
      neon?.hurt(lados()); if (golpes.length || rotos.size) { const v = N[visto] ?? (ve(car.far), N[visto]); ponAlDia(v, vivo); if (!visto) ponAlDia(N[1], vivo); agrieta(luna, vivo); } this.loose = false; this.setLights(faros); return [];
    },
    /** Cada fotograma en marcha: lo que cuelga se balancea y lo que se ha soltado rueda por el suelo. */
    shake(t, speed) { const dt = clamp(t - reloj, 0, .1); reloj = t; vel = speed; if (META[0] && GR) corren(dt); for (const R of N) R?.d?.paso(dt); if (!car.lista && dt > 0) { const now = performance.now(); if (now - turno > 30) { turno = now; const R = N[visto], S = visto ? null : N[1]; car.lista = !!R && rompedor(R).calienta(1.5) && (!S || rompedor(S).calienta(1.5)); } } },
    /** Se le cae una pieza sin que haya habido golpe. `listo(objeto)`: cuando ya está suelta; desde ahí la mueve quien llama. */
    tira(p, listo) { if (caidas.has(p)) return; caidas.set(p, listo); const v = N[visto] ?? (ve(car.far), N[visto]); ponAlDia(v, true); if (!visto) ponAlDia(N[1], true); },
    release() { return null; }, recall() { }, recallAll() { for (const R of N) R?.d?.recoge_restos(); },
    /** Rueda torcida: caída y convergencia. `steered`: la dirección ya lleva la convergencia delantera. */
    bend(i, steered) { const b = this.bent; if (!b) return; const q = wheels[i].pivot.quaternion; if (!steered || i > 1) q.multiply(Q.setFromAxisAngle(BY, -b.toe[i])); q.multiply(Q.setFromAxisAngle(BX, (i % 2 ? -1 : 1) * b.camber[i])); },
    /** Nivel de detalle. `v`: lejos o no, o el número de nivel; `d`: metros hasta la cámara (0, el coche propio: completo). */
    setFar(v, d) { const n = typeof v === 'number' ? v : d === undefined ? v ? 2 : 0 : d <= 0 ? 0 : d < (this.far === 1 ? 17 : 15) ? 1 : 2; if (n === this.far && visto >= 0) return; this.far = n; ve(n); },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (espejos === t) return; espejos = t; if (N[0]) reflejos(N[0]); },
    setBrake(v) { U.uTras.value.y = v; }, setReverse(v) { U.uTras.value.z = v; if (mat.Emissive_Reverse) mat.Emissive_Reverse.emissiveIntensity = v * 4.5; },
    /** Disco al rojo: 0 frío .. 1 naranja vivo (admite algo más). */
    setDiscHeat(i, q) { const o = wheels[i].heat; o.visible = q > .004 && visto < 2; if (!o.visible) return; const b = q * q; o.material.color.setRGB(.35 * q + 2.3 * b, .07 * b + .42 * b * b, .02 * b * b + .06 * b * b * b); },
    /** Escape: desplazamiento de la boca (m) y giro (rad), y tamaño del fogonazo (0 apagado). */
    shakeExhaust(dy, dz, turn) { for (const R of N) if (R && R.n < 2) for (const e of R.cola) { e.malla.position.set(-dz, dy, 0); e.malla.rotation.z = -turn; } if (tips) { tips.position.set(0, dy, dz); } },
    setFlame(q) { const on = q > .02 && !spec.ev; for (const f of flames) { f.visible = on && f.userData.on !== false; const s = .55 + q * .65; f.scale.set(s, .7 + q * .5, .7 + q * .5); } if (!on) return; flameM.uniforms.k.value = Math.min(1.4, q); flameM.uniforms.seed.value = Math.random() * 9; },
    /** Escape de serie (0) o deportivo (hasta 1): el tubo engorda. */
    setPipe(v) { const t = v ? 1.15 + .20 * v : 1; this.pipe = t; if (t === tuberia) return; tuberia = t; for (const R of N) if (R) viste(R); },
    /** Luces de cruce y posición. */
    setLights(v) { faros = v; if (mat.Emissive_Head) mat.Emissive_Head.emissiveIntensity = v * 5; U.uTras.value.x = v; lensM.emissiveIntensity = .12 + v * 7; redM.emissiveIntensity = .5 + v * 3.5; },
    /** Mueve la luz del neón. `t`: segundos; `rev`: vueltas del motor, de 0 a 1. */
    glowNeon(t, rev = 0, over = false) { if (neon) { E.setFromQuaternion(wheels[0].pivot.quaternion, 'YXZ'); neon.move(t, rev, E.y, over); } },
    setDirt(v) { this.dirt = v; U.uDirt.value = v; }, setWet(v) { U.uMojado.value = v; },
    /** Equipación del piloto que va dentro, por país. */
    setKit(nat) { if (nat === garb) return; garb = nat; if (driver) { driver.T = dressSeat(M.driver, nat); driver.inside = dentro; } },
    setDriver(v) { if (v && !driver) { const g = new THREE.Group(); g.position.set(...M.asiento); chassis.add(g); this.driver = driver = new Driver(dressSeat(M.driver, garb), keep(lively(packMaterial(NOPAINT), mine)), g); cerca(g); driver.inside = dentro; } if (driver) driver.visible = v; },
    setCockpit(v) { this.inside = v; if (v && !a.listo0) pide0(a, llega0, true); if (v && !N[0]) { this.far = 0; ve(0); } if (v && !this.cluster) reloja(); if (cuadro) cuadro.visible = v; if (driver) driver.inside = v; const cam = dentro !== v; dentro = v; lunas(); if (cam) for (const R of N) if (R) luce(R); },
    dispose() { this.fuera = true; [0, 1, 2].forEach(desmonta); neon?.dispose(); U.tWrap.value?.dispose(); COMPLETOS.get(a)?.delete(car); for (const q of [...mats, ...Object.values(mat), ...Object.values(taller)]) if (q.isMaterial) q.dispose(); cuadro?.geometry.dispose(); this.cluster?.tex.dispose(); BOMBAS.delete(bombea); },
  };
  const V3 = new THREE.Color(), luzDe = mat.Emissive_Head?.emissive.clone() ?? new THREE.Color('#fff0d8');
  const lunas = () => { const q = dentro ? por : fuera; U.uLuna.value.set(q[0], q[1], q[2], q[3]); U.uFranja.value = q[4]; U.uEspejo.value = q[5]; };
  const lados = () => { const r = i => dmg ? dmg.ratio(i) : 0; return [Math.max(r(0), r(1), r(2)), Math.max(r(3), r(4)), Math.max(r(5), r(6), r(7)), Math.max(r(8), r(9))]; };
  function acabado() { const f = FINISH[LK?.finish] || FINISH.brillo, p = mat.Paint, c = p.color, fl = Math.abs(c.r - base.c.r) + Math.abs(c.g - base.c.g) + Math.abs(c.b - base.c.b) < .02 ? base.m : .10 + .42 * flakeOf('#' + c.getHexString()); p.roughness = f[0] < 0 ? base.r : f[0]; p.metalness = f[1] < 0 ? f[3] ? .5 : fl : f[1]; p.clearcoat = f[2] * base.cc; p.clearcoatRoughness = f[4] > .03 ? f[4] : base.cr; for (const k of ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness']) taller.Paint[k] = p[k]; if (rayas) { /* con vinilo, las franjas de serie se pintan del color del coche: no lo cortan */ const v = LK && LK.wrap !== 'nada', q = v ? p : null; rayas.color.copy(q ? p.color : deRaya.c); rayas.roughness = q ? q.roughness : deRaya.r; rayas.metalness = q ? q.metalness : deRaya.m; rayas.clearcoat = q ? q.clearcoat : deRaya.cc; rayas.clearcoatRoughness = q ? q.clearcoatRoughness : deRaya.cr; } U.uPearl.value = f[3]; U.uFin.value.set(f[1] < 0 ? 0 : 1, 0, 1, spec.height - .16); }
  let cuadro = null; function reloja() { const c = document.createElement('canvas'); c.width = 1024; c.height = 472; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; car.cluster = { ctx: c.getContext('2d'), tex, w: 1024, h: 472, style: spec.ev ? 'digi' : lookOf(cabinFor(id)).dial }; if (!k.relojes) return; const { c: o, x, y } = k.relojes, n = V.fromArray(x).cross(V2.fromArray(y)).normalize().multiplyScalar(.004).toArray(), h = Math.hypot(...y), w = Math.hypot(...x), e = Math.min(1, h * (1024 / 472) / w), f = Math.min(1, w / (1024 / 472) / h), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => o.map((v, i) => v + x[i] * a * e + y[i] * b * f + n[i])), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); cuadro = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .5, side: THREE.DoubleSide }))); cuadro.userData.near = true; inter.add(cuadro); }
  const rozadura = (i, v) => { const W = m.ancho / 2, F = i < 3, B = i > 4 && i < 8; return F || B ? { roce: 1, punto: [[W * .7, 0, -W * .7, 0, 0, -W * .7, 0, W * .7][i], .5, F ? m.morro : m.zaga], direccion: [0, 0, F ? -1 : 1], largo: .5, alto: .11, fuerza: v * .8 } : { roce: 1, punto: [i < 5 ? -W : W, .55, (i === 3 || i === 9 ? .5 : -.5) * m.batalla / 2], direccion: [i < 5 ? 1 : -1, 0, 0], largo: 1.1, alto: .12, fuerza: v * .8 }; };
  car.quita0 = () => { if (visto === 0) ve(1); desmonta(0); }; monta(1); car.setLook(null); key = ''; car.setColor(color); ve(1); for (const w of wheels) w.pitch ??= M.velo?.pitch ?? 1.2; return car;
}
const QUITA = { cola: true, ala: true, espejo: true }, PARTES = ['front', 'skirts', 'rear', 'spoiler', 'hood', 'roof', 'lights', 'arches'];
/** Como mucho `CABEN` modelos con todo el detalle en memoria: se sueltan los que hace más que no se miran. */
function poda() { for (const [a, C] of COMPLETOS) { if (COMPLETOS.size <= CABEN) return; if ([...C].some(c => c.far === 0 && c.root.visible)) continue; for (const c of C) c.quita0(); sueltaMallas(a, true); COMPLETOS.delete(a); } }
