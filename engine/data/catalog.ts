/** Índice de datos: el único módulo que importa los JSON. El núcleo recibe parámetros ya convertidos. */
import type { AssistParams, VehicleParams } from '../physics/types.ts';
import c3 from './cars/c3.json' with { type: 'json' };
import clio from './cars/clio.json' with { type: 'json' };
import corsa from './cars/corsa.json' with { type: 'json' };
import fiesta from './cars/fiesta.json' with { type: 'json' };
import ibiza from './cars/ibiza.json' with { type: 'json' };
import p206 from './cars/p206.json' with { type: 'json' };
import polo from './cars/polo.json' with { type: 'json' };
import punto from './cars/punto.json' with { type: 'json' };
import rwd300 from './cars/rwd300.json' with { type: 'json' };
import simulation from './config/simulation.json' with { type: 'json' };
import { toMaterials, toVehicle } from './loader.ts';
import type { CarData, SimulationData, TrackData, TyreData } from './schema.ts';
import surfaces from './surfaces/surfaces.json' with { type: 'json' };
import autodromo from './tracks/autodromo.json' with { type: 'json' };
import costa from './tracks/costa.json' with { type: 'json' };
import sierra from './tracks/sierra.json' with { type: 'json' };
import sport from './tyres/sport.json' with { type: 'json' };
import street from './tyres/street.json' with { type: 'json' };
import { validateTrack } from './validate.ts';

export const CARS = { c3, p206, fiesta, ibiza, clio, corsa, polo, punto, rwd300 } as unknown as Record<string, CarData>;
export const TYRES: Record<string, TyreData> = { street, sport };
export const TRACKS = { autodromo, sierra, costa } as unknown as Record<string, TrackData>;
export const SIMULATION: SimulationData = simulation;
export const materials = toMaterials(surfaces);
Object.values(TRACKS).forEach(validateTrack);

export function vehicleParams(id: string): VehicleParams {
  const c = CARS[id];
  if (!c) throw new Error(`Coche desconocido: ${id}`);
  return toVehicle(c, TYRES);
}

/** Ayudas que llevaba de serie esa versión, más las de comodidad comunes a todos. */
export function vehicleAssists(id: string): AssistParams {
  const { abs, tractionControl, stabilityControl } = CARS[id].aids;
  return { ...SIMULATION.assists, abs, tractionControl, stability: stabilityControl ? 1 : 0 };
}
