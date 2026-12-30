// Un mecánico de carreras en 3D: mono ignífugo con pliegues, rodilleras, cinturón, botas, guantes, casco abierto y gafas. Una sola malla con huesos que se doblan de verdad; aquí se modela, se pinta y se coloca. Lo que hace cada uno en la parada está en equipo-boxes.js.
import * as THREE from 'three';
import { meshField } from './cars/body.js'; import { ligera } from './lejos.js';
const PI = Math.PI, sin = Math.sin, abs = Math.abs, max = Math.max, min = Math.min, clamp = (v, a, b) => max(a, min(b, v)), paso = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; }, egg = (x, y, z, a, b, c) => (Math.hypot(x / a, y / b, z / c) - 1) * min(a, b, c), bx = (x, y, z, a, b, c, r) => { const u = abs(x) - a + r, v = abs(y) - b + r, w = abs(z) - c + r; return Math.hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; };
const seg = (x, y, z, a, b, r0, r1 = r0) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r0 - (r1 - r0) * t; };
// ---------- esqueleto ---------- de pie, mirando a +x, con los brazos algo separados. s: -1, izquierda; 1, derecha
export const H = { pelvis: [0, .955, 0], pecho: [0, 1.10, 0], cuello: [.004, 1.525, 0], hombro: s => [-.014, 1.415, s * .182], codo: s => [-.018, 1.415 - .222, s * (.182 + .172)], muneca: s => [.012, 1.415 - .417, s * (.182 + .322)], cadera: s => [0, .925, s * .094], rodilla: s => [.018, .505, s * .108], tobillo: s => [-.012, .088, s * .118] };
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); export const LARGO = { brazo: d3(H.hombro(1), H.codo(1)), ante: d3(H.codo(1), H.muneca(1)), muslo: d3(H.cadera(1), H.rodilla(1)), pierna: d3(H.rodilla(1), H.tobillo(1)) };
const PELVIS = 0, PECHO = 1, CABEZA = 2, BR = { '-1': 3, 1: 6 }, PI_ = { '-1': 9, 1: 12 }, HUESOS = 15; // tras cada BR van brazo, antebrazo y mano; tras cada PI_, muslo, pierna y pie
export const ZONA = { mono: 0, guante: 1, bota: 2, casco: 3, piel: 4, visor: 5, negro: 6, metal: 7, capucha: 8 };
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), V = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c);
/** Ejes de un hueso que va de `a` a `b`: y a lo largo; x, lo más cerca que se pueda de `f`. */
function marco(a, b, f, out) { _y.subVectors(b, a).normalize(); _x.copy(f).addScaledVector(_y, -_y.dot(f)); if (_x.lengthSq() < 1e-5) _x.set(0, 0, 1).addScaledVector(_y, -_y.z); _x.normalize(); _z.crossVectors(_x, _y); return out.makeBasis(_x, _y, _z).setPosition(a); }
const F = V(1, 0, 0), de = p => V(...p), rigido = p => new THREE.Matrix4().setPosition(...p);
const BIND = (() => { const B = []; B[PELVIS] = rigido(H.pelvis); B[PECHO] = rigido(H.pecho); B[CABEZA] = rigido(H.cuello); for (const s of [-1, 1]) { const S = de(H.hombro(s)), E = de(H.codo(s)), W = de(H.muneca(s)), M = W.clone().add(W.clone().sub(E).normalize().multiplyScalar(.1)), C = de(H.cadera(s)), K = de(H.rodilla(s)), T = de(H.tobillo(s)); B[BR[s]] = marco(S, E, F, new THREE.Matrix4()); B[BR[s] + 1] = marco(E, W, F, new THREE.Matrix4()); B[BR[s] + 2] = marco(W, M, F, new THREE.Matrix4()); B[PI_[s]] = marco(C, K, F, new THREE.Matrix4()); B[PI_[s] + 1] = marco(K, T, F, new THREE.Matrix4()); B[PI_[s] + 2] = rigido(H.tobillo(s)); } return B.map(m => m.invert()); })();

// ---------- malla ----------
let hecha = null;
export function malla() {
  if (hecha) return hecha; const P = [], N = [], SI = [], SW = [], Z = [], I = [];
  /** `peso(x, y, z)`: [hueso, hueso2, parte del segundo]. */
  const add = (f, b, c, zona, peso) => { const m = meshField(f, b, c, false, .002), o = P.length / 3; for (let i = 0; i < m.P.length; i += 3) { const x = m.P[i], y = m.P[i + 1], z = m.P[i + 2], [h, k = 0, w = 0] = typeof peso === 'number' ? [peso] : peso(x, y, z); P.push(x, y, z); N.push(m.N[i], m.N[i + 1], m.N[i + 2]); SI.push(h, k, 0, 0); SW.push(1 - w, w, 0, 0); Z.push(zona); } for (const t of m.T) I.push(t + o); };
  const caja = (L, r) => [0, 1, 2].map(i => min(...L.map(p => p[i])) - r).concat([0, 1, 2].map(i => max(...L.map(p => p[i])) + r)), O = ZONA;
  const tela = (x, y, z) => .0022 * sin(y * 74 + sin(z * 31 + x * 12) * 1.7) * sin(z * 43 - y * 19 + x * 27) + .0046 * Math.exp(-(((y - 1.06) / .06) ** 2)) * sin(y * 150 + sin(z * 22 + x * 9) * 1.5) + .0030 * Math.exp(-(((y - 1.36) / .07) ** 2)) * sin(abs(z) * 105 + y * 60);
  const tronco = (x, y, z) => { let d = smin(egg(x + .002, y - 1.285, z, .130, .225, .185), egg(x + .004, y - 1.01, z, .122, .16, .165), .13); d = smin(d, egg(x + .010, y - .915, z, .128, .115, .172), .08); d = smin(d, seg(x, y, abs(z), [-.012, 1.435, .05], [-.014, 1.418, .165], .062, .070), .075); return smin(d, seg(x, y, z, [-.012, 1.44, 0], [.004, 1.53, 0], .066, .060), .05) + tela(x, y, z); };
  add(tronco, [-.19, .77, -.29, .19, 1.56, .29], .0165, O.mono, (x, y) => [PELVIS, PECHO, paso(.97, 1.19, y)]);
  add((x, y, z) => max(tronco(x, y, z) - .012, abs(y - 1.045) - .024), [-.20, 1.0, -.24, .20, 1.09, .24], .012, O.negro, (x, y) => [PELVIS, PECHO, paso(.97, 1.19, y)]); add((x, y, z) => bx(x - .132, y - 1.045, z, .012, .022, .030, .005), [.10, 1.0, -.05, .16, 1.09, .05], .009, O.metal, () => [PELVIS, PECHO, .27]);
  for (const s of [-1, 1]) { add((x, y, z) => bx(x + .03, y - .985, z - s * .183, .062, .058, .026, .012), caja([[-.03, .985, s * .183]], .09), .013, O.negro, PELVIS); // bolsa de herramientas y radio
    const S = H.hombro(s), E = H.codo(s), W = H.muneca(s), u = V(...E).sub(V(...S)).normalize(), v = V(...W).sub(V(...E)).normalize(), en = (x, y, z, o, d) => (x - o[0]) * d.x + (y - o[1]) * d.y + (z - o[2]) * d.z;
    const brazo = (x, y, z) => { const t = en(x, y, z, E, v), k = Math.exp(-((t / .075) ** 2)); return smin(seg(x, y, z, S, E, .069, .057), seg(x, y, z, E, W, .056, .044), .03) + .0052 * k * sin(t * 135 + x * 40) + .0032 * sin(en(x, y, z, S, u) * 95 + x * 45) * sin(z * 60 + y * 30); };
    add((x, y, z) => max(brazo(x, y, z), en(x, y, z, W, v) - .012), caja([S, E, W], .09), .0125, O.mono, (x, y, z) => { const a = en(x, y, z, S, u), b = en(x, y, z, E, v); return a < .07 ? [BR[s], PECHO, .55 * (1 - paso(-.05, .07, a))] : [BR[s], BR[s] + 1, paso(-.055, .055, b)]; });
    { // mano enguantada, medio cerrada, con sus dedos
      const X = V(1, 0, 0).addScaledVector(v, -v.x).normalize(), Zz = V().crossVectors(X, v), loc = (x, y, z) => { const a = x - W[0], b = y - W[1], c = z - W[2]; return [a * X.x + b * X.y + c * X.z, a * v.x + b * v.y + c * v.z, -s * (a * Zz.x + b * Zz.y + c * Zz.z) * (s > 0 ? -1 : 1)]; };
      const mano = (x, y, z) => { const [a, b, c] = loc(x, y, z), q = -c * s * s; let d = bx(a, b - .058, q, .043, .046, .017, .015); for (let i = 0; i < 4; i++) { const w = -.031 + i * .0207; d = smin(d, min(seg(a, b, q, [w, .098, .0], [w, .130, .012], .0112), seg(a, b, q, [w, .130, .012], [w, .137, .040], .0106, .0098)), .006); } d = smin(d, seg(a, b, q, [.036, .035, .008], [.058, .078, .030], .0145, .0115), .012); return smin(d, seg(a, b, q, [0, -.035, 0], [0, .02, 0], .046, .036), .014); };
      add(mano, caja([W, [W[0] + v.x * .15, W[1] + v.y * .15, W[2] + v.z * .15]], .085), .0072, O.guante, BR[s] + 2); }
    const C = H.cadera(s), K = H.rodilla(s), T = H.tobillo(s), pierna = (x, y, z) => smin(seg(x, y, z, C, K, .101, .072), seg(x, y, z, K, T, .071, .066), .035) + .0050 * Math.exp(-(((y - .50) / .085) ** 2)) * sin(y * 120 + sin(z * 30 + x * 20) * 2 + x * 40) + .0062 * Math.exp(-(((y - .17) / .07) ** 2)) * sin(y * 125 + sin(x * 40 + z * 27) * 1.8) + .0020 * sin(y * 52 + z * 41) * sin(z * 38 - y * 20 + x * 29);
    add((x, y, z) => max(pierna(x, y, z), .115 - y), caja([C, K, T], .12), .0150, O.mono, (x, y) => y > .74 ? [PI_[s], PELVIS, .5 * paso(.80, .98, y)] : [PI_[s], PI_[s] + 1, 1 - paso(.44, .57, y)]);
    add((x, y, z) => max(bx(x - .075, y - .487, z - K[2], .030, .092, .062, .026), .050 - x), caja([K], .13), .0125, O.negro, PI_[s] + 1); // rodillera
    const pie = (x, y, z) => { const a = x - T[0], c = z - T[2], punta = max(0, a - .02); return smin(bx(a - .062, y - .046 + punta * .07, c * (1 + max(0, a - .10) * 1.3), .142, .044 - punta * .08, .049, .036), seg(a, y, c, [-.012, .06, 0], [-.012, .185, 0], .052, .056), .05); };
    add((x, y, z) => max(pie(x, y, z), .012 - y), [T[0] - .13, -.01, T[2] - .09, T[0] + .25, .22, T[2] + .09], .0125, O.bota, PI_[s] + 2); add((x, y, z) => max(pie(x, y, z) - .005, y - .022, .001 - y), [T[0] - .13, -.01, T[2] - .09, T[0] + .25, .04, T[2] + .09], .0115, O.negro, PI_[s] + 2);
  }
  // cabeza: capucha ignífuga, casco abierto con visera, gafas, auriculares y micrófono
  const c0 = [.014, 1.655, 0], C = (f, b, c, z) => add((x, y, z) => f(x - c0[0], y - c0[1], z), b.map((v, i) => v + c0[i % 3]), c, z, CABEZA); const casco = (x, y, z, g = 0) => max((Math.hypot((x + .006) / .142, (y - .016) / .136, z / .122) - 1) * .122 - g, -(y + .085), min(x - .045 - max(0, y - .05) * 1.1, .062 - y) - .0);
  C((x, y, z) => { let d = egg(x - .006, y + .006, z, .094, .128, .080); d = smin(d, egg(x - .086, y + .030, z, .024, .026, .016), .022); d = smin(d, egg(x - .070, y + .092, z, .034, .028, .036), .03); return smin(d, seg(x, y, z, [-.012, -.09, 0], [-.014, -.17, 0], .062, .070), .04); }, [-.12, -.20, -.10, .14, .14, .10], .0098, O.capucha); C(casco, [-.17, -.11, -.15, .17, .17, .15], .0092, O.casco); C((x, y, z) => bx(x - .150, y - .070 + (x - .1) * .26 + z * z * 2.4, z, .058, .0062, .098, .006), [.07, .02, -.13, .24, .11, .13], .0082, O.casco);
  const gafas = (x, y, z, g = 0) => bx(x - .092 + z * z * 3.4, y - .016, z, .022, .034, .074, .016) - g; C((x, y, z) => max(gafas(x, y, z), .100 - x - z * z * 3.4), [.02, -.05, -.11, .15, .08, .11], .0072, O.visor); C((x, y, z) => max(gafas(x, y, z, .006), -bx(x - .14, y - .016, z, .06, .026, .064, .014)), [.0, -.06, -.11, .14, .09, .11], .0072, O.negro);
  for (const s of [-1, 1]) C((x, y, z) => max(Math.hypot(x + .004, y + .020) - .043, abs(z - s * .108) - .024) - .004, [-.07, -.09, s * .108 - .045, .06, .05, s * .108 + .045], .0098, O.negro); C((x, y, z) => min(seg(x, y, z, [.02, -.040, .118], [.105, -.072, .062], .0052), seg(x, y, z, [.105, -.072, .062], [.116, -.074, .016], .0095)), [.0, -.10, -.01, .14, -.02, .14], .0072, O.negro);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Z, 1)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(V(0, .9, 0), 1.4); return hecha = [g, ligera(g, .034)];
}

// ---------- pintura ---------- por sus coordenadas de pie: las franjas salen limpias aunque la malla sea gruesa
export function materialMono() {
  const U = { uA: { value: new THREE.Color('#22365c') }, uB: { value: new THREE.Color('#e9ecdf') }, uC: { value: new THREE.Color('#c3241d') }, tE: { value: null } }, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); m.userData.U = U;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aC; varying vec3 vB; varying float vZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position; vZ = aC;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uA, uB, uC; uniform sampler2D tE; varying vec3 vB; varying float vZ; float gR, gM, gH;
      float mh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float mn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(mh(i), mh(i + vec3(1,0,0)), f.x), mix(mh(i + vec3(0,1,0)), mh(i + vec3(1,1,0)), f.x), f.y), mix(mix(mh(i + vec3(0,0,1)), mh(i + vec3(1,0,1)), f.x), mix(mh(i + vec3(0,1,1)), mh(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float raya(float d){ float w = fwidth(d) + 1e-5; return clamp(.5 - d / w, 0., 1.); }`)
      .replace('#include <color_fragment>', `float z0 = floor(vZ + .5), az = abs(vB.z); vec3 K; gR = .84; gM = 0.; gH = 0.; float cerca = 1. - smoothstep(4., 16., length(vViewPosition));
        if (z0 < .5) { K = uA; float t = (az - .182) * .612 + (1.415 - vB.y) * .790; bool brazo = az > .19 && t > -.02 && vB.y > .95; float yugo = vB.y - 1.300 - .46 * az;
          if (brazo) { K = mix(K, uB, raya(abs(t - .150) - .030)); K = mix(K, uC, raya(abs(t - .195) - .007)); K = mix(K, uB, raya(.515 - t)); }
          else if (vB.y > .93) { K = mix(K, uB, raya(-yugo)); K = mix(K, uC, raya(abs(yugo) - .008)); K = mix(K, vec3(.02), raya(max(az - .004, -vB.x)) * step(vB.y, 1.5)); vec2 q = vec2(vB.z / .30 + .5, (vB.y - 1.125) / .15); if (vB.x < 0. && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 e = texture2D(tE, vec2(q.x, q.y)); K = mix(K, e.rgb, e.a); } vec2 b = vec2((-vB.z - .035) / .085, (vB.y - 1.235) / .0425); if (vB.x > 0. && b.x > 0. && b.x < 1. && b.y > 0. && b.y < 1.) { vec4 e = texture2D(tE, b); K = mix(K, e.rgb, e.a); } }
          else { float c = vB.x - mix(-.012, .018, clamp((vB.y - .09) / .41, 0., 1.)); float l = step(.112, az); K = mix(K, uB, raya(abs(c) - .026) * l); K = mix(K, uC, raya(abs(abs(c) - .034) - .005) * l); }
          float trama = mn(vB * vec3(900., 520., 900.)); gH = (mn(vB * vec3(38., 17., 38.)) * .0022 + mn(vB * vec3(95., 60., 95.)) * .0007) * cerca; K *= .93 + .12 * mix(.5, trama, cerca * .8); float mugre = smoothstep(.52, .80, mn(vB * 7.) * .7 + mn(vB * 23.) * .3) * smoothstep(1.5, .3, vB.y); K = mix(K, vec3(.045, .040, .034), mugre * .42); }
        else if (z0 < 1.5) { K = mix(vec3(.030, .031, .034), uB * .8, raya(abs(vB.y - .985) - .008)); gR = .78; gH = mn(vB * 160.) * .0006 * cerca; }
        else if (z0 < 2.5) { K = vec3(.022, .022, .024); gR = .52; }
        else if (z0 < 3.5) { K = mix(uA, uB, raya(az - .030)); K = mix(K, uC, raya(abs(az - .036) - .0045)); gR = .16; }
        else if (z0 < 4.5) { K = vec3(.50, .29, .19); gR = .55; } else if (z0 < 5.5) { K = vec3(.015, .018, .022); gR = .06; gM = .35; } else if (z0 < 6.5) { K = vec3(.020, .020, .022); gR = .70; } else if (z0 < 7.5) { K = vec3(.55); gR = .3; gM = .9; } else { K = vec3(.62, .62, .60) * (.92 + .12 * mn(vB * 420.)); gR = .9; }
        diffuseColor.rgb = K;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), rx = cross(sy, normal), ry = cross(normal, sx); float dt = dot(sx, rx) * faceDirection; vec3 gr = sign(dt) * (dFdx(gH) * rx + dFdy(gH) * ry); normal = normalize(abs(dt) * normal - gr); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;'); };
  m.customProgramCacheKey = () => 'mecanico'; return m;
}

// ---------- postura ----------
const _e = new THREE.Euler(), _a = V(), _b = V(), _c = V(), _d = V(), _k = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _u = V(), _w = V();
/** Dobla codo o rodilla hacia `h`. Si no llega, acerca `b`. */
function dobla(a, b, l1, l2, h, out) { _u.subVectors(b, a); let d = _u.length(); if (d > l1 + l2 - .004) { b.copy(a).addScaledVector(_u, (l1 + l2 - .004) / d); d = l1 + l2 - .004; _u.subVectors(b, a); } if (d < .08) d = .08; _u.divideScalar(d); const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(max(0, l1 * l1 - k * k)); _w.copy(h).addScaledVector(_u, -_u.dot(h)).normalize(); return out.copy(a).addScaledVector(_u, k).addScaledVector(_w, r); }
/** Posturas de base, en la persona: cadera (alto, adelante), cuánto se inclina, manos y pies. Todo lo demás sale de ahí. */
const M_ = (x, y, z) => [[x, y, -z], [x, y, z]];
export const POSES = {
  pie: { hy: .955, hx: 0, incl: .03, manos: M_(.10, .93, .25), pies: [[.02, .088, -.13], [-.02, .088, .13]], punta: [0, 0] },
  lista: { hy: .87, hx: -.05, incl: .32, manos: M_(.30, .92, .17), pies: [[.12, .088, -.17], [-.13, .088, .17]], punta: [0, .15] },
  rodilla: { hy: .52, hx: -.08, incl: .22, manos: M_(.40, .55, .14), pies: [[.27, .088, -.15], [-.45, .115, .12]], punta: [0, 1.15] },
  cuclillas: { hy: .40, hx: -.10, incl: .42, manos: M_(.38, .45, .16), pies: [[.10, .10, -.17], [-.04, .10, .17]], punta: [.3, .3] },
  inclinado: { hy: .90, hx: -.12, incl: .80, manos: M_(.52, .85, .16), pies: [[.10, .088, -.17], [-.14, .088, .16]], punta: [0, .1] },
};
export class Mecanico {
  constructor(scene, mat) { const g = malla(); this.geo = g; this.o = new THREE.SkinnedMesh(g[0], mat); this.B = Array.from({ length: HUESOS }, () => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); this.o.bind(new THREE.Skeleton(this.B, BIND.map(m => m.clone())), new THREE.Matrix4()); this.o.bindMode = 'detached'; this.o.frustumCulled = false; this.o.castShadow = this.o.receiveShadow = true; this.o.visible = false; scene.add(this.o);
    this.x = this.z = this.y = 0; this.th = 0; this.fase = Math.random() * 9; this.v = 0; this.alto = .96 + Math.random() * .07; this.anda = 0; this.P = null; this.mano = [V(), V()]; this.mw = [V(), V()]; this.giraC = 0; this.giraP = 0; this.miraY = 0; this.miraP = 0; this.M = new THREE.Matrix4(); this.pon('pie', 1); }
  ver(si, lejos) { this.o.visible = si; const g = this.geo[lejos ? 1 : 0]; if (this.o.geometry !== g) this.o.geometry = g; }
  /** De coordenadas del mundo a las de la persona. */
  aqui(p, out) { const c = Math.cos(this.th), s = Math.sin(this.th), x = p.x - this.x, z = p.z - this.z; return out.set((x * c + z * s) / this.alto, (p.y - this.y) / this.alto, (-x * s + z * c) / this.alto); }
  /** Se acerca a una postura. `k`: 1, de golpe. `manos`: a dónde van, en el mundo, o nada para las de la postura; `gira`: hacia dónde vuelve el pecho; `incl`: se agacha más. */
  pon(pose, k, { manos, gira = 0, incl = 0, mira = null, baja = 0 } = {}) {
    const q = POSES[pose], P = this.P ||= { hy: q.hy, hx: q.hx, incl: q.incl, manos: q.manos.map(m => V(...m)), pies: q.pies.map(m => V(...m)), punta: [...q.punta] }, m = (a, b) => a + (b - a) * k; P.hy = m(P.hy, q.hy - baja); P.hx = m(P.hx, q.hx); P.incl = m(P.incl, q.incl + incl); this.giraP = m(this.giraP, gira); for (let i = 0; i < 2; i++) { const w = manos?.[i]; if (w) this.aqui(w, _a); else _a.set(...q.manos[i]); const kk = w ? max(k, .0) : k; P.manos[i].lerp(_a, w ? min(1, kk * 1.8) : kk); P.pies[i].lerp(_a.set(...q.pies[i]), k); P.punta[i] = m(P.punta[i], q.punta[i]); }
    let y = 0, p = 0; if (mira) { this.aqui(mira, _a); y = clamp(Math.atan2(_a.z, max(.05, _a.x)), -1.1, 1.1); p = clamp(Math.atan2(_a.y - (P.hy + .68), Math.hypot(_a.x, _a.z)), -1.0, .5); } this.miraY = m(this.miraY, y); this.miraP = m(this.miraP, p);
  }
  /** Coloca los huesos. */
  cuaja() {
    const P = this.P, w = this.anda, f = this.fase, run = clamp((this.v - 1.6) / 2.4, 0, 1), B = this.B; this.M.makeRotationY(-this.th).scale(_a.set(this.alto, this.alto, this.alto)).setPosition(this.x, this.y, this.z); const pon = (i, m) => B[i].matrixWorld.multiplyMatrices(this.M, m), lean = P.incl * (1 - w * .6) + w * (.07 + .20 * run), hy = P.hy + (.945 - P.hy) * w + w * (.018 + .02 * run) * abs(Math.sin(f)) - w * .03 * run + .003 * Math.sin(f * .7) * (1 - w), hx = P.hx * (1 - w);
    _m.makeRotationFromEuler(_e.set(0, -w * .10 * sin(f) - this.giraP * .25, -lean * .45, 'YXZ')).setPosition(hx, hy, 0); pon(PELVIS, _m); const pel = _m.clone(); const O = V(0, .145, 0).applyMatrix4(pel); _n.makeRotationFromEuler(_e.set(0, w * .16 * sin(f) - this.giraP, -lean, 'YXZ')).setPosition(O); pon(PECHO, _n); const pec = _n.clone();
    const cu = V(.004, .425, 0).applyMatrix4(pec); _m.makeRotationFromEuler(_e.set(0, -this.miraY * (1 - w), clamp(this.miraP * (1 - w) - lean * .15, -1.1, .5), 'YXZ')).setPosition(cu); pon(CABEZA, _m); this.cabeza = cu;
    for (const s of [-1, 1]) { const i = s > 0 ? 1 : 0, ph = f + (s > 0 ? PI : 0), C = V(0, -.03, s * .094).applyMatrix4(pel), T = _c.copy(P.pies[i]); let pie = P.punta[i]; if (w > .01) { const z = .25 + .20 * run, sube = max(0, Math.sin(ph)); _d.set(Math.cos(ph) * z - .02, .09 + sube * (.09 + .20 * run), s * .085); T.lerp(_d, w); pie = pie * (1 - w) + w * (Math.cos(ph) < 0 ? .55 * -Math.cos(ph) * (1 + run * .6) : -.22 * Math.cos(ph)); }
      const pt = T.clone(), K = dobla(C, pt, LARGO.muslo, LARGO.pierna, _a.set(1, .12, s * .18), V()); marco(C, K, F, _m); pon(PI_[s], _m); _b.set(1, .4, 0); marco(K, pt, _b, _m); pon(PI_[s] + 1, _m); _m.makeRotationFromEuler(_e.set(0, -s * .10, -pie, 'YXZ')).setPosition(pt); pon(PI_[s] + 2, _m);
      const S = V(-.014, .315, s * .182).applyMatrix4(pec), M = this.mano[i].copy(P.manos[i]); if (w > .01 && !this.carga) { _d.set(hx + .06 + lean * .3 - Math.cos(ph) * (.20 + .14 * run), hy + .06 + .24 * run + .04 * abs(Math.cos(ph)), s * (.25 - .05 * run)); M.lerp(_d, w); }
      const E = dobla(S, M, LARGO.brazo, LARGO.ante, _a.set(-.55, -.75, s * .55), V()); marco(S, E, F, _m); pon(BR[s], _m); marco(E, M, F, _m); pon(BR[s] + 1, _m); _b.subVectors(M, E).normalize().multiplyScalar(.1).add(M); marco(M, _b, F, _m); pon(BR[s] + 2, _m); this.mw[i].copy(M).applyMatrix4(this.M); this.dedos ||= [V(), V()]; this.dedos[i].subVectors(M, E).normalize().multiplyScalar(.10).add(M).applyMatrix4(this.M); }
  }
  suelta() { this.o.geometry = this.geo[0]; this.o.skeleton.dispose(); this.o.removeFromParent(); }
}
