// Esculpe un coche a partir de su ficha: carrocería, piezas en relieve, faros, espejos, interior, ruedas y piloto.
// No va en el juego: tools/hornear.mjs guarda el resultado en src/assets/coches y horno.js lo lee.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildBody, meshField, smooth, curve } from './body.js';
import { archPath } from './common.js';
import { MODELS } from './modelos.js';
import { buildInterior } from './interior.js';
import { regionOf, PART } from './damage.js';
import { pack, coarse } from './paint.js';
import { buildWheel } from './wheel.js';
import { buildGuts, buildUnder } from './guts.js';
import { driverTemplate } from './driver.js';
import { mat } from './mats.js';
import { dress } from './externo.js';
import { pairs } from './espejo.js';

const PI = Math.PI;
// acabados de las piezas sueltas (van en cada vértice de una sola malla)
const FIN = {
  black: { color: '#0b0c0d', rough: .6 }, plastic: { color: '#17181a', rough: .72 }, chrome: { color: '#e4e6e8', rough: .10, metal: 1 }, dark: { color: '#060607', rough: .95 }, lip: { color: '#0a0a0b', rough: .8 }, exhaust: { color: '#77797c', rough: .3, metal: 1 }, gloss: { color: '#08090a', rough: .08 },
  lensW: { color: '#d3d7da', rough: .07, metal: .25 }, lensO: { color: '#d4660d', rough: .07 }, lensR: { color: '#a30b0e', rough: .07 }, mesh: { color: '#111214', rough: .5, metal: .2 }, vent: { color: '#060607', rough: .9 }, paint: { paint: 1 }, white: { color: '#e6e8e8', rough: .20 }, ribete: { color: '#b3120f', rough: .3 }, bowl: { color: '#dfe4e8', rough: .13, metal: .9 },
};

// ---------- SDF auxiliares ----------
const box = (x, y, z, cx, cy, cz, a, b, c, r) => { const qx = Math.abs(x - cx) - a + r, qy = Math.abs(y - cy) - b + r, qz = Math.abs(z - cz) - c + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
const fgeo = (f, b, c, e) => { const m = meshField(f, b, c, false, e), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3)); g.setIndex(m.T); return g; };


// ---------- plantilla por modelo (geometrías compartidas) ----------
/** Todo lo que no cambia de un modelo. Tarda varios segundos: solo la llama tools/hornear.mjs, y el juego lee el resultado. */
export function sculpt(id, spec = MODELS[id]) {
  const big = !!spec.big, B = buildBody(spec), P = panels(spec, B), reg = regionOf(P), pieces = [], rest = [], hidden = [];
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
    // rueda de repuesto colgada del portón, con funda
    spare(z, y, r, w) { const x = at('rear', z, y)[0], g = new THREE.LatheGeometry([[.0001, 0], [r * .55, -.012], [r * .84, -.010], [r * .97, .022], [r, w * .5], [r * .95, w]].map(q => new THREE.Vector2(...q)), 44).rotateZ(-PI / 2).translate(x - w - .02, y, z); put(g, 'black', PART.rear); const e = new THREE.TorusGeometry(r * .86, .006, 6, 48).rotateY(PI / 2).translate(x - w - .032, y, z); put(e, 'plastic', PART.rear); put(new THREE.CylinderGeometry(.05, .07, .06, 16).rotateZ(PI / 2).translate(x - .01, y, z), 'black', PART.rear); },
  };
  if (spec.trim) spec.trim(T3);
  add(B.floor, 'dark', 0); const under0 = pieces.length;
  const pan = big ? new THREE.BoxGeometry(spec.axle * 2 + .20, .08, .86).translate((spec.box[0] + spec.box[2]) / 2, spec.panY, 0) : new THREE.BoxGeometry(2.8, 0.08, 0.86).translate(0.06, 0.255, 0); add(pan, 'dark', 0); for (const [g, f] of buildUnder(spec, B)) add(g, f, 0); const under = pieces.slice(under0);
  if (!big) for (const [g, f] of buildGuts(spec, B)) hidden.push([g, f]);
  // faros: cubeta + parábolas + bombilla
  const bk = B.bucket.clone(), bp = bk.attributes.position, bn = bk.attributes.normal; for (let i = 0; i < bp.count; i++) { const d = spec.lamps.bucket; bp.setXYZ(i, bp.getX(i) - bn.getX(i) * d * 0.7 - d * 0.25, bp.getY(i) - bn.getY(i) * d * 0.6, bp.getZ(i) - bn.getZ(i) * d * 0.7); }
  bk.computeVertexNormals(); const bucketGeo = bk;
  const refl = new THREE.LatheGeometry([[0.004, -0.050], [0.25, -0.046], [0.5, -0.034], [0.72, -0.014], [0.88, 0.006], [1, 0.028], [1.05, 0.032], [1.07, 0.026]].map((p, i) => new THREE.Vector2(p[0], p[1])), 28);
  const bulbs = [], bowls = [];
  if (spec.drl) for (const L of spec.drl(B)) if (L.length > 1) for (const s of [1, -1]) bulbs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L.map(p => new THREE.Vector3(p[0], p[1], s * p[2])), false, 'centripetal'), Math.min(60, Math.max(8, L.length * 2)), .0048, 6));
  for (const L of spec.lampsAt ? spec.lampsAt(B) : spec.lamps.front) for (const s of [1, -1]) {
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
    g.translate(mx + 0.01, baseY + 0.035, s * (zS + 0.145)); put(g, spec.mirrorPaint === true ? 'paint' : spec.mirrorPaint || 'plastic', side);
    const arm = fgeo((x, y, z) => box(x - .10 * z, y - .25 * z, z, 0, 0, 0, .032, .018, .070, .016), [-.06, -.06, -.09, .06, .06, .09], .009).scale(1, 1, s); if (s < 0) { const ix = arm.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } arm.translate(mx + .015, baseY + .002, s * (zS + .035)); put(arm, 'black', side);
    const ms = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI, e = (v, k) => Math.sign(v) * Math.abs(v) ** 0.55 * k; i ? ms.lineTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])) : ms.moveTo(e(Math.cos(a), 0.080 * MS[2]), e(Math.sin(a), 0.044 * MS[1])); } const gl = new THREE.ShapeGeometry(ms); gl.rotateY(-PI / 2 - s * 0.10); gl.translate(mx - 0.045, baseY + 0.046, s * (zS + 0.140)); const uv = gl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5 - uv.getX(i) / (.160 * MS[2]), .5 + uv.getY(i) / (.088 * MS[1])); mirrors.push({ side: s < 0 ? 'L' : 'R', geo: gl, pos: [mx - 0.05, baseY + 0.046, s * (zS + 0.17)], root: [mx + .015, baseY, s * zS], part: side });
  }
  // matrículas, escape, insignias, limpiaparabrisas, antena
  const pm = mat('plate', spec.plate);
  for (const [p, s] of [[spec.plateF, 1], [spec.plateR, -1]]) { const h = B.hit(s > 0 ? 'front' : 'rear', 0, p[1]), o = new THREE.Object3D(); if (big && s > 0) for (const d of [-.05, .03, .055]) for (const z of [0, .24]) { const e = B.hit('front', z, p[1] + d); if (e) h[0] = Math.max(h[0], e[0] - .004); } o.position.set(h[0] + s * 0.013, p[1], 0); o.rotation.order = 'YXZ'; o.rotation.y = s * PI / 2; o.rotation.x = s < 0 ? -spec.plateRtilt : -0.05; map(new THREE.BoxGeometry(0.52, 0.112, 0.004, 46, 10, 1).translate(0, 0, .009), pm, o); const fr = fgeo((x, y, z) => box(x, y, z, 0, 0, -.006, .266, .062, .009, .004), [-.29, -.08, -.02, .29, .08, .02], .011); o.updateMatrix(); add(fr.applyMatrix4(o.matrix), 'black'); }
  const tail = spec.ev ? null : pack((spec.twin ? [-spec.twin, spec.twin] : [0]).flatMap(dz => { const ex = new THREE.CylinderGeometry(0.026, 0.026, 0.16, 20, 1, true); ex.rotateZ(PI / 2 - 0.06); ex.translate(spec.exhaust[0] + 0.01, spec.exhaust[1], spec.exhaust[2] + dz); const inner = new THREE.CircleGeometry(.0255, 18); inner.rotateY(-PI / 2); inner.translate(spec.exhaust[0] + .045, spec.exhaust[1], spec.exhaust[2] + dz); return [[ex, FIN.exhaust], [inner, { color: '#030303', rough: 1 }]]; })).geo; // va suelto: tiembla con el motor
  const decal = (m, w, h, view, a, b, off = 0.003) => { const q = B.hit(view, a, b), n = norm(q), o = new THREE.Mesh(); o.position.set(q[0] + n[0] * off, q[1] + n[1] * off, q[2] + n[2] * off); o.lookAt(o.position.x + n[0], o.position.y + n[1], o.position.z + n[2]); map(new THREE.PlaneGeometry(w, h), m, o); };
  for (const [t, view, a, b, w, h, off, st2] of spec.badges) decal(mat('decal', t, st2), w, h, view, a, b, off ?? .003);
  const cowl = spec.cowl;
  for (const [z0, len] of [[-0.50, 0.58], [0.10, 0.44]]) { const pts = []; for (let i = 0; i <= 10; i++) { const z = z0 + len * i / 10, x = cowl - 0.20 * (Math.abs(z) / 0.66) ** 2.2 - 0.055 * i / 10, q = B.hit('top', x, z); pts.push(new THREE.Vector3(q[0], q[1] + 0.011, z)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0055, 6); add(g, 'black', 0); }
  if (spec.rwiper) { const [z0, z1, y0, y1] = spec.rwiper, pts = []; for (let i = 0; i <= 10; i++) { const h = B.hit('rear', z0 + (z1 - z0) * i / 10, y0 + (y1 - y0) * i / 10); pts.push(new THREE.Vector3(h[0] - 0.012 - .006 * Math.sin(i / 10 * PI), h[1], h[2] * 0 + z0 + (z1 - z0) * i / 10)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.slice(2)), 16, 0.0045, 6), 'black', 0); const arm = pts.slice(0, 7).map((p, i) => new THREE.Vector3(p.x - .008 - .010 * Math.sin(i / 6 * PI), p.y - .006 + .004 * i / 6, p.z)); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arm), 14, .0085, 8), 'black', 0); const h = B.hit('rear', z0, y0), g = new THREE.CylinderGeometry(.019, .025, .024, 22); g.rotateZ(PI / 2); g.translate(h[0] - .012, h[1], z0); add(g, 'black', 0); }
  // surtidores del lavaparabrisas en el capó
  for (const s of [-1, 1]) { const x = cowl + .175, h = B.hit('top', x, s * .24); if (!h) continue; const g = new THREE.SphereGeometry(.011, 12, 8); g.scale(1.3, .55, 1); g.translate(h[0], h[1] + .001, h[2]); add(g, 'black'); }
  if (spec.antenna) { const [ax, ay] = spec.antenna, h = B.hit('top', ax, 0)[1], g = new THREE.CylinderGeometry(0.0015, 0.0035, 0.42, 6); g.translate(0, 0.21, 0); g.rotateZ(spec.antenna[2] ?? 0.95); g.translate(ax, h, 0); add(g, 'black', 0); const b = new THREE.SphereGeometry(0.018, 10, 8); b.scale(1.5, 0.7, 1); b.translate(ax, h, 0); add(b, 'black', 0); }
  if (spec.fin) { const h = B.hit('top', spec.fin, 0)[1], n = norm([spec.fin, h, 0]), tilt = Math.atan2(n[0], n[1]); add(fgeo((x, y, z) => { const t = Math.max(0, Math.min(1, (x + .085) / .17)), H = .055 * (1 - t) ** .55 * smooth(-.075, -.045, x); return Math.max(box(x, y, z, 0, 0, 0, .082, .06, .021 * (1 - .75 * Math.max(0, y) / .055), .012), (y - H) * .7); }, [-.10, -.02, -.035, .10, .075, .035], .010).rotateZ(-tilt).translate(spec.fin, h - .002, 0), spec.finish || 'gloss', 0); }
  // tercera luz de freno
  let third;
  { const y = spec.third, q = B.hit('rear', 0, y); const g = new THREE.BoxGeometry(0.012, 0.016, 0.24); g.translate(q[0] - (spec.thirdOut ?? .001), y, 0); third = g; }
  const inter = big ? null : buildInterior(spec, B);
  const wheel = big ? null : buildWheel(spec);
  // subconjuntos de la carrocería para las piezas que se sueltan (comparten vértices con ella)
  const I = B.body.index.array, A = B.body.attributes.position.array, shells = {}; if (!big) for (const k of [1, 2, 3]) { const L = []; for (let i = 0; i < I.length; i += 3) { let m = -9; for (let q = 0; q < 3; q++) { const v = I[i + q] * 3; m = Math.max(m, reg(A[v], A[v + 1], A[v + 2], k)); } if (m > -.03) L.push(I[i], I[i + 1], I[i + 2]); } const g = new THREE.BufferGeometry(); for (const n in B.body.attributes) g.setAttribute(n, B.body.attributes[n]); g.setIndex(L); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3); shells[k] = g; }
  if (big) { // ficha a medias: el lado izquierdo, los trozos de chapa, el interior, las ruedas y el motor se ponen al cargar (inventados/montar.js)
    const K = pairs(pieces), one = pack(K.one), two = pack(K.two), half = L => { const Q = pairs(L.map(g => [g, {}])); return { one: Q.one.length ? mergeGeometries(Q.one.map(q => clean(q[0]))) : null, two: Q.two.length ? mergeGeometries(Q.two.map(q => clean(q[0]))) : null }; };
    const nose = B.hit('front', .3, bmid(spec))?.[0] ?? spec.box[2] - .05, back = B.hit('rear', .3, bmid(spec) + .02)?.[0] ?? spec.box[0] + .05, lidY = x => (B.hit('top', x, .1)?.[1] ?? .8) - .075;
    return { big: 1, ends: [nose, back, Math.min(lidY(spec.axle + .02), lidY(spec.axle + .28) + .02)], atlas: [spec.ak, spec.am], P, trace: B.trace, B: { body: B.body, glass: B.glass, lamp: B.lamp, low: B.low }, hoodY: B.hit('top', P.hoodX[0] + .02, 0)?.[1] ?? .95, one: { geo: one.geo, range: one.range }, two: { geo: two.geo, range: two.range }, rest, bulbs: half(bulbs), bowls: half(bowls), third, mirrors, bucketGeo, tail };
  }
  inter.group.updateMatrixWorld(true); const driver = driverTemplate(spec, inter.steer.matrixWorld.clone(), inter.lever);
  const { geo, range } = pack(pieces), P0 = P.hoodX[0] + .02;
  return dress(id, spec, { P, B: { body: B.body, glass: B.glass, lamp: B.lamp, low: B.low, maps: B.maps }, hoodY: B.hit('top', P0, 0)?.[1] ?? .95, kit: { geo, range }, kitLow: coarse(geo, .032), guts: pack(hidden).geo, driver, shells, rest, bulbs: mergeGeometries(bulbs), bowls: mergeGeometries(bowls), third, inter, wheel, mirrors, bucketGeo, tail }, under);
}
const bmid = s => .48 + .7 * s.cy;
const clean = g => { const o = new THREE.BufferGeometry(), t = g.index ? g.toNonIndexed() : g; for (const k of ['position', 'normal']) o.setAttribute(k, t.attributes[k]); return o; };
/** Por dónde se parte la carrocería: paragolpes (x, altura del corte) y capó (semiancho a tres distancias, borde delantero). */
function panels(spec, B) { const [yf, yr, hy, h] = spec.panels; return { reg: spec.big ? [spec.axle + .11, yf, spec.axle + .11, yr] : [1.37, yf, 1.37, yr], hood: [...h, hy], hoodX: spec.big ? [spec.cowl + .10, Math.max(spec.cowl + .16, spec.hoodMid), spec.cy] : [spec.cowl + .10, 1.35, 0] }; }

