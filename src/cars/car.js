// Monta un coche completo: carrocería, cristales, faros, ruedas, interior y luces.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZONES } from '../../engine/index.ts';
import { buildBody, meshField, smooth, curve } from './body.js';
import { archPath } from './common.js';
import { C3 } from './c3.js';
import { P206 } from './p206.js';
import { FIESTA } from './fiesta.js';
import { IBIZA } from './ibiza.js';
import { CLIO } from './clio.js';
import { CORSA } from './corsa.js';
import { POLO } from './polo.js';
import { PUNTO } from './punto.js';
import { buildInterior, drawCluster } from './interior.js';
import { damageUniforms, damageable } from './damage.js';
export { drawCluster };

const MeshShade = {}; // material invisible, solo sombra
export const MODELS = { c3: C3, p206: P206, fiesta: FIESTA, ibiza: IBIZA, clio: CLIO, corsa: CORSA, polo: POLO, punto: PUNTO };
const PI = Math.PI;

// ---------- materiales ----------
// relieve en metros a partir del mapa de alturas (±6 mm)
const RELIEF = `uniform sampler2D tH;
  vec3 relief(vec3 N, vec3 pos, vec2 uv, float s) { vec2 a = dFdx(uv), b = dFdy(uv); float h = texture2D(tH, uv).r, hx = texture2D(tH, uv + a).r - h, hy = texture2D(tH, uv + b).r - h; vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, N), r2 = cross(N, sx); float d = dot(sx, r1); vec3 g = sign(d) * (hx * r1 + hy * r2) * s; return normalize(abs(d) * N - g + N * 1e-12); }`;
function bucketMaterial(maps, wall = '#7c8288') {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .3, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.25 }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { tDetail: { value: maps.detail }, tAux: { value: maps.aux }, tH: { value: maps.height }, uWall: { value: new THREE.Color(wall) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uWall; uniform sampler2D tDetail, tAux; vec4 gDet, gAux; float gIn;' + RELIEF)
      .replace('#include <map_fragment>', 'gDet = texture2D(tDetail, vUv); gAux = texture2D(tAux, vUv); gIn = smoothstep(.3, .7, gAux.r); diffuseColor.rgb = mix(uWall, gDet.rgb, gIn);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.4, gAux.g, gIn);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(.6, gAux.a, gIn);')
      .replace('#include <normal_fragment_maps>', 'normal = relief(normal, -vViewPosition, vUv, .012);'); };
  m.customProgramCacheKey = () => 'bucket'; return m;
}
export function paintMaterial(maps, color) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true, envMapIntensity: 1 });
  m.userData.u = { tDetail: { value: maps.detail }, tAux: { value: maps.aux }, uBrake: { value: 0 }, uFlake: { value: 1 }, uInside: { value: 0.35 }, uRoof: { value: new THREE.Vector3(.4, .4, .4) }, uBelt: { value: 1 }, tH: { value: maps.height } };
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tDetail, tAux; uniform float uBrake, uFlake, uInside, uBelt; uniform vec3 uRoof; varying vec3 vObj; vec4 gDet, gAux; float gPaint;
        float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); } ${RELIEF}`)
      .replace('#include <normal_fragment_maps>', 'if (gl_FrontFacing) normal = relief(normal, -vViewPosition, vUv, .012);')
      .replace('#include <map_fragment>', `gDet = texture2D(tDetail, vUv); gAux = texture2D(tAux, vUv); gPaint = gDet.a;
        if (!gl_FrontFacing) gPaint = 0.0;
        diffuseColor.rgb = mix(gDet.rgb, diffuseColor.rgb, gPaint); diffuseColor.a = 1.0 - gAux.r;
        if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.030, 0.032, 0.036), uRoof * (.93 + .14 * h31(floor(vObj * 1400.0))), smoothstep(uBelt, uBelt + .05, vObj.y)) * mix(.5, 1.0, uInside);`)
      .replace('#include <roughnessmap_fragment>', `float fl = h31(floor(vObj * 900.0));
        float roughnessFactor = gl_FrontFacing ? mix(gAux.g, roughness + (fl - .5) * .12 * uFlake, gPaint) : 0.95;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = gl_FrontFacing ? mix(gAux.a, metalness, gPaint) : 0.0;`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat *= gl_FrontFacing ? max(gPaint, step(gAux.g, .12)) : 0.0;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gDet.rgb * gAux.b * (uBrake * 5.0 + 0.10) * (gl_FrontFacing ? 1.0 : 0.0);`)
      .replace('#include <opaque_fragment>', `if (!gl_FrontFacing) outgoingLight = min(outgoingLight * .62, vec3(.75)); 
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paint4';
  return m;
}
// sombra con los huecos de los cristales
function cutDepth(maps) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.defines = { USE_UV: '' }; m.onBeforeCompile = s => { s.uniforms.tAux = { value: maps.aux }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tAux;').replace('#include <map_fragment>', '#include <map_fragment>\n if (texture2D(tAux, vUv).r > .5) discard;'); }; m.customProgramCacheKey = () => 'cutdepth'; return m; }
function glassMaterial(maps, tint, k = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.02, metalness: 0, specularIntensity: 1, ior: 1.6, alphaTest: 0.03, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.userData.u = { tAux: { value: maps.aux }, uTint: { value: tint }, uSpec: { value: k } }; m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tAux; uniform float uTint, uSpec;')
      .replace('#include <map_fragment>', 'diffuseColor.a = texture2D(tAux, vUv).r;')
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(min(outgoingLight * uSpec, vec3(6.0)), uTint);');
  };
  m.customProgramCacheKey = () => 'glass2';
  return m;
}
const std = (color, rough = 0.6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
let SM; function shared() {
  return SM ||= {
    black: std('#0b0c0d', 0.6), plastic: std('#17181a', 0.75), chrome: std('#e4e6e8', 0.12, 1), dark: std('#060607', 0.95, 0, { side: THREE.DoubleSide }),
    alloy: std('#b9bdc2', 0.28, 0.9), capPaint: std('#aeb2b6', .36, .55), alloyD: std('#2b2d30', 0.5, 0.7), disc: std('#8a8d90', 0.35, 0.9, { side: THREE.DoubleSide }), calliper: std('#3a3c3f', 0.6, 0.4),
    tyre: tyreMat(), cloth: std('#2a2d33', 0.95, 0, { envMapIntensity: 1.4 }), cloth2: std('#3d424a', 0.95), dash: std('#3a3d43', 0.85, 0, { envMapIntensity: 1.5 }), trim: std('#3b3e43', 0.55, 0.2),
    bucket: std('#5f666d', 0.5, 0.45, { side: THREE.DoubleSide }), lip: std('#0a0a0b', 0.8, 0, { side: THREE.DoubleSide }), reflector: std('#cfd5da', 0.16, 1, { side: THREE.DoubleSide, envMapIntensity: 1.2 }), exhaust: std('#77797c', 0.3, 1, { side: THREE.DoubleSide }), mirror: std('#dfe6ee', 0.02, 1), gloss: std('#08090a', .12), lensW: std('#d3d7da', .08, .25), lensO: std('#d4660d', .1, .1), lensR: std('#a30b0e', .08, .1), mesh: std('#111214', .5, .2), vent: std('#060607', .9),
  };
}
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

function tyreMat() {
  // u alrededor, v del talón interior al exterior; relieve con dibujo y flanco
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#202020'; for (const y of [106, 122, 138, 154]) g.fillRect(0, y - 2, 1024, 4);
  g.lineWidth = 2.4; g.strokeStyle = '#2a2a2a'; for (let i = 0; i < 72; i++) { const x = i * 1024 / 72; for (const [a, b, k] of [[80, 104, 8], [156, 180, -8], [124, 136, 5]]) { g.beginPath(); g.moveTo(x, a); g.lineTo(x + k, b); g.stroke(); } }
  g.fillStyle = '#b8b8b8'; g.font = 'bold 20px Arial'; g.textAlign = 'center';
  for (let i = 0; i < 4; i++) { g.save(); g.translate(128 + i * 256, 222); g.fillText(i % 2 ? '185/60 R15' : 'RADIAL', 0, 7); g.restore(); }
  g.fillStyle = '#9a9a9a'; for (const y of [30, 56, 198, 244]) g.fillRect(0, y, 1024, 2);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ color: '#141415', roughness: 0.88, bumpMap: t, bumpScale: 2.2 });
}

// ---------- rueda (eje = Z, cara exterior +Z) ----------
function buildWheel(spec) {
  const R = spec.wheelR, w = spec.tyreW, r = spec.rimR || 0.196, M = shared(), parts = [];
  const h = w / 2;
  const prof = [[r - 0.004, -h * 0.80], [r + 0.012, -h * 0.92], [r + 0.045, -h * 1.03], [R - 0.030, -h * 1.01], [R - 0.010, -h * 0.94], [R - 0.003, -h * 0.80], [R, -h * 0.4], [R, 0], [R, h * 0.4], [R - 0.003, h * 0.80], [R - 0.010, h * 0.94], [R - 0.030, h * 1.01], [r + 0.045, h * 1.03], [r + 0.012, h * 0.92], [r - 0.004, h * 0.80]];
  const tyre = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 56); tyre.rotateX(PI / 2);
  parts.push([tyre, M.tyre]);
  const barrel = new THREE.LatheGeometry([[r - 0.030, -h * 0.75], [r + 0.003, -h * 0.84], [r - 0.012, -h * 0.7], [r - 0.022, -h * 0.2], [r - 0.020, h * 0.45], [r - 0.010, h * 0.72], [r + 0.004, h * 0.84], [r + 0.006, h * 0.90], [r - 0.004, h * 0.92], [r - 0.012, h * 0.80], [r - 0.024, h * 0.62], [r - 0.034, h * 0.45]].map(p => new THREE.Vector2(p[0], p[1])), 56); barrel.rotateX(PI / 2);
  // cara de la llanta: campo implícito con n radios (o tapacubos con ranuras), aristas redondeadas
  const q = spec.rim, rr = r - .012, z0 = h * .80, sm = (a, b, k) => { const e = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - e * e * k / 4; }, sM = (a, b, k) => -sm(-a, -b, k);
  const dish = d => z0 - .022 * smooth(r * .98, .05, d) + .006 * smooth(.075, .055, d) - (q.crown || 0) * Math.sin(Math.min(1, d / rr) * PI);
  const face = (x, y, z) => {
    const d = Math.hypot(x, y), st = 2 * PI / q.n, a = Math.atan2(y, x), f = Math.abs(((a / st % 1) + 1.5) % 1 - .5) * st, u = d * Math.cos(f), v = d * Math.sin(f), t = Math.min(1, Math.max(0, (d - .045) / (rr - .045)));
    let e; if (q.cap) e = Math.max(d - rr, -Math.max(Math.abs(u - (q.u0 + q.u1) / 2) - (q.u1 - q.u0) / 2, Math.abs(v - (q.off || 0)) - q.w * (.7 + .3 * u / q.u1))); // disco macizo con ventanas
    else { e = v - (q.w0 + (q.w1 - q.w0) * t - q.pinch * Math.sin(t * PI)); if (q.slot && t > q.slot[0] - .2) e = sM(e, (q.slot[1] + (q.slot[2] - q.slot[1]) * (t - q.slot[0]) / (1 - q.slot[0])) - v - 9 * Math.max(0, q.slot[0] - t) * .02, .006); e = sm(e, d - (q.hub || .060), .022); e = sm(e, r - .020 - d, .014); }
    const zt = dish(d) - (q.rib ? q.rib * (v / .03) ** 2 : 0); let g = sM(e, Math.abs(z - zt + .010) - .010, .013); g = sM(g, d - r + .001, .006);
    g = sm(g, Math.hypot(d / .030, (z - z0 + .010) / .013) * .013 - .013, .009); // tapa central
    if (!q.cap) for (let i = 0; i < 4; i++) g = sM(g, .0085 - Math.hypot(x - Math.cos(i * PI / 2 + .4) * .045, y - Math.sin(i * PI / 2 + .4) * .045), .005); return g;
  };
  const wf = fgeo(face, [-r - .006, -r - .006, z0 - .052, r + .006, r + .006, z0 + .022], .0055, .0022); const M2 = q.cap || q.paint ? M.capPaint : M.alloy; parts.push([barrel, q.cap ? M.dark : M2], [wf, M2]);
  const bolts = []; for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(.0065, .0065, .012, 6); g.rotateX(PI / 2); g.translate(Math.cos(i * PI / 2 + .4) * .045, Math.sin(i * PI / 2 + .4) * .045, z0 - .034); bolts.push(g); } parts.push([mergeGeometries(bolts), M.alloyD]);
  const disc = new THREE.RingGeometry(0.065, 0.128, 40); disc.translate(0, 0, 0.012); parts.push([disc, M.disc]);
  const back = new THREE.CircleGeometry(r - 0.02, 32); back.translate(0, 0, -0.02); parts.push([back, M.dark]);
  const grp = new THREE.Group(); for (const [g, mt] of parts) { const m = new THREE.Mesh(g, mt); m.castShadow = mt === M.tyre; m.receiveShadow = true; if (g === wf) m.name = 'cara'; grp.add(m); }
  // girando deprisa los radios se funden: disco con la media de metal a cada radio y un resto de estrías que sigue dando vueltas
  const cover = []; for (let i = 0; i <= 48; i++) { const d = r * i / 48; let n = 0; for (let k = 0; k < 90; k++) { const a = k / 90 * 2 * PI, x = d * Math.cos(a), y = d * Math.sin(a); if (face(x, y, dish(d) - .010) < 0) n++; } cover.push(n / 90); }
  const tone = q.cap || q.paint ? 196 : 176, tx = cv(256, 256, (c, W) => { const im = c.createImageData(W, W), D = im.data; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * 2 - 1, y = (j + .5) / W * 2 - 1, d = Math.hypot(x, y), o = (j * W + i) * 4, f = Math.min(47.99, d * 48), k = f | 0, a = Math.atan2(y, x); const m = cover[k] + (cover[k + 1] - cover[k]) * (f - k), streak = m > .02 && m < .98 ? .10 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5) : 0, v = 14 + (tone - 14) * Math.min(1, Math.max(0, m * .92 + streak * m)); D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255; } c.putImageData(im, 0, 0); });
  tx.colorSpace = THREE.SRGBColorSpace; const seg = new THREE.LatheGeometry(Array.from({ length: 15 }, (_, i) => { const d = Math.max(.0005, (r - .004) * i / 14); return new THREE.Vector2(d, dish(d) + .002); }), 40); seg.rotateX(PI / 2); { const P = seg.attributes.position, U = seg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 + P.getX(i) / r / 2, .5 + P.getY(i) / r / 2); }
  const bl = new THREE.Mesh(seg, new THREE.MeshStandardMaterial({ map: tx, metalness: .35, roughness: .42, transparent: true, opacity: 0, side: THREE.DoubleSide })); bl.name = 'giro'; bl.visible = false; bl.receiveShadow = true; grp.add(bl); grp.userData.pitch = 2 * PI / q.n; grp.userData.near = wf; grp.userData.far = fgeo(face, [-r - .006, -r - .006, z0 - .052, r + .006, r + .006, z0 + .022], .014, .006); // de lejos, la misma llanta con menos triángulos
  return grp;
}

// ---------- SDF auxiliares para interior ----------
const box = (x, y, z, cx, cy, cz, a, b, c, r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const fgeo = (f, b, c, e) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };

const badges = {}; function badgeTex(id) {
  return badges[id] ||= cv(256, 256, (c) => {
    c.scale(2, 2); c.strokeStyle = c.fillStyle = '#eef0f2'; c.lineWidth = 15; c.lineJoin = 'miter';
    if (id === 'c3') for (const y of [58, 92]) { c.beginPath(); c.moveTo(24, y + 18); c.lineTo(64, y - 20); c.lineTo(104, y + 18); c.stroke(); }
    else if (id === 'fiesta') { const E = (a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(64, 64, a, b, 0, 0, 7); c.fill(); }; E(62, 26, '#e8eaec'); E(58, 22.5, '#0d2f7a'); c.strokeStyle = '#dfe3ea'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(64, 64, 54, 19, 0, 0, 7); c.stroke(); c.fillStyle = '#f4f6f8'; c.font = 'italic 700 34px "Brush Script MT","Segoe Script","Snell Roundhand",cursive'; c.textAlign = 'center'; c.fillText('Ford', 64, 75); }
    else if (id === 'ibiza') { // S de dos bandas
      const B = p => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); }; B([[20, 14], [108, 14], [108, 34], [48, 34], [48, 38], [108, 64], [108, 81], [20, 43]]); B([[108, 114], [20, 114], [20, 94], [80, 94], [80, 90], [20, 64], [20, 47], [108, 85]]); }
    else if (id === 'clio') { c.lineWidth = 17; c.beginPath(); c.moveTo(50, 12); c.lineTo(78, 12); c.lineTo(106, 64); c.lineTo(78, 116); c.lineTo(50, 116); c.lineTo(22, 64); c.closePath(); c.moveTo(64, 34); c.stroke(); c.lineWidth = 9; c.beginPath(); c.moveTo(64, 30); c.lineTo(83, 64); c.lineTo(64, 98); c.lineTo(45, 64); c.closePath(); c.stroke(); }
    else if (id === 'corsa') { c.lineWidth = 10; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, 72); c.lineTo(76, 72); c.lineTo(66, 60); c.lineTo(128, 56); c.lineTo(52, 56); c.lineTo(62, 68); c.closePath(); c.fill(); c.fillRect(6, 66, 66, 7); c.fillRect(56, 55, 66, 7); }
    else if (id === 'polo') { c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.stroke(); c.lineWidth = 9; c.beginPath(); c.moveTo(43, 17); c.lineTo(64, 60); c.lineTo(85, 17); c.stroke(); c.beginPath(); c.moveTo(20, 34); c.lineTo(45, 100); c.lineTo(64, 66); c.lineTo(83, 100); c.lineTo(108, 34); c.stroke(); }
    else if (id === 'punto') { c.fillStyle = '#e8ebee'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.fillStyle = '#17408f'; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill(); c.fillStyle = '#f4f6f8'; c.font = '700 36px "Arial Narrow", Arial'; c.textAlign = 'center'; c.fillText('FIAT', 64, 77); c.fillRect(30, 40, 68, 3); c.fillRect(30, 86, 68, 3); }
    else { // silueta rampante simplificada
      c.lineCap = c.lineJoin = 'round'; const P = (w, p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); c.stroke(); };
      P(27, [50, 88, 50, 66, 66, 44]); P(24, [66, 40, 72, 32, 80, 30]); P(13, [80, 30, 90, 28, 97, 34]); P(6, [58, 20, 52, 28, 48, 42]);
      P(11, [70, 56, 88, 60, 102, 50]); P(10, [64, 70, 84, 80, 100, 72]); P(14, [46, 94, 34, 104, 40, 116]); P(9, [40, 118, 46, 120, 54, 118]); P(13, [58, 92, 80, 92, 82, 108]); P(9, [82, 112, 88, 117, 96, 115]); P(6, [38, 88, 18, 84, 20, 60, 22, 46, 32, 44]);
    }
  });
}
const plateTex = t => cv(512, 112, (c, w, h) => { c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#123c9c'; c.fillRect(0, 0, 44, h); c.fillStyle = '#f7d21a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(22 + 13 * Math.cos(i * PI / 6), 36 + 13 * Math.sin(i * PI / 6), 2.2, 0, 7); c.fill(); } c.fillStyle = '#111'; c.font = 'bold 84px Arial Narrow, Arial'; c.textAlign = 'center'; c.fillText(t, 278, 86); c.lineWidth = 5; c.strokeStyle = '#111'; c.strokeRect(2, 2, w - 4, h - 4); });

// ---------- plantilla por modelo (geometrías compartidas) ----------
const cache = {};
function template(id) {
  if (cache[id]) return cache[id];
  const spec = MODELS[id], B = buildBody(spec), M = shared(), st = new THREE.Group(), painted = [];
  const add = (geo, m, sh) => { const o = new THREE.Mesh(geo, m); o.castShadow = !!sh; o.receiveShadow = true; st.add(o); return o; };
  const surfZ = (x, y) => { const h = B.hit('side', x, y); return h ? h[2] : spec.halfWidth; };
  const norm = q => B.grad(q[0], q[1], q[2]);
  // labio de paso de rueda + cuévanos
  const lipP = [], lipI = [];
  for (const A of spec.arch) for (const sz of [1, -1]) {
    const L = archPath(A, 0, .19).filter(([x, y]) => B.hit('side', x, y)), n0 = lipP.length / 3;
    L.forEach(([x, y], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = -Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const z = surfZ(x, y); lipP.push(x - nx * .002, y - ny * .002, sz * (z + 0.0010), x + nx * .004, y + ny * .004, sz * (z - 0.003), x + nx * .002, y + ny * .002, sz * (z - 0.05)); });
    for (let i = 0; i < L.length - 1; i++) for (const k of [0, 1]) { const a = n0 + i * 3 + k, b = a + 3; lipI.push(a, b, a + 1, a + 1, b, b + 1); }
    const W = archPath(A, .010, .19).filter(([x, y]) => B.hit('side', x, y)), wp = [], wi = [], zi = spec.halfWidth - 0.375; W.forEach(([x, y], i) => { wp.push(x, y, sz * zi, x, y, sz * (surfZ(x, y) - .02)); if (i) { const q = i * 2; wi.push(q - 2, q - 1, q, q - 1, q + 1, q); } });
    const well = new THREE.BufferGeometry(); well.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); well.setIndex(wi); well.computeVertexNormals(); add(well, M.dark);
    const sh = new THREE.Shape(); W.forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p)); const cap = new THREE.ShapeGeometry(sh); cap.translate(0, 0, sz * zi); add(cap, M.dark);
  }
  const lip = new THREE.BufferGeometry(); lip.setAttribute('position', new THREE.Float32BufferAttribute(lipP, 3)); lip.setIndex(lipI); lip.computeVertexNormals(); add(lip, M.lip);
  // ---- piezas en relieve que siguen la chapa
  const mats = { ...M, paint: null };
  const put = (g, mat) => mat === 'paint' ? painted.push(g) : add(g, mats[mat] || mat, true);
  const at = (view, a, b) => B.hit(view, a, b);
  const T3 = {
    B, put,
    // tira: camino en una vista, semiancho w (número o función de 0..1), grosor h
    ribbon(view, path, w, h, mat, o = {}) {
      const P = curve(path, false, 14), N = o.n || Math.max(12, Math.min(110, Math.round(P.length * 1.0))), K = 8; const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const LEN = cum.at(-1), wf = typeof w === 'function' ? w : () => w;
      const S = t => { const d = t * LEN; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; };
      for (const mz of o.single ? [1] : [1, -1]) {
        const pos = [], idx = []; const cap = o.square ? .0001 : (o.cap ?? wf(0) * .9) / LEN; let ok = true;
        for (let i = 0; i <= N; i++) {
          const t = (1 - Math.cos(i / N * PI)) / 2 * .5 + i / N * .5, c = S(t), e = S(Math.min(1, t + .01)), f = S(Math.max(0, t - .01)); let tx = e[0] - f[0], ty = e[1] - f[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; if (o.vertical) { tx = 1; ty = 0; }
          const q = Math.min(1, t / cap, (1 - t) / cap), end = o.square ? (i === 0 || i === N ? 0 : 1) : Math.sqrt(Math.max(0, 1 - (1 - q) ** 2)), W = wf(t) * (o.square ? 1 : .15 + .85 * end);
          for (let k = 0; k <= K; k++) { const s = Math.sin((k / K - .5) * PI), a = c[0] - ty * W * s, b = c[1] + tx * W * s; const H = at(view, a, b); if (!H) { ok = false; break; } const n = norm(H), z = (k === 0 || k === K ? -.003 : h * (1 - Math.abs(s) ** (o.flat || 5)) ** .5) * (o.square ? end : Math.min(1, .15 + end)) - (end ? 0 : .003); pos.push(H[0] + n[0] * z, H[1] + n[1] * z, mz * (H[2] + n[2] * z)); } if (!ok) break;
          if (i) for (let k = 0; k < K; k++) { const q = i * (K + 1) + k, r = q - K - 1; const flip = (mz < 0) !== !!o.flip; flip ? idx.push(r, q, r + 1, r + 1, q, q + 1) : idx.push(r, r + 1, q, r + 1, q + 1, q); }
        }
        if (!ok) { console.warn('tira fuera de la carrocería', spec.id, view, JSON.stringify(path)); return; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        // orienta hacia fuera
        const c = Math.floor(N / 2) * (K + 1) + K / 2, G = norm([pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]]), nn = g.attributes.normal; if (nn.getX(c) * G[0] + nn.getY(c) * G[1] + nn.getZ(c) * G[2] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); } put(g, mat);
      }
    },
    // placa de contorno libre pegada a la superficie
    slab(view, pts, h, mat, o = {}) {
      const sh = new THREE.Shape(); const Q = o.raw ? pts : curve(pts, true, 6); Q.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); for (const hh of o.holes || []) { const c = new THREE.Path(); (o.raw ? hh : curve(hh, true, 6)).forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); sh.holes.push(c); }
      const bv = Math.min(h * .45, .004), g0 = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.0005, h - bv) + .004, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelOffset: -bv, bevelSegments: 3, curveSegments: 6 }), p0 = g0.attributes.position;
      for (const mz of o.single ? [1] : [1, -1]) { const p = new Float32Array(p0.count * 3); const c0 = o.plane && at(view, ...o.plane), n0 = c0 && norm(c0); for (let i = 0; i < p0.count; i++) { let H, n; if (c0) { n = n0; const da = p0.getX(i) - o.plane[0], db = p0.getY(i) - o.plane[1]; H = [c0[0] - (n0[1] * db + n0[2] * da) / n0[0], c0[1] + db, c0[2] + da]; } else { H = at(view, p0.getX(i), p0.getY(i)) || [0, 0, 0]; n = norm(H); } const z = p0.getZ(i) - .004; p[i * 3] = H[0] + n[0] * z; p[i * 3 + 1] = H[1] + n[1] * z; p[i * 3 + 2] = mz * (H[2] + n[2] * z); }
        let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g = mergeVertices(g, 2e-4); g.computeVertexNormals(); g = g.toNonIndexed(); const flip = (view === 'side' || view === 'top' ? view === 'top' : view === 'front') !== (mz < 0); if (flip) { const a = g.attributes.position.array, n = g.attributes.normal.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { let t = a[i + k]; a[i + k] = a[i + 3 + k]; a[i + 3 + k] = t; t = n[i + k]; n[i + k] = n[i + 3 + k]; n[i + 3 + k] = t; } for (let i = 0; i < n.length; i++) n[i] *= -1; } put(g, mat); }
    },
    ball(p, r, mat, sc = [1, 1, 1]) { for (const s of [1, -1]) { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(...sc); g.translate(p[0], p[1], s * p[2]); put(g, mat); if (!p[2]) break; } },
    surf: at, norm,
  };
  if (spec.trim) spec.trim(T3);
  add(B.floor, M.dark, true);
  const pan = new THREE.BoxGeometry(2.8, 0.08, 0.86); pan.translate(0.06, 0.255, 0); add(pan, M.dark, true);
  // faros: cubeta + parábolas + bombilla
  const bk = B.bucket.clone(), bp = bk.attributes.position, bn = bk.attributes.normal; for (let i = 0; i < bp.count; i++) { const d = spec.lamps.bucket; bp.setXYZ(i, bp.getX(i) - bn.getX(i) * d * 0.7 - d * 0.25, bp.getY(i) - bn.getY(i) * d * 0.6, bp.getZ(i) - bn.getZ(i) * d * 0.7); }
  bk.computeVertexNormals(); const bucketGeo = bk;
  const refl = new THREE.LatheGeometry([[0.004, -0.060], [0.25, -0.056], [0.5, -0.042], [0.72, -0.020], [0.88, 0.004], [1, 0.030], [1.05, 0.034], [1.07, 0.028]].map((p, i) => new THREE.Vector2(p[0], p[1])), 28);
  const bulbs = [];
  for (const L of spec.lamps.front) for (const s of [1, -1]) {
    const q0 = B.hit('front', L.p[2] + L.r * 0.9, L.p[1]) || L.p, q = [q0[0] + 0.045 - (L.back || 0), 0, 0]; const g = refl.clone(); g.scale(L.r, 1, L.r); g.rotateZ(-PI / 2); g.rotateY(-s * 0.12); g.translate(q[0] - 0.050 - L.r * 0.45, L.p[1], s * L.p[2]); add(g, M.reflector);
    const cp = new THREE.SphereGeometry(L.r * .24, 16, 10); cp.scale(.8, 1, 1); cp.translate(q[0] - .064 - L.r * .45, L.p[1], s * L.p[2]); add(cp, M.chrome); const b = new THREE.TorusGeometry(L.r * .30, L.r * .05, 8, 24); b.rotateY(PI / 2); b.translate(q[0] - 0.078 - L.r * 0.45, L.p[1], s * L.p[2]); bulbs.push(b);
  }
  // retrovisores
  const MS = spec.mirrorShape || [1, 1, 1, .045, .012]; const mirrors = []; const [mx, my, mz] = spec.mirror;
  const mf = (x, y, z) => { const a = box(x + 0.25 * (z) * 0.4, y - 0.012, z, 0, 0, 0, (0.052 - 0.02 * smooth(-0.02, 0.10, z)) * MS[0], (0.062 - MS[4] * smooth(0, 0.11, z)) * MS[1], 0.105 * MS[2], MS[3]); return a; };
  const mgeo = fgeo(mf, [-0.12, -0.10, -0.14, 0.12, 0.12, 0.14], 0.014);
  const baseY = my + 0.03, zS = surfZ(mx, baseY);
  for (const s of [1, -1]) {
    const g = mgeo.clone(); if (s < 0) { g.scale(1, 1, -1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    g.translate(mx + 0.01, baseY + 0.035, s * (zS + 0.145)); put(g, spec.mirrorPaint ? 'paint' : 'plastic');
    const arm = fgeo((x, y, z) => box(x - .10 * z, y - .25 * z, z, 0, 0, 0, .032, .018, .070, .016), [-.06, -.06, -.09, .06, .06, .09], .009).scale(1, 1, s); if (s < 0) { const ix = arm.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } arm.translate(mx + .015, baseY + .002, s * (zS + .035)); put(arm, 'black');
    const ms = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, e = (v, k) => Math.sign(v) * Math.abs(v) ** 0.55 * k; i ? ms.lineTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])) : ms.moveTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])); } const gl = new THREE.ShapeGeometry(ms); gl.rotateY(-PI / 2 - s * 0.10); gl.translate(mx - 0.045, baseY + 0.046, s * (zS + 0.140)); const uv = gl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - uv.getX(i) / (.160 * MS[2]), .5 + uv.getY(i) / (.088 * MS[1])); mirrors.push({ side: s < 0 ? 'L' : 'R', geo: gl, pos: [mx - 0.05, baseY + 0.046, s * (zS + 0.17)] });
  }
  // matrículas, escape, insignias, limpiaparabrisas, antena
  const pm = std('#fff', 0.45, 0, { map: plateTex(spec.plate) });
  for (const [p, s] of [[spec.plateF, 1], [spec.plateR, -1]]) { const h = B.hit(s > 0 ? 'front' : 'rear', 0, p[1]); const o = add(new THREE.BoxGeometry(0.52, 0.112, 0.010), pm); o.position.set(h[0] + s * 0.012, p[1], 0); o.rotation.order = 'YXZ'; o.rotation.y = s * PI / 2; if (s < 0) o.rotation.x = -spec.plateRtilt; else o.rotation.x = -0.05; }
  const ex = new THREE.CylinderGeometry(0.026, 0.026, 0.16, 20, 1, true); ex.rotateZ(PI / 2 - 0.06); ex.translate(...[spec.exhaust[0] + 0.01, spec.exhaust[1], spec.exhaust[2]]); add(ex, M.exhaust);
  const decal = (tx, w, h, view, a, b, off = 0.003) => { const q = B.hit(view, a, b), n = norm(q), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, metalness: 0.9, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(q[0] + n[0] * off, q[1] + n[1] * off, q[2] + n[2] * off); o.lookAt(o.position.x + n[0], o.position.y + n[1], o.position.z + n[2]); st.add(o); return o; };
  const word = (t, st2 = '900 italic 92px Arial') => cv(512, 128, (c, w, h) => { c.font = st2; c.textAlign = 'center'; c.fillStyle = '#e9ecef'; c.fillText(t, w / 2, 98); });
  for (const [t, view, a, b, w, h, off, st2] of spec.badges) decal(t[0] === '#' ? word(t.slice(1), st2) : badgeTex(t), w, h, view, a, b, off ?? .003);
  const cowl = spec.cowl;
  for (const [z0, len] of [[-0.50, 0.58], [0.10, 0.44]]) { const pts = []; for (let i = 0; i <= 10; i++) { const z = z0 + len * i / 10, x = cowl - 0.20 * (Math.abs(z) / 0.66) ** 2.2 - 0.055 * i / 10, q = B.hit('top', x, z); pts.push(new THREE.Vector3(q[0], q[1] + 0.011, z)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0055, 6); add(g, M.black); }
  { const [z0, z1, y0, y1] = spec.rwiper, pts = []; for (let i = 0; i <= 10; i++) { const h = B.hit('rear', z0 + (z1 - z0) * i / 10, y0 + (y1 - y0) * i / 10); pts.push(new THREE.Vector3(h[0] - 0.012 - .006 * Math.sin(i / 10 * PI), h[1], h[2] * 0 + z0 + (z1 - z0) * i / 10)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0065, 7), M.black); const h = B.hit('rear', z0, y0), g = new THREE.SphereGeometry(.024, 16, 10); g.scale(.7, 1, 1); g.translate(h[0] - .004, h[1], z0); add(g, M.black); }
  { const [ax, ay] = spec.antenna, h = B.hit('top', ax, 0)[1], g = new THREE.CylinderGeometry(0.0015, 0.0035, 0.42, 6); g.translate(0, 0.21, 0); g.rotateZ(spec.antenna[2] ?? 0.95); g.translate(ax, h, 0); add(g, M.black); const b = new THREE.SphereGeometry(0.018, 10, 8); b.scale(1.5, 0.7, 1); b.translate(ax, h, 0); add(b, M.black); }
  // tercera luz de freno
  { const y = spec.third, q = B.hit('rear', 0, y); const g = new THREE.BoxGeometry(0.012, 0.016, 0.24); g.translate(q[0] - (spec.thirdOut ?? .001), y, 0); st.userData.third = g; }
  const inter = buildInterior(spec, B, badgeTex);
  const wheel = buildWheel(spec);
  if (!painted.length) painted.push(new THREE.BoxGeometry(.001, .001, .001).translate(0, .5, 0));
  const paintedGeo = mergeGeometries(painted.map(g => { g = g.index ? g.toNonIndexed() : g; const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); return o; }));
  // agrupar piezas estáticas por material
  const by = new Map(), rest = [];
  st.updateMatrixWorld(true);
  for (const o of st.children) { if (o.material.map || o.material.transparent) { rest.push(o); continue; } const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), g = new THREE.BufferGeometry(); g.setAttribute('position', g0.attributes.position.clone()); g.setAttribute('normal', g0.attributes.normal.clone()); g.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); }
  return cache[id] = { spec, B, statics: [...by].map(([m, l]) => [mergeGeometries(l), m]), rest, bulbs: mergeGeometries(bulbs), third: st.userData.third, paintedGeo, inter, wheel, mirrors, bucketGeo };
}

const BQ = new THREE.Quaternion(), BX = new THREE.Vector3(1, 0, 0), BY = new THREE.Vector3(0, 1, 0);
export function createCar(id, color) {
  const T = template(id), { spec, B } = T, root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const paint = paintMaterial(B.maps, color), glass = glassMaterial(B.maps, 0.5, 1), lampGlass = glassMaterial(B.maps, 0.06, 0.9);
  paint.userData.u.uRoof.value.fromArray(T.inter.roof); paint.userData.u.uBelt.value = spec.beltY + 0.10;
  B.body.boundingBox || B.body.computeBoundingBox(); const U = damageUniforms(B.body.boundingBox, spec.axle, spec.wheelR, spec.halfWidth), own = new Map(), hurt = m => { if (!own.has(m)) own.set(m, damageable(m.clone(), U)); return own.get(m); }; damageable(paint, U, 'paint'); damageable(glass, U, 'glass'); damageable(lampGlass, U, 'lens');
  const body = new THREE.Mesh(B.body, paint); body.customDepthMaterial = damageable(cutDepth(B.maps), U); body.receiveShadow = true; chassis.add(body);
  // la sombra la proyecta la malla sencilla: mismo contorno con doce veces menos triángulos
  const shade = new THREE.Mesh(B.low.body, MeshShade.m ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); shade.customDepthMaterial = body.customDepthMaterial; shade.castShadow = true; chassis.add(shade);
  chassis.add(new THREE.Mesh(T.bucketGeo, damageable(bucketMaterial(B.maps, spec.lampWall), U)));
  const pMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide }); damageable(pMat, U);
  const pp = new THREE.Mesh(T.paintedGeo, pMat); pp.castShadow = true; chassis.add(pp);
  for (const [g, m] of T.statics) { const o = new THREE.Mesh(g, hurt(m)); o.castShadow = false; o.receiveShadow = true; chassis.add(o); }
  for (const r of T.rest) { const o = r.clone(); o.material = hurt(r.material); chassis.add(o); }
  const bulbM = new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: 0.1, emissive: '#cfe0f0', emissiveIntensity: 0.4 }); damageable(bulbM, U); chassis.add(new THREE.Mesh(T.bulbs, bulbM));
  const thirdM = new THREE.MeshStandardMaterial({ color: '#5a0406', emissive: '#ff1a10', emissiveIntensity: 0 }); damageable(thirdM, U); chassis.add(new THREE.Mesh(T.third, thirdM));
  const lampM = new THREE.Mesh(B.lamp, lampGlass); lampM.renderOrder = 3; chassis.add(lampM);
  const glassM = new THREE.Mesh(B.glass, glass); glassM.renderOrder = 4; chassis.add(glassM);
  // interior propio (el volante y el cuadro son individuales)
  const inter = T.inter.group.clone(true); chassis.add(inter);
  const inShadow = []; inter.traverse(o => { if (o.castShadow) { inShadow.push(o); o.castShadow = false; } }); // solo hace falta dentro
  let steer = null, idx = []; T.inter.group.traverse(o => idx.push(o)); let i = 0; inter.traverse(o => { if (idx[i] === T.inter.steer) steer = o; i++; });
  const mir = { C: inter.getObjectByName('mirrorC') }, mirPos = { C: [spec.eye[0] - .1, spec.eye[1] + .06, 0] };
  for (const q of T.mirrors) { const o = mir[q.side] = new THREE.Mesh(q.geo, shared().mirror); chassis.add(o); mirPos[q.side] = q.pos; }
  const wheels = [];
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), w = T.wheel.clone(); if (sz < 0) w.rotation.y = PI; spin.add(w); pivot.add(spin);
    const bl = w.getObjectByName('giro'); bl.material = bl.material.clone(); const cal = new THREE.Mesh(CAL ||= calGeo(), shared().calliper); if (sz < 0) cal.rotation.y = PI; cal.position.z = 0; pivot.add(cal);
    pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot); wheels.push({ x: sx * spec.axle, z: sz * spec.track, pivot, spin, wheel: w, face: w.getObjectByName('cara'), blur: bl, front: sx > 0, side: sz });
  }
  return {
    id, spec, root, chassis, body, mirPos, wheels, steer, interior: inter, cluster: T.inter.cluster, paint,
    setColor(c) { paint.color.set(c); pMat.color.set(c); },
    // giro de una rueda: ángulo acumulado (rad) y velocidad (rad/s). La pantalla solo enseña un giro si los radios avanzan menos de medio hueco por imagen:
    // más deprisa parecerían parados o hacia atrás, así que el giro visible se satura ahí y encima se funde un velo de movimiento que deja ver los radios.
    spin(i, angle, speed) {
      const w = wheels[i], cap = T.wheel.userData.pitch * .30, d = angle - (w.last ?? angle); w.last = angle; w.va = (w.va || 0) + (Math.abs(d) < 40 ? cap * Math.tanh(d / cap) : 0);
      const lim = T.wheel.userData.pitch * 30, k = .60 * Math.max(0, Math.min(1, (Math.abs(speed) - lim * .5) / 70)); w.blur.visible = k > .01; w.blur.material.opacity = k; w.spin.rotation.z = -w.va; w.blur.rotation.z = 0;
    },
    // d: daños del motor de física, o null para un coche nuevo
    setDamage(d) {
      this.dv = d ? d.version : -1; this.bent = d && (d.toe.some(q => q) ? d : null); U.uOn.value = d && (d.level > 0 || d.scrape.some(q => q > .02) || d.partLevel('glass') > 0) ? 1 : 0;
      for (let i = 0; i < ZONES; i++) { U.uCr.value[i] = d ? d.ratio(i) : 0; U.uSc.value[i] = d ? d.scrape[i] : 0; U.uGl.value[i] = d ? d.ratio(i, 'glass') : 0; }
    },
    /** Rueda torcida: caída y convergencia. `steered`: la dirección ya lleva la convergencia delantera. */
    bend(i, steered) { const b = this.bent; if (!b) return; const q = wheels[i].pivot.quaternion; if (!steered || i > 1) q.multiply(BQ.setFromAxisAngle(BY, -b.toe[i])); q.multiply(BQ.setFromAxisAngle(BX, (i % 2 ? -1 : 1) * b.camber[i])); },
    // a distancia, malla ligera
    setFar(v) { if (this.far === v) return; this.far = v; body.geometry = v ? B.low.body : B.body; glassM.geometry = v ? B.low.glass : B.glass; for (const w of wheels) w.face.geometry = T.wheel.userData[v ? 'far' : 'near']; },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (this.mt === t) return; this.mt = t; for (const k in mir) mir[k].material = t ? t[k].mat : k === 'C' ? T.inter.mirror : shared().mirror; },
    setBrake(v) { paint.userData.u.uBrake.value = v; thirdM.emissiveIntensity = v * 4; },
    setCockpit(v) { for (const o of inShadow) o.castShadow = v; glass.userData.u.uTint.value = v ? 0.04 : 0.5; glass.userData.u.uSpec.value = v ? 0.10 : 1; paint.userData.u.uInside.value = v ? 1.0 : 0.35; },
    dispose() { paint.dispose(); glass.dispose(); lampGlass.dispose(); pMat.dispose(); bulbM.dispose(); thirdM.dispose(); own.forEach(m => m.dispose()); },
  };
}
let CAL; function calGeo() { const s = new THREE.Shape(); s.absarc(0, 0, 0.142, 0.6, 1.7); s.absarc(0, 0, 0.085, 1.7, 0.6, true); const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.018); return g; }

