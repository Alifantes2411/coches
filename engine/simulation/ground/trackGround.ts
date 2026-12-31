/** Suelo de un circuito: altura y pendiente del pasillo más el relieve fino de cada firme. */
import { set } from '../../physics/math/vec3.ts';
import type { GroundQuery, GroundSample, SurfaceMaterial } from '../../physics/types.ts';
import { puddle } from '../weather.ts';
import { type Corridor, SURFACE, newProjection } from '../track/corridor.ts';

const wave = (s: number, l: number): number =>
  Math.sin(s * 0.83 + l * 1.7) * 0.45 + Math.sin(s * 2.31 + l * 3.1 + 1.3) * 0.33 + Math.sin(s * 5.17 - l * 2.3 + 4.1) * 0.22;

/** Perfil del piano: [m desde el borde del asfalto, altura m]. El render dibuja esta misma sección. */
export const KERB_PROFILE: ReadonlyArray<readonly [number, number]> = [[-0.02, 0], [0.1, 0.035], [0.75, 0.065], [1.15, 0.05], [1.28, -0.02]];
const kerbHeight = (d: number): number => {
  for (let i = 1; i < KERB_PROFILE.length; i++) {
    const a = KERB_PROFILE[i - 1]!, b = KERB_PROFILE[i]!;
    if (d <= b[0]) return a[1] + (b[1] - a[1]) * Math.max(0, d - a[0]) / (b[0] - a[0]);
  }
  return KERB_PROFILE[KERB_PROFILE.length - 1]![1];
};

/** Relieve en metros: ondulación del asfalto, dientes del piano y baches de hierba y grava. `beyond` = m fuera del borde del asfalto. */
export function relief(surface: number, s: number, lat: number, beyond: number): number {
  if (surface === SURFACE.asphalt) return wave(s, lat) * 0.0022;
  if (surface === SURFACE.kerb) return kerbHeight(beyond) + Math.sin(s * 8.4) * 0.004;
  if (surface === SURFACE.dirt) return wave(s * 0.62, lat * 0.5) * 0.011 + Math.sin(s * 0.27 + lat * 0.4) * 0.016; // roderas y baches sueltos
  return (surface === SURFACE.grass ? -0.02 : 0.02) * Math.min(1, Math.max(0, beyond)) + wave(s * 0.8, lat * 0.6) * (surface === SURFACE.grass ? 0.012 : 0.016);
}

/** Lo que hay tirado en la pista: aceite y piezas. `touch` añade al punto consultado el aceite y el bulto que haya. */
export interface Litter { touch(i: number, x: number, z: number, out: GroundSample): void }

/** De 3, por donde pasan los coches, a 0: a esa distancia (m) de la trazada el suelo ya no se ha secado ni limpiado. */
export const railAt = (d: number): number => Math.round(3 * Math.min(1, Math.max(0, (2.7 - Math.abs(d)) / 1.3)));

export class TrackGround implements GroundQuery {
  private readonly p = newProjection(); litter: Litter | null = null;
  /** `film.water`: mm de agua en lo hondo de los charcos; lo cambia el clima. */
  constructor(readonly track: Corridor, readonly materials: ReadonlyArray<SurfaceMaterial>, readonly film: { water: number; live?: boolean } = { water: 0 }) {}
  sample(x: number, z: number, hint: number, out: GroundSample): void {
    const p = this.track.project(x, z, hint, this.p), sf = this.track.surface(p), g = p.grade, l = 1 / Math.sqrt(1 + g * g);
    out.surface = sf; out.water = this.film.water > 0 && (sf === SURFACE.asphalt || sf === SURFACE.dirt) ? this.film.water * puddle(x, z) : 0; out.hint = p.i; out.height = p.y + relief(sf, p.s, p.lat, Math.abs(p.lat) - this.track.half);
    out.rail = this.film.live && (sf === SURFACE.asphalt || sf === SURFACE.dirt) ? railAt(p.lat - this.track.racing.off[p.i]!) : 0;
    out.oil = 0; if (this.litter !== null) this.litter.touch(p.i, x, z, out);
    set(out.normal, -g * p.tx * l, l, -g * p.tz * l);
  }
}
