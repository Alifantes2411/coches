/**
 * Daños por golpes: cuánto se aplasta cada zona de la carrocería y qué pierde el coche por ello.
 *
 * El aplastamiento sigue el modelo de Campbell, el que se usa para reconstruir accidentes: ΔV = b0 + b1·C.
 * Por debajo de b0 el golpe es elástico y solo roza la pintura. Los golpes repetidos suman energía, no metros.
 */
import { clamp } from '../math/scalar.ts';

/** Zonas alrededor del coche, en sentido horario desde la esquina delantera izquierda. */
export const ZONE = { FL: 0, F: 1, FR: 2, RIGHT_F: 3, RIGHT_R: 4, RR: 5, R: 6, RL: 7, LEFT_R: 8, LEFT_F: 9 } as const;
export const ZONES = 10;
/** Centro de cada zona en fracciones de media longitud (x) y media anchura (z). */
export const ZONE_AT: ReadonlyArray<readonly [number, number]> = [[1, -0.8], [1, 0], [1, 0.8], [0.4, 1], [-0.4, 1], [-1, 0.8], [-1, 0], [-1, -0.8], [-0.4, -1], [0.4, -1]];

const ELASTIC = 1.6; // m/s, b0: hasta aquí el paragolpes vuelve a su sitio
const STIFFNESS = [30, 27, 30, 38, 38, 30, 27, 30, 38, 38]; // 1/s, b1: a 50 km/h contra un muro, medio metro
const MAX_CRUSH = [0.60, 0.60, 0.60, 0.35, 0.35, 0.60, 0.60, 0.60, 0.35, 0.35]; // m, hasta la célula del habitáculo

// pérdidas con la zona aplastada del todo; con todo junto el coche aún sube cualquier cuesta del juego
const POWER_LOSS = 0.42, DRAG_GAIN = 0.45, LIFT_GAIN = 0.10; // fracción, fracción, m² de Cl·A
const TOE = 0.045, CAMBER = 0.07, DAMPER_LOSS = 0.65, GRIP_LOSS = 0.16; // rad, rad, fracción, fracción

/** Golpes guardados para volver a dibujar la chapa: cuántos como mucho y cuántos números ocupa cada uno (x, z, ΔV, ángulo del empuje). */
export const MAX_HITS = 12, HIT_SIZE = 4;
/** Un golpe: punto en fracciones de media longitud y media anchura, ΔV (m/s) y dirección del empuje (rad, atan2(nz, nx)). `n`: número de orden. */
export interface Hit { n: number; x: number; z: number; dv: number; a: number }

/** Lo que se puede reparar por separado. Cada parte guarda el aplastamiento que le ha llegado. */
export type Part = 'body' | 'engine' | 'suspension' | 'glass';
export const PARTS: ReadonlyArray<Part> = ['engine', 'suspension', 'body', 'glass'];

export class Damage {
  /** Aplastamiento por zona de cada parte (m). El de la chapa es el que se ve. */
  readonly parts: Record<Part, Float64Array> = { body: new Float64Array(ZONES), engine: new Float64Array(ZONES), suspension: new Float64Array(ZONES), glass: new Float64Array(ZONES) };
  readonly crush = this.parts.body;
  readonly scrape = new Float64Array(ZONES); // 0..1, pintura rozada
  // efectos sobre el coche; en uno nuevo son neutros
  power = 1; drag = 1; lift = 0; // × potencia, × resistencia, m² de sustentación delantera
  readonly toe = new Float64Array(4); // rad por rueda, + derecha
  readonly camber = new Float64Array(4); // rad por rueda, + hacia dentro
  readonly damper = new Float64Array([1, 1, 1, 1]); // × amortiguador
  readonly grip = new Float64Array([1, 1, 1, 1]); // × μ: una rueda torcida apoya de canto
  /** Cambia con cada golpe que deja marca: el render lo usa para saber cuándo repintar. */
  version = 0;
  /** Los golpes que han hundido chapa, en orden y como mucho MAX_HITS: solo sirven para dibujarla, la física no los mira. */
  readonly hits: Hit[] = [];
  /** Las últimas marcas tal como llegaron, también los roces: el render aplica las que aún no ha visto (`n`). */
  readonly recent: Hit[] = [];
  private serial = 0;
  private sumW = 0; private sumX = 0; private sumZ = 0; private dvx = 0; private dvz = 0;

  /**
   * Suma un contacto del tick. Un choque toca varios puntos a la vez y cada uno trae parte del golpe:
   * se juntan aquí y `flush` los trata como uno solo. Parámetros como en `hit`, con (dvx, dvz) en m/s.
   */
  collect(x: number, z: number, dvx: number, dvz: number): void {
    const w = Math.hypot(dvx, dvz);
    this.sumW += w; this.sumX += x * w; this.sumZ += z * w; this.dvx += dvx; this.dvz += dvz;
  }
  flush(): void {
    if (this.sumW === 0) return;
    const dv = Math.hypot(this.dvx, this.dvz);
    if (dv > 1e-6) this.hit(this.sumX / this.sumW, this.sumZ / this.sumW, dv, this.dvx / dv, this.dvz / dv);
    this.sumW = this.sumX = this.sumZ = this.dvx = this.dvz = 0;
  }

  /**
   * @param x,z     punto del golpe en fracciones de media longitud y media anchura
   * @param deltaV  cambio de velocidad que el golpe provoca en este coche (m/s)
   * @param nx,nz   dirección del empuje en ejes del coche (unitaria)
   */
  hit(x: number, z: number, deltaV: number, nx: number, nz: number): void {
    if (!(deltaV > 0.05)) return;
    let total = 0;
    const w = WEIGHTS;
    for (let i = 0; i < ZONES; i++) {
      const [zx, zz] = ZONE_AT[i], along = i === 3 || i === 4 || i === 8 || i === 9;
      // solo cede la cara que recibe el empuje: un roce lateral no hunde el morro
      const facing = along ? Math.max(0, -nz * Math.sign(zz)) : Math.max(0, -nx * Math.sign(zx)) + (Math.abs(zz) > 0.5 ? 0.35 * Math.max(0, -nz * Math.sign(zz)) : 0);
      const dx = x - zx, dz = z - zz;
      total += w[i] = facing * Math.exp(-(dx * dx * 5 + dz * dz * 1.3));
    }
    if (total < 1e-4) return;
    let peak = 0;
    for (let i = 0; i < ZONES; i++) peak = Math.max(peak, w[i]);
    let marked = false;
    for (let i = 0; i < ZONES; i++) {
      const k = w[i] / peak;
      if (k < 0.08) continue;
      const s = Math.min(1, this.scrape[i] + k * Math.min(0.5, deltaV * 0.11));
      if (Math.floor(s * 12) !== Math.floor(this.scrape[i] * 12)) marked = true;
      this.scrape[i] = s;
      const c = Math.max(0, deltaV * k - ELASTIC) / STIFFNESS[i];
      if (c <= 0) continue;
      for (const p of PARTS) this.parts[p][i] = Math.min(MAX_CRUSH[i], Math.hypot(this.parts[p][i], c));
      this.scrape[i] = Math.max(this.scrape[i], Math.min(1, this.crush[i] / MAX_CRUSH[i] * 1.5));
      marked = true;
    }
    if (marked) { this.note(x, z, deltaV, Math.atan2(nz, nx)); this.version++; this.apply(); }
  }
  /** Apunta el golpe para el render. Los seguidos en el mismo sitio y, si ya no caben, el más flojo se suman al más parecido: energía, no metros. */
  private note(x: number, z: number, dv: number, a: number): void {
    const h: Hit = { n: ++this.serial, x: clamp(x, -1, 1), z: clamp(z, -1, 1), dv, a };
    this.recent.push(h); if (this.recent.length > 16) this.recent.shift();
    if (dv <= ELASTIC) return;
    const H = this.hits, last = H[H.length - 1];
    if (last && apart(last, h) < 0.2) { join(last, h); return; }
    H.push({ ...h }); if (H.length <= MAX_HITS) return;
    let k = 0; for (let i = 1; i < H.length; i++) if (H[i].dv < H[k].dv) k = i;
    const [weak] = H.splice(k, 1); let near: Hit | null = null, best = 0.9;
    for (const o of H) { const d = apart(o, weak); if (d < best) { best = d; near = o; } }
    if (near) join(near, weak);
  }

  /** Fracción de aplastamiento de una zona, 0..1. */
  ratio(i: number, part: Part = 'body'): number { return this.parts[part][i] / MAX_CRUSH[i]; }
  /** Daño de una parte, 0..1: lo que falta para estar destrozada. */
  partLevel(part: Part): number {
    if (part === 'engine') return this.engineLoss();
    if (part === 'suspension') { let s = 0, m = 0; for (let i = 0; i < 4; i++) { const b = this.bent(i); s += b; m = Math.max(m, b); } return 0.4 * m + 0.6 * s / 4; }
    let s = 0;
    for (let i = 0; i < ZONES; i++) s += part === 'body' ? Math.max(this.ratio(i), 0.25 * this.scrape[i]) : Math.max(0, this.ratio(i, 'glass') - 0.2) / 0.8;
    return Math.min(1, s / 6);
  }
  repair(part: Part): void {
    this.parts[part].fill(0);
    if (part === 'body') { this.scrape.fill(0); this.hits.length = 0; }
    this.version++; this.apply();
  }
  /** Arreglo a medias: a la parte le queda `k` (0..1) de lo que tenía. */
  ease(part: Part, k: number): void {
    for (let i = 0; i < ZONES; i++) { this.parts[part][i] *= k; if (part === 'body') this.scrape[i] *= k; }
    if (part === 'body') { for (const h of this.hits) h.dv = ELASTIC + (h.dv - ELASTIC) * k; if (k < 0.02) this.hits.length = 0; }
    this.version++; this.apply();
  }
  /** Daño general, 0..1. */
  get level(): number { let m = 0, s = 0; for (let i = 0; i < ZONES; i++) { const r = this.ratio(i); m = Math.max(m, r); s += r; } return clamp(0.6 * m + 0.4 * s / 5, 0, 1); }

  /** Los 50 números de siempre (partes y pintura) y, detrás, los golpes, de HIT_SIZE en HIT_SIZE. */
  save(): number[] { return [...PARTS.flatMap(p => [...this.parts[p]]), ...this.scrape, ...this.hits.flatMap(h => [h.x, h.z, h.dv, h.a])]; }
  load(state: ReadonlyArray<number> | null | undefined): void {
    for (let i = 0; i < ZONES; i++) {
      PARTS.forEach((p, k) => { this.parts[p][i] = clamp(state?.[i + k * ZONES] ?? 0, 0, MAX_CRUSH[i]); });
      this.scrape[i] = clamp(state?.[i + PARTS.length * ZONES] ?? 0, 0, 1);
    }
    this.hits.length = this.recent.length = 0;
    const extra = state ? state.slice(SAVED) : [], n = extra.length / HIT_SIZE;
    // si lo de detrás no cuadra (o la chapa está entera), valen solo los 50 primeros
    if (n && Number.isInteger(n) && n <= MAX_HITS && extra.every(Number.isFinite) && this.crush.some(c => c > 0)) for (let i = 0; i < n; i++) {
      const [x, z, dv, a] = extra.slice(i * HIT_SIZE, (i + 1) * HIT_SIZE);
      if (dv > ELASTIC && dv < 200) this.hits.push({ n: ++this.serial, x: clamp(x, -1, 1), z: clamp(z, -1, 1), dv, a });
    }
    this.version++; this.apply();
  }

  /** Radiador y admisión van detrás del paragolpes. */
  private engineLoss(): number {
    const r = (i: number): number => this.ratio(i, 'engine');
    return clamp((0.7 * r(1) + 0.15 * (r(0) + r(2)) - 0.05) / 0.95, 0, 1);
  }
  /** Cada rueda sufre por su esquina y por el lateral más cercano. */
  private bent(i: number): number {
    const [corner, side] = WHEEL_ZONES[i];
    return clamp((this.ratio(corner, 'suspension') + 0.8 * this.ratio(side, 'suspension') - 0.1) / 0.9, 0, 1);
  }

  private apply(): void {
    const r = (i: number): number => this.ratio(i), front = 0.7 * r(1) + 0.15 * (r(0) + r(2));
    this.power = 1 - POWER_LOSS * this.engineLoss(); // el motor se calienta y la centralita recorta
    this.drag = 1 + DRAG_GAIN * (0.6 * front + 0.2 * (r(3) + r(4) + r(8) + r(9)) / 4 + 0.2 * (r(5) + r(6) + r(7)) / 3);
    this.lift = LIFT_GAIN * front;
    for (let i = 0; i < 4; i++) {
      const b = this.bent(i), side = i % 2 ? 1 : -1;
      this.toe[i] = side * TOE * b * (i < 2 ? 1 : 0.5); // la punta se abre hacia fuera: tira hacia el lado golpeado
      this.camber[i] = CAMBER * b;
      this.damper[i] = 1 - DAMPER_LOSS * b;
      this.grip[i] = 1 - GRIP_LOSS * b;
    }
  }
}
/** Lo que se guardaba antes de apuntar los golpes: cuatro partes y la pintura, zona a zona. */
export const SAVED = (PARTS.length + 1) * ZONES;
const apart = (a: Hit, b: Hit): number => Math.hypot(a.x - b.x, (a.z - b.z) * 0.6, (1 - Math.cos(a.a - b.a)) * 1.5);
/** Suma `b` en `a`. El sitio y la dirección quedan en los del más fuerte. */
function join(a: Hit, b: Hit): void {
  const e = Math.hypot(a.dv - ELASTIC, b.dv - ELASTIC);
  if (b.dv > a.dv) { a.x = b.x; a.z = b.z; a.a = b.a; }
  a.dv = ELASTIC + e;
}
const WHEEL_ZONES: ReadonlyArray<readonly [number, number]> = [[0, 9], [2, 3], [7, 8], [5, 4]]; // esquina, lateral
const WEIGHTS = new Float64Array(ZONES);
