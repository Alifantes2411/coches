/** Clima: lluvia, suelo que se empapa o se seca, charcos y viento con rachas. Determinista: solo depende del tiempo de carrera. */
import type { SoakTable, WeatherSpec } from '../data/schema.ts';
import { clamp, lerp, lowPass, smoothstep } from '../physics/math/scalar.ts';
import { type Vec3, vec3 } from '../physics/math/vec3.ts';
import { biteOn } from '../physics/tyres/tyre.ts';
import type { SurfaceMaterial, TyreParams } from '../physics/types.ts';

const SOAK_TAU = 38, DRY_TAU = 170; // s: lo que tarda el suelo en empaparse con aguacero y en secarse
/** Agarre de cada firme cubierto de nieve pisada, respecto al mismo sin ella. */
const SNOWY: Record<string, number> = { asphalt: 0.66, kerb: 0.62, grass: 0.8, gravel: 0.88, dirt: 0.8 };
const PUDDLE = 3; // mm en lo hondo de un charco con el suelo empapado y aguacero

/** Hondura relativa del charco en un punto, 0..1. El render usa la misma fórmula (src/ground.js), así que se ve donde se nota. */
export const puddle = (x: number, z: number): number => smoothstep(0.62, 0.92, Math.sin(x * 0.31 + 1.9 * Math.sin(z * 0.17)) * Math.sin(z * 0.29 + 1.7 * Math.sin(x * 0.13)));

/** Ruido suave y repetible entre -1 y 1, con un valor nuevo por unidad. */
const drift = (t: number): number => { const i = Math.floor(t), f = t - i, v = (n: number): number => { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }; return lerp(v(i), v(i + 1), f * f * f * (f * (f * 6 - 15) + 10)); };
const GUST = 5.5; // s entre rachas, de media
/** Rachas, 0..1 y pico: ninguna igual ni a compás; llegan en medio segundo y tardan unos cuantos en irse. */
function gusts(t: number): number {
  let s = 0;
  for (let i = Math.floor(t / GUST) - 2; i <= Math.floor(t / GUST); i++) { const age = t - (i + 0.5 + 0.45 * drift(i + 500)) * GUST; if (age > 0) s += (0.5 + 0.5 * drift(i + 900)) ** 1.5 * 1.35 * (1 - Math.exp(-age / 0.35)) * Math.exp(-age / 2.4); }
  return s;
}

/** Valor de una línea de tiempo [[segundo, valor], …] en un momento. */
function along(r: ReadonlyArray<readonly [number, number]>, t: number): number {
  let i = 0; while (i < r.length - 1 && r[i + 1]![0] <= t) i++;
  const a = r[i]!, b = r[i + 1];
  return b ? lerp(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1)) : a[1];
}
const SOAK_LIVE = 26, LINE_DRY = 72, COVER_TAU = 80, MELT_TAU = 210, LINE_CLEAR = 95; // s: en empaparse la pista en una carrera de verdad, en secarse la trazada, en cuajar una nevada fuerte, y en irse la nieve de la calzada y de la trazada cuando ya no cae
const near = (v: number, to: number, dt: number, tau: number): number => { const n = v + (to - v) * lowPass(dt, tau); return to < 0.02 && n < 0.02 ? 0 : n; }; // al final se seca del todo, no a medias para siempre

export class Weather {
  t = 0; rain: number; wet: number; water: number; // s, 0..1, 0..1, mm en los charcos
  /** Mojado y nieve en la trazada, nieve en el resto de la calzada y la que cae ahora, 0..1. Sin `live` en los datos, la trazada va igual que lo demás. */
  lineWet: number; lineCover: number; cover: number; fall: number;
  readonly live: boolean;
  readonly wind: Vec3 = vec3(); // m/s en ejes mundo
  /** Tabla de firmes ya mojados; se actualiza en el sitio. */
  readonly materials: SurfaceMaterial[];

  constructor(readonly spec: WeatherSpec, private readonly dry: ReadonlyArray<SurfaceMaterial>, private readonly soaked: SoakTable) {
    this.live = !!spec.live; this.materials = dry.map(m => ({ ...m })); this.wet = this.lineWet = spec.wet; this.rain = spec.rain[0][1]; this.water = 0;
    this.fall = spec.fall?.[0]?.[1] ?? spec.snow ?? 0; this.cover = this.lineCover = spec.cover ?? spec.snow ?? 0;
    if (this.live) { this.lineCover *= 0.8; for (const m of this.materials) if (m.id === 'asphalt' || m.id === 'dirt') m.rail = [{ ...m }, { ...m }, { ...m }]; }
    this.apply();
  }
  /** Un número que cambia cuando cambia el suelo: quien calcula su ritmo lo mira para saber si tiene que rehacer la cuenta. */
  get mark(): number { return this.live ? (this.wet + this.lineWet * 1.5 + this.cover + this.lineCover * 1.5) / 2 : this.wet; }
  update(dt: number): void {
    this.t += dt; this.rain = along(this.spec.rain, this.t);
    if (this.live) this.change(dt);
    else {
      const full = Math.min(1, this.rain * 1.25), floor = this.spec.rain.length < 2 ? this.spec.wet : 0, target = Math.max(full, floor);
      if (target !== this.wet) this.wet += (target - this.wet) * lowPass(dt, target > this.wet ? SOAK_TAU / Math.max(0.3, this.rain) : DRY_TAU);
      this.lineWet = this.wet;
    }
    this.apply();
  }
  /** El suelo de una carrera de verdad: el agua cae en todas partes, pero los coches secan su propio camino; con la nieve, igual. */
  private change(dt: number): void {
    const { spec, rain } = this;
    if (spec.snow) {
      const f = this.fall = spec.fall ? along(spec.fall, this.t) : spec.snow, on = f > 0.02, t = COVER_TAU / Math.max(0.3, f);
      this.cover = near(this.cover, on ? Math.min(1, 0.3 + 0.8 * f) : 0, dt, on && this.cover < 0.3 + 0.8 * f ? t : MELT_TAU);
      const l = on ? Math.min(0.85, 0.1 + 0.75 * f) : 0; this.lineCover = Math.min(this.cover, near(this.lineCover, l, dt, on && this.lineCover < l ? t * 1.25 : LINE_CLEAR));
      this.wet = near(this.wet, this.cover > 0.05 ? spec.wet : 0, dt, DRY_TAU); this.lineWet = near(this.lineWet, this.lineCover > 0.05 ? spec.wet : 0, dt, LINE_DRY); return; // la que se derrite deja agua
    }
    const target = rain > 0.02 ? Math.min(1, rain * 1.25) : 0, tau = SOAK_LIVE / Math.max(0.3, rain);
    this.wet = near(this.wet, target, dt, target > this.wet ? tau : DRY_TAU); this.lineWet = Math.min(this.wet, near(this.lineWet, target * 0.94, dt, target * 0.94 > this.lineWet ? tau : LINE_DRY));
  }
  private apply(): void {
    const { spec, wet, t, wind } = this, snow = spec.snow ?? 0;
    this.water = snow ? 0 : PUDDLE * smoothstep(0.35, 1, wet) * (0.45 + 0.55 * this.rain);
    const g = spec.gust, blow = spec.wind * Math.max(0, 1 + g * (1.35 * gusts(t) - 0.26 + 0.38 * drift(t / 7.3 + 40) + 0.13 * drift(t / 0.9 + 80))), a = spec.heading + g * (0.34 * drift(t / 8.1 + 120) + 0.12 * drift(t / 1.6 + 160));
    wind.x = Math.cos(a) * blow; wind.z = Math.sin(a) * blow;
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i], road = this.live && (m.rail !== undefined || m.id === 'kerb'); this.soak(m, i, wet, road ? this.cover : snow);
      if (m.rail) for (let k = 0; k < 3; k++) this.soak(m.rail[k]!, i, lerp(wet, this.lineWet, (k + 1) / 3), lerp(this.cover, this.lineCover, (k + 1) / 3));
    }
  }
  private soak(m: SurfaceMaterial, i: number, wet: number, snow: number): void {
    const d = this.dry[i], s = this.soaked[d.id]; m.wet = wet; m.air = this.spec.air;
    if (s) { m.grip = d.grip * lerp(1, s.grip, wet); m.slipScale = d.slipScale * lerp(1, s.slipScale, wet); m.rolling = d.rolling * lerp(1, s.rolling, wet); m.drag = d.drag + s.drag * wet; }
    m.snow = snow; if (snow) { m.grip *= lerp(1, SNOWY[d.id] ?? 1, snow); m.slipScale *= 1 + 0.35 * snow; }
  }
}

/** Parte del agarre en asfalto seco que le queda a una goma en un firme, tal como está ahora. */
export function gripOn(t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip'>, m: SurfaceMaterial): number { return m.grip * biteOn(t.surfaceGrip, m) * (1 - m.wet * (1 - t.wetGrip)); }

/** Agarre relativo en cada muestra del circuito, con margen para los charcos: con él calculan su ritmo la IA y la línea de ayuda. `line`: por la trazada, que se seca y se limpia antes, o por fuera de ella. */
export function gripMap(track: { N: number; dirt: Uint8Array }, t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip' | 'tread'>, w: Weather, out = new Float64Array(track.N), line = true): Float64Array {
  const care = 1 - 0.07 * clamp(w.water / PUDDLE, 0, 1) * (1.5 - t.tread), on = (m: SurfaceMaterial): number => gripOn(t, line && m.rail ? m.rail[2]! : m) * care, road = on(w.materials[0]!), dirt = on(w.materials[4]!);
  for (let i = 0; i < track.N; i++) out[i] = track.dirt[i] ? dirt : road;
  return out;
}
