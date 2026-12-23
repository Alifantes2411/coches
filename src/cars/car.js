// Monta un coche completo: exterior ya preparado, cristales, faros, ruedas, interior y luces.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZONES } from '../../engine/index.ts';
import { makeField, makeHit } from './body.js';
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
import { glassMaterial, loadShell, paintMaterial, shade, shellReady, solids, tailMaterial } from './shell.js';
export { drawCluster, shellReady };

export const MODELS = { c3: C3, p206: P206, fiesta: FIESTA, ibiza: IBIZA, clio: CLIO, corsa: CORSA, polo: POLO, punto: PUNTO };
const PI = Math.PI;
const std = (color, rough = 0.6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let SM; const shared = () => SM ||= { ...solids(), tyre: tyreMat(), disc: std('#8a8d90', .35, .9, { side: THREE.DoubleSide }), calliper: std('#3a3c3f', .6, .4), barrel: std('#6f7377', .5, .6, { side: THREE.DoubleSide }), mirror: std('#dfe6ee', .02, 1), back: std('#070708', .95, 0, { side: THREE.DoubleSide }) };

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
function buildWheel(spec, shell) {
  const R = spec.wheelR, w = spec.tyreW, r = spec.rimR, h = w / 2, M = shared(), grp = new THREE.Group(), add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; if (name) o.name = name; grp.add(o); return o; }, lathe = (p, n) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n); g.rotateX(PI / 2); return g; };
  // neumático con talón, protector de llanta, flanco abombado y hombro
  add(lathe([[r - .004, -h * .80], [r + .012, -h * .92], [r + .040, -h * 1.03], [R - .034, -h * 1.02], [R - .014, -h * .95], [R - .004, -h * .82], [R, -h * .4], [R, 0], [R, h * .4], [R - .004, h * .82], [R - .009, h * .90], [R - .016, h * .955], [R - .030, h * 1.01], [r + .055, h * 1.035], [r + .034, h * 1.02], [r + .020, h * .985], [r + .014, h * .985], [r + .008, h * .93], [r - .001, h * .90], [r - .004, h * .80]], 72), M.tyre).castShadow = true;
  add(lathe([[r - .030, -h * .75], [r + .003, -h * .84], [r - .012, -h * .7], [r - .026, -h * .2], [r - .026, h * .40], [r - .016, h * .62], [r - .004, h * .74], [r + .002, h * .86]], 64), M.barrel);
  add(shell.near['rim'], M[spec.rim.mat || 'silver'], 'cara'); const disc = new THREE.RingGeometry(.065, .128, 48); disc.translate(0, 0, .012); add(disc, M.disc); const back = new THREE.CircleGeometry(r - .02, 32); back.translate(0, 0, -.02); add(back, M.back);
  if (spec.rim.logo) { const [d, bg] = spec.rim.logo, z = shell.meta.dish[0]; if (bg) { const o = new THREE.CircleGeometry(d * (bg === 1 ? .74 : bg), 36); o.translate(0, 0, z + .0006); add(o, M.back, 'cara'); } const q = new THREE.PlaneGeometry(d, d); q.translate(0, 0, z + .0012); add(q, new THREE.MeshStandardMaterial({ map: badgeTex(spec.id), transparent: true, metalness: .8, roughness: .25 }), 'cara'); }
  // girando deprisa los radios se funden: disco con la media de metal a cada radio y un resto de estrías que sigue dando vueltas
  const cover = shell.meta.cover, tone = 184, tx = cv(256, 256, (c, W) => { const im = c.createImageData(W, W), D = im.data; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = (i + .5) / W * 2 - 1, y = (j + .5) / W * 2 - 1, d = Math.hypot(x, y), o = (j * W + i) * 4, f = Math.min(47.99, d * 48), k = f | 0, a = Math.atan2(y, x); const m = cover[k] + (cover[k + 1] - cover[k]) * (f - k), streak = m > .02 && m < .98 ? .10 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 5) : 0, v = 14 + (tone - 14) * Math.min(1, Math.max(0, m * .92 + streak * m)); D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255; } c.putImageData(im, 0, 0); });
  const seg = lathe(shell.meta.dish.map((z, i) => [Math.max(.0005, (r - .004) * i / 14), z + .002]), 40); { const P = seg.attributes.position, U = seg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 + P.getX(i) / r / 2, .5 + P.getY(i) / r / 2); }
  const bl = add(seg, new THREE.MeshStandardMaterial({ map: tx, metalness: .35, roughness: .42, transparent: true, opacity: 0, side: THREE.DoubleSide }), 'giro'); bl.visible = false; grp.userData.pitch = 2 * PI / spec.rim.n; return grp;
}

const badges = {}; function badgeTex(id) {
  return badges[id] ||= cv(256, 256, (c) => {
    c.scale(2, 2); c.strokeStyle = c.fillStyle = '#eef0f2'; c.lineWidth = 15; c.lineJoin = 'miter';
    if (id === 'c3') for (const y of [58, 92]) { c.beginPath(); c.moveTo(24, y + 18); c.lineTo(64, y - 20); c.lineTo(104, y + 18); c.stroke(); }
    else if (id === 'fiesta') { const E = (a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(64, 64, a, b, 0, 0, 7); c.fill(); }; E(62, 26, '#e8eaec'); E(58, 22.5, '#0d2f7a'); c.strokeStyle = '#dfe3ea'; c.lineWidth = 1.6; c.beginPath(); c.ellipse(64, 64, 54, 19, 0, 0, 7); c.stroke(); c.fillStyle = '#f4f6f8'; c.font = 'italic 700 34px "Brush Script MT","Segoe Script","Snell Roundhand",cursive'; c.textAlign = 'center'; c.fillText('Ford', 64, 75); }
    else if (id === 'ibiza') { // S de dos bandas
      const B = (p, f) => { c.fillStyle = f; c.beginPath(); p.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fill(); }; c.beginPath(); c.moveTo(24, 6); c.lineTo(122, 6); c.lineTo(122, 104); c.quadraticCurveTo(122, 122, 104, 122); c.lineTo(6, 122); c.lineTo(6, 24); c.quadraticCurveTo(6, 6, 24, 6); c.fill();
      B([[128, 34], [128, 41], [62, 36]], '#0a0b0c'); B([[0, 42], [128, 62], [128, 70], [0, 47]], '#0a0b0c'); B([[0, 60], [128, 78], [128, 86], [0, 65]], '#0a0b0c'); B([[0, 82], [0, 91], [72, 88]], '#0a0b0c'); }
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
const plateTex = t => cv(528, 126, (c, w, h) => { c.fillStyle = '#0b0c0d'; c.fillRect(0, 0, w, h); c.translate(8, 7); w = 512; h = 112; c.fillStyle = '#f1f2ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#123c9c'; c.fillRect(0, 0, 44, h); c.fillStyle = '#f7d21a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(22 + 13 * Math.cos(i * PI / 6), 36 + 13 * Math.sin(i * PI / 6), 2.2, 0, 7); c.fill(); } c.fillStyle = '#111'; c.font = 'bold 84px Arial Narrow, Arial'; c.textAlign = 'center'; c.fillText(t, 278, 86); c.lineWidth = 5; c.strokeStyle = '#111'; c.strokeRect(2, 2, w - 4, h - 4); });

// ---------- plantilla por modelo (geometrías compartidas) ----------
const cache = {}, NOT_SOLID = new Set(['paint', 'trimB', 'glass', 'lens', 'lensR', 'lensD', 'rim', 'forro']);
function template(id) {
  if (cache[id]) return cache[id]; const spec = MODELS[id], shell = loadShell(id), { meta } = shell, B = makeHit(makeField({ ...spec, feat: [], folds: [] })), rest = [], plane = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; rest.push(o); return o; };
  // matrículas (del tamaño justo del soporte: así se doblan igual al chocar) e insignias
  const pm = std('#fff', .45, 0, { map: plateTex(spec.plate), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); for (const p of meta.plates) { const o = plane(new THREE.PlaneGeometry(.532, .124), pm); o.rotation.order = 'YXZ'; o.rotation.set(p.tilt, p.s * PI / 2, 0); o.position.set(p.x - p.s * .003, p.y, 0).add(new THREE.Vector3(0, 0, .0058).applyEuler(o.rotation)); }
  const word = (t, font = '900 italic 92px Arial') => cv(512, 128, (c, w) => { c.font = font; c.textAlign = 'center'; c.fillStyle = '#e9ecef'; c.fillText(t, w / 2, 98); });
  for (const b of meta.badges) { const o = plane(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({ map: b.t[0] === '#' ? word(b.t.slice(1), b.font) : badgeTex(b.t), transparent: true, metalness: .9, roughness: .2, polygonOffset: true, polygonOffsetFactor: -2 })), q = b.q.map((v, i) => v + b.n[i] * b.off); o.position.set(...q); o.lookAt(q[0] + b.n[0], q[1] + b.n[1], q[2] + b.n[2]); }
  for (const o of rest) { o.updateMatrix(); o.geometry.applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.quaternion.identity(); } // en coordenadas del coche, para que se abollen con la chapa
  // bombillas: casquillo cromado y filamento
  const caps = [], bulbs = []; for (const b of meta.bulbs) for (const s of [1, -1]) { const r = Math.min(.016, b.r * .26), c = new THREE.CylinderGeometry(r * .55, r * .8, b.d * .9 + r, 16); c.rotateZ(-PI / 2); c.translate(b.x + (b.d * .9 + r) / 2, b.y, s * b.z); const e = new THREE.SphereGeometry(r * .8, 16, 10); e.translate(b.x + b.d * .9 + r, b.y, s * b.z); (b.kind === 'main' ? caps : bulbs).push(c, e); const t = new THREE.TorusGeometry(r * 1.25, r * .28, 8, 20); t.rotateY(PI / 2); t.translate(b.x + .004, b.y, s * b.z); bulbs.push(t); }
  const third = new THREE.BoxGeometry(.012, .016, .24); third.translate(meta.third[0], meta.third[1], 0);
  const mirrors = meta.mirrors.map(q => { const s = new THREE.Shape(); q.pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new THREE.ShapeGeometry(s), uv = g.attributes.uv, sg = q.side === 'L' ? -1 : 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - sg * uv.getX(i) / (q.w * 2), .5 + uv.getY(i) / (q.h * 2)); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, 0, P.getY(i), sg * P.getX(i)); if (sg < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } g.computeVertexNormals(); g.rotateY(-sg * .06); g.translate(...q.at); return { side: q.side, geo: g, pos: q.pos }; });
  const solid = Object.keys(shell.near).filter(m => !NOT_SOLID.has(m)), shadow = shell.far.shadow; delete shell.far.shadow;
  return cache[id] = { spec, B, shell, solid, rest, caps: caps.length ? mergeGeometries(caps) : null, bulbs: mergeGeometries(bulbs), third, inter: buildInterior(spec, B, badgeTex), wheel: buildWheel(spec, shell), mirrors, shadow };
}

const BQ = new THREE.Quaternion(), BX = new THREE.Vector3(1, 0, 0), BY = new THREE.Vector3(0, 1, 0), MeshShade = {};
export function createCar(id, color) {
  const T = template(id), { spec, shell } = T, N = shell.near, F = shell.far, S = shared(), root = new THREE.Group(), chassis = new THREE.Group(); root.add(chassis);
  N.paint.boundingBox || N.paint.computeBoundingBox(); const U = damageUniforms(N.paint.boundingBox, spec.axle, spec.wheelR, spec.halfWidth), own = new Map(), hurt = m => { if (!own.has(m)) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; own.set(m, damageable(c, U)); } return own.get(m); };
  const mine = [], my = (m, kind) => { mine.push(m); return damageable(m, U, kind); }, lod = [], add = (name, m, order) => { if (!N[name]) return null; const o = new THREE.Mesh(N[name], m); o.receiveShadow = true; if (order) o.renderOrder = order; chassis.add(o); lod.push([o, N[name], F[name]]); return o; };
  const paint = my(paintMaterial(color), 'paint'), trim = my(shade(new THREE.MeshPhysicalMaterial({ color: '#0c0d0f', roughness: .42, clearcoat: .35, clearcoatRoughness: .25, side: THREE.DoubleSide }), { inner: true, id: 'marco' })), glass = my(glassMaterial(.5, 1), 'glass'), lens = my(glassMaterial(.05, .9), 'lens'), red = my(tailMaterial('#c00308', 1), 'tail'), deep = my(tailMaterial('#420204', .35), 'tail');
  for (const m of [paint, trim]) { m.userData.u.uRoof.value.fromArray(T.inter.roof); m.userData.u.uBelt.value = spec.beltY + .10; }
  const body = add('paint', paint); add('trimB', trim); for (const m of T.solid) if (S[m]) add(m, hurt(S[m])); else console.warn('material sin definir', id, m); add('lensR', red); add('lensD', deep); const lining = my(shade(std('#fff', .95), { id: 'forro' })), roof = new THREE.Color().fromArray(T.inter.roof); add('forro', lining); add('lens', lens, 3); add('glass', glass, 4);
  // la sombra la proyecta la malla sencilla: mismo contorno con muchos menos triángulos
  const cast = new THREE.Mesh(T.shadow, MeshShade.m ||= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); cast.customDepthMaterial = my(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })); cast.castShadow = true; chassis.add(cast);
  for (const r of T.rest) { const o = r.clone(); o.material = hurt(r.material); chassis.add(o); }
  const bulbM = my(std('#dfe8f0', .1, 0, { emissive: '#cfe0f0', emissiveIntensity: .4 })); chassis.add(new THREE.Mesh(T.bulbs, bulbM)); if (T.caps) chassis.add(new THREE.Mesh(T.caps, hurt(T.capM ||= std('#d9dde0', .15, 1))));
  const thirdM = my(std('#5a0406', .3, 0, { emissive: '#ff1a10', emissiveIntensity: 0 })); chassis.add(new THREE.Mesh(T.third, thirdM));
  // interior propio (el volante y el cuadro son individuales)
  const inter = T.inter.group.clone(true); chassis.add(inter);
  const inShadow = []; inter.traverse(o => { if (o.castShadow) { inShadow.push(o); o.castShadow = false; } }); // solo hace falta dentro
  let steer = null, idx = []; T.inter.group.traverse(o => idx.push(o)); let i = 0; inter.traverse(o => { if (idx[i] === T.inter.steer) steer = o; i++; });
  const mir = { C: inter.getObjectByName('mirrorC') }, mirPos = { C: [spec.eye[0] - .1, spec.eye[1] + .06, 0] };
  for (const q of T.mirrors) { const o = mir[q.side] = new THREE.Mesh(q.geo, S.mirror); chassis.add(o); mirPos[q.side] = q.pos; }
  const wheels = [];
  for (const [sx, sz] of [[1, -1], [1, 1], [-1, -1], [-1, 1]]) {
    const pivot = new THREE.Group(), spin = new THREE.Group(), w = T.wheel.clone(); if (sz < 0) w.rotation.y = PI; spin.add(w); pivot.add(spin);
    const bl = w.getObjectByName('giro'); bl.material = bl.material.clone(); mine.push(bl.material); const cal = new THREE.Mesh(CAL ||= calGeo(), S.calliper); if (sz < 0) cal.rotation.y = PI; pivot.add(cal);
    pivot.position.set(sx * spec.axle, spec.wheelR, sz * spec.track); root.add(pivot); wheels.push({ x: sx * spec.axle, z: sz * spec.track, pivot, spin, wheel: w, face: w.getObjectByName('cara'), blur: bl, front: sx > 0, side: sz });
  }
  return {
    id, spec, root, chassis, body, mirPos, wheels, steer, interior: inter, cluster: T.inter.cluster, paint,
    setColor(c) { paint.color.set(c); },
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
    setFar(v) { if (this.far === v) return; this.far = v; for (const [o, a, b] of lod) { o.visible = !v || !!b; if (o.visible) o.geometry = v ? b : a; } for (const w of wheels) w.face.geometry = v ? F.rim : N.rim; },
    // con texturas: los espejos enseñan lo que hay detrás; sin ellas, reflejan el entorno
    setMirrors(t) { if (this.mt === t) return; this.mt = t; for (const k in mir) mir[k].material = t ? t[k].mat : k === 'C' ? T.inter.mirror : S.mirror; },
    setBrake(v) { red.userData.u.uBrake.value = deep.userData.u.uBrake.value = v; thirdM.emissiveIntensity = v * 4; },
    setCockpit(v) { for (const o of inShadow) o.castShadow = v; glass.userData.u.uTint.value = v ? .04 : .5; glass.userData.u.uSpec.value = v ? .10 : 1; for (const m of [paint, trim]) m.userData.u.uInside.value = v ? 1 : .35; lining.color.copy(roof).multiplyScalar(v ? .62 : .42); },
    dispose() { mine.forEach(m => m.dispose()); own.forEach(m => m.dispose()); },
  };
}
let CAL; function calGeo() { const s = new THREE.Shape(); s.absarc(0, 0, 0.142, 0.6, 1.7); s.absarc(0, 0, 0.085, 1.7, 0.6, true); const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -0.018); return g; }

