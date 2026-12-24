// Lo que hay debajo de la chapa: radiador, traviesas, motor y escape (se ven al soltarse piezas).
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
export function buildUnder(spec, B) { const up = spec.lift || 0, tail = B.hit('rear', .3, .50)[0], a = -spec.axle, W = spec.track - .10; const L = [[tube([[a + .30, .30, -W], [a + .28, .27, 0], [a + .30, .30, W]], .034, 12, 8), { color: '#232528', rough: .7, metal: .3 }]]; for (const s of [-1, 1]) L.push([tube([[a + .34, .30, s * (W - .04)], [a, .285, s * W]], .028, 6, 8), { color: '#232528', rough: .7, metal: .3 }]); if (!spec.ev) { const c = new THREE.CapsuleGeometry(.070, .30, 5, 14); c.rotateX(PI / 2); c.scale(1, .75, 1); c.translate(tail + .33, .255, spec.exhaust[2] * .35); L.push([c, { color: '#7a746c', rough: .45, metal: .75 }]); } if (up) for (const [g] of L) g.translate(0, up, 0); return L; }
