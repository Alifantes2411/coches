/** Clima: lluvia, suelo que se empapa o se seca, charcos y viento con rachas. Determinista: solo depende del tiempo de carrera. */
import type { SoakTable, WeatherSpec } from '../data/schema.ts';
import { clamp, lerp, lowPass, smoothstep } from '../physics/math/scalar.ts';
import { type Vec3, vec3 } from '../physics/math/vec3.ts';
import type { SurfaceMaterial, TyreParams } from '../physics/types.ts';

const SOAK_TAU = 38, DRY_TAU = 170; // s: lo que tarda el suelo en empaparse con aguacero y en secarse
const PUDDLE = 3; // mm en lo hondo de un charco con el suelo empapado y aguacero

/** Hondura relativa del charco en un punto, 0..1. El render usa la misma fórmula (src/ground.js), así que se ve donde se nota. */
export const puddle = (x: number, z: number): number => smoothstep(0.62, 0.92, Math.sin(x * 0.31 + 1.9 * Math.sin(z * 0.17)) * Math.sin(z * 0.29 + 1.7 * Math.sin(x * 0.13)));

export class Weather {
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
    this.water = PUDDLE * smoothstep(0.35, 1, wet) * (0.45 + 0.55 * this.rain);
    const g = spec.gust, blow = spec.wind * Math.max(0, 1 + g * (0.6 * Math.sin(t * 0.43) + 0.4 * Math.sin(t * 1.31 + 1) + 0.25 * Math.sin(t * 2.9 + 2.2))), a = spec.heading + 0.22 * g * Math.sin(t * 0.17);
    wind.x = Math.cos(a) * blow; wind.z = Math.sin(a) * blow;
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i], d = this.dry[i], s = this.soaked[d.id];
      m.wet = wet; m.air = spec.air;
      if (s) { m.grip = d.grip * lerp(1, s.grip, wet); m.slipScale = d.slipScale * lerp(1, s.slipScale, wet); m.rolling = d.rolling * lerp(1, s.rolling, wet); m.drag = d.drag + s.drag * wet; }
    }
  }
}

/** Parte del agarre en asfalto seco que le queda a una goma en un firme, tal como está ahora. */
export function gripOn(t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip'>, m: SurfaceMaterial): number { return m.grip * (t.surfaceGrip[m.id] ?? 1) * (1 - m.wet * (1 - t.wetGrip)); }

/** Agarre relativo en cada muestra del circuito, con margen para los charcos: con él calculan su ritmo la IA y la línea de ayuda. */
export function gripMap(track: { N: number; dirt: Uint8Array }, t: Pick<TyreParams, 'surfaceGrip' | 'wetGrip' | 'tread'>, w: Weather, out = new Float64Array(track.N)): Float64Array {
  const care = 1 - 0.07 * clamp(w.water / PUDDLE, 0, 1) * (1.5 - t.tread), road = gripOn(t, w.materials[0]) * care, dirt = gripOn(t, w.materials[4]) * care;
  for (let i = 0; i < track.N; i++) out[i] = track.dirt[i] ? dirt : road;
  return out;
}
