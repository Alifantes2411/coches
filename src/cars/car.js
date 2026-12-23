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
import { damageUniforms, damageable, regionOf, PART } from './damage.js';
import { bucketMaterial, cutDepth, flakeOf, glassMaterial, lively, pack, coarse, packMaterial, paintMaterial, paintUniforms } from './paint.js';
import { buildWheel, calliper, rimMaterial } from './wheel.js';
import { buildGuts, buildUnder } from './guts.js';
import { Driver, driverTemplate } from './driver.js';
export { drawCluster };

const MeshShade = {}; // material invisible, solo sombra
export const MODELS = { c3: C3, p206: P206, fiesta: FIESTA, ibiza: IBIZA, clio: CLIO, corsa: CORSA, polo: POLO, punto: PUNTO };
const PI = Math.PI;

const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// acabados de las piezas sueltas (van en cada vértice de una sola malla)
const FIN = {
  black: { color: '#0b0c0d', rough: .6 }, plastic: { color: '#17181a', rough: .72 }, chrome: { color: '#e4e6e8', rough: .10, metal: 1 }, dark: { color: '#060607', rough: .95 }, lip: { color: '#0a0a0b', rough: .8 }, exhaust: { color: '#77797c', rough: .3, metal: 1 }, gloss: { color: '#08090a', rough: .08 },
  lensW: { color: '#d3d7da', rough: .07, metal: .25 }, lensO: { color: '#d4660d', rough: .07 }, lensR: { color: '#a30b0e', rough: .07 }, mesh: { color: '#111214', rough: .5, metal: .2 }, vent: { color: '#060607', rough: .9 }, paint: { paint: 1 }, bowl: { color: '#dfe4e8', rough: .13, metal: .9 },
};
let MIR; const mirrorMat = () => MIR ||= new THREE.MeshStandardMaterial({ color: '#dfe6ee', roughness: .02, metalness: 1 });

// ---------- SDF auxiliares ----------
const box = (x, y, z, cx, cy, cz, a, b, c, r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const fgeo = (f, b, c, e) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };

const badges = {}; function badgeTex(id) {
  return badges[id] ||= cv(256, 256, (c) => {
    c.scale(2, 2); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 5; c.shadowOffsetY = 2; c.strokeStyle = c.fillStyle = '#f4f6f8'; c.lineWidth = 15; c.lineJoin = 'miter';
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
  const spec = MODELS[id], B = buildBody(spec), P = panels(spec, B), reg = regionOf(P), pieces = [], rest = [], hidden = [];
  // a qué pieza desmontable pertenece algo, por su centro
  const partOf = g => { const p = g.attributes.position, c = [0, 0, 0]; for (let i = 0; i < p.count; i++) { c[0] += p.getX(i); c[1] += p.getY(i); c[2] += p.getZ(i); } const [x, y, z] = c.map(v => v / p.count); return reg(x, y, z, 1) > -.03 ? PART.front : reg(x, y, z, 2) > -.03 ? PART.rear : reg(x, y, z, 3) > .01 ? PART.hood : 0; };
  const add = (geo, f, part) => { pieces.push([geo, { ...(typeof f === 'string' ? FIN[f] : f), part: part ?? partOf(geo) }]); };
  const map = (geo, mat, o) => { o.updateMatrix(); geo.applyMatrix4(o.matrix); rest.push({ geo, mat, part: partOf(geo) }); };
  const surfZ = (x, y) => { const h = B.hit('side', x, y); return h ? h[2] : spec.halfWidth; };
  const norm = q => B.grad(q[0], q[1], q[2]);
  // labio de paso de rueda + cuévanos
  const lipP = [], lipI = [];
  for (const A of spec.arch) for (const sz of [1, -1]) {
    const L = archPath(A, 0, .19).filter(([x, y]) => B.hit('side', x, y)), n0 = lipP.length / 3;
    L.forEach(([x, y], i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let nx = b[1] - a[1], ny = a[0] - b[0]; const l = -Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const z = surfZ(x, y); lipP.push(x - nx * .002, y - ny * .002, sz * (z + 0.0010), x + nx * .004, y + ny * .004, sz * (z - 0.003), x + nx * .002, y + ny * .002, sz * (z - 0.05)); });
    for (let i = 0; i < L.length - 1; i++) for (const k of [0, 1]) { const a = n0 + i * 3 + k, b = a + 3; lipI.push(a, b, a + 1, a + 1, b, b + 1); }
    const W = archPath(A, .010, .19).filter(([x, y]) => B.hit('side', x, y)), wp = [], wi = [], zi = spec.halfWidth - 0.375; W.forEach(([x, y], i) => { wp.push(x, y, sz * zi, x, y, sz * (surfZ(x, y) - .02)); if (i) { const q = i * 2; wi.push(q - 2, q - 1, q, q - 1, q + 1, q); } });
    const well = new THREE.BufferGeometry(); well.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); well.setIndex(wi); well.computeVertexNormals(); add(well, 'dark', 0);
    const sh = new THREE.Shape(); W.forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p)); const cap = new THREE.ShapeGeometry(sh); cap.translate(0, 0, sz * zi); add(cap, 'dark', 0);
  }
  const lip = new THREE.BufferGeometry(); lip.setAttribute('position', new THREE.Float32BufferAttribute(lipP, 3)); lip.setIndex(lipI); lip.computeVertexNormals(); add(lip, 'lip', 0);
  // ---- piezas en relieve que siguen la chapa
  const put = (g, mat, part) => { if (!FIN[mat]) console.error('acabado desconocido', mat); add(g, mat, part); };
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
    // antiniebla redondo: aro, parábola con bombilla tapada y espejo rayado, mirando al frente aunque la chapa vaya sesgada
    fog(z, y, r, o = {}) {
      const H = at('front', z, y), n = norm(H), f = new THREE.Vector3(n[0] + .8, n[1] * .5, n[2]).normalize();
      for (const s of [1, -1]) { const M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.x, f.y, s * f.z))).setPosition(H[0] + n[0] * (o.out ?? .004), H[1] + n[1] * (o.out ?? .004), s * (H[2] + n[2] * (o.out ?? .004)));
        const L = (p, k = 32) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0] * r, q[1] * r)), k).applyMatrix4(M); put(L([[1.02, -.20], [1.16, .0], [1.12, .14], [1.02, .17], [.97, .10]]), o.ring || 'black'); put(L([[.0001, -.16], [.30, -.13], [.60, -.04], [.84, .06], [.99, .13]]), 'bowl'); put(L([[.0001, .10], [.16, .08], [.25, .0], [.26, -.12]], 20), 'chrome'); put(L([[.30, -.125], [.36, -.105], [.33, -.09]], 24), 'lensW'); }
    },
    surf: at, norm,
  };
  if (spec.trim) spec.trim(T3);
  add(B.floor, 'dark', 0);
  const pan = new THREE.BoxGeometry(2.8, 0.08, 0.86); pan.translate(0.06, 0.255, 0); add(pan, 'dark', 0); for (const [g, f] of buildUnder(spec, B)) add(g, f, 0);
  for (const [g, f] of buildGuts(spec, B)) hidden.push([g, f]);
  // faros: cubeta + parábolas + bombilla
  const bk = B.bucket.clone(), bp = bk.attributes.position, bn = bk.attributes.normal; for (let i = 0; i < bp.count; i++) { const d = spec.lamps.bucket; bp.setXYZ(i, bp.getX(i) - bn.getX(i) * d * 0.7 - d * 0.25, bp.getY(i) - bn.getY(i) * d * 0.6, bp.getZ(i) - bn.getZ(i) * d * 0.7); }
  bk.computeVertexNormals(); const bucketGeo = bk;
  const refl = new THREE.LatheGeometry([[0.004, -0.050], [0.25, -0.046], [0.5, -0.034], [0.72, -0.014], [0.88, 0.006], [1, 0.028], [1.05, 0.032], [1.07, 0.026]].map((p, i) => new THREE.Vector2(p[0], p[1])), 28);
  const bulbs = [], bowls = [];
  for (const L of spec.lamps.front) for (const s of [1, -1]) {
    const q0 = B.hit('front', L.p[2] + L.r * 0.9, L.p[1]) || L.p, q = [q0[0] + 0.045 - (L.back || 0), 0, 0]; const g = refl.clone(); g.scale(L.r, 1, L.r); g.rotateZ(-PI / 2); g.rotateY(-s * 0.12); g.translate(q[0] - 0.050 - L.r * 0.45, L.p[1], s * L.p[2]); bowls.push(g.toNonIndexed());
    const cp = new THREE.SphereGeometry(L.r * .17, 16, 10); cp.scale(1.5, 1, 1); cp.translate(q[0] - .064 - L.r * .45, L.p[1], s * L.p[2]); bowls.push(cp.toNonIndexed()); const b = new THREE.TorusGeometry(L.r * .30, L.r * .05, 8, 24); b.rotateY(PI / 2); b.translate(q[0] - 0.078 - L.r * 0.45, L.p[1], s * L.p[2]); bulbs.push(b);
  }
  // retrovisores
  const MS = spec.mirrorShape || [1, 1, 1, .045, .012]; const mirrors = []; const [mx, my, mz] = spec.mirror;
  const mf = (x, y, z) => { const a = box(x + 0.25 * (z) * 0.4, y - 0.012, z, 0, 0, 0, (0.052 - 0.02 * smooth(-0.02, 0.10, z)) * MS[0], (0.062 - MS[4] * smooth(0, 0.11, z)) * MS[1], 0.105 * MS[2], MS[3]); return a; };
  const mgeo = fgeo(mf, [-0.12, -0.10, -0.14, 0.12, 0.12, 0.14], 0.014);
  const baseY = my + 0.03, zS = surfZ(mx, baseY);
  for (const s of [1, -1]) {
    const side = s < 0 ? PART.left : PART.right, g = mgeo.clone(); if (s < 0) { g.scale(1, 1, -1); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
    g.translate(mx + 0.01, baseY + 0.035, s * (zS + 0.145)); put(g, spec.mirrorPaint ? 'paint' : 'plastic', side);
    const arm = fgeo((x, y, z) => box(x - .10 * z, y - .25 * z, z, 0, 0, 0, .032, .018, .070, .016), [-.06, -.06, -.09, .06, .06, .09], .009).scale(1, 1, s); if (s < 0) { const ix = arm.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } arm.translate(mx + .015, baseY + .002, s * (zS + .035)); put(arm, 'black', side);
    const ms = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, e = (v, k) => Math.sign(v) * Math.abs(v) ** 0.55 * k; i ? ms.lineTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])) : ms.moveTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])); } const gl = new THREE.ShapeGeometry(ms); gl.rotateY(-PI / 2 - s * 0.10); gl.translate(mx - 0.045, baseY + 0.046, s * (zS + 0.140)); const uv = gl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - uv.getX(i) / (.160 * MS[2]), .5 + uv.getY(i) / (.088 * MS[1])); mirrors.push({ side: s < 0 ? 'L' : 'R', geo: gl, pos: [mx - 0.05, baseY + 0.046, s * (zS + 0.17)], root: [mx + .015, baseY, s * zS], part: side });
  }
  // matrículas, escape, insignias, limpiaparabrisas, antena
  const pm = new THREE.MeshPhysicalMaterial({ map: plateTex(spec.plate), roughness: .38, clearcoat: .6, clearcoatRoughness: .12 });
  for (const [p, s] of [[spec.plateF, 1], [spec.plateR, -1]]) { const h = B.hit(s > 0 ? 'front' : 'rear', 0, p[1]), o = new THREE.Object3D(); o.position.set(h[0] + s * 0.013, p[1], 0); o.rotation.order = 'YXZ'; o.rotation.y = s * PI / 2; o.rotation.x = s < 0 ? -spec.plateRtilt : -0.05; map(new THREE.BoxGeometry(0.52, 0.112, 0.004, 46, 10, 1).translate(0, 0, .009), pm, o); const fr = fgeo((x, y, z) => box(x, y, z, 0, 0, -.006, .266, .062, .009, .004), [-.29, -.08, -.02, .29, .08, .02], .011); o.updateMatrix(); add(fr.applyMatrix4(o.matrix), 'black'); }
  const ex = new THREE.CylinderGeometry(0.026, 0.026, 0.16, 20, 1, true); ex.rotateZ(PI / 2 - 0.06); ex.translate(...[spec.exhaust[0] + 0.01, spec.exhaust[1], spec.exhaust[2]]); const inner = new THREE.CircleGeometry(.0255, 18); inner.rotateY(-PI / 2); inner.translate(spec.exhaust[0] + .045, spec.exhaust[1], spec.exhaust[2]); const tail = pack([[ex, FIN.exhaust], [inner, { color: '#030303', rough: 1 }]]).geo; // va suelto: tiembla con el motor
  const decal = (tx, w, h, view, a, b, off = 0.003) => { const q = B.hit(view, a, b), n = norm(q), o = new THREE.Mesh(); o.position.set(q[0] + n[0] * off, q[1] + n[1] * off, q[2] + n[2] * off); o.lookAt(o.position.x + n[0], o.position.y + n[1], o.position.z + n[2]); map(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, transparent: true, metalness: .5, roughness: .26, polygonOffset: true, polygonOffsetFactor: -2 }), o); };
  const word = (t, st2 = '900 italic 92px Arial') => cv(512, 128, (c, w, h) => { c.font = st2; c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 5; c.shadowOffsetY = 3; c.fillStyle = '#f2f4f6'; c.fillText(t, w / 2, 98); });
  for (const [t, view, a, b, w, h, off, st2] of spec.badges) decal(t[0] === '#' ? word(t.slice(1), st2) : badgeTex(t), w, h, view, a, b, off ?? .003);
  const cowl = spec.cowl;
  for (const [z0, len] of [[-0.50, 0.58], [0.10, 0.44]]) { const pts = []; for (let i = 0; i <= 10; i++) { const z = z0 + len * i / 10, x = cowl - 0.20 * (Math.abs(z) / 0.66) ** 2.2 - 0.055 * i / 10, q = B.hit('top', x, z); pts.push(new THREE.Vector3(q[0], q[1] + 0.011, z)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0055, 6); add(g, 'black', 0); }
  { const [z0, z1, y0, y1] = spec.rwiper, pts = []; for (let i = 0; i <= 10; i++) { const h = B.hit('rear', z0 + (z1 - z0) * i / 10, y0 + (y1 - y0) * i / 10); pts.push(new THREE.Vector3(h[0] - 0.012 - .006 * Math.sin(i / 10 * PI), h[1], h[2] * 0 + z0 + (z1 - z0) * i / 10)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(2)), 16, 0.0045, 6), 'black', 0); const arm = pts.slice(0, 7).map((p, i) => new THREE.Vector3(p.x - .008 - .010 * Math.sin(i / 6 * PI), p.y - .006 + .004 * i / 6, p.z)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 14, .0085, 8), 'black', 0); const h = B.hit('rear', z0, y0), g = new THREE.CylinderGeometry(.019, .025, .024, 22); g.rotateZ(PI / 2); g.translate(h[0] - .012, h[1], z0); add(g, 'black', 0); }
  // surtidores del lavaparabrisas en el capó
  for (const s of [-1, 1]) { const x = cowl + .175, h = B.hit('top', x, s * .24); if (!h) continue; const g = new THREE.SphereGeometry(.011, 12, 8); g.scale(1.3, .55, 1); g.translate(h[0], h[1] + .001, h[2]); add(g, 'black'); }
  { const [ax, ay] = spec.antenna, h = B.hit('top', ax, 0)[1], g = new THREE.CylinderGeometry(0.0015, 0.0035, 0.42, 6); g.translate(0, 0.21, 0); g.rotateZ(spec.antenna[2] ?? 0.95); g.translate(ax, h, 0); add(g, 'black', 0); const b = new THREE.SphereGeometry(0.018, 10, 8); b.scale(1.5, 0.7, 1); b.translate(ax, h, 0); add(b, 'black', 0); }
  // tercera luz de freno
  let third;
  { const y = spec.third, q = B.hit('rear', 0, y); const g = new THREE.BoxGeometry(0.012, 0.016, 0.24); g.translate(q[0] - (spec.thirdOut ?? .001), y, 0); third = g; }
  const inter = buildInterior(spec, B, badgeTex);
  const wheel = buildWheel(spec, cv);
  // subconjuntos de la carrocería para las piezas que se sueltan (comparten vértices con ella)
  const I = B.body.index.array, A = B.body.attributes.position.array, shells = {}; for (const k of [1, 2, 3]) { const L = []; for (let i = 0; i < I.length; i += 3) { let m = -9; for (let q = 0; q < 3; q++) { const v = I[i + q] * 3; m = Math.max(m, reg(A[v], A[v + 1], A[v + 2], k)); } if (m > -.03) L.push(I[i], I[i + 1], I[i + 2]); } const g = new THREE.BufferGeometry(); for (const n in B.body.attributes) g.setAttribute(n, B.body.attributes[n]); g.setIndex(L); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3); shells[k] = g; }
  inter.group.updateMatrixWorld(true); const driver = driverTemplate(spec, inter.steer.matrixWorld.clone(), inter.lever);
  const kit = pack(pieces); return cache[id] = { spec, B, P, kit, kitLow: coarse(kit.geo, .032), guts: pack(hidden).geo, driver, shells, rest, bulbs: mergeGeometries(bulbs), bowls: mergeGeometries(bowls), third, inter, wheel, mirrors, bucketGeo, tail };
}
/** Por dónde se parte la carrocería: paragolpes (x, altura del corte) y capó (semiancho a tres distancias, borde delantero). */
function panels(spec, B) { const [yf, yr, hy, h] = spec.panels; return { reg: [1.37, yf, 1.37, yr], hood: [...h, hy], hoodX: [spec.cowl + .10, 0] }; }

const BQ = new THREE.Quaternion(), BX = new THREE.Vector3(1, 0, 0), BY = new THREE.Vector3(0, 1, 0);
export function createCar(id, color) {
  const T = template(id), { spec, B } = T, root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  const u = paintUniforms(B.maps), mine = { value: 0 }, paint = paintMaterial(u, color), glass = glassMaterial(B.maps, .46, GLOSS), lampGlass = glassMaterial(B.maps, .03, 1.5, 1); u.uRoof.value.fromArray(T.inter.roof); u.uBelt.value = spec.beltY + .10;
  B.body.boundingBox || B.body.computeBoundingBox(); const U = damageUniforms(B.body.boundingBox, spec.axle, spec.wheelR, spec.halfWidth, T.P), mats = [], own = new Map(); const hurt = m => { if (!own.has(m)) own.set(m, damageable(m.clone(), U)); return own.get(m); }, keep = m => { mats.push(m); return m; };
  keep(lively(damageable(paint, U, 'paint'), mine, false)); keep(lively(damageable(glass, U, 'glass'), mine)); keep(lively(damageable(lampGlass, U, 'lens'), mine));
  const mesh = (g, m, to = chassis) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; to.add(o); return o; };
  const body = mesh(B.body, paint); body.customDepthMaterial = damageable(cutDepth(B.maps), U, 'depth');
  // la sombra la proyecta la malla sencilla: mismo contorno con doce veces menos triángulos
  const shade = mesh(B.low.body, MeshShade.m ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); shade.customDepthMaterial = body.customDepthMaterial; shade.castShadow = true;
  mesh(T.bucketGeo, keep(damageable(bucketMaterial(B.maps, spec.lampWall, spec.lampWall ? 0 : 1), U)));
  // piezas en relieve: una sola malla mientras todo está en su sitio; por partes cuando algo se suelta
  const kitM = keep(lively(damageable(packMaterial(u), U), mine)); kitM.color.set(color); const kit = mesh(T.kit.geo, kitM), badges = T.rest.map(r => mesh(r.geo, hurt(r.mat))); let split = null, guts = null;
  const bulbM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#dfe8f0', roughness: .1, emissive: '#fff0d8', emissiveIntensity: .3 }), U)), bowlM = keep(lively(damageable(new THREE.MeshStandardMaterial({ color: '#d6dbe0', roughness: .10, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 1.2, emissive: '#ffe9c8', emissiveIntensity: 0 }), U), mine)), thirdM = keep(damageable(new THREE.MeshStandardMaterial({ color: '#5a0406', emissive: '#ff1a10', emissiveIntensity: 0 }), U));
  mesh(T.bulbs, bulbM); mesh(T.bowls, bowlM); mesh(T.third, thirdM); mesh(B.lamp, lampGlass).renderOrder = 3; const glassM = mesh(B.glass, glass); glassM.renderOrder = 4;
  // escape: el tubo (en ejes del coche, gira sobre su boca) y el fogonazo, apagado casi siempre
  const tail = mesh(T.tail, kitM), flameM = keep(flameMaterial()), flame = new THREE.Mesh(flameGeo(), flameM); flame.position.set(spec.exhaust[0] - .07, spec.exhaust[1], spec.exhaust[2]); flame.visible = false; flame.frustumCulled = false; flame.renderOrder = 7; flame.userData.near = true; chassis.add(flame); const tailAt = new THREE.Vector3(...spec.exhaust);
  // interior propio (el volante y el cuadro son individuales)
  const inter = T.inter.group.clone(true); chassis.add(inter); let driver = null;
  const inShadow = []; inter.traverse(o => { if (o.castShadow) { inShadow.push(o); o.castShadow = false; } }); // solo hace falta dentro
  let steer = null, idx = []; T.inter.group.traverse(o => idx.push(o)); let i = 0; inter.traverse(o => { if (idx[i] === T.inter.steer) steer = o; i++; });
  const mir = { C: inter.getObjectByName('mirrorC') }, mirPos = { C: [spec.eye[0] - .1, spec.eye[1] + .06, 0] };
  for (const q of T.mirrors) { mir[q.side] = mesh(q.geo, mirrorMat()); mirPos[q.side] = q.pos; }
  const wheels = [];
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), w = T.wheel.clone(); if (sz < 0) w.rotation.y = PI; spin.add(w); pivot.add(spin);
    const bl = w.getObjectByName('giro'); bl.material = bl.material.clone(); mats.push(bl.material); const cal = mesh(calliper(), rimMaterial(), pivot); if (sz < 0) cal.rotation.y = PI; if (sx > 0) cal.scale.x = -1;
    pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot); wheels.push({ x: sx * spec.axle, z: sz * spec.track, pivot, spin, wheel: w, face: w.getObjectByName('cara'), blur: bl, cal, front: sx > 0, side: sz, heat: glowRing(T.wheel.userData.disc, w, mats) });
  }
  // ---------- piezas sueltas: cada una es un grupo que se mueve entero (chapa, plásticos y matrícula) ----------
  const state = [0, 0, 0, 0, 0, 0]; // por pieza: 0 en su sitio, 0..1 colgando, 2 fuera
  function open() {
    if (split) return; split = [0, 1, 2, 3, 4, 5].map(k => { const g = new THREE.Group(); chassis.add(g); g.userData.home = chassis; const s = T.kit.sub(k); if (s) mesh(s, kitM, g).userData.near = true; if (k > 0 && k < 4) { const m = keep(lively(damageable(paintMaterial(u, paint.color, k), U, 'paint'), mine, false)); m.userData.shell = true; const o = mesh(T.shells[k], m, g); o.userData.near = true; g.userData.shell = m; } return g; });
    T.rest.forEach((r, i) => { split[r.part].add(badges[i]); }); T.mirrors.forEach(q => split[q.part].add(mir[q.side])); guts = mesh(T.guts, kitM); guts.userData.near = true;
  }
  const show = on => { kit.visible = !on; if (guts) guts.visible = on; split?.forEach((g, k) => { g.visible = on && state[k] < 2 || g.parent !== chassis; for (const o of g.children) if (o.userData.near && !T.rest.some((r, i) => badges[i] === o)) o.visible = on; }); if (!on) split?.forEach(g => { g.visible = true; }); };
  const car = {
    id, spec, root, chassis, body, mirPos, wheels, steer, interior: inter, cluster: T.inter.cluster, paint, state, mine, dirt: 0, pipe: 1,
    setColor(c) { paint.color.set(c); kitM.color.set(c); split?.forEach(g => g.userData.shell?.color.set(c)); u.uFlake.value = flakeOf(c); },
    // giro de una rueda: ángulo acumulado (rad) y velocidad (rad/s). La pantalla solo enseña un giro si los radios avanzan menos de medio hueco por imagen:
    // más deprisa parecerían parados o hacia atrás, así que el giro visible se satura ahí y encima se funde un velo de movimiento que deja ver los radios.
    spin(i, angle, speed) {
      const w = wheels[i], cap = T.wheel.userData.pitch * .30, d = angle - (w.last ?? angle); w.last = angle; w.va = (w.va || 0) + (Math.abs(d) < 40 ? cap * Math.tanh(d / cap) : 0);
      const lim = T.wheel.userData.pitch * 30, k = .84 * Math.max(0, Math.min(1, (Math.abs(speed) - lim * .5) / 80)); w.blur.visible = k > .01; w.blur.material.opacity = k; w.spin.rotation.z = -w.va; w.blur.rotation.z = 0;
    },
    // d: daños del motor de física, o null para un coche nuevo. Devuelve las piezas que acaban de desprenderse
    setDamage(d) {
      this.dv = d ? d.version : -1; this.bent = d && (d.toe.some(q => q) ? d : null); U.uOn.value = d && (d.level > 0 || d.scrape.some(q => q > .02) || d.partLevel('glass') > 0) ? 1 : 0;
      for (let i = 0; i < ZONES; i++) { U.uCr.value[i] = d ? d.ratio(i) : 0; U.uSc.value[i] = d ? d.scrape[i] : 0; U.uGl.value[i] = d ? d.ratio(i, 'glass') : 0; }
      // estado de cada pieza: función solo del aplastamiento, así el taller y la pista enseñan lo mismo
      const r = i => d ? d.ratio(i) : 0, hang = (v, a, b) => v < a ? 0 : v < b ? .15 + .85 * (v - a) / (b - a) : 2, f = Math.max(r(0), r(1), r(2)), b = Math.max(r(5), r(6), r(7)), was = [...state], off = [];
      state[1] = hang(f, .20, .52); state[2] = hang(b, .20, .52); state[3] = Math.min(1, Math.max(0, (Math.max(r(1), .8 * r(0), .8 * r(2)) - .16) / .40)); state[4] = hang(r(9) + .4 * r(0), .16, .34); state[5] = hang(r(3) + .4 * r(2), .16, .34);
      for (let k = 1; k < 6; k++) if (state[k] === 2 && was[k] < 2) off.push(k); const loose = state.some(v => v > 0); if (loose) open(); this.loose = loose;
      this.lean = { front: Math.sign(r(2) - r(0)) || 1, rear: Math.sign(r(5) - r(7)) || 1 }; U.uLoose.value = [state[1] > 0 ? 1 : 0, state[2] > 0 ? 1 : 0, state[3] > 0 ? 1 : 0]; for (let k = 1; k < 6; k++) if (state[k] < 2) this.recall(k); show(loose); this.shake(0, 0); return off;
    },
    /** Coloca lo que cuelga; en marcha, el viento y los baches lo sacuden. */
    shake(t, speed) {
      if (!this.loose || !split) return; const w = Math.min(1, speed / 25), n = (a, b) => Math.sin(t * a + b) * Math.sin(t * a * .37 + b * 2.1), put = (k, px, py, pz, rx, ry, rz) => { const g = split[k]; if (g.parent !== chassis) return; g.rotation.set(rx, ry, rz, 'YXZ'); g.position.set(px, py, pz).sub(BP.set(px, py, pz).applyEuler(g.rotation)); };
      const H = spec.halfWidth; { const s = state[1], d = this.lean.front; if (s < 2) put(1, spec.axle + .42, .56, -d * H * .86, d * s * (.17 + .03 * w * n(31, 1)), -d * s * (.10 + .03 * w * n(23, 2)), -.05 * s); } { const s = state[2], d = this.lean.rear; if (s < 2) put(2, -spec.axle - .42, .60, -d * H * .86, d * s * (.19 + .04 * w * n(29, 3)), d * s * (.10 + .03 * w * n(21, 4)), .05 * s); }
      { const s = state[3], x = T.P.hoodX[0] + .02, y = B.hit('top', x, 0)?.[1] ?? .95; put(3, x, y, 0, .03 * s * this.lean.front, 0, s * (.20 + .018 * w * n(17, 5))); }
      for (const k of [4, 5]) { const q = T.mirrors.find(m => m.part === k), s = state[k]; if (s < 2) put(k, ...q.root, (k === 5 ? 1 : -1) * s * (.75 + .12 * w * n(37, k)), (k === 5 ? 1 : -1) * s * .9, 0); }
    },
    /** Entrega una pieza desprendida para que la mueva otro (vuela por la pista); `recall` la recupera al reparar. */
    release(k, scene) { const g = split[k]; g.visible = true; root.updateMatrixWorld(true); scene.attach(g); const c = k === 1 ? [1.78, .40, 0] : k === 2 ? [-1.72, .42, 0] : T.mirrors.find(m => m.part === k).root; return { g, c, size: k > 3 ? .07 : .20 }; },
    recall(k) { const g = split?.[k]; if (g && g.parent !== chassis) { chassis.add(g); g.scale.set(1, 1, 1); } },
    recallAll() { for (let k = 1; k < 6; k++) this.recall(k); show(!!this.loose); this.shake(0, 0); },
    /** Rueda torcida: caída y convergencia. `steered`: la dirección ya lleva la convergencia delantera. */
    bend(i, steered) { const b = this.bent; if (!b) return; const q = wheels[i].pivot.quaternion; if (!steered || i > 1) q.multiply(BQ.setFromAxisAngle(BY, -b.toe[i])); q.multiply(BQ.setFromAxisAngle(BX, (i % 2 ? -1 : 1) * b.camber[i])); },
    // a distancia, malla ligera
    setFar(v) { if (this.far === v) return; this.far = v; body.geometry = v ? B.low.body : B.body; glassM.geometry = v ? B.low.glass : B.glass; kit.geometry = v ? T.kitLow : T.kit.geo; for (const w of wheels) { w.face.geometry = T.wheel.userData[v ? 'far' : 'near']; w.cal.visible = !v; } },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (this.mt === t) return; this.mt = t; for (const k in mir) mir[k].material = t ? t[k].mat : k === 'C' ? T.inter.mirror : mirrorMat(); },
    setBrake(v) { u.uBrake.value = v; thirdM.emissiveIntensity = v * 5; },
    setReverse(v) { u.uRev.value = v; },
    /** Disco al rojo: 0 frío .. 1 naranja vivo (admite algo más). */
    setDiscHeat(i, k) { const o = wheels[i].heat; o.visible = k > .004 && !this.far; if (!o.visible) return; const b = k * k; o.material.color.setRGB(.35 * k + 2.3 * b, .07 * b + .42 * b * b, .02 * b * b + .06 * b * b * b); }, // rojo oscuro, cereza y naranja
    /** Escape: desplazamiento de la boca (m) y giro (rad), y tamaño del fogonazo (0 apagado). */
    shakeExhaust(dy, dz, turn) { const k = this.pipe, q = tail.quaternion.setFromAxisAngle(BX, turn); tail.scale.set(1, k, k); tail.position.copy(tailAt).sub(BP.copy(tailAt).multiply(tail.scale).applyQuaternion(q)); tail.position.y += dy; tail.position.z += dz; },
    setFlame(k) { flame.visible = k > .02; if (!flame.visible) return; flameM.uniforms.k.value = Math.min(1.4, k); flameM.uniforms.seed.value = Math.random() * 9; const s = .55 + k * .65; flame.scale.set(s, .7 + k * .5, .7 + k * .5); },
    /** Escape de serie (0) o deportivo (hasta 1): el tubo engorda. */
    setPipe(level) { this.pipe = level ? 1.25 + .25 * level : 1; this.shakeExhaust(0, 0, 0); },
    /** Luces de cruce y posición. */
    setLights(v) { u.uPos.value = v; const L = U.uGl.value, ok = 1 - Math.min(1, Math.max(0, (Math.min(L[0], L[2]) - .4) * 3)); bulbM.emissiveIntensity = .3 + v * 16 * ok; bowlM.emissiveIntensity = v * .55 * ok; },
    setDirt(v) { this.dirt = v; u.uDirt.value = v; },
    setDriver(v) { if (v && !driver) this.driver = driver = new Driver(T.driver, keep(lively(packMaterial(NOPAINT), mine)), chassis); if (driver) driver.visible = v; },
    setCockpit(v) { body.customDepthMaterial.userData.clear.value = v ? 1 : 0; if (driver) driver.inside = v; for (const o of inShadow) o.castShadow = v; glass.userData.u.uTint.value = v ? .04 : .46; glass.userData.u.uSpec.value = v ? .10 : GLOSS; u.uInside.value = v ? 1 : .35; },
    dispose() { mats.forEach(m => m.dispose()); own.forEach(m => m.dispose()); },
  }; car.setColor(color); return car;
}
// ---------- lo que se enciende ----------
/** Corona que brilla encima del disco: más viva en la pista que barre la pastilla. */
function glowRing(outer, to, mats) {
  const g = glowRing.g ||= new Map(); let geo = g.get(outer); if (!geo) { geo = new THREE.RingGeometry(.079, outer, 48, 4); const P = geo.attributes.position, c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const r = (Math.hypot(P.getX(i), P.getY(i)) - .079) / (outer - .079), a = Math.atan2(P.getY(i), P.getX(i)); c.fill((.35 + .65 * Math.sin(Math.min(1, r * 1.05) * PI * .86 + .22)) * (.90 + .10 * Math.sin(a * 5)), i * 3, i * 3 + 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.set(outer, geo); }
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mats.push(m); const o = new THREE.Mesh(geo, m); o.position.z = .0125; o.visible = false; o.userData.near = true; to.add(o); return o;
}
/** Fogonazo: tres láminas cruzadas a lo largo del chorro, con el núcleo azul junto al tubo y la punta naranja. */
function flameGeo() {
  if (flameGeo.g) return flameGeo.g; const P = [], U = []; for (let i = 0; i < 3; i++) { const a = i * PI / 3, c = Math.cos(a) * .085, s = Math.sin(a) * .085, q = [[0, -1], [-1, -1], [-1, 1], [0, -1], [-1, 1], [0, 1]]; for (const [x, w] of q) { P.push(x * .44, w * c, w * s); U.push(-x, w); } }
  const g = flameGeo.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
const flameMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, seed: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform float k, seed; float n(float x){ return sin(x * 3.1 + seed * 7.) * .5 + sin(x * 7.7 + seed * 13.) * .3 + sin(x * 15. - seed * 5.) * .2; }
    void main(){ float x = q.x, w = (.30 + .75 * sqrt(x) * (1. - x * .72)) * (1. + .30 * n(x * 2.2)), r = abs(q.y + .16 * n(x * 1.7 + 3.) * x) / max(w, .02), e = pow(max(0., 1. - r), 1.6) * smoothstep(1., .35, x + .22 * n(q.y * 2.)) * smoothstep(0., .03, x);
      vec3 c = mix(vec3(.25, .55, 2.2), vec3(2.6, 1.05, .22), smoothstep(.02, .30, x)); c = mix(c, vec3(1.6, .28, .03), smoothstep(.45, 1., x)); c += vec3(1.4, 1.2, .9) * pow(e, 3.); gl_FragColor = vec4(c * e * k * 7., 1.); }` });
const GLOSS = 1.95; // un cristal refleja por sus dos caras
const NOPAINT = { uFlake: { value: 0 }, uDirt: { value: 0 } }, BP = new THREE.Vector3();
