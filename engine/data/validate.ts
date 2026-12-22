/** Comprobación de los datos al cargar: mejor un error claro aquí que un NaN dentro del tick. */
import type { CarData, TrackData, TyreData } from './schema.ts';

function check(id: string, rules: Record<string, boolean>): void {
  const bad = Object.keys(rules).filter(k => !rules[k]);
  if (bad.length) throw new Error(`Datos no válidos en "${id}": ${bad.join('; ')}`);
}
const rising = (p: readonly (readonly [number, number])[]): boolean => p.every((q, i) => !i || q[0] > p[i - 1][0]);

export function validateCar(c: CarData): void {
  const g = c.gearbox, e = c.engine;
  check(c.id, {
    'masa entre 300 y 5000 kg': c.mass > 300 && c.mass < 5000,
    'reparto delantero entre 0,3 y 0,7': c.frontWeight > 0.3 && c.frontWeight < 0.7,
    'altura del CdG entre 0,2 y 1,2 m': c.cgHeight > 0.2 && c.cgHeight < 1.2,
    'curva de par creciente en rpm': e.torque.length > 2 && rising(e.torque),
    'curva de fricción creciente en rpm': e.friction.length > 1 && rising(e.friction),
    'ralentí < zona roja <= corte': e.idleRpm < e.redlineRpm && e.redlineRpm <= e.limiterRpm,
    'relaciones de cambio': !!(g.kmhPer1000?.length || (g.ratios?.length && g.final)),
    'ayudas de serie indicadas': !!c.aids && [c.aids.abs, c.aids.tractionControl, c.aids.stabilityControl].every(a => typeof a === 'boolean'),
    'masa no suspendida menor que la total': 2 * (c.front.unsprungMass + c.rear.unsprungMass) < c.mass * 0.4,
  });
}
export function validateTyre(t: TyreData): void {
  check(t.id, {
    'C > 1 (la curva tiene pico)': t.shapeX > 1 && t.shapeY > 1,
    'E < 1': t.curvatureX < 1 && t.curvatureY < 1,
    'longitudes de relajación positivas': t.relaxationX > 0 && t.relaxationY > 0,
  });
}
export function validateTrack(t: TrackData): void {
  check(t.id, { 'al menos 3 vértices': t.corners.length >= 3, 'perfil de alturas de 0 a 1': rising(t.elevation) && t.elevation[0][0] === 0 && t.elevation.at(-1)![0] === 1 });
}
