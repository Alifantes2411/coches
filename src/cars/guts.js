// Lo que hay debajo de la chapa: radiador, traviesas, motor y escape (se ven al soltarse piezas) y el piloto con casco.
import * as THREE from 'three';
import { meshField, smooth } from './body.js';
const PI = Math.PI;
const bx = (x, y, z, a, b, c, r) => { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r, w = Math.abs(z) - c + r; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const seg = (x, y, z, a, b, r0, r1 = r0) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r0 - (r1 - r0) * t; };
const geo = (f, b, c, e = .003) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };
const boxG = (a, b, c, x, y, z, rz = 0) => { const g = new THREE.BoxGeometry(a, b, c); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const tube = (p, r, n = 24, k = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), n, r, k);

/** Piezas ocultas de un modelo, en la forma [geometría, acabado]. x1: morro, x0: zaga. */
export function buildGuts(spec, B) {
  const L = [], nose = B.hit('front', .3, .48)[0] - .045, tail = B.hit('rear', .3, .50)[0], ax = spec.axle, fin = nose - .22, black = { color: '#0c0d0e', rough: .7 }, alu = { color: '#8d9196', rough: .42, metal: .85 }, steel = { color: '#3c3e41', rough: .55, metal: .6 }, rust = { color: '#4a2f20', rough: .9, metal: .2 }, foam = { color: '#1c1d1f', rough: .95 };
  // delante: absorbedor, traviesa, radiador con panal, condensador y ventilador
  const arc = (x, k, y, w) => [-1, -.66, -.33, 0, .33, .66, 1].map(t => [x - k * t * t, y, t * w]);
  L.push([tube(arc(nose - .115, .13, .465, .50), .036, 30, 8).scale(1, 1.35, 1).translate(0, -.163, 0), alu], [tube(arc(nose - .075, .14, .455, .46), .024, 26, 8), foam]);
  L.push([boxG(.034, .34, .66, fin, .50, 0), { color: '#33363a', rough: .6, metal: .6 }]); for (let i = 0; i < 26; i++) L.push([boxG(.040, .0045, .60, fin + .002, .345 + i * .0125, 0), i % 3 ? alu : steel]); for (const s of [-1, 1]) L.push([boxG(.052, .37, .045, fin, .50, s * .345), black], [tube([[nose - .13, .47, s * .47], [ax + .12, .44, s * .45]], .030, 4, 8), steel]);
  L.push([boxG(.05, .045, .80, fin + .02, .695, 0), steel], [tube([[fin - .02, .66, .30], [fin - .10, .70, .26], [ax + .10, .72, .12]], .019), black], [boxG(.03, .05, 1.0, fin + .02, .235, 0), black]);
  // vano: motor con tapa, colector, batería, vaso de expansión, torretas y cortafuegos
  const top = x => { const h = B.hit('top', x, .1); return (h ? h[1] : .8) - .075; }, ey = Math.min(top(ax + .02), top(ax + .28) + .02);
  L.push([geo((x, y, z) => smin(bx(x - ax - .06, y - ey + .20, z + .10, .19, .20, .30, .03), bx(x - ax - .02, y - ey + .03, z + .10, .15, .032, .25, .02), .02), [ax - .20, ey - .42, -.45, ax + .30, ey + .02, .25], .024), black]);
  for (let i = 0; i < 4; i++) L.push([tube([[ax + .14, ey - .03, -.28 + i * .11], [ax + .25, ey - .06, -.28 + i * .11], [ax + .27, ey - .17, -.28 + i * .11]], .017, 10, 8), alu]);
  L.push([boxG(.18, .17, .23, ax + .10, ey - .11, .42), { color: '#131416', rough: .45 }], [boxG(.17, .012, .22, ax + .10, ey - .018, .42), { color: '#7e1512', rough: .5 }], [geo((x, y, z) => bx(x - ax + .06, y - ey + .06, z - .58, .055, .07, .06, .03), [ax - .14, ey - .16, .50, ax + .02, ey + .04, .66], .014), { color: '#c9ccc4', rough: .35 }], [tube([[ax + .20, ey - .05, .20], [ax + .02, ey + .005, .24], [ax - .10, ey - .03, .10]], .030, 16, 9), black]);
  for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(.075, .085, .05, 18); c.translate(ax - .03, ey - .03, s * .56); L.push([c, steel]); } L.push([boxG(.012, .34, 1.20, ax - .24, .62, 0), { color: '#1a1b1d', rough: .85 }]);
  // detrás: traviesa, silencioso, tubo, eje torsional y faldón
  L.push([tube(arc(tail + .13, -.10, .47, .50), .036, 24, 8), steel]); { const c = new THREE.CapsuleGeometry(.075, .32, 6, 16); c.rotateX(PI / 2); c.scale(1, .8, 1); c.translate(tail + .34, .295, spec.exhaust[2] * .3); L.push([c, { color: '#6f6a64', rough: .5, metal: .7 }]); } L.push([tube([[-.5, .24, .05], [-1.0, .245, .06], [tail + .5, .275, spec.exhaust[2] * .3]], .022), rust], [geo((x, y, z) => { // faldón de chapa pintada, curvo, con nervios estampados y huecos
    const c = tail + .20 + .16 * z * z, u = Math.abs(z), rib = Math.max(0, 1 - Math.abs(Math.abs(y - .53) - .055) / .018) * .010 * (u < .46 ? 1 : 0), dip = (u > .16 && u < .40 && Math.abs(y - .53) < .036) ? .012 : 0;
    return Math.max(Math.abs(x - c - dip + rib) - .007, Math.abs(y - .52) - .125, u - .60); }, [tail + .15, .38, -.62, tail + .30, .66, .62], .011), { color: '#fff', paint: 1 }], [boxG(.03, .04, .22, tail + .20, .60, 0), black]);
  for (const s of [-1, 1]) L.push([tube([[tail + .14, .47, s * .44], [tail + .30, .46, s * .43]], .034, 3, 8), steel], [boxG(.06, .10, .16, tail + .22, .50, s * .50), black]);
  return L;
}
/** Siempre a la vista bajo el coche: silencioso y eje trasero. */
export function buildUnder(spec, B) { const tail = B.hit('rear', .3, .50)[0], a = -spec.axle, W = spec.track - .10; const L = [[tube([[a + .30, .30, -W], [a + .28, .27, 0], [a + .30, .30, W]], .034, 12, 8), { color: '#232528', rough: .7, metal: .3 }]]; for (const s of [-1, 1]) L.push([tube([[a + .34, .30, s * (W - .04)], [a, .285, s * W]], .028, 6, 8), { color: '#232528', rough: .7, metal: .3 }]); const c = new THREE.CapsuleGeometry(.070, .30, 5, 14); c.rotateX(PI / 2); c.scale(1, .75, 1); c.translate(tail + .33, .255, spec.exhaust[2] * .35); L.push([c, { color: '#7a746c', rough: .45, metal: .75 }]); return L; }

// ---------- piloto ----------
const SUITS = { c3: ['#b9151b', '#e9ebed'], p206: ['#1b1d21', '#d8a10c'], fiesta: ['#15448f', '#f2f3f4'], ibiza: ['#2a2c30', '#f1c40a'], clio: ['#0d2f63', '#f0c514'], corsa: ['#c8ccd0', '#1a1b1d'], polo: ['#11593a', '#e8eaec'], punto: ['#d1560f', '#17181a'] };
/** Piloto sentado al volante: mono, arnés, guantes y casco integral. `hub`: centro del volante. */
export function buildDriver(spec, hub) {
  const [ex, ey, ez] = spec.eye, [suit, trim] = SUITS[spec.id] || SUITS.c3, hx = ex - .085, hy = ey + .005, sy = ey - .25, sx = ex - .15, L = [], cl = { color: suit, rough: .82 }, dk = { color: '#0b0c0e', rough: .55 };
  const torso = (x, y, z) => { const w = z - ez; let d = smin(Math.hypot((x - sx + (sy - y) * .22) / .115, (y - sy + .20) / .30, w / .19) * .12 - .12, seg(x, y, w, [sx + .01, sy + .01, -.165], [sx + .01, sy + .01, .165], .062), .07); return smin(d, seg(x, y, w, [sx + .02, sy, 0], [sx + .05, sy + .10, 0], .055), .04); };
  L.push([geo(torso, [sx - .25, sy - .52, ez - .26, sx + .20, sy + .16, ez + .26], .024), cl]);
  for (const s of [-1, 1]) { const S = [sx + .02, sy + .005, ez + s * .185], H = [hub[0] - .035, hub[1] + .055, hub[2] + s * .172], E = [(S[0] + H[0]) / 2 - .01, Math.min(S[1], H[1]) - .115, ez + s * .265]; L.push([geo((x, y, z) => smin(seg(x, y, z, S, E, .054, .043), seg(x, y, z, E, H, .043, .032), .02), [Math.min(S[0], E[0]) - .07, E[1] - .06, Math.min(S[2], E[2], H[2]) - .07, H[0] + .05, Math.max(S[1], H[1]) + .07, Math.max(S[2], E[2], H[2]) + .07], .021), cl], [geo((x, y, z) => bx(x - H[0], y - H[1], z - H[2], .036, .045, .030, .024), [H[0] - .05, H[1] - .06, H[2] - .05, H[0] + .05, H[1] + .06, H[2] + .05], .016), { color: trim, rough: .7 }]);
    const h = []; for (let i = 0; i <= 10; i++) { const t = i / 10, y = sy + .045 - t * .40; let x = sx + .3; for (let k = 0; k < 60 && torso(x, y, ez + s * (.085 - .03 * t)) > .004; k++) x -= .006; h.push([x + .004, y, ez + s * (.085 - .03 * t)]); } L.push([tube(h, .020, 20, 6).toNonIndexed(), { color: '#a8171b', rough: .75 }]); }
  // casco: calota, mentonera, visera ahumada y franja
  const helm = (x, y, z, g = 0) => { const q = Math.hypot((x - .004) / .137, (y - .012) / .134, z / .118) * .127 - .127, c = bx(x - .062, y + .068, z, .078, .044, .078, .040); return Math.max(smin(q, c, .05), -.105 - y) - g; }, slot = (x, y, z) => Math.max(bx(x - .11, y - .014, z, .075, .040, .125, .020));
  const T = g => g.translate(hx, hy + .02, ez), b = [-.16, -.13, -.15, .18, .17, .15];
  L.push([T(geo((x, y, z) => Math.max(helm(x, y, z), -slot(x, y, z)), b, .0125, .002)), { color: trim, rough: .09 }], [T(geo((x, y, z) => Math.max(helm(x, y, z, -.0045), slot(x, y, z)), b, .0125, .002)), { color: '#07080a', rough: .05 }], [T(geo((x, y, z) => Math.max(helm(x, y, z, .0022), Math.abs(z) - .020 - .05 * smooth(.05, -.12, x), -y + .055), b, .0125, .002)), { color: suit, rough: .09 }]); void dk; return L;
}
