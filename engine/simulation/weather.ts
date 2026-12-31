/** Clima: lluvia, suelo que se empapa o se seca, charcos y viento con rachas. Determinista: solo depende del tiempo de carrera. */
import type { SoakTable, WeatherSpec } from '../data/schema.ts';
import { clamp, lerp, lowPass, smoothstep } from '../physics/math/scalar.ts';
import { type Vec3, vec3 } from '../physics/math/vec3.ts';
import { biteOn } from '../physics/tyres/tyre.ts';
import type { SurfaceMaterial, TyreParams } from '../physics/types.ts';

const SOAK_TAU = 38, DRY_TAU = 170; // s: lo que tarda el suelo en empaparse con aguacero y en secarse
/** Agarre de cada firme cubierto de nieve pisada, respecto al mismo sin ella. */
const SNOWY: Record<string, number> = { asphalt: 0.66, kerb: 0.62, grass: 0.8, gravel: 0.88, dirt: 0.8 };
/** Asfalto ardiendo: suelta aceites y agarra algo menos, calienta más la goma que roza y está más caliente que el aire. */
export const HOT = { grip: 0.98, heat: 1.04, road: 0 };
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

export class Weather {
  /** °C que ha refrescado desde la salida: en las carreras que acaban de noche. */
  cool = 0;
  t = 0; rain: number; wet: number; water: number; // s, 0..1, 0..1, mm en los charcos
  readonly wind: Vec3 = vec3(); // m/s en ejes mundo
  /** Tabla de firmes ya mojados; se actualiza en el sitio. */
  readonly materials: SurfaceMaterial[];

  constructor(readonly spec: WeatherSpec, private readonly dry: ReadonlyArray<SurfaceMaterial>, private readonly soaked: SoakTable) {
    this.materials = dry.map(m => ({ ...m })); this.wet = spec.wet; this.rain = spec.rain[0][1]; this.water = 0; this.apply();
  }
  private rainAt(t: number): number {
    const r = this.spec.rain; let i = 0;
    while (i < r.length - 1 && r[i + 1][0] <= t) i++;
    const a = r[i], b = r[i + 1];
    return b ? lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])) : a[1];
  }
  update(dt: number): void {
    this.t += dt; this.rain = this.rainAt(this.t);
    const full = Math.min(1, this.rain * 1.25), floor = this.spec.rain.length < 2 ? this.spec.wet : 0, target = Math.max(full, floor);
    if (target !== this.wet) this.wet += (target - this.wet) * lowPass(dt, target > this.wet ? SOAK_TAU / Math.max(0.3, this.rain) : DRY_TAU);
    this.apply();
  }
  private apply(): void {
    const { spec, wet, t, wind } = this;
    const snow = spec.snow ?? 0, hot = spec.hot ?? 0; this.water = snow ? 0 : PUDDLE * smoothstep(0.35, 1, wet) * (0.45 + 0.55 * this.rain);
    const g = spec.gust, blow = spec.wind * Math.max(0, 1 + g * (1.35 * gusts(t) - 0.26 + 0.38 * drift(t / 7.3 + 40) + 0.13 * drift(t / 0.9 + 80))), a = spec.heading + g * (0.34 * drift(t / 8.1 + 120) + 0.12 * drift(t / 1.6 + 160));
    wind.x = Math.cos(a) * blow; wind.z = Math.sin(a) * blow;
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i], d = this.dry[i], s = this.soaked[d.id];
      m.wet = wet; m.air = spec.air - this.cool + HOT.road * hot * (1 - wet);
      if (s) { m.grip = d.grip * lerp(1, s.grip, wet); m.slipScale = d.slipScale * lerp(1, s.slipScale, wet); m.rolling = d.rolling * lerp(1, s.rolling, wet); m.drag = d.drag + s.drag * wet; }
      if (hot && (d.id === 'asphalt' || d.id === 'kerb')) { const k = hot * (1 - wet); m.grip *= lerp(1, HOT.grip, k); m.heat = d.heat * lerp(1, HOT.heat, k); }
      m.snow = snow; if (snow) { m.grip *= lerp(1, SNOWY[d.id] ?? 1, snow); m.slipScale *= 1 + 0.35 * snow; }
    }
  }
}

/** Parte del agarre en asfalto seco que le queda a una goma en un firme, tal como está ahora. */
export function gripOn(t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip'>, m: SurfaceMaterial): number { return m.grip * biteOn(t.surfaceGrip, m) * (1 - m.wet * (1 - t.wetGrip)); }

/** Agarre relativo en cada muestra del circuito, con margen para los charcos: con él calculan su ritmo la IA y la línea de ayuda. */
export function gripMap(track: { N: number; dirt: Uint8Array }, t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip' | 'tread'>, w: Weather, out = new Float64Array(track.N)): Float64Array {
  const care = 1 - 0.07 * clamp(w.water / PUDDLE, 0, 1) * (1.5 - t.tread), road = gripOn(t, w.materials[0]) * care, dirt = gripOn(t, w.materials[4]) * care;
  for (let i = 0; i < track.N; i++) out[i] = track.dirt[i] ? dirt : road;
  return out;
}
