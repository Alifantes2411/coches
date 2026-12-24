// Cuerpos de los coches inventados: silueta, planta, sección, cristales y juntas de cada tipo de carrocería, con medidas libres.
// La marca pone encima la cara, la zaga y los detalles (caras.js); fabrica.js lo junta todo en una ficha como la de los demás coches.
import { curve, lerp, smooth } from '../body.js';
import { widthOf } from '../common.js';

/** Medidas de cada tipo, en metros. Cada coche puede cambiar las suyas.
 *  len largo · wb batalla · fo voladizo delantero · W semiancho · R radio de rueda · tw ancho de goma · cy cuánto sube la cabina · d del eje al parabrisas
 *  yN altura del borde del capó · nl cuánto se tumba el morro · np lo afilado del morro · tail forma de la zaga · doors · sq lo cuadrado que es (0..1) */
export const BODY = {
  urbano: { len: 3.52, wb: 2.38, fo: .70, W: .80, R: .278, tw: .175, cy: .045, d: .17, yN: .80, nl: .20, np: 1.5, tail: 'hatch', te: .34, tg: .17, doors: 5, sq: .25 },
  kei: { len: 3.40, wb: 2.46, fo: .56, W: .742, R: .272, tw: .165, cy: .15, d: .02, yN: .92, nl: .13, np: 2.4, tail: 'hatch', te: .20, tg: .12, doors: 5, sq: .75, cab: 'recta' },
  compacto: { len: 4.02, wb: 2.54, fo: .80, W: .87, R: .308, tw: .205, cy: .0, d: .28, yN: .79, nl: .24, np: 1.5, tail: 'hatch', te: .47, tg: .24, doors: 5, sq: .25 },
  tres: { len: 3.92, wb: 2.48, fo: .79, W: .855, R: .306, tw: .205, cy: -.02, d: .28, yN: .77, nl: .25, np: 1.5, tail: 'hatch', te: .50, tg: .26, doors: 3, sq: .25 },
  berlina: { len: 4.62, wb: 2.74, fo: .86, W: .905, R: .325, tw: .215, cy: -.01, d: .40, yN: .79, nl: .27, np: 1.5, tail: 'sedan', doors: 5, sq: .3 },
  familiar: { len: 4.64, wb: 2.74, fo: .86, W: .905, R: .325, tw: .215, cy: .0, d: .40, yN: .79, nl: .27, np: 1.5, tail: 'wagon', te: .30, tg: .14, doors: 5, sq: .3 },
  coupe: { len: 4.32, wb: 2.56, fo: .84, W: .90, R: .325, tw: .235, cy: -.10, d: .46, yN: .71, nl: .30, np: 1.3, tail: 'fast', yd: .0, doors: 2, sq: .15 },
  muscular: { len: 4.72, wb: 2.76, fo: .90, W: .94, R: .345, tw: .255, cy: -.065, d: .62, yN: .86, nl: .13, np: 2.2, tail: 'fast', yd: .03, doors: 2, sq: .45 },
  central: { len: 4.32, wb: 2.58, fo: .94, W: .945, R: .332, tw: .255, cy: -.135, d: .13, yN: .665, nl: .27, np: 1.55, tail: 'mid', yd: .04, doors: 2, sq: .1, g: .14 },
  suv: { len: 4.32, wb: 2.64, fo: .84, W: .915, R: .355, tw: .225, cy: .16, d: .36, yN: .95, nl: .17, np: 2, tail: 'hatch', te: .36, tg: .18, doors: 5, sq: .45, clad: 1, g: .27 },
  gransuv: { len: 4.74, wb: 2.84, fo: .88, W: .955, R: .378, tw: .245, cy: .22, d: .46, yN: 1.02, nl: .15, np: 2.2, tail: 'wagon', te: .28, tg: .14, doors: 5, sq: .5, clad: 1, g: .29 },
  todoterreno: { len: 4.12, wb: 2.58, fo: .74, W: .90, R: .392, tw: .245, cy: .27, d: .50, yN: 1.06, nl: .08, np: 3, tail: 'box', te: .12, tg: .06, doors: 5, sq: .95, cab: 'recta', clad: 1, g: .36 },
  pickup: { len: 5.02, wb: 3.06, fo: .88, W: .935, R: .385, tw: .245, cy: .22, d: .50, yN: 1.04, nl: .12, np: 2.4, tail: 'pickup', doors: 5, sq: .6, clad: 1, g: .32 },
  camperita: { len: 4.42, wb: 2.78, fo: .78, W: .855, R: .318, tw: .195, cy: .08, d: .26, yN: .86, nl: .19, np: 1.8, tail: 'pickup', doors: 3, sq: .4, g: .24 },
  monovolumen: { len: 4.34, wb: 2.72, fo: .84, W: .90, R: .320, tw: .205, cy: .12, d: .02, yN: .86, nl: .24, np: 1.4, tail: 'wagon', te: .26, tg: .14, doors: 5, sq: .4 },
  clasico: { len: 3.98, wb: 2.42, fo: .70, W: .80, R: .300, tw: .165, cy: .02, d: .44, yN: .90, nl: .08, np: 3, tail: 'sedan', cab: 'clasica', doors: 2, sq: .5, bump: 1, dlo: .062, yd: -.03, he: 1.2, hip: .02 },
};
// parabrisas y arranque del techo desde el pie: [cuánto atrás, qué parte de la altura]. El interior está hecho para esta cabina
const CAB = { normal: [[0, 0], [-.38, .47], [-.58, .71], [-.78, .88], [-.98, .964], [-1.28, 1]], clasica: [[0, 0], [-.25, .45], [-.42, .74], [-.56, .90], [-.76, .97], [-1.15, 1]], recta: [[0, 0], [-.17, .40], [-.32, .74], [-.43, .90], [-.62, .97], [-1.05, 1]] };
export const COWL = .98; // del centro de la cabina al pie del parabrisas

/** Todas las medidas derivadas de un coche. */
export function frame(p) {
  const F = p.wb / 2 + p.fo, R0 = F - p.len, axle = p.wb / 2, cx = axle - p.d - COWL, cy = p.cy, yc = 1.04 + cy, yr = 1.455 + cy + (p.up || 0), b = .94 + cy, g = p.g ?? .20 + .5 * Math.min(0, cy), rx = p.R + (p.gap ?? .050);
  return { ...p, F, B: R0, axle, cx, cy, xc: cx + COWL, yc, yr, b, g, rx, bm: p.bm ?? .47 + .72 * cy, bt: p.bt ?? .66 + .72 * cy, yd: yc + (p.yd ?? 0), edge: F - .012 - p.nl };
}

export function silhouette(q) {
  const { F, B, g, bm, bt, yN, nl, np, xc, yc, yr, cx, cy, edge, sq } = q, P = [[F - .10, g, 1], [F - .035, g + .055], [F - .008, g + .5 * (bm - g)], [F, bm], [F - .004, bm + .06]], y1 = bm + .06;
  for (const t of [.35, .62, .84, 1]) P.push([F - .012 - nl * t ** np, lerp(y1, yN, t ** (1 / Math.max(1, np * .62)))]);
  const he = q.he ?? 1.5; for (const t of [.10, .32, .58, .82]) P.push([lerp(edge, xc, t), yN + (yc - yN) * (1 - (1 - t) ** he) + (q.hump || 0) * Math.sin(t * Math.PI)]);
  for (const [dx, k] of CAB[q.cab || 'normal']) P.push([xc + dx, yc + (yr - yc) * k]);
  const xr = P.at(-1)[0], drop = q.drop ?? .06; let tail;
  if (q.tail === 'hatch' || q.tail === 'wagon' || q.tail === 'box') {
    const xe = B + q.te + (q.bl || .02), ye = yr - (q.tail === 'hatch' ? .095 : q.tail === 'box' ? .02 : .065) - (q.fall || 0), xg = B + q.tg + (q.bl || .02), yg = yc - .02, m = (xr + xe) / 2;
    tail = [[m, lerp(yr, ye, .30)], [xe, ye], q.tail === 'box' ? [xe - .035, ye - .05] : [xe - .075, ye - .085], [xg, yg], [lerp(xg, B + (q.bl || .02), .55), lerp(yg, bt, .5)]];
  } else if (q.tail === 'sedan') {
    const xe = Math.max(cx - 1.12, B + 1.05), xg = xe - (q.rg ?? .58), yd = q.yd - .015; tail = [[xe, yr - .075], [lerp(xe, xg, .30), lerp(yr - .075, yd, .24)], [xg, yd + .03], [lerp(xg, B, .45), yd + .012], [B + .075, yd - .002], [B + .028, yd - .05], [B + .022, lerp(yd, bt, .5)]];
  } else if (q.tail === 'fast') { const yd = q.yd, x0 = cx - .42, x1 = B + .13; tail = []; for (const t of [.22, .45, .68, .87, 1]) tail.push([lerp(x0, x1, t), yr - (yr - yd) * t ** (q.fe ?? 1.75)]); tail.push([B + .045, yd - .028], [B + .035, lerp(yd, bt, .5)]);
  } else if (q.tail === 'mid') { const yd = q.yd; tail = [[cx - .62, yr - .035], [cx - .95, lerp(yr, yd, .42)], [cx - 1.25, lerp(yr, yd, .80)], [cx - 1.52, yd + .012], [B + .16, yd - .02], [B + .06, yd - .035], [B + .05, lerp(yd, bt, .5)]];
  } else { const xe = cx - (q.doors === 3 ? .74 : 1.16), yb = q.b + .055; tail = [[xe, yr - .045], [xe - .045, yr - .11], [xe - .10, yb + .06], [xe - .135, yb, 1], [B + .045, yb + .004, 1], [B + .022, yb - .05], [B + .024, lerp(yb, bt, .5)]]; q.bedX = xe - .135; q.bedY = yb; }
  const l = q.bl ?? .02; P.push(...tail.filter(t => t[0] < xr - .05), [B + l * .6 + .012, bt + .035], [B + .004, bt - .02], [B, bt - .085], [B + .002, bt - .16], [B + .02, bt - .225], [B + .055, bt - .28], [B + .15, g + (q.tail === 'mid' ? .10 : .13), 1]);
  const line = curve(P, true, 10), top = x => { let y = -1; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const a = line[i], b = line[j]; if ((a[0] > x) !== (b[0] > x)) y = Math.max(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); } return y; }, back = y => { let x = 9; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const a = line[i], b = line[j]; if ((a[1] > y) !== (b[1] > y)) x = Math.min(x, a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); } return x; };
  return { profile: P, top, back };
}

/** Ancho, planta, abombados y pasos de rueda. */
export function volume(q) {
  const { F, B, axle, cx, cy, W, sq, b, yr, R, rx } = q, h = (yr - b) / .515, near = v => lerp(v, 1, sq * .45), tum = 1 - sq * .42 - (q.tum || 0), f = k => 1 - (1 - k) * tum, hip = q.hip ?? .012;
  const o = {
    WB: W, plan: [[B + .05, near(.85)], [-axle - .37, near(.925)], [-axle + .03, .975], [-axle + .62, .995], [0, 1], [axle - .55, .99], [axle - .03, .975], [axle + .37, near(.93)], [F, near(.82)]].sort((a, c) => a[0] - c[0]),
    planTop: [[B, near(.80)], [B + .40, near(.88)], [cx - 1, near(.95)], [cx - .3, .995], [cx + .3, .995], [cx + 1, near(.965)], [F, near(.92)]].filter((e, i, A) => !i || e[0] > A[i - 1][0] + .02),
    sect: [[.15, .90], [.24, .945], [.36, .975], [.52, .995], [Math.max(.56, .64 + .5 * cy), 1], [b - .14, .988], [b - .04, lerp(.962, .985, sq)], [b + .02 * h, f(.93)], [b + .12 * h, f(.89)], [b + .23 * h, f(.84)], [b + .36 * h, f(.775)], [b + .45 * h, f(.715)], [b + .53 * h, f(.64)]],
    belt: [[B + .1, b + .045 * (q.wedge ?? .8)], [cx - .4, b + .01], [cx + .7, b - .01], [F - .18, b - .05]], belt0: b, flare: [q.flare ?? .018, -.01, .085], track: W - q.tw / 2, tyreW: q.tw,
    arch: [{ x: axle, y: R + .008, rx, ry: rx }, { x: -axle, y: R + .008, rx, ry: rx }],
    // caderas: la chapa se abulta encima de las ruedas de atrás, y algo menos en las de delante
    extra: (x, y) => { const a = smooth(.50 + cy * .7, .68 + cy * .7, y) * smooth(b + .10, b - .05, y); if (!a) return 0; const r = (x + axle + .04) / .62, u = (x - axle) / .50; return a * hip * (Math.exp(-r * r) + .55 * Math.exp(-u * u)); },
    warp(x, y, t) { return t ** 2.5 * (smooth(.1, F - .24, x) * lerp(.40, .28, smooth(.55 + cy, .78 + cy, y)) * lerp(1, .55, sq) * (q.fr ?? 1) + smooth(.98 + cy, 1.2 + cy, y) * smooth(cx - .1, cx + .5, x) * .04 - smooth(-.7, B + .25, x) * lerp(.31, .18, smooth(.88 + cy, 1.2 + cy, y)) * lerp(1, .42, sq) * (q.rrd ?? 1)); },
    crown: (x, y) => (smooth(.66 + cy, .92 + cy, y) * (.045 + .02 * smooth(1.1 + cy, 1.35 + cy, y)) + smooth(1, F - .28, x) * smooth(.6 + cy, .8 + cy, y) * .02) * lerp(1.05, .62, sq),
    round: (x, y) => lerp(lerp(.12, .24, smooth(.28, .55, y)), .17, smooth(1 + cy, 1.25 + cy, y)) * lerp(1.0, .52, sq) * (q.soft ?? 1),
  }; o.width = widthOf(o); return o;
}

// ---------- contornos ----------
/** Redondea un contorno cerrado: lo reparte en pasos iguales y lo suaviza. `r`: radio aproximado de las esquinas. */
export function soften(pts, r = .02, step = .008) {
  let L = 0; const n0 = pts.length, seg = pts.map((p, i) => { const q = pts[(i + 1) % n0], l = Math.hypot(q[0] - p[0], q[1] - p[1]); L += l; return l; }), n = Math.max(12, Math.round(L / step)); let out = [], i = 0, acc = 0;
  for (let k = 0; k < n; k++) { const d = L * k / n; while (acc + seg[i] < d) acc += seg[i++]; const t = seg[i] ? (d - acc) / seg[i] : 0, a = pts[i], b = pts[(i + 1) % n0]; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); }
  for (let k = Math.round((r / step) ** 2 * .55); k > 0; k--) out = out.map((p, i) => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return out;
}
/** Recorta un polígono por la recta que pasa por a y b, quedándose con el lado izquierdo. */
export function clip(P, a, b) { const s = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), O = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = s(p), v = s(q); if (u >= 0) O.push(p); if ((u >= 0) !== (v >= 0)) { const t = u / (u - v); O.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return O; }

/** Lunas laterales: la banda entera y cada ventana, y dónde cae cada montante. */
export function sideGlass(q, top) {
  const { cx, cy, b, B, yr } = q, w = q.wedge ?? .8, H = q.tail, sill = x => b + .025 + (q.sillUp || 0) + (cx + .6 - x) * .030 * w + (q.kick || 0) * smooth(cx - .95, cx - 1.5, x);
  const rake = q.cab === 'recta' ? .075 : q.cab === 'clasica' ? .09 : .125, lift = q.dlo ?? .074, roof = x => Math.min(top(x) - lift, top(x + rake) - .052);
  const xf = cx + (q.cab === 'recta' ? .70 : q.cab === 'clasica' ? .66 : .605), xq = q.xq !== undefined ? cx + q.xq : H === 'hatch' ? B + q.tg + .235 : H === 'wagon' ? B + q.tg + .20 : H === 'box' ? B + q.tg + .17 : H === 'pickup' ? q.bedX + .19 : H === 'mid' ? cx - .86 : H === 'fast' ? cx - 1.18 : cx - 1.33;
  const back = q.lean ?? ({ hatch: .11, wagon: .07, box: .01, pickup: .015, sedan: .34, fast: .46, mid: .30 }[H]); // cuánto adelanta la esquina de arriba
  const T = [], N = 46; for (let i = 0; i <= N; i++) { const x = lerp(xf, xq + back, i / N); T.push([x, Math.max(sill(x) + .012, roof(x))]); }
  const band = [[xf, sill(xf)], ...T, [xq, sill(xq)]]; for (let i = 1; i < 8; i++) { const x = lerp(xq, xf, i / 8); band.push([x, sill(x)]); }
  const xb = cx + (q.doors === 5 ? -.255 : q.tail === 'pickup' ? -.42 : -.385), xk = q.doors === 5 ? Math.max(cx - 1.02, xq + (H === 'wagon' || H === 'box' ? .34 : .0)) : null, cut = [], pillar = q.pillar ?? .055, two = q.doors === 5 && H !== 'pickup' && xk - xq > .16;
  const slab = (x0, x1, l0 = 0, l1 = 0) => { let P = band; if (x1 !== null) P = clip(P, [x1, 0], [x1 - l1, 2]); if (x0 !== null) P = clip(P, [x0 - l0, 2], [x0, 0]); return P; }; // x0..x1, con inclinación
  cut.push(slab(xb + pillar / 2, null, .02)); if (q.doors === 5) { cut.push(slab(two ? xk + .022 : null, xb - pillar / 2, .05, .02)); if (two) cut.push(slab(null, xk - .022, 0, .05)); } else if (xb - xq > .25 && H !== 'pickup') cut.push(slab(null, xb - pillar / 2, 0, .02)); else if (H === 'pickup' && xb - xq > .14) cut.push(slab(null, xb - pillar / 2, 0, .02));
  return { band, cut, xf, xq, xb, xk: two ? xk : xq + back * .4, sill, roof };
}
