/** Banco de prestaciones: mide un montaje con el mismo motor de física que la carrera. */
import { materials } from '../data/catalog.ts';
import { AIR_DENSITY, GRAVITY } from '../physics/math/scalar.ts';
import type { VehicleParams } from '../physics/types.ts';
import { Vehicle } from '../physics/vehicle.ts';
import { FlatGround } from './ground/flatGround.ts';
import { World } from './world.ts';

/** Segundos de 0 a 100 km/h con una salida limpia. */
export function zeroToHundred(p: VehicleParams): number {
  const ground = new FlatGround(materials), world = new World(ground, 2), dt = 1 / 240;
  const v = new Vehicle(p, { abs: true, tractionControl: true, autoClutch: true, autoBlip: true, stability: 0, steeringAssist: 0 });
  v.place(0, 0, 0, ground, 0); world.add(v); const input = world.inputs[0];
  for (let i = 0; i < 240; i++) world.tick(dt); // el coche se asienta al ralentí
  input.throttle = 1; let n = 0;
  while (v.speed < 100 / 3.6 && n < 240 * 40) { world.tick(dt); n++; }
  return n * dt;
}

/** Velocidad (km/h) a la que la fuerza de la mejor marcha iguala a la resistencia. */
export function topSpeed(p: VehicleParams): number {
  const r = (p.drive === 'RWD' ? p.rear : p.front).wheelRadius, e = p.engine; let top = 0;
  for (let v = 15; v < 110; v += 0.1) {
    let force = 0; for (const ratio of p.gearbox.ratios) { const w = v / r * ratio; if (w <= e.limiter) force = Math.max(force, e.torque.at(w) * ratio * p.gearbox.efficiency / r); }
    if (force >= 0.5 * AIR_DENSITY * p.aero.cdA * v * v + p.front.tyre.rollingResistance * p.mass * GRAVITY) top = v;
  }
  return top * 3.6;
}
