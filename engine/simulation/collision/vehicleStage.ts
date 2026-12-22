/** Contacto entre coches: tres círculos por carrocería. Barato, estable y suficiente para toques de carrera. */
import { set, vec3 } from '../../physics/math/vec3.ts';
import type { Vehicle } from '../../physics/vehicle.ts';
import type { CollisionStage, Contact } from './types.ts';

const CIRCLES: [number, number][] = [[1.10, 0.80], [0.05, 0.84], [-1.0, 0.80]]; // m: avance desde el CdG, radio
const SPIN = 0.35; // reduce el giro que provoca un toque: con 1 cualquier roce acaba en trompo

export class VehicleStage implements CollisionStage {
  private readonly j = vec3(); private readonly ra = vec3(); private readonly rb = vec3();
  private readonly contact: Contact = { vehicle: 0, other: 0, impactSpeed: 0, side: 0 };

  solve(vehicles: ReadonlyArray<Vehicle>, _dt: number, report: (c: Contact) => void): void {
    for (let i = 0; i < vehicles.length; i++) for (let k = i + 1; k < vehicles.length; k++) this.pair(vehicles, i, k, report);
  }

  private pair(all: ReadonlyArray<Vehicle>, i: number, k: number, report: (c: Contact) => void): void {
    const A = all[i], B = all[k], a = A.body, b = B.body, pa = a.position, pb = b.position;
    const dx = pb.x - pa.x, dz = pb.z - pa.z;
    if (dx * dx + dz * dz > 20 || Math.abs(pb.y - pa.y) > 1.5) return;
    for (const [oa, ra] of CIRCLES) for (const [ob, rb] of CIRCLES) {
      const ax = a.fwd.x * oa, az = a.fwd.z * oa, bx = b.fwd.x * ob, bz = b.fwd.z * ob;
      let nx = pb.x + bx - pa.x - ax, nz = pb.z + bz - pa.z - az;
      const d = Math.hypot(nx, nz), depth = ra + rb - d;
      if (depth <= 0 || d < 1e-4) continue;
      nx /= d; nz /= d;
      pa.x -= nx * depth * 0.4; pa.z -= nz * depth * 0.4; pb.x += nx * depth * 0.4; pb.z += nz * depth * 0.4;
      const rax = ax + nx * ra, raz = az + nz * ra, rbx = bx - nx * rb, rbz = bz - nz * rb;
      const vx = b.velocity.x + b.angular.y * rbz - a.velocity.x - a.angular.y * raz, vz = b.velocity.z - b.angular.y * rbx - a.velocity.z + a.angular.y * rax;
      const vn = vx * nx + vz * nz;
      if (vn >= 0) continue;
      const na = rax * nz - raz * nx, nb = rbx * nz - rbz * nx;
      const j = -1.15 * vn / (1 / a.mass + 1 / b.mass + SPIN * (na * na / a.inertia.y + nb * nb / b.inertia.y));
      a.applyImpulse(set(this.j, -nx * j, 0, -nz * j), set(this.ra, rax, 0, raz), SPIN);
      b.applyImpulse(set(this.j, nx * j, 0, nz * j), set(this.rb, rbx, 0, rbz), SPIN);
      A.notifyImpulse(); B.notifyImpulse();
      const c = this.contact; c.vehicle = i; c.other = k; c.impactSpeed = -vn; c.side = nx * a.right.x + nz * a.right.z;
      report(c);
    }
  }
}
