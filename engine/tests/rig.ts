/** Montaje común: un coche en una explanada infinita con grabador. */
import { CARS } from '../data/catalog.ts';
import { FixedLoop, FlatGround, Recorder, SIMULATION, Vehicle, World, materials, vehicleParams } from '../index.ts';
import type { AssistParams, Build, DriverInput } from '../index.ts';

export const RAW: AssistParams = { abs: false, tractionControl: false, autoClutch: true, autoBlip: true, stability: 0, steeringAssist: 0 };
export const AIDED: AssistParams = { abs: true, tractionControl: true, autoClutch: true, autoBlip: true, stability: 0, steeringAssist: 0 };

export function rig(car: string, o: { assists?: AssistParams; speed?: number; surface?: (x: number, z: number) => number; rate?: number; substeps?: number; seconds?: number; build?: Build } = {}) {
  const ground = new FlatGround(materials, o.surface), rate = o.rate ?? SIMULATION.tickRate;
  const world = new World(ground, o.substeps ?? SIMULATION.substeps), vehicle = new Vehicle(vehicleParams(car, o.build), o.assists ?? AIDED);
  vehicle.place(0, 0, 0, ground, o.speed ?? 0); world.add(vehicle);
  const log = new Recorder(rate * (o.seconds ?? 80)); world.onVehicleTick = (_i, v, t) => log.record(v, t);
  const loop = new FixedLoop(rate, 1e9, dt => world.tick(dt)), input = world.inputs[0];
  /** Conduce hasta `seconds` o hasta que `until` sea cierto. */
  const run = (seconds: number, set: Partial<DriverInput>, until?: () => boolean): void => {
    Object.assign(input, set);
    const n = Math.round(seconds * rate);
    for (let i = 0; i < n && !until?.(); i++) loop.advance(loop.dt);
  };
  return { world, vehicle, log, run, input, ground };
}
/** Los coches con ficha homologada y uno de cada nueve de los inventados, que salen todos de la misma fórmula (tools/fisica.mjs). */
export const SAMPLE = Object.values(CARS).filter((c, i) => c.sources.length > 0 || c.id === 'rwd300' || i % 9 === 0);
