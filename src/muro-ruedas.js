// Los muros de neumáticos de los bordes, con física: un roce los hunde y te frenan; un golpe fuerte los revienta y las ruedas salen volando, botan, ruedan, chocan entre ellas y con los coches, y los comisarios recogen las que quedan en la pista. Sin dependencias gráficas.
import { newProjection } from '../engine/index.ts';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), CELDA = 4, clave = (x, z) => Math.floor(x / CELDA) * 73856093 ^ Math.floor(z / CELDA) * 19349663;
/** Medidas de una rueda (m, kg): radio, medio ancho, lo que sube cada una en la pila y cuántas hay en cada pila. */
export const RUEDA = { r: .40, a: .118, sube: .235, n: 4, m: 10 };
/** Velocidad del golpe (m/s) a partir de la que el muro se rompe; por debajo cede y empuja. Hasta dónde se hunde antes de caerse (m). */
export const ROMPE = 5, HUNDE = .52;
const { r: RR, a: RA, m: MR } = RUEDA, IA = 1 / (MR * RR * RR * .78), ID = 1 / (MR * (RR * RR * .42 + RA * RA / 3)), MUELLE = 52000, FRENO = 2600, ATADAS = 2.1; // IA, ID: inversas de la inercia, alrededor del eje y de lado; ATADAS: van unidas unas a otras y cuestan más de mover que sueltas
const MOVIDAS = 220, ALTO = 1.05, PUNTOS = [0, 1, 2, 3].map(k => [Math.cos(k * Math.PI / 2 + .4), Math.sin(k * Math.PI / 2 + .4)]), LIMPIA = 40; // ALTO: lo que mide la barrera de detrás; lo que pasa por encima se va fuera

/** Dónde hay pilas en un circuito: por fuera de las frenadas fuertes, pegadas a la barrera. `sep`: del borde al centro de la rueda. */
export function pilasDe(T, sep = .56) {
  const L = []; if (T.data.street) return L; for (let i = 0; i < T.N; i++) { if (!T.gravel[i] || T.feature[i]) continue; const s = T.gravel[i] === 1 ? -1 : 1, B = (s < 0 ? T.bL : T.bR)[i]; if (B < 20) continue; const l = s * (B - sep); for (let u = 0; u < 3; u++) { const f = u / 3 * T.ds; L.push({ x: T.x[i] - T.tz[i] * l + T.tx[i] * f, y: T.y[i], z: T.z[i] + T.tx[i] * l + T.tz[i] * f, roja: Math.floor(i / 3) % 2 === 1, i }); } } return L;
}

export class Muro {
  /** `pilas`: [{x, y, z, i}]; `height(x, z)`: el terreno de detrás de la barrera, si se conoce. */
  constructor(R, pilas, height = null, seed = 7) {
    this.R = R; this.T = R.T; this.height = height; this.seed = seed; this.pilas = pilas.map((p, n) => ({ ...p, n, viva: true, ox: 0, oz: 0, toca: false })); this.celdas = new Map(); for (const p of this.pilas) { const k = clave(p.x, p.z); (this.celdas.get(k) || this.celdas.set(k, []).get(k)).push(p); }
    this.sueltas = []; this.hundidas = new Set(); this.log = []; this.pr = newProjection(); this.j = { x: 0, y: 0, z: 0 }; this.b = { x: 0, y: 0, z: 0 }; this.mide = 0; this.num = 0; this.v = 0;
  }
  roll() { this.seed = (this.seed + 0x6d2b79f5) >>> 0; let t = this.seed; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }

  step(dt) {
    for (const p of this.hundidas) if (!p.toca) { const k = Math.exp(-dt * 3.2); p.ox *= k; p.oz *= k; if (Math.abs(p.ox) + Math.abs(p.oz) < .004 || !p.viva) { p.ox = p.oz = 0; this.hundidas.delete(p); } this.v++; } else p.toca = false;
    for (const c of this.R.cars) if (!c.out && !c.v.sim.absent) this.coche(c, dt);
    const L = this.sueltas; let vivas = 0; for (const q of L) if (!q.still) { this.rueda(q, dt); vivas++; } if (vivas) this.entreEllas(); this.mide -= dt; if (this.mide <= 0) { this.mide = .25; this.limpia(); }
  }

  // ---------- el coche contra las pilas y contra las sueltas ----------
  coche(c, dt) {
    const v = c.v, S = v.sim, F = S.body.fwd, H = S.params.halfLength, W = S.params.halfWidth, x = v.x, z = v.z, V = S.body.velocity, wy = S.body.angular.y; let golpe = null;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const L = this.celdas.get(clave(x + a * CELDA, z + b * CELDA)); if (!L) continue; for (const p of L) {
      if (!p.viva) continue; const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz > 14) continue; const u = dx * F.x + dz * F.z, w = -dx * F.z + dz * F.x, cu = clamp(u, -H, H), cw = clamp(w, -W, W), eu = u - cu, ew = w - cw, d = Math.hypot(eu, ew), pen = RR - d; if (pen <= 0) continue;
      let nx, nz; if (d > .02) { nx = (eu * F.x - ew * F.z) / d; nz = (eu * F.z + ew * F.x) / d; } else { const s = Math.hypot(V.x, V.z) || 1; nx = V.x / s; nz = V.z / s; } const rx = cu * F.x - cw * F.z, rz = cu * F.z + cw * F.x, vx = V.x + wy * rz, vz = V.z - wy * rx, vn = vx * nx + vz * nz;
      if (vn > ROMPE || pen > HUNDE && vn > .5) { if (!golpe || vn > golpe.vn) golpe = { vn, nx, nz, rx, rz, vx, vz, x: x + rx, z: z + rz, w: cw }; continue; }
      const f = Math.max(0, MUELLE * pen + (vn > 0 ? FRENO : FRENO * .25) * vn) * dt; this.j.x = -nx * f; this.j.y = 0; this.j.z = -nz * f; this.b.x = rx; this.b.y = 0; this.b.z = rz; S.body.applyImpulse(this.j, this.b, .5); p.ox = nx * pen; p.oz = nz * pen; p.toca = true; this.hundidas.add(p); this.v++; if (vn > 1) { v.hit = Math.max(v.hit, vn / 16); v.hitSide = cw; }
    } }
    if (golpe) this.revienta(c, golpe);
    for (const q of this.sueltas) { const dx = q.x - x, dz = q.z - z; if (dx * dx + dz * dz < 12 && q.y - v.pr.y < 1.9) this.contra(c, q, dx, dz, H, W); }
  }
  /** Un golpe fuerte: salen las pilas que toca el coche y, cuanto más fuerte, más de las de al lado. */
  revienta(c, g) {
    const S = c.v.sim, alcance = .62 + clamp(g.vn * .055, 0, 1.5), L = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of this.celdas.get(clave(g.x + a * CELDA, g.z + b * CELDA)) || []) if (p.viva) { const d = Math.hypot(p.x - g.x - g.nx * .3, p.z - g.z - g.nz * .3); if (d < alcance + .3) L.push([d, p]); } L.sort((a, b) => a[0] - b[0]); if (!L.length) return;
    let px = 0, pz = 0; for (const [d, p] of L) { p.viva = false; p.ox = p.oz = 0; const k = clamp(1.12 - d / (alcance + .3) * .85, .15, 1), lx = p.x - g.x, lz = p.z - g.z, l = Math.hypot(lx, lz) || 1; for (let h = 0; h < RUEDA.n; h++) {
      const r = () => this.roll(), e = [.42, .74, .92, .80][h] * k * (.8 + .4 * r()), sale = g.vn * .30 * k * r(), q = { n: ++this.num, pila: p, h, roja: p.roja, x: p.x, y: p.y + .13 + h * RUEDA.sube, z: p.z, vx: g.vx * e + lx / l * sale + (r() - .5) * 2.4 * k, vy: (.5 + g.vn * (.045 + .13 * r()) * (.35 + .32 * h)) * k, vz: g.vz * e + lz / l * sale + (r() - .5) * 2.4 * k, q: [0, 0, 0, 1], ex: 0, ey: 1, ez: 0, wx: (r() - .5) * g.vn * .9 * k, wy: (r() - .5) * 7 * k, wz: (r() - .5) * g.vn * .9 * k, i: p.i, s: 0, lat: 0, gy: p.y, gx: 0, gz: 0, mira: 0, still: false, quieta: 0, fuera: false, t: this.R.t, botes: 0, c };
      q.vy = Math.min(q.vy, 7); px += MR * ATADAS * q.vx; pz += MR * ATADAS * q.vz; this.sueltas.push(q); } }
    const M = S.params.mass, most = M * g.vn * .42, P = Math.hypot(px, pz) || 1, k = Math.min(1, most / P); this.j.x = -px * k; this.j.y = 0; this.j.z = -pz * k; this.b.x = g.rx; this.b.y = 0; this.b.z = g.rz; const dv = P * k / M; S.body.applyImpulse(this.j, this.b, .35); S.updateLocalVelocity?.(); // la goma se lleva buena parte del golpe: frena mucho y daña poco
    c.v.hit = Math.max(c.v.hit, Math.min(1, g.vn / 13)); c.v.hitSide = g.w; this.v++; this.log.push({ k: 'revienta', c, x: g.x, y: L[0][1].y, z: g.z, vn: g.vn, vx: g.vx, vz: g.vz, pilas: L.length, dv });
    while (this.sueltas.length > MOVIDAS) { const i = this.sueltas.findIndex(q => q.still); this.sueltas.splice(Math.max(0, i), 1); }
  }
  /** Un coche le da a una rueda suelta: el morro es bajo, así que muchas le pasan por encima. */
  contra(c, q, dx, dz, H, W) {
    const S = c.v.sim, B = S.body, F = B.fwd, u = dx * F.x + dz * F.z, w = -dx * F.z + dz * F.x, y0 = c.v.pr.y + .12, y1 = c.v.pr.y + (u > H * .32 ? .82 : u < -H * .72 ? .98 : 1.34), cu = clamp(u, -H, H), cw = clamp(w, -W, W), cy = clamp(q.y, y0, y1); let ex = (u - cu) * F.x - (w - cw) * F.z, ez = (u - cu) * F.z + (w - cw) * F.x, ey = q.y - cy, d = Math.hypot(ex, ey, ez), pen;
    if (d > .01) { ex /= d; ey /= d; ez /= d; pen = this.bulto(q, ex, ey, ez) - d; } else { const a = H - Math.abs(u), b = W - Math.abs(w), h = y1 - q.y, s = Math.sign(a < b ? u : w) || 1; if (h < a && h < b) { ex = ez = 0; ey = 1; pen = h + RA; } else if (a < b) { ex = F.x * s; ez = F.z * s; ey = .25; pen = a + RR; } else { ex = -F.z * s; ez = F.x * s; ey = .25; pen = b + RR; } }
    if (pen <= 0) return; if (q.still && c.v.speed < .4) return; const ax = cu * F.x - cw * F.z, az = cu * F.z + cw * F.x, V = B.velocity, wy = B.angular.y, vx = V.x + wy * az - q.vx, vz = V.z - wy * ax - q.vz, vn = vx * ex + vz * ez - q.vy * ey; q.x += ex * pen * .7; q.y += ey * pen * .7; q.z += ez * pen * .7; if (vn <= 0) return; if (q.still) { q.still = false; q.quieta = 0; }
    const M = S.params.mass, jn = (vn < 1 ? 1 : 1.32) * vn / (1 / MR + 1 / M); q.vx += ex * jn / MR; q.vy += ey * jn / MR + (q.y - y0 < .45 && vn > 4 ? vn * .07 * this.roll() : 0); q.vy = Math.min(q.vy, 8); q.vz += ez * jn / MR; /* rozando con la chapa coge giro */ const g = Math.min(14, vn * .8); q.wx += -ez * g * (this.roll() - .2); q.wz += ex * g * (this.roll() - .2); q.wy += (this.roll() - .5) * g;
    this.j.x = -ex * jn; this.j.y = 0; this.j.z = -ez * jn; this.b.x = ax; this.b.y = 0; this.b.z = az; B.applyImpulse(this.j, this.b, .4); if (vn > 3) { c.v.hit = Math.max(c.v.hit, Math.min(.45, vn / 45)); c.v.hitSide = cw; if ((q.toco ?? -9) < this.R.t - .4) { q.toco = this.R.t; this.log.push({ k: 'toca', c, x: q.x, y: q.y, z: q.z, vn }); } }
  }

  // ---------- cada rueda ----------
  /** Lo que ocupa desde su centro en una dirección: de canto, el radio; de plano, la mitad del ancho. */
  bulto(q, x, y, z) { const c = Math.abs(q.ex * x + q.ey * y + q.ez * z); return RA * c + RR * Math.sqrt(Math.max(0, 1 - c * c)); }
  rueda(q, dt) {
    q.vy -= 9.81 * dt; const air = Math.exp(-dt * .06); q.vx *= air; q.vz *= air; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    { const Q = q.q, k = dt / 2, [a, b, c, d] = Q, x = q.wx * k, y = q.wy * k, z = q.wz * k; Q[0] = a + x * d + y * c - z * b; Q[1] = b + y * d + z * a - x * c; Q[2] = c + z * d + x * b - y * a; Q[3] = d - x * a - y * b - z * c; const l = 1 / Math.hypot(...Q); for (let i = 0; i < 4; i++) Q[i] *= l; q.ex = 2 * (Q[0] * Q[1] - Q[3] * Q[2]); q.ey = 1 - 2 * (Q[0] * Q[0] + Q[2] * Q[2]); q.ez = 2 * (Q[1] * Q[2] + Q[3] * Q[0]); } // eje de la rueda: su «arriba» girado
    if (--q.mira < 0) this.suelo(q); const o = q.over; if (q.borde && !q.saltada) { if (q.y - q.gy > ALTO) { q.saltada = true; q.mira = 0; } else { const nx = q.nx, nz = q.nz, d = (q.x - q.px) * nx + (q.z - q.pz) * nz + o; if (d > 0) { const vn = q.vx * nx + q.vz * nz; q.x -= nx * d; q.z -= nz * d; if (vn > 0) { q.vx -= 1.45 * vn * nx; q.vz -= 1.45 * vn * nz; q.wy += (this.roll() - .5) * vn; } } } }
    // contra el suelo: los puntos más bajos de sus dos caras, o cuatro de la de abajo si está tumbada
    const s = Math.sign(q.ey) || 1, flat = Math.abs(q.ey) > .93; let apoya = 0; if (q.y - q.gy < RR + .15) { if (flat) { let ax = 1 - q.ex * q.ex, ay = -q.ex * q.ey, az = -q.ex * q.ez; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = q.ey * az - q.ez * ay, by = q.ez * ax - q.ex * az, bz = q.ex * ay - q.ey * ax; for (const [c, d] of PUNTOS) apoya += this.punto(q, (ax * c + bx * d) * RR - q.ex * s * RA, (ay * c + by * d) * RR - q.ey * s * RA, (az * c + bz * d) * RR - q.ez * s * RA, dt); } else { const l = Math.sqrt(1 - q.ey * q.ey), x = q.ex * q.ey / l * RR, y = -l * RR, z = q.ez * q.ey / l * RR; for (const e of [-1, 1]) apoya += this.punto(q, x + q.ex * e * RA, y + q.ey * e * RA, z + q.ez * e * RA, dt); } }
    if (apoya) { const k = Math.exp(-dt * (q.grava ? 2.6 : flat ? 1.6 : .22)), h = Math.exp(-dt * (q.grava ? 1.5 : .10)); q.wx *= k; q.wy *= k; q.wz *= k; q.vx *= h; q.vz *= h; }
    const e = q.vx * q.vx + q.vy * q.vy + q.vz * q.vz + .16 * (q.wx * q.wx + q.wy * q.wy + q.wz * q.wz); q.quieta = e < .10 && apoya ? q.quieta + dt : 0; if (q.quieta > .5 || this.R.t - q.t > 25 && q.quieta > .1) { q.still = true; q.vx = q.vy = q.vz = q.wx = q.wy = q.wz = 0; } if (q.y < q.gy - 6) q.still = q.fuera = true;
  }
  /** Un punto de la goma contra el suelo: bote y rozamiento. */
  punto(q, rx, ry, rz, dt) {
    const y = q.y + ry, g = q.gy + (q.x + rx - q.px) * q.gx + (q.z + rz - q.pz) * q.gz, pen = g - y; if (pen <= 0) return 0; q.y += pen * .35; const vx = q.vx + q.wy * rz - q.wz * ry, vy = q.vy + q.wz * rx - q.wx * rz, vz = q.vz + q.wx * ry - q.wy * rx, vn = vy - vx * q.gx - vz * q.gz; if (vn >= 0) return 1;
    const inv = (nx, ny, nz) => { const cx = ry * nz - rz * ny, cy = rz * nx - rx * nz, cz = rx * ny - ry * nx, a = cx * q.ex + cy * q.ey + cz * q.ez; return 1 / MR + ID * (cx * cx + cy * cy + cz * cz - a * a) + IA * a * a; }, da = (jx, jy, jz) => { q.vx += jx / MR; q.vy += jy / MR; q.vz += jz / MR; const cx = ry * jz - rz * jy, cy = rz * jx - rx * jz, cz = rx * jy - ry * jx, a = (cx * q.ex + cy * q.ey + cz * q.ez) * (IA - ID); q.wx += cx * ID + q.ex * a; q.wy += cy * ID + q.ey * a; q.wz += cz * ID + q.ez * a; };
    const bota = vn < -1.1 ? q.grava ? .18 : .52 : 0, jn = -(1 + bota) * vn / inv(0, 1, 0); if (vn < -1.6) { q.botes++; q.bote = -vn; } da(-q.gx * jn, jn, -q.gz * jn); const s = Math.hypot(vx, vz); if (s > .01) { const tx = vx / s, tz = vz / s, jt = Math.min((q.grava ? .55 : .8) * jn, s / inv(tx, 0, tz)); da(-tx * jt, 0, -tz * jt); } return 1;
  }
  /** El suelo que tiene debajo y la barrera más cercana. Se mira cada pocos pasos: entre medias vale el mismo plano. */
  suelo(q) {
    const T = this.T, p = T.project(q.x, q.z, q.i, this.pr), s = p.lat < 0 ? -1 : 1, B = s < 0 ? p.bL : p.bR, al = Math.abs(p.lat); q.mira = 5; q.i = p.i; q.s = p.s; q.lat = p.lat; q.px = q.x; q.pz = q.z; q.nx = -p.tz * s; q.nz = p.tx * s; const roce = this.bulto(q, q.nx, 0, q.nz); q.over = al - B + roce + .12; if (al < B) q.saltada = false; q.borde = q.over > -1; q.grava = al > T.w[p.i] + .4;
    if (al > B + .3 && this.height) { const h = this.height(q.x, q.z), e = .6; q.gx = clamp((this.height(q.x + e, q.z) - h) / e, -1, 1); q.gz = clamp((this.height(q.x, q.z + e) - h) / e, -1, 1); q.gy = h; } else { q.gy = p.y; q.gx = p.grade * p.tx; q.gz = p.grade * p.tz; }
  }
  /** Las ruedas también chocan entre ellas. */
  entreEllas() {
    const L = this.sueltas, n = L.length; for (let i = 0; i < n; i++) { const a = L[i]; if (a.still) continue; for (let k = 0; k < n; k++) { const b = L[k]; if (k === i || !b.still && k < i) continue; const dx = b.x - a.x; if (dx > .8 || dx < -.8) continue; const dz = b.z - a.z; if (dz > .8 || dz < -.8) continue; const dy = b.y - a.y, d = Math.hypot(dx, dy, dz); if (d > .8 || d < .01) continue; const x = dx / d, y = dy / d, z = dz / d, pen = this.bulto(a, x, y, z) + this.bulto(b, x, y, z) - d; if (pen <= .004) continue;
      const vn = (a.vx - b.vx) * x + (a.vy - b.vy) * y + (a.vz - b.vz) * z, fijo = b.still && vn < 1.2; if (b.still && !fijo) { b.still = false; b.quieta = 0; } const m = fijo ? 1 : .5, c = Math.min(pen, .05) * .4; a.x -= x * c * m; a.y -= y * c * m; a.z -= z * c * m; if (!fijo) { b.x += x * c * m; b.y += y * c * m; b.z += z * c * m; } if (vn <= 0) continue; const j = vn * (vn > 1 ? 1.4 : 1) * m; a.vx -= x * j; a.vy -= y * j; a.vz -= z * j; if (!fijo) { b.vx += x * j; b.vy += y * j; b.vz += z * j; } } }
  }

  // ---------- lo que se queda en medio ----------
  /** Las que acaban en el asfalto son un peligro: bandera amarilla, los demás las esquivan y los comisarios las recogen. */
  limpia() {
    const { R, T } = this, A = R.averias; let hay = null; for (const q of this.sueltas) {
      if (q.aviso?.fuera) { q.fuera = true; continue; } const lenta = Math.abs(q.vx) + Math.abs(q.vz) < 5, en = !q.fuera && Math.abs(q.lat) < T.w[q.i] + .5 && q.y - q.gy < .9; if (q.aviso) { Object.assign(q.aviso, { at: q.s, lat: q.lat, vx: q.vx, vz: q.vz }); if (!en) { const z = q.aviso.zona; z.L.splice(z.L.indexOf(q.aviso), 1); q.aviso = null; if (!z.L.length) z.limpia = true; } continue; }
      if (!en) { q.pista = 0; continue; } if (!lenta) continue; q.pista ||= R.t; if (A) { hay ||= this.zona && !this.zona.limpia && R.t - this.zona.t < 12 ? this.zona : this.zona = A.zona('ruedas', q.c); q.aviso = { at: q.s, lat: q.lat, vx: q.vx, vz: q.vz, K: { r: .6, name: 'una rueda suelta' }, zona: hay }; hay.L.push(q.aviso); } else if (R.t - q.pista > LIMPIA && this.solos(q.s, 95)) q.fuera = true;
    }
    if (this.sueltas.some(q => q.fuera)) this.sueltas = this.sueltas.filter(q => !q.fuera);
  }
  solos(s, d) { const L = this.T.len; return !this.R.cars.some(c => !c.out && Math.abs(((c.v.pr.s - s + L * 1.5) % L) - L / 2) < d); }
}
