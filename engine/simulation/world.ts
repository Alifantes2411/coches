/** Mundo: coches, suelo y etapas de colisión. Un `tick` avanza todo exactamente `dt` y es determinista. */
import type { DriverInput, GroundQuery } from '../physics/types.ts';
import type { Vehicle } from '../physics/vehicle.ts';
import type { CollisionStage, Contact } from './collision/types.ts';
import { TransformBuffer } from './transform.ts';

export const neutralInput = (): DriverInput => ({ throttle: 0, brake: 0, steer: 0, steerAngle: null, handbrake: 0, clutch: 0, gear: null });

export class World {
  readonly vehicles: Vehicle[] = []; readonly inputs: DriverInput[] = []; readonly transforms: TransformBuffer[] = [];
  /** Se llama al final del tick con cada coche: aquí se engancha la telemetría. */
  onVehicleTick: ((index: number, vehicle: Vehicle, time: number) => void) | null = null;
  onContact: (c: Contact) => void = () => {};
  time = 0; tickCount = 0; // s, ticks

  constructor(readonly ground: GroundQuery, readonly substeps: number, readonly stages: CollisionStage[] = []) {}

  add(vehicle: Vehicle): number {
    this.vehicles.push(vehicle); this.inputs.push(neutralInput()); this.transforms.push(new TransformBuffer(vehicle));
    return this.vehicles.length - 1;
  }

  tick(dt: number): void {
    const V = this.vehicles;
    for (let i = 0; i < V.length; i++) this.transforms[i].shift();
    for (let i = 0; i < V.length; i++) V[i].tick(dt, this.inputs[i], this.ground, this.substeps);
    for (const s of this.stages) s.solve(V, dt, this.onContact);
    this.time += dt; this.tickCount++;
    for (let i = 0; i < V.length; i++) { this.transforms[i].capture(); this.onVehicleTick?.(i, V[i], this.time); }
  }
}
