// Paisajes de Aragón: los Mallos de Riglos con su pueblo, el Gállego y los buitres, y Alcañiz con su castillo, los campos y los olivares.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { made, WALL, seaMat } from './ground.js';
import { canvasTex, rng } from './textures.js';
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// el Gállego, al pie de la carretera: puntos, orilla y altura del agua
export const RIVER = { path: [[1500, 700], [900, 860], [560, 850], [250, 800], [-60, 850], [-380, 830], [-700, 740], [-1050, 560], [-1900, 420]], half: 17, level: -46 };
const away = (P, x, z) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return m; };
const CASTLE = [930, 430]; // cerro Pui Pinos, traído a la vista de la recta
/** Relieve propio de cada lugar, que se suma al del terreno. */
export const RELIEF = {
  riglos: (x, z) => 118 * ss(-55, -330, z) * (1 - .35 * ss(500, 1100, Math.abs(x - 40))) + 160 * ss(-420, -1500, z),
  alcaniz: (x, z) => { const d = Math.hypot((x - CASTLE[0]) / 1.25, z - CASTLE[1]); return 72 * ss(250, 50, d); },
};
/** Cauce: baja el terreno hasta el lecho cerca del río. */
export const carve = (x, z, land) => { const d = away(RIVER.path, x, z), k = 1 - ss(RIVER.half - 2, RIVER.half + 46, d); return land + (RIVER.level - 2.5 - land) * k; };
/** Zonas sin árboles: [x, z, radio]. */
export const KEEP = { riglos: [[60, -120, 150], [-60, -330, 130], [120, -340, 140], [300, -350, 130], [-240, -350, 130]], alcaniz: [[CASTLE[0], CASTLE[1], 190]] };
/** Casas del pueblo: [x, z, giro, tamaño, altura]. */
export function town(kind) {
  const R = rng(77), L = [], free = (x, z, d) => L.every(q => Math.hypot(q[0] - x, q[1] - z) > d);
  if (kind === 'riglos') for (let n = 0; n < 900 && L.length < 74; n++) { const x = 70 + (R() + R() - 1) * 105, z = -46 - Math.pow(R(), .9) * 112, s = 7 + R() * 4.5; if (Math.hypot(x - 96, z + 128) < 24 || !free(x, z, 9.6)) continue; L.push([x, z, (R() - .5) * .9 + (R() < .4 ? 1.57 : 0), s, .62 + R() * .35]); }
  else for (let n = 0; n < 3000 && L.length < 190; n++) { const a = R() * 6.283, r = 84 + Math.pow(R(), .7) * 132, x = CASTLE[0] + Math.cos(a) * r * 1.25, z = CASTLE[1] + Math.sin(a) * r, s = 8 + R() * 6; if (z > CASTLE[1] + 60 && R() < .6 || !free(x, z, 11)) continue; L.push([x, z, a + (R() - .5) * .5, s, .7 + R() * .6]); }
  return L;
}
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }, cone = (r, h, x, y, z, n = 4) => { const g = new THREE.ConeGeometry(r, h, n); if (n === 4) g.rotateY(Math.PI / 4); g.translate(x, y, z); return g; }, join = L => mergeGeometries(L.map(g => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
/** Sillares dorados con ventanas: la piedra de los edificios de Teruel y Huesca. */
export const ashlar = () => made('sillar', `${WALL} vec3 c, n; smp(tA, tAN, p / 5., n2(p * .2), c, n); vec2 q = p * vec2(.9, 1.7); q.x += mod(floor(q.y), 2.) * .5; vec2 e = abs(fract(q) - .5); float j = A.y < .6 ? smoothstep(.5, .46, max(e.x, e.y)) : 1.; float l = dot(c, vec3(.33)); col = mix(vec3(.50, .36, .20), vec3(.62, .47, .29), h2(floor(q))) * (.62 + 1.5 * l) * mix(.7, 1., j) * (.85 + .25 * n2(p * .12)); nh = n * .6; rgh = .92;`, { tA: 'roca', tAN: 'rocaN' }, { wet: [.3, .7, 0] });
const tiles = () => new THREE.MeshStandardMaterial({ color: '#8a4a30', roughness: .9 }), dark = () => new THREE.MeshStandardMaterial({ color: '#15120f', roughness: .7 });

/** Una torre de conglomerado: paredes a plomo con canales verticales, repisas y cabeza redonda. */
function mallo(o, fb, base) {
  const { x, z, r, h, k = 1, sx = 1, seed: q } = o, A = 84, H = 64, P = [], C = [], I = [];
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const t = Math.pow(j / H, .9), a = (i % A) / A * 6.28318, c = Math.cos(a), s = Math.sin(a), top = .62 + .16 * fb(q, 3, 2), dome = t > top ? Math.sqrt(Math.max(0, 1 - ((t - top) / (1 - top)) ** 2.1)) : 1, foot = 1 + .55 * Math.pow(1 - t, 4);
    const big = fb(c * 1.5 + q, s * 1.5 + q * 1.7 + t * .8, 3) - .5, rib = -Math.abs(fb(c * 4.2 + q * 3, s * 4.2 + t * .5, 3) - .5) * 2.2 + .22, lay = fb(t * h * .055 + q, c * .8 + s * .5, 3) - .5, w = r * foot * (dome * (1 + .72 * big + .42 * rib) + .07 * lay * Math.min(1, dome * 3));
    P.push(x + c * w * sx + (t - .5) * r * (o.lean || 0), base - 22 + t * (h + 22) + (dome < 1 ? big * 9 * dome : 0), z + s * w * k); const ao = .50 + .62 * Math.max(-.2, Math.min(.85, rib * 2.4 + .42)); C.push(ao, ao, ao);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); { const n = g.attributes.normal; for (let j = 0; j <= H; j++) { const a = j * (A + 1), b = a + A, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } } return g;
}
const MALLOS = [ // de oeste a este; los nombres son los de las peñas
  { x: -395, z: -375, r: 52, h: 150, seed: 1.3, sx: 1.3 }, { x: -300, z: -350, r: 46, h: 205, seed: 4.1, lean: .1 }, { x: -222, z: -385, r: 58, h: 240, seed: 7.7 }, // Colorado, Herrera y Macilento
  { x: -136, z: -345, r: 44, h: 262, seed: 2.6, lean: -.15 }, { x: -70, z: -392, r: 60, h: 288, seed: 9.2, sx: 1.2 }, // Cuchillo y Visera
  { x: 22, z: -352, r: 50, h: 282, seed: 5.4 }, { x: 84, z: -332, r: 36, h: 246, seed: 11.8, lean: .12 }, { x: 60, z: -300, r: 17, h: 150, seed: 3.3 }, // Firé y su punta
  { x: 178, z: -330, r: 56, h: 272, seed: 6.9, sx: 1.15 }, { x: 152, z: -272, r: 13, h: 118, seed: 8.8, lean: .5 }, // Pisón y el Puro
  { x: 268, z: -372, r: 52, h: 226, seed: 13.1 }, { x: 345, z: -392, r: 58, h: 188, seed: 15.4, sx: 1.3 }, { x: 440, z: -420, r: 60, h: 140, seed: 17.2, sx: 1.5 },
  { x: 740, z: -520, r: 70, h: 190, seed: 21.5, sx: 1.4 }, { x: 860, z: -560, r: 60, h: 160, seed: 23.9 }, { x: -640, z: -560, r: 64, h: 150, seed: 27.3, sx: 1.4 }, // Agüero, a lo lejos
];
function riglos({ G, height, fb, upd, sunny, haze }) {
  const rock = made('mallo', `${WALL} vec3 c, n, c2, m2; smp(tA, tAN, p / 26., n2(p * .03), c, n); smp(tA, tAN, p / 6.5, n2(p * .11 + 4.), c2, m2); float l = dot(c, vec3(.33)) * .6 + dot(c2, vec3(.33)) * .4, y = vW.y + 7. * n2(vW.xz * .012), bed = n2(vec2(y * .16, 3.)) * .6 + n2(vec2(y * .55, 9.)) * .4;
    col = mix(vec3(.55, .245, .125), vec3(.63, .315, .17), smoothstep(.3, .7, bed) * .8); col = mix(col, vec3(.64, .45, .30), .5 * smoothstep(.62, .85, n2(p * .022 + 30.))); col *= .45 + 2.1 * l; float hz = smoothstep(.06, .0, abs(fract(y / 13.) - .5) - .02 * n2(p * .1)); col *= 1. - .10 * hz; col *= .80 + .42 * n2(vec2(p.x * .045, p.y * .006 + 7.));
    float st = smoothstep(.60, .86, n2(vec2(p.x * .13, p.y * .008)) * .62 + n2(vec2(p.x * .52, p.y * .02)) * .38); col *= mix(vec3(1.), vec3(.40, .36, .37), st * .95); // chorreras negras de agua y líquenes
    float up = smoothstep(.45, .8, normalize(vWN).y + (n2(vW.xz * .09) - .5) * .5); col = mix(col, vec3(.13, .145, .055) * (.7 + .6 * n2(vW.xz * .5)), up * .8); nh = n * 1.5 + m2 * .7; rgh = .95;`, { tA: 'roca', tAN: 'rocaN' }, { vertexColors: true, wet: [.3, .7, 0] });
  const m = new THREE.Mesh(mergeGeometries(MALLOS.map(o => mallo(o, fb, height(o.x, o.z)))), rock); G.add(m);
  // iglesia de la Virgen del Mallo: nave, ábside y espadaña de piedra
  { const x = 96, z = -128, y = height(x, z) - 1.5, st = [box(20, 9.5, 9, x, y + 4.75, z), box(5.4, 19, 5.4, x - 9, y + 9.5, z - 1.5)], ap = new THREE.CylinderGeometry(4.2, 4.2, 8, 14); ap.translate(x + 10, y + 4, z); st.push(ap); const rf = new THREE.CylinderGeometry(0, 6.4, 3, 4, 1); rf.rotateY(Math.PI / 4); rf.scale(2.3, 1, 1.02); rf.translate(x, y + 11, z); const L = [rf, cone(4.4, 2.8, x - 9, y + 20.4, z - 1.5), cone(4.6, 2, x + 10, y + 9, z, 14)], w = []; for (const a of [-1, 1]) w.push(box(1.3, 2.8, 5.6, x - 9 + a * 1.2, y + 16, z - 1.5), box(5.6, 2.8, 1.3, x - 9, y + 16, z - 1.5 + a * 1.2)); for (let i = 0; i < 3; i++) w.push(box(.8, 2.4, 9.15, x - 3 + i * 4.5, y + 6, z)); for (const [g, q] of [[st, ashlar()], [L, tiles()], [w, dark()]]) { const o = new THREE.Mesh(join(g), q); o.castShadow = o.receiveShadow = true; G.add(o); } }
  // río
  { const Q = [], c = new THREE.CatmullRomCurve3(RIVER.path.map(p => new THREE.Vector3(p[0], 0, p[1]))).getSpacedPoints(140), P = [], I = [], N = []; c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l; for (const s of [-1, 1]) { P.push(p.x + nx * s * 44, RIVER.level, p.z + nz * s * 44); N.push(0, 1, 0); } if (i) { const q = i * 2; I.push(q - 2, q, q - 1, q - 1, q, q + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const w = seaMat(sunny); w.color.set('#0d4a47'); w.side = THREE.DoubleSide; G.add(new THREE.Mesh(g, w)); }
  // Pirineo nevado cerrando el norte
  { const P = [], C = [], I = [], n = 260, sn = new THREE.Color('#cfd8e2'), rk = new THREE.Color('#5c6a7c'), hz = haze.clone ? haze.clone() : new THREE.Color(haze); for (let i = 0; i <= n; i++) { const u = i / n, x = -5200 + u * 10400, z = -3700 - 900 * Math.sin(u * 3.14), top = 420 + 760 * Math.pow(fb(u * 9 + 3, 2, 5), 1.15) * (1.15 - .4 * Math.abs(u - .5)) + 130 * fb(u * 60, 7, 3); for (let j = 0; j <= 10; j++) { const v = j / 10, y = -150 + (top + 150) * v, f = fb(u * 46 + v * 2.5, v * 5, 4), s = ss(.56, .84, v + (f - .5) * .8); P.push(x + (f - .5) * 90 * (1 - v), y, z); const c = rk.clone().lerp(sn, s).multiplyScalar(.50 + .42 * fb(u * 90 - v * 4, v * 7 + 3, 3)).lerp(hz, .42 + .4 * (1 - v)); C.push(c.r, c.g, c.b); } } for (let i = 0; i < n; i++) for (let j = 0; j < 10; j++) { const a = i * 11 + j; I.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); o.frustumCulled = false; G.add(o); }
  // buitres leonados planeando en círculos frente a las paredes
  { const g = new THREE.BufferGeometry(), v = [0, 0, .45, 0, 0, -.35, 1.25, .16, -.05, 1.25, .16, -.05, 0, 0, -.35, 1.15, .14, -.38, 1.25, .16, -.05, 1.15, .14, -.38, 2.45, .1, -.45, 0, .02, -.3, .16, .02, -.75, -.16, .02, -.75]; const V = [...v]; for (let i = 0; i < 27; i += 9) for (const k of [0, 2, 1]) V.push(-v[i + k * 3], v[i + k * 3 + 1], v[i + k * 3 + 2]); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); const n = 14, o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#2b2118', roughness: .9, side: THREE.DoubleSide }), n), D = new THREE.Object3D(), R = rng(5), W = Array.from({ length: n }, () => [-160 + R() * 420, -230 + R() * 170, 130 + R() * 170, 38 + R() * 70, R() * 6.28, .09 + R() * .06]); o.frustumCulled = false; G.add(o); D.rotation.order = 'YXZ'; upd.push(() => { const t = performance.now() * .001; W.forEach(([x, z, y, r, f, w], i) => { const a = f + t * w; D.position.set(x + Math.cos(a) * r, y + Math.sin(t * .13 + f) * 9, z + Math.sin(a) * r); D.rotation.set(0, -a, -.35); D.scale.setScalar(1.15); D.updateMatrix(); o.setMatrixAt(i, D.matrix); }); o.instanceMatrix.needsUpdate = true; }); }
}
function alcaniz({ G, height }) {
  const [x, z] = CASTLE, y = height(x, z) + 5, st = [], rf = [], dk = [], tower = (a, b, w, h, roof = 5) => { st.push(box(w, h, w, a, y + h / 2, b)); rf.push(cone(w * .76, roof, a, y + h + roof / 2, b)); for (const f of [-1, 1]) dk.push(box(1.1, 2.2, w + .15, a + f * w * .22, y + h - 4, b), box(w + .15, 2.2, 1.1, a, y + h - 4, b + f * w * .22)); };
  // castillo de los Calatravos: el palacio con sus dos torres, el patio y la torre del homenaje
  st.push(box(58, 19, 15, x, y + 9.5, z - 22), box(12, 15, 40, x - 23, y + 7.5, z + 4), box(12, 13, 40, x + 23, y + 6.5, z + 4)); for (const [w, d, a, b] of [[60, 16, x, z - 22], [13, 41, x - 23, z + 4], [13, 41, x + 23, z + 4]]) { const r = new THREE.CylinderGeometry(0, .72, 1, 4, 1); r.rotateY(Math.PI / 4); r.scale(w, 4.5, d); r.translate(a, y + (d > 20 ? (a < x ? 17 : 15) : 21), b); rf.push(r); }
  tower(x - 31, z - 25, 10, 27); tower(x + 31, z - 25, 10, 27); tower(x + 3, z + 20, 13, 31, 1.2); for (let i = 0; i < 9; i++) for (const f of [5, 12]) dk.push(box(1.5, f > 6 ? 2.6 : 1.8, 15.2, x - 22 + i * 5.5, y + f + 1, z - 22)); for (let i = 0; i < 14; i++) dk.push(box(1.6, 1.8, 1.0, x - 27 + i * 4.1, y + 17.4, z - 29.4));
  { const n = 26; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283, q = [x + Math.cos(a) * 52, z + Math.sin(a) * 42], e = [x + Math.cos(b) * 52, z + Math.sin(b) * 42], l = Math.hypot(e[0] - q[0], e[1] - q[1]), g = new THREE.BoxGeometry(l + .6, 24, 1.8); g.rotateY(-Math.atan2(e[1] - q[1], e[0] - q[0])); g.translate((q[0] + e[0]) / 2, y - 8, (q[1] + e[1]) / 2); st.push(g); } } // muralla
  // colegiata de Santa María: mole barroca con cuatro torres y cúpula
  { const cx = x - 104, cz = z - 34, cy = height(cx, cz) - 1; st.push(box(46, 27, 28, cx, cy + 13.5, cz)); const r = new THREE.CylinderGeometry(0, .72, 1, 4, 1); r.rotateY(Math.PI / 4); r.scale(47, 7, 29); r.translate(cx, cy + 30.5, cz); rf.push(r); for (const [a, b, h] of [[-23, -14, 44], [23, -14, 38], [-23, 14, 38], [23, 14, 38]]) { st.push(box(8, h, 8, cx + a, cy + h / 2, cz + b)); rf.push(cone(6, 7, cx + a, cy + h + 3.5, cz + b)); for (const f of [-1, 1]) dk.push(box(2, 4, 8.2, cx + a, cy + h - 5, cz + b), box(8.2, 4, 2, cx + a, cy + h - 5, cz + b)); } const d = new THREE.SphereGeometry(8, 20, 10, 0, 6.3, 0, 1.57); d.translate(cx, cy + 33, cz); rf.push(d); for (let i = 0; i < 6; i++) dk.push(box(2, 5, 28.2, cx - 17 + i * 6.8, cy + 17, cz)); }
  for (const [g, m] of [[st, ashlar()], [rf, tiles()], [dk, dark()]]) G.add(new THREE.Mesh(join(g), m));
}
export const landmarks = { riglos, alcaniz };
/** Olivares y almendros en hileras: [x, z] de cada pie. `ok(x, z)` dice si hay sitio. */
export function groves([x0, x1, z0, z1], n, ok, T) { const R = rng(31), L = []; for (let g = 0; g < n; g++) { let cx = x0 + R() * (x1 - x0), cz = z0 + R() * (z1 - z0); if (g % 3) { const i = R() * T.N | 0, l = (R() < .5 ? -1 : 1) * (52 + R() * 30); cx = T.x[i] - T.tz[i] * l; cz = T.z[i] + T.tx[i] * l; } const a = R() * 3.14, c = Math.cos(a), s = Math.sin(a), w = 5 + R() * 9 | 0, h = 4 + R() * 6 | 0; for (let i = -w; i <= w; i++) for (let j = -h; j <= h; j++) { const x = cx + (i * c - j * s) * 7.6 + R() * .9, z = cz + (i * s + j * c) * 7.6 + R() * .9; if (R() > .05 && ok(x, z)) L.push([x, z]); } } return L; }
/** Color de las parcelas: barbecho ocre, rastrojo y cereal verde. */
const FIELDS = [[1.02, .86, .74], [.92, .78, .68], [1.16, 1.10, .92], [.76, .90, .76], [.98, .84, .72], [.84, .76, .68]];
export function field(x, z, hash) { const u = x * .94 + z * .34, v = z * .94 - x * .34, j = Math.floor(v / 78), w = 90 + 70 * hash(j, 3), i = Math.floor(u / w + hash(j, 9)); return FIELDS[hash(i, j) * FIELDS.length | 0]; }
/** Bandera de Aragón: cuatro barras rojas sobre oro. */
export const senyera = v => Math.floor(Math.min(.9999, v) * 9) % 2 ? '#b3121a' : '#f2b705';
