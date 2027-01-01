// Pilotos de pie: mono ignífugo con pliegues, cinturón, botas, guantes y casco integral con visera de espejo. Cada país tiene su equipación, que también llevan puesta dentro del coche.
import * as THREE from 'three';
import { smooth } from './cars/body.js';
import { malla, parche } from './malla.js';
import { pack, packMaterial } from './cars/paint.js';
import { flag } from './drivers.js';
export { kitOf } from './equipacion.js';
import { garbOf } from './equipacion.js';
import { Cabeza, caraLista } from './cabeza.js';
import { rasgosDe } from './rasgos.js';
import { arriba, calzado, manga, pantalon, prenda } from './ropa.js';
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k), sin = Math.sin, abs = Math.abs, exp = Math.exp, max = Math.max;
const seg = (x, y, z, a, b, r0, r1 = r0) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r0 - (r1 - r0) * t; };
const bx = (x, y, z, a, b, c, r) => { const u = abs(x) - a + r, v = abs(y) - b + r, w = abs(z) - c + r; return Math.hypot(max(u, 0), max(v, 0), max(w, 0)) + Math.min(max(u, v, w), 0) - r; };
const egg = (x, y, z, a, b, c) => (Math.hypot(x / a, y / b, z / c) - 1) * Math.min(a, b, c);
let fine = 1; /* más pequeño, malla más fina: solo para lo que se ve de muy cerca */ const geo = (f, b, c, e = .002, n = 2) => { const m = malla(f, b, c * fine, e * fine, n), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; }, /* un dibujo recortado en la propia tela `M`, `k` por encima */ pega = (M, g, k, b) => { const A = M.attributes, m = parche({ P: A.position.array, N: A.normal.array, T: M.index.array }, g, k, b, .0065 * fine), o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); o.setIndex(m.T); return o; };
// canales de color: mono, segundo color, ribetes, casco, dibujo, filo, visera, guantes, pelo, piel, prenda, adornos, pantalón, calzado; lo demás tiene color fijo
const SUIT = 0, TRIM = 1, MARK = 2, H1 = 3, H2 = 4, H3 = 5, VISOR = 6, GLOVE = 7, HAIR = 8, SKIN = 9, TELA = 10, ADORNO = 11, PANT = 12, SHOE = 13, FIX = 14, CLOTH = { rough: .82 }, GLOSS = { rough: .08 };

// ---------- cuerpo ---------- mira hacia +x, con los pies en el suelo
const LEG = s => ({ hip: [.004, .92, s * .086], knee: [s > 0 ? .050 : .012, .50, s * .124], foot: [s > 0 ? .030 : -.030, .085, s * .150] });
const LEGS = [LEG(-1), LEG(1)], HEAD = [.014, 1.655, 0];
const fold = (x, y, z) => { const knee = exp(-(((y - .50) / .085) ** 2)), hem = exp(-(((y - .17) / .07) ** 2)), waist = exp(-(((y - 1.10) / .07) ** 2)), crotch = exp(-(((y - .86) / .07) ** 2)); return .0030 * knee * sin(y * 128 + sin(z * 34 + x * 21) * 2.2 + x * 44) * (.6 + .4 * sin(z * 61 + y * 23)) + .0040 * hem * sin(y * 138 + sin(x * 40 + z * 27) * 1.8 + z * 31) * (.65 + .35 * sin(x * 70 - z * 45)) + .0034 * waist * sin(y * 175 + sin(z * 24 + x * 11) * 1.4) + .0030 * crotch * sin(y * 95 + abs(z) * 95) + .0016 * sin(y * 52 + z * 41) * sin(z * 38 - y * 20 + x * 29); };
/** Medidas del cuerpo: `h`, hombre; `m`, mujer. */
const SHAPE = {
  h: { chest: [.122, .225, .178], waist: [.112, .15, .158], neck: [.062, .058], sh: .165, sr: [.060, .066], leg: [.091, .066, .064, .060], arm: 1, wide: 1, tall: 1 },
  m: { chest: [.108, .215, .150], waist: [.094, .16, .124], neck: [.052, .049], sh: .140, sr: [.052, .057], leg: [.092, .060, .058, .054], arm: .86, wide: .92, tall: .955, bust: 1, hip: [.112, .125, .166] },
};
function bodyOf(sex) {
  const q = SHAPE[sex], legs = (x, y, z) => { let d = 9; for (const L of LEGS) d = Math.min(d, smin(seg(x, y, z, L.hip, L.knee, q.leg[0], q.leg[1]), seg(x, y, z, L.knee, L.foot, q.leg[2], q.leg[3]), .035)); return max(d, .098 - y); };
  const torso = (x, y, z) => { let d = smin(egg(x + .004, y - 1.285, z, ...q.chest), egg(x + .006, y - 1.0, z, ...q.waist), .13); if (q.hip) d = smin(d, egg(x + .008, y - .925, z, ...q.hip), .09); if (q.bust) d = smin(d, egg(x - .062, y - 1.292, abs(z) - .062, .056, .060, .060), .045); d = smin(d, seg(x, y, abs(z), [-.012, 1.432, .06], [-.014, 1.418, q.sh], ...q.sr), .075); return smin(d, seg(x, y, z, [-.012, 1.44, 0], [.004, 1.535, 0], ...q.neck), .05); };
  const f = (x, y, z) => smin(torso(x, y, z), legs(x, y, z), .045) + fold(x, y, z); f.torso = torso; f.legs = legs; return f;
}
const BODY = { h: bodyOf('h'), m: bodyOf('m') }, yoke = (y, z) => 1.300 + .46 * abs(z) - y;
/** Dibujo del mono sobre el cuerpo: [canal, región, grosor, caja, malla]. Dentro de la región, el valor es negativo. */
const CHEST = [-.20, 1.05, -.27, .20, 1.54, .27], TOP = [-.20, 1.28, -.27, .20, 1.54, .27], EDGE = [-.20, 1.25, -.27, .20, 1.45, .27], over1 = (y, a = 1.076, b = 1.50) => max(a - y, y - b);
const SUITS = {
  canesu: [[TRIM, (x, y, z) => yoke(y, z), .0020, TOP, .0115], [MARK, (x, y, z) => abs(yoke(y, z) + .001) - .011, .0034, EDGE, .0060]],
  liso: [[MARK, (x, y, z) => abs(yoke(y, z) + .001) - .0055, .0030, EDGE, .0055]],
  bandas: [[TRIM, (x, y, z) => max(abs((y - 1.235) * .80 + z * .60) - .038, over1(y)), .0022, CHEST, .0095], [MARK, (x, y, z) => max(abs(abs((y - 1.235) * .80 + z * .60) - .050) - .0065, over1(y)), .0032, CHEST, .0062]],
  mitades: [[TRIM, (x, y, z) => max(-z, .098 - y), .0020, [-.20, .09, -.02, .20, 1.54, .30], .0120], [MARK, (x, y, z) => max(abs(z) - .012, over1(y), x), .0032, [-.20, 1.05, -.04, .05, 1.54, .04], .0062]],
  retro: [[TRIM, (x, y, z) => max(abs(abs(z) - .076) - .021, over1(y, 1.076, 1.52)), .0022, CHEST, .0090], [MARK, (x, y, z) => max(abs(abs(z) - .106) - .0050, over1(y, 1.076, 1.52)), .0030, CHEST, .0058]],
  flecha: [[TRIM, (x, y, z) => max(abs(y - 1.205 - .62 * abs(z)) - .040, over1(y)), .0022, CHEST, .0095], [MARK, (x, y, z) => max(abs(y - 1.285 - .62 * abs(z)) - .0085, over1(y)), .0032, CHEST, .0062]],
  costados: [[TRIM, (x, y, z) => max(.118 - abs(z) - .10 * smooth(1.18, 1.0, y), y - 1.36), .0020, [-.20, .09, -.27, .20, 1.40, .27], .0120], [MARK, (x, y, z) => max(abs(.118 - abs(z) - .10 * smooth(1.18, 1.0, y)) - .0060, y - 1.36), .0030, [-.20, .09, -.27, .20, 1.40, .27], .0068]],
  rombos: [[TRIM, (x, y, z) => max(max(abs(((z / .105 + 20.5) % 1) - .5) * .105 + abs(((y / .15 + .34) % 1) - .5) * .105 - .030, -x), over1(y, 1.09, 1.44)), .0022, CHEST, .0080], [MARK, (x, y, z) => max(abs(y - 1.462) - .009, -9), .0032, CHEST, .0062]],
  cuartos: [[TRIM, (x, y, z) => max(-(z * (y - 1.262) * 12), over1(y, 1.076, 1.54)), .0020, CHEST, .0098], [MARK, (x, y, z) => max(Math.min(abs(z), abs(y - 1.262)) - .0060, over1(y, 1.076, 1.49), -x), .0032, CHEST, .0062]],
  aros: [[TRIM, (x, y) => max(abs(((y / .075 + .1) % 1) - .5) * .075 - .015, over1(y, 1.085, 1.40)), .0022, CHEST, .0085], [MARK, (x, y, z) => abs(yoke(y, z) + .001) - .0055, .0030, EDGE, .0055]],
  puntas: [[TRIM, (x, y, z) => max(1.33 - .19 * abs(((abs(z) / .072) % 1) - .5) * 2 - y, y - 1.54), .0020, [-.20, 1.10, -.27, .20, 1.54, .27], .0090], [MARK, (x, y, z) => max(abs(1.305 - .19 * abs(((abs(z) / .072) % 1) - .5) * 2 - y) - .0075, 1.08 - y), .0030, CHEST, .0060]],
  cuadros: [[TRIM, (x, y, z) => max(.022 * -sin((y - 1.13) / .040 * Math.PI) * sin(z / .040 * Math.PI) * .5, over1(y, 1.13, 1.29)), .0022, [-.20, 1.10, -.27, .20, 1.31, .27], .0070], [MARK, (x, y) => Math.min(abs(y - 1.124), abs(y - 1.296)) - .0055, .0032, [-.20, 1.10, -.27, .20, 1.32, .27], .0060]],
}, STRIPED = ['canesu', 'retro', 'flecha', 'puntas'];
const legMid = (y, i) => { const L = LEGS[i], up = y > L.knee[1], a = up ? L.knee : L.foot, b = up ? L.hip : L.knee, t = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
function trunk(add, sex, suit, libre) {
  const body = BODY[sex], B = [-.20, .09, -.30, .20, 1.54, .30]; const tela = geo((x, y, z) => smax(body(x, y, z), y - 1.505, .016) /* el canto del cuello, redondeado: a pico salía con dientes de sierra */, B, .0125), R = sex === 'm' ? .066 : .079, cuello = (x, z) => Math.hypot((x + .004) * .97, z) - R, over = (f, k, b) => pega(tela, (x, y, z) => max(f(x, y, z), Math.min(y - 1.468, .005 - cuello(x, z))), k, b); add(SUIT, tela, CLOTH); /* los dibujos se recortan en la tela y no pisan el cuello */
  for (const [part, f, k, b] of SUITS[suit]) add(part, over(f, k, b), CLOTH);
  if (STRIPED.includes(suit)) LEGS.forEach((L, i) => { const s = i ? 1 : -1; add(TRIM, over((x, y, z) => { const [cx, cz] = legMid(y, i); return max(abs(x - cx) - .026, (cz - z * 1) * s + .02, y - 1.0); }, .0020, [-.10, .09, i ? .04 : -.26, .14, 1.01, i ? .26 : -.04]), CLOTH); add(MARK, over((x, y, z) => { const [cx, cz] = legMid(y, i); return max(abs(abs(x - cx) - .030) - .0055, (cz - z) * s + .02, y - 1.0); }, .0034, [-.10, .09, i ? .04 : -.26, .14, 1.01, i ? .26 : -.04]), CLOTH); });
  if (suit === 'bandas') add(TRIM, over((x, y) => abs(y - .635) - .035, .0024, [-.12, .58, -.26, .16, .69, .26]), CLOTH);
  add(TRIM, over((x, y) => abs(y - 1.052) - .021, .0062, [-.17, 1.02, -.22, .17, 1.085, .22]), CLOTH); add(FIX, geo((x, y, z) => bx(x - .128, y - 1.052, z, .010, .017, .026, .004), [.10, 1.02, -.04, .15, 1.085, .04], .006), { color: '#9da1a5', rough: .28, metal: .9 });
  add(MARK, geo((x, y, z) => { const r = cuello(x, z) - .003 * sin(y * 60) - .004 * smooth(1.50, 1.47, y); return smax(max(abs(r) - .0055, 1.470 - y, y - 1.540 + .010 * smooth(.0, .06, x)), .007 - (x > 0 ? abs(z) : 9), .003); }, [-.11, 1.45, -.11, .11, 1.56, .11], .0060), CLOTH); add(FIX, over((x, y, z) => max(abs(z) - .0042, 1.075 - y, y - 1.49, -x), .0044, [.02, 1.07, -.02, .18, 1.50, .02]), { color: '#0d0e10', rough: .4 }); if (!libre) add(FIX, geo((x, y, z) => seg(x, y, z, [.0, 1.50, 0], [.012, 1.60, 0], .060), [-.09, 1.50, -.09, .10, 1.60, .09], .012), { color: '#d8dadc', rough: .8 });
  botas(add);
}
/** Botas de piloto. */
function botas(add) {
  LEGS.forEach((L, i) => { const s = i ? 1 : -1, [fx, , fz] = L.foot, c = Math.cos(.30), k = Math.sin(.30) * s, loc = (x, z) => [(x - fx) * c + (z - fz) * k, -(x - fx) * k + (z - fz) * c], boot = (x, y, z) => { const [u, w] = loc(x, z), toe = max(0, u - .02); return smin(bx(u - .055, y - .044 + toe * .06, w * (1 + max(0, u - .10) * 1.4), .135, .040 - toe * .08, .046, .034), seg(u, y, w, [-.012, .06, 0], [-.012, .20, 0], .047, .049), .05) + .0014 * sin(y * 190) * smooth(.08, .12, y); }, b = [fx - .15, -.005, fz - .16, fx + .24, .20, fz + .16];
    add(GLOVE, geo((x, y, z) => smax(boot(x, y, z), .010 - y, .006), b, .0085), { rough: .5 }); add(MARK, geo((x, y, z) => { const [u] = loc(x, z); return max(boot(x, y, z) - .0022, abs(u - .035 + (y - .05) * .5) - .011, .03 - y, y - .10); }, b, .0075), { rough: .45 }); add(FIX, geo((x, y, z) => max(boot(x, y, z) - .0035, y - .018, .001 - y), b, .0085), { color: '#d4d6d8', rough: .7 }); });
}
// ---------- brazos y manos ----------
const PEN = [[.020, 1.160, .300], [.235, 1.050, .170], [.70, -.45, -.35]], POSES = { // hombro fijo; codo, muñeca y hacia dónde apunta el puño, para el brazo izquierdo (-1) y el derecho (1)
  jarras: { '-1': [[-.085, 1.205, -.390], [.045, 1.045, -.225], [.55, -.25, .80]], 1: [[-.085, 1.205, .390], [.045, 1.045, .225], [.55, -.25, -.80]], yaw: .10 },
  cruzados: { '-1': [[.045, 1.190, -.265], [.205, 1.255, -.020], [.10, .16, 1]], 1: [[.040, 1.175, .268], [.172, 1.190, .010], [-.05, .20, -1]], yaw: -.16 },
  gana: { '-1': [[-.085, 1.205, -.390], [.045, 1.045, -.225], [.55, -.25, .80]], 1: [[.050, 1.610, .345], [.075, 1.865, .300], [.05, 1, -.10]], yaw: .16 },
  mano: { '-1': [[-.100, 1.150, -.385], [.105, 1.010, -.400], [.60, .10, .80]], 1: [[-.085, 1.205, .390], [.045, 1.045, .225], [.55, -.25, -.80]], yaw: .10 },
  firme: { '-1': [[-.050, 1.155, -.262], [.045, .905, -.278], [.18, -1, .04]], 1: [[-.050, 1.155, .262], [.045, .905, .278], [.18, -1, -.04]], yaw: 0 },
  muestra: { '-1': [[-.085, 1.205, -.390], [.045, 1.045, -.225], [.55, -.25, .80]], 1: [[.030, 1.165, .285], [.205, 1.285, .200], [.30, .95, -.10]], yaw: .04 },
  // firmando: el cuerpo, con la mano izquierda en el papel, va aparte del brazo derecho, que se mueve con el bolígrafo
  firma: { '-1': [[.030, 1.160, -.295], [.245, 1.030, -.150], [.90, -.30, .25]], yaw: -.05, nod: .52 },
  brazo: { 1: PEN, alone: true, yaw: 0 },
};
function arm(add, s, [E0, W0, D], sex, suit, ropa) {
  const q = SHAPE[sex], m = q.arm, S = [-.014, 1.418, s * (q.sh + .010)], E = [E0[0], E0[1], E0[2] * q.wide], W = [W0[0], W0[1], W0[2] * q.wide], arts = { canesu: 1, flecha: 1, mitades: s > 0 ? 2 : 0, bandas: 3, retro: 4, costados: 1, rombos: 0, cuartos: s > 0 ? 4 : 1, aros: 3, puntas: 1, cuadros: 3 }[suit] || 0, box = (P, r) => [0, 1, 2].map(i => Math.min(...P.map(p => p[i])) - r).concat([0, 1, 2].map(i => max(...P.map(p => p[i])) + r)), len = Math.hypot(...E.map((v, i) => v - S[i])), low = Math.hypot(...W.map((v, i) => v - E[i])), U = E.map((v, i) => (v - S[i]) / len), F = W.map((v, i) => (v - E[i]) / low), on = (p, o, d) => (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1] + (p[2] - o[2]) * d[2];
  const f = (x, y, z) => { const near = exp(-(((x - E[0]) ** 2 + (y - E[1]) ** 2 + (z - E[2]) ** 2) / .0075)), t = on([x, y, z], S, U), u = on([x, y, z], E, F); return smin(seg(x, y, z, S, E, .064 * m, .053 * m), seg(x, y, z, E, W, .052 * m, .041 * m), .028) + .0042 * near * sin((t + u) * 150 + x * 30) + .0020 * sin(t * 88 + z * 30) * sin(u * 70 + x * 40); }, b = box([S, E, W], .085), up = (x, y, z) => on([x, y, z], S, U);
  const bU = box([S, E], .075), half = len * .50; if (ropa) { const q0 = ropa.split('/'); return manga({ geo, pega, seg, bx, smin, box, on, up, f, b, bU, len, half, low, S, E, W, F, D, m, s, abs, max, CLOTH, SKIN, TELA, ADORNO, SUIT, FIX }, add, ...q0); }
  const tela = geo((x, y, z) => max(f(x, y, z), on([x, y, z], W, F) - .004), b, .0105); add(SUIT, tela, CLOTH);
  if (arts === 1) { add(TRIM, pega(tela, (x, y, z) => up(x, y, z) - half, .0022), CLOTH); add(MARK, pega(tela, (x, y, z) => max(abs(up(x, y, z) - half) - .0105, abs(on([x, y, z], S, U)) - len), .0034, bU), CLOTH); }
  if (arts === 2) add(TRIM, pega(tela, (x, y, z) => on([x, y, z], W, F) + .002, .0022), CLOTH);
  if (arts === 3) { add(TRIM, pega(tela, (x, y, z) => abs(up(x, y, z) - half) - .030, .0022, bU), CLOTH); add(MARK, pega(tela, (x, y, z) => abs(abs(up(x, y, z) - half) - .040) - .0055, .0032, bU), CLOTH); }
  if (arts === 4) add(TRIM, pega(tela, (x, y, z) => max(.02 - on([x, y, z], E, F), on([x, y, z], W, F) + .002), .0022, box([E, W], .08)), CLOTH);
  // guante: puño cerrado con nudillos, pulgar y manguito
  const L = Math.hypot(...D), d = D.map(v => v / L), X = new THREE.Vector3(...d), Y = new THREE.Vector3(0, 1, 0); if (abs(X.y) > .8) Y.set(1, 0, 0); const Z = new THREE.Vector3().crossVectors(X, Y).normalize(); Y.crossVectors(Z, X); const H = W.map((v, i) => v + d[i] * .058), hand = (x, y, z) => { const a = x - H[0], q = y - H[1], c = z - H[2], u = a * X.x + q * X.y + c * X.z, v = a * Y.x + q * Y.y + c * Y.z, w = a * Z.x + q * Z.y + c * Z.z; const palm = bx(u, v, w, .048, .044, .032, .024) - .0030 * Math.cos(v / .0215 * Math.PI * 2) * smooth(.0, .035, u), thumb = seg(u, v, w, [-.022, .032, .018], [.026, .030, .036], .0145, .012); return smin(palm, thumb, .010); }, bH = box([H], .072);
  add(GLOVE, geo(hand, bH, .0060), { rough: .6 }); add(MARK, geo((x, y, z) => { const a = x - H[0], q = y - H[1], c = z - H[2], w = a * Z.x + q * Z.y + c * Z.z, u = a * X.x + q * X.y + c * X.z; return max(hand(x, y, z) - .0018, w + .012, abs(u - .004) - .020); }, bH, .0060), { rough: .5 }); const C = W.map((v, i) => v - F[i] * .040); add(GLOVE, geo((x, y, z) => seg(x, y, z, C, W.map((v, i) => v + d[i] * .016), .0455, .036), box([C, H], .06), .0085), { rough: .6 }); add(TRIM, geo((x, y, z) => max(seg(x, y, z, C, W, .0475, .044), abs(on([x, y, z], C, F) - .012) - .009), box([C, W], .06), .0070), { rough: .5 });
}
// ---------- casco ---------- centrado en la cabeza; mira hacia +x
const shell = c => (x, y, z, g = 0) => { const q = Math.hypot((x - .004) / .139, (y - .012) / .135, z / .119) * .128 - .128; return max(c ? smin(q, c(x, y, z), .05) : q, -.105 - y) - g; }, NONE = () => 9;
const HELM = {
  integral: { h: shell((x, y, z) => bx(x - .064, y + .068, z, .078, .044, .078, .040)), slot: (x, y, z) => bx(x - .11, y - .014, z, .075, .040, .125, .020) },
  aero: { h: shell((x, y, z) => smin(bx(x - .070, y + .070, z, .084, .040, .072, .034), bx(x + .085, y - .035, z, .062, .050, .066, .040), .03)), slot: (x, y, z) => bx(x - .11, y - .012, z, .075, .033, .125, .016) },
  clasico: { h: shell((x, y, z) => bx(x - .050, y + .062, z, .076, .050, .086, .046)), slot: (x, y, z) => bx(x - .10, y - .008, z, .080, .050, .130, .034) },
  cross: { h: shell((x, y, z) => smin(bx(x - .098, y + .074, z, .082, .030, .046, .026), bx(x - .05, y + .062, z, .066, .044, .080, .036), .04)), slot: (x, y, z) => bx(x - .11, y - .008, z, .085, .046, .125, .024) },
  oval: { h: shell((x, y, z) => smin(bx(x - .060, y + .076, z, .082, .040, .080, .038), bx(x + .110, y - .055, z, .070, .026, .052, .024), .05)), slot: (x, y, z) => bx(x - .11, y - .016, z, .075, .030, .125, .018) },
  jet: { h: shell(), slot: (x, y, z) => max(.022 - x + max(0, -.02 - y) * .35, y - .050) },
};
const bolt = [[.112, .070], [.012, .034], [.040, .006], [-.128, -.052]], zig = (x, y, w) => { let d = 9; for (let i = 0; i < 3; i++) { const [ax, ay] = bolt[i], dx = bolt[i + 1][0] - ax, dy = bolt[i + 1][1] - ay, t = max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t) - w * (i === 2 ? 1 - .75 * t : i === 0 ? .55 + .45 * t : 1)); } return d; };
const star5 = (x, y, r) => { const a = Math.atan2(x, y), k = Math.PI * .4, t = abs(((a % k) + k * 1.5) % k - k / 2), d = Math.hypot(x, y), p = [d * Math.cos(t), d * Math.sin(t)], q = [r * .42 * Math.cos(k / 2), r * .42 * Math.sin(k / 2)], e = [q[0] - r, q[1]], l = Math.hypot(...e); return ((p[0] - r) * e[1] - p[1] * e[0]) / l; };
const tilt = (x, y) => y + x * .24;
/** Dibujos del casco: [canal, región, grosor]. */
const ARTS = {
  liso: [[H3, (x, y) => abs(y + .090) - .0055, .0016]],
  franja: [[H2, (x, y, z) => max(abs(z) - .022 - .06 * smooth(.06, -.12, x), .058 - y), .0016], [H3, (x, y, z) => max(abs(abs(z) - .028 - .06 * smooth(.06, -.12, x)) - .0045, .058 - y), .0014], [H2, (x, y) => max(y + .040 + x * .30, x - .115), .0016], [H3, (x, y) => max(abs(y + .036 + x * .30) - .0045, x - .115), .0014]],
  mitades: [[H2, (x, y, z) => .003 - z, .0014], [H3, (x, y, z) => abs(z) - .0060, .0024]],
  anillos: [[H2, (x, y) => abs(tilt(x, y) - .082) - .016, .0014], [H3, (x, y) => abs(abs(tilt(x, y) - .082) - .024) - .0042, .0016], [H2, (x, y) => tilt(x, y) + .058, .0014], [H3, (x, y) => abs(tilt(x, y) + .050) - .0042, .0018]],
  rayo: [[H3, (x, y, z) => max(zig(x, y, .0235), .03 - abs(z)), .0014], [H2, (x, y, z) => max(zig(x, y, .0165), .03 - abs(z)), .0024]],
  estrella: [[H2, (x, y, z) => max(star5(x + .034, y - .026, .062), .05 - abs(z)), .0020], [H3, (x, y, z) => max(abs(z) - .0085, .050 - y), .0016], [H3, (x, y) => abs(y + .090) - .0055, .0016]],
  llamas: [[H2, (x, y, z) => { const t = .050 - x, w = .034 + .012 * sin(x * 70); return max(abs(tilt(x, y) + .018 - .020 * sin(x * 46 + 1)) - w * smooth(-.15, .06, x) - .012 * sin(x * 118 + y * 30) * smooth(.04, -.10, x), .02 - abs(z), -.135 - x); }, .0016], [H3, (x, y, z) => max(abs(tilt(x, y) + .018 - .020 * sin(x * 46 + 1)) - .014 * smooth(-.09, .06, x), .02 - abs(z)), .0026]],
  puntas: [[H2, (x, y, z) => { const a = Math.atan2(z, x + .01) / .52, k = abs(((a + 20.5) % 1) - .5) * 2; return .115 - .085 * k - tilt(x, y); }, .0016], [H3, (x, y, z) => { const a = Math.atan2(z, x + .01) / .52, k = abs(((a + 20.5) % 1) - .5) * 2; return abs(.106 - .085 * k - tilt(x, y)) - .0042; }, .0018]],
  olas: [[H2, (x, y, z) => tilt(x, y) + .012 - .020 * sin(x * 38 + abs(z) * 20), .0014], [H3, (x, y, z) => abs(tilt(x, y) + .002 - .020 * sin(x * 38 + abs(z) * 20)) - .0046, .0018], [H3, (x, y, z) => abs(tilt(x, y) - .062 - .012 * sin(x * 38 + abs(z) * 20 + .8)) - .0036, .0016]],
  cresta: [[H2, (x, y, z) => max(abs(z) - .040 + .22 * max(0, x - .02), .020 - y), .0016], [H3, (x, y, z) => max(abs(z) - .012, .030 - y), .0030], [H3, (x, y) => abs(y + .090) - .0055, .0016]],
  manchas: [[H2, (x, y, z) => .012 * (sin(x * 58 + 2 * sin(y * 44)) + sin(y * 62 + 2 * sin(z * 40 + 1)) + sin(z * 55 + 2 * sin(x * 47 + 2))) + .003, .0014], [H3, (x, y, z) => .012 * (sin(x * 51 + 4) + sin(y * 57 + 2 * sin(x * 39)) + sin(z * 66 + 1)) + .011, .0022]],
  gajos: [[H2, (x, y, z) => .055 * sin(Math.atan2(z, x + .01) * 5) * Math.hypot(x, z) * 4, .0014], [H3, (x, y, z) => max(abs(sin(Math.atan2(z, x + .01) * 5)) * Math.hypot(x, z) * .2 - .0036, -9), .0020]],
  garras: [[H2, (x, y, z) => { let d = 9; for (let i = 0; i < 4; i++) { const u = y - .070 + i * .034 + x * .42, w = .0095 * (1 - ((x + .035) / .10) ** 2); d = Math.min(d, abs(u) - w); } return max(d, .035 - abs(z), abs(x + .035) - .10); }, .0018], [H3, (x, y) => abs(y + .090) - .0055, .0016]],
  pixeles: [[H2, (x, y, z) => { const c = .017, a = Math.floor(x / c), b = Math.floor(y / c), h = abs(Math.sin(a * 12.99 + b * 78.2 + (z > 0 ? 3 : 7)) * 43758.5) % 1; return max(h < .15 + smooth(.10, -.13, x) * .75 ? -.002 : .002, .02 - abs(z)); }, .0014], [H3, (x, y, z) => max(abs(z) - .0060, .05 - y), .0020]],
  lunares: [[H2, (x, y, z) => { const c = .042, q = [x, y + .01, z].map(v => ((v / c + 40.5) % 1 - .5) * c); return Math.hypot(...q) - .0150; }, .0014], [H3, (x, y) => abs(y + .090) - .0055, .0016]],
  cuadros: [[H2, (x, y, z) => { const v = tilt(x, y) - .072; return max(abs(v) - .034, .010 * -sin(Math.atan2(z, x + .01) * 9) * sin(v / .017 * Math.PI)); }, .0016], [H3, (x, y) => abs(abs(tilt(x, y) - .072) - .037) - .0036, .0018]],
};
const heads = new Map();
/** Piezas de un casco. `k`: 1 para verlo de cerca; más, para dentro del coche. */
function helmet(type, art, k = 1) {
  const key = type + art + k; if (heads.has(key)) return heads.get(key); const { h, slot } = HELM[type], L = [], add = (part, f, b, cell, o) => L.push([geo(f, b, cell * k, .0015 * k, 4), { ...o, part }]), b = [-.19, -.13, -.15, .19, .17, .15], dark = { color: '#0c0d0f', rough: .5 };
  add(H1, (x, y, z) => smax(h(x, y, z), -slot(x, y, z), .006), b, .0062, GLOSS);
  for (const [part, f, g] of ARTS[art]) add(part, (x, y, z) => { const d = h(x, y, z, g); return d > .02 ? d : smax(d, max(f(x, y, z), .0035 - slot(x, y, z)), .0012); }, b, part === H3 ? .0052 : .0058, GLOSS);
  if (type === 'jet') { // casco abierto: pasamontañas, gafas con su goma, visera y micrófono
    add(FIX, (x, y, z) => max(egg(x - .010, y + .010, z, .096, .125, .082), -.150 - y), [-.10, -.16, -.10, .12, .13, .10], .0075, { color: '#dcd9d2', rough: .85 }); const eye = (x, y, z, g = 0) => bx(x - .092 + z * z * 3.2, y - .012, z, .020, .037, .070, .016) - g;
    add(VISOR, (x, y, z) => max(eye(x, y, z), .100 - x - z * z * 3.2), [.04, -.05, -.10, .14, .08, .10], .0055, { rough: .05, metal: .9 }); add(FIX, (x, y, z) => max(eye(x, y, z, .005), -bx(x - .14, y - .012, z, .05, .029, .061, .014)), [.02, -.05, -.10, .13, .08, .10], .0055, dark); add(FIX, (x, y, z) => max(h(x, y, z, .0038), abs(y - .012) - .013, x - .06), b, .0062, { color: '#1b1c1e', rough: .7 });
    add(H2, (x, y, z) => bx(x - .150, y - .083 + (x - .10) * .30 + z * z * 2.2, z, .058, .0045, .096, .0045), [.07, .03, -.12, .23, .12, .12], .0055, GLOSS); for (const s of [-1, 1]) add(FIX, (x, y, z) => max(Math.hypot(x - .006, y + .036) - .036, abs(z - s * .112) - .014), [-.05, -.09, s * .112 - .03, .06, .02, s * .112 + .03], .0065, { color: '#1b1c1e', rough: .5 });
    add(FIX, (x, y, z) => Math.min(seg(x, y, z, [.010, -.050, .118], [.110, -.066, .070], .0042), seg(x, y, z, [.110, -.066, .070], [.128, -.070, .018], .0042), Math.hypot(x - .128, y + .070, z - .012) - .012), [-.01, -.10, -.01, .16, -.03, .14], .0050, dark);
  } else {
    add(VISOR, (x, y, z) => max(h(x, y, z, -.0040), slot(x, y, z)), b, .0062, { rough: .06, metal: .9 });
    if (type === 'clasico') { add(H3, (x, y, z) => max(h(x, y, z, .0034), abs(slot(x, y, z)) - .0048), b, .0056, { rough: .35 }); for (const z0 of [-.052, 0, .052]) add(FIX, (x, y, z) => Math.hypot(x - .098 + z0 * z0 * 3, y - .076, z - z0) - .0068, [.05, .05, z0 - .02, .13, .10, z0 + .02], .0045, { color: '#b9bdc1', rough: .25, metal: .9 }); }
    else { add(FIX, (x, y, z) => max(h(x, y, z, -.0015), slot(x, y, z), abs(abs(y - .014) - (type === 'aero' ? .033 : .040)) - .0045), b, .0055, { color: '#0c0d0f', rough: .45 }); add(FIX, (x, y, z) => max(h(x, y, z, .004), bx(x - .14, y + .072, z, .04, .011, .036, .006)), [.05, -.12, -.06, .18, -.03, .06], .0050, dark); add(FIX, (x, y, z) => max(h(x, y, z, .0030), .103 - y, abs(x - .055) - .010, abs(z) - .030), [0, .08, -.05, .11, .17, .05], .0050, dark); }
    if (type === 'cross') { add(H2, (x, y, z) => bx(x - .150, y - .088 + (x - .10) * .24 + z * z * 2.0, z, .072, .0045, .090 - max(0, x - .12) * .3, .0045), [.06, .02, -.12, .25, .13, .12], .0055, GLOSS); add(H3, (x, y, z) => bx(x - .150, y - .092 + (x - .10) * .24 + z * z * 2.0, z, .060, .0045, .016, .0045), [.06, .02, -.03, .25, .13, .03], .0050, GLOSS); for (const s of [-1, 1]) add(FIX, (x, y, z) => max(h(x, y, z, .0030), bx(x - .13, y + .074, z - s * .024, .05, .0085, .014, .005)), [.06, -.10, s * .024 - .03, .20, -.04, s * .024 + .03], .0050, dark); }
    if (type === 'integral') add(FIX, (x, y, z) => bx(x + .118 + y * .25, y - .070, z, .030, .007, .058, .006), [-.20, .03, -.08, -.05, .11, .08], .0060, { color: '#101114', rough: .12 });
    if (type === 'aero') { add(H3, (x, y, z) => bx(x + .150 + (y - .075) * .3, y - .078 + (x + .15) * .22, z, .052, .0050, .070, .0045), [-.23, .03, -.09, -.07, .13, .09], .0052, GLOSS); for (const s of [-1, 1]) add(H3, (x, y, z) => bx(x + .128, y - .058, z - s * .062, .058, .026, .0042, .0036), [-.20, .02, s * .062 - .02, -.05, .10, s * .062 + .02], .0050, GLOSS); add(FIX, (x, y, z) => bx(x - .110, y + .108, z, .052, .0050, .066, .0045), [.04, -.13, -.09, .18, -.09, .09], .0056, dark); for (const s of [-1, 1]) add(FIX, (x, y, z) => max(h(x, y, z, .0030), bx(x - .085, y + .062 - abs(z) * .1, z - s * .07, .024, .0065, .05, .005)), [.04, -.10, s * .07 - .05, .15, -.02, s * .07 + .05], .0050, dark); }
    for (const s of [-1, 1]) add(FIX, (x, y, z) => max(Math.hypot(x - .035, y - .018) - .017, abs(z - s * .117) - .008), [0, -.02, s * .117 - .02, .07, .06, s * .117 + .02], .0055, { color: '#1b1c1e', rough: .4 });
  }
  heads.set(key, L); return L;
}
/** Lo que asoma del pelo por debajo del casco, con sus mechones. */
const manes = {};
function mane(kind) {
  if (kind === 'corto') return []; const wave = (x, y, z) => .0030 * sin(z * 210 + sin(y * 26) * 2.2) + .0016 * sin(x * 260 + y * 30), silk = { rough: .42 };
  return manes[kind] ||= kind === 'coleta' ? [[geo((x, y, z) => { const t = max(0, Math.min(1, (-.085 - y) / .33)), cx = -.100 - .075 * Math.sin(Math.min(1, t * 1.6) * 1.9) + .030 * t, r = (.020 + .022 * Math.sin(Math.min(1, t * 1.25) * Math.PI * .8)) * (1 - .55 * t * t); return max(Math.hypot(x - cx, (z - .008 * sin(t * 5)) * .85) - r + wave(x, y, z) * (.4 + t), y + .070, -.420 - y); }, [-.25, -.43, -.08, -.03, -.06, .08], .0068), { ...silk, part: HAIR }], [geo((x, y, z) => max(abs(Math.hypot(x + .112, z) - .021) - .006, abs(y + .100) - .009), [-.15, -.12, -.04, -.07, -.08, .04], .0052), { rough: .7, part: MARK }]]
    : kind === 'trenza' ? [[geo((x, y, z) => { let d = 9; for (let i = 0; i < 9; i++) { const v = -.095 - i * .036, s = i % 2 ? 1 : -1, k = 1 - i * .045, cx = -.120 - .040 * Math.sin(Math.min(1, i / 4) * 1.5); for (const e of [-1, 1]) { const dx = x - cx, dy = y - v - e * s * .004, dz = z - e * .012 * k, a = dy * .82 + dz * e * .57, b = -dy * .57 * e + dz * .82; d = smin(d, egg(dx, a, b, .019 * k, .030 * k, .0135 * k), .006); } } return d + wave(x, y, z) * .5; }, [-.21, -.42, -.06, -.07, -.05, .06], .0060), { ...silk, part: HAIR }], [geo((x, y, z) => max(abs(Math.hypot(x + .160, z) - .014) - .005, abs(y + .398) - .008), [-.20, -.42, -.03, -.12, -.38, .03], .0048), { rough: .7, part: MARK }]]
      : [[geo((x, y, z) => { const t = max(0, Math.min(1, (-.075 - y) / .23)), w = .088 + .030 * Math.sin(t * 2.4), a = Math.atan2(z, -(x + .010)), R = Math.hypot((x + .010 + .030 * t) / (.094 + .016 * t), z / w), tip = -.275 + .018 * sin(a * 9) + .03 * a * a; return max((abs(R - 1) - .20 + .10 * t) * .085 + wave(x, y, z), x - .010 + t * .02, y + .055, tip - y); }, [-.18, -.31, -.14, .03, -.05, .14], .0070), { ...silk, part: HAIR }]];
}
// ---------- figura ----------
const parts = new Map(), once = (k, f) => { let L = parts.get(k); if (!L) { if (parts.size > 60) { const o = parts.keys().next().value; for (const [g] of parts.get(o)) g.dispose(); parts.delete(o); } L = []; f((part, g, o) => L.push([g, { color: '#808080', ...o, part }])); parts.set(k, L); } return L; }, made = new Map(), painted = new Map(), flags = {}; let mat = null;
const place = (L, yaw, nod = 0) => L.map(([g, o]) => [g.clone().rotateZ(-nod).rotateY(yaw).translate(...HEAD), { color: '#808080', ...o }]), keep = (M, k, v, n) => { if (M.size >= n) { const o = M.keys().next().value; (M.get(o).geo || M.get(o)).dispose(); M.delete(o); } M.set(k, v); return v; };
/** Malla de una figura sin pintar: cuerpo y mono, brazos en su postura, casco y pelo. */
const KIT3D = { geo, pega, seg, bx, egg, smin, smax, LEGS, BODY, TELA, ADORNO, PANT, SHOE, SKIN, SUIT, TRIM, FIX, legMid, botas, fold }, calle = q => q.ropa !== 'mono', mangas = q => calle(q) ? `${q.ropa}/${q.dibujo}` : undefined;
/** Con el casco bajo el brazo, la postura de brazos en jarras cambia; en las demás, el casco se guarda. */
const postura = (pose, q) => q.casco === 'mano' && ['jarras', 'cruzados', 'firme'].includes(pose) ? 'mano' : pose;
function figure(pose, q) {
  const sin = q.casco !== 'puesto', key = [pose, q.sex, calle(q) ? [q.ropa, q.dibujo, q.pantalon, q.calzado] : q.suit, sin, !sin || pose === 'mano' ? q.helmet + q.art : '', sin ? '' : q.hair].join(); if (made.has(key)) return made.get(key); const P = POSES[pose], ma = mangas(q), kb = 'b' + q.sex + pose + (ma || q.suit); if (P.alone) return keep(made, key, pack(once(kb, add => { fine = .5; try { arm(add, 1, P[1], q.sex, q.suit, ma); } finally { fine = 1; } })), 16);
  const at = q.ropa === 'atado', cuerpo = calle(q) ? [...once(['r', q.sex, q.ropa, q.dibujo].join(), add => prenda(KIT3D, add, q)), ...once(['p', q.sex, at || q.pantalon].join(), add => pantalon(KIT3D, add, q)), ...once(['z', at ? 'botas' : q.calzado, q.pantalon === 'corto' && !at && q.sex].join(), add => calzado(KIT3D, add, q)), ...(sin ? [] : once('cuello', add => add(FIX, geo((x, y, z) => seg(x, y, z, [.0, 1.46, 0], [.012, 1.60, 0], .060), [-.09, 1.46, -.09, .10, 1.60, .09], .012), { color: '#d8dadc', rough: .8 })))] : once('t' + q.sex + q.suit + sin, add => trunk(add, q.sex, q.suit, sin)), puesto = sin ? [] : [...place(helmet(q.helmet, q.art), P.yaw, P.nod), ...place(mane(q.hair), P.yaw * .4, (P.nod || 0) * .5)], suelto = pose === 'mano' ? helmet(q.helmet, q.art).map(([g, o]) => [g.clone().rotateZ(.10).rotateY(.35).translate(.020, 1.120, q.sex === 'm' ? -.262 : -.285), { color: '#808080', ...o }]) : [];
  return keep(made, key, pack([...cuerpo, ...once(kb, add => { arm(add, -1, P[-1], q.sex, q.suit, ma); if (P[1]) arm(add, 1, P[1], q.sex, q.suit, ma); }), ...puesto, ...suelto]), 16);
}
const pielDe = q => { const c = new THREE.Color(rasgosDe(q.cara).pielHex); return c.multiplyScalar(.94); }, ACABADO = { mate: [140, 0], metal: [62, 150], cromo: [12, 255] }; // acabado del casco: rugosidad y metal
const bytes = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b].map(v => Math.round(Math.sqrt(v) * 255)); }, TONE = q => [q.c1, q.c2, q.c3, q.h1, q.h2, q.h3, q.visor, q.g1, q.hc, pielDe(q), q.r1, q.r2, q.p1, q.z1].map(bytes);
const full = g => typeof g === 'string' ? garbOf(g) : garbOf(g.nat, g), keyOf = q => Object.values(q).join();
/** Brillo del casco según su acabado; nada si es el de siempre. */
function pulido(M, range, q) { const f = ACABADO[q.acabado]; if (!f) return null; M = M.slice(); for (const p of [H1, H2, H3]) if (range[p]) { const [i, n] = range[p]; for (let k = i * 4; k < (i + n) * 4; k += 4) { M[k] = f[0]; M[k + 1] = f[1]; } } return M; }
/** Malla de la figura con los colores de un piloto; se guarda para no repetirla. */
function painting(pose, q) {
  const key = pose + keyOf(q); if (painted.has(key)) return painted.get(key); const { geo: g, range } = figure(pose, q), A = g.attributes.aC.array.slice(); TONE(q).forEach((c, p) => { if (range[p]) { const [i, n] = range[p]; for (let k = i * 3; k < (i + n) * 3; k += 3) A.set(c, k); } }); const M = pulido(g.attributes.aM.array, range, q);
  const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'aC' ? new THREE.BufferAttribute(A, 3, true) : k === 'aM' && M ? new THREE.BufferAttribute(M, 4, true) : g.attributes[k]); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.05); o.boundingBox = new THREE.Box3(new THREE.Vector3(-.3, 0, -.5), new THREE.Vector3(.4, 2, .5)); return keep(painted, key, o, 12);
}
const badge = {}; // banderita cosida en el pecho y nombre del país: una rejilla pegada a la tela
function badgeGeo(sex, ropa) { return badge[sex + ropa] ||= (() => { const body = ropa === 'mono' ? BODY[sex] : arriba(KIT3D, sex, ropa), n = 10, m = 7, P = [], U = [], I = [], z0 = sex === 'm' ? -.030 : -.040, y0 = sex === 'm' ? 1.338 : 1.246, k = sex === 'm' ? .74 : 1; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const z = z0 - .088 * k * i / n, y = y0 + .058 * k * (j / m); let x = .22; for (let q = 0; q < 90 && body(x, y, z) > .0052; q++) x -= .002; P.push(x, y, z); U.push(1 - i / n, j / m); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; })(); }
function flagTex(nat) { return flags[nat] ||= (() => { const c = document.createElement('canvas'); c.width = 192; c.height = 128; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const i = new Image(); t.userData.ready = new Promise(ok => { i.onload = () => { c.getContext('2d').drawImage(i, 0, 0, 192, 128); t.needsUpdate = true; ok(); }; i.onerror = ok; }); i.src = 'data:image/svg+xml,' + encodeURIComponent(flag(nat).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="128" ')); return t; })(); }
const badges = {}, badgeMat = nat => badges[nat] ||= new THREE.MeshStandardMaterial({ map: flagTex(nat), roughness: .75, side: THREE.DoubleSide });
/** Piloto de pie, listo para poner en la escena. `garb`: su equipación o solo un país; `pose`: jarras, cruzados, gana o firme. */
export class Pilot extends THREE.Group {
  constructor() { super(); mat ||= packMaterial({ uFlake: { value: 0 }, uDirt: { value: 0 } }); this.m = new THREE.Mesh(undefined, mat); this.m.castShadow = this.m.receiveShadow = true; this.b = new THREE.Mesh(undefined, undefined); this.b.receiveShadow = true; this.add(this.m, this.b); }
  set(garb, como = 'jarras') { // «jarras~1», «jarras~2»: lo mismo con la boca a medias o abierta, para las fotos de quien habla
    const [pose, boca] = como.split('~'), q = full(garb), key = como + keyOf(q); if (this.key === key) return this; this.key = key; this.k = q.sex; const p = postura(pose, q), P = POSES[p], cara = q.casco !== 'puesto' && !P.alone; this.m.geometry = painting(p, q); this.b.geometry = badgeGeo(q.sex, q.ropa); this.b.material = badgeMat(q.nat); this.b.visible = !['atado', 'abrigo'].includes(q.ropa);
    if (cara) { if (!this.h) this.add(this.h = new Cabeza()); this.h.set(q.cara, { sex: q.sex, gesto: GESTO[pose], colores: q.ropa === 'mono' ? [q.c1, q.c2] : [q.r1, q.r2] }); if (boca) this.h.labios(boca / 2 * .9); this.h.rotation.set(0, P.yaw, -(P.nod || 0) * .8, 'YZX'); } if (this.h) this.h.visible = cara; return this.escala(SHAPE[q.sex].tall);
  }
  /** Tamaño de la figura entera. */
  escala(k) { this.m.scale.setScalar(k); this.b.scale.setScalar(k); if (this.h) { const m = this.k === 'm'; this.h.scale.setScalar(k * (m ? 1.09 : 1.05)); this.h.position.set(HEAD[0], HEAD[1] - NUCA - (m ? .010 : 0), HEAD[2]).add(new THREE.Vector3(0, NUCA, 0).applyEuler(this.h.rotation)).multiplyScalar(k); } return this; }
}
/** Dónde gira la cabeza sin casco, por debajo de su centro, y la cara que pone en cada postura. */
const NUCA = .125, GESTO = { gana: { risa: .80, cejas: .3, boca: .17 }, muestra: { risa: .5, boca: .05 }, mano: { risa: .25 }, jarras: { risa: .22 }, firma: { risa: .12, parpado: .30 } };
/** Medidas para firmar: el hombro y la mano del brazo que firma, sin escalar, y lo alto que es. */
export function penArm(garb) { const q = full(garb), s = SHAPE[q.sex], W = [PEN[1][0], PEN[1][1], PEN[1][2] * s.wide], L = Math.hypot(...PEN[2]); return { tall: s.tall, sex: q.sex, shoulder: [-.014, 1.418, s.sh + .010], hand: W.map((v, i) => v + PEN[2][i] / L * .058) }; }
/** Se cumple cuando la bandera del pecho está pintada. */
export const flagReady = nat => Promise.all([flagTex(nat).userData.ready, caraLista()]);
export const POSE_IDS = ['jarras', 'cruzados', 'firme'];
/** El piloto que va sentado, con su equipación: se copian los colores de la malla del modelo y se le pone su casco. */
const seated = new WeakMap(), HEADBONE = 8;
export function dressSeat(T, garb) {
  if (!garb) return T; const q = full(garb), key = keyOf(q); let M = seated.get(T); if (!M) seated.set(T, M = new Map()); if (M.has(key)) return M.get(key);
  const g = T.geo, A = g.attributes, si = A.skinIndex; let h = 0; const n0 = si.count; while (h < n0 && si.getX(h) !== HEADBONE) h++; const cap = pack(helmet(q.helmet, q.art, 1.5).map(([e, o]) => [e.clone().translate(...T.Q.head), { color: '#808080', ...o }])), C = TONE(q), k = cap.geo.attributes, n = h + k.position.count;
  const paint = k.aC.array; C.forEach((c, p) => { if (cap.range[p]) { const [i, m] = cap.range[p]; for (let e = i * 3; e < (i + m) * 3; e += 3) paint.set(c, e); } }); const luce = pulido(k.aM.array, cap.range, q) || k.aM.array;
  const from = [A.aC.array.slice(0, 3), A.aC.array.slice(h * 3, h * 3 + 3)], body = A.aC.array.slice(0, h * 3); for (let i = 0; i < h * 3; i += 3) for (let e = 0; e < 2; e++) if (body[i] === from[e][0] && body[i + 1] === from[e][1] && body[i + 2] === from[e][2]) { body.set(C[e], i); break; }
  const o = new THREE.BufferGeometry(), join = (a, b, size, norm, Kind) => { const v = new Kind(n * size); v.set(a.subarray(0, h * size)); v.set(b, h * size); return new THREE.BufferAttribute(v, size, norm); };
  o.setAttribute('position', join(A.position.array, k.position.array, 3, false, Float32Array)); o.setAttribute('normal', join(A.normal.array, k.normal.array, 3, true, Int8Array)); o.setAttribute('aC', join(body, paint, 3, true, Uint8Array)); o.setAttribute('aM', join(A.aM.array, luce, 4, true, Uint8Array)); const bone = new Uint8Array((n - h) * 4), one = new Uint8Array((n - h) * 4); for (let i = 0; i < one.length; i += 4) { bone[i] = HEADBONE; one[i] = 255; } o.setAttribute('skinIndex', join(si.array, bone, 4, false, Uint8Array)); o.setAttribute('skinWeight', join(A.skinWeight.array, one, 4, true, Uint8Array)); o.boundingSphere = g.boundingSphere;
  const inside = new THREE.BufferGeometry(); for (const e in o.attributes) inside.setAttribute(e, o.attributes[e]); inside.setDrawRange(T.inside.drawRange.start, T.inside.drawRange.count); inside.boundingSphere = g.boundingSphere; const R = { ...T, geo: o, inside }; if (M.size > 9) M.delete(M.keys().next().value); M.set(key, R); return R;
}
