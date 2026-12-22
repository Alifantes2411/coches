/**
 * Punto de enganche de las colisiones. El mundo llama a cada `CollisionStage` después de integrar los coches.
 * Una etapa puede ser esta implementación propia (muros del pasillo, círculos entre coches) o un adaptador de
 * Jolt/Rapier que lea la posición de los chasis y devuelva impulsos con `Vehicle.takeHit`, que además apunta el daño.
 */
import type { Vehicle } from '../../physics/vehicle.ts';

export interface Contact { vehicle: number; other: number; impactSpeed: number; side: number } // other = -1: muro; m/s; + derecha
export interface CollisionStage {
  /** Corrige posiciones y velocidades. Debe avisar de cada golpe con `report`. */
  solve(vehicles: ReadonlyArray<Vehicle>, dt: number, report: (c: Contact) => void): void;
}
