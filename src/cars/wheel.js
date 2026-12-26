// Ruedas: neumático con dibujo y flanco rotulado, llanta por campo implícito, disco ventilado y pinza. Eje = Z, cara exterior +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { meshField, smooth } from './body.js';
import { cv, define, mat } from './mats.js';
import { RELIEF, pack, packMaterial } from './paint.js';
const PI = Math.PI, V2 = (a, b) => new THREE.Vector2(a, b);
const geoOf = (f, b, c, e) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };

// ---------- neumático ----------
// alturas: 128 = superficie; el rango completo son 12 mm. u da la vuelta, v va del talón interior (0) al exterior (1)
function tyreHeights() {
  const W = 4096, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), Y = v => (1 - v) * H, h = mm => { const q = Math.round(128 + mm * 21.25); return `rgb(${q},${q},${q})`; }; g.fillStyle = h(0); g.fillRect(0, 0, W, H);
  const band = (a, b, mm) => { g.fillStyle = h(mm); g.fillRect(0, Y(b), W, (b - a) * H); }, a0 = .285, a1 = .715, X = t => a0 + (a1 - a0) * t; // banda de rodadura
  for (const [t, w] of [[.17, .022], [.385, .026], [.615, .026], [.83, .022]]) band(X(t) - w / 2 * .43 * 2, X(t) + w / 2 * .43 * 2, -5.5);
  // tacos: ranuras oblicuas con paso variable, como en un neumático de verdad (así no silba)
  g.lineCap = 'butt'; let x = 0, i = 0; const pitch = [52, 60, 68, 60]; while (x < W - 30) { const p = pitch[i % 4]; const cut = (t0, t1, k, w, mm) => { g.strokeStyle = h(mm); g.lineWidth = w; for (const o of [0, W, -W]) { g.beginPath(); g.moveTo(x + o, Y(X(t0))); g.lineTo(x + o + k, Y(X(t1))); g.stroke(); } };
    cut(-.09, .15, 26, 9, -4.5); cut(.85, 1.09, -26, 9, -4.5); cut(.20, .34, 22, 6, -4); cut(.66, .80, 22, 6, -4); if (i % 2) cut(.42, .58, 18, 4, -2.5); g.save(); g.translate(p / 2, 0); cut(.02, .13, 14, 2.4, -3); cut(.87, .98, -14, 2.4, -3); cut(.24, .36, 16, 2.4, -3); cut(.64, .76, 16, 2.4, -3); g.restore(); x += p; i++; }
  for (const [s, o] of [[1, 0], [-1, 1]]) { const v = q => o ? 1 - q : q; const B = (a, b, mm) => band(Math.min(v(a), v(b)), Math.max(v(a), v(b)), mm); // flancos
    B(.262, .270, .5); B(.05, .068, 1.4); B(.080, .084, .4); B(.232, .236, .35); g.fillStyle = h(.28); for (let k = 0; k < W; k += 8) g.fillRect(k, Math.min(Y(v(.240)), Y(v(.260))), 3.4, .02 * H); // cordón de protección y estriado
    g.fillStyle = h(.9); g.textAlign = 'center'; g.textBaseline = 'middle'; const T = (t, u, q, px, f = '900', sp = 0) => { g.save(); g.translate(u * W, Y(v(q))); g.scale(o ? 1 : -1, o ? 1 : -1); g.scale(1.75, 1); g.font = `${f} ${px}px Arial, sans-serif`; g.letterSpacing = sp + 'px'; g.fillText(t, 0, 0); g.restore(); };
    for (const u of [.125, .625]) { T('RODAL', u, .160, 52, 'italic 900', 5); T('185/60 R15 84H', u + .25, .172, 27, '700', 2); T('SPORT R2', u + .17, .172, 22, '700', 1); T('TUBELESS  RADIAL', u + .25, .118, 13, '700', 1); T('TREADWEAR 280  TRACTION A  TEMP A', u + .06, .100, 9.5, '700', .5); T('DOT RDL7 185  2306', u + .38, .108, 11, '700', .5); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function tyreMat() {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .86 }); m.defines = { USE_UV: '' }; const T = { tH: { value: tyreHeights() } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, T); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + RELIEF)
    .replace('#include <map_fragment>', `float hT = texture2D(tH, vUv).r, tr = smoothstep(.275, .30, vUv.y) * smoothstep(.725, .70, vUv.y), gv = smoothstep(.36, .20, hT); // goma gastada y polvorienta en la pisada, negra en las ranuras
      vec3 cT = mix(vec3(.0125, .0125, .0130), vec3(.031, .030, .0285), tr); cT += vec3(.012, .0105, .008) * smoothstep(.52, .56, hT) * (1. - tr); cT = mix(cT, vec3(.006), gv); cT += vec3(.020, .016, .011) * smoothstep(.24, .27, vUv.y) * smoothstep(.76, .73, vUv.y) * (1. - gv) * .5; diffuseColor.rgb = cT;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.62, .92, tr);').replace('#include <normal_fragment_maps>', 'normal = relief(normal, -vViewPosition, vUv, .012);'); };
  m.customProgramCacheKey = () => 'tyre'; return m;
}
let TM, IM; export const tyreMaterial = () => TM ||= tyreMat();
// llanta y freno: polvo de pastilla en los rincones, disco rayado en círculos
const none = { uFlake: { value: 0 }, uDirt: { value: 0 } };
const RIMDIRT = `{ float r = length(vObj.xy); if (vM.w > .7) { float g = h31(vec3(floor(r * 2600.), 1., 2.)), g2 = h31(vec3(floor(r * 700.), 3., 2.)); diffuseColor.rgb *= .72 + .4 * g + .25 * g2; roughnessFactor = .22 + .22 * g; }
  else { float d = smoothstep(.0, 1., vM.w * 3.) * (.55 + .45 * h31(floor(vObj * 900.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .024, .020), d * .80); roughnessFactor = mix(roughnessFactor, .85, d); metalnessFactor *= 1. - d * .85; } }`;
export const rimMaterial = () => IM ||= packMaterial(none, RIMDIRT);
/** Llanta pintada del taller de tuning: el mismo material con el color, el brillo y el metal que se pidan. */
export const rimPaint = (color, rough, metal) => PAINTED[color] ||= Object.assign(packMaterial(none, `diffuseColor.rgb = diffuse; roughnessFactor = ${rough.toFixed(2)}; metalnessFactor = ${metal.toFixed(2)};` + RIMDIRT), { color: new THREE.Color(color), customProgramCacheKey: () => 'llanta' + rough + metal });
const PAINTED = {};
define('tyre', tyreMaterial); define('rim', rimMaterial);
define('blur', (tone, cover) => { const tx = cv(256, 256, (c, W) => { const im = c.createImageData(W, W), D = im.data; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * 2 - 1, y = (j + .5) / W * 2 - 1, d = Math.hypot(x, y), o = (j * W + i) * 4, f = Math.min(47.99, d * 48), k = f | 0, a = Math.atan2(y, x); const m = cover[k] + (cover[k + 1] - cover[k]) * (f - k), streak = m > .02 && m < .98 ? .10 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5) : 0, v = 14 + (tone - 14) * Math.min(1, Math.max(0, m * .92 + streak * m)); D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255; } c.putImageData(im, 0, 0); }); return new THREE.MeshStandardMaterial({ map: tx, metalness: .35, roughness: .42, transparent: true, opacity: 0, side: THREE.DoubleSide }); });
/** Marca el cuarto canal: `w(x, y, z)` 0..0,33 = polvo, 1 = disco. */
function mark(g, w) { const P = g.attributes.position, M = g.attributes.aM; for (let i = 0; i < P.count; i++) M.setW(i, w(P.getX(i), P.getY(i), P.getZ(i))); return g; }

/** `S`: cara de la llanta ya hecha ({near, far, cover} con radio REF.r y goma REF.w) que se estira a la medida; sin ella se esculpe. */
export const REF = { r: .210, w: .205 };
export function buildWheel(spec, S) {
  const R = spec.wheelR, w = spec.tyreW, r = spec.rimR || .196, h = w / 2, near = [], q = spec.rim;
  // perfil con flanco abombado y hombro redondeado; v = longitud de arco
  const side = [[r - .006, .76], [r + .006, .90], [r + .014, .945], [r + .022, .955], [r + .034, 1.00], [r + (R - r) * .45, 1.055], [r + (R - r) * .62, 1.05], [R - .024, 1.00], [R - .013, .95], [R - .0055, .875], [R - .0018, .78], [R - .0004, .60]], prof = [...side.map(([a, b]) => V2(a, -h * b)), V2(R, -h * .3), V2(R, 0), V2(R, h * .3), ...side.map(([a, b]) => V2(a, h * b)).reverse()];
  const tyre = new THREE.LatheGeometry(prof, 72); { const U = tyre.attributes.uv, n = prof.length, k = side.length - 2; const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + prof[i].distanceTo(prof[i - 1])); const a = L[k], b = L[n - 1 - k], V = L.map(l => l < a ? l / a * .285 : l > b ? .715 + (l - b) / (L[n - 1] - b) * .285 : .285 + (l - a) / (b - a) * .43); for (let i = 0; i < U.count; i++) U.setY(i, V[i % n]); } tyre.rotateX(PI / 2);
  const barrel = new THREE.LatheGeometry([[r - .030, -h * .75], [r + .003, -h * .84], [r - .012, -h * .7], [r - .022, -h * .2], [r - .020, h * .45], [r - .010, h * .72], [r + .004, h * .84], [r + .006, h * .90], [r - .004, h * .92], [r - .012, h * .80], [r - .024, h * .62], [r - .034, h * .45]].map(p => V2(...p)), 56); barrel.rotateX(PI / 2);
  // cara de la llanta: campo implícito con n radios (o tapacubos con ranuras), aristas redondeadas
  const rr = r - .012, z0 = h * .80, sm = (a, b, k) => { const e = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - e * e * k / 4; }, sM = (a, b, k) => -sm(-a, -b, k);
  const dish = d => z0 - .022 * smooth(r * .98, .05, d) + .006 * smooth(.075, .055, d) - (q.crown || 0) * Math.sin(Math.min(1, d / rr) * PI);
  const face = (x, y, z) => {
    const d = Math.hypot(x, y), st = 2 * PI / q.n, a = Math.atan2(y, x) + (q.twist || 0) * (d - .10), f = Math.abs(((a / st % 1) + 1.5) % 1 - .5) * st, u = d * Math.cos(f), v = d * Math.sin(f), t = Math.min(1, Math.max(0, (d - .045) / (rr - .045)));
    let e; if (q.cap) e = Math.max(d - rr, -Math.max(Math.abs(u - (q.u0 + q.u1) / 2) - (q.u1 - q.u0) / 2, Math.abs(v - (q.off || 0)) - q.w * (.7 + .3 * u / q.u1))); // disco macizo con ventanas
    else { e = v - (q.w0 + (q.w1 - q.w0) * t - q.pinch * Math.sin(t * PI)); if (q.slot && t > q.slot[0] - .2) e = sM(e, (q.slot[1] + (q.slot[2] - q.slot[1]) * (t - q.slot[0]) / (1 - q.slot[0])) - v - 9 * Math.max(0, q.slot[0] - t) * .02, .006); e = sm(e, d - (q.hub || .060), .022); e = sm(e, r - .020 - d, .014); }
    const zt = dish(d) - (q.rib ? q.rib * (v / .03) ** 2 : 0); let g = sM(e, Math.abs(z - zt + .010) - .010, .013); g = sM(g, d - r + .001, .006);
    g = sm(g, Math.hypot(d / .030, (z - z0 + .010) / .013) * .013 - .013, .009); // tapa central
    if (q.cap) { const e2 = Math.hypot(d - rr + .010, z - dish(d) - .0005) - .0032; g = sm(g, e2, .004); } // nervio del borde del tapacubos
    else for (let i = 0; i < 4; i++) g = sM(g, .0085 - Math.hypot(x - Math.cos(i * PI / 2 + .4) * .045, y - Math.sin(i * PI / 2 + .4) * .045), .005); return g;
  };
  const B0 = [-r - .006, -r - .006, z0 - .052, r + .006, r + .006, z0 + .022], met = q.tone ? { color: q.tone, rough: .30, metal: q.metal ?? .55 } : q.cap || q.paint ? { color: '#b9bdc1', rough: .36, metal: .35 } : { color: '#cdd1d5', rough: .27, metal: .62 };
  const fit = g => { const o = new THREE.BufferGeometry(), A = g.attributes.position, p = new Float32Array(A.array), k = (r - .012) / (REF.r - .012), d = (w - REF.w) / 2 * .80; for (let i = 0; i < p.length; i += 3) { p[i] *= k; p[i + 1] *= k; p[i + 2] += d; } for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); if (g.index) o.setIndex(g.index); return o; };
  const fg = (c, e) => { const g = pack([[geoOf(face, B0, c, e), met]]).geo; return mark(g, (x, y, z) => { const d = Math.hypot(x, y); return Math.min(.33, .30 * smooth(.004, .020, dish(d) - z) + .05 * smooth(.13, .05, d)); }); }, nearG = S ? fit(S.near) : fg(.0050, .0020), farG = S ? fit(S.far) : fg(.014, .006);
  // tornillos, buje, disco ventilado (dos coronas con álabes) y campana oxidada
  const bolts = []; for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(.0065, .0065, .012, 6); g.rotateX(PI / 2); g.translate(Math.cos(i * PI / 2 + .4) * .045, Math.sin(i * PI / 2 + .4) * .045, z0 - .034); bolts.push(g.toNonIndexed()); }
  const D = Math.min(.130, r - .058), lathe = p => { const g = new THREE.LatheGeometry(p.map(e => V2(...e)), 48); g.rotateX(PI / 2); return g; };
  const ring = lathe([[.078, .012], [D - .002, .012], [D, .010], [D, .005], [D - .004, .004], [.09, .004]]), ring2 = lathe([[.09, -.004], [D - .004, -.004], [D, -.005], [D, -.010], [D - .002, -.012], [.078, -.012]]), hat = lathe([[.0005, .034], [.060, .034], [.070, .030], [.074, .012], [.078, .012]]), vanes = []; for (let i = 0; i < 30; i++) { const g = new THREE.BoxGeometry(D - .094, .004, .008); g.translate((D + .088) / 2, 0, 0); g.rotateZ(i * PI / 15); vanes.push(g.toNonIndexed()); }
  const back = new THREE.CircleGeometry(r - .02, 32); back.translate(0, 0, -.035); const discC = { color: '#8f9294', rough: .3, metal: .95 };
  const inner = pack([[barrel, q.cap ? { color: '#17181a', rough: .7 } : { color: '#8b8f94', rough: .42, metal: .8 }], [mergeGeometries(bolts), { color: '#3a3c40', rough: .45, metal: .8 }], [ring, discC], [ring2, discC], [mergeGeometries(vanes), { color: '#3b2a20', rough: .9, metal: .2 }], [hat, { color: '#5b3b28', rough: .85, metal: .25 }], [back, { color: '#050505', rough: 1 }]]).geo;
  mark(inner, (x, y, z) => { const d = Math.hypot(x, y); return d > .17 ? .22 : d > .0775 && d < D + .001 && Math.abs(z) > .0035 && Math.abs(z) < .013 ? 1 : 0; });
  const grp = new THREE.Group(), add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; if (name) o.name = name; grp.add(o); return o; };
  add(tyre, mat('tyre')).castShadow = true; add(inner, mat('rim')); add(nearG, mat('rim'), 'cara');
  // girando deprisa los radios se funden: disco con la media de metal a cada radio y un resto de estrías que sigue dando vueltas
  const cover = S ? S.cover : []; if (!S) for (let i = 0; i <= 48; i++) { const d = r * i / 48; let n = 0; for (let k = 0; k < 90; k++) { const a = k / 90 * 2 * PI, x = d * Math.cos(a), y = d * Math.sin(a); if (face(x, y, dish(d) - .010) < 0) n++; } cover.push(n / 90); }
  const tone = q.cap || q.paint ? 206 : 198; const seg = new THREE.LatheGeometry(Array.from({ length: 15 }, (_, i) => { const d = Math.max(.0005, (r - .004) * i / 14); return V2(d, dish(d) + .002); }), 40); seg.rotateX(PI / 2); { const P = seg.attributes.position, U = seg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 + P.getX(i) / r / 2, .5 + P.getY(i) / r / 2); }
  const bl = add(seg, mat('blur', tone, cover), 'giro'); bl.visible = false; return { group: grp, pitch: 2 * PI / q.n, disc: D, near: nearG, far: farG, cover }; // de lejos, la misma llanta con menos triángulos
}

// ---------- pinza flotante: abraza el disco por arriba y por detrás ----------
let CAL; export function calliper() {
  return CAL ||= (() => { const bx = (x, y, z, a, b, c, k) => { const u = Math.abs(x) - a + k, v = Math.abs(y) - b + k, t = Math.abs(z) - c + k; return Math.hypot(Math.max(u, 0), Math.max(v, 0), Math.max(t, 0)) + Math.min(Math.max(u, v, t), 0) - k; };
    const g = geoOf((x, y, z) => { const a = Math.atan2(y, x) - 2.55, d = Math.hypot(x, y), t = a * .115; let s = Math.max(bx(d - .112, t, z - .002, .036, .068, .034, .010), -bx(d - .100, t, z, .034, .09, .0135, .002)); s = Math.min(s, Math.hypot(d - .100, t) - .024 + Math.max(0, Math.abs(z + .034) - .018)); s = Math.max(s, -(bx(d - .112, t, z - .040, .020, .040, .012, .006))); return s; }, [-.17, -.02, -.07, .02, .17, .05], .0075, .002); return pack([[g, { color: '#4a4c4f', rough: .55, metal: .55 }]]).geo; })();
}
