/** Sólido rígido de 6 grados de libertad. Acumula fuerzas en ejes mundo e integra con Euler semiimplícito. */
import { type Quat, axesFromQuat, integrateQuat, quat } from '../math/quat.ts';
import { type Vec3, addScaled, dot, set, vec3 } from '../math/vec3.ts';

export class RigidBody {
  readonly position = vec3(); readonly orientation: Quat = quat();
  readonly velocity = vec3(); readonly angular = vec3(); // m/s, rad/s en ejes mundo
  readonly fwd = vec3(1, 0, 0); readonly up = vec3(0, 1, 0); readonly right = vec3(0, 0, 1);
  /** Aceleración propia sin gravedad en ejes del cuerpo (lo que marcaría un acelerómetro), m/s². */
  readonly accel = vec3();
  /** Aceleraciones del último paso en ejes mundo, para la masa no suspendida. */
  readonly linearAccel = vec3(); readonly angularAccel = vec3();
  private readonly torque = vec3();

  constructor(readonly mass: number, readonly sprungMass: number, readonly inertia: Vec3) {}

  refreshAxes(): void { axesFromQuat(this.orientation, this.fwd, this.up, this.right); }

  /** Velocidad de un punto situado en `r` (mundo, desde el CdG). */
  velocityAt(r: Vec3, out: Vec3): Vec3 {
    const v = this.velocity, w = this.angular;
    return set(out, v.x + w.y * r.z - w.z * r.y, v.y + w.z * r.x - w.x * r.z, v.z + w.x * r.y - w.y * r.x);
  }

  /**
   * @param plane fuerza contenida en el plano del chasis (N): mueve toda la masa
   * @param lift  fuerza a lo largo del eje vertical del coche (N): solo mueve la masa suspendida
   * @param tx,ty,tz par en ejes del cuerpo (N·m)
   */
  computeAccel(plane: Vec3, lift: number, tx: number, ty: number, tz: number, gravity: number): void {
    const { up, fwd, right, angular: w, inertia: I } = this;
    const a = this.linearAccel;
    set(a, plane.x / this.mass, plane.y / this.mass, plane.z / this.mass);
    addScaled(a, up, lift / this.sprungMass);
    set(this.accel, dot(a, fwd), dot(a, up), dot(a, right));
    a.y -= gravity;
    // Euler: I·ω' = τ − ω × (I·ω), en ejes del cuerpo
    const wx = dot(w, fwd), wy = dot(w, up), wz = dot(w, right), t = this.torque;
    set(t, (tx - (I.z - I.y) * wy * wz) / I.x, (ty - (I.x - I.z) * wz * wx) / I.y, (tz - (I.y - I.x) * wx * wy) / I.z);
    const g = this.angularAccel;
    set(g, 0, 0, 0); addScaled(g, fwd, t.x); addScaled(g, up, t.y); addScaled(g, right, t.z);
  }

  integrate(dt: number): void {
    addScaled(this.velocity, this.linearAccel, dt);
    addScaled(this.angular, this.angularAccel, dt);
    addScaled(this.position, this.velocity, dt);
    integrateQuat(this.orientation, this.angular.x, this.angular.y, this.angular.z, dt);
    this.refreshAxes();
  }

  /** Impulso (N·s) en un punto `r` del mundo relativo al CdG. Es el enganche de las colisiones. */
  applyImpulse(j: Vec3, r: Vec3, angularScale = 1): void {
    addScaled(this.velocity, j, 1 / this.mass);
    const tx = r.y * j.z - r.z * j.y, ty = r.z * j.x - r.x * j.z, tz = r.x * j.y - r.y * j.x;
    const { fwd, up, right, inertia: I, angular } = this;
    addScaled(angular, fwd, (tx * fwd.x + ty * fwd.y + tz * fwd.z) / I.x * angularScale);
    addScaled(angular, up, (tx * up.x + ty * up.y + tz * up.z) / I.y * angularScale);
    addScaled(angular, right, (tx * right.x + ty * right.y + tz * right.z) / I.z * angularScale);
  }
}
