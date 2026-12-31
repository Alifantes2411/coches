// Quitar bollos sin pintar, como en un taller de verdad: un tubo de luz reflejado en la chapa delata dónde se hunde, se pone la palanca justo detrás y se empuja lo justo. Aquí solo está el juego; ui-bollos.js lo pinta.
import { clamp, seq } from './oficio.js';
/** El panel: casillas a lo ancho y a lo alto, y lo que mide (m). */
export const GW = 64, GH = 40, ANCHO = 1, ALTO = GH / GW;
/** Lo que abarca la punta de la palanca (m), lo que se comba la chapa mientras aprietas y luego vuelve, y desde qué apoyo se queda donde la dejas. */
export const PUNTA = .052, MUELLE = .16, CEDE = .22;
/** `Z`: relieve de la chapa, 0 en su sitio, −1 el fondo de un bollo hondo y por encima de 0 un bulto. `x`, `y`: dónde está la palanca, en metros; `p`: lo que aprietas, de 0 a 1. */
export class Dent {
  constructor(job) {
    const r = this.r = seq(job.seed), lv = job.lv; this.job = job; this.lv = lv; this.n = job.n || [2, 2, 3, 3][lv]; this.max = [48, 44, 55, 48][lv]; this.vivo = [.40, .44, .50, .58][lv]; this.t = 0; this.ready = 1; this.done = false; this.Z = new Float32Array(GW * GH); this.B = [];
    for (let i = 0, k = 0; i < this.n && k < 200; k++) { const b = { x: .14 + r() * .72, y: ALTO * (.2 + r() * .6), w: .068 + r() * .034, h: .58 + r() * .34, a: r() * 3.14, d: .72 + r() * .28 }; if (this.B.some(o => Math.hypot(o.x - b.x, o.y - b.y) < .235)) continue; this.B.push(b); i++; }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = (i + .5) / GW, y = (j + .5) / GW; let z = 0; for (const b of this.B) { const c = Math.cos(b.a), s = Math.sin(b.a), u = ((x - b.x) * c + (y - b.y) * s) / b.w, v = (-(x - b.x) * s + (y - b.y) * c) / (b.w * b.h), q = u * u + v * v; z -= b.d * (Math.exp(-q) - .16 * Math.exp(-((Math.sqrt(q) - 1.75) ** 2) / .14)); } this.Z[j * GW + i] = z; }
    this.x = .5; this.y = ALTO / 2; this.vx = this.vy = 0; this.p = 0; this.mal0 = this.mal; this.golpes = 0; this.sube = 0; this.v = 0; /* cambia cuando se mueve la chapa: solo entonces se vuelve a pintar */
  }
  /** Lo torcida que está la chapa entera. */
  get mal() { let n = 0; for (const v of this.Z) n += v * v; return Math.sqrt(n / this.Z.length); }
  /** Relieve en un punto, en metros. */
  z(x, y) { const u = clamp(x * GW - .5, 0, GW - 1.001), v = clamp(y * GW - .5, 0, GH - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, Z = this.Z, k = j * GW + i; return (Z[k] * (1 - a) + Z[k + 1] * a) * (1 - b) + (Z[k + GW] * (1 - a) + Z[k + GW + 1] * a) * b; }
  /** Lo que hay bajo la punta: 'hondo', 'bulto' o 'bien'. */
  get aqui() { const z = this.z(this.x, this.y); return z < -.14 ? 'hondo' : z > .13 ? 'bulto' : 'bien'; }
  /** Mueve la chapa alrededor de la punta; `k`: cuánto en el centro. Con `tope`, solo hasta su sitio. */
  mueve(k, tope = false) { this.v++; const R = PUNTA, i0 = Math.max(0, Math.floor((this.x - R * 2.2) * GW)), i1 = Math.min(GW - 1, Math.ceil((this.x + R * 2.2) * GW)), j0 = Math.max(0, Math.floor((this.y - R * 2.2) * GW)), j1 = Math.min(GH - 1, Math.ceil((this.y + R * 2.2) * GW)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) / GW - this.x, dy = (j + .5) / GW - this.y, w = Math.exp(-(dx * dx + dy * dy) / (R * R)), q = j * GW + i, z = this.Z[q]; this.Z[q] = tope ? z > 0 ? Math.max(0, z + k * w) : z : clamp(z + k * w, -1.2, 1.2); } }
  /** `hand`: `mx` y `my`, de −1 a 1, mueven la palanca; `ax` y `ay` (el ratón) la llevan a un sitio; `gat` aprieta. */
  step(dt, hand) {
    if (this.done) return; const h = hand || {}, libre = 1 - .82 * this.p, mx = clamp(h.mx || 0, -1, 1), my = clamp(h.my || 0, -1, 1); // apretando casi no se mueve: primero se coloca y luego se empuja
    if (this.mouse && Math.hypot(mx, my) > .2) this.mouse = null; // manda lo último que se ha tocado
    if (h.ax !== undefined && Math.hypot(mx, my) <= .2) { const dx = h.ax - this.x, dy = h.ay - this.y, d = Math.hypot(dx, dy), v = Math.min(d / dt, this.vivo * 2.2 * libre); if (d > 1e-4) { this.x += dx / d * v * dt; this.y += dy / d * v * dt; } this.vx = this.vy = 0; }
    else { const k = Math.min(1, dt * 12), m = Math.max(1, Math.hypot(mx, my)); this.vx += (mx / m * this.vivo * libre - this.vx) * k; this.vy += (my / m * this.vivo * libre - this.vy) * k; this.x += this.vx * dt; this.y += this.vy * dt; }
    this.x = clamp(this.x, .02, ANCHO - .02); this.y = clamp(this.y, .02, ALTO - .02); this.p += (clamp(h.gat || 0) - this.p) * Math.min(1, dt * 7); this.sube = 0;
    if (this.ready > 0) { this.ready -= dt; return; } this.t = Math.min(this.max, this.t + dt); this.sube = Math.max(0, this.p - CEDE) / (1 - CEDE); if (this.sube > 0) this.mueve(this.sube * this.sube * (this.z(this.x, this.y) < -.05 ? .72 : 1.5) * dt); /* donde no hay bollo la chapa se estira enseguida */ if (this.t >= this.max) this.done = true;
  }
  /** Un martillazo por fuera: baja un bulto, pero solo hasta su sitio; donde no lo hay, hunde un poco. */
  golpea() { if (this.done || this.ready > 0) return null; this.golpes++; const z = this.z(this.x, this.y); if (z > .06) { this.mueve(-.24, true); return true; } this.mueve(-.05); return false; }
  /** Dar el trabajo por bueno antes de que se acabe el tiempo. */
  entrega() { if (this.done || this.ready > 0) return null; this.done = true; return this.liso > .8; }
  /** Lo que se ha enderezado, de 0 a 1. */
  get liso() { return clamp(1 - this.mal / this.mal0); }
  get q() { return clamp((this.liso - .30) / .52); }
}
