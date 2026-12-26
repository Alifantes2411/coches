// Atlas de detalles de la carrocería: cuatro vistas (costado, techo, frente y zaga) dibujadas en un lienzo por capas.
// El escultor (body.js) apunta los trazos; `paintAtlas` los pinta, igual en el horno que dentro del juego.
import * as THREE from 'three';
export const S = 640, VW = 4.1, OX = 2.05, HV = 1.6, HZ = 0.9, AW = Math.round(VW * S), AH = Math.round((HV * 2 + HZ) * S);
/** Vistas del atlas. `k`, `m`: escala y centro de los coches que no caben a tamaño natural. */
export const viewsOf = (k = 1, m = 0) => ({
  side: { r: [0, 0, VW, HV], p: q => [(q[0] - m) * k + OX, HV - q[1] * k], d: [0, 0, 1] },
  top: { r: [0, HV, VW, HZ], p: q => [(q[0] - m) * k + OX, HV + q[2] * k], d: [0, 1, 0] },
  front: { r: [0, HV + HZ, HZ, HV], p: q => [q[2] * k, HV * 2 + HZ - q[1] * k], d: [1, 0, 0] },
  rear: { r: [1, HV + HZ, HZ, HV], p: q => [1 + q[2] * k, HV * 2 + HZ - q[1] * k], d: [-1, 0, 0] },
});
/** Punto del atlas que toca a una posición vista desde el lado `w`: costado, arriba, frente o zaga (4: fuera del atlas). */
export function atlasUV(w, x, y, z, o, k = 1, m = 0) { x = (x - m) * k; y *= k; z = Math.abs(z) * k; const [u, v] = w === 0 ? [x + OX, HV - y] : w === 1 ? [x + OX, HV + z] : w === 2 ? [z, HV * 2 + HZ - y] : w === 3 ? [1 + z, HV * 2 + HZ - y] : [0, 0]; o[0] = u * S / AW; o[1] = v * S / AH; }
const NAMES = ['side', 'top', 'front', 'rear'];
/** Libreta de trazos: se usa como un lienzo, pero solo apunta. Capas: 0 color, 1 pintura y metal, 2 corte, rugosidad y luz, 3 relieve. */
export class Sketch {
  constructor(boxes) { this.boxes = boxes.map(r => r.map(v => v * S)); this.paths = []; this.ops = []; this.seen = new Map(); this.layers = [0, 1, 2, 3].map(l => new Pen(this, l)); }
  path(p, c) { const k = c + '|' + p; let i = this.seen.get(k); if (i === undefined) { i = this.paths.push(p) - 1; this.seen.set(k, i); if (c) p.push(null); } return i; }
  data() { return { w: AW, h: AH, boxes: this.boxes, paths: this.paths.map(p => { const c = p.at(-1) === null ? 1 : 0, q = c ? p.slice(0, -1) : p; return [c, ...q.map((v, i) => i < 2 ? v : Math.round((v - q[i - 2]) * 10) / 10)]; }), ops: this.ops }; }
}
class Pen {
  constructor(sk, l) { this.sk = sk; this.l = l; this.view = 0; this.lineWidth = 1; this.globalAlpha = 1; this.lineCap = 'butt'; this.lineJoin = 'miter'; this.reset(); }
  reset() { this.lineWidth = 1; this.globalAlpha = 1; this.lineCap = 'butt'; this.lineJoin = 'miter'; this.fillStyle = this.strokeStyle = '#000'; }
  beginPath() { this.p = []; this.c = 0; } moveTo(x, y) { this.p.push(Math.round(x * 10) / 10, Math.round(y * 10) / 10); } lineTo(x, y) { this.moveTo(x, y); } closePath() { this.c = 1; }
  add(kind, style) { this.sk.ops.push([this.l, this.view, this.sk.path(this.p.slice(), this.c), kind, style, this.globalAlpha, ...(kind ? [Math.round(this.lineWidth * 100) / 100, this.lineCap === 'round' ? 1 : 0, this.lineJoin === 'round' ? 1 : 0] : [])]); }
  fill() { this.add(0, this.fillStyle); } stroke() { this.add(1, this.strokeStyle); }
}
/** Pinta los trazos y devuelve las tres texturas. Va también dentro de un hilo aparte: no puede usar nada de fuera. */
export function paintAtlas(D) {
  const W = D.w, H = D.h, n = W * H, base = ['#000', 'rgb(255,0,0)', 'rgb(0,80,0)', '#808080'];
  const P = D.paths.map(q => { const c = q[0], o = q.slice(1); for (let i = 2; i < o.length; i++) o[i] += o[i - 2]; return [c, o]; });
  const data = base.map((col, l) => { let c; if (typeof document === 'undefined') c = new OffscreenCanvas(W, H); else { c = document.createElement('canvas'); c.width = W; c.height = H; } const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = col; g.fillRect(0, 0, W, H);
    let v = -1; g.save(); for (const o of D.ops) { if (o[0] !== l) continue; if (o[1] !== v) { g.restore(); g.save(); v = o[1]; const b = D.boxes[v]; if (b) { g.beginPath(); const e = v === 1 ? 10 : 0, w = v === 3 ? 10 : 0; g.rect(b[0] - w, b[1] - e, b[2] + w, b[3] + e); g.clip(); /* el techo y la zaga pasan un pelo del eje: si no, sale una raya en medio */ } } const [c2, p] = P[o[2]]; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (c2) g.closePath(); g.globalAlpha = o[5]; if (o[3]) { g.lineWidth = o[6]; g.lineCap = o[7] ? 'round' : 'butt'; g.lineJoin = o[8] ? 'round' : 'miter'; g.strokeStyle = o[4]; g.stroke(); } else { g.fillStyle = o[4]; g.fill(); } } g.restore();
    const d = g.getImageData(0, 0, W, H).data; c.width = c.height = 0; return new Uint32Array(d.buffer); });
  const [C, M, X, R] = data, t1 = new Uint32Array(n), t2 = new Uint32Array(n), h = new Uint8Array(n), t3 = new Uint8Array(n).fill(128);
  for (let i = 0; i < n; i++) { t1[i] = (C[i] & 0xffffff) | (M[i] << 24); t2[i] = (X[i] & 0xffffff) | ((M[i] >> 8 & 255) << 24); h[i] = R[i]; }
  for (let y = 1; y < H - 1; y++) { let i = y * W + 1, a = h[i - 1 - W] + 2 * h[i - 1] + h[i - 1 + W], b = h[i - W] + 2 * h[i] + h[i + W]; for (let x = 1; x < W - 1; x++, i++) { const c = h[i + 1 - W] + 2 * h[i + 1] + h[i + 1 + W]; t3[i] = (a + 2 * b + c) >> 4; a = b; b = c; } t3[y * W] = t3[y * W + 1]; }
  return { t1: new Uint8Array(t1.buffer), t2: new Uint8Array(t2.buffer), t3 };
}
/** Texturas del atlas: color y pintura, corte y rugosidad, y relieve. Una vez en la tarjeta, se sueltan los 60 MB de la memoria del juego. */
export function atlasMaps({ t1, t2, t3 }) {
  const tex = (d, f, aniso) => { const t = new THREE.DataTexture(d, AW, AH, f); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.onUpdate = () => { t.onUpdate = null; t.source.data = { data: null, width: AW, height: AH }; }; t.needsUpdate = true; return t; };
  const detail = tex(t1, THREE.RGBAFormat, 8), aux = tex(t2, THREE.RGBAFormat, 8), height = tex(t3, THREE.RedFormat, 4); detail.colorSpace = THREE.SRGBColorSpace; height.unpackAlignment = 1; return { detail, aux, height };
}
let hand, turn = 0; const jobs = new Map();
/** Pinta un atlas sin parar el juego: en otro hilo si el navegador deja, o aquí mismo si no. */
export function paintAside(D) {
  if (hand === undefined) try { hand = new Worker(URL.createObjectURL(new Blob([`const f = ${paintAtlas.toString()}; onmessage = e => { try { const r = f(e.data[1]); postMessage([e.data[0], r], [r.t1.buffer, r.t2.buffer, r.t3.buffer]); } catch (x) { postMessage([e.data[0], null]); } };`], { type: 'text/javascript' }))); hand.onmessage = e => { const [D, ok] = jobs.get(e.data[0]); jobs.delete(e.data[0]); ok(e.data[1] || paintAtlas(D)); }; hand.onerror = () => { hand = null; for (const [D, ok] of jobs.values()) ok(paintAtlas(D)); jobs.clear(); }; } catch { hand = null; }
  if (!hand) return Promise.resolve(paintAtlas(D)); return new Promise(ok => { jobs.set(++turn, [D, ok]); hand.postMessage([turn, D]); });
}
export { NAMES };
