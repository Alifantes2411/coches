/** Carrocería contra el suelo cuando el coche vuelca: ocho esquinas (bajos y techo) que golpean, rozan y lo dejan parado de lado, boca arriba o de pie. */
import { clamp } from '../math/scalar.ts';
import { type Vec3, addScaled, dot, set, vec3 } from '../math/vec3.ts';
import type { VehicleParams } from '../types.ts';
import type { Vehicle } from '../vehicle.ts';

const BOUNCE = 0.16, FRICTION = 0.46, HEIGHT = 1.38, SILL = 0.16; // chapa contra suelo; m, techo y bajos
const MAX_SPIN = 8.5; // rad/s: más deprisa no se ve ni se entiende

export class Hull {
  private readonly at: Array<readonly [number, number, number]>; // m desde el CdG: delante, arriba, derecha
  private readonly r = vec3(); private readonly v = vec3(); private readonly j = vec3(); private readonly t = vec3();

  constructor(p: VehicleParams) {
    const mid = p.cgToFront - p.wheelbase / 2, L = p.halfLength, W = p.halfWidth, low = SILL - p.cgHeight, top = HEIGHT - p.cgHeight;
    this.at = [[mid + L * 0.94, low + 0.1, -W * 0.9], [mid + L * 0.94, low + 0.1, W * 0.9], [mid - L * 0.94, low + 0.1, -W * 0.9], [mid - L * 0.94, low + 0.1, W * 0.9],
      [mid + L * 0.12, top, -W * 0.72], [mid + L * 0.12, top, W * 0.72], [mid - L * 0.5, top - 0.04, -W * 0.72], [mid - L * 0.5, top - 0.04, W * 0.72]];
  }

  /** Inversa de la inercia, en el mundo, por el momento de un impulso unitario `d` en `r`. */
  private give(b: Vehicle['body'], r: Vec3, d: Vec3): number {
    const x = r.y * d.z - r.z * d.y, y = r.z * d.x - r.x * d.z, z = r.x * d.y - r.y * d.x, I = b.inertia, { fwd: f, up: u, right: s } = b;
    return 1 / b.mass + (x * f.x + y * f.y + z * f.z) ** 2 / I.x + (x * u.x + y * u.y + z * u.z) ** 2 / I.y + (x * s.x + y * s.y + z * s.z) ** 2 / I.z;
  }

  solve(car: Vehicle, dt: number): void {
    const b = car.body, { r, v, j, t } = this; let sunk = 0;
    for (const [x, y, z] of this.at) {
      set(r, 0, 0, 0); addScaled(r, b.fwd, x); addScaled(r, b.up, y); addScaled(r, b.right, z);
      let g = car.contacts[0], near = Infinity; // el suelo, el de la rueda más cercana
      for (let i = 0; i < 4; i++) { const d = (x > 0) === (i < 2) ? (z > 0) === (i % 2 === 1) ? 0 : 1 : 2; if (d < near) { near = d; g = car.contacts[i]; } }
      const n = g.normal, depth = (g.height - b.position.y - r.y) * n.y;
      if (depth <= 0) continue;
      sunk = Math.max(sunk, depth); b.velocityAt(r, v);
      const vn = dot(v, n); if (vn >= 0) continue;
      const jn = -(1 + (vn < -1 ? BOUNCE : 0)) * vn / this.give(b, r, n);
      set(t, v.x - n.x * vn, v.y - n.y * vn, v.z - n.z * vn); const slide = Math.sqrt(dot(t, t));
      set(j, n.x * jn, n.y * jn, n.z * jn);
      if (slide > 1e-3) { t.x /= slide; t.y /= slide; t.z /= slide; addScaled(j, t, -Math.min(slide / this.give(b, r, t), FRICTION * jn)); }
      b.applyImpulse(j, r);
      const dv = jn / b.mass; car.thump = Math.max(car.thump, dv); if (dv > 0.6) { const p = car.params, k = dv * 0.8; car.damage.collect(clamp(x / p.halfLength, -1, 1), clamp(z / p.halfWidth, -1, 1), -Math.sign(x) * k * 0.45, -Math.sign(z) * k); }
    }
    if (sunk > 0.01) b.position.y += Math.min(sunk - 0.01, 0.03) * 0.5;
    const w = b.angular, s = Math.sqrt(dot(w, w)); if (s > MAX_SPIN) { const k = MAX_SPIN / s; w.x *= k; w.y *= k; w.z *= k; }
    if (sunk > 0) { const k = Math.exp(-dt * 0.9); w.x *= k; w.y *= k; w.z *= k; } // la chapa que se dobla se come parte del giro
  }
}
