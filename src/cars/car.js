// Monta un coche completo: carrocería, cristales, faros, ruedas, interior y luces.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildBody, meshField, smooth } from './body.js';
import { C3 } from './c3.js';
import { P206 } from './p206.js';
import { buildInterior, drawCluster } from './interior.js';
export { drawCluster };

export const MODELS = { c3: C3, p206: P206 };
const PI = Math.PI;

// ---------- materiales ----------
export function paintMaterial(maps, color) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true, envMapIntensity: 1 });
  m.userData.u = { tDetail: { value: maps.detail }, tAux: { value: maps.aux }, uBrake: { value: 0 }, uFlake: { value: 1 }, uInside: { value: 0.35 }, uRoof: { value: new THREE.Vector3(.4, .4, .4) }, uBelt: { value: 1 } };
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tDetail, tAux; uniform float uBrake, uFlake, uInside, uBelt; uniform vec3 uRoof; varying vec3 vObj; vec4 gDet, gAux; float gPaint;
        float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <map_fragment>', `gDet = texture2D(tDetail, vUv); gAux = texture2D(tAux, vUv); gPaint = gDet.a;
        if (!gl_FrontFacing) gPaint = 0.0;
        diffuseColor.rgb = mix(gDet.rgb, diffuseColor.rgb, gPaint); diffuseColor.a = 1.0 - gAux.r;
        if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.030, 0.032, 0.036), uRoof * (.93 + .14 * h31(floor(vObj * 1400.0))), smoothstep(uBelt, uBelt + .05, vObj.y)) * mix(.5, 1.0, uInside);`)
      .replace('#include <roughnessmap_fragment>', `float fl = h31(floor(vObj * 900.0));
        float roughnessFactor = gl_FrontFacing ? mix(gAux.g, roughness + (fl - .5) * .12 * uFlake, gPaint) : 0.95;`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = gl_FrontFacing ? mix(gAux.a, metalness, gPaint) : 0.0;`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        material.clearcoat *= gl_FrontFacing ? max(gPaint, step(gAux.g, .12)) : 0.0;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gDet.rgb * gAux.b * (uBrake * 5.0 + 0.10) * (gl_FrontFacing ? 1.0 : 0.0);`)
      .replace('#include <opaque_fragment>', `if (!gl_FrontFacing) outgoingLight = min(outgoingLight * .62, vec3(.75)); 
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'paint3';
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
    alloy: std('#b9bdc2', 0.28, 0.9), alloyD: std('#2b2d30', 0.5, 0.7), disc: std('#8a8d90', 0.35, 0.9, { side: THREE.DoubleSide }), calliper: std('#3a3c3f', 0.6, 0.4),
    tyre: tyreMat(), cloth: std('#2a2d33', 0.95, 0, { envMapIntensity: 1.4 }), cloth2: std('#3d424a', 0.95), dash: std('#3a3d43', 0.85, 0, { envMapIntensity: 1.5 }), trim: std('#3b3e43', 0.55, 0.2),
    bucket: std('#5f666d', 0.5, 0.45, { side: THREE.DoubleSide }), lip: std('#0a0a0b', 0.8, 0, { side: THREE.DoubleSide }), reflector: std('#f2f5f8', 0.42, 1, { side: THREE.DoubleSide, emissive: '#8fa0b0', emissiveIntensity: 0.22 }), exhaust: std('#77797c', 0.3, 1, { side: THREE.DoubleSide }), mirror: std('#dfe6ee', 0.02, 1),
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
  const R = spec.wheelR, w = spec.tyreW, r = 0.196, M = shared(), parts = [];
  const h = w / 2;
  const prof = [[r - 0.004, -h * 0.80], [r + 0.012, -h * 0.92], [r + 0.045, -h * 1.03], [R - 0.035, -h * 1.0], [R - 0.012, -h * 0.90], [R - 0.003, -h * 0.72], [R, -h * 0.4], [R, 0], [R, h * 0.4], [R - 0.003, h * 0.72], [R - 0.012, h * 0.90], [R - 0.035, h * 1.0], [r + 0.045, h * 1.03], [r + 0.012, h * 0.92], [r - 0.004, h * 0.80]];
  const tyre = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 56); tyre.rotateX(PI / 2);
  parts.push([tyre, M.tyre]);
  const barrel = new THREE.LatheGeometry([[r - 0.030, -h * 0.75], [r + 0.003, -h * 0.84], [r - 0.012, -h * 0.7], [r - 0.022, -h * 0.2], [r - 0.020, h * 0.45], [r - 0.010, h * 0.72], [r + 0.004, h * 0.84], [r + 0.006, h * 0.90], [r - 0.004, h * 0.92], [r - 0.012, h * 0.80], [r - 0.024, h * 0.62], [r - 0.034, h * 0.45]].map(p => new THREE.Vector2(p[0], p[1])), 56); barrel.rotateX(PI / 2);
  const alloy = [barrel]; const dish = rr => h * 0.80 - 0.020 * smooth(r * 0.95, 0.03, rr) - 0.012 * smooth(0.1, 0.02, rr);
  const spoke = (pts, n, off = 0) => {
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
    const g0 = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.0045, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 6 });
    for (let i = 0; i < n; i++) { const g = g0.clone(); g.rotateZ(i / n * 2 * PI + off); const P = g.attributes.position; for (let k = 0; k < P.count; k++) P.setZ(k, P.getZ(k) - 0.018 + dish(Math.hypot(P.getX(k), P.getY(k)))); g.computeVertexNormals(); g.deleteAttribute('uv'); alloy.push(g); }
  };
  const rr = r - 0.022;
  if (spec.rim === 'c3') { // 8 radios finos
    const p = []; for (let i = 0; i <= 8; i++) { const t = i / 8, q = 0.045 + (rr - 0.045) * t; p.push([q, 0.014 - 0.004 * Math.sin(t * PI) + 0.010 * t * t]); } spoke([...p, ...p.slice().reverse().map(a => [a[0], -a[1]])], 8);
  } else { // 5 radios anchos con hendidura
    const p = [], q = []; for (let i = 0; i <= 8; i++) { const t = i / 8, d = 0.045 + (rr - 0.045) * t; p.push([d, 0.026 - 0.006 * Math.sin(t * PI) + 0.018 * t * t]); q.push([d, 0.004 + 0.012 * t * t]); }
    spoke([...p, ...q.slice(3).reverse(), ...q.slice(3).map(a => [a[0], -a[1]]), ...p.slice().reverse().map(a => [a[0], -a[1]])], 5);
  }
  const hub = new THREE.LatheGeometry([[0.0, h * 0.80 + 0.004], [0.022, h * 0.80 + 0.003], [0.030, h * 0.80 - 0.004], [0.052, h * 0.80 - 0.012], [0.062, h * 0.80 - 0.03], [0.062, 0]].map(p => new THREE.Vector2(p[0], p[1])), 28); hub.rotateX(PI / 2); alloy.push(hub);
  const strip = a => a.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; });
  parts.push([mergeGeometries(strip(alloy)), M.alloy]);
  const bolts = []; for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(0.0085, 0.0085, 0.012, 6); g.rotateX(PI / 2); g.translate(Math.cos(i * PI / 2 + .4) * 0.040, Math.sin(i * PI / 2 + .4) * 0.040, h * 0.80 - 0.004); bolts.push(g); }
  parts.push([mergeGeometries(strip(bolts)), M.alloyD]);
  const disc = new THREE.RingGeometry(0.065, 0.128, 40); disc.translate(0, 0, 0.012); parts.push([disc, M.disc]);
  const back = new THREE.CircleGeometry(r - 0.02, 32); back.translate(0, 0, -0.02); parts.push([back, M.dark]);
  const grp = new THREE.Group(); for (const [g, mt] of parts) { const m = new THREE.Mesh(g, mt); m.castShadow = mt === M.tyre; m.receiveShadow = true; grp.add(m); }
  return grp;
}

// ---------- SDF auxiliares para interior ----------
const box = (x, y, z, cx, cy, cz, a, b, c, r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const fgeo = (f, b, c) => { const m = meshField(f, b, c), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };

function badgeTex(id) {
  return cv(128, 128, (c) => {
    c.strokeStyle = c.fillStyle = '#eef0f2'; c.lineWidth = 15; c.lineJoin = 'miter';
    if (id === 'c3') for (const y of [58, 92]) { c.beginPath(); c.moveTo(24, y + 18); c.lineTo(64, y - 20); c.lineTo(104, y + 18); c.stroke(); }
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
  const lipP = [], lipI = []; let n0 = 0;
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const cx = sx * spec.axle, N = 40, R = spec.archR; n0 = lipP.length / 3;
    for (let i = 0; i <= N; i++) { const a = -0.30 + (PI + 0.60) * i / N, y = Math.max(0.17, spec.archY + R * Math.sin(a)), x = cx + R * Math.cos(a), z = surfZ(x, y); lipP.push(x, y, sz * (z + 0.0015), cx + (R - 0.004) * Math.cos(a), y, sz * (z - 0.004), cx + (R - 0.002) * Math.cos(a), y, sz * (z - 0.045)); }
    for (let i = 0; i < N; i++) for (const k of [0, 1]) { const a = n0 + i * 3 + k, b = a + 3; lipI.push(a, b, a + 1, a + 1, b, b + 1); }
    const wp = [], wi = [], Rw = R + 0.012; for (let i = 0; i <= 28; i++) { const a = -0.32 + (PI + 0.64) * i / 28; for (const z of [spec.halfWidth - 0.375, spec.halfWidth - 0.030]) wp.push(cx + Rw * Math.cos(a), spec.archY + Rw * Math.sin(a), sz * z); if (i < 28) wi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const well = new THREE.BufferGeometry(); well.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); well.setIndex(wi); well.computeVertexNormals(); add(well, M.dark);
    const cap = new THREE.CircleGeometry(R + 0.012, 28, -0.32, PI + 0.64); cap.translate(cx, spec.archY, sz * (spec.halfWidth - 0.375)); add(cap, M.dark);
  }
  const lip = new THREE.BufferGeometry(); lip.setAttribute('position', new THREE.Float32BufferAttribute(lipP, 3)); lip.setIndex(lipI); lip.computeVertexNormals(); add(lip, M.lip);
  add(B.floor, M.dark, true);
  const pan = new THREE.BoxGeometry(3.2, 0.10, 0.92); pan.translate(0.05, 0.235, 0); add(pan, M.dark, true);
  // faros: cubeta + parábolas + bombilla
  const bk = B.bucket.clone(), bp = bk.attributes.position, bn = bk.attributes.normal; for (let i = 0; i < bp.count; i++) { const d = spec.lamps.bucket; bp.setXYZ(i, bp.getX(i) - bn.getX(i) * d * 0.7 - d * 0.25, bp.getY(i) - bn.getY(i) * d * 0.6, bp.getZ(i) - bn.getZ(i) * d * 0.7); }
  bk.computeVertexNormals(); add(bk, M.bucket);
  const refl = new THREE.LatheGeometry([[0.004, -0.055], [0.3, -0.045], [0.6, -0.025], [0.85, 0.005], [1, 0.03], [1.08, 0.032]].map((p, i) => new THREE.Vector2(p[0], p[1])), 28);
  const bulbs = [];
  for (const L of spec.lamps.front) for (const s of [1, -1]) {
    const q0 = B.hit('front', L.p[2] + L.r * 0.95, L.p[1]) || L.p, q = [q0[0] + 0.045, 0, 0]; const g = refl.clone(); g.scale(L.r, 1, L.r); g.rotateZ(-PI / 2); g.rotateY(-s * 0.12); g.translate(q[0] - 0.050 - L.r * 0.45, L.p[1], s * L.p[2]); add(g, M.reflector);
    const b = new THREE.SphereGeometry(L.r * 0.13, 12, 8); b.translate(q[0] - 0.075 - L.r * 0.45, L.p[1], s * L.p[2]); bulbs.push(b);
  }
  // retrovisores
  const mirrors = []; const [mx, my, mz] = spec.mirror;
  const mf = (x, y, z) => { const a = box(x + 0.25 * (z) * 0.4, y - 0.012, z, 0, 0, 0, 0.052 - 0.02 * smooth(-0.02, 0.10, z), 0.062 - 0.012 * smooth(0, 0.11, z), 0.105, 0.045); return a; };
  const mgeo = fgeo(mf, [-0.12, -0.10, -0.14, 0.12, 0.12, 0.14], 0.014);
  const baseY = my + 0.03, zS = surfZ(mx, baseY);
  for (const s of [1, -1]) {
    const g = mgeo.clone(); if (s < 0) { g.scale(1, 1, -1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    g.translate(mx + 0.01, baseY + 0.035, s * (zS + 0.145)); painted.push(g);
    const arm = new THREE.BoxGeometry(0.06, 0.035, 0.12); arm.translate(mx + 0.02, baseY - 0.005, s * (zS + 0.03)); add(arm, M.black, true);
    const ms = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, e = (v, k) => Math.sign(v) * Math.abs(v) ** 0.55 * k; i ? ms.lineTo(e(Math.cos(a), 0.080), e(Math.sin(a), 0.044)) : ms.moveTo(e(Math.cos(a), 0.080), e(Math.sin(a), 0.044)); } const gl = new THREE.ShapeGeometry(ms); gl.rotateY(-PI / 2 - s * 0.10); gl.translate(mx - 0.045, baseY + 0.046, s * (zS + 0.140)); const uv = gl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - uv.getX(i) / .160, .5 + uv.getY(i) / .088); mirrors.push({ side: s < 0 ? 'L' : 'R', geo: gl, pos: [mx - 0.05, baseY + 0.046, s * (zS + 0.17)] });
  }
  // manetas
  for (const [hx, hy] of spec.handles) for (const s of [1, -1]) {
    const z = surfZ(hx, hy), g = new THREE.CapsuleGeometry(0.0125, 0.135, 6, 12); g.rotateZ(PI / 2); g.scale(1, 1.15, 0.9); g.translate(hx, hy, s * (z + 0.022));
    spec.handlePaint ? painted.push(g) : add(g, M.black);
    for (const e of [-0.065, 0.065]) { const p = new THREE.CylinderGeometry(0.010, 0.012, 0.03, 8); p.rotateX(PI / 2); p.translate(hx + e, hy, s * (z + 0.008)); add(p, M.black); }
    const cup = new THREE.SphereGeometry(0.045, 16, 10); cup.scale(1.3, 0.62, 0.12); cup.translate(hx, hy, s * z); add(cup, M.black);
  }
  // matrículas, escape, insignias, limpiaparabrisas, antena
  const pm = std('#fff', 0.45, 0, { map: plateTex(spec.id === 'c3' ? 'C3 2007' : '206 2007') });
  for (const [p, s] of [[spec.plateF, 1], [spec.plateR, -1]]) { const h = B.hit(s > 0 ? 'front' : 'rear', 0, p[1]); const o = add(new THREE.BoxGeometry(0.52, 0.112, 0.010), pm); o.position.set(h[0] + s * 0.012, p[1], 0); o.rotation.order = 'YXZ'; o.rotation.y = s * PI / 2; if (s < 0) o.rotation.x = -spec.plateRtilt; else o.rotation.x = -0.05; }
  const ex = new THREE.CylinderGeometry(0.026, 0.026, 0.16, 20, 1, true); ex.rotateZ(PI / 2 - 0.06); ex.translate(...[spec.exhaust[0] + 0.01, spec.exhaust[1], spec.exhaust[2]]); add(ex, M.exhaust);
  const decal = (tx, w, h, view, a, b, off = 0.003) => { const q = B.hit(view, a, b), n = norm(q), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, metalness: 0.9, roughness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 })); o.position.set(q[0] + n[0] * off, q[1] + n[1] * off, q[2] + n[2] * off); o.lookAt(o.position.x + n[0], o.position.y + n[1], o.position.z + n[2]); st.add(o); return o; };
  const word = (t, st2 = '900 italic 92px Arial') => cv(512, 128, (c, w, h) => { c.font = st2; c.textAlign = 'center'; c.fillStyle = '#e9ecef'; c.fillText(t, w / 2, 98); });
  decal(badgeTex(spec.id), 0.095, 0.095, 'rear', 0, spec.badgeR[1]);
  if (spec.id === 'p206') { decal(badgeTex('p206'), 0.10, 0.10, 'front', 0, 0.655, 0.006); decal(word('206', '900 92px Arial'), 0.20, 0.05, 'rear', -0.40, 0.80); decal(word('PEUGEOT', '700 84px Arial'), 0.20, 0.05, 'rear', 0.38, 0.80); }
  else { decal(word('C3', '900 100px Arial'), 0.20, 0.05, 'rear', -0.38, 0.895); decal(word('CITROËN', '700 80px Arial'), 0.20, 0.05, 'rear', 0.36, 0.895); }
  const cowl = spec.id === 'c3' ? 1.0 : 0.94;
  for (const [z0, len] of [[-0.50, 0.58], [0.10, 0.44]]) { const pts = []; for (let i = 0; i <= 10; i++) { const z = z0 + len * i / 10, x = cowl - 0.10 * (Math.abs(z) / 0.6) ** 2 - 0.055 * i / 10 + 0.01, q = B.hit('top', x, z); pts.push(new THREE.Vector3(q[0], q[1] + 0.011, z)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0055, 6); add(g, M.black); }
  { const q = B.hit('rear', 0, spec.beltY + (spec.id === 'c3' ? 0.09 : 0.075)), pts = []; for (let i = 0; i <= 8; i++) { const z = 0.02 + 0.32 * i / 8, h = B.hit('rear', z, q[1] + 0.018 * i / 8); pts.push(new THREE.Vector3(h[0] - 0.010, h[1], z)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.005, 6), M.black); }
  { const [ax, ay] = spec.antenna, h = B.hit('top', ax, 0)[1], g = new THREE.CylinderGeometry(0.0015, 0.0035, 0.42, 6); g.translate(0, 0.21, 0); g.rotateZ(0.95); g.translate(ax, h, 0); add(g, M.black); const b = new THREE.SphereGeometry(0.018, 10, 8); b.scale(1.5, 0.7, 1); b.translate(ax, h, 0); add(b, M.black); }
  // tercera luz de freno
  { const y = spec.id === 'c3' ? 1.262 : 1.186, q = B.hit('rear', 0, y); const g = new THREE.BoxGeometry(0.012, 0.018, 0.22); g.translate(q[0] + 0.02, y, 0); st.userData.third = g; }
  const inter = buildInterior(spec, B, badgeTex);
  const wheel = buildWheel(spec);
  const paintedGeo = mergeGeometries(painted.map(g => { g = g.index ? g.toNonIndexed() : g; const o = new THREE.BufferGeometry(); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); return o; }));
  // agrupar piezas estáticas por material
  const by = new Map(), rest = [];
  st.updateMatrixWorld(true);
  for (const o of st.children) { if (o.material.map || o.material.transparent) { rest.push(o); continue; } const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), g = new THREE.BufferGeometry(); g.setAttribute('position', g0.attributes.position.clone()); g.setAttribute('normal', g0.attributes.normal.clone()); g.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); }
  return cache[id] = { spec, B, statics: [...by].map(([m, l]) => [mergeGeometries(l), m]), rest, bulbs: mergeGeometries(bulbs), third: st.userData.third, paintedGeo, inter, wheel, mirrors };
}

export function createCar(id, color) {
  const T = template(id), { spec, B } = T, root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const paint = paintMaterial(B.maps, color), glass = glassMaterial(B.maps, 0.62, 1), lampGlass = glassMaterial(B.maps, 0.06, 0.9);
  paint.userData.u.uRoof.value.fromArray(T.inter.roof); paint.userData.u.uBelt.value = spec.beltY + 0.10;
  const body = new THREE.Mesh(B.body, paint); body.customDepthMaterial = T.depth ||= cutDepth(B.maps); body.castShadow = body.receiveShadow = true; chassis.add(body);
  const pMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide });
  const pp = new THREE.Mesh(T.paintedGeo, pMat); pp.castShadow = true; chassis.add(pp);
  for (const [g, m] of T.statics) { const o = new THREE.Mesh(g, m); o.castShadow = false; o.receiveShadow = true; chassis.add(o); }
  for (const r of T.rest) chassis.add(r.clone());
  const bulbM = new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: 0.1, emissive: '#cfe0f0', emissiveIntensity: 0.4 }); chassis.add(new THREE.Mesh(T.bulbs, bulbM));
  const thirdM = new THREE.MeshStandardMaterial({ color: '#5a0406', emissive: '#ff1a10', emissiveIntensity: 0 }); chassis.add(new THREE.Mesh(T.third, thirdM));
  const lampM = new THREE.Mesh(B.lamp, lampGlass); lampM.renderOrder = 3; chassis.add(lampM);
  const glassM = new THREE.Mesh(B.glass, glass); glassM.renderOrder = 4; chassis.add(glassM);
  // interior propio (el volante y el cuadro son individuales)
  const inter = T.inter.group.clone(true); chassis.add(inter);
  let steer = null, idx = []; T.inter.group.traverse(o => idx.push(o)); let i = 0; inter.traverse(o => { if (idx[i] === T.inter.steer) steer = o; i++; });
  const mir = { C: inter.getObjectByName('mirrorC') }, mirPos = { C: [spec.eye[0] - .1, spec.eye[1] + .06, 0] };
  for (const q of T.mirrors) { const o = mir[q.side] = new THREE.Mesh(q.geo, shared().mirror); chassis.add(o); mirPos[q.side] = q.pos; }
  const wheels = [];
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), w = T.wheel.clone(); if (sz < 0) w.rotation.y = PI; spin.add(w); pivot.add(spin);
    const cal = new THREE.Mesh(CAL ||= calGeo(), shared().calliper); if (sz < 0) cal.rotation.y = PI; cal.position.z = 0; pivot.add(cal);
    pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot); wheels.push({ pivot, spin, front: sx > 0, side: sz });
  }
  return {
    id, spec, root, chassis, body, mirPos, wheels, steer, interior: inter, cluster: T.inter.cluster, paint,
    setColor(c) { paint.color.set(c); pMat.color.set(c); },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (this.mt === t) return; this.mt = t; for (const k in mir) mir[k].material = t ? t[k].mat : k === 'C' ? T.inter.mirror : shared().mirror; },
    setBrake(v) { paint.userData.u.uBrake.value = v; thirdM.emissiveIntensity = v * 4; },
    setCockpit(v) { glass.userData.u.uTint.value = v ? 0.04 : 0.62; glass.userData.u.uSpec.value = v ? 0.10 : 1; paint.userData.u.uInside.value = v ? 1.0 : 0.35; },
    dispose() { paint.dispose(); glass.dispose(); lampGlass.dispose(); pMat.dispose(); bulbM.dispose(); thirdM.dispose(); },
  };
}
let CAL; function calGeo() { const s = new THREE.Shape(); s.absarc(0, 0, 0.142, 0.6, 1.7); s.absarc(0, 0, 0.085, 1.7, 0.6, true); const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.018); return g; }

