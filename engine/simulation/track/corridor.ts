/** Circuito como pasillo: proyección rápida de puntos, zonas de firme (piano, grava, hierba) y límites. */
import type { TrackData } from '../../data/schema.ts';
import { blur, buildCentreline, buildElevation, wrap } from './centreline.ts';
import { type RacingLine, racingLine } from './racingLine.ts';

export interface Projection {
  i: number; s: number; lat: number; // índice, metros desde meta, metros desde el eje (+ derecha)
  tx: number; tz: number; y: number; grade: number; bL: number; bR: number; // tangente, altura, pendiente, límites
}
export const newProjection = (): Projection => ({ i: 0, s: 0, lat: 0, tx: 1, tz: 0, y: 0, grade: 0, bL: 0, bR: 0 });
export const SURFACE = { asphalt: 0, kerb: 1, grass: 2, gravel: 3, dirt: 4 } as const;
const KERB_WIDTH = 1.25; // m
/** Lo que hay encima o debajo de la pista en cada punto. */
export const FEATURE = { none: 0, tunnel: 1, bridge: 2, gallery: 3, covered: 4 } as const;
const PINCH = 1.7, FUNNEL = 34; // m: del asfalto al muro en túneles y puentes, y lo que tarda la barrera en acercarse

/** Calle de boxes. `s` en metros desde meta (negativo, antes) y `lat` en metros desde el eje, hacia el lado `side`. En las calles de ciudad no cabe aparte: es el borde de la calzada (`kerbside`). */
export interface PitLane {
  side: 1 | -1; kerbside: boolean;
  enter: number; wall: number; end: number; leave: number; // entra, empieza el muro, acaba el muro, vuelve a la pista
  inner: number; fast: number; box: number; outer: number; // muro, carril de paso, carril de parada y borde de fuera
  first: number; pitch: number; limit: number; // primer box (el más cercano a la salida), metros entre uno y otro, velocidad máxima (m/s)
}

export class Corridor {
  readonly N: number; readonly len: number; readonly ds: number; readonly half: number;
  readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array;
  readonly tx: Float64Array; readonly tz: Float64Array; readonly k: Float64Array; readonly grade: Float64Array;
  readonly bL: Float64Array; readonly bR: Float64Array; // m hasta la barrera
  readonly w: Float64Array; readonly room: Float64Array; // media calzada en cada punto, y la menor de los próximos 45 m
  readonly kerb: Uint8Array; readonly gravel: Uint8Array; // kerb: bit 1 izq., bit 2 dcha.; gravel: 1 izq., 2 dcha.
  readonly dirt: Uint8Array; // 1 donde la calzada es de tierra
  readonly racing: RacingLine;
  readonly feature: Uint8Array; // índice de `FEATURE`
  readonly pit: PitLane;
  private readonly paveA: Float32Array; private readonly paveB: Float32Array; private readonly extra: Uint8Array; // asfalto de la calle de boxes: desde y hasta (m del eje), y a qué lado; hecho de antemano, para que `surface` no reserve memoria
  readonly lane: Uint8Array; // calle de boxes: 1 donde se entra, 2 separada por el muro, 3 donde se sale
  private readonly cells = new Map<number, number[]>();

  constructor(readonly data: TrackData) {
    const { points, length } = buildCentreline(data), N = points.length, W = (i: number): number => wrap(i, N);
    this.N = N; this.len = length; this.ds = length / N; this.half = data.halfWidth;
    const mk = (): Float64Array => new Float64Array(N), x = this.x = mk(), z = this.z = mk(), tx = this.tx = mk(), tz = this.tz = mk(), ds = this.ds;
    points.forEach((p, i) => { x[i] = p[0]; z[i] = p[1]; });
    for (let i = 0; i < N; i++) { const a = W(i - 1), b = W(i + 1), dx = x[b] - x[a], dz = z[b] - z[a], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; }
    const k = mk();
    for (let i = 0; i < N; i++) { const a = W(i - 2), b = W(i + 2); k[i] = (tx[a] * tz[b] - tz[a] * tx[b]) / (4 * ds); }
    this.y = buildElevation(data.elevation, N);
    for (const [u, h, l] of data.crests ?? []) { // rasantes: se suman ya suavizado el perfil, para que hagan saltar
      const n = Math.ceil(l / 2 / ds), c = Math.round(u * N);
      for (let j = -n; j <= n; j++) this.y[W(c + j)] += h * (0.5 + 0.5 * Math.cos(Math.PI * Math.max(-1, Math.min(1, j * ds * 2 / l))));
    }
    this.dirt = new Uint8Array(N);
    for (const [a, b] of data.dirt ?? []) for (let i = Math.round(a * N); i < b * N; i++) this.dirt[i] = 1;
    this.grade = mk();
    for (let i = 0; i < N; i++) this.grade[i] = (this.y[W(i + 1)] - this.y[W(i - 1)]) / (2 * ds);
    this.w = new Float64Array(N).fill(this.half); this.room = this.w;
    [this.bL, this.bR] = data.widths ? this.ownWidths(data.widths) : this.barriers(k);
    this.k = blur(k, 3);
    this.feature = this.features(); this.lane = new Uint8Array(N); this.pit = this.pits(); this.extra = this.lane.map((z, i) => z || this.feature[i] ? 1 : 0); this.paveA = new Float32Array(N); this.paveB = new Float32Array(N); for (let i = 0; i < N; i++) if (this.lane[i]) { const z = this.lane[i] === 2; this.paveA[i] = z ? this.pit.inner - 1 : 0; this.paveB[i] = z ? 999 : this.apron(i); }
    for (let i = 0; i < N; i++) { const c = this.cell(x[i], z[i]); const l = this.cells.get(c); if (l) l.push(i); else this.cells.set(c, [i]); }
    this.racing = racingLine(this, data.widths ? this.w.map(w => w - 1.15) : this.half - 1.15);
    this.kerb = new Uint8Array(N); this.gravel = new Uint8Array(N);
    if (!data.rally && !data.road) this.zones();
  }

  /** Túneles y puentes: la barrera se arrima al asfalto poco a poco. */
  private features(): Uint8Array {
    const { N, ds, data, bL, bR, half } = this, f = new Uint8Array(N), code = { monte: FEATURE.tunnel, galeria: FEATURE.gallery, madera: FEATURE.covered }, near = half + PINCH, n = Math.round(FUNNEL / ds);
    for (const [a, b, kind] of data.tunnels ?? []) for (let i = Math.round(a * N); i <= b * N; i++) f[i] = code[kind];
    for (const [a, b] of data.bridges ?? []) for (let i = Math.round(a * N); i <= b * N; i++) f[i] = FEATURE.bridge;
    if (data.tunnels || data.bridges) for (let i = 0; i < N; i++) {
      let d = n; for (let j = 0; j < n; j++) if (f[wrap(i + j, N)] || f[wrap(i - j, N)]) { d = j; break; }
      if (d < n) { const t = d / n, u = t * t * (3 - 2 * t); bL[i] = Math.min(bL[i], near + (bL[i] - near) * u); bR[i] = Math.min(bR[i], near + (bR[i] - near) * u); }
    }
    return f;
  }

  /** Calle de boxes junto a la recta de meta. Los circuitos tienen garajes; en las carreteras y en la tierra es la zona de asistencia, más corta y estrecha. */
  private pits(): PitLane {
    const { N, ds, data, lane } = this, side = data.pit ?? 1, B = side > 0 ? this.bR : this.bL, base = B[0], W = (i: number): number => wrap(i, N);
    if (data.street) { const w = this.w[0]; return { side, kerbside: true, enter: -150, wall: -118, end: 0, leave: 22, inner: 0, fast: w - 1.3, box: w - 1.3, outer: base, first: -10, pitch: 7.2, limit: 16.5 }; }
    const straight = (d: 1 | -1, max: number): number => { let m = 0; while (m < max && Math.abs(this.k[W(d * Math.round(m / ds))]) < 0.0025) m += ds; return m; };
    const open = data.rally || data.road, after = straight(1, 260), leave = open ? Math.min(150, after - 6) : Math.min(185, after - 4), end = leave - (open ? 46 : 70), first = open ? Math.min(20, end - 18) : 62.5;
    const pitch = open ? Math.max(8, Math.min(13, (straight(-1, 330) - 84 + first) / 14)) : 18, wall = open ? first - 14 * pitch - 14 : -215, enter = wall - (open ? 46 : 75);
    const q: PitLane = open ? { side, kerbside: false, enter, wall, end, leave, inner: base + 0.9, fast: base + 3.1, box: base + 7.6, outer: base + 9.8, first, pitch, limit: 16.5 } : { side, kerbside: false, enter, wall, end, leave, inner: base + 1.3, fast: base + 4.6, box: base + 11.2, outer: base + 15.2, first, pitch, limit: 22 };
    for (let i = Math.round(enter / ds); i <= Math.round(leave / ds); i++) {
      const s = i * ds, j = W(i), z = s < wall ? 1 : s <= end ? 2 : 3; lane[j] = z; if (z === 2) { B[j] = Math.min(B[j], base); continue; } // junto al muro la barrera no puede estar más allá del muro
      const t = Math.min(1, z === 1 ? (s - enter) / (wall - enter) * 1.7 : (leave - s) / (leave - end) * 1.7); B[j] = Math.max(B[j], base + (q.outer - base) * t * t * (3 - 2 * t));
    }
    return q;
  }

  /** Calles calcadas de un plano: cada tramo con su calzada y sus barreras. */
  private ownWidths(list: [number, number, number, number][]): [Float64Array, Float64Array] {
    const { N, w } = this, bL = new Float64Array(N), bR = new Float64Array(N); let j = 0;
    for (let i = 0; i < N; i++) {
      const u = i / N; while (j < list.length - 2 && list[j + 1][0] <= u) j++;
      const a = list[j], b = list[j + 1], t = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0])));
      w[i] = a[1] + (b[1] - a[1]) * t; bL[i] = a[2] + (b[2] - a[2]) * t; bR[i] = a[3] + (b[3] - a[3]) * t;
    }
    const n = Math.round(45 / this.ds); (this as { room: Float64Array }).room = w.map((_, i) => { let m = Infinity; for (let q = -2; q < n; q++) m = Math.min(m, w[wrap(i + q, N)]); return m; });
    return [bL, bR];
  }

  /** Escapatorias más anchas por fuera de las curvas, sin pisar otros tramos del circuito. */
  private barriers(k: Float64Array): [Float64Array, Float64Array] {
    const { N, x, z, tx, tz, ds } = this, W = (i: number): number => wrap(i, N), soft = blur(k, 25), [near, wide] = this.data.verge ?? [13, 15];
    let bL = new Float64Array(N), bR = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      let q = 0;
      for (let j = -10; j <= 40; j += 5) { const c = soft[W(i - j)]; if (Math.abs(c) > Math.abs(q)) q = c; }
      const out = Math.min(1, Math.abs(q) / 0.012);
      bL[i] = near + (q > 0 ? out * wide : out * 2); bR[i] = near + (q < 0 ? out * wide : out * 2);
    }
    bL = blur(bL, 30) as typeof bL; bR = blur(bR, 30) as typeof bR;
    for (let i = 0; i < N; i++) for (const s of [-1, 1]) {
      const B = s < 0 ? bL : bR;
      for (let j = 0; j < N; j += 4) {
        if (Math.min(W(i - j), W(j - i)) * ds < 120) continue;
        const dx = x[j] - x[i], dz = z[j] - z[i], lat = (-tz[i] * dx + tx[i] * dz) * s, d = Math.hypot(dx, dz);
        if (lat > 0 && d < 80) B[i] = Math.min(B[i], Math.max(this.half + 3.3, d / 2 - 3));
      }
    }
    return [blur(bL, 8), blur(bR, 8)];
  }

  /** Hasta dónde llega el asfalto (m del eje) donde se entra o se sale de boxes. */
  apron(i: number): number {
    const q = this.pit, s = i * this.ds > this.len / 2 ? i * this.ds - this.len : i * this.ds, t = Math.min(1, (this.lane[i] === 1 ? s - q.enter : q.leave - s) / 24), B = (q.side > 0 ? this.bR : this.bL)[i];
    return this.half + (B - 0.7 - this.half) * t;
  }

  /** Lo último ocupado por la pista a ese lado (m del eje): la barrera o, junto a la calle de boxes, los garajes. */
  edge(i: number, side: number): number {
    const B = (side > 0 ? this.bR : this.bL)[i]; return this.lane[i] === 2 && side === this.pit.side ? Math.max(B, this.pit.outer + 1) : B;
  }

  private zones(): void {
    const { N, k, kerb, gravel } = this, W = (i: number): number => wrap(i, N);
    for (let i = 0; i < N; i++) {
      const q = k[i];
      if (Math.abs(q) > 0.005) kerb[i] |= q > 0 ? 2 : 1;
      let o = 0;
      for (let j = -4; j <= 34; j += 2) { const g = k[W(i - j)]; if (Math.abs(g) > 0.0095) o = g; }
      if (o) gravel[i] = o > 0 ? 1 : 2;
      for (const j of [-12, -8, 0, 14, 20]) { const g = k[W(i - j)]; if (Math.abs(g) > 0.008) kerb[i] |= g > 0 ? 1 : 2; }
    }
  }

  private cell(x: number, z: number): number { return Math.floor(x / 20) * 65536 + Math.floor(z / 20); }

  private nearest(px: number, pz: number): number {
    const cx = Math.floor(px / 20), cz = Math.floor(pz / 20);
    let best = -1, bd = Infinity;
    for (let r = 1; r < 60 && best < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b += r > 1 && a > -r && a < r ? 2 * r : 1) { // desde el segundo anillo, solo el borde: lo de dentro ya se sabe vacío
      const q = this.cells.get((cx + a) * 65536 + cz + b);
      if (q) for (const i of q) { const d = (this.x[i] - px) ** 2 + (this.z[i] - pz) ** 2; if (d < bd) { bd = d; best = i; } }
    }
    return Math.max(0, best);
  }

  /** Proyecta un punto sobre el eje. Con `hint` (índice anterior) solo mira los vecinos y no reserva memoria. */
  project(px: number, pz: number, hint = -1, out: Projection = newProjection()): Projection {
    const { N, x, z, tx, tz, y, grade, bL, bR, ds } = this;
    let i = hint;
    if (hint < 0 || hint >= N) i = this.nearest(px, pz);
    else {
      let bd = Infinity;
      for (let j = -5; j <= 5; j++) { const q = wrap(hint + j, N), dx = x[q] - px, dz = z[q] - pz, d = dx * dx + dz * dz; if (d < bd) { bd = d; i = q; } }
      if (i === wrap(hint - 5, N) || i === wrap(hint + 5, N)) return this.project(px, pz, i, out);
    }
    const f = Math.max(-1, Math.min(1, ((px - x[i]) * tx[i] + (pz - z[i]) * tz[i]) / ds)), o = f >= 0 ? (i + 1 === N ? 0 : i + 1) : i === 0 ? N - 1 : i - 1, t = Math.abs(f);
    let nx = tx[i] + (tx[o] - tx[i]) * t, nz = tz[i] + (tz[o] - tz[i]) * t;
    const l = Math.sqrt(nx * nx + nz * nz); nx /= l; nz /= l;
    const cx = x[i] + (x[o] - x[i]) * t, cz = z[i] + (z[o] - z[i]) * t;
    out.i = i; out.s = wrap(i + f, N) * ds; out.lat = -nz * (px - cx) + nx * (pz - cz); out.tx = nx; out.tz = nz;
    out.y = y[i] + (y[o] - y[i]) * t; out.grade = grade[i] + (grade[o] - grade[i]) * t;
    out.bL = bL[i] + (bL[o] - bL[i]) * t; out.bR = bR[i] + (bR[o] - bR[i]) * t;
    if (this.lane[i] + this.lane[o] > 0) this.inLane(i, o, out);
    return out;
  }

  /** Punto a `s` metros de meta y `lat` metros del eje. */
  at(s: number, lat = 0): { x: number; y: number; z: number; tx: number; tz: number; i: number } {
    const f = wrap(s / this.ds, this.N), i = Math.floor(f) % this.N, o = (i + 1) % this.N, t = f - Math.floor(f), X = (a: Float64Array): number => a[i] + (a[o] - a[i]) * t;
    const nx = X(this.tx), nz = X(this.tz);
    return { x: X(this.x) - nz * lat, y: X(this.y), z: X(this.z) + nx * lat, tx: nx, tz: nz, i };
  }

  /** Las barreras junto a boxes: no se mezclan donde cambia la zona y, dentro de la calle, van del muro a los garajes. Aparte, para que `project` siga siendo corta. */
  private inLane(i: number, o: number, out: Projection): void {
    if (this.lane[i] !== this.lane[o]) { out.bL = this.bL[i]; out.bR = this.bR[i]; }
    if (this.lane[i] !== 2) return; const q = this.pit;
    if (q.side > 0) { if (out.lat > this.bR[i] + 0.4) { out.bL = -q.inner; out.bR = q.outer; } } else if (-out.lat > this.bL[i] + 0.4) { out.bR = -q.inner; out.bL = q.outer; }
  }
  /** Índice de `SURFACE` en la posición proyectada. */
  surface(p: { i: number; lat: number; bL: number; bR: number }): number {
    const a = Math.abs(p.lat), side = p.lat < 0 ? 1 : 2;
    if (a <= this.w[p.i] || this.data.street) return this.dirt[p.i] ? SURFACE.dirt : SURFACE.asphalt;
    if (this.extra[p.i] && (this.feature[p.i] || p.lat * this.pit.side > 0 && a >= this.paveA[p.i] && a < this.paveB[p.i] && this.lane[p.i])) return SURFACE.asphalt;
    if (a <= this.half + KERB_WIDTH && this.kerb[p.i] & side) return SURFACE.kerb;
    const b = side === 1 ? p.bL : p.bR;
    return this.gravel[p.i] === side && a > this.half + 4 && a < b - 1.5 ? SURFACE.gravel : SURFACE.grass;
  }
}
