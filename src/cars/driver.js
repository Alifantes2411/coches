// Piloto sentado: mono, arnés, guantes y casco integral. Una sola malla con huesos: los brazos siguen al volante, la mano derecha va a la palanca al cambiar y la cabeza mira hacia la curva.
import * as THREE from 'three';
import { meshField, smooth } from './body.js';
import { pack } from './paint.js';
const SUITS = { c3: ['#b9151b', '#20242a'], p206: ['#1b1d21', '#d8a10c'], fiesta: ['#15448f', '#f2f3f4'], ibiza: ['#2a2c30', '#f1c40a'], clio: ['#0d2f63', '#f0c514'], corsa: ['#c8ccd0', '#1a1b1d'], polo: ['#11593a', '#e8eaec'], punto: ['#d1560f', '#17181a'], delta: ['#e9ebed', '#0d2f63'], mini: ['#1b1d21', '#c8ccd0'] };
// huesos, en el orden en que van en la malla: desde dentro del coche solo se dibujan los seis primeros grupos
const LEGS = 0, ARM = { '-1': 1, 1: 4 }, TORSO = 7, HEAD = 8, BONES = 9, RIM = .180, GRIP = .40; // GRIP: ángulo de las manos sobre la horizontal del volante (rad)
const bx = (x, y, z, a, b, c, r) => { const u = Math.abs(x) - a + r, v = Math.abs(y) - b + r, w = Math.abs(z) - c + r; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(Math.max(u, v, w), 0) - r; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const seg = (x, y, z, a, b, r0, r1 = r0) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r0 - (r1 - r0) * t; };
const geo = (f, b, c, e = .003) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };
const tube = (p, r, n = 24, k = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), n, r, k);

/** Medidas de la postura en un modelo. `col`: matriz del volante recto; `lever`: pomo del cambio. */
function posture(spec, col, lever) {
  const [ex, ey, ez] = spec.eye, sx = ex - .125, sy = ey - .245; return { ex, ey, ez, sx, sy, col, lever, head: [ex - .085, ey + .025, ez], neck: [sx + .03, sy + .06, ez], hip: [sx + .06, sy - .50, ez] };
}
const shoulder = (Q, s) => new THREE.Vector3(Q.sx + .02, Q.sy + .005, Q.ez + s * .185);
/** Malla del piloto: geometría con huesos y largo de brazo y antebrazo. */
export function driverTemplate(spec, col, lever) {
  const Q = posture(spec, col, lever), { sx, sy, ez } = Q, [suit, trim] = spec.suit || SUITS[spec.id] || SUITS.c3, L = [], cl = { color: suit, rough: .84 }, tr = { color: trim, rough: .8 }, add = (bone, g, o) => L.push([g, { ...o, part: bone }]);
  const reach = Math.max(...[-1, 1].map(s => wrist(new THREE.Vector3(), rimPose(new THREE.Matrix4(), Q, 0, s)).distanceTo(shoulder(Q, s)))), A = Math.max(.27, reach * .56), F = Math.max(.245, reach * .51);
  // tronco con pliegues de tela, cuello y arnés
  const wrinkle = (x, y, z, k = 1) => .0028 * k * (Math.sin(y * 78 + z * 31 + x * 20) * Math.sin(z * 46 - y * 23) + .5 * Math.sin(y * 150 + x * 70));
  const torso = (x, y, z) => { const w = z - ez; let d = smin(Math.hypot((x - sx + (sy - y) * .22) / .115, (y - sy + .20) / .32, w / .19) * .12 - .12, seg(x, y, w, [sx + .01, sy + .01, -.165], [sx + .01, sy + .01, .165], .062), .07); d = smin(d, seg(x, y, w, [sx + .02, sy, 0], [sx + .05, sy + .10, 0], .055), .04); return d; };
  add(TORSO, geo((x, y, z) => torso(x, y, z) + wrinkle(x, y, z), [sx - .25, sy - .56, ez - .26, sx + .20, sy + .16, ez + .26], .0185), cl);
  for (const s of [-1, 1]) { const h = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = sy + .045 - t * .42, z = ez + s * (.085 - .045 * t); let x = sx + .3; for (let k = 0; k < 60 && torso(x, y, z) > .004; k++) x -= .006; h.push([x + .004, y, z]); } const g = tube(h, .020, 24, 6); add(TORSO, g, { color: '#a8171b', rough: .75 }); }
  { let x = sx + .3; const y = sy - .38; for (let k = 0; k < 60 && torso(x, y, ez) > .004; k++) x -= .006; add(TORSO, geo((a, b, c) => bx(a - x - .012, b - y, c - ez, .014, .034, .034, .010), [x - .02, y - .05, ez - .05, x + .04, y + .05, ez + .05], .011), { color: '#9a9da1', rough: .3, metal: .9 }); }
  // piernas hasta los pedales
  for (const s of [-1, 1]) { const H = [sx + .04, sy - .50, ez + s * .095], K = [sx + .46, sy - .385, ez + s * .135], P = [sx + .80, sy - .66, ez + s * .070]; add(LEGS, geo((x, y, z) => smin(seg(x, y, z, H, K, .082, .060), seg(x, y, z, K, P, .057, .042), .03) + wrinkle(x, y, z, 1.2), [H[0] - .10, P[1] - .06, Math.min(H[2], K[2], P[2]) - .09, P[0] + .06, K[1] + .09, Math.max(H[2], K[2], P[2]) + .09], .022), cl); add(LEGS, geo((x, y, z) => bx(x - P[0] - .045, y - P[1] + .005, z - P[2], .085, .042, .042, .032), [P[0] - .06, P[1] - .06, P[2] - .06, P[0] + .15, P[1] + .06, P[2] + .06], .016), { color: '#101113', rough: .6 }); }
  // brazos: cada tramo en su propio eje, con el hombro o el codo en el origen
  for (const s of [-1, 1]) { const k = ARM[s], fold = (x, y, z, c, w) => { const a = Math.atan2(z, y); return .0032 * Math.sin(x * 120 + Math.sin(a * 2 + s) * 2.2) * Math.exp(-(((x - c) / w) ** 2)); };
    add(k, geo((x, y, z) => seg(x, y, z, [0, 0, 0], [A, 0, 0], .058, .046) + fold(x, y, z, A, .10), [-.07, -.07, -.07, A + .06, .07, .07], .0125), cl);
    add(k + 1, geo((x, y, z) => seg(x, y, z, [0, 0, 0], [F - .028, 0, 0], .047, .035) + fold(x, y, z, 0, .09), [-.06, -.06, -.06, F + .02, .06, .06], .0115), cl);
    add(k + 1, geo((x, y, z) => Math.max(Math.abs(Math.hypot(y, z) - .036) - .0045, Math.abs(x - F + .030) - .016), [F - .06, -.05, -.05, F, .05, .05], .009), tr);
    add(k + 2, glove(s), { color: trim === '#17181a' || trim === '#1a1b1d' ? '#2a2c30' : '#141518', rough: .72 }); add(k + 2, geo((x, y, z) => gloveBack(s, x, y, z), box3(s), .0065), { ...tr, rough: .6 }); }
  // casco: calota, mentonera, visera ahumada, junta y franja
  const helm = (x, y, z, g = 0) => { const q = Math.hypot((x - .004) / .139, (y - .012) / .135, z / .119) * .128 - .128, c = bx(x - .064, y + .068, z, .078, .044, .078, .040); return Math.max(smin(q, c, .05), -.105 - y) - g; }, slot = (x, y, z) => Math.max(bx(x - .11, y - .014, z, .075, .040, .125, .020));
  const H = Q.head, T = g => g.translate(...H), b = [-.16, -.13, -.15, .18, .17, .15];
  add(HEAD, T(geo((x, y, z) => smax(helm(x, y, z), -slot(x, y, z), .006), b, .0092, .002)), { color: trim, rough: .09 }); add(HEAD, T(geo((x, y, z) => Math.max(helm(x, y, z, -.0045), slot(x, y, z)), b, .0105, .002)), { color: '#07080a', rough: .05 });
  add(HEAD, T(geo((x, y, z) => Math.max(helm(x, y, z, .0022), Math.abs(z) - .020 - .05 * smooth(.05, -.12, x), -y + .055), b, .0105, .002)), { color: suit, rough: .09 }); for (const s of [-1, 1]) add(HEAD, T(geo((x, y, z) => Math.max(Math.hypot(x - .035, y - .018) - .017, Math.abs(z - s * .117) - .008), [0, -.02, s * .117 - .02, .07, .06, s * .117 + .02], .007)), { color: '#1b1c1e', rough: .4 });
  const K = pack(L), n = K.geo.attributes.position.count, I = new Uint8Array(n * 4), W = new Uint8Array(n * 4); for (const k in K.range) { const [i, c] = K.range[k]; for (let q = i; q < i + c; q++) { I[q * 4] = +k; W[q * 4] = 255; } }
  K.geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); K.geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); K.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(sx + .3, sy - .1, ez), 1.1);
  const inside = new THREE.BufferGeometry(); for (const k in K.geo.attributes) inside.setAttribute(k, K.geo.attributes[k]); inside.setDrawRange(0, K.range[TORSO][0]); inside.boundingSphere = K.geo.boundingSphere;
  return { geo: K.geo, inside, Q, A, F };
}
// guante cerrado sobre el aro, en el plano del volante: dedos que rodean el aro por fuera, pulgar por dentro y dorso hacia el piloto
const at = s => s > 0 ? GRIP : Math.PI - GRIP, box3 = s => { const a = at(s), x = Math.cos(a) * RIM, y = Math.sin(a) * RIM; return [x - .085, y - .085, -.05, x + .085, y + .085, .105]; };
function frame(s, x, y, z) { const a = at(s), c = Math.cos(a), k = Math.sin(a); return [x * c + y * k - RIM, (-x * k + y * c) * s, z]; } // fuera, arriba, hacia el piloto
function gloveF(s, x, y, z) {
  const [r, t, n] = frame(s, x, y, z), d = Math.hypot(r, n), knuckle = .0032 * Math.cos((t + .004) / .0205 * Math.PI * 2) * smooth(.028, -.02, n); // aro y dedos
  let f = smax(d - .0315 - knuckle + .004 * smooth(.02, .045, Math.abs(t)), Math.abs(t) - .043, .014); f = smax(f, -(Math.hypot(r + .034, n + .002) - .015), .008);
  const palm = seg(r, t, n, [.010, -.004, .020], [.030, -.022, .066], .030, .027), thumb = Math.min(seg(r, t, n, [.004, .012, .036], [-.014, .050, .026], .0135, .012), seg(r, t, n, [-.014, .050, .026], [-.020, .066, .012], .012, .010));
  return Math.min(smin(smin(f, palm, .022), thumb, .012), 9);
}
const glove = s => geo((x, y, z) => gloveF(s, x, y, z), box3(s), .0055, .0015);
function gloveBack(s, x, y, z) { const [r, t, n] = frame(s, x, y, z); return Math.max(gloveF(s, x, y, z) - .0016, Math.abs(t + .012) - .020, .012 - r, Math.abs(n - .040) - .016); } // refuerzo del dorso, en el color del mono
const WRIST = [.034, -.026, .078];
/** Postura de la mano en el aro con el volante girado `a` rad. */
function rimPose(M, Q, a) { return M.makeRotationZ(a).premultiply(Q.col); }
const _w = new THREE.Vector3(); function wristLocal(s, out) { const a = at(s), c = Math.cos(a), k = Math.sin(a), r = RIM + WRIST[0], t = WRIST[1] * s; return out.set(r * c - t * k, r * k + t * c, WRIST[2]); }
function wrist(out, M, s = 1) { return wristLocal(s, out).applyMatrix4(M); }

const V = () => new THREE.Vector3(), X = V(), Y = V(), Z = V(), S = V(), E = V(), P = V(), H = V(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p1 = V(), p2 = V(), one = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
/** Piloto de un coche. `pose` se llama en cada fotograma en que se ve. */
export class Driver {
  constructor(T, material, chassis) {
    this.T = T; this.bones = Array.from({ length: BONES }, () => { const b = new THREE.Bone(); chassis.add(b); return b; }); const m = this.mesh = new THREE.SkinnedMesh(T.geo, material); m.receiveShadow = true; chassis.add(m);
    m.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4()); m.boundingSphere = T.geo.boundingSphere; this.wheel = 0; this.look = 0; this.gx = this.gy = 0; this.change = 1; this.pose(0, 0, 0, 0, 1);
  }
  set visible(v) { this.mesh.visible = v; } get visible() { return this.mesh.visible; }
  /** Desde los ojos del piloto se ven brazos, manos y piernas; no el casco ni el pecho. */
  set inside(v) { this.mesh.geometry = v ? this.T.inside : this.T.geo; }
  shift() { if (this.change >= 1) this.change = 0; }
  /** turn: giro del volante (rad); gx, gy: aceleración a lo largo y a la derecha (m/s²); bend: hacia dónde va la curva (-1..1). */
  pose(turn, gx, gy, bend, dt) {
    const { Q, A, F } = this.T, B = this.bones, k = Math.min(1, dt * 7); this.gx += (clamp(gx, -11, 8) - this.gx) * k; this.gy += (clamp(gy, -11, 11) - this.gy) * k; this.look += (clamp(bend, -1, 1) * .42 - this.look) * k * .8; if (this.change < 1) this.change = Math.min(1, this.change + dt / .46);
    // el cuerpo cede con las inercias; la cabeza además mira hacia la curva
    const lean = -this.gy * .0052, nod = this.gx * .0040; q1.setFromEuler(eu.set(lean, 0, nod)); p1.set(Q.hip[0], Q.hip[1], Q.hip[2]); B[TORSO].quaternion.copy(q1); B[TORSO].position.copy(p1).sub(p2.copy(p1).applyQuaternion(q1));
    p2.set(...Q.neck); p1.copy(p2).applyQuaternion(q1).add(B[TORSO].position); q2.setFromEuler(eu.set(lean * 1.6, -this.look, nod * 2.2, 'YXZ')); eu.order = 'XYZ'; B[HEAD].quaternion.copy(q2); B[HEAD].position.copy(p1).sub(p2.applyQuaternion(q2));
    // las manos acompañan al aro; pasado cuarto de vuelta largo, el aro resbala bajo los guantes
    const hand = clamp(turn, -2.1, 2.1), c = this.change, g = c >= 1 ? 0 : c < .34 ? ease(c / .34) : c < .58 ? 1 : ease((1 - c) / .42);
    for (const s of [-1, 1]) {
      const n = ARM[s]; rimPose(M, Q, hand); M.decompose(p1, q1, one); if (s > 0 && g > 0) { // a la palanca: el dorso arriba y la muñeca hacia atrás
        X.set(-.12, 1, .10).normalize(); Z.set(-1, .15, .18); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); const a = at(s); M2.makeBasis(X, Y, Z).multiply(M.makeRotationZ(-a)); q2.setFromRotationMatrix(M2); H.set(Math.cos(a) * RIM, Math.sin(a) * RIM, 0).applyQuaternion(q2); p2.set(...Q.lever).sub(H); q1.slerp(q2, g); p1.lerp(p2, g); p1.y += .05 * Math.sin(Math.PI * g) * (g < 1 ? 1 : 0); }
      B[n + 2].position.copy(p1); B[n + 2].quaternion.copy(q1); M.compose(p1, q1, one.set(1, 1, 1)); wrist(H, M, s); S.copy(shoulder(Q, s)).applyQuaternion(B[TORSO].quaternion).add(B[TORSO].position);
      X.copy(H).sub(S); let d = X.length(); X.divideScalar(d); const top = (A + F) * .995; if (d > top) { S.addScaledVector(X, d - top); d = top; } // no llega: adelanta el hombro
      P.set(-.10, -1, s * .62); P.addScaledVector(X, -P.dot(X)).normalize(); const u = (A * A - F * F + d * d) / (2 * d), h = Math.sqrt(Math.max(0, A * A - u * u)); E.copy(S).addScaledVector(X, u).addScaledVector(P, h);
      bone(B[n], S, E, P); bone(B[n + 1], E, H, P);
    }
  }
}
function bone(b, from, to, side) { X.copy(to).sub(from).normalize(); Z.crossVectors(X, side).normalize(); Y.crossVectors(Z, X); b.position.copy(from); b.quaternion.setFromRotationMatrix(M2.makeBasis(X, Y, Z)); }
