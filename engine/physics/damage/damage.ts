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
    if (marked) { this.version++; this.apply(); }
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
    if (part === 'body') this.scrape.fill(0);
    this.version++; this.apply();
  }
  /** Arreglo a medias: a la parte le queda `k` (0..1) de lo que tenía. */
  ease(part: Part, k: number): void {
    for (let i = 0; i < ZONES; i++) { this.parts[part][i] *= k; if (part === 'body') this.scrape[i] *= k; }
    this.version++; this.apply();
  }
  /** Daño general, 0..1. */
  get level(): number { let m = 0, s = 0; for (let i = 0; i < ZONES; i++) { const r = this.ratio(i); m = Math.max(m, r); s += r; } return clamp(0.6 * m + 0.4 * s / 5, 0, 1); }

  save(): number[] { return [...PARTS.flatMap(p => [...this.parts[p]]), ...this.scrape]; }
  load(state: ReadonlyArray<number> | null | undefined): void {
    for (let i = 0; i < ZONES; i++) {
      PARTS.forEach((p, k) => { this.parts[p][i] = clamp(state?.[i + k * ZONES] ?? 0, 0, MAX_CRUSH[i]); });
      this.scrape[i] = clamp(state?.[i + PARTS.length * ZONES] ?? 0, 0, 1);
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
const WHEEL_ZONES: ReadonlyArray<readonly [number, number]> = [[0, 9], [2, 3], [7, 8], [5, 4]]; // esquina, lateral
const WEIGHTS = new Float64Array(ZONES);
