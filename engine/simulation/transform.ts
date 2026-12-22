/** Estado visible de un coche en dos ticks consecutivos. El render solo lee de aquí. */
import { type Quat, copyQuat, nlerp, quat } from '../physics/math/quat.ts';
import { lerp } from '../physics/math/scalar.ts';
import { type Vec3, copy, vec3 } from '../physics/math/vec3.ts';
import type { Vehicle } from '../physics/vehicle.ts';

export interface VisualState {
  position: Vec3; orientation: Quat; // CdG en el mundo (m)
  wheelAngle: Float64Array; wheelTravel: Float64Array; // rad, m (+ comprimida)
  steer: Float64Array; // rad, izquierda y derecha
}
export const newVisualState = (): VisualState => ({ position: vec3(), orientation: quat(), wheelAngle: new Float64Array(4), wheelTravel: new Float64Array(4), steer: new Float64Array(2) });

function assign(o: VisualState, a: VisualState): void {
  copy(o.position, a.position); copyQuat(o.orientation, a.orientation);
  o.wheelAngle.set(a.wheelAngle); o.wheelTravel.set(a.wheelTravel); o.steer.set(a.steer);
}

export class TransformBuffer {
  readonly prev = newVisualState(); readonly curr = newVisualState();
  constructor(private readonly vehicle: Vehicle) { this.snap(); }
  shift(): void { assign(this.prev, this.curr); }
  capture(): void {
    const v = this.vehicle, c = this.curr;
    copy(c.position, v.body.position); copyQuat(c.orientation, v.body.orientation);
    c.wheelAngle.set(v.wheelAngle); c.steer.set(v.steerAngles);
    for (let i = 0; i < 4; i++) c.wheelTravel[i] = v.corners[i].travel;
  }
  /** Tras un teletransporte: iguala los dos estados para que el render no barra la pista. */
  snap(): void { this.capture(); this.shift(); }
  /** @param alpha 0 = tick anterior, 1 = último tick */
  interpolate(alpha: number, out: VisualState): VisualState {
    const { prev: p, curr: c } = this;
    out.position.x = lerp(p.position.x, c.position.x, alpha); out.position.y = lerp(p.position.y, c.position.y, alpha); out.position.z = lerp(p.position.z, c.position.z, alpha);
    nlerp(out.orientation, p.orientation, c.orientation, alpha);
    for (let i = 0; i < 4; i++) { out.wheelAngle[i] = lerp(p.wheelAngle[i], c.wheelAngle[i], alpha); out.wheelTravel[i] = lerp(p.wheelTravel[i], c.wheelTravel[i], alpha); }
    for (let i = 0; i < 2; i++) out.steer[i] = lerp(p.steer[i], c.steer[i], alpha);
    return out;
  }
}
