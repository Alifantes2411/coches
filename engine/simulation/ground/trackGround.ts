/** Suelo de un circuito: altura y pendiente del pasillo más el relieve fino de cada firme. */
import { set } from '../../physics/math/vec3.ts';
import type { GroundQuery, GroundSample, SurfaceMaterial } from '../../physics/types.ts';
import { type Corridor, SURFACE, newProjection } from '../track/corridor.ts';

const wave = (s: number, l: number): number =>
  Math.sin(s * 0.83 + l * 1.7) * 0.45 + Math.sin(s * 2.31 + l * 3.1 + 1.3) * 0.33 + Math.sin(s * 5.17 - l * 2.3 + 4.1) * 0.22;

/** Relieve en metros: ondulación del asfalto, dientes del piano y baches de hierba y grava. */
export function relief(surface: number, s: number, lat: number): number {
  if (surface === SURFACE.asphalt) return wave(s, lat) * 0.0022;
  if (surface === SURFACE.kerb) return 0.012 + Math.sin(s * 8.4) * 0.007;
  return wave(s * 0.8, lat * 0.6) * (surface === SURFACE.grass ? 0.012 : 0.016);
}

export class TrackGround implements GroundQuery {
  private readonly p = newProjection();
  constructor(readonly track: Corridor, readonly materials: ReadonlyArray<SurfaceMaterial>) {}
  sample(x: number, z: number, hint: number, out: GroundSample): void {
    const p = this.track.project(x, z, hint, this.p), sf = this.track.surface(p), g = p.grade, l = 1 / Math.sqrt(1 + g * g);
    out.surface = sf; out.hint = p.i; out.height = p.y + relief(sf, p.s, p.lat);
    set(out.normal, -g * p.tx * l, l, -g * p.tz * l);
  }
}
