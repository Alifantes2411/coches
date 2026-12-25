/** Barreras del pasillo contra las cuatro esquinas de la carrocería. Impulso con rebote y rozamiento. */
import { clamp, smoothstep } from '../../physics/math/scalar.ts';
import { set, vec3 } from '../../physics/math/vec3.ts';
import type { Vehicle } from '../../physics/vehicle.ts';
import { type Corridor, newProjection } from '../track/corridor.ts';
import type { CollisionStage, Contact } from './types.ts';

const RESTITUTION = 0.22, FRICTION = 0.28, SKIN = 0.3; // m de grosor de la barrera

export class WallStage implements CollisionStage {
  private readonly p = newProjection(); private readonly arm = vec3(); private readonly j = vec3();
  private readonly contact: Contact = { vehicle: 0, other: -1, impactSpeed: 0, side: 0 };
  constructor(private readonly track: Corridor) {}

  solve(vehicles: ReadonlyArray<Vehicle>, _dt: number, report: (c: Contact) => void): void {
    for (let n = 0; n < vehicles.length; n++) {
      const v = vehicles[n], b = v.body, pr = this.track.project(b.position.x, b.position.z, v.contacts[0].hint, this.p); // el tramo sale de la rueda, que se pone al día al recolocar el coche
      const far = v.params.halfLength + 0.8; if (pr.lat > -pr.bL + far && pr.lat < pr.bR - far) continue;
      const nx = -pr.tz, nz = pr.tx;
      const q = v.params, middle = q.cgToFront - q.wheelbase / 2;
      for (let e = 0; e < 4; e++) {
        const a = middle + (e < 2 ? 0.96 : -0.96) * q.halfLength, c = (e % 2 ? 0.94 : -0.94) * q.halfWidth;
        const rx = b.fwd.x * a + b.right.x * c, rz = b.fwd.z * a + b.right.z * c, lat = pr.lat + rx * nx + rz * nz;
        const s = lat < -pr.bL + SKIN ? 1 : lat > pr.bR - SKIN ? -1 : 0;
        if (!s) continue;
        const depth = s > 0 ? -pr.bL + SKIN - lat : lat - pr.bR + SKIN, Nx = nx * s, Nz = nz * s;
        b.position.x += Nx * depth * 0.6; b.position.z += Nz * depth * 0.6;
        const wy = b.angular.y, px = b.velocity.x + wy * rz, pz = b.velocity.z - wy * rx, vn = px * Nx + pz * Nz;
        if (vn >= 0) continue;
        const im = 1 / b.mass, iy = 1 / b.inertia.y, rn = rx * Nz - rz * Nx, tx = -Nz, tz = Nx, rt = rx * tz - rz * tx;
        const jn = -(1 + RESTITUTION) * vn / (im + rn * rn * iy), jt = clamp(-(px * tx + pz * tz) / (im + rt * rt * iy), -FRICTION * jn, FRICTION * jn);
        v.takeHit(set(this.j, Nx * jn + tx * jt, 0.24 * jn * smoothstep(9, 19, -vn) * v.crash.lift, Nz * jn + tz * jt), set(this.arm, rx, 0, rz));
        this.contact.vehicle = n; this.contact.impactSpeed = -vn; this.contact.side = c;
        report(this.contact);
      }
    }
  }
}
