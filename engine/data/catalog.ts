/** Índice de datos: coches, firmes y pistas. El núcleo recibe parámetros ya montados y en SI. */
import type { AssistParams, VehicleParams } from '../physics/types.ts';
import { assemble } from './assembly.ts';
import type { Build } from './components.ts';
import c3 from './cars/c3.json' with { type: 'json' };
import clio from './cars/clio.json' with { type: 'json' };
import corsa from './cars/corsa.json' with { type: 'json' };
import delta from './cars/delta.json' with { type: 'json' };
import fiesta from './cars/fiesta.json' with { type: 'json' };
import ibiza from './cars/ibiza.json' with { type: 'json' };
import inventados from './cars/inventados.json' with { type: 'json' };
import mini from './cars/mini.json' with { type: 'json' };
import p206 from './cars/p206.json' with { type: 'json' };
import polo from './cars/polo.json' with { type: 'json' };
import punto from './cars/punto.json' with { type: 'json' };
import rwd300 from './cars/rwd300.json' with { type: 'json' };
import simulation from './config/simulation.json' with { type: 'json' };
import { toMaterials } from './loader.ts';
import type { CarData, SimulationData, SoakTable, TrackData, WeatherSpec } from './schema.ts';
import weather from './config/weather.json' with { type: 'json' };
import surfaces from './surfaces/surfaces.json' with { type: 'json' };
import alcaniz from './tracks/alcaniz.json' with { type: 'json' };
import autodromo from './tracks/autodromo.json' with { type: 'json' };
import bosque from './tracks/bosque.json' with { type: 'json' };
import costa from './tracks/costa.json' with { type: 'json' };
import puerto from './tracks/puerto.json' with { type: 'json' };
import riglos from './tracks/riglos.json' with { type: 'json' };
import roja from './tracks/roja.json' with { type: 'json' };
import sierra from './tracks/sierra.json' with { type: 'json' };
import mundo from './tracks/mundo.json' with { type: 'json' };
import variantes from './tracks/variantes.json' with { type: 'json' };
import urbanos from './tracks/urbanos.json' with { type: 'json' };
import zaragoza from './tracks/zaragoza.json' with { type: 'json' };
import { validateTrack } from './validate.ts';

export const CARS = { c3, p206, fiesta, ibiza, clio, corsa, polo, punto, delta, mini, rwd300, ...inventados } as unknown as Record<string, CarData>;
import { OBRAS } from './obras.ts';
const todos = { autodromo, sierra, costa, roja, bosque, puerto, alcaniz, riglos, zaragoza, ...Object.fromEntries([...mundo, ...urbanos].map(t => [t.id, t])) } as unknown as Record<string, TrackData>;
export const TRACKS: Record<string, TrackData> = Object.fromEntries(Object.entries(todos).map(([id, t]) => [id, OBRAS[id] ? { ...t, ...OBRAS[id] } : t]).concat(variantes.map(t => [t.id, t as unknown as TrackData])));
export const SIMULATION: SimulationData = simulation;
export const materials = toMaterials(surfaces);
export const SOAKED: SoakTable = surfaces.soaked;
export const WEATHER = weather as unknown as Record<string, WeatherSpec>;
Object.values(TRACKS).forEach(validateTrack);

/** Coche listo para correr: de serie o con las piezas de `build`. */
export function vehicleParams(id: string, build?: Build): VehicleParams {
  const c = CARS[id];
  if (!c) throw new Error(`Coche desconocido: ${id}`);
  return assemble(c, build);
}

const PULSE = 1.35;
/** Ayudas que llevaba de serie esa versión, más las de comodidad comunes a todos. Ningún coche bloquea la dirección al frenar: con un mando no se nota la rueda clavarse, así que sin ABS de serie se frena a pulso, más basto. */
export function vehicleAssists(id: string): AssistParams {
  const { abs, tractionControl, stabilityControl } = CARS[id].aids;
  return { ...SIMULATION.assists, abs: true, pulse: abs ? 1 : PULSE, tractionControl, stability: stabilityControl ? 1 : 0 };
}
