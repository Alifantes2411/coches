/**
 * Contacto entre coches: la planta de cada carrocería, con su largo y su ancho de verdad, como rectángulo orientado (ejes separadores).
 * El impulso lleva rozamiento, hace girar según dónde da y, si el golpe es fuerte, el que embiste se mete por debajo y levanta al otro.
 */
import { clamp, lerp, smoothstep } from '../../physics/math/scalar.ts';
import { set, vec3 } from '../../physics/math/vec3.ts';
import type { Vehicle } from '../../physics/vehicle.ts';
import type { CollisionStage, Contact } from './types.ts';

const FRICTION = 0.32, SLOP = 0.01; // chapa contra chapa; m de solape que se dejan para que no tiemblen
const LIGHT = 0.35; // un roce apenas hace girar: si no, cualquier toque de carrera acabaría en trompo
const REACH = 1.25; // m de diferencia de altura a partir de los que uno pasa por encima del otro

interface Plan { x: number; z: number; fx: number; fz: number; l: number; w: number } // centro, morro y medias medidas, m
const plan = (): Plan => ({ x: 0, z: 0, fx: 1, fz: 0, l: 2, w: 0.85 });

/** Planta del coche ahora. De lado o boca arriba, su ancho es el alto. */
export function outline(v: Vehicle, o: Plan): Plan {
  const b = v.body, p = v.params, h = Math.hypot(b.fwd.x, b.fwd.z), flat = Math.abs(b.right.y);
  if (h > 0.2) { o.fx = b.fwd.x / h; o.fz = b.fwd.z / h; } else { const r = Math.hypot(b.right.x, b.right.z) || 1; o.fx = b.right.z / r; o.fz = -b.right.x / r; }
  o.l = Math.max(0.8, p.halfLength * 0.98 * h); o.w = lerp(p.halfWidth * 0.97, 0.7, flat);
  const middle = p.cgToFront - p.wheelbase / 2; o.x = b.position.x + b.fwd.x * middle; o.z = b.position.z + b.fwd.z * middle; return o;
}

export class VehicleStage implements CollisionStage {
  private readonly j = vec3(); private readonly ra = vec3(); private readonly rb = vec3(); private readonly P = plan(); private readonly Q = plan();
  private readonly contact: Contact = { vehicle: 0, other: 0, impactSpeed: 0, side: 0 };
  // resultado de los ejes separadores
  private nx = 0; private nz = 0; private depth = 0; private px = 0; private pz = 0; private hits = 0;

  solve(vehicles: ReadonlyArray<Vehicle>, _dt: number, report: (c: Contact) => void): void {
    for (let i = 0; i < vehicles.length; i++) for (let k = i + 1; k < vehicles.length; k++) if (!vehicles[i].absent && !vehicles[k].absent) this.pair(vehicles, i, k, report);
  }

  /** Eje de menor solape entre las dos plantas. Falso si no se tocan. */
  private overlap(A: Plan, B: Plan): boolean {
    const dx = B.x - A.x, dz = B.z - A.z; this.depth = Infinity;
    for (let e = 0; e < 4; e++) {
      const S = e < 2 ? A : B, nx = e % 2 ? -S.fz : S.fx, nz = e % 2 ? S.fx : S.fz, d = dx * nx + dz * nz;
      const reach = (o: Plan): number => o.l * Math.abs(o.fx * nx + o.fz * nz) + o.w * Math.abs(-o.fz * nx + o.fx * nz);
      const depth = reach(A) + reach(B) - Math.abs(d);
      if (depth <= 0) return false;
      if (depth < this.depth - 1e-6) { this.depth = depth; const s = d < 0 ? -1 : 1; this.nx = nx * s; this.nz = nz * s; }
    }
    return true;
  }
  /** Suma al punto de contacto las esquinas de `A` que han entrado en `B`. */
  private corners(A: Plan, B: Plan): void {
    for (let i = 0; i < 4; i++) {
      const a = i < 2 ? A.l : -A.l, c = i % 2 ? A.w : -A.w, x = A.x + A.fx * a - A.fz * c, z = A.z + A.fz * a + A.fx * c, dx = x - B.x, dz = z - B.z;
      if (Math.abs(dx * B.fx + dz * B.fz) <= B.l + 0.02 && Math.abs(-dx * B.fz + dz * B.fx) <= B.w + 0.02) { this.px += x; this.pz += z; this.hits++; }
    }
  }

  private pair(all: ReadonlyArray<Vehicle>, i: number, k: number, report: (c: Contact) => void): void {
    const A = all[i], B = all[k], a = A.body, b = B.body, pa = a.position, pb = b.position, far = A.params.halfLength + B.params.halfLength + 1;
    const dx = pb.x - pa.x, dz = pb.z - pa.z;
    if (dx * dx + dz * dz > far * far || Math.abs(pb.y - pa.y) > REACH) return;
    const P = outline(A, this.P), Q = outline(B, this.Q);
    if (!this.overlap(P, Q)) return;
    const { nx, nz } = this, tx = -nz, tz = nx;
    this.px = this.pz = this.hits = 0; this.corners(P, Q); this.corners(Q, P);
    if (this.hits) { this.px /= this.hits; this.pz /= this.hits; } else { this.px = (P.x + Q.x) / 2; this.pz = (P.z + Q.z) / 2; }
    // fuera del todo, cada uno según lo que pesa: así nunca se quedan metidos
    const share = b.mass / (a.mass + b.mass), out = Math.max(0, this.depth - SLOP) * 0.9;
    pa.x -= nx * out * share; pa.z -= nz * out * share; pb.x += nx * out * (1 - share); pb.z += nz * out * (1 - share);
    const rax = this.px - pa.x, raz = this.pz - pa.z, rbx = this.px - pb.x, rbz = this.pz - pb.z;
    const vx = b.velocity.x + b.angular.y * rbz - a.velocity.x - a.angular.y * raz, vz = b.velocity.z - b.angular.y * rbx - a.velocity.z + a.angular.y * rax;
    const vn = vx * nx + vz * nz, closing = -vn;
    if (closing <= 0) return;
    const spin = lerp(LIGHT, 1, smoothstep(1.5, 7, closing)), bounce = lerp(0.25, 0.08, clamp(closing / 12, 0, 1)); // cuanto más fuerte, más chapa se dobla y menos rebota
    const im = 1 / a.mass + 1 / b.mass, na = rax * nz - raz * nx, nb = rbx * nz - rbz * nx, qa = rax * tz - raz * tx, qb = rbx * tz - rbz * tx;
    const j = (1 + bounce) * closing / (im + spin * (na * na / a.inertia.y + nb * nb / b.inertia.y));
    const f = clamp(-(vx * tx + vz * tz) / (im + spin * (qa * qa / a.inertia.y + qb * qb / b.inertia.y)), -FRICTION * j, FRICTION * j);
    const jx = nx * j + tx * f, jz = nz * j + tz * f;
    // golpe fuerte: el más rápido contra el otro se cuela por debajo; de costado levanta más que por detrás
    const hard = smoothstep(7, 17, closing), ram = a.velocity.x * nx + a.velocity.z * nz + b.velocity.x * nx + b.velocity.z * nz > 0; // de A hacia B
    const up = (v: Vehicle, struck: boolean): number => hard <= 0 ? 0 : j * hard * (struck ? 0.34 : 0.10) * (0.35 + 0.65 * Math.abs(nx * v.body.right.x + nz * v.body.right.z)) * v.crash.lift;
    A.takeHit(set(this.j, -jx, up(A, !ram), -jz), set(this.ra, rax, 0, raz), spin);
    B.takeHit(set(this.j, jx, up(B, ram), jz), set(this.rb, rbx, 0, rbz), spin);
    const c = this.contact; c.vehicle = i; c.other = k; c.impactSpeed = closing; c.side = nx * a.right.x + nz * a.right.z;
    report(c);
  }
}
