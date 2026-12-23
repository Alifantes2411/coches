/** Plano infinito con zonas de firme opcionales. Para pruebas y para medir coches sin circuito. */
import { set } from '../../physics/math/vec3.ts';
import type { GroundQuery, GroundSample, SurfaceMaterial } from '../../physics/types.ts';

export class FlatGround implements GroundQuery {
  constructor(readonly materials: ReadonlyArray<SurfaceMaterial>, private readonly surfaceAt: (x: number, z: number) => number = () => 0) {}
  sample(x: number, z: number, _hint: number, out: GroundSample): void {
    out.height = 0; out.water = 0; out.surface = this.surfaceAt(x, z); set(out.normal, 0, 1, 0);
  }
}
