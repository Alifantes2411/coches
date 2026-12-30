// Los cercados del ganado: cada animal, con la valla que de verdad lo para (talanquera para toros, malla ganadera para ovejas, cercado alto para la fauna salvaje…), con su puerta y su aviso.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTex } from './textures.js';
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** alto del poste, cada cuánto va uno, grueso, material, travesaños [altura, grosor], malla [desde, hasta, tipo] y si lleva aviso de peligro. */
const T = {
  talanquera: { h: 1.95, paso: 2.4, r: .13, m: 'wood', T: [[.45, .085], [.88, .085], [1.31, .085], [1.74, .085]], peligro: 1 },
  tablas: { h: 1.45, paso: 2.6, r: .075, m: 'wood', T: [[.45, .05], [.85, .05], [1.25, .05]] },
  malla: { h: 1.3, paso: 2.8, r: .055, m: 'wood', T: [[1.2, .012]], red: [.04, 1.08, 'oveja'] },
  alta: { h: 2.6, paso: 3.4, r: .055, m: 'post', T: [[2.5, .022], [1.3, .014]], red: [.03, 2.45, 'caza'] },
  electrica: { h: 2.6, paso: 3.4, r: .06, m: 'post', T: [[2.5, .022], [2.05, .012], [1.6, .012], [.6, .012]], red: [.03, 2.45, 'caza'], peligro: 1 },
  cable: { h: 2.5, paso: 3.0, r: .16, m: 'wood', T: [[.7, .035], [1.25, .035], [1.8, .035], [2.3, .035]], hilo: 'post', peligro: 1 },
};
const CUAL = { toro: 'talanquera', bufalo: 'talanquera', vaca: 'tablas', caballo: 'tablas', camello: 'tablas', oveja: 'malla', cabra: 'malla', llama: 'malla', ciervo: 'alta', reno: 'alta', canguro: 'alta', avestruz: 'alta', alce: 'electrica', cebra: 'electrica', jirafa: 'electrica', elefante: 'cable' };
const OJO = { ES: ['PELIGRO', 'TOROS BRAVOS'], TH: ['อันตราย', 'DANGER'], CA: ['DANGER', 'KEEP OUT'], KE: ['HATARI', 'DANGER'], ZA: ['GEVAAR', 'DANGER'] };
const redes = {}; const red = k => redes[k] ||= (() => { const caza = k === 'caza', t = canvasTex(256, 256, g => { g.clearRect(0, 0, 256, 256); g.strokeStyle = '#a9afb2'; const n = caza ? 6 : 4; for (let i = 0; i < n; i++) { g.lineWidth = 3.4; g.beginPath(); g.moveTo((i + .5) * 256 / n, 0); g.lineTo((i + .5) * 256 / n, 256); g.stroke(); } for (let y = 8, d = caza ? 38 : 28; y < 256; y += d, d *= caza ? 1.04 : 1.16) { g.lineWidth = 3.8; g.beginPath(); g.moveTo(0, 256 - y); g.lineTo(256, 256 - y); g.stroke(); } }); t.wrapS = THREE.RepeatWrapping; t.userData.hold = true; return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .04, depthWrite: false, side: THREE.DoubleSide, roughness: .45, metalness: .5 }); })();
/** `q`: {x, z, r, f, i} del prado; `mira`: hacia dónde queda la pista (radianes). Devuelve las mallas, ya puestas en `G`. */
export function cercado({ G, M, q, mira, height, pais, upd, R }) {
  const k = T[CUAL[q.f] || 'tablas'], n = Math.max(12, Math.round(2 * PI * q.r / k.paso)), P = [], L = { wood: [], post: [] }, uvs = [], pos = [], idx = [], fin = k.hilo || k.m;
  // un corral tiene los lados rectos y las esquinas redondeadas; dentro cabe el círculo por el que andan los animales
  for (let i = 0; i < n; i++) { const t = i / n * 2 * PI, r = q.r * .84 / (Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5) ** .2, x = q.x + Math.sin(t + mira) * r, z = q.z + Math.cos(t + mira) * r; P.push(V(x, height(x, z), z)); }
  const barra = (a, b, r, r2 = r, lados = 6) => { const v = b.clone().sub(a), l = v.length(), g = new THREE.CylinderGeometry(r2, r, l, lados, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), v.normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }, sube = (p, y) => V(p.x, p.y + y, p.z);
  const puerta = Math.round(n * (.5 + (R() - .5) * .3)); // de espaldas a la pista
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], grueso = i === puerta || i === (puerta + 1) % n; L[k.m].push(barra(sube(a, -.5), sube(a, k.h + (grueso ? .25 : (R() - .5) * .08)), k.r * (grueso ? 1.35 : 1), k.r * (grueso ? 1.3 : .92), 8));
    if (i === puerta) { const A = a.clone().lerp(b, .06), B = a.clone().lerp(b, .94), h = Math.min(k.h - .15, 1.5); for (const y of [.25, .55, .85, 1.15, h]) L.post.push(barra(sube(A, y), sube(B, y), .024)); for (const p of [A, B]) L.post.push(barra(sube(p, .2), sube(p, h + .03), .03)); L.post.push(barra(sube(A, .25), sube(B, h), .02)); continue; }
    for (const [y, r] of k.T) L[r < .04 ? 'post' : fin].push(barra(sube(a, y + (r > .04 ? (R() - .5) * .05 : 0)), sube(b, y + (r > .04 ? (R() - .5) * .05 : 0)), r, r, r < .04 ? 4 : 7));
    if (k.red) { const o = pos.length / 3, d = Math.hypot(b.x - a.x, b.z - a.z) / (k.red[2] === 'caza' ? 1 : .8); for (const [p, u] of [[a, 0], [b, d]]) for (const [y, v] of [[k.red[0], 0], [k.red[1], 1]]) { pos.push(p.x, p.y + y, p.z); uvs.push(u, v); } idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } }
  const out = [], pon = (g, m, sombra) => { const o = new THREE.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; G.add(o); out.push(o); };
  for (const m of ['wood', 'post']) if (L[m].length) pon(mergeGeometries(L[m]), M[m], true);
  if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); pon(g, red(k.red[2]), false); }
  if (k.peligro) { const [a, b] = q.f === 'toro' ? OJO.ES : OJO[pais] || ['PELIGRO', 'DANGER'], t = avisos[a + b] ||= new THREE.MeshStandardMaterial({ roughness: .5, map: canvasTex(384, 288, (g, w, h) => { g.fillStyle = '#f2c21a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141414'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#141414'; g.textAlign = 'center'; g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2 + 66, 142); g.lineTo(w / 2 - 66, 142); g.fill(); g.fillStyle = '#f2c21a'; g.font = '900 84px Arial'; g.fillText('!', w / 2, 132); g.fillStyle = '#141414'; g.font = '900 58px Arial,"Noto Sans Thai","Leelawadee UI"'; g.fillText(a, w / 2, 204, w - 50); g.font = '700 40px Arial'; g.fillText(b, w / 2, 254, w - 50); }) }); t.map.userData.hold = true; const S = []; for (const i of [0, Math.round(n / 3), Math.round(n * 2 / 3)]) { if (i === puerta) continue; const p = P[i], c = P[(i + 1) % n], g = new THREE.BoxGeometry(1.0, .75, .03), x = (p.x + c.x) / 2, z = (p.z + c.z) / 2, an = Math.atan2(x - q.x, z - q.z); g.rotateY(an); S.push(g.translate(x + Math.sin(an) * .16, (p.y + c.y) / 2 + 1.35, z + Math.cos(an) * .16)); } pon(mergeGeometries(S), t, true); }
  const lejos = 260 + q.r; upd.push(cam => { const v = Math.hypot(cam.position.x - q.x, cam.position.z - q.z) < lejos; for (const o of out) o.visible = v; }); return out;
}
const avisos = {};
